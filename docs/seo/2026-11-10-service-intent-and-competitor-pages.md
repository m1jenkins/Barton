# Service-intent and competitor pages — November 10, 2026

Read this before editing `car-negotiation-service.html`, `car-buying-service-cost.html`, `is-caredge-concierge-worth-it.html` or `delivrd-review.html`, or before adding another page for a competitor or service search. It records why the four pages exist, what they may say, and how they are kept current. The writing rules, fact sheet and maintenance steps in [2026-10-18-competitor-comparison-pages.md](2026-10-18-competitor-comparison-pages.md) apply to all four; this file records only what is new.

## Decision

Mason asked on November 9, 2026 (thread "SEO review and fixes") for an SEO review aimed at "people looking for car buying services and for people Googling our competitors, like Car Edge or Delivered", with new pages to be proposed first. Four pages were proposed and he approved them on November 10, 2026 ("i approve all changes and pages"). Merging the pull request is the publication step.

| URL | Owns | Why |
| --- | --- | --- |
| `/car-negotiation-service.html` | car negotiation service, car negotiator, car buying agent, car buyer's advocate, hire someone to negotiate car price | "car negotiation service" was the site's best non-brand query (105 impressions, position 13.6, July 22 to October 21, 2026) with no page written for it; the agent, advocate and consultant variants added about 150 more impressions |
| `/car-buying-service-cost.html` | car buying service cost, auto broker fees, how much do car brokers charge | Fee questions showed in Search Console with nothing on the site answering them; two held-back blog posts covered the ground but carried unapproved claims |
| `/is-caredge-concierge-worth-it.html` | is caredge worth it, caredge concierge review, caredge concierge cost | Catches the competitor name plus "review" or "worth it", which the alternatives page only partly covers |
| `/delivrd-review.html` | delivrd review, delivrd car buying reviews, delivrd legit | Same, for Delivrd (and the "Delivered" spelling) |

The October 18 plan said to add competitor "review" pages only once Search Console showed demand for those exact queries. The new Search Console property has had data only since November 7, so that rule could not be applied; Mason's direct request on November 10 supersedes it for these two pages.

## Rules specific to these pages

- **"Review" means Delivrd's own pages, nothing else.** The Delivrd review carries a competitor-bias disclosure in its opening box, gives no rating, repeats no third-party review or star count, and answers "Is Delivrd legit?" only with what Delivrd's own pages say. Keep it that way; a rating or a quoted customer review would turn a sourced comparison into an opinion piece from a competitor.
- **No "broker" for Steer Me Right.** The cost page explains the broker search terms and quotes Car Pal's line that a broker "gets paid by a dealership", but Steer Me Right is never described as a broker (the Google Ads plan forbids the word and Texas regulates it).
- **No leasing claim.** Steer Me Right has no approved statement about leases, so the CarEdge page does not say whether we handle them.
- **Steer Me Right copy** reuses the approved rows word for word: `PLAN-NAMES-2026-10-23`, `DRIVE-RIGHT-SCOPE-2026-10-23`, `PRO-SCOPE-2026-10-23`, `COMPENSATION-COPY-2026-10-05`, `REFUND-LINE-2026-10-05`, `REPLY-WINDOW-2026-10-05`, `TIMELINE-2026-10-05`, `MSRP-DISCOUNT-2026-09-28`. The "free question" line on the CarEdge page is the homepage's approved "Not sure which plan you need?" copy.
- **Homepage linking.** The homepage still links none of the competitor pages (October 30 decision). The new pages are reached from `blog.html`, `car-buying-service.html`, the other comparison pages, `how-it-works.html` and the three released guides.

## Records

- `sitemap.xml` (21 URLs), `llms.txt`, `blog.html` (cards and `ItemList` positions 13 to 16), `data/content-inventory.csv` (four `indexable_owner_publication` rows), `docs/seo-execution/query-map.csv` (13 rows, Search Console figures from the October 23 pull), `data/claims.csv` (`COMPARISON-PAGES-2026-10-18` observed locations).
- `data/source-registry.csv`: `CMP-CN-*` (negotiation), `CMP-CO-*` (cost), `CMP-CW-*` (CarEdge), `CMP-DR-*` (Delivrd). Prices rechecked November 10, 2026 carry `next_review` 2026-12-10; facts carried over from the October 18 check say so in `effective_date` and keep 2027-01-16.
- `scripts/_tests/competitor-comparisons.test.mjs` now checks all eight pages for indexability, dates, byline, approved claims and registered outside links. The six competitor pages must link each other; the two service pages must link the hub.

