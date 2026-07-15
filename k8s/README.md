# ZS Beauty & Training app manifests

These reference manifests describe the `zs-beauty-and-training` public website
application:

- Namespace: `public`
- Deployment and Service: `zs-beauty-and-training`
- Image: `ghcr.io/willdurcan/zs-beauty-and-training`
- Intended production host: `zsbeautyandtraining.co.uk`
- Public frontend replicas: `3`

Before copying this folder into Spartan GitOps, ask whether the website is a
live paid customer site or a temporary/non-live preview. That answer selects one
of these grouped paths and the matching Grafana command-center table:

```text
clusters/spartan/apps/customers/live customer sites/zs-beauty-and-training/
clusters/spartan/apps/customers/none live and temps/zs-beauty-and-training/
```

Do not enable source-repository promotion until the chosen GitOps folder exists
and `SPARTAN_CUSTOMER_GROUP` matches it. During onboarding, also add the customer
dashboard, probe targets, private links, customer-status entry and command-center
table row using `CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md`.

Keep the website at three replicas or higher. Only edit resources for this app;
do not use a routine website deployment to restart, scale, reroute or mutate
unrelated Spartan services.

If public DR is required, follow `CUSTOMER-DR-FAILOVER-RUNBOOK.md` only after the
primary route and customer dashboard are healthy.
