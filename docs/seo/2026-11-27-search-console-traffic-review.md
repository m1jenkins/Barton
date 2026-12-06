# Search Console traffic review (2026-11-27)

Read this before reading Search Console data for steermeright.com, or before choosing which pages to improve or build next. It records the first full pull from the new domain's property, what is real traffic and what is automated noise, which pages earn clicks, and where the work should go.

It supersedes the query tables in [2026-10-23-search-console-queries-and-ad-themes.md](2026-10-23-search-console-queries-and-ad-themes.md) (old domain, July–October). That file is still the record for Google Ads themes.

Evidence tags follow the [growth plan](2026-09-25-seo-growth-plan.md): **OBSERVED** = measured here, **HYPOTHESIS** = plausible and untested.

## Sources

| Source | What was read | Window |
|---|---|---|
| Search Console, `sc-domain:steermeright.com` | Performance (Web): queries (all 969 rows, and the 930 US rows), pages (all and US), countries, devices, days; Generative AI features (beta); Page indexing (last update Nov 22); Sitemaps; Links | Nov 5–25, 2026. The "3 months" view has no data before Nov 5 |
| Search Console, `https://www.driverightcarbuying.com/` (old domain, moving since Nov 7) | Performance: queries, pages, countries, days | Aug 26–Nov 25, 2026 |
| Vercel Web Analytics, project `barton` | Visitors by referrer and path; `cta_click`, `begin_checkout`, `generate_lead` events | Oct 28–Nov 27, 2026 |

Read in the built-in browser, signed in as the property owner, on November 27, 2026. Read only: nothing was saved, submitted, exported or changed. Vercel's UTM breakdown needs the Web Analytics Plus add-on, so paid and Business Profile visits can't be split out there.

Two limits apply to every number below:

- **Clicks by query are mostly hidden.** The visible query rows add up to 4 of the 66 clicks. Search Console hides rare queries, so read clicks from the unfiltered Pages table. With any filter applied (country, query), the Pages table drops those hidden clicks too: the US page rows add up to 4 of 65.
- **The new domain has three weeks of data, and most price, vs and deal pages are 6–12 days old.** The docs' own gates are 4–6 weeks. Treat what follows as an early read, not a verdict.

## Headline

| | Clicks | Impressions | CTR | Avg position |
|---|---|---|---|---|
| New domain, all countries (Nov 5–25) | 66 | 8,740 | 0.8% | 26.3 |
| New domain, **United States** | 65 | 6,988 | 0.9% | 29.7 |
| Old domain, all countries (Aug 26–Nov 25) | 86 | 17,200 | 0.5% | 8.6 |
| Old domain, **United States** | 86 | 5,163 | 1.7% | 18.3 |

**Trend.** On the old domain from September 1 to October 27, Google sent about 0.9 clicks and 30–80 impressions a day. On the new domain from November 14 to 25 it sent 51 clicks in 12 days (4.3 a day) and 360–1,215 impressions a day. Organic clicks are up roughly four- to five-fold since the rename and the November page launches. The old property fell to almost nothing by November 17, so the Change of Address is working. [OBSERVED]

**The falling daily position is probably not lost rankings.** The daily average slid from about 12 (Nov 14–15) to about 40 (Nov 23–25) while the new price and vs pages added many impressions at positions 30–90. [HYPOTHESIS: a change in mix]

### Noise to discount

- **"caredge alternatives."** On the old domain it had 12,200 impressions at position 4.3 and 1 click. Only 381 came from the US; the rest are spread evenly over about 40 countries (Italy 818, Germany 752, Poland 751, Spain 688, Hungary 666 …) between Oct 28 and Nov 13 [OBSERVED]. On the new domain the query shows 1,352 impressions at position 10, but only 24 are from the US [OBSERVED]. The likely source is a rank tracker or scraper, not demand [HYPOTHESIS]. It also deflates the desktop CTR: desktop is 0.5% against 1.6% on mobile.
- **Scripted AI prompts.** There are 52 US queries such as "my main motivations: keep everyday driving dependable … who offers car buying assistance with pricing and dealership comparisons?", with 624 impressions at position ~5 and 0 clicks [OBSERVED]. The [competitor pages doc](2026-10-18-competitor-comparison-pages.md) (Nov 25 update) already calls them automated AI-Mode persona prompts. They aren't buyers. They do show the site comes up for AI-style car buying questions.

## Where traffic comes from

**Search Console:** 65 of 66 clicks are from the US. Mobile: 39 clicks, 2,371 impressions, 1.6% CTR. Desktop: 27 clicks, 5,997 impressions, 0.5%. Tablet: 0 clicks.

