# Competitor comparison pages — October 18, 2026

Three indexable pages for searchers who are looking at CarEdge, Delivrd and similar car buying services. Claim row: `COMPARISON-PAGES-2026-10-18` in `data/claims.csv`. Sources: `CMP-HUB-*`, `CMP-CE-*` and `CMP-DL-*` rows in `data/source-registry.csv`. Test: `scripts/_tests/competitor-comparisons.test.mjs`.

## Decision

The session user asked for an SEO win that captures "search traffic of people looking for websites like CarEdge or Delivered to me" and for the work to be owned end to end. That is a direct request for competitor-intent pages, so it supersedes the October 1 plan's deferral of comparative service lists ([plan](2026-10-01-national-competitor-seo-plan.md#editorial-plan-what-to-publish-and-in-what-order)) for these two named competitors and the hub that compares them. Merging the pull request is the publication decision; owner sign-off on individual strings is not separately recorded.

| URL | Owns | Title |
| --- | --- | --- |
| `/compare-car-buying-services.html` | car buying service comparison, CarEdge vs Delivrd, best car buying service | Car Buying Services Compared: CarEdge vs Delivrd vs Drive Right |
| `/caredge-alternatives.html` | CarEdge alternatives, sites like CarEdge, CarEdge concierge cost | CarEdge Alternatives: Compare Fees and Services \| Drive Right |
| `/delivrd-alternatives.html` | Delivrd alternatives, Delivrd cost (and the "Delivered" misspelling) | Delivrd Alternatives: New and Used Car Buying Help \| Drive Right |

No standalone "[competitor] review" or "Drive Right vs X" pages. Add one only if Search Console shows impressions for that exact query.

## Update 2026-10-23: used-car push

- New page `/used-car-buying-service.html` (title "Used Car Buying Service: We Find and Negotiate It | Drive Right") targets used-car buying service and used-car broker searches. Its only outside fact is Delivrd's used-car pause and $1,000 fee (`CMP-UC-01`, rechecked 2026-10-23). It joins the comparison-page test set.
- `/delivrd-alternatives.html` is retitled "Delivrd Alternatives for Used Cars and a Lower Fee" and leads with the pause and the $605/$305 fee gap; the pause and price were rechecked 2026-10-23.
- Both pages show the two plan cards near the top. Their buttons are plain `/schedule.html#…` links, which `script.js` already turns into direct checkout; do not add `data-plan`, or one click starts two checkouts.
- Only Delivrd is described as new-only. Authority Auto's services page lists pre-owned packages, and CarEdge, Car Pal and Automatch list used cars.

## Why these pages

Search observations on 2026-10-18 came from a search tool, not Google rank data, and could not see Reddit or keyword volumes:

- "caredge alternatives", "sites like caredge" and "delivrd alternatives" returned no page written for car buyers. Results were data aggregators (Semrush, Similarweb, CB Insights) or unrelated brands with similar names.
- Every "CarEdge vs Delivrd" style page found was written by a competitor (Motrix, CarWhere, AutoCompanion, CarEdge, Car Concierge Pro). Most were undated and lightly sourced, and six returned 404, 410 or a redirect.
- CarEdge's own guide ranked first for "car buying service comparison" and "best car buying service 2026" while quoting $400–1,200 for its Concierge; its pricing page says $999.
- Person-led fees seen clustered at $999–$1,000. Drive Right's $395 and $695 are the clearest difference.
- Search Console (2026-08-20 to 2026-09-16) showed "car buying service comparison" once, at position 30, on `schedule.html`. The query map row now points at the hub.

## What changed

- Three new current-design pages (`buying/resources.css` reading layout, comparison table styles added there) with Article and BreadcrumbList JSON-LD, a visible checked date, a competitor bias disclosure, a non-affiliation notice and a corrections address.
- Discovery: "Compare services" in the shared footer of the 13 current-design pages (city drafts regenerated; `austin.html` re-pinned in `data/metro-release.json`), a "Compare car buying services" section on `blog.html`, a link on `car-buying-service.html`, and a pricing FAQ entry on `schedule.html` ("How do you compare with CarEdge or Delivrd?").
- Records: `sitemap.xml`, `llms.txt`, `data/content-inventory.csv`, `docs/seo-execution/query-map.csv`, `data/claims.csv`, `data/source-registry.csv` (46 rows) and four seed prompts (`DR-ALT-01` to `04`) in `data/ai-prompt-panel.csv`.

## Writing rules for these pages

- Facts about another company come only from that company's own pages (or, for USAA, TrueCar's SEC filing), are quoted or closely paraphrased, carry the check date, and link to the source.
- No competitor savings figures, ratings, review counts or guarantees are repeated. Each competitor gets a fair "when X is the better pick" section.
- Drive Right statements reuse approved claim rows word for word: `SEO-PRICE-2026-09-27`, `COMPENSATION-COPY-2026-10-05`, `REFUND-LINE-2026-10-05`, `REPLY-WINDOW-2026-10-05`, `TIMELINE-2026-10-05`, `CONCIERGE-SCOPE-2026-10-05`, `MSRP-DISCOUNT-2026-09-28`. Nothing claims Drive Right has no change fee or handles trade-ins; no approved record says so.
- No `Review`, `AggregateRating`, `FAQPage`, `Organization` or `Service` markup for other companies (the validator rejects the first two and the stable-ID rules reject the last two).
- The site validator blocks the phrases "savings guarantee" and "hundreds of clients" anywhere on a page, competitor descriptions included.

## Fact sheet (checked 2026-10-18)

