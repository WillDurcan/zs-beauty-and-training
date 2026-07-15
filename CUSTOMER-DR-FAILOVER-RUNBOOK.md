# Customer Website DR Failover Runbook - Cloudflare Tunnel + Load Balancing

Use this after a customer website is already live on the primary Spartan
cluster and needs public failover to Spartan DR.

This is the next deployment step after the normal preview, production cutover,
and customer observability work. A site is not publicly DR-protected until
Cloudflare can monitor both origins and route the hostname to the DR origin when
the primary origin is unhealthy.

The Mixtus pattern was proven during a real power cut: the primary home site was
offline, but the protected Mixtus hostname stayed available through the DR
server. Other customer sites that only had the normal primary tunnel recovered
after the primary returned, but they were not protected by equivalent Load
Balancer failover.

## Target Outcome

```text
Visitor
  -> Cloudflare proxied hostname
  -> Cloudflare Load Balancer
  -> primary Cloudflare Tunnel when healthy
  -> DR Cloudflare Tunnel when primary is unhealthy
  -> Traefik
  -> customer Kubernetes Service
  -> website pods
```

Cloudflare Tunnel and Cloudflare Load Balancing are separate pieces:

- Cloudflare Tunnel creates private origin reachability without inbound port
  forwarding.
- Cloudflare Load Balancing performs health checks and chooses the active
  origin.
- Grafana probes and standalone Cloudflare health checks are monitoring only;
  they do not move public traffic by themselves.

## Inputs

Decide these before touching Cloudflare:

- Customer name: `<Customer Name>`
- Source repo: `WillDurcan/<source-repo>`
- Site slug / deployment name: `<site-slug>`
- Kubernetes namespace: `public` unless a different trust boundary is documented
- Production host: `customer-domain.co.uk`
- Optional `www` host: `www.customer-domain.co.uk`
- Primary kubeconfig: `~/.kube/spartan.yaml`
- DR kubeconfig: `~/.kube/spartan-dr.yaml`
- Primary GitOps path:
  `clusters/spartan/apps/customers/<site-slug>`
- DR GitOps path:
  `clusters/spartan-dr/apps/customers/<site-slug>`
- Health endpoint: `/healthz`
- Expected health result: `HTTP 200`, body `ok`
- Primary tunnel UUID endpoint:
  `<primary-tunnel-uuid>.cfargotunnel.com`
- DR tunnel UUID endpoint:
  `<dr-tunnel-uuid>.cfargotunnel.com`

Use customer-specific Cloudflare object names unless there is a deliberate
shared design:

```text
Monitor: <site-slug>-healthz
Primary pool: <site-slug>-primary
DR pool: <site-slug>-dr
Load Balancer hostname: customer-domain.co.uk
```

Do not commit tunnel tokens, Cloudflare API tokens, or private tunnel UUID notes
to the customer repo.

## Safety Rules

- Do not test failover by killing Traefik, Cloudflare Tunnel, Flux, or the whole
  cluster when other customer sites depend on them.
- Do not run destructive commands without an explicit `--kubeconfig`.
- Do not scale the primary customer deployment to zero until both Cloudflare
  pools are healthy.
- Scope any test to the one customer site being onboarded.
- If Flux immediately restores a manual scale test, use an approved app-only
  maintenance window and document the exact temporary change.

Use explicit aliases in an admin terminal:

```bash
alias ksp='kubectl --kubeconfig ~/.kube/spartan.yaml'
alias fsp='flux --kubeconfig ~/.kube/spartan.yaml'
alias kdr='kubectl --kubeconfig ~/.kube/spartan-dr.yaml'
alias fdr='flux --kubeconfig ~/.kube/spartan-dr.yaml'
```

## 1. Confirm Primary Is Healthy

Set local variables:

```bash
export SITE_SLUG=<site-slug>
export NAMESPACE=public
export HOST=customer-domain.co.uk
export PRIMARY_KUBECONFIG="$HOME/.kube/spartan.yaml"
export DR_KUBECONFIG="$HOME/.kube/spartan-dr.yaml"
```

