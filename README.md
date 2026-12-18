# Steer Me Right website

Source for www.steermeright.com (formerly www.driverightcarbuying.com), a flat-fee car-buying service based in Austin. It is a static HTML site with a few Vercel serverless functions for leads and Stripe checkout. Every push to `main` deploys to production.

## Where things live

Every `.html` file in the repo root is a live page, and its file name is its URL (`about.html` → `/about.html`, `index.html` → `/`). Do not rename or move a root page without adding a redirect in `vercel.json`.

| Path | What it is |
| --- | --- |
| `*.html` (root) | Public pages. Each one is a complete, standalone file: the header, footer and nav are copied into every page, so a site-wide change means editing each page. |
| `buying/` | The current design system and checkout used by the homepage and main pages. `daisy.css` + `drive-right.css` are the shared styles; `houston.css` is the Houston pilot only. `checkout.js` and `app.js` send every plan button straight to Stripe (the car details come after payment), `inquiry.js` runs the no-payment "Talk to Mason" inquiry, and `intake.js` + `intake-chat.js/css` run the chat intake on the Steer Me Right and Steer Me Right Pro payment pages. |
| `styles.css`, `seo-content.css`, `legacy-refresh.css` | The older page components and the shared visual layer that aligns their typography, navigation, colors, and reading layout with the current site. |
| `logo-motion.css/js`, `assets/mascot/` | The header mascot, the approved Mariner Blue Miata beside the wordmark, loaded by every page. It does the first-visit drive-by intro and headlight winks, and also covers the payment-success celebration. The sprites are deployed; their reference sheets stay out of production. |
| `script.js` | Shared page script: mobile menu, lead forms, checkout start, payment verification, analytics, and it loads `openai-ads.js` and `web-analytics.js`. Used by every page except the local quote worksheet. Parts of it are minified onto very long lines, so search for the function name before editing. |
| `accessibility.css/js`, `openai-ads.js`, `privacy-choices.js` | Small shared helpers loaded by pages. `privacy-choices.js` adds the footer ad-measurement opt-out. |
| `assets/` | Images and fonts. `assets/buying/` holds photos and self-hosted fonts for the current design; `assets/external/` holds optimized photos (`source/` keeps the originals); `assets/mascot/` holds the mascot sprites, built by `scripts/build-mascot-sprites.mjs` from `assets/mascot/reference/` (not deployed). |
| `api/` | Vercel serverless functions: `leads`, `checkout-start`, `stripe-webhook`, `purchase-status`, `onboarding`, `car-search` (used by the `/car-search` skill), and the protected `outbox-dispatch` cron. Shared code in `api/_lib/`, tests in `api/_tests/`. |
| `.claude/skills/car-search/` | The `/car-search` Claude Code skill Mason runs for each paid intake. Not deployed. See "Car search" in [docs/implementation-operations.md](docs/implementation-operations.md). |
| `.claude/skills/car-negotiation/` | The `/car-negotiation` skill Mason runs on each dealer reply after a car search: it judges the quote and drafts his next email. Not deployed. Same doc section. |
| `.claude/skills/patch-dealers/` | The `/patch-dealers` skill Mason runs, with Patch connected, to find which open deal each dealer who called or texted belongs to. It only suggests; he confirms each number on the ops page. Not deployed. |
| `.claude/skills/dealer-reply/` | Drafts Mason's next dealer email in his own voice, learned from his sent dealer mail. Mason runs it on a pasted thread. Not deployed. |
| `db/` | PostgreSQL migrations, applied in number order. |
| `vercel.json` | Redirects and security headers. Check with `node scripts/check-redirects.mjs --config-only`. |
| `sitemap.xml`, `robots.txt`, `llms.txt`, `pricing.md` | Public files for search engines and AI assistants. Keep prices in `pricing.md`, `llms.txt` and the homepage plan cards (`index.html#plans`) in sync. |
| `scripts/` | Local tools: site validator, preview servers, draft generators. Not deployed. |
| `data/` | Governed source data (claims, sources, metro and city page data, release gates). Not deployed. |
| `docs/` | Plans, decision records and evidence. Not deployed. See [docs/README.md](docs/README.md). |
| `draft-artifacts/` | Private metro renders and archived hand-authored guide/worksheet previews. Not deployed. Regenerate the metro drafts with `npm run draft:metros`. |
| `motion/legwork/` | Remotion source for the homepage legwork card videos, rendered to `assets/buying/legwork/` by `npm run render` in that folder. Not deployed. See [docs/homepage-legwork-motion-2026-10-23.md](docs/homepage-legwork-motion-2026-10-23.md). |

