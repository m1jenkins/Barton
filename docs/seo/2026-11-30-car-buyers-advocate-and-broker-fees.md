# Car buyer's advocate page and broker fees (2026-11-30)

Mason's instruction of November 30, 2026: a page for the "car buyer's advocate" and "car buying agent" searches, and a "What car brokers charge" section for the broker-fee searches.

## Why

- Search Console (`2026-10-23-search-console-queries-and-ad-themes.md`, July 22 to October 21) had "car buyers advocate" 64 impressions at 29.5, "car buying agent" 39 at 20.8, "car buying advocate" 33 at 18.7 and "car buyers agent" 17 at 23.8. They ranked only on passing mentions in `car-buying-service.html` and the "names" section of `car-negotiation-service.html`.
- Broker-fee searches ("auto broker fees", "auto broker commission", "auto broker vs dealer", "how much do car brokers charge") are in `2026-11-27-search-console-traffic-review.md`.
- A web search on November 30 found the "advocate" results are mostly directory and marketplace listings for small operators, and the "agent" results are being taken over by AI-agent products and bank or credit-bureau explainers. No ranking page sets out who pays an advocate or what to ask before hiring one.

## The new page: `car-buyers-advocate.html`

- Same head, header, footer, plan cards and closing box as `car-negotiation-service.html` had before its December 14, 2026 redesign. Article and BreadcrumbList schema, dated 2026-11-30.
- Sections: what an advocate does (with the FTC's out-the-door, add-on and dealer-financing guidance), advocate vs. agent vs. broker, when hiring one pays off (one if/then napkin example using the $395 fee, not a savings claim), questions to ask about who pays them, and Steer Me Right as a buyer-paid advocate. The closing box links `/#plans`.
- Steer Me Right is never called a broker. The page says "Steer Me Right is not a broker. No dealer pays us, and the only money we take is the fee you pay."
- Outside links map to `CMP-BA-01` to `CMP-BA-03` in `data/source-registry.csv` (FTC used-car and financing pages, Chase's car broker guide). Next review 2027-02-28.
- Wiring: `web-analytics.js` `publicPaths` (so `script.js`'s `?v=` changed on every root page and `austin.html` was re-pinned in `data/metro-release.json`), `sitemap.xml`, `blog.html` (card and ItemList, later positions renumbered), `llms.txt`, `data/content-inventory.csv`, and the `servicePages` list in `scripts/_tests/competitor-comparisons.test.mjs`, so the comparison-page rules apply to it.
- `docs/seo-execution/query-map.csv`: "car buying agent" and "car buyers advocate" now point here, not at the negotiation page. To avoid two pages competing, the negotiation page's "names" section and `car-buying-service.html` link to the new page.

## The broker section: `car-buying-service-cost.html#broker-fees`

The cost page already had a short `#broker-fees` section (added November 28), so it was expanded in place rather than added to `car-broker-vs-car-buying-service.html`. Reasons: the cost page owns the fee intent, the retired `/blog-flat-fees-vs-commissions` URL redirects there, and the broker page already covers who pays a broker versus a buyer-paid service, so fee detail there would repeat it.

- `#broker-fees`: a table of the four ways brokers are paid (flat, hourly or share of price, dealer-paid, both), Minnesota's rule that a broker must say in writing whether dealers pay it, California's broker agreement disclosures (Vehicle Code 11738) and buyer rights (11736).
- New `#broker-vs-dealer` section, linked in the page nav.
- FAQ: the broker-fee answer was rewritten, and "Do dealers pay car brokers?" and "What's the difference between an auto broker and a dealer?" were added.
- It describes brokers only. New rows `CMP-CO-10` to `CMP-CO-13`; `CMP-CO-09` (Chase) was re-read. The California Vehicle Code was read on the california.public.law mirror because leginfo blocks automated fetches. Swap in the leginfo URLs once someone opens them by hand.
- Fixed on the way: the FAQ "What do I get for $395?" still said "New, used and CPO dealer inventory", which the November 29 used-cars-Pro-only change missed.

## Open

- **For Mason:** the California DMV's Vehicle Industry Registration Procedures Manual, section 2.010 (https://dmv.ca.gov/portal/handbook/vehicle-industry-registration-procedures-manual-2/general-information-licensees/autobroker/), says "An autobroker or auto buying service is a dealer" and defines brokering as arranging or negotiating a purchase "for a fee or other consideration". Steer Me Right takes California buyers. This is a question for Mason or a lawyer. The November 30 copy review flagged that citing California's broker licensing rules next to "Steer Me Right is not a broker" invites the question, so neither page links the DMV pages. The cost page cites only Vehicle Code 11736 and 11738, which set brokers' duties.
- Re-measure the four advocate and agent queries and the broker-fee queries in Search Console with the December 27 pull (`2026-11-27-search-console-traffic-review.md`).
