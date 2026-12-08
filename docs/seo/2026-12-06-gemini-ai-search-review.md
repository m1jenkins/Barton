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

- New price, vs, city or competitor pages: still gated on the Dec 13–27 re-measure.
- The compare page's title and copy: retitled Nov 25 and measured from Nov 26. It already lists Steer Me Right first; the omission comes from missing outside evidence, not the page.
  - **Changed December 7, 2026 at the owner's request (more competitor pages):** the title is unchanged, but the body gained an "Other programs and platforms" list (Sam's Club, CarSaver, Capital One, Carvana and CarMax, CarBargains, Vroom), a link to the questions guide, a Rolo Rides entry and table row, a CarGurus item in the platforms list, a CarEdge vs Costco link in the Costco entry, a Delivrd vs Car Pal link in the Car Pal entry, and a longer trademark line. Count these when reading the Dec 13–27 re-measure.
- `ads.txt` and `apple-app-site-association` 404s.

## Bing

Pending: Bing Webmaster Tools site scan, started December 6. Bing feeds Copilot and part of ChatGPT search.

## Re-measure

With the [traffic review](2026-11-27-search-console-traffic-review.md) on or after December 27: the Generative AI report (pages, 28 days), the site name in Google results, and the same three prompts.
