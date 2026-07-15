# Mixtus Website Template Agent Guide

## Current Customer Implementation

This repository now contains the ZS Beauty & Training customer website, based on
the supplied Google Stitch desktop and mobile design export.

- Canonical public identity: `ZS Beauty & Training`
- Intended production URL: `https://zsbeautyandtraining.co.uk`
- Current experience: a single responsive homepage with anchored Treatments,
  Training, About, Contact and Cancellation Policy sections
- Booking and enquiries: telephone link to `+44 7377 537027` plus the published
  ZS social profiles; there is no form submission endpoint or visitor-data
  collection in this release
- Location: readable `Oldham, UK` text and a direct Google Maps search link; no
  unverified map embed or API key
- Share identity: customer-specific 1200x630 artwork and ZS-derived favicon set
- Customer group, GitOps app path and observability placement remain undecided;
  ask whether the site is live/paid or temporary/non-live before changing them

If the booking route, contact data flow, public URL, customer assets or page
structure changes, keep this section and `README.md` aligned.

This repository is the reusable starting point for Mixtus customer websites that
will be deployed to the Spartan Ops cluster.

## What This Repo Provides

- A static website scaffold in `site/`
- A production container built by the root `Dockerfile`
- A Docker-first local preview through `compose.yaml`
- A reusable GitHub Actions workflow for GHCR builds and Spartan GitOps promotion
- App-level Kubernetes reference manifests in `k8s/`
- A hard customer-web rule: public web frontends must not run as one replica
- A favicon, installable icon, and social link preview baseline
- A central `site.config.json` identity contract with CI-enforced link preview
  validation
- iOS-safe viewport metadata and CSS overflow/safe-area guards for mobile Safari
- Reusable UI notes for location/map sections, backgrounds, and opacity
- A customer Grafana dashboard generator plus onboarding runbook
- A customer Cloudflare Load Balancer DR failover runbook

## Replace These For A New Site

- `mixtus-website-template`
- `Mixtus Website Template`
- `template.spartan-home-ops.uk`
- `ghcr.io/willdurcan/mixtus-website-template`
- Any sample copy, metadata, sitemap URLs, and robots/sitemap hostnames
- `site.config.json`: change `mode` to `customer` and set the exact customer
  site name, production URL, homepage title, stylesheet URL, preview alt text,
  and reviewed preview hash
- `site/assets/images/social-preview.png` with customer-specific 1200x630 artwork
- `site/assets/icons/` with customer-specific favicon and app icons
- Open Graph, Twitter card, and manifest metadata that points at the production
  customer URL and replacement assets

## Primary Working Files

- `site/index.html`
- `site/404.html`
- `site/assets/`
  (when changing layout CSS, bump the stylesheet query string in every public
  HTML page and in `site.config.json`)
- `site/nginx.conf`
- `site.config.json`
- `scripts/check-site.mjs`
- `scripts/generate-template-assets.mjs`
- `scripts/render-customer-dashboard.mjs`
- `Dockerfile`
- `compose.yaml`
- `.github/workflows/site-ci-cd.yml`
- `k8s/`
- `DESIGN-PATTERNS.md`
- `TEMPORARY-DOMAIN-RUNBOOK.md`
- `CUSTOMER-DOMAIN-CUTOVER-RUNBOOK.md`
- `CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md`
- `CUSTOMER-DR-FAILOVER-RUNBOOK.md`

## Deployment Wiring For A Real Site

- Before choosing paths or observability placement, ask Will:
  `Is this a live paid customer website, or a temporary/non-live preview?`
- If the answer is live/paid, use customer group `live customer sites`,
  command-center table `Live Customer Websites`, and customer status table
  `Live active customers / websites`.
- If the answer is temporary/non-live/preview-only, use customer group
  `none live and temps`, command-center table `Temporary / Non-live Customers`,
  and customer status table `Non-live / temporary previews`.