Check the primary app:

```bash
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" get deploy "$SITE_SLUG"
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" rollout status deployment/"$SITE_SLUG" --timeout=180s
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" get svc "$SITE_SLUG"
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" get ingress "$SITE_SLUG"
curl -fsS "https://${HOST}/healthz"
```

Expected:

```text
Deployment exists and is rolled out
Service exists and has endpoints
Ingress contains the production host
/healthz returns ok
```

Do not configure public failover until the primary route is already good.

## 2. Prepare The DR Kubernetes App

In `spartan-gitops`, create or confirm the matching DR app path:

```text
clusters/spartan-dr/apps/customers/<site-slug>
```

The DR app should include the same customer website shape as primary:

- `Deployment`
- `ClusterIP Service`
- `Ingress`
- `NetworkPolicy`
- same production host rules
- same image repository and immutable image tag
- `replicas: 3` or higher for a normal static website frontend

If the source repo workflow does not already promote image tags to both primary
and DR GitOps paths, document that gap before calling the site DR-ready.

Render the DR app before committing:

```bash
cd /home/will/eks/spartan-gitops
kubectl kustomize clusters/spartan-dr/apps/customers/${SITE_SLUG}
```

Commit and push the DR app wiring, then reconcile DR Flux if needed:

```bash
git status
git add clusters/spartan-dr/apps/customers/${SITE_SLUG}
git add clusters/spartan-dr/apps/kustomization.yaml
git commit -m "Add ${SITE_SLUG} to Spartan DR"
git push

flux --kubeconfig "$DR_KUBECONFIG" -n flux-system reconcile source git flux-system
flux --kubeconfig "$DR_KUBECONFIG" -n flux-system reconcile kustomization apps --with-source
```

If the DR repo includes customer apps from
`clusters/spartan-dr/apps/customers/kustomization.yaml` instead, add that file
rather than `clusters/spartan-dr/apps/kustomization.yaml`.

If the DR Flux kustomization is not called `apps`, check it first:

```bash
flux --kubeconfig "$DR_KUBECONFIG" -n flux-system get kustomizations
```

Check the DR workload:

```bash
kubectl --kubeconfig "$DR_KUBECONFIG" -n "$NAMESPACE" get pods -o wide
kubectl --kubeconfig "$DR_KUBECONFIG" -n "$NAMESPACE" rollout status deployment/"$SITE_SLUG" --timeout=180s
kubectl --kubeconfig "$DR_KUBECONFIG" -n "$NAMESPACE" get ingress "$SITE_SLUG"
```

To test the DR ingress path without changing public DNS, port-forward Traefik in
a separate terminal:

```bash
kubectl --kubeconfig "$DR_KUBECONFIG" -n kube-system port-forward svc/traefik 18080:80
```

Then run:

```bash
curl -i -H "Host: ${HOST}" http://127.0.0.1:18080/healthz
curl -I -H "Host: ${HOST}" http://127.0.0.1:18080/
```

Expected:

```text
/healthz returns 200 and ok
Homepage returns 200
```

Do not move to Cloudflare Load Balancing until this works.

## 3. Confirm Or Add The DR Cloudflare Tunnel Connector

If the DR cluster already has a working `cloudflared` connector, skip to the
route section.

In Cloudflare:

```text
Zero Trust
  -> Networks / Networking
  -> Tunnels
  -> Create tunnel
  -> cloudflared
```

Name the tunnel:

```text
spartan-dr
```

Cloudflare will show install commands. Do not run those commands directly on
the DR host. Copy only the long tunnel token from the command that looks like:

```bash
sudo cloudflared service install eyJh...
```

Treat that token like a password.

Store it in the DR cluster without shell history:

```bash
kubectl --kubeconfig "$DR_KUBECONFIG" create namespace cloudflare --dry-run=client -o yaml | kubectl --kubeconfig "$DR_KUBECONFIG" apply -f -

read -s TUNNEL_TOKEN

kubectl --kubeconfig "$DR_KUBECONFIG" -n cloudflare create secret generic cloudflared-token \
  --from-literal=TUNNEL_TOKEN="$TUNNEL_TOKEN" \
  --dry-run=client -o yaml | kubectl --kubeconfig "$DR_KUBECONFIG" apply -f -

unset TUNNEL_TOKEN
```

Add the connector deployment in `spartan-gitops` under the DR app/platform area
that owns Cloudflare:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cloudflared
  namespace: cloudflare
spec:
  replicas: 2
  selector:
    matchLabels:
      app: cloudflared
  template:
    metadata:
      labels:
        app: cloudflared
    spec:
      containers:
        - name: cloudflared
          image: cloudflare/cloudflared:latest
          args:
            - tunnel
            - --no-autoupdate
            - run
          env:
            - name: TUNNEL_TOKEN
              valueFrom:
                secretKeyRef:
                  name: cloudflared-token
                  key: TUNNEL_TOKEN
```

After Flux applies it:

```bash
kubectl --kubeconfig "$DR_KUBECONFIG" -n cloudflare get pods
kubectl --kubeconfig "$DR_KUBECONFIG" -n cloudflare logs deploy/cloudflared --tail=80
```

Expected:

```text
cloudflared pods are Running
logs show successful connector registration / connections
```

## 4. Add Cloudflare Tunnel Routes

The primary tunnel route usually exists already from the production cutover.
Confirm both primary and DR tunnels have public hostname routes for the customer
host.

For each tunnel route:

```text
Hostname: customer-domain.co.uk
Service type: HTTP
Service URL: http://traefik.kube-system.svc.cluster.local:80
```

For `www`, choose one of these:

- Preferred: redirect `www.customer-domain.co.uk` to the apex hostname.
- Alternative: create a second Load Balancer for `www` with matching Host
  headers and monitor Host headers.

Do not point a Load Balancer pool endpoint at `customer-domain.co.uk` itself.
Pool endpoints should use tunnel UUID endpoints:

```text
<primary-tunnel-uuid>.cfargotunnel.com
<dr-tunnel-uuid>.cfargotunnel.com
```

## 5. Create The Health Monitor

In Cloudflare:

```text
Load Balancing
  -> Monitors
  -> Create monitor
```

Use:

```text
Name: <site-slug>-healthz
Type: HTTPS
Path: /healthz
Port: 443
Expected codes: 200
Interval: 60 seconds
Timeout: 5 seconds
Retries: 2
Header name: Host
Header value: customer-domain.co.uk
Follow redirects: Off unless the site intentionally redirects /healthz
```

The Host header matters. It must match the customer hostname that Traefik
Ingress expects.

## 6. Create The Primary And DR Pools

Create the primary pool:

```text
Pool name: <site-slug>-primary
Endpoint name: <site-slug>-primary-tunnel
Endpoint address: <primary-tunnel-uuid>.cfargotunnel.com
Weight: 1
Host header / Header value: customer-domain.co.uk
Monitor: <site-slug>-healthz
Health threshold: 1
```

Create the DR pool:

```text
Pool name: <site-slug>-dr
Endpoint name: <site-slug>-dr-tunnel
Endpoint address: <dr-tunnel-uuid>.cfargotunnel.com
Weight: 1
Host header / Header value: customer-domain.co.uk
Monitor: <site-slug>-healthz
Health threshold: 1
```

Wait for Cloudflare to mark both pools healthy. Do not create the public Load
Balancer until both origins are healthy.

## 7. Create The Public Load Balancer

In Cloudflare:

```text
Load Balancing
  -> Create load balancer
  -> Public load balancer