## Fact changes found on November 10, 2026

Delivrd's Insta-Pay page no longer carries the "PAUSE on USED" notice or the 7 to 10 business day line; it says "New Cars Only" and "within 5-8 business days". The existing pages were updated in the same pull request (see the update note in the October 18 file). CarEdge's refund and timing FAQ answers were not in the fetched pricing page (the FAQ is collapsed), so those two facts are dated October 18, 2026 on the pages that use them. CarEdge's AI Buying Agent checkout page refuses automated fetches; its price was read from the pricing page.

## Measurement

1. After the merge: `npm run indexnow`, then Search Console URL Inspection and Request indexing for the four URLs.
2. After four weeks: impressions, clicks and position for the `service_intent`, `competitor_pricing` and `competitor_review` rows in `docs/seo-execution/query-map.csv`, and visits from these pages to `schedule.html`.
3. Decision rules from the October 18 file apply: low click rate means revisit titles and descriptions; no impressions after six weeks means check index status and internal links before rewriting.

## Checks run

`node scripts/validate-site.mjs` (72 HTML files, 21 sitemap URLs), `npm test` (317 tests) and `git diff --check` pass. The four pages rendered in Chromium at 1280px and 390px with no horizontal overflow and no console errors other than the sandbox blocking Google Tag Manager.

## Update 2026-12-07: "is it worth it" page

Mason asked on December 7, 2026 for an article to capture searches like "are car negotiation services worth it", "is delivrd worth it" and "is caredge worth it", and to point those readers to our plans.

