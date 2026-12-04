# Used-EV guide (2026-12-03)

`blog-used-ev-pros-cons-risks.html` was a 415-word noindex post. A Bing audit on December 3, 2026 asked Mason to expand it or leave it hidden; he chose to expand it ("Yes, rewrite it"). It is now a sourced guide in the current guide layout (`buying/resources.css`, same chrome as `blog-used-car-inspection-checklist.html`), indexable, self-canonical, in the sitemap, on the resources hub, in `llms.txt` and measured by `web-analytics.js`. The URL did not change. It is hand-authored, not generated.

Search phrases it answers: "buying a used EV", "should I buy a used electric car", "used EV battery health", "used EV battery warranty", "used EV pros and cons".

## What the old post got wrong

- "By federal mandate" every EV has an 8-year/100,000-mile battery warranty. There is no such rule. The federal emissions warranty (40 CFR 85.2103) lists EV batteries for 8 years/80,000 miles, covers defects and not capacity, and is optional before model year 2027. A test keeps the phrase out.
- "30% to 50% below sticker" after two years, "$60 a month" more for insurance and a $400 water pump had no source. They are replaced by iSeeCars, Insurify and Mitchell figures.
- It offered the $395 plan for a used car. Used and CPO cars are Pro only since November 29, 2026.

## Rules

- Every outside link has its own `ARTICLE-USEDEV-NN` row in `data/source-registry.csv`, dated, and every row has a link. `scripts/_tests/public-resources.test.mjs` enforces both, the Pro-only checkout link and the tax-credit sentence.
- Study figures are named as the publisher's own sample (Geotab is telematics and fleet-heavy, Recurrent is owners who signed up, iSeeCars uses asking prices). Keep those qualifiers.
- The warranty table is each maker's current terms. An older car follows its own booklet, and the page says so. Don't turn the table into a promise about a model year we haven't read the booklet for.
- No promise about what we check on a used EV beyond what `used-car-buying-service.html` says.
- California's battery warranty rule for 2026 and later models (13 CCR 1962.8) is left out: Congress disapproved the waiver (Pub. L. 119-16) and California is suing. Add it only once that is settled.

## Refresh

Registry rows carry `next_review` of 2027-03-03. Sooner than that:

- **Monthly:** Cox Automotive's EV Market Monitor (the page quotes October 2026), and the Kelley Blue Book table, which is copied from the Model Y price guide's "A used 2023 at a dealer" chart. When that guide's monthly refresh moves those prices, move them here too.
- **Quarterly:** Mitchell's Plugged-In report (Q3 2026 quoted) and Recurrent's market report (Q4 2026 quoted).
- **When Tesla's list changes:** the count of makers with Supercharger access (21).
- **January 15, 2027:** the page names $695 and $395; it is on the price-rise list in `2026-11-28-price-rise.md` by virtue of naming them.
- Bump the `<time>`, the "Updated" text, `dateModified`, the sitemap `lastmod` and the "read on" dates in the Sources section together.

## Not confirmed, for Mason

Research was done by agents reading each page on December 3, 2026; I did not reread every figure myself.

1. Chevrolet's 75% capacity figure is on a Chevrolet support page that names no model years, and the Equinox EV's booklet was not found. The table says "75% on current models".
2. Tesla's page lists current version names (RWD, Premium, Performance). "Long Range" in the table comes from the Model Y price guide's reading of Tesla's warranty PDF.
3. Hyundai's and Kia's battery-health screens are "if equipped"; the Hyundai manual page does not name the model.
4. Ford's 70% figure is from the 2026 model year warranty guide. Earlier years were not opened.
5. Texas: only the $200 yearly fee is quoted. Whether the $400 first-registration fee applies when a used EV is first registered to a new owner was not confirmed.
6. The Kelley Blue Book prices are the Model Y guide's, read November 16, not reread.