`.vercelignore` lists everything that stays out of the deployment.

The three released guides and the service comparison pages (`compare-car-buying-services.html`, `used-car-buying-service.html`, `is-caredge-concierge-worth-it.html`, `delivrd-review.html`, `car-buyers-advocate.html`, `car-buying-service-cost.html`, `car-broker-vs-car-buying-service.html`) use `buying/resources.css`. `caredge-alternatives.html`, `delivrd-alternatives.html` and (since December 14, 2026) `car-negotiation-service.html` are landing pages and share `buying/caredge-alternatives.css`. `compare-car-quotes.html` uses `buying/quote-comparison.css/js` and the shared calculation library `buying/quote-worksheet.js`; its private preview uses that same library. The worksheet intentionally loads no measurement scripts. Publication is recorded in `docs/resource-release-2026-10-04.md`.

The seventeen city pages (`car-buying-service-<city>.html`) and their hub `car-buying-service-near-me.html` are generated from `data/market-pages.json` by `npm run build:markets`; do not edit them by hand. `car-buying-concierge.html`, `car-finder-service.html`, `new-car-buying-service.html` and `car-buying-help.html` are hand-edited guide-layout pages. See `docs/seo/2026-11-15-market-and-service-pages.md`.

The vehicle price pages (`<make>-<model>-price.html`, starting with `ford-f-150-price.html`) are generated from `data/vehicle-pages.json` by `npm run build:vehicles`; do not edit them by hand. They load `buying/price-guide.css` on top of the guide layout. See `docs/seo/2026-11-15-vehicle-price-pages.md`.

`reviews.html` (served at `/reviews`) is generated from `data/reviews.json` by `npm run build:reviews`; do not edit it by hand, except to paste a reviews widget between its two marker comments. See `docs/seo/2026-12-17-reviews-page.md`.

## Two page styles

The site is partway through a redesign, so pages come in two families. Match the family of the page you are editing.

- **Current design**: `index.html` (which also carries the plans; `schedule.html` 301s to it since 2026-11-27), `about.html`, `how-it-works.html`, `car-buying-service.html`, `blog.html`, `policy.html`, `texas-local-market-intelligence.html`, `houston.html`, the three service comparison pages, and the `payment-success*.html` pages. They load `buying/daisy.css` and `buying/drive-right.css`, and their markup is scoped under `.dr`. `index.html`, `about.html` and `how-it-works.html` also load `buying/home-wise.css` and `buying/home-wise.js` (body `.dr.wz`); build new sections on those pages from its `wz-*` components. Some of these pages are redirected or `noindex`; the design family does not determine indexability.
- **Legacy components**: the `blog-*.html` posts, the other Texas city pages (`austin.html`, `dallas.html`, and so on), `inquiry.html`, `success.html`, `tesla-fsd-for-sale.html` and the topic pages. They load `styles.css` and `legacy-refresh.css`. Their indexability is governed per page, independent of styling.

Design rules for all pages are in `.ai_rules` (`.cursorrules` points to the same file).

## Rules that trip up edits