**All sources (Vercel, Oct 28–Nov 27, ~626 visitors):**

| Referrer | Visitors | Note |
|---|---|---|
| none ("direct") | 523 | Unattributed, not brand strength. Includes Mason's own visits, agent and browser sessions, bots, and apps that strip the referrer. Some AI-assistant visits may be in here too |
| google.com | 93 | Most likely organic: the Google Ads campaign files were removed on October 30. It is more than Search Console's 66 because old-domain clicks redirect here |
| bing.com | 4 | Bing Webmaster Tools was skipped on Nov 7 |
| gemini, reddit, youtube, facebook, duckduckgo, a SharePoint link | 1 each | |

ChatGPT, Perplexity and Copilot sent no referred visits.

**Conversions (same window, tiny counts):** 5 `begin_checkout` (3 from the homepage, 1 from `delivrd-review.html`, 1 from `schedule.html`), 2 `generate_lead` (home, schedule) and ~18 `cta_click` (15 on the homepage). Of these, one checkout and four CTA clicks came with a google.com referrer.

## Pages that drive traffic

Clicks are from the unfiltered Pages table (Nov 5–25).

| Group | Clicks | Impressions | Notes |
|---|---|---|---|
| Homepage (`/`, plus the `http://` variant) | 33 | 1,030 | Half of all clicks. Ranks 21–29 for "car buying service". Most clicks are probably brand and navigational searches hidden among anonymized queries [HYPOTHESIS] |
| Competitor and service pages | 14 | ~1,500 real | `compare-car-buying-services.html` 5 clicks (11 on the old domain; 9 Google visitors in Vercel). `delivrd-review.html` 5 clicks, 253 impressions, 2% CTR, and one checkout. `delivrd-alternatives`, `is-caredge-concierge-worth-it`, `car-buying-service-cost`, `car-broker-vs-car-buying-service` 1 each |
| Vehicle price guides | 11 | ~4,000 | Civic 3, RAV4 2, Ranger 2, F-150, CX-5, Accord and Model Y 1 each. Corolla (627), RAV4 (497), F-150 (326), CR-V (316), Sportage (291) and Tacoma (279) lead on impressions |
| Car-vs-car, deal and roundup pages | 4 | ~580 | RAV4 vs CR-V, Civic vs Corolla, Forester vs RAV4, cars below MSRP 1 each. Vs queries average position ~75 |
| Austin, How it works, schedule | 5 | ~340 | `austin.html` 3 |
| City pages | 0 | ~130 | Denver is the best, with 58 impressions at position 23. LA and Seattle aren't indexed yet |

**The comparison page's position comes from the prompts.** Of its 481 US impressions, 380 are scripted prompts at position 5.1. The 101 from real searches average position 12.8, almost all brand comparisons: "caredge vs delivrd", "car edge vs delivrd", "caredge vs truecar", "delivrd reviews", "caredge pricing and plans". Judge the page on its clicks, not its position. [OBSERVED]

**AI Overviews and AI Mode** (Generative AI report, beta): 1,610 impressions. Top pages: `compare-car-buying-services.html` 362, `/` 286, Tacoma price 101, F-150 price 96, RAV4 price 88, CR-V price 86, Sierra price 72, Sportage price 66, Civic price 41, `delivrd-review.html` 38 [OBSERVED]. The report has no query breakdown, so it can't separate the persona prompts. Their large share of the comparison page and homepage suggests many of these impressions are scripted too [HYPOTHESIS].

## What people search (US queries)

The table covers the 930 US query rows from the US-filtered pull (65 clicks, 6,988 impressions), with the persona prompts set aside.

| Cluster | Queries | Impressions | Avg position | Closest to page 1 |
|---|---|---|---|---|
| Vehicle price, MSRP, cost | 466 | 2,550 | 45 | "prices for toyota corolla" 45 @ 6.0; "car toyota corolla price" 28 @ 7.1; "mazda cx-5 price" 107 @ 9.9; "toyota corolla prices" 228 @ 11.5; "gmc sierra price" 23 @ 22.1 |
| Service intent (buying or negotiation service, agent, advocate, negotiator) | 68 | 641 | 30 | "best new car buying service" 10 @ 10.7; "best car buying service" 20 @ 17.4; "car negotiation service" 61 @ 23.5; "car buying service" 210 @ 28.6 |
| Car broker fees and broker vs dealer | 28 | 380 | 55 | "auto broker fees" 116 @ 64; "auto broker vs dealer" 34 @ 66; "auto broker commission" 23; "car broker fees" 22; "how much do car brokers charge" 15 |
| Car vs car | 71 | 238 | 75 | No query with 4+ impressions in the top 20 |
| Delivrd | 25 | 75 | 14 | "does delivrd do used cars" 7 @ 7.3; "is delivrd legit" 7 @ 8.3; "how much does delivrd charge" 5 @ 10.6; "delivrd reviews" 15 @ 18.9 |
| CarEdge | 15 | 72 | 13 | "caredge vs delivrd" 4 @ 6.2; "car edge vs delivrd" 6 @ 7.7; "caredge vs truecar" 8 + "…for buying used cars" 8 @ 10; "caredge pricing and plans" 4 @ 11 |
| Brand | 5 | 21 | 8 | "steer me right" 14 @ 9.4, 1 click |
| Local | 8 | 35 | 29 | "car trade in value austin" 17 @ 21.6 |

