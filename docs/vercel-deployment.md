# Private Vercel hosting

The owner requested deployment as `chinese-learning` on 2026-10-15 and confirmed
authorization to host the textbook material for private use only. This does not
authorize public textbook distribution.

The project belongs to `kevin-purnomos-projects`. Vercel Authentication is enabled
for **All Deployments** (`ssoProtection.deploymentType=all`). Keep that setting
enabled, and do not add protection exceptions or public share links.

Preview receives `CHINESE_VERCEL_PROTECTED_PREVIEW=1`. Its proxy checks
`VERCEL=1`, `VERCEL_ENV=preview`, and a hostname matching `VERCEL_URL` or
`VERCEL_BRANCH_URL`.

The owner subsequently requested full Production deployment at
`chinese.kevinpurnomo.my.id`. Production receives
`CHINESE_VERCEL_PROTECTED_PRODUCTION=1` and
`CHINESE_VERCEL_PRODUCTION_HOST=chinese.kevinpurnomo.my.id`. The proxy requires
`VERCEL=1`, `VERCEL_ENV=production`, and a hostname matching that configured host,
`VERCEL_URL`, or `VERCEL_PROJECT_PRODUCTION_URL`. Each opt-in applies only to its
own environment. These are deployment settings, not authentication mechanisms:
Vercel Authentication supplies access control. Local loopback access remains
available.

## Custom domain

`chinese.kevinpurnomo.my.id` is attached to the Production environment of
`chinese-learning`. Vercel verified ownership and reported the existing DNS
configuration as correct, with no conflicts or required changes. No DNS records
or nameservers were edited during deployment. Vercel manages the domain's HTTPS
certificate.

Keep Vercel Authentication set to All Deployments so it also covers this custom
Production hostname. Adding a domain does not authorize public textbook access.
Existing learner records remain in each browser origin's IndexedDB; use the
Settings backup export/import to move records from localhost or a preview URL.

`vercel.json` installs pinned Python `jsonschema` into a temporary build directory
before running the existing corpus validation and Next.js webpack build. Node.js
22 is selected in the Vercel project. Every server function trace includes the
private corpus, schemas, indexes, and source files checked by the Express catalog.
Canonical content is never moved into `public/`.

The checkout is linked through the Vercel CLI. GitHub integration is connected;
future pushes can trigger deployments. Direct CLI deployments need no commit
or git push. `.vercelignore` excludes local
credentials, environment files, tool configuration, dependencies, and test output.
The `.vercel/` link and `.env.local` remain ignored local state.

To deploy the current checkout again:

```bash
vercel deploy -y --no-wait --scope kevin-purnomos-projects
vercel inspect <preview-url> --scope kevin-purnomos-projects

# Explicitly requested Production deployment:
vercel deploy --prod -y --no-wait --scope kevin-purnomos-projects
vercel inspect <production-url> --scope kevin-purnomos-projects
```

Vercel classified this project's first upload as Production despite an explicit
Preview target. That upload was cancelled before it became ready. With the
owner's approval, a separate static placeholder containing no application code
or textbook content initialized the Production target. The subsequent approved
Production app deployment replaces that placeholder. The placeholder's static
build settings apply only to its own deployment; the repository's `vercel.json`
builds the Next.js app.

Deployment readiness is checked through the Vercel API/CLI. It does not establish
browser, physical-device, installed-PWA, or service-worker rollover acceptance.

## Deployment evidence, 2026-10-15

- Project: [chinese-learning](https://vercel.com/kevin-purnomos-projects/chinese-learning).
- App: [protected Preview](https://chinese-learning-cnzyl53ud-kevin-purnomos-projects.vercel.app),
  deployment `dpl_2f9vth1ca9G5758qw7JL8dyUhyL2`, confirmed **Ready** by Vercel.
- Initial Production used the approved static placeholder,
  `dpl_AFot2eEFoTcRrNsNBGUvya9qZxVh`; see the subsequent Production record below.
- Cloud corpus validation, Next.js compilation, type checking, server tracing,
  output deployment, and build-cache upload completed successfully.
- Local production build, lint, typecheck, 84 Vitest tests (including nine hosting
  boundary cases), and six Python retrieval tests passed. Corpus and Express
  inputs were present in all 23 local app server trace manifests.
- The deployed URL was not fetched or browser-tested. No physical-device,
  installed-PWA, or service-worker rollover acceptance is claimed.
- Deployed directly from the checkout; no git push was performed.

## Production custom-domain evidence, 2026-10-15

- [Private Production app](https://chinese.kevinpurnomo.my.id), deployment
  `dpl_HFhLcFVqPiEuLDCq8GA4ZpMeinK6`, confirmed **Ready** with target Production
  by the Vercel API and CLI.
- Vercel's alias API confirms `chinese.kevinpurnomo.my.id` points to that exact
  deployment. Domain verification reports configured correctly, verified
  ownership, no DNS conflicts, and no DNS changes required.
- Vercel Authentication continues to protect All Deployments, including the
  custom domain. The original static placeholder is superseded.
- Local production build and corpus reconciliation, lint, typecheck, and all
  91 Vitest tests passed, including 16 hosting-boundary cases. The cloud build
  also completed successfully.
- The website was not fetched or browser-tested. No new browser/E2E,
  physical-device, installed-PWA, or service-worker rollover acceptance is claimed.
- Deployed directly from the checkout; no git push or DNS edit was performed.
