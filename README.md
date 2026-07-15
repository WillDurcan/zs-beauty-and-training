# Mixtus Website Template

Reusable Spartan-ready static website template for Mixtus customer sites.

This repo is designed to be cloned or used as a GitHub template, customized for
a customer, then deployed through the same source-repo-to-Spartan-GitOps pattern
used by ALMLEC, Fjord, Mixtus, and AVA.

## Quick Start For A New Website

1. Create or clone a new customer repo from this template.
2. Open `site.config.json`, change `mode` from `template` to `customer`, and set
   the exact customer `siteName`, production `siteUrl`, brand-first `homeTitle`,
   stylesheet URL, and social preview fields. This is the canonical identity
   contract used by the automated site check.
3. Search and replace:
   - `mixtus-website-template`
   - `Mixtus Website Template`
   - `template.spartan-home-ops.uk`
   - `ghcr.io/willdurcan/mixtus-website-template`
4. Build the customer website in `site/`.
   Use `DESIGN-PATTERNS.md` for reusable location/map boxes, image background
   overlays, opacity rules, and the built-in iOS-safe viewport baseline. Keep
   `viewport-fit=cover`, safe-area gutters, and `min-width: 0`/`max-width: 100%`
   layout guards when adapting from Stitch or another export, and bump the
   stylesheet query string whenever shipping layout CSS fixes.
5. During the first design pass, replace the template social preview and favicon
   assets:
   - `site/assets/images/social-preview.png`
   - `site/assets/icons/favicon.ico`
   - `site/assets/icons/favicon-16x16.png`
   - `site/assets/icons/favicon-32x32.png`
   - `site/assets/icons/apple-touch-icon.png`
   - `site/assets/icons/android-chrome-192x192.png`
   - `site/assets/icons/android-chrome-512x512.png`
6. Visually inspect `site/assets/images/social-preview.png` at full size and at
   a small shared-message-card scale. Check spelling, crop, contrast, safe
   margins, logo quality, and text overlap. Once the exact final file passes,
   record its hash under `socialPreview.reviewedSha256` in `site.config.json`:

```bash
sha256sum site/assets/images/social-preview.png
```

7. Keep the Open Graph, Twitter card, favicon, and `site.webmanifest` metadata
   pointed at the customer production URL and replacement assets. Shared-link
   titles should be explicit metadata, not copied into visible page text just to
   affect previews.
   `scripts/check-site.mjs` automatically scans all HTML pages and validates
   their share metadata against `site.config.json`; add only genuinely
   customer-specific content checks rather than duplicating identity constants.
8. Run `npm run check`. Customer mode fails if template identity/artwork remains,
   if a shareable page has incomplete or inconsistent metadata, or if the social
   image no longer matches the visually reviewed hash.
9. Ask Will whether this is a live paid customer website or a temporary/non-live
   preview. Use that answer for the customer group, GitOps folder, and Grafana
   command-center table:
   - Live paid customer: `live customer sites`, `Live Customer Websites`
   - Temporary/non-live preview: `none live and temps`, `Temporary / Non-live Customers`
10. Use `TEMPORARY-DOMAIN-RUNBOOK.md` if the site needs a preview hostname before
   the final production domain is ready.
11. Use `CUSTOMER-DOMAIN-CUTOVER-RUNBOOK.md` when moving a customer production
   domain from an external platform onto Spartan through Cloudflare Tunnel.
12. Create the matching Spartan GitOps folder:

```text
/home/will/spartan-gitops/clusters/spartan/apps/customers/live customer sites/<site-slug>/
/home/will/spartan-gitops/clusters/spartan/apps/customers/none live and temps/<site-slug>/
```

13. Add the folder to:

```text
/home/will/spartan-gitops/clusters/spartan/apps/kustomization.yaml
```

14. Add the customer Grafana dashboard, public probes, private links, customer
    status entry, and command-center customer table row with
    `CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md`.
15. Add source repo secrets/variables:

```bash
gh auth token | gh secret set SPARTAN_GITOPS_TOKEN --repo WillDurcan/<source-repo>
gh variable set ENABLE_SPARTAN_PROMOTION --body true --repo WillDurcan/<source-repo>
gh variable set SPARTAN_SITE_SLUG --body <site-slug> --repo WillDurcan/<source-repo>
gh variable set SPARTAN_CUSTOMER_GROUP --body "<live customer sites|none live and temps>" --repo WillDurcan/<source-repo>
gh variable set IMAGE_NAME --body <image-name> --repo WillDurcan/<source-repo>
```

`SPARTAN_SITE_SLUG` and `IMAGE_NAME` default to the GitHub repo name when they
are omitted. Set them explicitly when the Kubernetes deployment name or GHCR
image name differs from the repo name.

`SPARTAN_CUSTOMER_GROUP` is required for normal promotion. Ask first, then set it
to `live customer sites` for paid/live sites or `none live and temps` for
preview-only sites. Use `SPARTAN_GITOPS_APP_PATH` only when a site needs an exact
custom GitOps path.

After the primary production route, rollout, and customer dashboard are healthy,
use `CUSTOMER-DR-FAILOVER-RUNBOOK.md` if the customer needs public failover from
primary Spartan to Spartan DR through Cloudflare Load Balancing.

## Local Development

Run checks:

```bash
npm run check
```

Quick static preview:

```bash
npm run dev:static
```

Open:

```text
http://localhost:8080
```

Docker preview:

```bash
npm run dev
```

Open:

```text
http://localhost:4080
```

Regenerate the placeholder template assets if you intentionally change the
template brand treatment:

```bash
npm run generate:assets
```

Generate a customer Grafana dashboard JSON during onboarding:

```bash
npm run render:dashboard -- \
  --customer-name "Customer Name" \
  --site-slug customer-site \
  --dashboard-slug customer \
  --customer-status live \
  --public-url https://customer-domain.co.uk \
  --hosts https://customer-domain.co.uk,https://www.customer-domain.co.uk,https://customer-preview.mixtusitsolutions.co.uk \
  --output /home/will/spartan-gitops/clusters/spartan/platform/observability/dashboards/customer-customer-overview.json
```

## Deployment Contract

- Image repo: `ghcr.io/willdurcan/<image-name>`
- Runtime: `nginxinc/nginx-unprivileged:alpine`
- Container port: `8080`
- Health endpoint: `GET /healthz` returns `ok`
- Kubernetes namespace: `public`
- Kubernetes deployment: `<site-slug>`
- Spartan GitOps target: the correct grouped customer status path under `clusters/spartan/apps/customers/`
- GitOps promotion path: controlled by `SPARTAN_CUSTOMER_GROUP` or the exact `SPARTAN_GITOPS_APP_PATH`
- Required status decision: live paid customer or temporary/non-live preview
- Temporary preview host pattern: `<customer>-preview.mixtusitsolutions.co.uk`
- Public web frontend replicas: `3` minimum
- Social preview image: `site/assets/images/social-preview.png`
- Favicons and installable icons: `site/assets/icons/`
- Customer dashboard: `customer-<customer-slug>-overview` in Spartan Grafana
- Optional DR public failover:
  `CUSTOMER-DR-FAILOVER-RUNBOOK.md`
- Repository scope: do not write code or deployment changes outside the target
  site repo unless Will explicitly confirms that extra repo is in scope
- Service safety: site work must not restart, scale, reroute, or mutate any
  unrelated Spartan service

## Spartan Publication Flow

```text
Commit in WillDurcan/<source-repo>
  -> GitHub Actions checks the site
  -> Docker Buildx builds linux/amd64 and linux/arm64 images
  -> GHCR receives:
       ghcr.io/willdurcan/<image-name>:latest
       ghcr.io/willdurcan/<image-name>:sha-<commit>
  -> GitHub Actions promotes the sha-<commit> tag into Spartan GitOps
  -> Flux applies the GitOps revision to Spartan
  -> Kubernetes rolls public/deployment/<site-slug>
  -> Traefik serves the preview or production host
```