- Kubernetes namespace: `public`
- Spartan GitOps path: `clusters/spartan/apps/customers/live customer sites/<site-slug>` for live sites, or `clusters/spartan/apps/customers/none live and temps/<site-slug>` for temporary previews
- Image repo: `ghcr.io/willdurcan/<image-name>`
- Temporary preview host pattern: `<customer>-preview.mixtusitsolutions.co.uk`
- Container port: `8080`
- Health endpoint: `GET /healthz`
- Promotion secret: `SPARTAN_GITOPS_TOKEN` in the source GitHub repo
- Promotion variable: `ENABLE_SPARTAN_PROMOTION=true` once the GitOps app folder exists
- Promotion variable: `SPARTAN_CUSTOMER_GROUP` must match the answer:
  `live customer sites` or `none live and temps`
- Promotion variable: `SPARTAN_GITOPS_APP_PATH` can override the full GitOps app path when needed
- Production domain cutover process:
  `CUSTOMER-DOMAIN-CUTOVER-RUNBOOK.md`
- Customer observability setup:
  `CUSTOMER-GRAFANA-DASHBOARD-RUNBOOK.md`
- Customer public DR failover setup:
  `CUSTOMER-DR-FAILOVER-RUNBOOK.md`

## Architecture Contract

- Source repo builds and pushes `latest` plus `sha-<commit>` image tags.
- Source repo CI updates only this app's `deployment.yaml` image tag in
  the grouped app path in `WillDurcan/spartan-gitops`.
- Flux applies the GitOps commit from inside Spartan.
- GitHub-hosted Actions must not call `kubectl` for routine website deploys.
- New public sites should use namespace `public` unless a different trust
  boundary is documented.
- Use `Deployment` + `ClusterIP Service` + `Ingress` + `NetworkPolicy`.
- Public web frontends, including previews, must run `replicas: 3` or higher.
- Never ship a website frontend to Spartan with `replicas: 1`.
- Do not use a direct `NodePort` or pod-level public exposure for normal sites.
- Public DR failover is not active until Cloudflare Load Balancing has healthy
  primary and DR pools for that hostname; standalone health checks do not move
  traffic.
- Every public customer website should have customer-specific Grafana panels,
  blackbox probe targets, a private Grafana link, and a Service Hub link where
  appropriate.
- During new-site onboarding, also update Spartan GitOps customer status in
  `clusters/spartan/apps/customers/README.md` and the live or temporary customer
  table in `clusters/spartan/platform/observability/dashboards/spartan-cluster-overview.json`.

## Brand And Link Preview Contract

- Treat the shared-link identity and thumbnail as part of the initial customer
  build, not as launch cleanup. Configure them as soon as the exact brand name
  and intended public URL are known.
- Change `site.config.json` from `mode: template` to `mode: customer`. This file
  is the canonical contract for `siteName`, `siteUrl`, `homeTitle`, stylesheet
  URL, and social preview details. Do not duplicate those constants in
  `scripts/check-site.mjs`.
- Keep `site/assets/images/social-preview.png` as a real 1200x630 image unless
  the customer deliberately uses another path and updates the metadata/checks.
- Replace the generated template card during the first design pass. Prefer the
  customer's strongest logo/photo/brand assets and make the exact customer name
  clearly legible on the card unless approved artwork deliberately calls for an
  image-only treatment. A fallback card must still be polished and
  customer-specific; never recolour or rename the `MW` template card and call it
  finished.
- Visually inspect the final social preview at full size and at a small shared-
  message-card scale. Check crop, safe margins, contrast, spelling, logo quality,
  text overlap, and whether the customer identity is immediately clear. Only
  after that inspection, record the exact file hash in
  `site.config.json` as `socialPreview.reviewedSha256`:
  `sha256sum site/assets/images/social-preview.png`.
- Any later preview-image edit invalidates that review. Inspect the new file and
  update `reviewedSha256`; never change the hash merely to silence the check.
- Set link preview titles explicitly in the page `<head>`, using a brand-first
  pattern such as `Customer Name - concise offer or page label`.
