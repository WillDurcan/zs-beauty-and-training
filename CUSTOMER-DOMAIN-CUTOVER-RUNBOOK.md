# Customer Website Domain Cutover Runbook - Cloudflare Tunnel + Kubernetes

## Purpose

This runbook documents the standard Mixtus process for moving a customer website from an external platform such as Squarespace, GoDaddy Website Builder, Wix, or similar onto the Spartan Kubernetes cluster.

The current standard pattern is:

```text
Customer registrar
  -> Cloudflare DNS
  -> Cloudflare Tunnel
  -> Traefik
  -> Kubernetes Ingress
  -> Customer website service
```

This avoids exposing the home cluster directly and keeps customer routing consistent.

---

## Known working example

Rugerfjord was migrated successfully using this pattern.

Final working flow:

```text
rugerfjord.co.uk
www.rugerfjord.co.uk
  -> Cloudflare proxied CNAME
  -> 41cbcd64-c59a-4e43-a8da-85b3d9174aed.cfargotunnel.com
  -> Cloudflare Tunnel: Cluster_domain
  -> http://traefik.kube-system.svc.cluster.local:80
  -> Traefik Ingress
  -> fjord-site service
```

Final checks returned:

```text
HTTP/2 200
```

---

## 1. Do not transfer the domain unless needed

For launch, do not transfer registrar ownership.

Use:

```text
Connect/add domain to Cloudflare
```

Do not use:

```text
Transfer domain
```

The registrar can remain as:

```text
GoDaddy
Squarespace
Namecheap
123 Reg
Other registrar
```

Only DNS authority needs to move to Cloudflare.

---

## 2. Confirm the customer site exists in Kubernetes first

Before touching DNS, confirm the app is already deployed or ready to deploy.

Check:

```bash
kubectl -n public get deploy
kubectl -n public get svc
kubectl -n public get ingress
```

Expected:

```text
Deployment exists
Service exists
Pods are healthy
Service has endpoints
Ingress can be added
```

Check endpoints:

```bash
kubectl -n public get endpoints <customer-service-name>
```

If endpoints are empty, DNS should not be switched yet.

---

## 3. Add Kubernetes Ingress host rules

Use standard Kubernetes `Ingress` with Traefik:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: <customer-site>
  namespace: public
spec:
  ingressClassName: traefik
  rules:
    - host: customer-domain.co.uk
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: <customer-service-name>
                port:
                  number: 80
    - host: www.customer-domain.co.uk
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: <customer-service-name>
                port:
                  number: 80
