# ZS Beauty & Training

Customer website for ZS Beauty & Training in Oldham. The site is a static,
responsive build based on the supplied Google Stitch desktop and mobile designs,
packaged for the standard Mixtus-to-Spartan delivery workflow.

## Website

- Production identity: `https://zsbeautyandtraining.co.uk`
- Main source: `site/index.html`
- Styles: `site/assets/css/styles.css`
- Customer images and share artwork: `site/assets/images/`
- Favicons and installable icons: `site/assets/icons/`
- Canonical metadata contract: `site.config.json`

The first release is an intentional one-page experience. Header, footer and
mobile navigation link to the Treatments, Training, About, Contact and
Cancellation Policy sections on the homepage, so there are no placeholder or
dead internal routes.

Appointment and training enquiries use the published ZS telephone number and
social profiles. The site does not pretend to submit a form or collect visitor
details without a confirmed delivery endpoint. If online booking or a contact
backend is added later, update this README and `AGENTS.md` with the exact data
flow and verification steps.

## Local development

Run the repository checks:

```bash
npm run check
```

Quick static preview:

```bash
npm run dev:static
```

Open `http://localhost:8080`.

Production-container preview:

```bash
npm run dev
```

Open `http://localhost:4080`. The health endpoint is available at
`http://localhost:4080/healthz`.

## Customer identity and assets

`site.config.json` is the single source of truth for the customer name,
production URL, homepage title, cache-busted stylesheet URL and social preview.
The social card is a visually reviewed 1200x630 customer asset, and its exact
SHA-256 is recorded in the config. Any future edit requires another full-size
and thumbnail inspection before the hash is updated.

The page uses only project-local customer and Stitch-supplied imagery. The
Google Fonts stylesheet is the only external visual dependency.

## Deployment contract

- Runtime: `nginxinc/nginx-unprivileged:alpine`
- Container port: `8080`
- Health endpoint: `GET /healthz`
- Kubernetes namespace: `public`
- Public website replica minimum: `3`
- Images: `latest` and immutable `sha-<commit>` tags in GHCR
- Promotion: source CI updates this app through Spartan GitOps; Flux deploys it

Deployment classification has deliberately not been selected during the website
build. Before changing customer-group paths, observability placement or enabling
promotion, confirm whether this is a live paid customer site or a temporary,
non-live preview and follow the relevant repository runbook.

Do not use GitHub-hosted Actions to run routine `kubectl` deployments. Do not
mutate shared Spartan infrastructure as part of a website content release.
