# Temporary Preview Domain Runbook

Use this checklist when a new customer website needs a temporary preview domain
before the final production hostname is ready.

The standard pattern is:

```text
https://<preview-host> -> Cloudflare Tunnel -> Traefik Ingress -> ClusterIP Service -> website pods
```

Example preview host format:

```text
<customer>-preview.mixtusitsolutions.co.uk
```

Use a customer-specific preview host whenever the preview will be shared with a
real customer. Do not borrow another customer's preview hostname for a different
site; it creates stale metadata and Traefik host collisions.

Reserved examples:

- `rab-preview.mixtusitsolutions.co.uk` belongs to the RAB Ltd preview.
- `fjord-preview.mixtusitsolutions.co.uk` belongs to the Fjord preview.
- `temp-preview.mixtusitsolutions.co.uk` is the reusable spare/holding preview
  hostname for future one-off demos.

## Inputs To Decide First

- Source repo: `WillDurcan/<source-repo>`
- Site slug / Kubernetes deployment name: `<site-slug>`
- Image name: `ghcr.io/willdurcan/<image-name>`
- Preview host: `<customer>-preview.mixtusitsolutions.co.uk`
- Optional spare host: `temp-preview.mixtusitsolutions.co.uk`
- Spartan GitOps folder:
  `/home/will/spartan-gitops/clusters/spartan/apps/customers/none live and temps/<site-slug>/`
- Customer status: ask Will first. Use this runbook when the answer is
  temporary, non-live, or preview-only.

## Source Repo To-Do

1. Replace template hostnames with the preview host:

```text
template.spartan-home-ops.uk -> <customer>-preview.mixtusitsolutions.co.uk
```

Check at least:

- `k8s/ingress.yaml`
- `site/index.html`
- `site/sitemap.xml`
- `site/robots.txt`
- any canonical, Open Graph, JSON-LD, or manifest URLs
- `scripts/check-site.mjs` if it asserts the preview or production URL
- `README.md`
- `AGENTS.md`

2. Confirm the Ingress host matches the preview hostname:

```yaml
spec:
  ingressClassName: traefik
  rules:
    - host: <customer>-preview.mixtusitsolutions.co.uk
```

3. Run local verification:

```bash
npm run check
docker compose build
kubectl kustomize k8s
```

4. Commit and push the source repo once the site content and manifests are
   ready.

## Social Preview And Favicon To-Do

Before sharing the preview with a customer:

- change `site.config.json` to customer mode and set the exact customer name,
  intended canonical URL, brand-first homepage title, and preview metadata
- replace the template `site/assets/images/social-preview.png`
- replace the template favicon and app icons in `site/assets/icons/`
- confirm the shared link preview metadata uses the intended preview URL or the
  known production URL
- confirm `<title>`, `og:title`, and `twitter:title` use the brand-first preview
  wording, for example `Customer Name - concise offer or page label`
- keep `og:site_name` as the customer brand name
- inspect the final 1200x630 image at full and shared-card size, then record its
  exact SHA-256 in `site.config.json` as `socialPreview.reviewedSha256`
- run `npm run check`

## Location And Map To-Do

For sites with a physical address before sharing the preview:

- confirm the address is real text on the page, not only inside an image or map
- include a direct Google Maps link, preferably a CID URL
- use the `DESIGN-PATTERNS.md` map box until the exact iframe embed is confirmed
- if using an iframe, keep the external Google Maps link as a fallback
- add `hasMap` to JSON-LD when the customer has a confirmed Google listing
- check the map box on mobile and desktop for overlap, contrast, and layout shift

## Spartan GitOps To-Do

1. Copy the app manifests into Spartan GitOps:

```bash
mkdir -p "/home/will/spartan-gitops/clusters/spartan/apps/customers/none live and temps/<site-slug>"
cp -R k8s/. "/home/will/spartan-gitops/clusters/spartan/apps/customers/none live and temps/<site-slug>/"
```

2. In `/home/will/spartan-gitops/clusters/spartan/apps/kustomization.yaml`,
   add:

```yaml
  - ./customers/none live and temps/<site-slug>
```

3. Validate the app folder:

```bash
cd /home/will/spartan-gitops
kubectl kustomize "clusters/spartan/apps/customers/none live and temps/<site-slug>"
```

4. Commit and push the GitOps change.

5. Add the customer dashboard, public probe targets, customer status entry, and
   command-center temporary customer table row with
   `CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md`.

## Cloudflare Tunnel To-Do

Add a Cloudflare Tunnel public hostname for the preview domain:

```text
<customer>-preview.mixtusitsolutions.co.uk -> http://traefik.kube-system.svc.cluster.local
```

This creates the temporary public route. The Kubernetes Ingress still decides
which app receives the request, so the Cloudflare hostname and Ingress `host`
must match exactly.

## Source Repo Promotion To-Do

After the GitOps app folder exists, set the source repo credentials and
variables:

```bash
gh auth token | gh secret set SPARTAN_GITOPS_TOKEN --repo WillDurcan/<source-repo>
gh variable set ENABLE_SPARTAN_PROMOTION --body true --repo WillDurcan/<source-repo>
gh variable set SPARTAN_SITE_SLUG --body <site-slug> --repo WillDurcan/<source-repo>
gh variable set SPARTAN_CUSTOMER_GROUP --body "none live and temps" --repo WillDurcan/<source-repo>
gh variable set IMAGE_NAME --body <image-name> --repo WillDurcan/<source-repo>
```

`SPARTAN_SITE_SLUG` and `IMAGE_NAME` can be omitted only when both names match
the source repository name.

## Verification To-Do

```bash
gh run list --workflow site-ci-cd.yml --branch main --limit 5
kubectl -n public rollout status deployment/<site-slug> --timeout=180s
curl -fsS https://<customer>-preview.mixtusitsolutions.co.uk/healthz
```

Open the preview host in a browser and check desktop and mobile layouts.

## Promotion To Production Later

When the final production hostname is confirmed:

1. Add the production hostname to Cloudflare Tunnel with the same Traefik origin.
2. Add or replace the production host in `k8s/ingress.yaml`.
3. Update canonical URLs, sitemap, robots, Open Graph, JSON-LD, and docs.
4. Commit the source repo and let CI promote the new image tag.
5. Commit the matching GitOps Ingress change if it is not promoted
   automatically.
6. Verify `https://<production-host>/healthz`.

Do not remove the preview host until the production route has been checked.