```

Do not add cert-manager or TLS config unless that app already uses it.

For the Cloudflare Tunnel pattern, TLS is handled at the Cloudflare edge.

---

## 4. Validate Kubernetes locally

From the GitOps repo:

```bash
cd /home/will/spartan-gitops
kubectl kustomize "clusters/spartan/apps/customers/<status-group>/<customer-app>"
kubectl apply --dry-run=client -k "clusters/spartan/apps/customers/<status-group>/<customer-app>"
```

Verify rendered hosts:

```bash
kubectl -n public get ingress <customer-ingress-name> -o jsonpath='{range .spec.rules[*]}{.host}{"\n"}{end}'
```

Expected:

```text
customer-domain.co.uk
www.customer-domain.co.uk
```

---

## 5. Commit before relying on Flux

Important lesson from Rugerfjord:

A manual `kubectl apply` can work briefly, but Flux may revert it back to the last committed GitOps state.

Always commit and push the GitOps change.

```bash
cd /home/will/spartan-gitops
git status
git diff
git add .
git commit -m "Add <Customer> production domains"
git push
```

Then reconcile Flux if needed:

```bash
flux reconcile source git flux-system -n flux-system
flux reconcile kustomization flux-system -n flux-system
```

Or reconcile the specific app if using per-app Flux objects.

---

## 6. Add Cloudflare Tunnel public hostnames

In Cloudflare:

```text
Zero Trust
Networks
Tunnels
Cluster_domain
Public Hostnames
Add public hostname
```

Add:

```text
customer-domain.co.uk
www.customer-domain.co.uk
```

Both should point to:

```text
http://traefik.kube-system.svc.cluster.local:80
```

This sends the request into Traefik, where Kubernetes Ingress decides which service receives it.

---

## 7. Add the domain to Cloudflare

In Cloudflare:

```text
Websites
Add a domain
Enter customer-domain.co.uk
Choose Free plan
Continue
```

Cloudflare will scan existing DNS records.

Do not assume the scan is complete. Always compare with the current registrar DNS screen.

---

## 8. Check existing email before nameserver change

Before changing nameservers, check the current DNS provider for mail records.

Look for:

```text
MX
TXT SPF
TXT DKIM
TXT DMARC
CNAME autodiscover
CNAME mail
CNAME smtp
CNAME imap
Google Workspace records
Microsoft 365 records
```

If the customer has existing email, copy these into Cloudflare before changing nameservers.

If there are no MX records, email is probably not currently receiving through that domain.

Still take screenshots/export DNS before changing anything.

---

## 9. Add Cloudflare DNS records

For the website, use the standard tunnel CNAME target:

```text
41cbcd64-c59a-4e43-a8da-85b3d9174aed.cfargotunnel.com
```

Create:

```text
Type: CNAME
Name: @
Target: 41cbcd64-c59a-4e43-a8da-85b3d9174aed.cfargotunnel.com
Proxy: Proxied
TTL: Auto
```

```text
Type: CNAME
Name: www
Target: 41cbcd64-c59a-4e43-a8da-85b3d9174aed.cfargotunnel.com
Proxy: Proxied
TTL: Auto
```

Remove old website records from Cloudflare if they were imported, for example:

```text
Old Squarespace A records
Old GoDaddy WebsiteBuilder records
Old parking A records
Old root A records that conflict with the tunnel CNAME
```

Do not delete mail records unless intentionally replacing email.

---

## 10. Change nameservers at the registrar

Only after these are done:

```text
Kubernetes Ingress exists
Flux has applied the GitOps change
Cloudflare Tunnel public hostnames exist
Cloudflare DNS records exist
Mail records copied if needed
```

Then change nameservers at the registrar to the two Cloudflare nameservers.

Example:

```text
felicity.ns.cloudflare.com
kimora.ns.cloudflare.com
```

The actual nameservers may differ per Cloudflare zone. Use the exact pair Cloudflare provides.

Then in Cloudflare click:

```text
I updated my nameservers
```

---

## 11. Verify DNS

Run:

```bash
dig NS customer-domain.co.uk
dig customer-domain.co.uk
dig www.customer-domain.co.uk
```

Expected:

```text
NS shows Cloudflare nameservers
A records resolve to Cloudflare edge IPs if proxied
```

Cloudflare proxied records often return Cloudflare IPs, not the tunnel target directly. That is normal.

---

## 12. Verify HTTP

Run:

```bash
curl -Ik https://customer-domain.co.uk
curl -Ik https://www.customer-domain.co.uk
```

Expected:

```text
HTTP/2 200
```

A redirect is also fine if intentional:

```text
HTTP/2 301
HTTP/2 302
```

Check content if needed:

```bash
curl -s https://customer-domain.co.uk | grep -i "Customer Name\|Known Page Title"
```

Check the shared link preview metadata points at the production domain:

```bash
curl -fsS https://customer-domain.co.uk | grep -E '<title>|og:title|og:site_name|twitter:title|og:image|twitter:image|favicon|site.webmanifest'
```

The title fields should use the customer-approved brand-first wording, such as
`Customer Name - concise offer or page label`. Do not add duplicate visible
brand text to the page just to change the link preview; keep that wording in
`<title>`, `og:title`, and `twitter:title`.

For sites with a physical location, check the map and directions metadata:

```bash
curl -fsS https://customer-domain.co.uk | grep -E 'google.com/maps|hasMap|Get directions|Open in Google Maps|iframe'
```

The live page should include readable address text, a working outbound Google
Maps link, and either the styled fallback map box from `DESIGN-PATTERNS.md` or a
confirmed Google Maps iframe with a useful `title`.

If the site had a preview hostname first, update the customer dashboard probes
with the production hosts and keep the preview host only if it should remain
monitored. Also move the site from the temporary to the live customer status
table in Spartan GitOps when the site becomes a paid/live customer website.

---

## 13. Troubleshooting map

### Browser still shows old GoDaddy/Squarespace site

If `curl` shows the new site but the browser shows the old site, it is probably local browser/DNS cache.

Try:

```text
Private/incognito window
Ctrl + F5
Clear site data
Mobile data instead of Wi-Fi
```

Flush DNS:

Linux:

```bash
sudo resolvectl flush-caches
```

Windows PowerShell:

```powershell
ipconfig /flushdns
```

Do not undo DNS just because one browser is stale.

---

### Cloudflare error

Likely issue:

```text
Cloudflare DNS
Cloudflare Tunnel public hostname
Cloudflare zone not active yet
```

Check:

```text
Cloudflare DNS records
Cloudflare nameserver status
Cloudflare Tunnel routes
```

---

### Traefik 404

Likely issue:

```text
Cloudflare reached Traefik
Traefik did not match a Kubernetes Ingress host rule
```

Check:

```bash
kubectl -n public get ingress
kubectl -n public describe ingress <customer-ingress-name>
```

Make sure the host exactly matches:

```text
customer-domain.co.uk
www.customer-domain.co.uk
```

---

### 502 / 503

Likely issue:

```text
Ingress matched
Backend service or pods unhealthy
```

Check:

```bash
kubectl -n public get svc <customer-service-name>
kubectl -n public get endpoints <customer-service-name>
kubectl -n public get pods -o wide
kubectl -n public logs deploy/<customer-deployment-name>
```

---

## 14. Post-launch note template

Add this to the customer README after successful launch:

```text
Customer: <Customer Name>
Domain: customer-domain.co.uk
Registrar: <Registrar>
DNS: Cloudflare
Tunnel: Cluster_domain
Tunnel target: 41cbcd64-c59a-4e43-a8da-85b3d9174aed.cfargotunnel.com
Tunnel service: http://traefik.kube-system.svc.cluster.local:80
Kubernetes namespace: public
Ingress: <ingress-name>
Service: <service-name>:80
Go-live date: YYYY-MM-DD
Grafana dashboard: https://grafana.tail11c6b0.ts.net/d/customer-<customer-slug>-overview/customer-<customer-slug>?orgId=1&from=now-24h&to=now
Mail status: Not configured / Existing mail copied / Google Workspace pending
Final check:
  curl -Ik https://customer-domain.co.uk
  curl -Ik https://www.customer-domain.co.uk
Result: HTTP/2 200
```

---
