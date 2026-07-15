# Spartan GitOps App Folder Template

Copy this `k8s/` folder into Spartan GitOps as:

```text
/home/will/spartan-gitops/clusters/spartan/apps/customers/live customer sites/<site-slug>/
/home/will/spartan-gitops/clusters/spartan/apps/customers/none live and temps/<site-slug>/
```

Ask first whether this is a live paid customer site or a temporary/non-live
preview. That answer chooses the folder above and the matching Grafana
command-center table.

Then replace:

- `mixtus-website-template`
- `template.spartan-home-ops.uk`
- `ghcr.io/willdurcan/mixtus-website-template`

Public web frontends must stay at `replicas: 3` or higher. Do not reduce a
website or preview to one replica.

Only copy or edit this folder for the target site. Do not use a routine website
deploy to restart, scale, reroute, or mutate unrelated Spartan services.

After the app folder is added, create the matching customer dashboard, public
probe targets, customer status entry, and command-center customer table row with
`CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md`.

If the customer site needs public failover to Spartan DR, use
`CUSTOMER-DR-FAILOVER-RUNBOOK.md` after the primary route and customer dashboard
checks are healthy.