- Keep `<title>`, `og:title`, and `twitter:title` aligned for each shareable
  page, and keep `og:site_name` as the customer brand name.
- Apply the full Open Graph/Twitter card block to every public/shareable HTML
  page, not just the homepage. When importing from Stitch or another non-template
  source, audit the page heads manually before launch.
- Do not add duplicate visible brand text just to influence link previews. If
  the brand is already shown in a logo image, leave the visible layout alone and
  put the preview title in metadata.
- Keep Open Graph and Twitter image metadata pointed at the production customer
  URL once known.
- Do not rely on favicon, Apple touch icon, or manifest icons for shared-message
  cards; use an absolute `og:image`/`twitter:image` with type, dimensions, and
  alt text.
- Keep favicon links, Apple touch icon, installable manifest icons, and
  `site.webmanifest` in sync with `site/assets/icons/`.
- Do not leave the template `MW` icon or social preview in a finished customer
  site.
- `npm run check` automatically scans every HTML page under `site/`. Every page
  without `noindex` must have an aligned `<title>`, `og:site_name`, `og:title`,
  `twitter:title`, descriptions, production `og:url`, and the full large-image
  preview block from `site.config.json`. It also rejects template identity in
  customer pages, the marked template preview artwork, wrong dimensions, and an
  image changed since visual review. Fix the page, config, or artwork; do not
  weaken or delete these checks for a customer build.
- `npm run generate:assets` is template-only and deliberately refuses to run in
  customer mode so it cannot overwrite finished customer artwork.

## Location, Background, And Opacity Contract

- Use `DESIGN-PATTERNS.md` for Google Maps/location sections and opacity rules.
- For physical-location sites, include readable address text, a stable map box,
  and a direct Google Maps link. Use the Google Maps CID URL when available.
- Only use a Google Maps iframe after the exact embed is confirmed; keep the
  external Google Maps link as the fallback.
- Do not add Google API keys or custom map scripts for normal static sites.
- Do not set `opacity` on containers that include text. Put decorative
  background images on pseudo-elements and fade only those layers.
- Keep decorative background texture subtle, usually around `.08` to `.16`
  opacity, and verify text contrast on mobile and desktop.

## Safe Operating Notes

- Treat Spartan as shared production infrastructure.
- Scope deploy/debug work to the one customer site being changed.
- Do not write code or change deployment wiring in any other repository unless
  Will has explicitly confirmed that repo is in scope for the task.
- Do not change repo access, GitHub secrets, shared credentials, ingress, TLS,
  or access-control wiring outside the target app unless Will explicitly asks.
- Do not restart or mutate unrelated Spartan services for a website content change.
- Do not run a failover drill by scaling a primary website down until the
  Cloudflare Load Balancer already has healthy primary and DR pools.
- Do not edit shared Traefik, Flux, Cloudflare, sealed-secrets, observability,
  namespace baseline, or platform manifests as part of a routine site deploy.
- New-site onboarding is the exception where the target app, customer dashboard,
  public probe targets, private links, customer status index, and command-center
  customer table are intentionally updated together.
- If routing, deployment wiring, assets, forms, booking/payment integration, or
  verification flow changes, update `AGENTS.md` and `README.md` in the same change.

## Verification Shortlist

- `npm run check`
- `docker compose build`
- `docker compose up --build --force-recreate`
- `kubectl kustomize k8s`
- `node scripts/render-customer-dashboard.mjs --customer-name "<Customer>" --site-slug <site-slug> --customer-status live --public-url https://<host> >/tmp/customer-dashboard.json`
- `gh run list --workflow site-ci-cd.yml --branch main --limit 5`
- `kubectl -n public rollout status deployment/<site-slug> --timeout=180s`
- `curl -fsS https://<host>/healthz`
- For DR-enabled sites:
  `CUSTOMER-DR-FAILOVER-RUNBOOK.md` public, primary, DR, and Cloudflare pool
  checks
