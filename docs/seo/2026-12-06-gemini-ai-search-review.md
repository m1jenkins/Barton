# Gemini and AI search review (2026-12-06)

Read this before working on visibility in Gemini, AI Mode or AI Overviews, or before choosing the next SEO task. It records what Search Console, AI Mode and the Gemini app showed on December 6, 2026, checked against Google's AI optimization guide (updated December 2, 2026), and the tasks that follow from it. Bing Webmaster Tools was running a site scan the same day; its results go in the "Bing" section once they arrive.

Evidence tags follow the [growth plan](2026-09-25-seo-growth-plan.md): **REQUIRED** = platform rule, **RECOMMENDED** = platform guidance, **OBSERVED** = measured here, **HYPOTHESIS** = plausible and untested.

## Sources

| Source | What was read |
|---|---|
| Search Console, `sc-domain:steermeright.com` | Performance (Web, 7 and 28 days to Dec 4), Generative AI report (7 and 28 days), Insights, Page indexing, Crawl stats |
| Google AI Mode (`udm=50`) | Two prompts, one run each: "best car buying service to negotiate a new car price" and "is steer me right car buying service legit" |
| Gemini app | One prompt, one run: "What's the best car buying service to negotiate a new car price for me?" |
| Google Search | "steer me right car buying", to read the site name shown in results |
| [Google's AI optimization guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) | Last updated 2026-12-02 |
| `curl` | Live responses to search crawler user agents |

All of it was read in the owner's signed-in browser, located in Austin, so the AI answers are personalized and each is a single observation. Nothing was changed in any account. The two AI Mode threads and one Gemini chat this left in the owner's history came from this review.

## Headline

**Google's AI features already use the site, but they don't recommend it.** [OBSERVED]

- The Generative AI report shows 51 clicks and 3.1K impressions in the 28 days to Dec 4, against 124 clicks and 17.9K impressions for all web search. In the last 7 days it was 22 of 51 clicks. Google doesn't say whether the AI report's clicks sit inside the web total, and the counts are small, but AI Overviews and AI Mode are now a main source of clicks, not a side one.
- Top AI-report pages (28 days): homepage 14 clicks / 442 impressions, `compare-car-buying-services.html` 5 / 842, F-150 price 4 / 183, `delivrd-review.html` 4 / 128, Tacoma price 3 / 171, Ranger price 3 / 72.
- In **both** AI Mode and the Gemini app, `compare-car-buying-services.html` was the source for the competitors' prices and terms (CarEdge $999, Delivrd $1,000 and its $250 / $500 change fees, Automatch $499 / $599, Car Pal $1,195 / $1,695, CarEdge AI $49.99). Neither answer named Steer Me Right. AI Mode listed Automatch as the budget pick at $499, below our $395 plan. Gemini wrote of "leaner regional/nationwide independent concierges charging $400–$700" and told the reader to "vet their reviews" — our plans, unnamed.
- Asked directly whether Steer Me Right is legit, AI Mode got the plans, prices, refund terms and no-kickback policy right, citing only our own pages, then said: "very little independent discussion or feedback on third-party platforms like Reddit, Trustpilot, or the Better Business Bureau."

So the AI systems trust the site for facts about other companies but won't vouch for ours without someone else confirming them. That matches the [November 15 audit](2026-11-15-seo-overhaul.md) (mentions are missing, not pages), now in Google's own words. [OBSERVED, one run each] Why the self-listing is dropped is a [HYPOTHESIS]: the compare page says "We run Steer Me Right … not a neutral reviewer", and the model may discount a publisher's own row in its own comparison.

**What the AI answers cited** for "best car buying service" (AI Mode): caredge.com (pricing, home), delivrdto.me (two pages), our compare page, an r/carbuying thread, Edmunds' "which car buying service is best for you", and **four YouTube videos**. Gemini's labels were CarEdge, Rolo Rides, Rankite and our site.

## Eligibility: nothing blocking

| Check | Result | Tag |
|---|---|---|
| Crawler access | `robots.txt` allows Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot and the user-triggered agents. It also allows `Google-Extended`, which governs Gemini app grounding | REQUIRED, passed |
| Real Googlebot speed | Crawl stats: 1.67K requests, 117 ms average, `www` "No problems" | OBSERVED |
| Spoofed Googlebot | `curl` with a Googlebot user agent from a non-Google IP waits about 10 s (cached `HIT`), while `Google-InspectionTool`, Bingbot, OAI-SearchBot and browsers get 0.15–0.2 s. The crawl stats rule out a real crawl problem; most likely Vercel's edge slowing an impostor. The firewall config could not be read (MCP access denied, CLI not installed). Not a task | OBSERVED |
| 404s in crawl stats (6%) | `ads.txt` and `apple-app-site-association` probes, plus two junk URLs built from JSON fragments. Noise | OBSERVED |
| Indexing | 113 indexed, 32 not: 13 noindex, 6 redirects, 2 alternates (all intended), 10 discovered and 1 crawled not indexed. LA and Seattle were requested on Nov 28; don't request again | OBSERVED |
| Raw HTML | Content, links and JSON-LD in the first response (rechecked on `toyota-rav4-price.html`) | OBSERVED |
| Search Console generative AI setting | Pages appear in the AI report, so the site is included | REQUIRED, passed |

## Brand name: Google doesn't use "Steer Me Right" yet

- Google results show the site name as **steermeright.com**, not "Steer Me Right", on every result for "steer me right car buying". [OBSERVED]
- The Gemini app labels the site **"Car Buying Service"** in its source chips. [OBSERVED]
- The markup is already right: homepage `WebSite.name` "Steer Me Right" with `alternateName`, and `og:site_name` "Steer Me Right" on 123 pages.
- What may confuse it [HYPOTHESIS]: the homepage title leads with "Nationwide Car Buying Service"; the homepage H1 ("Let us deal with the dealer.") has no name in it; and the header and footer wordmark reads **"steer me righ"** in the HTML on every page, because the final "t" is an SVG. The link's `aria-label` says "Steer Me Right home", but text extractors see "steer me righ". The song competition from the [November 7 record](2026-11-07-brand-search-visibility.md) also counts against it.

Google's site-name system reads the `WebSite` markup, the home page title and headings, and `og:site_name`, and wants them to agree [RECOMMENDED].

## What Google's guide added since September

From the [December 2 version](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide):

- **Non-commodity content is the main long-term lever:** first-hand experience and unique data, not summaries. [RECOMMENDED]
- **Business Profile and Merchant Center** feed local and product details into AI answers. [RECOMMENDED]
- **Inauthentic mentions don't help;** the AI features use the same spam systems. [REQUIRED]
- **Search Console:** the Insights report gains query groups and "impression share" for AI answers (not yet shown for this property, probably too little data), and **social and video channels (YouTube) can be added as properties** and grouped with the site. [RECOMMENDED]
- **No llms.txt, chunking, special markup or AI rewriting needed.** [REQUIRED] Our `llms.txt` is harmless; leave it.

## Tasks, by expected effect

### Mason only (accounts, outreach)

1. **Third-party reviews and profiles.** AI Mode named Reddit, Trustpilot and the BBB as missing. Ask every finished buyer for a Google review; switch on the automatic review ask (`CUSTOMER_EMAIL_ENABLED`) if it isn't on. Claim a BBB listing (category: car buying service, never "broker") and a Trustpilot profile under the same name, email and hours. Never buy or gate reviews. [OBSERVED / REQUIRED]
2. **One Google Business Profile.** Remove the duplicate "AM LLC" listing and fix the hours (open since the [November 7 record](2026-11-07-brand-search-visibility.md)). Then add the profile URL to `data/entities.json` `sameAs`. [REQUIRED / RECOMMENDED]
3. **Roundup pitches.** The general roundup outreach was dropped on December 4, 2026 (the lists were mostly competitors' own pages; nothing was sent). One page is still worth a pitch: Edmunds' "which car buying service is best for you", which AI Mode cited. [OBSERVED]
4. **YouTube.** Four of the eleven links in the AI Mode answer were YouTube videos. Make videos on the questions buyers ask ("is a car buying service worth it", "how a car negotiation service works", a real deal walked through) that say "Steer Me Right" out loud and link the site. Add the channel as a Search Console property and group it with the site. [OBSERVED / RECOMMENDED]
5. **Reddit.** Disclosed, genuinely helpful answers in r/carbuying (cited by AI Mode). No sock puppets. [OBSERVED / REQUIRED]

### Repo work

6. **Real deal results (needs Mason's decision first).** A page of anonymized results from finished deals: car, MSRP, out-the-door price, discount, fees removed, days to close. It's the kind of first-hand data Google's guide asks for, and it gives AI answers a number about Steer Me Right that no one else has. Mason decides what can be published and whether buyers must consent; dealer names stay out. Then show the proof (Google rating, results) beside our rows on the compare page. [RECOMMENDED]
   - **Drafted December 6, 2026** after Mason said "Yes, anonymized": `car-buying-service-results.html` lists all nine November purchases (no names, dealers, VINs, colors or exact dates). The Mercedes EQE, bought at another store after our dealer pulled its offer, shows the buyer's estimate; Mason said to include it. The page is linked from `car-buying-service.html`, `car-buying-service-cost.html` and `about.html`, and added to `sitemap.xml`, `llms.txt`, the `vercel.json` short-URL list, `data/content-inventory.csv` and `data/claims.csv` (`RESULTS-2026-12-06`). Its name matches the `car-buying-service-*` analytics pattern, so `web-analytics.js` didn't change. Mason confirmed on December 6 that the Camry buyer signed and the Kona was picked up. He found the Kona's discount weak; it stays in because the page claims every purchase, and the table now splits new cars from used and CPO, where no sticker discount applies. Mason approved the copy on December 6, 2026, and it was deployed that day. The compare-page link waits for the compare doc's measurement window.
7. **Brand name consistency.** Lead the homepage title with "Steer Me Right"; put the name in the homepage's visible hero; make the wordmark's text read "steer me right" in the HTML on every page (the generated families copy their header from `car-negotiation-service.html`, so rebuild them). Measure: the site name in Google results and Gemini's source label. [RECOMMENDED / HYPOTHESIS for effect]
   - **Done December 6, 2026; Mason approved the title and hero line, deployed the same day.** Homepage `<title>` is now "Steer Me Right: Nationwide Car Buying Service, $395 & $695", and `og:title`/`twitter:title` "Steer Me Right: Nationwide Car Buying Service" (still no prices in the link preview). The hero line under the unchanged H1 starts "At Steer Me Right, we find the car…". Every page's header and footer wordmark now has a zero-size `<span class="wordmark-letter">t</span>` after "righ", so it reads "steer me right" both in the raw HTML and in the rendered text (`innerText`). The rule lives in `logo-motion.css`, the one stylesheet every page loads, so that file's `?v=` hash changed on every page and the nine pinned Texas hashes in `data/metro-release.json` were updated. It isn't `sr-only`: legacy pages don't load that rule, and its `position:absolute` splits the rendered text into "steer me righ" and "t". Against the committed pages, the wordmark renders pixel-identically in the header and footer at 1440 and 390 px. Left out: the Deal Tracker wordmark (`api/_lib/deal-tracker.js` loads `/logo-motion.css` without a version, so a cached copy would show a second "t") and the local metro drafts. After deploy: `npm run indexnow`, then request indexing for `/` in Search Console.
8. **Model-year freshness.** The price-guide titles all say "2026 … Price" while the AI Overviews read on Nov 28 led with 2027 prices. Where the 2027 is on sale, update the guide and note the change in the [vehicle price doc](2026-11-15-vehicle-price-pages.md) so the Dec 13–27 re-measure accounts for it. [RECOMMENDED: keep facts current]
   - **Done December 6, 2026, deployed the same day:** 13 guides moved to 2027. Which ones, what changed and Mason's open items (Sierra and Silverado, when the picks move to a 2027) are under "2027 model-year switch" in the vehicle price doc.
9. **AI answer baseline.** Freeze 15–20 real buyer questions (service, competitor, price and brand), run them monthly in AI Mode, the Gemini app, ChatGPT, Copilot and Perplexity (signed out where the engine allows), and record cited URLs and brands named. One run means little: citations churn 40–75% a month. [RECOMMENDED]
   - **First run December 6, 2026:** the questions are in [the prompt suite](2026-12-06-ai-answer-prompt-suite.md), the answers in [the baseline CSV](2026-12-06-ai-answer-baseline.csv) and [its summary](2026-12-06-ai-answer-baseline.md). Steer Me Right came up in 13 of 64 non-brand answers and was recommended in 7. Copilot and Perplexity needed a sign-in and were skipped.

### Leave alone

- New price, vs, city or competitor pages: still gated on the Dec 13–27 re-measure, except trucks. Mason lifted the hold for truck pages on December 6, with the guides Google isn't showing (below) to be worked out first. The Ford Maverick price guide was built the same evening; its problems and hybrid pages wait on open items in the vehicle price pages doc.
- The compare page's title and copy: retitled Nov 25 and measured from Nov 26. It already lists Steer Me Right first; the omission comes from missing outside evidence, not the page.
  - **Changed December 7, 2026 at the owner's request (more competitor pages):** the title is unchanged, but the body gained an "Other programs and platforms" list (Sam's Club, CarSaver, Capital One, Carvana and CarMax, CarBargains, Vroom), a link to the questions guide, a Rolo Rides entry and table row, a CarGurus item in the platforms list, a CarEdge vs Costco link in the Costco entry, a Delivrd vs Car Pal link in the Car Pal entry, Deal Drvn, Car Concierge, Your Car Buying Advocate, Car Buyer’s Advocate (Minnesota), Car Concierge Pro, Car Haggle Helper, Car Buying Buddy, Chicago Auto Consulting, Real Deal Coach, Top Car Negotiators, CarBuy.ing, National Auto Deal Negotiators and AutoPriceNow entries and table rows, a TrueCar review link in the Consumer Reports entry, a CarGurus vs TrueCar link and a Fighting Chance item in the platforms list, and a longer trademark line. Count these when reading the Dec 13–27 re-measure.
  - **Changed December 8, 2026:** CarEdge's year-end sale price ($699 Concierge, $24.99 AI agent, through December 31) added as parentheticals in the "You want a person" line, the two CarEdge table rows and (later the same day) the "CarEdge vs Delivrd: which is better?" FAQ. No other hub copy changed.
- `ads.txt` and `apple-app-site-association` 404s.

## Bing

Read in the built-in browser on December 6, 2026, signed in as the owner. Read only, apart from one Live URL test; nothing was submitted or changed. Bing feeds Copilot and part of ChatGPT search.

| Report | What it showed | Tag |
|---|---|---|
| Property | `https://steermeright.com/`, imported from Search Console on December 4 (step 8 in the [brand search doc](2026-11-07-brand-search-visibility.md)). It covers the `www` URLs the site serves (URL Inspection accepts them). `www.driverightcarbuying.com` is also in the account | OBSERVED |
| Search Performance | "Please check back in 48 hours" on both properties: no clicks, queries or pages yet. Bing gives no date; if it is still empty around December 13, find out why | OBSERVED |
| Site scan (Dec 6, 150 pages) | 0 errors, 78 warnings, all "Alt attribute for images is missing". Exactly 78 root pages contain `alt=""`, on decorative make logos and plan icons, which the [alt-text rules](2026-12-03-titles-descriptions-alt.md) require. Bing counts an empty alt as missing. No action | OBSERVED |
| URL Inspection, 9 pages sampled | "Indexed successfully": homepage, `compare-car-buying-services.html`, RAV4 price, RAV4 vs CR-V, F-150 hybrid vs gas, Ranger problems, Denver, the used-EV guide. Bing's stored copies of the two RAV4 pages still carry the title and description errors fixed on December 3; a Live URL test of RAV4 vs CR-V shows them gone, so a recrawl clears them | OBSERVED |
| `car-buying-service-results.html` | "URL cannot appear on Bing": discovered December 6, crawl attempted at 15:52 with "Indexing allowed? No". The live page, fetched as a browser and as Bingbot, returns 200 with `index, follow` and no `X-Robots-Tag`. Vercel created that commit's production deploy at 15:51:52 (all times Mountain), and the IndexNow ping went out at 15:52, so Bing probably fetched the page before it was live. Re-run `npm run indexnow` now that it is | OBSERVED / HYPOTHESIS for the cause |
| Sitemaps | `sitemap.xml` submitted December 4, success, 122 URLs discovered (the live file now has 124) | OBSERVED |
| IndexNow | Submissions arriving (source "Self", December 6 at 15:52): `npm run indexnow` works, but run it only once the deploy is READY | OBSERVED |
| AI Performance | 0 Copilot citations, September 6 to December 5. The [AI answer baseline](2026-12-06-ai-answer-baseline.md) saw Copilot Search name us the same day, so the report probably lags a new property | OBSERVED / HYPOTHESIS |
| Recommendations, Site Explorer, Backlinks | "No data available". The steermeright.com dashboard shows no Top Recommendations card; the "not enough inbound links" banner seen at first came with findapumptech.com's numbers, another property in the same account | OBSERVED |

Vercel shows bing.com sent 10 visitors from November 6 to December 6 (google.com 183).

**Keyword Research.** Bing impressions, all countries, September 6 to December 3. Car-model long-tail terms ("ford f-150 price", "f150 hybrid vs gas") return "not enough data", so only broad terms have numbers. The tool rate-limits after a few lookups. [OBSERVED]

| Keyword | Impressions (US) | Related terms |
|---|---|---|
| car buying service | 142 (112) | penfed 339, aaa 281, usaa 258, navy federal 257, costco 25 (each "… car buying service") |
| car broker | 341 (157) | |
| costco auto program | 15.6K (15.4K) | costco auto 3.8K, costco auto buying program 2.9K, costco car buying 2.7K, costcoauto.com 1.3K, costco car buying program 1.1K, costco auto program website 987, … login 489. "costco auto program review" and "is costco auto program worth it": not enough data |
| caredge | 7.2K (7K) | |
| truecar | 41.1K (39.3K) | navigational |
| new car deals | 28.7K (17.6K) | deals on new cars 6.5K, best new car deals 1.9K, new car deals near me 1.6K |
| best compact suv | 1K (815) | compact suv 2.6K, best small suv 2.2K, small suv 1.9K |

What it says:

- **Membership car-buying programs get more searches than "car buying service", but most are navigational.** The Costco terms are mostly people heading to Costco's own site (costcoauto.com, "website", "login"), and the evaluation terms are too small for Bing to count. USAA is smaller but better matched: "usaa car buying service" (256 US) finds a program that ended in 2020 (TrueCar's 10-Q, already in the [competitor doc](2026-10-18-competitor-comparison-pages.md)), and every top result is a "what to use instead" page (CarEdge, CarWhere, The Military Wallet). PenFed, AAA and Navy Federal each draw about as much. A USAA-alternatives page is the strongest new-page candidate Bing shows; a Costco page is second. Both are competitor pages, so they wait for the December 13–27 re-measure and follow the competitor rules (never "broker", dated `CMP-*` rows). [OBSERVED / HYPOTHESIS for intent]
- **Deal searches are large, and the site captures almost none of them.** `new-car-deals-this-month.html` is the second most-viewed page in Vercel (81 visitors, November 6 to December 6), but only 1 came from Google and 2 from Bing, Yahoo, DuckDuckGo or ChatGPT combined; the rest arrived with no referrer. Both deal pages are on December. [OBSERVED]

## Price guides Google isn't showing

Read in Search Console on December 6, 2026 (Performance, November 5 to December 4, unfiltered Pages table; URL Inspection). Mason asked why the Tundra and Ram guides get almost nothing while the F-150 and Tacoma lead.

- **Three of the 22 guides are invisible, not only trucks:** Tundra 1 impression (position 100), Ram 1500 2, Elantra 1. F-150 has 795, Tacoma 726, and the other seven guides from the same November 18 batch 189 to 480. [OBSERVED]
- **Nothing on our side separates them** from the Ranger and Colorado guides, launched within ten minutes of them in that batch: same `index, follow`, self canonical (Google's chosen canonical is the page itself), title and description pattern, H1, fifteen sections, word count and JSON-LD; same day into `sitemap.xml` and `llms.txt`; as many internal links at launch (Tundra and Ram 6 each, Ranger 5, Colorado 4) and now (10 each, against 9). Google's render failed to load 25 of 43 resources on Ram and 22 of 42 on Colorado (trackers, fonts and images), so that is normal. No other page of ours ranks for their searches either: all Tundra queries together gave the site 43 impressions at position 79, all Ram 1500 queries 64 at 83. [OBSERVED]
- **What the three share:** each was crawled once within two days of launch (Tundra and Ram November 19, Elantra November 20) and never again, and Google still holds that launch HTML (title "… Price: MSRP, Discounts and What to Pay | Steer Me Right"). The ranking guides checked were crawled again later: Colorado November 22, F-150 December 5, Ranger December 6. The missing recrawl may follow from Google not valuing the page rather than cause it. [OBSERVED / HYPOTHESIS]
- **Ruled out as causes:** the homepage "Car prices" tab (added November 25, after the F-150 and Tacoma were already ranking; the Sierra, which is in it, had zero impressions November 23–30) and the F-150 guide's direct link to Ram (in place when Google crawled Ram; the November 22 comparison-pages commit swapped it for the F-150 vs Ram page). [OBSERVED]
- **The November 23 drop was not the new layout.** The price guides together fell from about 800–900 impressions a day at position ~24 (November 21–22) to 259 at ~62 on November 23, the day after `351e63b` (less text, logos, a pick card, a rivals chart) went live at 2:33 PM Mountain on November 22. Google's crawl log (Crawl stats, HTML examples) shows most of the guides that dropped had not been fetched since before that deploy, so Google was still ranking their old layout: Corolla (485 → 73 impressions, November 20–22 against 23–25; last fetched November 20), CX-5 (208 → 18; November 19), RAV4 (200 → 77; 5:25 AM November 22), Forester, Camry, Sportage and Civic (November 20–21). Of the guides fetched after the deploy, Sierra (5:02 PM) went to zero and Tucson fell, but Tacoma (fetched November 23) held. Pages other than price guides fell too that day (365 → 238). The drop came from Google's side, and going back to the old layout would not undo it. They are back to about 520 a day at ~44. [OBSERVED] Mason decided on December 6 to keep the current layout: no revert, no split test.
- **Scale:** even the leaders are small: F-150 6 clicks, Tacoma 4, Sierra 0. About a third of the F-150's and Tacoma's impressions by November 25 came from AI features ([traffic review](2026-11-27-search-console-traffic-review.md)).
- **Next, as tests:** request indexing for the three in Search Console (Mason's say), add them to the homepage "Car prices" tab, and link the full-size truck guides to each other directly. Read their impressions again around December 20.

## Re-measure

With the [traffic review](2026-11-27-search-console-traffic-review.md) on or after December 27: the Generative AI report (pages, 28 days), the site name in Google results, and the same three prompts.