| Company | Facts used | Source |
| --- | --- | --- |
| CarEdge | Concierge "$999 flat, per car", one fee covers the whole search, paid "At search start"; "Buying or leasing, new or used"; closed deals in all 50 states; FAQ: typically 7 to 10 days from sign-up to possession; fee non-refundable 24 hours after the initial consultation or once you agree to proceed, "regardless of the outcome"; "One-time. No commissions, no dealer kickbacks." | [pricing](https://caredge.com/pricing) (refund and timing text is in the collapsed FAQ and its FAQPage data) |
| CarEdge | Concierge scope: research, dealer outreach, test drive coordination, price negotiation, paperwork review and delivery logistics | [service page](https://caredge.com/carbuyingservice) |
| CarEdge | AI Buying Agent "$49.99 in beta (normally $149)"; a human steps in for unusual problems; refund before dealer outreach | [checkout](https://caredge.com/checkout/ai-buying-agent) |
| CarEdge | CarEdge Certified: enrollment "bills a card"; certified dealers "show up first"; dealers cannot pay to change a grade | [for dealers](https://caredge.com/for-dealers) |
| CarEdge | Terms section 6: "may receive compensation or other consideration in connection with referrals, sponsored placements, marketplace activity or Consumer-requested services" | [terms](https://caredge.com/terms) (last updated 2026-07-24) |
| Delivrd | Insta-Pay Deal Negotiation $1,000 per deal, paid up front; pre-checkout notice "PAUSE on USED: We're only negotiating new cars"; deal starts within 7–10 business days of the consult (other pages: 10–15); GX550 6–12 month wait; trade-in and financing review included | [Insta-Pay](https://www.delivrdto.me/insta-pay-service) |
| Delivrd | "Flat fee. One deal…"; "We put in the hours whether you buy the car or not."; at least two options; refund only before work starts; $250 trim/features change, $500 different car | [service agreement](https://www.delivrdto.me/service-agreement) |
| Delivrd | Founder Tomi Mikula plus deal coordinators and negotiators; never accepts kickbacks or bonuses from dealerships; all 50 states | [team](https://www.delivrdto.me/team), [about](https://www.delivrdto.me/about-us), [press](https://resources.delivrdto.me/press) |
| Car Pal | Full Service $1,195 (cars, SUVs), $1,695 (trucks), possible $200–$500 scarcity surcharge; new and used, purchase or lease; used-car inspections and delivery arranged; $495 consulting; beat-your-deal split capped at $1,500; a broker "gets paid by a dealership" and "Car Pal is not a car broker"; Chapel Hill, NC, nationwide | [pricing](https://car-pal.com/pricing/), [FAQ](https://car-pal.com/faqs/) |
| Automatch Consulting | Premium $499, Platinum $599, Prestige custom quote; new, pre-owned and lease; created by Tom McParland | [payments](https://automatchconsulting.com/payments/), [home](https://automatchconsulting.com/) |
| Authority Auto | Full-service pricing by phone; new-car buying or leasing; negotiates with multiple dealerships; free deal review splits the savings; "will never accept any type of commission from a dealer" | [full service](https://www.authorityauto.com/full-service), [services](https://www.authorityauto.com/services), [deal review](https://www.authorityauto.com/improve-your-deal), [FAQ](https://www.authorityauto.com/faqs) |
| Costco Auto Program | Operated by Affinity Auto Programs; prearranged price with participating dealers; does not negotiate individual transactions; dealers pay a participation fee; new and pre-owned | [costcoauto.com](https://www.costcoauto.com/) |
| Consumer Reports Build & Buy | Provided and operated by TrueCar; CR collects a fee from TrueCar per TrueCar-dealer purchase; member savings need Digital or All Access | [CR service page](https://www.consumerreports.org/cars/car-prices-build-buy-service/) |
| USAA | TrueCar partnership "ended on September 30, 2020" | [TrueCar 10-Q, Q1 2021](https://www.sec.gov/Archives/edgar/data/1327318/000132731821000030/true-20210331.htm) |
| CarBargains | Ceased operations September 15, 2023 | [Checkbook](https://www.checkbook.org/carbargains/) |

Deliberately not used: Delivrd's $2,500 Concierge and $500 consultation (unlinked old pages), a CSS-hidden "5-8 business days" notice and hidden template testimonials on Delivrd's site; CarEdge Pro ($49/mo or $99/yr, conflicting descriptions) and the $749.25 Perks at Work member price; every competitor savings, ROI, rating and deal-count figure; TrueCar's own site (returned 403); Motrix, CarWhere, Rolo Rides and Car Concierge Pro (seen in search results, not verified); CarEdge's 2022 date for the USAA shutdown, which conflicts with TrueCar's filing.

## Maintenance

- Monthly, by 2026-11-18: Delivrd's used-car pause (temporary; another page calls it a 30-day hold) and CarEdge's AI beta price.
- Quarterly, by 2027-01-16: every other `CMP-*` row, and whenever a company changes its offer.
- When a fact changes: edit the page text, then update the visible "Updated" date, the Article `dateModified`, the sitemap `lastmod`, the `CMP-*` rows (`retrieved` date, `next_review`, `claim_scope`) and `COMPARISON-PAGES-2026-10-18` (`last_reviewed`, `expires_on`). The test fails if an outside link on these pages has no registry row, or a row's link disappears.
- The "lowest published fee where a person negotiates" line is only true while the hub's first table is complete and current. Recheck it whenever a competitor changes price or a new one is added.
- Corrections from the companies named go to hello@driverightcarbuying.com; fix confirmed errors the same day.

## Update 2026-11-20: Search Console rewrite of the two best-ranked pages

Search Console (property `sc-domain:steermeright.com`, November 5 to 18, 2026) showed `/caredge-alternatives.html` with 1,336 impressions, 0 clicks and average position 9.9 (almost all from "caredge alternatives", 1,323 impressions), and `/compare-car-buying-services.html` with 237 impressions, 1 click and position 8.3. Both sat at the bottom of page one, so the work was click-through and depth, not new pages.

- **Titles and descriptions:** `caredge-alternatives.html` is now "CarEdge Alternatives (2026): Fees From $395 | Steer Me Right"; the hub is "Car Buying Services Compared 2026: CarEdge vs Delivrd & More". Descriptions are 151 and 154 characters and say "Checked Nov 2026". Compare the "caredge alternatives" and "car buying service comparison" rows in Search Console in two to three weeks.
- **Depth:** `caredge-alternatives.html` gains an at-a-glance table of CarEdge and seven alternatives, a "Which CarEdge alternative fits you" section and three FAQs (best alternative, free alternative, CarEdge vs Delivrd). The hub gains a "Which car buying service fits you" section and three FAQs (cost, CarEdge vs Delivrd, car broker) and now links `car-broker-vs-car-buying-service.html`. No new outside links and no new Steer Me Right claims; every Steer Me Right line reuses an approved row.
- **Recheck on the companies' own pages, November 20, 2026:** CarEdge Concierge $999 and AI Buying Agent $49.99 beta (normally $149); Delivrd Insta-Pay $1,000, "New Cars Only", work begins "within 5-8 business days" (the same page also says "3-5 business days of your consult"); Delivrd refund only before work starts, $250 and $500 change fees; Car Pal $1,195 / $1,695 / $495 / $200–$500 surcharge; Automatch $499 / $599. CarEdge's refund and 7 to 10 day answers were read from the pricing page's FAQ data. Visible dates, `dateModified`, sitemap `lastmod`, the `CMP-HUB-*` and `CMP-CE-*` rows for those sources (next review 2026-12-20) and the `COMPARISON-PAGES-2026-10-18` row were updated together.
- **Why the pages were invisible in Vercel Analytics until now:** `web-analytics.js` only measured 13 paths. It now matches the generated families by pattern; counts start from the November 20 deploy.

## Update 2026-11-25: retitles from the pages' own queries

Search Console (October 28 to November 24, 2026), filtered to each page:

- **The hub.** Most impressions came from automated AI-Mode persona prompts at positions 1 to 10, which never click. The searches people typed were brand comparisons: "caredge alternatives" (13 at 9.6), "caredge vs truecar" (6), "car edge vs delivrd" and "caredge vs delivrd" (7 together at about 6 to 8). The title is now "CarEdge vs Delivrd vs Car Pal: Car Buying Services Compared (2026)". It has no fee range because the hub's table includes free and $49.99 options and Car Pal's $1,695 truck fee, so no simple "from X to Y" is true.
- **Delivrd review.** The searches were "delivrd reviews", "does delivrd do used cars" and "how much does delivrd charge", so the title answers the last two from the November 20 recheck: "Delivrd Review (2026): $1,000 Fee, New Cars Only, Refund Rules | Steer Me Right". It still gives no rating and answers "legit" only from Delivrd's own pages.
- **CarEdge alternatives.** This page now gets links from `car-buying-service.html`, `how-it-works.html` and the CarEdge-or-Delivrd question on `schedule.html`. The homepage still links no competitor page.
- **To measure:** compare clicks and positions for these three pages from November 26.

## Measurement

The three URLs return 404 on the live site until the pull request merges. After it deploys:

1. Search Console (owner): URL Inspection and Request indexing for the three URLs; confirm the sitemap shows 16 URLs.
2. Bing Webmaster Tools (owner): submit the three URLs. ChatGPT search and Copilot draw heavily on Bing.
3. After four weeks, compare impressions, clicks and average position for the `competitor_alternatives`, `competitor_pricing` and `service_comparison` rows in `docs/seo-execution/query-map.csv`, and visits from these pages to `schedule.html`.
4. Run the `DR-ALT-01` to `DR-ALT-04` prompts once the pages are indexed and record cited URLs and whether competitor prices match the registry.

Decision rules: impressions with a low click rate means revisit titles and descriptions; no impressions after six weeks means check index status and internal links before rewriting; consistent demand for a specific "Drive Right vs X" or other competitor query justifies one more page, written to the same rules.

## Checks run (Node 24.22.0)

`node scripts/validate-site.mjs` (69 HTML files, 16 sitemap URLs), `npm run check:api`, `npm run check:js`, `npm run check:metros`, `npm run check:cities`, `npm test` (267 tests) and `git diff --check` all pass. The new test was mutation-checked: removing a source row, adding an unregistered link, changing the Article date, rewording the approved compensation line and removing a Resources link each fail it. Pages rendered in Chromium at 1280px and 390px with no horizontal overflow and no console errors.

## Update 2026-11-10: monthly recheck

Rechecked on the companies' own pages on November 10, 2026 (CarEdge pricing, Delivrd Insta-Pay and service agreement, Car Pal pricing, Automatch payments):

- **Delivrd no longer calls its used-car pause temporary.** The "PAUSE on USED: We're only negotiating new cars" notice is gone. The Insta-Pay page is now titled "Insta-Pay Deal Negotiation (New Cars)" with the heading "New Cars Only", and it says work begins "within 5-8 business days" of the form (the 7 to 10 business day line is gone). `delivrd-alternatives.html`, `used-car-buying-service.html`, `compare-car-buying-services.html`, `llms.txt`, `CMP-DL-02` and `CMP-UC-01` (next review 2026-12-10) and `COMPARISON-PAGES-2026-10-18` (`last_reviewed`) were updated together. The two Delivrd-led pages show November 10, 2026 as their updated date.
- **Unchanged:** CarEdge Concierge $999 flat per car and AI Buying Agent $49.99 beta (normally $149); Car Pal $1,195 cars and SUVs, $1,695 trucks, $495 consulting; Automatch $499 and $599. The CarEdge checkout page refused the fetch, so the AI price was read from the pricing page. CarEdge's refund FAQ text was not in the fetched pricing page (it loads collapsed), so the refund wording was left as recorded on October 18.
- Same pass: `caredge-alternatives.html` opens by naming the "Car Edge" spelling people type; `how-it-works.html` and the three released guides now link to the comparison hub (the homepage still does not, per the October 30 decision); `car-buying-service.html` names the other terms people search for the same work (car buying agent, car buyer's advocate, car negotiation service, car buying consultant) without "broker"; sitemap `lastmod` dates now match each page's last change.

## Update 2026-11-30: CarEdge vs Delivrd vs Steer Me Right

Mason asked for a head-to-head page after the [November 30 Search Console check](2026-11-27-search-console-traffic-review.md): "caredge vs delivrd" (4 US impressions at 6.2) and "car edge vs delivrd" (6 at 7.7) were the only brand-comparison queries near page one, and they landed on the hub. That is still thin demand; the page is Mason's call over the "consistent demand" rule above.

- **Page:** `/caredge-vs-delivrd.html`, titled "CarEdge vs Delivrd vs Steer Me Right (2026): Fees, Used Cars, Refunds". Verdict first, a four-column table (CarEdge Concierge, Delivrd Insta-Pay, Steer Me Right, Pro), CarEdge vs Delivrd by price, used cars, changing your mind, refunds, what you get back and speed, then where Steer Me Right fits and when to pick each. It joins `competitorPages` in the test, so every competitor page links it ("Related:" line), and the CarEdge-vs-Delivrd FAQ on the hub and `caredge-alternatives.html` now points to it.
- **Cannibalization watch:** the hub's title also starts "CarEdge vs Delivrd". If Search Console shows the two pages trading the same queries at the December 27 pull, retitle the hub away from "CarEdge vs Delivrd" rather than dropping the new page.
- **Sources (`CMP-CD-01` to `04`), read 2026-11-30 on the companies' own pages:** CarEdge pricing and its FAQ data, Delivrd Insta-Pay, service agreement and About page.
- **What changed at CarEdge since November 20 (not yet carried to the older pages):** a Year-End Sale (November 11 to December 31, 2026) puts Concierge at $699 and the AI Buying Agent at $24.99; the AI refund is now "within 72 hours of signing up"; Concierge adds trade-in coordination, contacts dealers 24 to 48 hours after an intake call, and charges extra for PPI and shipping. Delivrd's visible start line is now "within 3-5 business days of your consult" (the 5-8 day line is still in the markup but not shown).
- **On December 31, 2026:** remove the $699 and $24.99 figures from this page (short answer, table, price section, pick list, FAQ and `llms.txt`) and from the CarEdge section of `car-buying-service-worth-it.html`, and update both pages' dates, `dateModified`, sitemap `lastmod`, `CMP-CD-01` and `CMP-WI-01`. Also `caredge-vs-costco-auto-program.html` (added December 7; see its section below).

## Update 2026-12-07: monthly recheck

Every monthly source was reread on the companies' own pages on December 7, 2026 (CarEdge pricing page and its FAQPage data, CarEdge AI Buying Agent checkout, Delivrd Insta-Pay and service agreement, Car Pal pricing, Automatch payments). The 32 `CMP-*` rows behind them say "rechecked 2026-12-07" with what changed in `notes`, and their next review is 2027-01-07. `COMPARISON-PAGES-2026-10-18` was last reviewed 2026-12-07.

- **CarEdge:** the Year-End Sale ($699 Concierge, $24.99 AI agent, ends December 31 at 9:59 PM) is still on. It only renders after the page's JavaScript runs, so a plain fetch misses it; read CarEdge's pricing in a browser. A first pass on December 7 removed the sale from `caredge-vs-delivrd.html` by mistake. The other session working on competitor pages caught it the same day, and the sale is back on that page and now also on `car-buying-service-worth-it.html` and `llms.txt`. The rendered page shows no $149 regular price for the AI agent, so "(normally $149)" is gone from every page. The Concierge still says "One fee covers your whole search", but the Concierge narrows that to one make and model ("Search one make and model"), so "cross-shop as many models as you want" is gone from every page; Steer Me Right Pro's three models now carry that point. The AI Buying Agent covers 90 days of shopping on one fee, and its refund is "within 72 hours of signing up", replacing "until it starts contacting dealers" on the hub and `caredge-alternatives.html`, and the AI agent is purchases only (no leases). Concierge price, refund rule and 7 to 10 day timing are unchanged; the CarEdge worth-it and cost pages now date the refund FAQ December 7.
- **Delivrd:** the Insta-Pay page gives two start times, "within 3-5 business days of your consult" and "within 5-8 business days" of the Deal Preference form if you skip the consult. The unverified "other pages say 10 to 15 business days" line is gone. The GX550 6 to 12 month wait is now "not taking on any more Lexus GX550 clients". It still says "We are only negotiating new vehicles". The service agreement terms ($1,000, two-option floor, refund only before work starts, $250 and $500 change fees) are unchanged.
- **Unchanged:** Car Pal $1,195 / $1,695 / $495 / $200-$500 surcharge; Automatch $499 / $599.
- **Pages redated to December 7, 2026** (visible date, `dateModified`, sitemap `lastmod`, `llms.txt`): the hub, `caredge-alternatives.html`, `delivrd-alternatives.html`, `used-car-buying-service.html`, `is-caredge-concierge-worth-it.html`, `delivrd-review.html`, `caredge-vs-delivrd.html`, `car-negotiation-service.html` and `car-buying-service-cost.html`. Quarterly facts (CarEdge service page, terms and dealer program; Delivrd team and About pages; Authority Auto, Costco, Consumer Reports) keep their October 18 or November 30 dates and are due 2027-01-16.

## Update 2026-12-07 (later): CarEdge vs TrueCar, Costco Auto Program and Car Pal pages

Mason asked on December 7, 2026, while away for the day, for more pages to capture people searching for competitors and similar services, continuing the comparison work. That instruction overrides the [November 27 review](2026-11-27-search-console-traffic-review.md)'s "no new competitor page yet" gate, the same way the October 18 instruction did.

| URL | Owns | Title |
| --- | --- | --- |
| `/caredge-vs-truecar.html` | caredge vs truecar (the one recurring competitor query without a page: 16 US impressions at ~10 in the Nov 27 pull), "…for buying used cars" (truecar alternatives, does TrueCar negotiate and how TrueCar makes money moved to `truecar-vs-car-buying-service.html` the same night) | CarEdge vs TrueCar (2026): Who Negotiates, Who Pays, Used Cars |
| `/costco-auto-program-vs-car-buying-service.html` | costco auto program review, is it worth it, does Costco negotiate | Costco Auto Program Review (2026): How It Works, Who Pays |
| `/car-pal-vs-steer-me-right.html` | car pal reviews, cost, alternatives | Car Pal Review (2026): $1,195 Fee, What It Includes, How You Pay |

- **Slugs** use the `-vs-` pattern so `web-analytics.js` measures them without a new `publicPaths` entry and a `script.js` hash bump on every page. The Car Pal page is a review in its title and H1; only the URL says "vs".
- **All three are in `competitorPages`** in `scripts/_tests/competitor-comparisons.test.mjs`, so every competitor page links them (Related lines), and the hub links each from its Car Pal, Costco and Consumer Reports sections. They also have Resources cards and ItemList entries, sitemap, `llms.txt`, inventory, query-map (`SEO-2026-12-07-CMP`) and `COMPARISON-PAGES-2026-10-18` entries.
- **TrueCar facts come from its SEC filings, not truecar.com.** On December 7, truecar.com served a "Press & Hold to confirm you are a human" check (HTTP 403) to the browser and to scripted reads, and it was not bypassed. Sources: the 10-Q for the quarter ended September 30, 2025 (`CMP-TC-03`: what it shows buyers, "introduces consumers to TrueCar Certified Dealers, who either pay us a subscription fee or, in some cases, a fee per vehicle sold", the dealer network, co-branded partners, True Cash Offer, USAA, and the revenue table: dealer $40.4M of $43.2M) and the EDGAR filing list (`CMP-TC-04`: Form 15-12G filed February 2, 2026 after the October 14, 2025 merger agreement, so that 10-Q is the latest public account). The "about 93%" is our arithmetic and the page says so. Recheck quarterly; if TrueCar's site becomes readable, add its own pages.
- **Costco facts** (`CMP-CC-01`, `02`): the program homepage and privacy policy, read in a browser. `FAQ.aspx` redirects to the homepage. The page says it shows no member fee, that it doesn't negotiate, that dealers pay a participation fee, that your contact details go to the participating dealer, and that it audits prices. Nothing on its pages says whether the prearranged price covers doc fees or add-ons, and the page says that too.
- **Car Pal facts** (`CMP-CP-01` to `06`): pricing, FAQ, About, terms, deposit and balance pages, read from raw page text (its get-started, customer-information and privacy pages were read too and state no refund terms). Not used: the inconsistent founding year (2009 vs 2010), the deposit page's older $1,195 and "$500 more" trade guarantee figures, a "not taking new clients" note that only exists in an HTML comment, savings and client-count claims. None of the Car Pal pages read gives a refund window; the page scopes that to "the pages we read" and tells readers to ask for the service agreement.
- **Corrections found on the way (December 7, about 1:40 pm MST, browser read after JavaScript rendered):**
  - CarEdge's Year-End Sale is still on its pricing page ("$699 $999 flat, per car", "AI Buying Agent BETA … $24.99 $49.99", "Sale ends Dec 31"). The first December 7 pass missed the client-rendered sale block; the other session put the sale back on its pages in b0a868f1 (see the monthly recheck above). `caredge-vs-truecar.html` shows the sale too; **on December 31, 2026 remove the $699 and $24.99 figures** from its table, "How CarEdge works" section and `CMP-TC-01`, and update its date and `dateModified`. The pricing page no longer shows "normally $149" for the AI agent.
  - CarEdge's dealer page (`caredge.com/for-dealers`) no longer says enrollment "bills a card" or that certified dealers "show up first". Its new pricing for dealers page says Certified and Assistant start at $500 a month per rooftop ($5,000 a year), Certified dealers "Get CarEdge shoppers first", and "We take no dealer commissions, and we don't sell grades." The hub, `caredge-alternatives.html` and `is-caredge-concierge-worth-it.html` now quote that page, and `CMP-HUB-19`, `CMP-CE-07` and `CMP-CW-03` point to it.
- **Not built:** an Automatch Consulting page. Its site states the $499 and $599 packages, coverage and founder, but nothing about who negotiates, refunds, payment timing or dealer money, which is too thin for a fair review. Revisit if it publishes terms or Search Console shows demand.
- **Measure** with the December 27 pull: the query-map rows above, and whether `caredge-vs-truecar.html` takes "caredge vs truecar" from the hub.

## Update 2026-12-07 (evening): Navy Federal vs USAA and AAA vs Costco pages

Same instruction as above. These target the member car-buying programs (credit unions, clubs and warehouse clubs) that buyers search for by name, none of which had a page.

| URL | Owns | Title |
| --- | --- | --- |
| `/navy-federal-vs-usaa-car-buying-service.html` | navy federal car buying service (review), usaa car buying service, does USAA have one, navy federal vs usaa | Navy Federal vs USAA Car Buying Service (2026): Who Pays |
| `/aaa-vs-costco-auto-buying-program.html` | aaa car buying service (review), aaa vs costco car buying, does AAA negotiate, aaa auto buying program | AAA vs Costco Car Buying (2026): Who Sets the Price, Who Pays |

- **Navy Federal** (`CMP-NF-01`): its Car Buying Service page, read in a browser. It says TrueCar operates the service, "Each dealer sets its own pricing", and "Navy Federal Credit Union receives compensation from TRUECar when members purchase vehicles". The page's average-below-MSRP figure, "up to" incentive and military-benefit amounts and loan rates are not repeated. `navyfederal.truecar.com` returns 403, so the program's own terms weren't read.
- **USAA** (`CMP-NF-03` to `05`): TrueCar's filings say the partnership ended September 30, 2020. USAA's auto loan page and its "Is a car buying service right for you?" article (updated September 23, 2025), read in a browser on December 7, name no USAA program, and the old program URL returns 404. The page says "not one we could find" rather than "USAA has none". If USAA launches a program, rewrite the USAA section and the hub's USAA FAQ together.
- **AAA** (`CMP-AC-01` to `03`): AAA is a federation of regional clubs, so the page names the club for every quote: ace.aaa.com ("free", "managed by TrueCar, Inc.", Estimated Dealer Price, coverage limits) and AAA Northeast ("TrueCar does not broker, sell or lease motor vehicles. Each Certified Dealer sets its own pricing", the steps, the buyer bonus without its amount). Dealer fees come from TrueCar's September 2025 10-Q. The Mercedes-Benz bonus cash is time-limited and not used.
- **Costco** facts on the AAA page (`CMP-AC-04`, `05`) reuse the Costco review's sources and wording; change both pages together.
- **Sam's Club not built:** samsclub.com and help.samsclub.com returned 403 or a bot check, in scripts and in the browser, so there was nothing first-hand to quote. TrueCar's 10-Q naming Sam's Club as a partner is already on `caredge-vs-truecar.html`. Revisit if its pages become readable.
- **Wiring:** both are in `competitorPages`, so every competitor page links them (Related lines); the hub links them from its Costco section and its USAA FAQ. Resources cards and ItemList (now 125 entries), sitemap, `llms.txt`, inventory, query-map (`SEO-2026-12-07-CMP`) and `COMPARISON-PAGES-2026-10-18` updated. `AGENTS.md` now points at the test's page lists instead of repeating them.
- **Measure** with the December 27 pull, alongside the three pages above.

## Update 2026-12-07 (night): Authority Auto review

`/authority-auto-vs-steer-me-right.html` ("Authority Auto Review (2026): Fees, Deal Review, Who Pays") owns authority auto reviews, fee, free deal review and alternatives. It was the one service on the hub with sources but no page of its own.

- **Sources** (`CMP-AU-01` to `06`): About, Full Service, Free Car Deal Review, Beat the Dealer Yourself, Make a Payment and FAQ pages, read in a browser on December 7. Full Service is quoted by phone; the payment page asks for a "$200 up front fee" once you are ready to hire it, then a balance. The deal review page says it splits the improvement (its own example: $2,000 better, $1,000 fee), while the FAQ calls it "a percentage of what we save you, up to $2,000"; the page quotes both and tells readers to ask which applies. Packages are $200, $300 and $500. It says it never accepts dealer commissions.
- **Not on the pages read** (11, including the homepage, contact and testimonials, scanned for prices, refund and cancel): a Full Service price and any refund or cancellation terms. Its Terms of Use (`/full-service-0-0`) cover website use only. The page says so and tells readers to get both in writing; recheck each quarter in case they appear.
- **Broker wording:** its page titles say "Full Service Car Brokers", "Car Lease Brokers" and "Auto Broker Specialists", but its FAQ answers "Is Authority Auto a broker?" with "No." The page reports both without guessing why.
- **Not repeated:** deals-negotiated and total-savings figures, testimonials and the media and Edmunds endorsements its pages cite.
- **Wiring** as for the pages above: `competitorPages`, Related lines on every comparison page, a hub link from its Authority Auto section, Resources card and ItemList (126 entries), sitemap, `llms.txt`, inventory, query-map and `COMPARISON-PAGES-2026-10-18`.

## Update 2026-12-07 (night): Consumer Reports Build & Buy review

`/consumer-reports-build-and-buy-vs-car-buying-service.html` ("Consumer Reports Build & Buy Review (2026): Who Runs It, Who Pays") owns consumer reports build and buy review, consumer reports car buying service, and whether CR makes money from it. It completes the set of member programs on the hub that now have their own page (Costco, AAA, Navy Federal, CR).

- **Sources** (`CMP-CR-01`, `02`): CR's Build & Buy page, read in a browser (TrueCar provides and operates it; "Consumer Reports collects a fee from TrueCar for vehicles purchased from a TrueCar dealer"; "no financial relationship with any dealer"; "Each dealer sets its own pricing"; membership needed for member-only savings; its own tip to refuse dealer-prep charges), and TrueCar's September 2025 10-Q for the partner list and dealer fees, its wording confirmed verbatim in a browser the same day.
- **Not repeated:** the page's average-savings figure, dealer count and customer review.
- **Wiring** as above. The hub links it from its Consumer Reports section. Resources ItemList is now 127 entries.

## Update 2026-12-07 (night): car buying programs roundup

`/car-buying-program-vs-car-buying-service.html` ("Car Buying Programs vs Car Buying Services (2026): Who Pays") owns the generic program searches (car buying programs, best car buying program, credit union car buying service, penfed car buying service). It is a hub for the member-program pages, not a repeat of them: one table (operator, where the price comes from, who pays), the TrueCar point (AAA, Navy Federal, PenFed and CR are the same dealer network), and the perks that only count when you buy through the program.

- **PenFed** is covered here instead of on its own page, since its program is TrueCar like Navy Federal's. Source `CMP-PG-05`: its Car Buying Service page, read in a browser ("PenFed teams up with TrueCar", "Each dealer sets its own pricing", and the loan rate discount applied only after it verifies the sale came through the service, which the page paraphrases because the original sentence has a typo).
- **Definition** of a car buying program is USAA's own (`CMP-PG-09`).
- Other rows (`CMP-PG-01` to `04`, `06` to `08`) reuse the sources and wording already registered for the Costco, AAA, Navy Federal, CR and TrueCar pages; change them together.
- The hub introduces it just above its Costco section. Resources ItemList is now 128 entries.

## Update 2026-12-07 (night): Carvana page

`/carvana-vs-car-buying-service.html` ("Can You Negotiate With Carvana? Carvana vs a Car Buying Service") answers the question people actually type (can you negotiate with Carvana, does Carvana negotiate trade-ins). It is built around the honest answer: nobody can lower a Carvana price, so the service's role is to see whether dealers beat Carvana's total.

- **Sources:** Carvana's help center (`CMP-CV-01` to `05`; answers load client-side, so read them in a browser) and its 2025 Form 10-K (`CMP-CV-06`). Not repeated: the "priced as competitively as possible" claim and the customer rating in the 10-K.
- **Plans:** used cars are Pro only, so the page compares Carvana with Steer Me Right Pro at $695 and names $395 only as the new-car plan. The used-car inspection is a Private Client feature and is not offered here.
- **New cars:** don't say Carvana sells only used cars. Its 10-K calls it a used-car platform but also records five franchise dealership purchases in 2025.
- The hub mentions it in one line after its lower-cost table, not under "How each one works".

## Update 2026-12-07 (night): CarMax page

`/carmax-vs-car-buying-service.html` ("Can You Negotiate at CarMax? CarMax vs a Car Buying Service") follows the Carvana page's pattern for the CarMax negotiation, doc fee and return searches. Sources: CarMax's help center (`CMP-KM-01` to `04`) and its Form 10-K for the fiscal year ended February 28, 2026 (`CMP-KM-05`).

- **Return window:** the help article's page title says 30 days, but its answer and the 10-K both say 10 days. The page states 10 days. Recheck if CarMax fixes the title.
- **Fairness:** CarMax charges no doc or processing fees and pays consultants a flat per-car commission. The page says so plainly; don't imply it adds dealer fees.
- The Carvana page, hub line and every competitor page's Related line link it.

## Update 2026-12-07 (night): Sam's Club vs Costco page

`/sams-club-vs-costco-auto-buying-program.html` ("Sam's Club vs Costco Auto Buying Program: Who Sets the Price") owns the Sam's Club program searches and the Costco-or-Sam's-Club question.

- **Sam's Club source:** samsclub.com's own program page returns an error page to our browser, so the page uses the program’s site on TrueCar’s domain, `samsclub.truecar.com` (`CMP-SC-01`), which TrueCar operates. It says neither TrueCar nor Sam's Club brokers or sells cars, the lowest price is not guaranteed, and the member incentive needs 60 days of membership. If samsclub.com loads on a later check, read it and add a row.
- We found nothing saying whether Sam's Club itself is paid by TrueCar, so the page doesn't say it is.
- Costco rows (`CMP-SC-03`, `04`) reuse the AAA vs Costco wording. The hub's Costco section and the programs roundup link the page.
- The programs roundup now has a Sam's Club row (source `CMP-PG-10`, same page as `CMP-SC-01`), so its TrueCar count reads "five of the six".
- **Open item for Mason:** whether the $395 and $695 plans negotiate leases. The homepage only lists a lease check on Private Client. Until Mason says, no lease-broker comparison page.
- **Automatch rechecked December 7, 2026 (night):** the homepage still has packages, reviews and advice links but no terms on who negotiates, refunds, payment timing or dealer money. Still no page. Its hub entry stays as is.

## Update 2026-12-07 (night): Carvana vs CarMax page

`/carvana-vs-carmax.html` is a head-to-head of the two no-haggle used-car retailers for the "carvana vs carmax" searches. It reuses the Carvana and CarMax sources and adds two new Carvana help answers: the shipping vs delivery fee answer and the warranty answer (100 days or 4,189 miles). Sources are `CMP-CK-01` to `16`. CarMax’s limited warranty varies by state (30 days, or longer in CT, MN, RI, MA, NJ and NY), so the page never says Carvana’s is longer everywhere. Change it together with the two "can you negotiate" pages when either company changes a term. It names no prices for either company's cars.

## Update 2026-12-07 (night): questions-to-ask guide

`car-buying-service-questions.html` is a service page (recorded in [2026-11-10-service-intent-and-competitor-pages.md](2026-11-10-service-intent-and-competitor-pages.md)), but it quotes Authority Auto, Delivrd, Car Pal and CarEdge (`CMP-QA-01` to `08`), so include it in the monthly recheck: Authority Auto's and Delivrd's no-commission lines, Delivrd's change fees, refund rule and "New Cars Only" heading, Car Pal's Beat Your Best Deal split and surcharge, and CarEdge's refund rule, timing and dealer plans. On December 31 it needs no change, since it doesn't quote CarEdge's sale.

## Update 2026-12-07 (night): CarSaver review

- **Page:** `/carsaver-vs-car-buying-service.html`, titled "Is CarSaver Legit? Lifetime Warranty Rules and Who Pays CarSaver". In `competitorPages`; every competitor page's Related line links it, plus in-body links from the hub's Costco paragraph and the programs roundup.
- **Sources (`CMP-CS-01` to `03`), read in a browser December 7:** carsaver.com homepage and footnote, the lifetime warranty page and FAQ at carsaver.com/ltw (answers load only when a question is opened), and the terms at carsaver.ai, which carsaver.com links as its Terms & Conditions. The terms say CarSaver is "solely a research and communications platform", not a seller, dealer, broker or agent, and that participating dealers or other providers pay it.
- **Left out:** CarSaver's Walmart program. It shows up only in 2018 and 2019 press coverage, not on CarSaver's own pages, so the page doesn't mention Walmart and no "walmart car buying" query is mapped to it. If Walmart's own site shows a live CarSaver program later, add it with its own source row. Listing prices and discounts on carsaver.com aren't repeated.
- **Monthly recheck:** the warranty's eligibility (70,000 miles, Illinois), waiting period (homepage and warranty page word it differently; the page points readers to the dealer's agreement), maintenance intervals, transfer rule and liability cap, and the terms' fee sentence.

## Update 2026-12-07 (night): CarBargains alternatives

- **Page:** `/carbargains-vs-car-buying-service.html`, titled "CarBargains Shut Down: What to Use Instead in 2026", for people still searching for Consumers' Checkbook's dealer-bidding service. In `competitorPages`; the hub's "Is CarBargains still running?" answer and every competitor page's Related line link it.
- **Source (`CMP-KB-01`), read December 7:** Checkbook's CarBargains URL now redirects to its car buying strategies page, which opens with the closing notice (stopped September 15, 2023; 32 years; dealers bid; closed for lack of demand and changing market conditions). No fee or other old CarBargains detail is stated, since the notice gives none.
- **Recheck:** quarterly. If Checkbook restarts the service or removes the notice, update the page.

## Update 2026-12-07 (night): Capital One Auto Navigator review

- **Page:** `/capital-one-auto-navigator-vs-car-buying-service.html`, titled "Capital One Auto Navigator Review: Who Pays It and Who Negotiates". In `competitorPages`; the hub's Costco paragraph and every competitor page's Related line link it.
- **Sources (`CMP-C1-01` to `03`), read in a browser December 7:** the Auto Navigator homepage, FAQ and disclosures. The disclosures carry the money facts: some network dealers pay Capital One and get a "Dealer Partner" badge, some lenders pay it when you finance with them, and the advertised price comes from the dealer. The page only describes Auto Navigator as a shopping and pre-qualification tool and makes no claim that Steer Me Right negotiates financing.
- **Monthly recheck:** the Dealer Partner and lender-payment sentences in the disclosures, and the FAQ's "not final" and "free to do so" lines.

## Update 2026-12-07 (night): Vroom alternatives

- **Page:** `/vroom-vs-car-buying-service.html`, titled "Vroom Shut Down: Where to Buy or Sell a Used Car Online Now", for people still searching for Vroom. In `competitorPages`; the hub's "Other programs and platforms" list and every competitor page's Related line link it.
- **Sources (`CMP-VR-01` to `03`), read December 7:** vroom.com (halt notice, UACC and CarStory continuing, phone lines for existing customers' GAP, service plan and roadside questions; the numbers aren't repeated on the page) and two Vroom 8-K filings on sec.gov (the January 2024 wind-down decision and the later "substantially completed" report). Carvana and CarMax facts reuse the `CMP-CV` and `CMP-KM` reads.
- **Recheck:** the Carvana and CarMax lines go with those pages' monthly recheck. The Vroom sources are quarterly: if vroom.com changes its notice or the customer resources move, update the page. UACC's and CarStory's own terms aren't described. The page names only Pro ($695), since used cars are Pro only, so the January 15 find-and-replace covers it.

## Update 2026-12-07 (night): Rolo Rides review

- **Page:** `/rolo-rides-vs-steer-me-right.html`, titled "Rolo Rides Review: $999 Car Buying Advocate vs Steer Me Right". Rolo Rides came up in AI Mode's answer to S01 in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). In `competitorPages`; the hub's "How each one works" section has a Rolo Rides entry after Automatch, and every competitor page's Related line links the review.
- **Sources (`CMP-RR-01` to `03`), read in a browser December 7:** its FAQ (answers read from the page markup), pricing page with the Terms & Conditions pop-up, and how it works page. The site has no website terms of use and its robots.txt allows crawling. Its savings math, transaction counts and client stories aren't repeated. We say we haven't used it.
- **Monthly recheck:** the $999 fee, the terms' non-refundable and not-contingent lines, the 48-hour line, and the "new or pre-owned, nationwide" scope. The $999 appears in the page's title, meta description and table, the `blog.html` card, the hub's Rolo Rides entry and table row (`CMP-HUB-23`), and `llms.txt`; change them together. Our $395 and $695 on the page are covered by the January 15 find-and-replace. Its lease line is quoted as its own; our lease coverage is still an open item for Mason, so the page makes no lease claim for Steer Me Right.
- **Left out (terms):** Edmunds' visitor agreement (read December 7) bars "any automated use of the system" and "data mining, robots or similar data gathering, scraping or extraction tools", so there's no Edmunds page. PenFed's car buying page returned 403 to automated reads; it waits for a person to read it.

## Update 2026-12-07 (night): CarGurus guide

- **Page:** `/cargurus-vs-car-buying-service.html`, titled "Does CarGurus Negotiate for You? Deal Ratings and Who Pays It". CarGurus was cited in AI answers to price questions in the December 6 baseline. In `competitorPages`; the hub's "Other programs and platforms" list and every competitor page's Related line link it.
- **Sources (`CMP-CG-01` and `02`), read December 7:** the how CarGurus works page, read in a browser (its [terms of use](https://www.cargurus.com/about/terms-of-use) bar systematic automated extraction except under the Robots Exclusion Protocol, and `/about/` isn't disallowed; they also say Site Content may not be reproduced, deep-linked or publicly displayed except as they allow. The page uses short attributed quotes, as every page in this family does; Mason can pull it if he reads the terms differently), and its Form 10-K for 2025 (filed February 19, 2026), read from sec.gov. Instant Max Cash Offer isn't mentioned: the 10-K says CarOffer, which ran it, was wound down.
- **Quarterly recheck:** the revenue sentence, "never changes the Deal Rating", the fee and tax exclusions, and the rating names (the 10-K says "High Priced"; the website says "High Price"; the page quotes the 10-K). Recheck the 10-K when the 2026 report is filed.

## Update 2026-12-07 (night): CarEdge vs Costco Auto Program

- **Page:** `/caredge-vs-costco-auto-program.html`, titled "CarEdge vs Costco Auto Program: Who Negotiates and Who Pays". The two were the most-named services in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). In `competitorPages`; the hub's Costco entry and every competitor page's Related line link it.
- **Sources (`CMP-EC-01` to `04`):** the same December 7 browser reads as `CMP-TC-01`/`02` (CarEdge pricing, including the client-rendered sale, and dealer pricing) and `CMP-CC-01`/`02` (Costco Auto Program homepage and privacy policy). No new site reads.
- **On December 31, 2026:** remove the $699 sale figure from this page (short answer, cost section and table) and its `llms.txt` line, and update the page's dates, sitemap `lastmod` and `CMP-EC-01`. Same day as the other CarEdge sale removals above.
- **Monthly recheck:** CarEdge's fee, refund rule and dealer plan line; Costco's "do not negotiate" and participation-fee lines. Our $395 and $695 on the page are covered by the January 15 find-and-replace.

## Update 2026-12-07 (night): PenFed vs Navy Federal car buying service

- **Page:** `/penfed-vs-navy-federal-car-buying-service.html`, titled "PenFed vs Navy Federal Car Buying Service: Both Run on TrueCar". In `competitorPages`; the programs roundup's PenFed perk line and every competitor page's Related line link it. "penfed car buying service" stays mapped to the programs roundup.
- **Sources (`CMP-PN-01` to `03`):** PenFed's car buying service page, read in a browser December 7 (penfed.org returns 403 to plain fetches; it has no website terms page and its robots.txt allows `/auto`), and the same December 7 reads as `CMP-NF-01` (Navy Federal) and `CMP-NF-02` (TrueCar's September 2025 10-Q). Rates, average-savings figures and bonus or reimbursement amounts aren't repeated. PenFed's page doesn't say whether TrueCar pays PenFed, so the page says so.
- **Quarterly recheck:** PenFed's TrueCar line, rate-discount fine print and 60-day rule; Navy Federal's compensation line and military package; TrueCar's dealer-fee sentence when a newer 10-Q or 10-K is out. Our $395 and $695 are covered by the January 15 find-and-replace.
- **TrueCar's filings:** TrueCar completed a merger in January 2026 (8-K filed January 22, 2026, after a Form 25 delisting notice on January 21) and no longer files reports, so the September 2025 10-Q stays its latest public account. `caredge-vs-truecar.html` already says so.
- **Query map value:** the CarGurus and PenFed vs Navy Federal rows use a new `release_constraint` value, `competitor_facts_rechecked_quarterly`, matching their quarterly recheck here.

## Update 2026-12-07 (night): Delivrd vs Car Pal

- **Page:** `/delivrd-vs-car-pal.html`, titled "Delivrd vs Car Pal: Fees, Refunds and Which Cars Each Covers". In `competitorPages`; the hub's Car Pal entry and every competitor page's Related line link it.
- **Sources (`CMP-DC-01` to `09`):** the same December 7 reads as `CMP-CD-02`/`03`, `CMP-QA-02` and `CMP-HUB-13` (Delivrd Insta-Pay page, service agreement, about page) and `CMP-CP-01`, `02`, `04` to `06` (Car Pal pricing, FAQ, terms, deposit and balance pages). No new site reads. Delivrd's start window isn't quoted, since its page shows 3–5 business days while older markup says 5–8.
- **Monthly recheck:** Delivrd's $1,000, "New Cars Only", refund and change fees; Car Pal's $1,195 and $1,695, the surcharge, the $495 retainer and balance timing, and the FAQ's coverage line. Our $395 and $695 are covered by the January 15 find-and-replace.

## Update 2026-12-07 (night): Deal Drvn review

- **Page:** `/deal-drvn-vs-steer-me-right.html`, titled "Deal Drvn Review: $600 Car Negotiation Service vs Steer Me Right". Deal Drvn ($600) came up in two AI answers in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). In `competitorPages`; the hub has a Deal Drvn entry before Authority Auto and a table row (`CMP-HUB-24`), and every competitor page's Related line links the review.
- **Sources (`CMP-DD-01` to `04`), read in a browser December 7:** its pricing page, terms (last updated August 25, 2026; no bar on automated reads, robots.txt allows all), homepage and FAQ. Its average-savings figures, deal counts, ratings, client stories and the before-and-after deal on its about page aren't repeated, and the page doesn't name its founder. The validator bans the phrase "savings guarantee" site-wide, so the page says "new-car guarantee" or "its guarantee".
- **Monthly recheck:** the $600 fee and Stripe payment line, the non-refundable line in the terms, the guarantee wording and its new-car-only scope, the $199 Finance Office Prep, and "No dealer commissions or referral fees". The $600 appears in the page's title, description and table, the `blog.html` card, the hub entry and row, and `llms.txt`; change them together.
- **January 15:** our $395 and $695 on the page are covered by the find-and-replace. The page never subtracts our price from Deal Drvn's, so nothing else changes.

## Update 2026-12-07 (night): Car Concierge review

- **Page:** `/car-concierge-vs-steer-me-right.html`, titled "Car Concierge Review: $900 Car Buying Service vs Steer Me Right". Car Concierge (gocarconcierge.com) came up in four AI answers in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). In `competitorPages`; the hub has a Car Concierge entry after Deal Drvn and a table row (`CMP-HUB-25`), and every competitor page's Related line links the review. It links our `car-buying-concierge.html`; "car buying concierge" stays mapped there, and this page takes only the brand queries.
- **Sources (`CMP-GC-01` to `03`), read in a browser December 7:** its pricing page (price tables read from the markup), FAQ and terms (updated April 25, 2025; no bar on automated reads, robots.txt allows all). Its savings claims and client-outcome counts aren't repeated, and the page names no founder. The page points out that its terms list a $500 completion payment while its FAQ says "the rest" is due at delivery, and that the FAQ's "no deadline" sits beside a 12-month termination right in the terms.
- **Other names:** "Car Concierge Pro" in the baseline is a different site. The page says which Car Concierge it covers and doesn't claim anything about the other.
- **Monthly recheck:** the $900, $1,000 and $1,200 tiers, the $300 ($400) retainer and balance timing, the "licensed auto broker" line, "never takes money from dealerships", and whether the terms still say $500. The tiers appear in the page's title, description and table, the `blog.html` card, the hub entry and row, and `llms.txt`.
- **January 15:** after the price rise, Steer Me Right Pro ($895) is $5 under Car Concierge's $900 tier, and the page says we're "a lower flat fee". That stays true, but reread the fit section and CTA that day.

## Update 2026-12-07 (night): Costco vs TrueCar question, and who was skipped

- **No new page for "Costco vs TrueCar":** `sams-club-vs-costco-auto-buying-program.html` already compares Costco with a TrueCar-run program, so a second page would duplicate it. Instead `costco-auto-program-vs-car-buying-service.html` gained a FAQ, "Is the Costco Auto Program the same as TrueCar?", that links the Sam's Club page, and three query-map rows point there. Its facts come from `CMP-CC-02` (Affinity runs Costco's program) and TrueCar's September 2025 10-Q (`CMP-NF-02`, co-branded programs), with no new outside link.
- **Skipped:** Negotiated (getnegotiated.com) sits behind a bot checkpoint, so it wasn't read. YourCarHaggler publishes no fee, so a review would have little to compare; its terms allow reading if Mason wants one later. AARP's terms bar robots, scrapers and any use of its content to train or ground AI, so there's no AARP page.

## Update 2026-12-07 (night): refund policies guide

- **Page:** `/car-buying-service-refund-policy.html`, titled "Car Buying Service Refund Policies: 7 Services Compared". It groups seven services by how their refund rule works (refund until work starts, non-refundable early, most of the fee at delivery, a refund tied to the result) and maps only generic refund searches; brand refund searches stay on the brand pages. In `competitorPages`; every competitor page's Related line links it. No hub entry. The slug matches the `car-buying-service-*` analytics pattern, so `web-analytics.js` didn't change.
- **Sources (`CMP-RF-01` to `10`):** copies of the same December 7 reads as `CMP-CW-01`, `CMP-CD-03`, `CMP-CP-04` to `06`, `CMP-RR-02`, `CMP-DD-01`/`02` and `CMP-GC-02`/`03`. No new site reads. Steer Me Right's rule is quoted from `policy.html#refund-policy`. Delivrd's "When you pay" says "Before work starts", from its refund-before-work clause, not the older "up front" paraphrase. Automatch and Authority Auto are left out because no refund row exists for them; the page doesn't say why.
- **Grew to nine services the same night:** Car Buyer's Advocate (Minnesota) and Your Car Buying Advocate were added under "Non-refundable early" and to the table (`CMP-RF-11`, `12`, copies of `CMP-BV-02` and `CMP-YA-03`). The title is now "Car Buying Service Refund Policies: 9 Services Compared", and the "seven" lines on the blog card, `llms.txt`, the questions, cost and concierge pages now say nine.
- **Grew to ten services the same night:** Car Concierge Pro was added under "Non-refundable early" and to the table (`CMP-RF-13` to `15`, copies of `CMP-CX-05`, `CMP-CX-03` and `CMP-CX-02`: bylaws, refund policy and terms). The title is now "Car Buying Service Refund Policies: 10 Services Compared", and the "nine" lines on the blog card, `llms.txt`, the questions, cost and concierge pages now say ten.
- **Grew to 11 services the same night:** Car Haggle Helper was added under "A refund tied to the result" and to the table (`CMP-RF-16`, a copy of `CMP-HH-01`). The title is now "Car Buying Service Refund Policies: 11 Services Compared", and the blog card, `llms.txt`, the questions, cost and concierge pages say 11.
- **Grew to 12 services the same night:** Car Buying Buddy was added under "Most of the fee due when you get the car" and to the table (`CMP-RF-17`, a copy of `CMP-BB-01`). The title is now "Car Buying Service Refund Policies: 12 Services Compared", and the description, short answer, FAQ, `llms.txt`, the questions, cost and concierge pages now say 12.
- **Grew to 13 services the same night:** Real Deal Coach was added under "Non-refundable early" and to the table (`CMP-RF-18`, a copy of `CMP-RD-02`). The short answer no longer names Car Buying Buddy twice. The title, description, short answer, FAQ, `llms.txt`, the questions, cost and concierge pages now say 13.
- **Grew to 14 services the same night:** Top Car Negotiators was added under "Most of the fee due when you get the car" and to the table (`CMP-RF-19`, a copy of `CMP-TN-01`). The title, description, short answer, FAQ, `llms.txt`, the questions, cost and concierge pages now say 14.
- **Grew to 15 services the same night:** CarBuy.ing was added under "Refund until work starts", after Delivrd, and to the table (`CMP-RF-20`, a copy of `CMP-CI-02`). The short answer now says Delivrd’s and CarBuy.ing’s rules are close to ours. The title, description, FAQ, `llms.txt`, the questions, cost and concierge pages now say 15.
- **Grew to 16 services the same night:** AutoPriceNow was added under "Refund until work starts", after CarBuy.ing, and to the table (`CMP-RF-21`). Its rule refunds the unearned balance after work starts, under a schedule agreed up front. The title, description, FAQ, `llms.txt`, the questions, cost and concierge pages now say 16.
- **Monthly recheck:** every refund line in the table, with the brand pages they copy. If any brand page's refund wording changes, change this page the same day. Our $395 and $695 are covered by the January 15 find-and-replace, and the CarEdge $699 sale isn't on this page.

## Update 2026-12-07 (night): Delivrd vs Authority Auto

- **Page:** `/delivrd-vs-authority-auto.html`, titled "Delivrd vs Authority Auto: Fees, Refunds and Which Cars Each Does". In `competitorPages`; every competitor page's Related line links it. No hub entry. The slug matches the `-vs-` analytics pattern, so `web-analytics.js` didn't change.
- **Sources (`CMP-DA-01` to `09`):** copies of the same December 7 reads as `CMP-DC-01` to `03` (Delivrd Insta-Pay page, service agreement, about page) and `CMP-AU-01` to `06` (Authority Auto about, full service, deal review, coaching, payment and FAQ pages). No new site reads. Authority Auto posts no full-service price, so the page says "quoted by phone" and never claims we cost less than it. It doesn't say when Delivrd is paid (see the "up front" note below), and it doesn't name either founder.
- **Monthly recheck:** Delivrd's $1,000, "New Cars Only", refund and change fees; Authority Auto's $200 retainer, the deal review's split and $2,000 cap, the $200/$300/$500 coaching packages, its new-or-pre-owned and leasing lines, and whether it now posts a full-service price or refund terms. Our $395 and $695 are covered by the January 15 find-and-replace. "A posted flat fee below Delivrd's" still holds at $495 and $895.

## Update 2026-12-07 (night): Your Car Buying Advocate review

- **Page:** `/your-car-buying-advocate-vs-steer-me-right.html`, titled "Your Car Buying Advocate Review: From $899 vs Steer Me Right". Your Car Buying Advocate (yourcarbuyingadvocate.com) was named or cited in Google AI Mode, Gemini and Copilot answers in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). In `competitorPages`; the hub has an entry and a table row after Car Concierge, and every competitor page's Related line links the review. Only brand searches map to it, so "car buyers advocate" stays on `car-buyers-advocate.html`; a FAQ says it is not carbuyersadvocate.com, which we haven't reviewed.
- **Terms check:** its robots.txt allows the pages read, and its terms (last updated June 30, 2020; the footer's "Terms of Use" goes to the same page) have no clause on automated access.
- **Sources (`CMP-YA-01` to `04`, `CMP-HUB-26`):** pricing page ($899 "starting at", $99/hr consulting, broker and lease FAQ, all 50 states), concierge page (steps, deposit, trade-in, no dealer money), terms (deposits non-refundable) and the footer's Dealer Connect page (closed, "I take no money from dealerships, in either direction"), all read in a browser on December 7. The page says the deposit amount, balance timing and what raises the price above $899 aren't published, and that its pages don't say new or used. Left out: testimonials and review widgets, advocate and founder names, the founder story page, the time-spent figures and its claims about other services. The hub's dealer-money table doesn't list it, like the other services added December 7.
- **Monthly recheck:** the $899 and $99/hr cards, the broker, lease and 50-states FAQ answers, the deposit clause and its terms date, and the Dealer Connect page. The site says it is being rebuilt "in real time, with AI", so expect changes. On January 15 Pro at $895 is only $4 under $899; see the [price-rise doc](2026-11-28-price-rise.md).

## Update 2026-12-07 (night): Car Buyer's Advocate (Minnesota) review

- **Page:** `/car-buyers-advocate-minnesota-vs-steer-me-right.html`, titled "Car Buyer's Advocate (Minnesota) Review: $695 vs Steer Me Right". carbuyersadvocate.com was cited in Google AI Mode and Copilot answers to "car buyers advocate" in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). Its name is also the generic job title, so the page says so up top and links `car-buyers-advocate.html`, and only brand and Twin Cities searches map to it. In `competitorPages`; the hub has an entry and a table row after Your Car Buying Advocate, every competitor page's Related line links it, and the Your Car Buying Advocate FAQ now links it instead of calling it unreviewed.
- **Terms check:** robots.txt allows everything but `/api/` and `/cdn-cgi/`, and the site has no terms page of its own (its only terms links are Google reCAPTCHA's). Its refund policy sits in its FAQ.
- **Sources (`CMP-BV-01` to `03`, `CMP-HUB-27`):** services page ($695 paid up front, new or used, in person in the Twin Cities and by phone anywhere, buyer's fee its only pay, $100/hr and per-task prices), FAQ (non-refundable once work begins, not contingent on buying, order-change fees, not a dealership) and order form (service starts on submission, $595 sell-only, new/used/lease options, search radius), all read in a browser on December 7. Left out: the owners' names, their backstory, ratings, client counts and savings claims. The page makes no claim about whether Steer Me Right comes to the dealership, and links our Minneapolis–St. Paul page.
- **Monthly recheck:** the $695 fee and up-front line, the refund policy and change fees, the $100/hr and task prices, the $595 sell-only fee and the order form's lease option.

## Update 2026-12-07 (night): Car Concierge Pro review

- **Page:** `/car-concierge-pro-vs-steer-me-right.html`, titled "Car Concierge Pro Review: $998 Flat Fee vs Steer Me Right". Car Concierge Pro (carconciergepro.com) shares most of its name with Car Concierge (gocarconcierge.com), so each review's FAQ points to the other. In `competitorPages`; the hub has an entry, a table row and a trademark line after Car Buyer's Advocate (Minnesota), every competitor page's Related line links it, and `car-buying-concierge.html` names it among the one-by-one reviews. Only brand searches map to it.
- **Terms check:** robots.txt allows everything, and its terms have no clause on automated access.
- **Sources (`CMP-CX-01` to `05`, `CMP-HUB-28`):** pricing page ($998, $1,497 with a trade-in, 50% to begin and 50% on completion, $99 add-ons, free discovery call), terms (work starts on the first payment, research non-refundable once begun, refund if it's unresponsive for 7+ days, 60 days and one vehicle, client pays, no dealer kickbacks, not a broker), bylaws (`CMP-CX-05`: first payment non-refundable once the engagement starts, unless it decides otherwise, whether or not the client buys), refund policy (completion payment generally due once it has materially performed, even if the client doesn't buy; may be waived for a material failure) and home page (buying, leasing, selling, new or used, USA, Canada and UAE, Scottsdale mailing address), all read in a browser on December 7. Left out: the owner's name and contact details, ratings, client counts, savings totals and the White Glove tier for cars over $100,000 (Private Client stays off competitor pages). The leasing price cards sit in a hidden tab, so the page says only that its terms list buying and leasing as one service.
- **Monthly recheck:** the $998 and $1,497 cards and the 50/50 line, the terms' refund lines, the bylaws' Initial Payment clause, the refund policy's completion-payment list, and the add-on prices.

## Update 2026-12-07 (night): CarEdge vs Authority Auto

- **Page:** `/caredge-vs-authority-auto.html`, titled "CarEdge vs Authority Auto: Fees, Refunds and Dealer Ties". CarEdge (25) and Authority Auto (5) were both named in non-brand answers in the [December 6 baseline](2026-12-06-ai-answer-baseline.md), and no page compared them. In `competitorPages`; every competitor page's Related line links it. No hub entry, like the other two-company pages. Only the head-to-head searches and "does caredge get paid by dealers" map to it.
- **Sources (`CMP-CA-01` to `08`):** CarEdge's pricing page (Concierge $999 flat per car, buying or leasing, new or used, AI Buying Agent $49.99 beta, FAQ refund rule) and dealer pricing page (Certified and Assistant from $500 a month per rooftop, Certified dealers get CarEdge shoppers first, no dealer commissions), both reread in a browser on December 7; Authority Auto rows are copies of the same night's `CMP-DA-04` to `09`. The page says CarEdge shows a year-end sale price through December 31, 2026 without giving the figure, so it isn't on the December 31 removal list. The CarEdge refund answer sits in an expandable FAQ and the page's FAQPage data.
- **Monthly recheck:** CarEdge's $999 card, its refund FAQ and the dealer plan prices; Authority Auto's $200 retainer, deal-review split and FAQ dealer line. After December 31, reread the sale sentence and drop it if the sale is gone.

## Update 2026-12-07 (night): Delivrd vs Costco Auto Program

- **Page:** `/delivrd-vs-costco-auto-program.html`, titled "Delivrd vs Costco Auto Program: Which One Negotiates for You". Costco Auto Program (23) and Delivrd (20) were among the most-named services in non-brand answers in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). Built on the CarEdge vs Costco layout. In `competitorPages`; every competitor page's Related line links it. No hub entry. Only the head-to-head searches map to it; "costco auto program" searches stay on the Costco review.
- **Sources (`CMP-DO-01` to `05`):** copies of the same night's Delivrd reads (`CMP-DA-01` to `03`: deal page, service agreement, about page) and Costco reads (`CMP-EC-03`, `04`: homepage, privacy policy). No new site reads.
- **Monthly recheck:** with the Delivrd and Costco brand pages; change this page the same day if either changes.

## Update 2026-12-07 (night): Delivrd vs TrueCar

- **Page:** `/delivrd-vs-truecar.html`, titled "Delivrd vs TrueCar: Who Negotiates and Who Pays Them". TrueCar (21) and Delivrd (20) were among the most-named services in non-brand answers in the [December 6 baseline](2026-12-06-ai-answer-baseline.md). In `competitorPages`; every competitor page's Related line links it. No hub entry. Only the head-to-head searches map to it; "truecar alternatives" and "does truecar negotiate for you" stay on `caredge-vs-truecar.html`.
- **Sources (`CMP-DT-01` to `05`):** copies of the same night's Delivrd reads (`CMP-DA-01` to `03`) and TrueCar's SEC rows (`CMP-TC-03`, `04`: the Q3 2025 10-Q and the EDGAR filing index showing its Form 15). truecar.com blocks automated reads, so the page says TrueCar facts come from its filings. It leaves out the merger price and the co-branded partner list.
- **Monthly recheck:** with the Delivrd brand pages, and EDGAR for any new TrueCar filing.

## Update 2026-12-07 (night): Car Haggle Helper review

- **Page:** `/car-haggle-helper-vs-steer-me-right.html`, titled "Car Haggle Helper Review: 30% of Savings vs a Flat Fee". Car Haggle Helper (carhagglehelper.com) is a one-person negotiator paid only from savings, the first share-of-savings service reviewed on its own. In `competitorPages`; the hub has an entry and a table row after Car Concierge Pro, every competitor page's Related line links it, the cost page's "share of the savings" fee model names it, and the refund guide (now 11 services) lists it under "A refund tied to the result".
- **Terms check:** robots.txt allows everything, and the one-page site has no terms page or terms link.
- **Sources (`CMP-HH-01`, `02`, `CMP-HUB-29`, `CMP-RF-16`):** the site and its FAQ: 30% of savings below an agreed advertised price, the $600-on-$2,000 example, a $99 deposit applied or refunded, used cars at an unpublished flat rate, success fee paid before the dealer details, exact car first, 50-100 miles, 30 days, 1-2 weeks, not paid by dealers. The page works out the break-even against our fees ($1,317 against $395, $2,317 against $695) and says its site doesn't cover a fee refund if you don't buy after paying. Left out: the average-savings figure, testimonials, press logos and the owner's name.
- **Monthly recheck:** the 30% rate, the deposit and the used-car pricing line.

## Update 2026-12-07 (night): Car Buying Buddy review

- **Page:** `/car-buying-buddy-vs-steer-me-right.html`, titled "Car Buying Buddy Review: $295 Only If You Buy vs Steer Me Right". Car Buying Buddy (carbuyingbuddy.net, Milpitas, California) charges $295 only if you buy, new cars only, through a Northern California dealer network. It's the cheapest flat fee we review, and the page says so. In `competitorPages`; the hub has an entry and a table row after Car Haggle Helper, every competitor page's Related line links it, the cost page's flat-fee model names it, and the refund guide (now 12 services) lists it under "Most of the fee due when you get the car".
- **Terms check:** robots.txt allows everything (it only slows some SEO bots), and no terms page was found on the site or in its sitemap.
- **Sources (`CMP-BB-01` to `05`, `CMP-HUB-30`, `CMP-RF-17`):** the home page, the San Jose page and three blog posts (how it works, is it worth it, the trade-in trap): $295 only if you buy, free search and quotes, paid when you go to sign, new only with no used, Tesla or Rivian, used buyers referred to a partner, Northern California network with remote clients by phone and email, no dealer commissions or referral fees, and a fair-or-not read on your trade-in offer. Left out: the savings average, ratings, years of experience, the owner's name and the partner's name.
- **Monthly recheck:** the $295 fee, the only-if-you-buy rule and the new-only line.

## Update 2026-12-07 (night): Chicago Auto Consulting review

- **Page:** `/chicago-auto-consulting-vs-steer-me-right.html`, titled "Chicago Auto Consulting Review: $395 to $2,495 vs Steer Me Right". Chicago Auto Consulting (chiautoconsulting.us, Niles, Illinois) sells $395 advice (you negotiate), $995 negotiation and $2,495+ full concierge. The page's main point is that its $395 doesn't negotiate and ours does. In `competitorPages`; the hub has an entry and a table row after Car Buying Buddy, every competitor page's Related line links it, the cost page's flat-fee model names it, and the page links our Chicago city page. "chicago car buying concierge" and "bay area car buying service" are mapped to the city pages, not these reviews. Not in the refund guide, since it publishes no refund rule.
- **Terms check:** robots.txt allows all but `/api/`. The site is one page (its sitemap lists only the home page) with no terms, privacy or refund page.
- **Sources (`CMP-CH-01`, `CMP-HUB-31`):** the packages and FAQ, with the FAQ answers expanded in the browser: the three fees and what each includes, the $395 credit on upgrade, transport and inspections at cost, Stripe checkout, new, used, CPO and leases, out-of-state sourcing, no dealer pay. Left out: the founder's name, the market and junk-fee statistics, and the hours claim.
- **Monthly recheck:** the three fees, the upgrade credit and whether a refund policy has appeared.

## Update 2026-12-07 (night): Real Deal Coach review

- **Page:** `/real-deal-coach-vs-steer-me-right.html`, titled "Real Deal Coach Review: $299 to $799 vs Steer Me Right". Real Deal Coach (realdealcoach.com, Gulf Coast Ventures LLC, terms under Florida law, nationwide; its privacy policy gives no address) sells $299 coaching where you get the quotes, $699 negotiation and $799 negotiation with a trade-in. In `competitorPages`; the hub has an entry and a table row after Chicago Auto Consulting, every competitor page's Related line links it, the cost page's flat-fee model names it, and the refund guide (now 13 services) lists it under "Non-refundable early".
- **Terms check:** robots.txt allows all. Its terms of use (last updated January 3, 2026) were read first; they bar copying its content and tools without permission but say nothing about automated reading, so the page quotes one short line and paraphrases the rest. Its FAQ page shows only question titles, so nothing comes from it.
- **Sources (`CMP-RD-01`, `02`, `CMP-HUB-32`, `CMP-RF-18`):** the home page (four options and what the VIP plans do) and the terms (fees due at booking, consulting time non-refundable once a session starts, unused services case by case, no guarantees, not a dealer or broker). It doesn't say whether it handles used cars, so the hub's car cell says "Not specified". Left out: the savings average, satisfaction claims, testimonials and years in the business.
- **Monthly recheck:** the four prices, the refund terms and the terms' "Last Updated" date.

## Update 2026-12-07 (night): Top Car Negotiators review

- **Page:** `/top-car-negotiators-vs-steer-me-right.html`, titled "Top Car Negotiators Review: $800 and $1,000 vs Steer Me Right". Top Car Negotiators (topcarnegotiators.com, a Google Sites page) charges $800 or $1,000, custom from $450 and $1,500 for commercial vehicles. $350 is non-refundable up front and comes off the total; the rest is due after signing, and none of it if the savings don't cover the fee. In `competitorPages`; the hub has an entry and a table row after Real Deal Coach, every competitor page's Related line links it, the cost page's flat-fee model names it, and the refund guide (now 14 services) lists it under "Most of the fee due when you get the car".
- **Terms check:** no robots rules beyond the Google Sites default and no terms page (its Documentation page is empty).
- **Sources (`CMP-TN-01`, `CMP-HUB-33`, `CMP-RF-19`):** the home page only. The package names in the review's table ("Popular", "Full", "Commercial", "Custom") are ours, and the note under the table says so. Its name for its fee promise uses a phrase the validator bans, so the pages describe it without naming it. Left out: ratings, savings claims and staff credentials.
- **Monthly recheck:** the four prices and the $350 rule.

## Update 2026-12-07 (night): CarBuy.ing review

- **Page:** `/carbuy-ing-vs-steer-me-right.html`, titled "CarBuy.ing Review: $1,000 Flat Fee vs Steer Me Right". CarBuy.ing (carbuy.ing, CarBuy.ing, Inc., Clover, South Carolina, nationwide) charges $1,000 for one new-car deal, purchase or lease, no used or CPO. Full refund before it begins active work (paying and onboarding don't count), none after unless the law requires it, and $500 to switch make or model after the search starts (color or trim changes are free). In `competitorPages`; the hub has an entry and a table row after Top Car Negotiators, every competitor page's Related line links it, the cost page's flat-fee list names it, and the refund guide (now 15 services) lists it under "Refund until work starts".
- **Terms check:** no robots.txt (404). The terms (last updated October 24, 2026) don't bar automated reads.
- **Sources (`CMP-CI-01`, `02`, `CMP-HUB-34`, `35`, `CMP-RF-20`):** the home page with its FAQ expanded, and the terms of service. `CMP-HUB-35` covers the hub's name link to the home page. Left out: reviews, savings claims and the founder's name.
- **Monthly recheck:** the $1,000 fee, the $500 change-of-scope fee, the refund rule and the terms' "Last updated" date.

## Update 2026-12-07 (night): National Auto Deal Negotiators on the hub

- **Hub only, no review:** National Auto Deal Negotiators (nationalautodealnegotiators.com) is a one-page site with a flat $800 fee, new cars and trade-ins, nationwide and fully remote, and no terms or refund page. That isn't enough for its own page, so it has a hub entry and a table row after CarBuy.ing (`CMP-HUB-36`). Its savings range isn't repeated. No robots.txt.
- **Also:** the query map's "carbuying review" row was dropped, since it reads as a generic car buying review search rather than CarBuy.ing's brand.
- **Monthly recheck:** the $800 fee and whether a refund rule or terms page has appeared.

## Update 2026-12-07 (night): TrueCar review

- **Page:** `/truecar-vs-car-buying-service.html`, titled "TrueCar Review (2026): Is It Worth It, and Who Pays It?". TrueCar was named in 21 of the AI-answer baseline rows, third after CarEdge and Costco, and had no page of its own. It covers what TrueCar does, who pays it, whether its price is negotiable, the programs that run on it and its 2026 status. The slug follows the `-vs-car-buying-service` pattern, so `web-analytics.js` didn't change. In `competitorPages`; the hub's Consumer Reports entry links it beside CarEdge vs TrueCar, and every competitor page's Related line links it. No hub row, refund-guide or cost-page change, since TrueCar charges shoppers nothing.
- **No new reads:** truecar.com still blocks automated reads, so nothing was retried. `CMP-TR-01` to `03` copy `CMP-TC-03` (the Q3 2025 10-Q), `CMP-TC-04` (the EDGAR filing list) and `CMP-NF-01` (Navy Federal's page, the source for "Each dealer sets its own pricing"), with their original dates.
- **Query map:** "truecar alternatives", "does truecar negotiate for you" and "how does truecar make money" moved here from `caredge-vs-truecar.html`, which keeps the CarEdge-versus rows. New rows: truecar review(s), is truecar worth it, legit, free, price negotiable, do dealers pay truecar.
- **Body links (same night):** `caredge-vs-truecar.html` links the review from its alternatives section and its "does TrueCar negotiate" and "how does TrueCar make money" answers, so those queries have one owner. The Consumer Reports, Navy Federal vs USAA, PenFed vs Navy Federal, Sam's Club vs Costco and car buying programs pages link it where they say TrueCar runs the program; AAA vs Costco links Costco Auto Program vs TrueCar, and the CarGurus guide links CarGurus vs TrueCar. The short answers on all three TrueCar pages say it doesn't negotiate "as its filings describe it".
- **Recheck quarterly** with the other TrueCar pages. If truecar.com becomes readable, add its own pages here first.

## Update 2026-12-07 (night): Costco Auto Program vs TrueCar

- **Page:** `/costco-auto-program-vs-truecar.html`, titled "Costco Auto Program vs TrueCar (2026): Prices and Who Pays". Costco and TrueCar are two of the three most-named brands in the AI-answer baseline, and the Costco review only answered "is it the same as TrueCar" in one FAQ. In `competitorPages`; every competitor page's Related line links it, and the Costco review's TrueCar FAQ links it. No hub change.
- **No new reads:** `CMP-CT-01` to `04` copy `CMP-CC-01`/`02` (Costco program home page and privacy policy) and `CMP-TC-03`/`04` (TrueCar's Q3 2025 10-Q and filing list) with their original dates. The page says only that Costco isn't among the partners TrueCar's last report names and that Affinity Auto Programs operates Costco's program, both from those rows.
- **Query map:** "costco auto program vs truecar", "costco vs truecar car buying" and "is costco car buying truecar" moved here from the Costco review. New rows: costco or truecar, does costco use truecar, truecar vs costco.
- **Recheck quarterly** with the Costco and TrueCar pages.

## Update 2026-12-07 (night): CarGurus vs TrueCar

- **Page:** `/cargurus-vs-truecar.html`, titled "CarGurus vs TrueCar (2026): Deal Ratings, Prices and Who Pays". A common pairing for shoppers comparing price tools, and both are cited in AI price answers. In `competitorPages`; every competitor page's Related line links it. No hub change.
- **No new reads:** `CMP-GT-01` to `04` copy `CMP-CG-01`/`02` (CarGurus' how-it-works page and 2025 10-K) and `CMP-TC-03`/`04` (TrueCar's Q3 2025 10-Q and filing list) with their original dates. CarGurus facts are paraphrased with no direct quotes from its site, given its terms (see the CarGurus note below). The page doesn't say CarGurus is free to shoppers, since no row says so.
- **Query map:** new rows for cargurus vs truecar, truecar vs cargurus, cargurus or truecar, is cargurus better than truecar.
- **Recheck quarterly** with the CarGurus and TrueCar pages.

## Update 2026-12-07 (night): AutoPriceNow on the hub and refund guide

- **Hub, refund guide and cost page only:** AutoPriceNow's terms (autopricenow.com/terms, version 2026-10-17-v4) list Bronze $99.99 for three months of advice, Silver $499.99 per car with a consultant at the dealership, and Gold $999.99 per car. Full refund before substantive work, then the unearned balance, with deductions only under a schedule agreed before work started. robots.txt on autopricenow.com allows all, and the terms don't bar automated reads; the app itself runs on autopricenow.floot.app. Sources `CMP-HUB-37` and `CMP-RF-21`. Cars covered aren't stated, so the hub says "Not specified".
- **Monthly recheck:** the three prices, the refund sections and the terms version.

## Update 2026-12-07 (night): Fighting Chance review

- **Page:** `/fighting-chance-vs-car-buying-service.html`, titled "Fighting Chance Review: $69.95 Pricing Package vs a Negotiator". Fighting Chance (fightingchance.com) sells a do-it-yourself package, $69.95 per vehicle and $20 for each extra one: invoice and MSRP pricing, incentive information, a target price, scripts and a bidding playbook, with email support. The page frames it as do-it-yourself versus hiring someone, and says plainly that it's much cheaper. In `competitorPages`; every competitor page's Related line links it, and so does a new item in the hub's "Other programs and platforms" list (which also links CarGurus vs TrueCar from its CarGurus item).
- **Terms check:** robots.txt disallows only account, cart and checkout paths (it lists AI crawlers but blocks them from the same paths only). No terms of service on the site, and the privacy-policy link returned 404, so the page says no refund policy was found.
- **Sources (`CMP-FC-01`, `02`):** the order page and the how it works page. Left out: savings averages, customer counts, the "invoice hoax" claims and the founder's name.
- **Sitemap check:** its page and product sitemaps list only the info pages and per-model buyer's guides, no paid negotiation service. The FAQ still scopes "doesn't negotiate" to the pages read.
- **Monthly recheck:** the $69.95 and $20 prices and whether terms or a refund policy appear.

## Update 2026-12-07 (night): CarEdge vs Car Pal

- **Page:** `/caredge-vs-car-pal.html`, titled "CarEdge vs Car Pal: Fees, Refunds and Who Pays Them". It is the one pairing of the three best-known paid negotiators we didn't have (CarEdge vs Delivrd and Delivrd vs Car Pal already existed). It compares fee, when you pay, refunds, cars, inspections and shipping, and money from dealers. CarEdge's paid Certified dealer program is the main contrast with Car Pal's "does not receive compensation from sellers".
- **Sources:** `CMP-EK-01` to `07` are copies of `CMP-CD-01`, `CMP-EC-02` and `CMP-DC-04` to `08`, with their original dates. No new reads.
- **On December 31, 2026:** remove the $699 sale figure (short answer is clean, but the cost section, table, FAQ and its `llms.txt` line carry it), then update the page's dates, sitemap `lastmod` and `CMP-EK-01`. Same day as the other CarEdge sale removals above.
- Wired like the others: `competitorPages`, every Related line, blog card and ItemList (164), sitemap, `llms.txt`, inventory, claims and four exploratory query rows.

## Update 2026-12-07 (night): CarGurus vs Carvana

- **Page:** `/cargurus-vs-carvana.html`, titled "CarGurus vs Carvana (2026): Who Sells the Car, Price and Fees". A listings site against an online seller: who sells the car, haggling, the out-the-door total and shipping, returns and trade-ins, and who pays each. The Steer Me Right pitch is Pro for a used car.
- **Sources:** `CMP-GV-01` to `08` are copies of `CMP-CG-01`, `CMP-CG-02` and `CMP-CV-01` to `06`, all read December 7, 2026. Recheck quarterly with the other CarGurus and Carvana pages (next review 2027-03-07).
- Return terms on CarGurus are described only as the dealer's, since CarGurus says the dealer completes the sale. No absence claim about CarGurus returns.

## Update 2026-12-07 (night): source audit of the last five pages

A second read checked every sentence on the CarBuy.ing, TrueCar, Costco vs TrueCar, CarGurus vs TrueCar and Fighting Chance pages, plus the new hub and refund-guide entries, against their `CMP-*` rows. Wording that went past a row was narrowed, not re-sourced:

- **No absence claims from filings.** No row records a search of TrueCar's 10-Q for shopper fees or negotiating, so the pages (including the older CarEdge vs TrueCar and Delivrd vs TrueCar) make no claim either way. They say what the rows hold: dealers and automakers supply its revenue, it introduces you to Certified Dealers, and Navy Federal's TrueCar-run page shows no member fee. Refund cells for TrueCar say "Dealers pay TrueCar, per its filings", and tables say "Who works the deal" instead of "Who talks to the dealer". Fighting Chance's refund lines say only that we found no terms of service, which `CMP-FC-02` records.
- **CarBuy.ing's refund line** follows its terms: no refund once active sourcing or negotiations begin, unless the law requires it. The how-it-works copy now lists only what CI-01 holds (no checklist, no "you pick the car").
- **Costco:** the privacy policy is the program's (Affinity Auto Programs), and Costco "isn't on the partner list we read" in TrueCar's report rather than "isn't a partner".
- **Hub and refund guide:** AutoPriceNow is no longer called independent and its "availability after you pay" line is gone; National Auto Deal Negotiators shows "No refund page found"; payment-timing cells say "not stated" where the row has no timing.

Before adding a claim to these pages, put it in a new dated row first (the registry is append-only).

## Update 2026-12-08: source audit of every page published December 7

Four read-only passes checked every competitor sentence on the other 38 pages first published December 7 against that page's `CMP-*` rows, then applied the fixes (no new facts, no new rows). What changed, so later edits don't bring it back:

- **Founders and staff are no longer named** (Rolo Rides, Car Pal, Authority Auto), and founders get no gendered pronouns.
- **No unrecorded absence claims.** "Its pages describe no one negotiating for you", "no shopper fee listed", "doesn't publish", "we found nothing on ... about doc fees" are gone unless a row's notes record the check. Pages say the positive fact instead (Costco "does not ... negotiate individual transactions", the TrueCar-run programs say each dealer sets its own price), or "Ask the company" in a table cell.
- **Details past the row were cut:** channels ("by message", "by phone and email"), timing ("when you sign up"), brand names ("Honda"), "footnote" placement, inferences ("won't show up", "usually means checking twice") and characterizations ("real company", "main selling point").
- **Vroom** no longer restates Carvana and CarMax facts it has no rows for. It links our Carvana and CarMax pages, and its side-by-side table is gone. `CMP-VR-03` was confirmed as a Form 8-K on EDGAR.
- Kept on purpose: general process lines ("you finish the deal with the dealer"), the Costco program being for members, and prices in the refund guide backed by another page's row.

Before writing a competitor page, write the claim into its row first. The audit brief is reusable: read the page body, check each competitor sentence against `claim_scope` and `notes`, flag anything past them.

## Update 2026-12-08: car buying service extra fees

`car-buying-service-extra-fees.html` lists what eleven services charge beyond the headline fee: change fees, trade-in add-ons, surcharges for scarce or pricey cars, inspections and shipping, and extra vehicles. Every figure comes from an existing December 7 read, copied into `CMP-XF-01` to `13` (CarEdge's pricing page was first read November 30). The page is dated December 7, the day of those reads, because the comparison test ties the page date to the "checked" date.

- It leaves out any "one price whatever the car costs" line, since Private Client priced cars of $100,000 or more differently and competitor pages never mention it. That reason ended on December 9, 2026, when Private Client dropped its MSRP floor.
- **On December 31, 2026:** remove CarEdge's $699 sale price from the CarEdge paragraph and table row, and from the page's `llms.txt` line.
- Recheck monthly with the other December 7 rows. The query-map rows target "car buying service hidden fees", "extra fees" and trade-in fee searches.

## Update 2026-12-08: Automatch Consulting review

`automatch-consulting-vs-steer-me-right.html` reviews Automatch Consulting, which had a hub row but no page of its own. The home, payments and contact pages were read in a browser on December 8 (`CMP-AM-01` to `03`), 30 seconds apart to respect its robots.txt crawl delay. None of them links a terms or refund page, so the refund cell says "Ask the company".

- The page doesn't name the founder (the home page does). It mentions the founder's Jalopnik columns because the home page states them.
- The comparison table leaves out a specialty-car row. Our Private Client plan priced cars of $100,000 or more differently until December 9, 2026, and competitor pages never mention it.
- The hub's Automatch paragraph no longer names the founder, and its who-pays cell now says "Ask the company" with a link to the review, replacing an unrecorded "no statement either way".
- Recheck monthly.

## Update 2026-12-08: who pays car buying services

`car-buying-service-who-pays.html` groups 23 companies by who pays them: dealers (Costco Auto Program, TrueCar and the programs it runs, CarGurus), buyers plus a dealer program (CarEdge), sellers (Carvana, CarMax), and services that say dealers don't pay them (14, us included; four of them say only the buyer pays). Every quote comes from an existing row, copied into `CMP-WP-01` to `28`. Most are December 7 reads. CarEdge's terms (October 18) and Experian's guide (November 15) are older, and the page says so. It's dated December 7 to match the "checked" date, like the extra-fees guide.

- It makes no claims about AAA or Sam's Club being paid. Their rows only say TrueCar manages or operates their programs.
- The questions page (section 1) and the hub's who-pays table now link it.
- Cartelligent was read again by mistake on December 8 before the earlier terms note was found. Its terms bar automated use and crawling, so nothing from that read was used.
- Recheck prices monthly and the rest quarterly, matching the copied rows' review dates.

## Update 2026-12-08: CarMax vs CarGurus

`carmax-vs-cargurus.html` compares a used-car retailer with a dealer listings site. It passed the pairing checks: both sides have December 7 rows (copied into `CMP-MG-01` to `09` from `CMP-KM-01` to `07` and `CMP-CG-01` and `02`), a search for "carmax vs cargurus" returns several pages titled with that pairing, and the page says something neither review does: CarMax's written seven-day appraisal offer as a number to take to a CarGurus dealer. Dated December 7 to match the reads. Recheck quarterly.

## Update 2026-12-08: TrueCar vs CarMax

`truecar-vs-carmax.html` compares a dealer-offer marketplace with a set-price used-car retailer. It passed the pairing checks, though only just: both sides have recent rows (copied into `CMP-TK-01` to `08` from `CMP-TC-03`, `CMP-TC-04`, `CMP-TR-03` and `CMP-KM-01`, `02`, `03`, `05`, `06`), a search for "truecar vs carmax" returns a few pages titled with that pairing, and the page says something neither review does: when a set price beats a dealer offer and when it doesn't. truecar.com blocks our reads, so every TrueCar fact comes from its SEC filings and Navy Federal's program page. TrueCar filed to end its SEC registration on February 2, 2026, so its last 10-Q is the newest filing there will be. Dated December 7 to match the reads. Recheck quarterly.

## Update 2026-12-08: Carvana alternatives

`carvana-alternatives.html` targets "carvana alternatives", "sites like carvana", "companies like carvana" and "carvana competitors". Many pages are titled with those phrases, and many still list Vroom, which stopped selling cars in January 2024. The page is organised around why people leave Carvana (no haggling on price or trade-in, a 7-day return, shipping kept on returns), and maps each reason to an option: CarMax, CarGurus, TrueCar (filings and Navy Federal only), CarSaver, the Costco Auto Program, Vroom as no longer selling, and Steer Me Right Pro. Sources `CMP-VA-01` to `21` are copies of December 7 rows (`CMP-CK`, `CMP-KM`, `CMP-CG`, `CMP-TC-03`, `CMP-TR-03`, `CMP-CS-02` and `03`, `CMP-SC-03` and `04`, `CMP-VR-01` and `02`). Nothing is ranked or called best. Carvana is a used-car search, so the page sells Pro at $695; the $395 plan appears once, as "Shopping new instead?", because the comparison test requires it.

`web-analytics.js` now counts every `-alternatives.html` page by pattern, so later alternatives pages need no hash bump. This one moved `script.js`'s hash on every page and re-pinned `austin.html`. Recheck quarterly.

## For Mason: decisions and notes from December 8, 2026

- **Read this first: three pages now make state-law statements you haven't read** (`car-buying-service-out-of-state.html`, `dealer-doc-fees.html`, `can-you-return-a-car.html`). On the doc-fee page, California's $85 and $70 caps come from a mirror of § 4456.5 last updated January 1, 2017. California's CARS Act took effect October 1, 2026, and its bill text couldn't be read, so the page says which version the caps come from (the DMV's CARS Act summary doesn't mention doc fees). Texas Finance Code § 348.006 comes from a mirror pulled May 26, 2025. If you know either changed, tell me.
- **New pages:** `truecar-vs-carmax.html`, `carvana-alternatives.html` and `car-buying-service-out-of-state.html` (that one is logged in the service-intent doc). Pull any you don't want.
- **Carvana alternatives sells Pro only for used cars.** The comparison test needs every page to name and link the $395 plan, so it appears once as "Shopping new instead?" for new cars within 200 miles.
- **Analytics:** `web-analytics.js` now counts every `-alternatives.html` page by pattern. That moved `script.js`'s hash on every page once and re-pinned `austin.html`, and later alternatives pages need no bump.
- **Out-of-state guide sources:** only TxDMV and California's CDTFA. The Texas Comptroller (robots.txt disallows nearly every path), CARB (robots.txt names AI crawlers) and the California DMV fast-facts page (redirects to a PDF) were left out, so the page makes no smog or 49-state claim and no rule for other states. It doesn't say how Texas treats tax paid to another state, because TxDMV's page doesn't say. Tell me if you know and want it added.
- **Sweep of the December 7 and 8 pages, December 8:** two fixes. `carmax-vs-cargurus.html` said CarMax's shipping fees are nonrefundable without the California exception its FAQ gives (now added). `delivrd-review.html`'s "cheaper alternative" FAQ still said used cars were included at $395, from before used and CPO moved to Pro on November 29 (now "used and CPO cars included" on Pro only). TrueCar's per-vehicle fee keeps "in some cases", CarSaver's warranty keeps "eligible", and every CarEdge $699 keeps its December 31 end date.
- **Alternatives FAQs:** the CarMax, CarGurus and Costco pages now answer "What are some alternatives to …?" with names and internal links only, since those pages carry no rows for the other companies.
- **Dealer doc fees guide (`dealer-doc-fees.html`):** a state-law page under your name. It states only the Texas rule (7 Tex. Admin. Code § 84.205, $225 presumed reasonable, notice and cost analysis above that) and California Vehicle Code § 4456.5 ($85 or $70 caps, not a government fee), each from the rule text. The Texas line isn't limited to financed sales because Finance Code § 348.006 says a dealer that finances the fee must charge it "to cash buyers and credit buyers." A pending Texas rule change and an SB 791 veto turned up only in search summaries, so the page mentions neither. Pull it or tell me to narrow it if you'd rather not run state-law statements.
- **Return guide (`can-you-return-a-car.html`):** another state-law page under your name. It covers the FTC Cooling-Off Rule's exclusions, California's CARS Act three-day right on used cars of $50,000 or less (from the DMV's summary only) and the CarMax and Carvana windows. Details in the service-intent doc. Pull it or narrow it if you'd rather not.
- **CarEdge alternatives (Search Console, December 8):** `caredge-alternatives.html` drew 1,342 impressions for "caredge alternatives" in the 28 days to December 6, at an average position of 9.9 with no clicks. It still showed only CarEdge's regular $999 and $49.99 after the December 7 recheck, while CarEdge's pricing page shows a sale ($699 and $24.99, ends December 31). The page and its description now carry the sale (`CMP-CE-15`). **On December 31, 2026, remove the sale figures** from its description (all four copies), short answer, both tables, price list, FAQs and `llms.txt` line, and redate it. A December 8 sweep found eleven more pages giving CarEdge's price without the sale; it was added to `is-caredge-concierge-worth-it.html`, `caredge-vs-authority-auto.html`, `caredge-vs-truecar.html`, `car-negotiation-service.html`, `car-buying-service-cost.html`, the hub, `delivrd-alternatives.html`, `car-buying-service-refund-policy.html`, `car-pal-vs-steer-me-right.html` and `delivrd-review.html` (the sale was already on CarEdge's page on December 7, so their dates stand). **Don't rely on hand-kept lists for the removal:** run `grep -n 'on sale through December 31\|\$699\|\$24\.99\|Year-End Sale\|year-end sale' *.html llms.txt` and remove every CarEdge hit (Real Deal Coach also charges $699; leave those).
- **Broker searches land on the broker page:** in the same pull, `car-broker-vs-car-buying-service.html` drew 407 impressions on broker queries ("auto broker fees" 170, "auto broker vs dealer" 63) at an average position of 55. It now quotes Chase's fee range (reread December 8, `CMP-CB-05`), adds a broker-vs-dealer FAQ, and now owns these queries in the query map: its title says "Auto Broker Fees", and it has its own `#broker-fees` and `#broker-vs-dealer` sections built from `CMP-CB-05`. The cost page keeps the published-fee table and links stay both ways. Compare the broker page's position on these queries in the December 27 pull (it was about 55).
- **Broker follow-up (December 8):** the broker page's first H2 is now "How car brokers work" and an FAQ asks "Are auto brokers worth it?", and the cost page links the broker page's `#broker-fees` and `#broker-vs-dealer` sections by those words. Baselines are in the query map (rows dated 2026-12-08). "How much car brokers charge" still favors the cost page (22.9 vs 34.4), so it stays the cost page's. Delivrd's founder was still named on `delivrd-review.html` and `delivrd-alternatives.html`; both now say "its founder". For Mason: the hub description still says "Checked Nov 2026" though its `dateModified` is December 7 (the CarEdge sale note). Its description also says "Compare 6" while its table lists 19 other services. The hub is on the leave-alone list, so it was not changed.
- **Style pass (December 8):** prose semicolons on the competitor and service pages became commas, conjunctions or parentheses (table cells keep theirs as separators), and about 140 paragraphs over three sentences were split at sentence boundaries with no words changed. Paragraphs inside a guide highlight box now get a 12px gap (`buying/resources.css`). Also covered: `car-finder-service`, `car-buying-concierge`, `car-buying-help`, `how-it-works`, `new-car-buying-service` and the below-MSRP guide. Not touched: the hub (leave-alone list), the homepage, policy and the older blog articles. The scripts that did it are not in the repo, so check new pages by hand: no semicolons in prose and three sentences per paragraph at most.
- **"Most services charge $999 or more" was no longer true (December 8):** the hub now lists 19 other services where a person negotiates, and only five publish $999 or more (CarEdge's list price, Delivrd, Car Pal, Rolo Rides, CarBuy.ing). The homepage fee lead, `car-negotiation-service.html`, `car-buying-concierge.html`, `new-car-buying-service.html` and the city-page FAQ (`scripts/render-market-pages.mjs`, rebuilt) now say "Several". Competitor A on the homepage fee bars is CarEdge Concierge (`HOMEPAGE-FEES-ANON-2026-10-30` in `data/claims.csv`). Its "new cars only" label was wrong, since CarEdge lists new or used, and was dropped (`HOMEPAGE-FEES-2026-12-08`). For Mason: the bars still say checked October 18 and show CarEdge at $999 while its sale price is $699 through December 31. The cost and negotiation pages no longer give $395 as the bottom of a fee range, because Car Buying Buddy lists $295.
- **Why the competitor pages show no search data yet (December 8, read only):** in the 28-day Performance report, the only `-vs-` page with impressions is the broker page. Search Console last read the sitemap on December 6 and found 125 URLs, against 180 in it now, so the 55 pages added since have not been picked up from it yet. All competitor and service pages are in the sitemap and linked from the hub and each other. Nothing to change. On December 27, check the Sitemaps report's discovered count and whether the `-vs-` pages have impressions before adding more pages.
- **Query scan for an uncovered competitor (December 8, read only):** every service name or question in the 28-day list with 3+ impressions already has a page, except "drivhermotors review" (12 at 37.3). A web search found no car buying service by that name, so no page was written. Generic service words ("car buying agent" 29 at 34.8, "car buying helper" 21 at 19.6, "hire a car negotiator" 14) land on the homepage, which is the right owner. The six biggest price queries each sit on their own price guide (baselines in the query map). No competitor article was written today.
- **Outside-link check (December 8):** 123 outside links on the competitor and service pages. Curl got 200 from most. The rest were bot blocks (403/406 from CarMax, Carvana, SEC EDGAR, PenFed, Sam's Club/TrueCar, Car Buying Buddy, CarSaver, CarGurus), a passing 520 from car-pal.com, and 404s from consumer.ftc.gov that only hit curl. All of those opened normally in a browser. Two FTC links (`/buying-used-car-dealer`, `/financing-or-leasing-car` on `car-buyers-advocate.html` and `car-buying-service-questions.html`) redirect to `/articles/...` and were left as is, since changing them means new registry rows for no reader gain.
- **Page indexing (Search Console, last update December 3, read December 8, read only):** 120 indexed, 25 not. Not indexed: 13 by noindex, 7 redirects, 2 alternate pages with a proper canonical, 2 discovered but not indexed (`car-buying-service-los-angeles.html` and `car-buying-service-seattle.html`, never crawled yet) and 1 crawled but not indexed (the old `/new-braunfels` URL, last crawled September 6). The sitemap lists 180 URLs, so most pages from the last two weeks are not counted yet. Nothing was requested or validated. On December 27, check whether the two city pages and the newest comparison pages have moved to indexed.
- **Search Console snapshot for the December 27 comparison (28 days to about December 6, read December 8 in the built-in browser, read only):** competitor and service pages by clicks / impressions / average position: the hub 14 / 1,894 / 7.1, `delivrd-review.html` 11 / 798 / 8.4, `delivrd-alternatives.html` 3 / 143 / 7.0, `car-buying-service-cost.html` 2 / 188 / 20.6, `car-negotiation-service.html` 2 / 180 / 24.8, `caredge-alternatives.html` 1 / 1,440 / 9.8, `car-broker-vs-car-buying-service.html` 1 / 513 / 46.3, `is-caredge-concierge-worth-it.html` 1 / 44 / 10.8. The hub's impressions are mostly long AI-style questions ("what auto buying services are worth using…") at positions 2 to 8; it stays on the leave-alone list.
- **CI slip, December 8:** commit `c54fa230` went to main with one failing test (two pages' "checked … December 8" lines) because the push command didn't stop on the test result. `367a2aa7` fixed it a few minutes later. Pushes now run only after `npm test` exits cleanly.
- **OCCC vote December 11, 2026 (dated duty):** the Finance Commission votes that day on a "Motor Vehicle Licensing & Recordkeeping Rules" adoption (a PDF, not read). After December 11, check whether it changed 7 Tex. Admin. Code § 84.205 and update `dealer-doc-fees.html` if so.
- **Ford offers end December 9, 2026 (dated duty):** the Ford rows on the price guides, `new-car-deals-this-month.html` and `cars-selling-below-msrp.html` go stale then. On December 10 or later, reread Ford's offers in the built-in browser and rebuild per the deal-pages doc, or take expired rows down. Expired offers must not stay up.
- **Quote check, December 8:** every quoted phrase on the competitor and service pages was matched against the source registry. Five didn't match any row word for word. Four were changed to quote only what the row holds and paraphrase the rest: TrueCar's per-vehicle fee (`caredge-vs-truecar.html`, `truecar-vs-car-buying-service.html`), CarSaver's synthetic-oil interval, Delivrd's refund line on `delivrd-alternatives.html` and CarGurus' revenue line. The fifth, CarSaver's "Lifetime Warranty standard - at no cost to you," was left as is: it matches `CMP-CS-01` apart from the asterisk the row keeps after "Warranty". No facts changed.
- **One more shipping fix:** `carvana-vs-carmax.html`'s short answer and description said both shipping fees are nonrefundable without CarMax's California exception (the table already had it). Both now carry it.
- **Held for the December 27 Search Console pull:** more retailer-versus-retailer pages, CarMax alternatives and any page without query evidence. The November 27 review's other items are done or wait on that pull.

## For Mason: decisions and notes from December 7, 2026

- **Sites whose terms bar automated reads, so no page:** CarWhere (terms forbid automated access and claim damages for competitive use) and Edmunds (visitor agreement bars "any automated use of the system" and data gathering). Cartelligent, Motrix and Car Price Negotiator were also left out after their terms checks; do not use Car Price Negotiator's fee anywhere. AARP's terms bar automated reads and AI use too, and Negotiated sits behind a bot checkpoint. If you want any of them covered, read their pages yourself and say so.
- **CarGurus (also covers `cargurus-vs-truecar.html`):** its terms bar systematic automated extraction except under the Robots Exclusion Protocol (`/about/` isn't disallowed), and say Site Content may not be reproduced or publicly displayed except as they allow. The page uses short attributed quotes like every page in this family. Pull it if you read the terms differently.
- **Rolo Rides:** a small Austin competitor whose review names its founder, Andrew Eder, from his own FAQ. Pull it if you'd rather not run it.
- **Delivrd "up front":** the hub, `caredge-vs-delivrd.html` and `delivrd-vs-car-pal.html` say Delivrd is paid up front, from `CMP-HUB-13`'s paraphrase of its service agreement. A December 7 read of that agreement found no payment-timing words (only the refund-before-work rule), and the Insta-Pay page is the checkout. Worth a look when you next read Delivrd's pages.
- **Deal Drvn:** a $600 competitor that came up in AI answers. Its review describes its new-car guarantee in its own words and doesn't name its founder.
- **Car Concierge (gocarconcierge.com):** calls itself a licensed auto broker. Its review contrasts that with Steer Me Right not being a broker, and flags the $500-versus-balance mismatch between its terms and FAQ.
- **Your Car Buying Advocate:** its review leaves out its founder's name, though the founder story page and pricing FAQ are written in his voice. The site says it's being rebuilt with AI, so its pages may change before the January 7 recheck.
- **Car Buyer's Advocate (Minnesota):** a two-person Twin Cities shop that names its owners and charges $695, the same as Pro until January 15. The review names neither owner and makes no claim about whether we come to the dealership. Pull it if you'd rather not review a small local business.
- **Car Concierge Pro:** its review says the second half of its fee generally stays due even if you don't buy, from its own refund policy, and leaves out its owner's name and its White Glove tier. Its pages say it serves Canada and the UAE too; the review only compares the U.S. service.
- **Car Haggle Helper:** a one-person, savings-only negotiator. Its review does the 30% math against our flat fees and names neither the owner nor the savings average. Pull it if you would rather not review a solo operator.
- **Car Buying Buddy:** a Bay Area service that charges $295 only if you buy, $100 under our $395 (and $200 under from January 15). Its review says plainly that it costs less, and pitches us for buyers outside Northern California and for used and CPO. Pull it if you would rather not point Bay Area buyers to a cheaper rival.
- **Chicago Auto Consulting:** its $395 is a consultation, so its review leads with "our $395 negotiates, theirs doesn't." That line changes on January 15 (see the price-rise doc). It names the business, not its founder.
- **CarBuy.ing:** its founder says on the home page that he runs his family's independent dealership. The review mentions that the founder has a dealer background, without naming him, and makes no claim about conflicts. Its refund rule is close to ours, so the review sells on price ($395 or $695 against $1,000) and on used and CPO cars. Pull the dealer line if you would rather not run it.
- **DMV Auto Concierge (dmvautoconcierge.com):** its home page reads fine, but the browser refused its pricing page for tool access, so no page was written. Its fee (a $300 consultation plus a success fee) stays off the site until its pricing page can be read.
- **CarWhere data on vehicle pages:** while checking CarWhere for a concierge review, its October 17, 2026 terms turned out to bar republishing its data or using it in a competing product. 43 vehicle-family pages cite CarWhere figures. Nothing was changed; it is item 6 under "Open items for Mason" in [the vehicle doc](2026-11-15-vehicle-price-pages.md).
- **AutoPriceNow:** a one-person consultant whose terms name its owner (not repeated on the site). Hub entry, table row, refund guide entry and a cost-page mention only, no review: its search demand is likely tiny. Find The Best Car Price is a free dealer-lead form, not a paid service, so it was skipped.
- **Not written: a "how to negotiate a car price by email" guide.** It is a real search gap, but a first-person how-I-email-dealers piece needs process details only you can supply, published templates could make our dealer emails traceable to the site, and a new `blog-*` slug means a site-wide `web-analytics.js` hash bump. Say if you want it and what the emails may show.
- **Also skipped on December 7 (night):** The Car Coach (a one-person booking page on cal.com, $499) and MHR Auto Group (no site found). Neither has a page or hub row.
- **CarEdge brand searches:** "caredge review", "caredge reviews", "is caredge legit" and "car edge review" now map to `is-caredge-concierge-worth-it.html` in the query map. No page changed.
- **Checked and skipped on December 7 (night):** Drivn (drivn.deal) is a Canadian service, outside our market; Fetch Automotive publishes no fee; CarBlip's terms bar using "any robot, spider, other automatic device or manual process" to monitor or copy its pages, so it was read no further.
- **Refund guide:** it says less of Car Pal's and Car Concierge's fee is due before you have a car, and that Delivrd's refund rule is close to ours. Say so if you'd rather not run either line.
- **December 31 list grew:** `caredge-vs-costco-auto-program.html` joins the CarEdge sale removals.
- **Compare page edits during the measurement window:** listed under "Leave alone" in [the Gemini review](2026-12-06-gemini-ai-search-review.md).
- **Still open:** whether the $395 and $695 plans negotiate leases (no lease claims until you say), and CarSaver's Walmart tie (only in 2018–2019 press, left out).

## Update 2026-12-08: small-operator reviews removed

- **Owner rule (Mason, December 8, 2026):** the only comparisons on the site are big-name, reputable companies. Small operators with little traction or doubtful reviews get no page and no mention, because a review only makes them look more credible. Don't add new ones.
- **Deleted, each 301 to `/compare-car-buying-services.html` in `vercel.json`:** Chicago Auto Consulting, Automatch Consulting, Rolo Rides, Deal Drvn, Car Concierge, Car Concierge Pro, Your Car Buying Advocate, Car Buyer's Advocate (Minnesota), Car Haggle Helper, Car Buying Buddy, Real Deal Coach, Top Car Negotiators and CarBuy.ing (`/<name>-vs-steer-me-right.html`). National Auto Deal Negotiators and AutoPriceNow had no page and are gone from every table.
- **Mentions removed everywhere:** the hub table rows and profiles, the cost, extra-fees, who-pays (now 13 companies) and refund pages (now CarEdge, Delivrd, Car Pal and Steer Me Right, retitled), the car negotiation fee table, the CarEdge and Delivrd alternatives pages (the "Smaller flat-fee services" heading is now "Pricing help if you negotiate yourself"), the blog cards and ItemList, every "More comparisons" list and trademark line, `llms.txt`, the sitemap, the content inventory, the query map, and their source-registry rows (the test fails on a registered source that no page links). Older sections of this doc still describe those pages as history.
- **What's left:** CarEdge, Delivrd, Car Pal, Authority Auto, Fighting Chance, Costco, Sam's Club, AAA, Consumer Reports, Consumers' Checkbook (CarBargains), TrueCar, CarGurus, Carvana, CarMax, Vroom, CarSaver, Capital One, Navy Federal, USAA and PenFed. Car Pal, Authority Auto and Fighting Chance are the smallest of these and are waiting on Mason's call.

## Update 2026-12-10: Delivrd alternatives redesigned as a landing page

- **Why:** Mason asked for the redesigned CarEdge alternatives page "but for Delivrd", as a Google Ads landing page, built on where Steer Me Right differs from Delivrd. `delivrd-alternatives.html` keeps its URL, sitemap entry, test coverage and outside links, and now uses the CarEdge page's layout and `buying/caredge-alternatives.css` (a client photo card was added there for the used-car section, and both pages re-pin its hash).
- **The angles:** the fee ($395 and $695 against $1,000), used and CPO cars on Pro (Delivrd: "We are only negotiating new vehicles."), Delivrd's $250 trim and $500 car change fees against "Trims, colors and packages within a model don't count extra" and Pro's three models, and one person on the deal (Delivrd's team page lists 23 people, including 13 coordinators and two deal negotiators). Left out on purpose: the CarEdge page's AI-agent copy (Delivrd is people), any "better reviews" line (no Delivrd rating on file), a "better refund" line (the rules are close), and a "no kickbacks" contrast (Delivrd's About page says it takes none either). The table shows that the $395 plan has no trade-in support and that Delivrd bundles trade-in help and a financing review, and an FAQ says when Delivrd is the better pick.
- **Rechecked 2026-12-10** (built-in fetch, no JavaScript needed): Insta-Pay page, service agreement, team page and About page, all unchanged except the team headcount now recorded in `CMP-DL-03`. The Insta-Pay page doesn't say "up front", so the page says "paid before work starts". The press page and the CarEdge, Car Pal, Authority Auto and Costco rows keep their earlier dates.
- **Ads:** the Delivrd ads use `delivrd-alternatives.html`. The generated copy `instead-of-delivrd.html` was retired the same day (no redirect: it was new, noindex and never in an ad); see `2026-12-10-ad-landing-pages.md`.
