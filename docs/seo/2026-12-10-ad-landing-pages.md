# Paid-search landing pages (December 10, 2026)

`instead-of-delivrd.html` and `instead-of-caredge.html` are where Google Ads clicks on competitor-name searches land. Mason asked for pages that look like the homepage with a hero that answers the search.

- **Generated.** `scripts/render-ad-landing-pages.mjs` copies `index.html` and changes only the title, description, social tags, canonical, the hero `h1` and the hero lead. It drops the homepage's JSON-LD. Edit the `pages` list in that script, never the two HTML files.
- **Rebuild after every homepage change:** `npm run build:adpages`. `npm run check:adpages` (in CI) fails when they are stale. This includes the January 15, 2027 price change; the hero prices in the script need changing by hand that day too.
- **`noindex, follow`, self-canonical, off the sitemap, not linked from the site.** They duplicate the homepage, so they must not be indexed. Because they are noindex they are not in `web-analytics.js`.
- **Competitor facts in the hero** (Delivrd $1,000 and new cars only; CarEdge's concierge up to $999, with a $699 sale to December 31, 2026) come from `delivrd-alternatives.html` and `caredge-alternatives.html`. When a recheck on the schedule in `2026-10-18-competitor-comparison-pages.md` changes one, change the script and rebuild. Never call Steer Me Right a broker here.
- They carry all three plan cards because they are copies of the homepage.