Three things stand out:

1. **The price guides bring the most impressions**, but only Corolla and CX-5 are close to page 1 in the US. "toyota corolla prices" (228 at 11.5) and "mazda cx-5 price" (107 at 9.9) earned no clicks, while the other models sit at 28–80 [OBSERVED]. The all-country data showed "ford f-150 price" at 3.8, but in the US it is 3 impressions at 35, so it is not on page 1.
2. **The head terms haven't moved:** "car buying service" at 28.6 (29.0 on October 23), "car negotiation service" at 23.5 (13.6 on the old domain) [OBSERVED]. Of the new property's 187 external links, 176 come from `driverightcarbuying.com`. The other top linking sites are boosty.to, glbrain.com and theomnibuzz.com (2 each) and reddit.com (1). As the November 15 audit found, mentions and links are missing, not pages.
3. **Broker-fee searches have no good landing page:** 380 US impressions at position 55. 120 of them still land on `/blog-flat-fees-vs-commissions` ("Car Broker Costs: Flat Fees vs. Commissions"), which 308s to `how-it-works.html`, a page that doesn't answer the question. The rest go to `car-broker-vs-car-buying-service.html` (205 US at 52) and `car-buying-service-cost.html` (36 at 50). [OBSERVED]

## Indexing

- **83 indexed, 27 not** (report as of Nov 22). The sitemap lists 121 URLs (read Nov 25), so the report predates most of the November 21–25 pages.
- **Not indexed, intentional:** 13 noindex (legacy blog and Texas pages), 6 redirects, 2 alternates with a proper canonical.
- **Discovered, not indexed (5):** `car-buying-service-los-angeles.html`, `car-buying-service-seattle.html`, `blog-dealership-addons-complete-guide.html`, `blog-used-car-inspection-checklist.html`, `policy.html`.
- **Crawled, not indexed (1):** `/new-braunfels`, a legacy extensionless URL that now 404s. `new-braunfels.html` is a noindex legacy page, so no action is needed.
- **Core Web Vitals:** no data yet (too little Chrome traffic). HTTPS: 46 good. Breadcrumbs: 44 valid.
- **Overview notice:** "1 unused verification token" on the property. Check which one before removing anything; the Vercel DNS TXT record from the [brand search doc](2026-11-07-brand-search-visibility.md) must stay.

## Where to target work

In order of expected return. Each fits the current rules: never call Steer Me Right a broker, link plans as `/#plans`, competitor facts on their recheck schedule.

### 1. Broker-fee searches: the one real content gap (small change, Mason's call)

- Point the `/blog-flat-fees-vs-commissions(.html)` 308s at `car-buying-service-cost.html` instead of `how-it-works.html`. The old title was about broker fees, and the cost page answers that question. This changes a September 21 redirect decision, so it needs Mason's OK, and `scripts/check-redirects.mjs` must pass.
- Add a short "What car brokers charge" section to `car-buying-service-cost.html` or `car-broker-vs-car-buying-service.html`: flat fees against commissions, who pays, and the dealer-side fees behind "auto broker commission" and "auto broker vs dealer". It describes brokers and must not call Steer Me Right one. Build a separate page only if neither moves after six weeks.

### 2. Lift what is already close (check first, then act)

- **Corolla and CX-5 price guides** sit at 6–12 on their main US queries with no clicks. Before changing anything, look at the live results for "toyota corolla prices" and "mazda cx-5 price". If an AI Overview, maker sites or Edmunds and KBB take the top of the page, a title change won't help. If plain results show, test the title and description.
- **Competitor pages:** leave them alone. On November 25 the hub and the Delivrd review were retitled from their own queries and CarEdge alternatives got new internal links. The competitor doc measures them from November 26. They already earn clicks and a checkout.