GitHub Actions needs two different credentials:

- `GITHUB_TOKEN` publishes to GHCR from the source repo.
- `SPARTAN_GITOPS_TOKEN` writes the image tag change to
  `WillDurcan/spartan-gitops`.

Flux does not use `SPARTAN_GITOPS_TOKEN`; Flux watches Spartan GitOps from inside
the cluster and applies whatever is committed there.

The promotion workflow requires the customer group unless an exact
`SPARTAN_GITOPS_APP_PATH` is set. For live paid sites:

```bash
gh variable set SPARTAN_CUSTOMER_GROUP --body "live customer sites" --repo WillDurcan/<source-repo>
```

For temporary/non-live preview sites:

```bash
gh variable set SPARTAN_CUSTOMER_GROUP --body "none live and temps" --repo WillDurcan/<source-repo>
```

## No One-Replica Websites

Public web frontends, including preview websites, must not run as a single pod on
Spartan. The baseline is:

- `spec.replicas: 3`
- `topologySpreadConstraints` by `kubernetes.io/hostname`
- `whenUnsatisfiable: ScheduleAnyway`
- multi-arch images for `linux/amd64,linux/arm64`

Stateful APIs, databases, PVC-backed services, and single-writer workloads are
separate. Do not blindly scale those to 3; document their scaling design.

## Social Preview And Favicons

The template includes a tidy 1200x630 placeholder preview and a full favicon set,
but customer mode cannot ship that placeholder. `site.config.json` is the single
identity contract, and CI checks every shareable HTML page against it.

For link preview titles, use a brand-first pattern in metadata:

```text
Customer Name - concise offer or page label
```

Set the same title in `<title>`, `og:title`, and `twitter:title`, and set
`og:site_name` to the customer brand name. Do not add duplicate visible brand
text to the page just to influence previews; if the brand is already represented
by a logo image, keep the layout clean and put the preview wording in the page
head metadata.

For a customer site, replace the artwork and keep these in sync:

- `site.config.json`, including `mode: customer` and the exact reviewed image
  SHA-256
- homepage `<title>`
- homepage Open Graph metadata
- homepage Twitter card metadata
- every other public/shareable page's `<title>`, Open Graph metadata, and
  Twitter card metadata
- `site/site.webmanifest`
- `site/assets/images/social-preview.png`
- `site/assets/icons/`

Visually inspect the final image at full and thumbnail size before recording its
hash. The hash deliberately makes `npm run check` fail after any unreviewed image
change. Customer mode also rejects the generated template artwork, template site
name/URL in public pages, incomplete card metadata, titles that do not start with
the configured customer name, and duplicate `og:url` values.

When adapting a Stitch export or any site that did not start from this template,
manually audit each page head for the complete link-preview block. A favicon,
Apple touch icon, or manifest icon is not enough for large iMessage/social cards;
the public page must include an absolute `og:image`/`twitter:image`, image type,
1200x630 dimensions, alt text, and `summary_large_image`.

Use the customer production URL in social metadata even when a preview hostname
is also live, once the production hostname is known.

## Location, Maps, And Visual Layers

For physical-location customer sites, follow `DESIGN-PATTERNS.md`.

The default location pattern is:

- readable address and visit facts in HTML
- a stable framed map box with `min-height` or `aspect-ratio`
- a direct Google Maps link, preferably `https://www.google.com/maps?cid=<place-id>`
- optional Google Maps iframe only after the exact embed is confirmed
- `hasMap` in JSON-LD for LocalBusiness, Restaurant, Organization, or Place
  pages where the listing is confirmed

For backgrounds and opacity:

- do not put `opacity` on a text-containing parent
- fade decorative `::before` or `::after` layers instead
- keep decorative texture around `.08` to `.16`
- use overlays or gradients for image-backed text sections
- verify text contrast and layout on mobile and desktop

## Customer Observability

