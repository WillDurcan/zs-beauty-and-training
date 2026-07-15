# Customer Grafana Dashboard Runbook

Use this when creating a new customer website from the template. Every public
customer website should ship with a customer-specific Grafana dashboard and
blackbox probes for the preview and production hosts.

## Inputs

- Customer status: ask Will whether this is `live` or `temporary`
- Customer name: `<Customer Name>`
- Source repo: `WillDurcan/<source-repo>`
- Kubernetes namespace: `public`
- Site slug / deployment name: `<site-slug>`
- Dashboard slug: `<customer-slug>`
- Public URL: `https://customer-domain.co.uk`
- Preview URL, if used: `https://<customer>-preview.mixtusitsolutions.co.uk`
- Spartan GitOps repo: `/home/will/spartan-gitops`

Status mapping:

| User answer | GitOps customer group | Customer status table | Command-center table |
| --- | --- | --- | --- |
| Live paid customer | `live customer sites` | `Live active customers / websites` | `Live Customer Websites` |
| Temporary, non-live, or preview-only | `none live and temps` | `Non-live / temporary previews` | `Temporary / Non-live Customers` |

For sites where the Kubernetes deployment ends in `-site`, keep that exact
deployment name for `--site-slug` and use the cleaner customer slug for
`--dashboard-slug`.

## Generate The Dashboard

From the source website repo:

```bash
node scripts/render-customer-dashboard.mjs \
  --customer-name "<Customer Name>" \
  --site-slug <site-slug> \
  --dashboard-slug <customer-slug> \
  --customer-status live \
  --public-url https://customer-domain.co.uk \
  --hosts https://customer-domain.co.uk,https://www.customer-domain.co.uk,https://<customer>-preview.mixtusitsolutions.co.uk \
  --output /home/will/spartan-gitops/clusters/spartan/platform/observability/dashboards/customer-<customer-slug>-overview.json
```

The generated dashboard includes:

- public up/down status
- 24h uptime
- response time by host
- ready and missing deployment replicas
- pod restarts
- CPU and memory load
- ready pods by node
- a plain-English explainer panel

## Wire It Into Spartan GitOps

In `/home/will/spartan-gitops`, update:

1. `clusters/spartan/platform/observability/kustomization.yaml`

Add the dashboard file to the `grafana-dashboards-spartan` ConfigMap generator:

```yaml
      - dashboards/customer-<customer-slug>-overview.json
```

2. `clusters/spartan/platform/observability/probe-spartan-endpoints.yaml`

Add each public hostname to the `spartan-public-endpoints` Probe static target
list:

```yaml
        - https://customer-domain.co.uk
        - https://www.customer-domain.co.uk
        - https://<customer>-preview.mixtusitsolutions.co.uk
```

3. `docs/spartan-private-links.md`

Add the direct Grafana link:

```text
https://grafana.tail11c6b0.ts.net/d/customer-<customer-slug>-overview/customer-<customer-slug>?orgId=1&from=now-24h&to=now
```

4. `clusters/spartan/apps/service-hub/configmap.yaml`

Add the customer dashboard and public site links if the customer should appear
in the Service Hub.

5. `clusters/spartan/apps/customers/README.md`

Add the site to the correct customer status table:

- `Live active customers / websites` for paid/live customer sites
- `Non-live / temporary previews` for preview-only or staging-style sites

6. `clusters/spartan/platform/observability/dashboards/spartan-cluster-overview.json`

Update the Spartan Private Command Center so the customer appears in the right
table:

- `Live Customer Websites` for paid/live customer sites
- `Temporary / Non-live Customers` for preview-only sites

Use the existing `label_replace(probe_success{scope="public",instance="..."}, "customer", "...", "instance", ".*")`
row pattern and choose one canonical public URL for the overview table. Keep the
full host list in `probe-spartan-endpoints.yaml` and the customer-specific
dashboard.

7. Source repo variables

Set `SPARTAN_CUSTOMER_GROUP` in the source repo to the group chosen from the
status answer. The promotion workflow uses this to find the grouped GitOps app
folder:

```bash
gh variable set SPARTAN_CUSTOMER_GROUP --body "live customer sites" --repo WillDurcan/<source-repo>
# or
gh variable set SPARTAN_CUSTOMER_GROUP --body "none live and temps" --repo WillDurcan/<source-repo>
```

## Validate

```bash
cd /home/will/spartan-gitops
jq . clusters/spartan/platform/observability/dashboards/customer-<customer-slug>-overview.json >/dev/null
jq . clusters/spartan/platform/observability/dashboards/spartan-cluster-overview.json >/dev/null
kubectl kustomize clusters/spartan/platform/observability >/tmp/spartan-observability-render.yaml
kubectl kustomize clusters/spartan >/tmp/spartan-render.yaml
```

Check the rendered output includes:

```bash
rg 'customer-<customer-slug>-overview|customer-domain|<customer>-preview' /tmp/spartan-observability-render.yaml /tmp/spartan-render.yaml
```

## Publish

Commit and push the GitOps change, then reconcile Flux if you need it live
immediately:

```bash
git status
git add clusters/spartan/platform/observability docs/spartan-private-links.md clusters/spartan/apps/customers/README.md clusters/spartan/apps/service-hub/configmap.yaml
git commit -m "Add <Customer Name> customer dashboard"
git push origin main

flux reconcile source git flux-system -n flux-system
flux reconcile kustomization flux-system -n flux-system --with-source
```

Verify after Flux applies:

```bash
kubectl -n observability get cm grafana-dashboards-spartan -o json | jq -r '.data | keys[]' | rg 'customer-<customer-slug>-overview'
kubectl -n observability get probe spartan-public-endpoints -o yaml | rg 'customer-domain|<customer>-preview'
```

The public probe panels may take a minute or two to populate after Prometheus
scrapes the new targets.