```

Use:

```text
Hostname: customer-domain.co.uk
Proxy status: Proxied / orange cloud
Session affinity: Off
Description: <Customer Name> active-passive DR failover
```

Pool order:

```text
1. <site-slug>-primary
2. <site-slug>-dr
```

Use:

```text
Fallback pool: <site-slug>-dr
Traffic Steering: Off / Failover
Custom Rules: None for the first version
```

Save and deploy.

## 8. Verify Public Routing

Public checks:

```bash
curl -Ik "https://${HOST}/healthz"
curl -fsS "https://${HOST}/healthz"
curl -Ik "https://${HOST}/"
```

Expected:

```text
HTTP 200
ok from /healthz
Homepage returns 200 or an intentional redirect
```

Cloudflare checks:

```text
Load Balancing
  -> Pools
  -> <site-slug>-primary healthy
  -> <site-slug>-dr healthy
```

Kubernetes checks:

```bash
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" get pods
kubectl --kubeconfig "$DR_KUBECONFIG" -n "$NAMESPACE" get pods
kubectl --kubeconfig "$DR_KUBECONFIG" -n cloudflare get pods
```

## 9. Safe Failover Test

Only run this after:

- primary pool is healthy
- DR pool is healthy
- the public Load Balancer is deployed
- the customer or owner accepts a controlled app-only test

Capture the original replica count:

```bash
ORIGINAL_REPLICAS=$(kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" get deploy "$SITE_SLUG" -o jsonpath='{.spec.replicas}')
echo "$ORIGINAL_REPLICAS"
```

Scale only the primary customer deployment:

```bash
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" scale deployment/"$SITE_SLUG" --replicas=0
```

Watch public health from outside the cluster:

```bash
watch -n 5 "curl -s -o /dev/null -w '%{http_code}\n' https://${HOST}/healthz"
```

Expected:

```text
Cloudflare marks the primary pool unhealthy
Traffic shifts to the DR pool
Public /healthz returns 200 again
```

Restore the primary deployment:

```bash
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" scale deployment/"$SITE_SLUG" --replicas="${ORIGINAL_REPLICAS:-3}"
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" rollout status deployment/"$SITE_SLUG" --timeout=180s
```

Confirm Cloudflare fails back to the primary pool once it is healthy.

## 10. Rollback

If the public site breaks after a Cloudflare change:

1. Do not touch Kubernetes first unless a scale test is still active.
2. Check Cloudflare Load Balancing pool health.
3. If both pools are unhealthy, check the monitor path and Host header.
4. If urgent, disable the Load Balancer or restore the previous known-good
   primary tunnel DNS route.
5. Restore the primary deployment replica count if it was changed.
6. Confirm public `/healthz`.

Primary restore command:

```bash
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" scale deployment/"$SITE_SLUG" --replicas="${ORIGINAL_REPLICAS:-3}"
kubectl --kubeconfig "$PRIMARY_KUBECONFIG" -n "$NAMESPACE" rollout status deployment/"$SITE_SLUG" --timeout=180s
curl -fsS "https://${HOST}/healthz"
```

If the bad change is in GitOps:

```bash
cd /home/will/eks/spartan-gitops
git revert <bad-commit-sha>
git push
flux --kubeconfig "$DR_KUBECONFIG" -n flux-system reconcile source git flux-system
flux --kubeconfig "$DR_KUBECONFIG" -n flux-system reconcile kustomization apps --with-source
```

## 11. Record The Finished Setup

Update the customer `README.md` and `AGENTS.md` with:

- production hostname
- whether `www` redirects or has a second Load Balancer
- primary pool name
- DR pool name
- monitor name and path
- DR GitOps path
- last failover test date and result
- any reason the site is not yet DR-ready

Also update Spartan private links, Service Hub links, Grafana dashboard panels,
and blackbox probe targets where appropriate.

## Common Mistakes

- Assuming DR pods being healthy means public users can reach DR.
- Creating standalone Cloudflare health checks but no Load Balancer.
- Using the public hostname as a pool endpoint instead of the tunnel UUID
  endpoint.
- Forgetting the monitor Host header.
- Sharing a pool across hostnames when the Host header or monitor differs.
- Testing by taking down shared infrastructure instead of the one customer app.
- Storing tunnel tokens in Git.
- Calling the site DR-ready before image promotion reaches the DR GitOps path.