- **Page:** `/car-buying-service-worth-it.html`, titled "Is a Car Negotiation Service Worth It? Fees vs. Real Deals". The slug uses the `car-buying-service-` prefix so `web-analytics.js` measures it without a `script.js` hash bump. It answers first, shows the break-even math (each fee as a share of a $30,000 and $50,000 car, labeled as our arithmetic), the four places savings come from with November 2026 examples from `car-buying-service-results.html` (the over-budget Lexus is always included, per `RESULTS-2026-12-06`), when a service isn't worth it, then short "Is Delivrd worth it?" and "Is CarEdge worth it?" sections.
- **Query ownership:** it owns the generic "worth it" queries and "is delivrd worth it" (query-map rows dated 2026-12-07; the "is a car buying service worth it" row moved here from `how-it-works.html`). "is caredge worth it" stays with `is-caredge-concierge-worth-it.html`, which the new page links. If Search Console shows the two trading that query, take CarEdge out of the new page's FAQ rather than retitling the older page.
- **Test set:** it is in `servicePages` in `scripts/_tests/competitor-comparisons.test.mjs` (must link the hub), not `competitorPages`. Inbound links: Resources card, the cost page's "Is the fee worth it?" section, and the Related lines on the CarEdge worth-it, Delivrd review and negotiation pages.
- **Sources (`CMP-WI-01` to `03`), read 2026-12-07:** CarEdge pricing page and its FAQPage data; Delivrd Insta-Pay and service agreement. No competitor savings figures (CarEdge's FAQ gives an average; not used).
- **Found on December 7:** CarEdge's Concierge now narrows to one make and model. Its year-end sale is still on through December 31 (it renders client-side; see the October 18 file), and this page names it in the CarEdge section. On December 31, remove the $699 and $24.99 figures here too. The older pages were updated the same day; see the December 7 monthly recheck in [2026-10-18-competitor-comparison-pages.md](2026-10-18-competitor-comparison-pages.md).

## Update 2026-12-07: questions-to-ask page

Under Mason's December 7 instruction to write articles that capture searches for competitors and car broker services.

- **Page:** `/car-buying-service-questions.html`, titled "Hiring a Car Broker or Car Buying Service? 8 Questions to Ask". Same `car-buying-service-` prefix as the worth-it page, so no `script.js` hash bump. It answers first, then a table of the eight questions (who pays you, the fee type, what costs extra, refunds, which cars and how far, out-the-door prices in writing, who sells the car, how long), each with Steer Me Right's answer in existing approved wording, then a section per question quoting what Authority Auto, Delivrd, Car Pal and CarEdge publish, then red flags.
- **Left out on purpose:** leases (open item for Mason, see the October 18 file), inspections (Private Client only), and anything worked out from our prices. It names $395 and $695 only as plain prices (the table and the closing box), so the January 15 find-and-replace in `2026-11-28-price-rise.md` covers it. CarEdge's year-end sale is not quoted, so it is not on the December 31 list either.
- **Query ownership:** it owns "questions to ask a car broker", "how to choose a car buying service", red-flag and "is it legit" queries (query-map rows dated 2026-12-07). `car-broker-vs-car-buying-service.html` keeps the "car broker" head terms. Its short five-question list now links here. If Search Console shows the two trading "car broker" queries, cut "Car Broker" from this page's title before touching the older page.
- **Test set:** `servicePages`. Inbound links: Resources card, the broker page's question list, and the Related line on every competitor and service page.
- **Sources (`CMP-QA-01` to `13`):** Authority Auto FAQ and Delivrd's about page re-read December 7 (both quotes unchanged since October 18); Delivrd, Car Pal and CarEdge pages from the December 7 reads; the Minnesota, California, FTC and Chase pages were re-read December 7 too, wording unchanged since November 30.

## Update 2026-12-08: buying a car out of state

- **Page:** `/car-buying-service-out-of-state.html`, titled "Out-of-State Car Buying Service: How to Buy a Car Out of State". Same `car-buying-service-` prefix, so no `script.js` hash bump. Big publishers hold the how-to results for "how to buy a car out of state", so this is a service page with a short how-to inside it.
- **Plan reach:** follows `docs/seo/2026-11-26-plan-reach.md`. The Steer Me Right plan works dealers within 200 miles "whatever the state", Pro works them nationwide with shipping quotes on long-distance deals, and nothing offers a later upgrade. Our fee line excludes shipping, and the page doesn't say who pays the carrier.
- **State facts:** only two states, each from its own agency. Texas title and registration deadlines, emissions counties, county-office documents and fees come from TxDMV (`CMP-OS-01`). California use tax, the rate by registration address, the credit for tax paid to another state and the 12-month presumption come from CDTFA (`CMP-OS-02`). Both were read December 8. Left out: the Texas Comptroller (its robots.txt disallows nearly every path), the California DMV fast-facts page (it redirects to a PDF) and CARB (its robots.txt names AI crawlers). So the page makes no smog or 49-state claim and no 50-state tax rule.
- **Query ownership:** "out of state car buying service", "buying a car out of state", "buy a car from another state" and the sales-tax question (query-map rows dated 2026-12-08).
- **Test set:** `servicePages`. Inbound links: Resources card and the Related lines on the negotiation, used-car, cost, questions and Carvana alternatives pages. Recheck the two state pages quarterly; the Texas fees change with legislation.

## Update 2026-12-08: dealer doc fees

- **Page:** `/dealer-doc-fees.html`, titled "Dealer Doc Fees: Are They Negotiable? Texas and California Limits". No indexable page covered doc fees, and checking every fee line is part of what both plans do. It's listed by name in `web-analytics.js`, so `script.js`'s hash moved on every page and `austin.html` was re-pinned.
- **State facts:** only Texas and California. Texas comes from the OCCC documentary fee rule, 7 Tex. Admin. Code § 84.205, read on Cornell's LII (`CMP-DF-01`). A fee of $225 or less is presumed reasonable, a fee above that needs a notice and cost analysis filed first, and the rule lists costs a higher fee can't include. The OCCC's rules page, read December 8, 2026, lists no adopted change to this rule. A "Motor Vehicle Licensing & Recordkeeping Rules" adoption goes to a vote on December 11, 2026; it's a PDF and wasn't read, so whether it touches § 84.205 is unknown. A May 2026 precomment draft keeping $225 showed up only in search summaries, so treat it as unverified. The page doesn't limit the $225 line to financed sales because Finance Code § 348.006(c)(1), read on Texas Public Law (`CMP-DF-03`), says a dealer that puts the doc fee in a financed contract "must charge the documentary fee to cash buyers and credit buyers." That mirror was last pulled May 26, 2025 and lists no amendment after 2017, so a 2025 change wouldn't show. California's CARS Act took effect October 1, 2026. The DMV's summary (`CMP-DF-04`) doesn't mention doc fees, and SB 766 itself couldn't be read (leginfo's robots.txt), so the page says the $85 and $70 caps come from § 4456.5 as last updated January 1, 2017. The same mirror's § 11713.21 page still shows the old two-day return option the CARS Act changed, so the mirror can lag. California's $85 and $70 caps and the "not a governmental fee" rule come from Vehicle Code § 4456.5 on California Public Law (`CMP-DF-02`). An SB 791 veto showed up only in search summaries (leginfo's robots.txt blocks reading it), so it's unverified, and the page doesn't mention it.
- **What it doesn't say:** whether dealers usually lower the fee (no first-hand claim), or anything about other states.
- **Query ownership:** "dealer doc fee", "are dealer doc fees negotiable", "texas doc fee limit" and "california doc fee cap" (query-map rows dated 2026-12-08).
- **Test set:** `servicePages`. Inbound links: Resources card and the Related lines on the negotiation, extra fees, cost, out-of-state and CarMax pages. Recheck quarterly, and watch the Texas Register for the § 84.205 amendments.

## Update 2026-12-08: can you return a car

`can-you-return-a-car.html` answers "can you return a car after buying it" and the 3-day-law searches. It's in `servicePages` in the comparison test and in `web-analytics.js`'s `publicPaths`, which moved `script.js`'s hash on every page and re-pinned `austin.html`.

- **Federal:** the FTC's Cooling-Off Rule page (`CMP-RT-01`), quoted for its own exclusions: sales finished at the seller's permanent place of business, vehicles sold at temporary locations, and sales made entirely online. The page doesn't say "no federal right" flatly.
- **California:** only the DMV's CARS Act summary (`CMP-RT-02`), with its own hedges ("around 400 miles", $200 to $600, "only a summary of the law"). SB 766 itself couldn't be read (leginfo's robots.txt). The page makes no claim about whether the right reaches online retailers or leases, and quotes no restocking percentage.
- **Retailers:** CarMax's 10-day FAQ was reread December 8 (`CMP-RT-03`; its browser tab title says 30 days, the answer says 10). Carvana's rows are copies of `CMP-CK-02` and `CMP-CK-04`.
- **Other states:** no claims. The noindex Texas laws page isn't linked.
- **Plans:** $395 appears only with new cars, and Pro at $695 with used and CPO.
- Related lines added on `carvana-vs-carmax.html`, `carmax-vs-car-buying-service.html`, `carvana-vs-car-buying-service.html`, `used-car-buying-service.html` and `carvana-alternatives.html`.

## Update 2026-12-14: the negotiation page becomes a landing page

Mason asked for `car-negotiation-service.html` (it ranks well for "car negotiation service") to be redesigned like the homepage and the December 10 CarEdge and Delivrd landing pages. It now uses their `.cmp` components and `buying/caredge-alternatives.css` (which gained `cmp-steps`, `cmp-contrast-grid--split` and `cmp-plan-policy`, used only here), plus `buying/home-wise.js` for the review arrows and the phone sticky bar.

- **Kept for search:** the URL, title, meta description, Article and BreadcrumbList schema, the definition as the hero lead, the "what it does", agent/advocate/consultant, five-step, fee table, "what stays with you" and FAQ copy, every internal link and the three registered outside links. The h1 is shorter but still opens with "Car negotiation service". The visible breadcrumb now matches the schema (Car buying services compared). Dates stay December 7, 2026: no competitor fact was rechecked.
- **New:** the hero's three proof cards, the fee bars, the review carousel, the two homepage plan cards (buttons use `data-plan`, as on the alternatives pages), the Private Client line and the closing band. The two text threads (hero card and "how it works") are sample conversations, marked "Example" in their accessible labels. Later that day Mason had these removed: the visible "Sample conversation" note under the second thread, the note under the fee table, the CarEdge sale line on the fee bar (the table row still gives the $699 sale), the FAQ photo caption and the "Written by Mason" line in Sources. Then the timing and "We can’t promise a specific discount" note under the steps went too, so this page no longer carries that line (the generated families still must). The page's "checked December 7, 2026" now sits in the fee bars' header, which the comparison test needs.
- **Chrome moved:** every generated family used to copy its head, header and footer from this page. They now copy `dealer-doc-fees.html` (`chromePage`, exported from `scripts/render-market-pages.mjs`), whose chrome was byte-identical, so no generated page changed.
- After deploying: `npm run indexnow`.
