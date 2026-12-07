# Model-year change pages — December 6, 2026

Read this before editing `toyota-2027-changes.html` or adding a page on another make's new model year. Mason asked for "a new page on the updated Toyota 2027 changes": TSS 4.0, trim levels and other changes, the Reddit Sentiment Index "from the existing Sienna page", a section on dealer markups, port-installed options and how to negotiate (hire us), visuals and photos over walls of text, and indexing once live.

There was no Sienna page in the repository, on any branch or in the live sitemap on December 6, 2026. The page reuses the Reddit Sentiment Index exactly as the price guides compute it, for the five Toyotas with a per-car Reddit file (RAV4, Camry, Corolla, Tacoma, Tundra). A Sienna price guide would need its own `data/reddit-sentiment/cars/toyota-sienna.json` first.

## How it is built

`data/model-year-pages.json` holds the copy, the lineup, the TSS rows, the port and add-on figures, the steps, the FAQ and the page's `sources`. `scripts/render-model-year-pages.mjs` writes the root file. It takes the page chrome from `car-negotiation-service.html` through `scripts/render-market-pages.mjs`, and styles it with `buying/price-guide.css`, `buying/roundup.css` and the page's own `buying/model-year.css` (`my-*` classes: hairline rules, square corners, no tinted cards, as on the price guides).

```sh
npm run build:model-years   # after changing the data, the script, any of the three stylesheets, a Toyota price guide or the chrome page
npm run check:model-years   # fails when the file drifts
```

Read from other data at build time, so they cannot drift:

- **Trims and prices** for the RAV4, Camry, Corolla, Tacoma and Tundra: each guide's 2027 column in `data/vehicle-pages.json` (`trims.guides`). The lineup's starting price and the "cheapest 2027 over the 2026" bars for those five use the guides' first trim in both year columns. A guide without a 2027 column fails the build.
- **Discount ranges** in the markups chart: every `pay.rows` entry of the five guides.
- **Reddit figures**: `summarizeCar()` on each car file in `reddit.cars`. The dealer-topic notes shown are each car's first theme note about buying (add-ons, fees, markups, packages, discounts or quotes), not servicing. The driver-aids sentence names only the RAV4; the build fails if another car reaches 15 mentions, so the sentence gets rewritten.
- **Photos**: the guides' main photos, credited in the folded "Photo credits" list.

The price guides link back from their "More on the …" list for every guide named in `trims.guides` (`page.guideLink` is the line under the link), so changing that list means `npm run build:vehicles` too. The page is counted by `web-analytics.js` through the `<make>-<year>-changes.html` pattern.

## Rules

- **Source ids are `VEH-MY-<code>-NN`** (`VEH-MY-TOY27-01` to `-30`), one row each in `data/source-registry.csv` with `article_url` set to the page and a `next_review` date. The renderer refuses an outside link that isn't a source or a photo credit, and `scripts/_tests/model-year-pages.test.mjs` checks the registry, the sitemap, `blog.html` (card and ItemList), `llms.txt`, `data/content-inventory.csv`, `docs/seo-execution/query-map.csv` and the guides' links back.
- **Prices are starting MSRP before destination**, except the 4Runner's KBB figure, which includes destination and says so on the bar.
- Driver-assistance claims come from Toyota (the February 2026 TSS 4.0 overview, Toyota Canada's version-by-version list and each model's 2027 release). The page doesn't describe how TSS 4.0 drives: nobody here has driven one.
- No MarketCheck or listings figures. No savings figures for Steer Me Right clients. The plan cards are the guides' short cards.

## What was found (December 6, 2026)

- **TSS 4.0**: RAV4 (2026, from TSS 2.5), Tundra and Sequoia (2027, from 2.5), Sienna (2027, from 2.0). The electric Highlander that Toyota first announced as a 2027 is now the 2028 Highlander, with TSS 4.0, due in early 2027. The 2027 Camry, Corolla, Corolla Cross, Crown, Grand Highlander, 4Runner, Tacoma and Land Cruiser stay on TSS 3.0.
- **ToyotaCare** drops to one year or 10,000 miles on the 2027 Camry, Corolla, Corolla Cross, Tacoma and Tundra (two years or 25,000 on the 2026 Camry, Corolla, Tacoma and Tundra).
- **Sienna**: only the LE FWD is priced ($42,900, against $40,120 at the 2026's launch); the Limited is dropped.
- **Add-ons**: CarWhere's study (through November 24, 2026) now puts Toyota at 29% of 732 quotes with an average of $1,040. The Toyota price guides still quote CarWhere's June figure (37.7%, $1,637); refresh them at their next update.
- **Port-installed options**: Toyota's RAV4 accessory brochure lists a port price (PPO) and a dealer price (DIO) for most items, and the port price is the same or higher on every item charted. The brochure doesn't spell out PPO and DIO.

## Open items for Mason

1. **Read the calls.** "Buy for it, don't wait for it" on TSS 4.0, "a leftover 2026 is the better buy on a carryover", and the expectation of launch markups on the 2027 Sienna were written from the research.
2. **Sienna pricing.** Add the XLE, XSE, Woodland and Platinum prices when Toyota publishes them, and consider a Sienna price guide (it needs its own Reddit file).
3. **Crown and 4Runner rises** are KBB's and the Grand Highlander's Carscoops'; the bars say so. Toyota's own pricing pages weren't read for those three.
4. **Monthly refresh.** With the price guides' refresh, rebuild this page (`npm run build:model-years`), check that no lineup model changed TSS version or price, then update `checkedOn`, the sitemap `lastmod` and the `VEH-MY-TOY27-*` `next_review` dates (January 6, 2027 now).