### 3. New pages: the data doesn't support any yet

- **No new competitor page yet.** The only recurring competitor query without its own page is "CarEdge vs TrueCar": 16 US impressions now and 6 in the November 25 pull, with the hub already at ~10. That is below the competitor doc's "consistent demand" bar. TrueCar's own site also returned 403 in October, so its facts can't be sourced from its pages yet. Revisit it at the December 27 pull.
- **More city pages:** hold. They earn about 130 impressions and no clicks in total, LA and Seattle aren't indexed, and the [market pages doc](2026-11-15-market-and-service-pages.md) gates new cities on Mason's linking decision.
- **More price, vs, hybrid or problems pages:** hold. The current ones are 6–12 days old, and vs queries average position 75. Re-read them on December 13–27 against the four-week gate in the [vehicle price doc](2026-11-15-vehicle-price-pages.md).
- **Re-indexing the best-dealerships blog posts:** hold. They earned 5 clicks on the old domain (Dallas–Fort Worth), but they're intentionally noindex and the October 23 record judged their searchers non-buyers. It is a per-page decision for Mason.

### 4. Authority, the only lever for the head terms

New pages won't move "car buying service" off position ~29. What moves it is other sites naming the business:

- Google Business Profile reviews, and the Maps duplicate left open on November 7.
- Mentions in "best car buying service" roundups, Reddit and forum answers, and podcast or local press appearances.
- The YouTube channel link, which is already in place.
- **Bing Webmaster Tools**, deferred on November 7 and set up on December 4 (see step 8 in the [brand search doc](2026-11-07-brand-search-visibility.md)). Bing sent 4 visitors in a month, and Bing feeds Copilot and part of ChatGPT search, which sent none.

### 5. Hygiene

- **Request indexing** for the LA and Seattle city pages; the hub already links both.
- **Resubmit `sitemap.xml`** now that `schedule.html` is gone. This is already listed in the after-deploy steps of the [plans-on-homepage doc](2026-11-27-plans-on-homepage.md).
- **Ignore the `http://` URLs** Search Console still lists (`/` 70 impressions, `/schedule.html` 49). They 308 to https and will consolidate.

## Follow-up, November 28, 2026

What was done or checked the day after the pull:

- **Broker-fee redirect.** `/blog-flat-fees-vs-commissions` and `.html` now 308 to `car-buying-service-cost.html` instead of `how-it-works.html` (owner's go-ahead, November 28; `vercel.json`, `scripts/check-redirects.mjs`, `data/content-inventory.csv` and the [content pages doc](2026-09-21-content-pages.md)).
- **Live results for the two price queries.** These were read in the owner's signed-in browser in Austin, so the results are personalized. Search Console's own card in the results gave the property's last-7-day numbers.

  | Query | Above the organic results | Organic page 1 | Site, last 7 days |
  |---|---|---|---|
  | toyota corolla prices | AI Overview (Toyota, BuyAToyota, US News, KBB, CarGurus), 6 ads, People also ask | Toyota.com ×2, Car and Driver, CarGurus, BuyAToyota, KBB, a dealer, Carfax | 220 impressions, position 9.3, 0 clicks; not on page 1 or 2 in this view |
  | mazda cx-5 price | AI Overview (Mazda USA, KBB, a dealer, CarGurus), no ads | Mazda USA ×2, Reddit ×2, CarGurus, Car and Driver, a dealer | 169 impressions, position 10.1, 0 clicks |

  **Decision: no title change for now.** An AI Overview plus the carmaker's own pages take the top of both results [OBSERVED]. Reddit holds two CX-5 spots, so owner-experience answers may earn more there than a new title [HYPOTHESIS]. Both AI Overviews lead with 2027 prices, while both guides' titles still say "2026 … Price" (their descriptions cover 2026 and 2027). That is a finding for the next price-guide refresh in [the vehicle price doc](2026-11-15-vehicle-price-pages.md), not a change made here.
- **Indexing requested** in URL Inspection for `car-buying-service-los-angeles.html` ("Discovered – currently not indexed"; the sitemap and the hub are its referrers) and `car-buying-service-seattle.html` ("URL is unknown to Google", with no referring sitemap detected even though `sitemap.xml` lists it). Both were added to the crawl queue.
- **Sitemap resubmitted.** Google had already read it on November 27 (Success, 120 URLs), after `schedule.html` left it.
- **Unused verification token.** It is a DNS TXT token held by the Google Workspace account, and the record is still in DNS. It is probably the Workspace domain verification. Leave it: removing it gains nothing. The property itself stays verified by the record named in the [brand search doc](2026-11-07-brand-search-visibility.md).
- **Roundup outreach.** Dropped on December 4, 2026: the "best car buying service" lists found were mostly competitors' own pages. Nothing was sent.

## Check, November 30, 2026

Read in the same browser on November 30 (data through Nov 29). Read only: nothing was requested, validated or changed.

**Clicks keep rising.** Nov 23–29: 36 clicks, 5,150 impressions. Nov 29 had 9 clicks, the best day so far. The service and competitor pages carry it: homepage 11 clicks (position 20.9), `compare-car-buying-services.html` 7 (7.0), `delivrd-review.html` 3 (8.1), `caredge-alternatives.html` 1 (6.4). [OBSERVED]

**The price guides lost their positions on November 23.** US only, price-guide pages:

| Query | Nov 16–22 | Nov 23–29 |
|---|---|---|
| All price-guide queries | 2,120 impressions @ 33.3 | 1,620 @ 78.2 |
| toyota corolla prices | 227 @ 11.2 | 4 @ 76.8 |
| mazda cx-5 price | 106 @ 9.3 | 6 @ 81.2 |
| toyota rav4 price | 184 @ 21.0 | 55 @ 90.7 |
| kia sportage price | 158 @ 22.1 | 39 @ 87.1 |
| toyota camry price | 69 @ 19.1 | 44 @ 94.9 |

[OBSERVED] Daily, all countries, the guides went from position 19–33 (Nov 17–20) to a spike of 815–920 impressions at about 24 (Nov 21–22), then 260–415 at 55–65 from Nov 23. The car-vs-car pages fell the same day (171 @ 48 → 65 @ 74) and were back at 48–53 by Nov 27–29. The Overview's "517% more impressions" notice for the Corolla guide is the Nov 21–22 spike (187 and 274 impressions at 12–15), not a recovery: it has run 20–40 a day at about 80 since.

**The November 22–23 redesign did not cause it.** URL Inspection gives the last crawl of the Corolla, CX-5 and RAV4 guides as November 20, before `351e63b` (text cut, Nov 22) and `6da9b19` (dashboard, Nov 23) deployed. Google is still ranking the earlier pages. The vs pages also dropped without a content change. [OBSERVED] The likely causes overlap and can't be separated yet [HYPOTHESIS]: the [November 2026 core update](https://searchengineland.com/google-november-2026-core-update-rollout-is-now-complete-502268) (Nov 10–24) finishing, and the trial rankings new pages get in their first week ending. The guides launched on Nov 15–16, inside the rollout, so there is no clean baseline. Google's advice is to wait a full week after an update completes, so compare from December 1 on.

The redesign hasn't been judged yet; Google sees it at its next crawl. At the re-measure, re-inspect those three guides and note the new crawl date, so changes after it can be told apart from the update.

The November 28 card figure for "toyota corolla prices" (220 impressions at 9.3) came from an earlier window. The decision not to change titles still stands, for a different reason now: the guide isn't ranking high enough for its title to matter.

**Other changes:**

- `honda-civic-price.html` earned 3 clicks from Nov 16–21, then dropped to 1 impression after Nov 22. It is still indexed.
- **Page indexing** (report updated Nov 26): 102 indexed, 43 not. "Crawled – currently not indexed" is 11: ten problems pages crawled Nov 28, plus `/new-braunfels`. "Discovered – currently not indexed" is 11: LA, Seattle, `cheapest-new-pickup-trucks.html`, five problems pages (Model Y, Camry, Corolla, Tacoma, Tundra), the two blog posts and `policy.html`. URL Inspection shows two of the ten crawled problems pages (Civic, Ram 1500) already indexed, so the report lags; the other eight weren't checked. Internal links to the indexed and unindexed problems pages are the same (their price guide and `blog.html`).
- **LA and Seattle** are still uncrawled after the Nov 28 requests. Today LA reads "URL is unknown to Google" and Seattle "Discovered – currently not indexed" with the sitemap as referrer, the reverse of the Nov 28 reading. Don't request again.
- **"caredge alternatives"** impressions fell 100% (Overview notice). The automated source has stopped, which fits the noise reading above.

## Re-measure

On or after **December 27, 2026**, pull the same views: Pages (unfiltered, for clicks), US queries, the comparison page's US queries, and the Generative AI report. Set aside the automated CarEdge query and the persona prompts before comparing.

To filter, add `&country=usa`, `&query=*<text>` or `&page=*<text>` to the Performance URL. An exact-match `&query=` doesn't apply. Check that the totals change, which proves the filter applied.