Every public customer website should have a customer-specific Grafana dashboard,
blackbox probe targets, a private links entry, and a Service Hub link where
appropriate.

Use `CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md` during onboarding. The helper script
renders a dashboard JSON with the same baseline panels used by the live customer
dashboards:

```bash
npm run render:dashboard -- --customer-name "Customer Name" --site-slug customer-site --customer-status live --public-url https://customer-domain.co.uk
```

That same GitOps change should also update
`clusters/spartan/apps/customers/README.md` and the Spartan Private Command
Center dashboard so the site appears under either `Live Customer Websites` or
`Temporary / Non-live Customers`.

## Customer DR Failover

For customers that need public failover, use
`CUSTOMER-DR-FAILOVER-RUNBOOK.md` after the normal primary deployment, domain
cutover, and observability setup are healthy.

DR protection requires both origins and the public routing layer:

- primary Spartan deployment, service, ingress, and `/healthz`
- DR Spartan deployment, service, ingress, and `/healthz`
- primary and DR Cloudflare Tunnel routes
- a Cloudflare Load Balancer with customer-specific monitor and pools

Healthy DR pods or standalone health checks do not move customer traffic. The
Cloudflare Load Balancer is the public failover control point.

## Manual Promotion Fallback

Use this only when the image built but the GitOps promotion failed:

```bash
cd /home/will/spartan-gitops
git pull --ff-only

export IMAGE_TAG=sha-<commit>
export SITE_SLUG=<site-slug>
export CUSTOMER_GROUP="live customer sites"
export IMAGE_REPO=ghcr.io/willdurcan/<image-name>
export FILE="clusters/spartan/apps/customers/${CUSTOMER_GROUP}/${SITE_SLUG}/deployment.yaml"
export IMAGE=${IMAGE_REPO}:${IMAGE_TAG}

python3 - <<'PY'
import os
import re
from pathlib import Path

file = Path(os.environ["FILE"])
image = os.environ["IMAGE"]
repo = os.environ["IMAGE_REPO"]
text = file.read_text()
new, count = re.subn(rf"image:\s+{re.escape(repo)}:[^\s]+", f"image: {image}", text, count=1)
if count != 1:
    raise SystemExit(f"Could not update image in {file}")
file.write_text(new)
PY

kubectl kustomize clusters/spartan/apps/customers/${SITE_SLUG}
git add "$FILE"
git commit -m "Update ${SITE_SLUG} image to ${IMAGE_TAG}"
git push origin main

flux reconcile source git flux-system -n flux-system
flux reconcile kustomization flux-system -n flux-system --with-source
kubectl -n public rollout status deployment/${SITE_SLUG} --timeout=180s
curl -fsS https://<host>/healthz
```

## Definition Of Done

- Source repo has `AGENTS.md` and `README.md` with exact wiring.
- Site runs locally through Docker.
- `npm run check` passes.
- GitHub Actions builds a multi-arch image.
- `SPARTAN_GITOPS_TOKEN` exists in the source repo.
- `ENABLE_SPARTAN_PROMOTION=true` is set after the GitOps app folder exists.
- `SPARTAN_CUSTOMER_GROUP` or `SPARTAN_GITOPS_APP_PATH` matches the grouped GitOps folder.
- CI promotion commits the immutable image tag into `spartan-gitops`.
- GitOps app folder is included from `clusters/spartan/apps/kustomization.yaml`.
- Customer identity is set in `site.config.json`; the social preview and favicon
  assets are replaced, linked, visually reviewed, and checked.
- Customer Grafana dashboard, public probe targets, private link, customer
  status entry, command-center customer table row, and Service Hub link are
  added in Spartan GitOps where applicable.
- DR failover is either completed with `CUSTOMER-DR-FAILOVER-RUNBOOK.md` or
  explicitly marked out of scope for this customer.
- Public web frontend is 3 replicas minimum.
- Flux reports the latest GitOps revision as ready.
- Kubernetes rollout succeeds.
- Live `/healthz` returns `ok`.
- Any deviation from the standard architecture is documented.