- **Homepage asset hashes.** `index.html` loads `buying/drive-right.css`, `buying/app.js`, `script.js` and `logo-motion.css/js` with a `?v=<hash>` suffix. After changing one of those files, run `node scripts/validate-site.mjs`; it prints the new URL to paste into `index.html`.
- **Header mascot on every page.** Every root page's `<head>` ends with the logo-intro gate script and the `logo-motion.css`/`logo-motion.js` tags. A new page copies that block, and a change to either file means updating its `?v=` on every page; `scripts/_tests/seo-release.test.mjs` checks both.
- **Phone menu in the shared header.** On phones (760px and under) the `site-header page-width` header is one row like the homepage's: logo, Get started and a menu button (`data-site-menu-toggle`) that opens the `#site-menu` link panel, toggled by `accessibility.js`. A new page copies the button, the panel and the `<noscript>` style at the end of `<head>` that shows the nav links without JavaScript; `scripts/validate-site.mjs` fails a page that has the button but not that style. Leave the panel's Talk to Mason button out on pages without the inquiry dialog. The homepage, About and How It Works keep their own `wz-header` menu (`buying/home-wise.js`).
- **Pinned legacy Texas pages.** The legacy city pages are pinned by checksum in `data/metro-release.json` (`legacyTexas[].sha256`). Editing one means updating its checksum, or the validator fails.
- **Indexing decisions.** Which pages are indexed, `noindex`, or in the sitemap is a recorded decision (see `docs/seo/`). Do not flip `robots` tags or the sitemap as a side effect of another change.

## Checks

Use Node 24.

```sh
npm ci
node scripts/validate-site.mjs   # page metadata, asset hashes, sitemap, schema
npm run check:api                # syntax check for the serverless functions
npm run check:js                 # all first-party JavaScript, including browser modules and local tools
npm run check:metros             # drafts match their generator
npm run check:markets            # city pages match data/market-pages.json
npm run check:vehicles           # vehicle price pages match data/vehicle-pages.json
npm test
```

CI runs the same list in `.github/workflows/checks.yml`. Site validation also follows local HTML, CSS and browser module resources, rejects references excluded from deployment, and checks their content-hash versions. `npm run check:assets` runs that resource check alone. Database delivery tests use the development-only PGlite PostgreSQL runtime with synthetic records.

`npm run leads:dispatch` retries one due batch of configured lead notifications and reports aggregate counts. It requires a configured destination and scoped database access; see [lead notification recovery](docs/implementation-operations.md#lead-notification-recovery). Connect it to an authorized scheduler for unattended recovery.

## Local preview

`npm run preview` serves the site at `http://127.0.0.1:4175`. API calls return "unavailable" locally, so nothing is charged and no lead is created. Use a Vercel preview deployment for Stripe test purchases.

Other previews: `npm run preview:metros`, `npm run preview:guides`, `npm run preview:worksheet`.

## Working on Windows

The repository works on Windows as well as macOS. Install Node 24 and Git for Windows, then run the same commands as above from PowerShell or Command Prompt.

- `.gitattributes` keeps every file's line endings as LF, because the site checks hash file contents. If a Windows copy was cloned before this file existed, clone it again so the files come down with LF endings.
- `.cursorrules` is a link to `.ai_rules`. Without Windows Developer Mode and `git config core.symlinks true` it checks out as a one-line text file; read `.ai_rules` directly.
- The iMessage sync (`scripts/imessage-sync.mjs`, `scripts/imessage-thread.mjs`) reads Messages on Mason's Mac and only runs there.
- To work on a Windows computer from the Claude app, add this folder in the Claude desktop app on that computer under Settings, Claude Code, Remote Control.

## More detail

- Checkout, leads and onboarding: [docs/implementation-operations.md](docs/implementation-operations.md); the plan-first checkout: [docs/checkout-streamline-2026-10-05.md](docs/checkout-streamline-2026-10-05.md)
- Metro drafts: [docs/metro-execution-2026-09-16.md](docs/metro-execution-2026-09-16.md)
- OpenAI ads tracking: [docs/openai-ads-setup.md](docs/openai-ads-setup.md)
- Fonts: headers are Inter Tight Black caps, subheaders Inter SemiBold, body Inter, and Barlow is only the logo wordmark (rules in `.ai_rules`). The pages load the Latin WOFF2 subsets in `assets/buying/fonts/`, built from the TTF sources there by `node scripts/build-fonts.mjs` (needs `uv`). The TTF sources stay out of the deployment. Font licenses are in the same folder.
