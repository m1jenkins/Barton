# AI answer baseline, run 1 (2026-12-06)

Read this before the next run of the [AI answer prompt suite](2026-12-06-ai-answer-prompt-suite.md), or before judging whether off-site work (reviews, roundups, YouTube) has started getting Steer Me Right named in AI answers. It is the first run of the 18 frozen prompts. Every row is in [2026-12-06-ai-answer-baseline.csv](2026-12-06-ai-answer-baseline.csv): 18 prompts × 6 engines = 108 rows.

Each prompt ran once per engine. This is a starting point, not a trend: citations churn 40–75% a month, so judge changes over several runs.

Evidence tags follow the [growth plan](2026-09-25-seo-growth-plan.md): **OBSERVED** = measured here, **HYPOTHESIS** = plausible and untested.

## Method

Run on the afternoon of **December 6, 2026** in the built-in browser of the Claude desktop app on Mason's Mac, in US English. Nothing was signed in to, created or accepted. Where a cookie banner appeared, non-essential cookies were declined.

| Engine | Answered | Account | Mode | Notes |
|---|---|---|---|---|
| Google AI Mode | 18 / 18 | Signed in | AI Mode with `peek_pws=0` (without personalization) | The account has an AI Mode notebook about Steer Me Right, so the personalized answer was switched off. Two pilot answers to S01 aren't scored: a personalized one and its "Try without personalization" rerun. The rerun cited 13 sources against the scored run's 9, with 6 in common, which shows how much one answer can vary. The run's 20 threads stay in the account's history |
| Gemini app | 18 / 18 | Signed in | Auto, temporary chat | Temporary chats aren't saved and don't use past chats. The account's own mode setting ("Deeper analysis") was put back afterward. Source links show only on hover; a chip labelled "+N" can hide a link, so some cited URLs may be missing |
| ChatGPT | 18 / 18 | Signed out | Default (the URL showed `model=auto`) | It searched on its own in 16 of 18. Ads under the answers aren't counted. Sources behind a company's entity card aren't counted as citations (S03) |
| Bing Copilot Search | 18 / 18 | Signed out | `bing.com/copilotsearch`, labelled "AI Mode" on the page | Added as Microsoft's engine, since Copilot needs a sign-in. Citations come from the AI answer only, not the web results under it |
| Microsoft Copilot | 0 / 18 | Signed out | — | Skipped: copilot.microsoft.com redirects to a "Sign into Copilot" page with no prompt box |
| Perplexity | 0 / 18 | Signed out | Search | Skipped: the first query returned "Sign up and repeat your request". The other 17 weren't sent |

**Location.** Google's results footer placed the browser in Colorado, from the account's past activity, not in Austin. ChatGPT inferred Colorado too, and several answers cited Colorado dealers and brokers. The town is in the run's private notes, outside this repo. Check it before the next run: a different location changes the local results. [OBSERVED]

Google AI Mode and Gemini were run by this session. ChatGPT, Bing, Copilot and Perplexity were run by helper agents under the same written rules. Each helper row that cites, names or recommends Steer Me Right was checked against the helper's saved excerpt of the answer. The excerpts are shortened, and Bing's C02 excerpt cuts off before the line that names us.

## Headline

**Steer Me Right came up in 13 of the 64 non-brand answers: our pages were cited in 11, and it was named in 8 and recommended in 7.** All 13 were service or competitor questions. [OBSERVED, one run]

Non-brand prompts (16 per engine):

| Engine | Our page cited | Named | Recommended |
|---|---|---|---|
| Google AI Mode | 1 | 1 | 1 |
| Gemini app | 4 | 3 | 3 |
| ChatGPT | 2 | 2 | 2 |
| Bing Copilot Search | 4 | 2 | 1 |
| **All four** | **11 of 64** | **8** | **7** |

Where it happened:

| Prompt | AI Mode | Gemini | ChatGPT | Bing |
|---|---|---|---|---|
| S03 car negotiation service | cited, recommended | cited, recommended | recommended, with a wrong fact | — |
| S05 how much does a car buying service cost | — | cited, recommended | — | — |
| C01 caredge vs delivrd | — | cited | cited | cited |
| C02 delivrd review | — | — | — | cited; named only as a biased source of Delivrd reviews |
| C03 caredge alternatives | — | recommended | cited, recommended | cited, recommended |
| C04 how much does delivrd charge | — | cited | — | cited |

- **The broad questions never name us.** S01 ("best car buying service to negotiate a new car price"), S02, S04 ("best car buying service") and S06 named CarEdge, Costco Auto Program and TrueCar in almost every engine, then Delivrd, AAA, Authority Auto, the credit union programs and the two "car buying advocate" sites. Recommendations came on narrower questions (negotiation, cost, CarEdge alternatives), where our price undercuts the $999–$1,000 services. [OBSERVED]
- **Our pages are a source for competitor facts without our name.** On C01 and C04 the compare page, Delivrd review and CarEdge vs Delivrd page supplied Delivrd's and CarEdge's fees in three engines, and none of them named us. This is the pattern the [Gemini review](2026-12-06-gemini-ai-search-review.md) found. [OBSERVED]
- **No price or broker prompt cited or named us in any engine.** Price answers cited carmakers, dealers, KBB, Edmunds and CarGurus, and broker answers cited Chase, Capital One and brokers' own blogs. All four engines skipped the car-buying-service-cost and broker pages for B01 and B02. [OBSERVED]
- **Who gets named** (non-brand rows, four engines): CarEdge 25, Costco Auto Program 23, TrueCar 21, Delivrd 20, AAA 12, Steer Me Right 8, then Authority Auto, Automatch, CarWhere, Navy Federal and PenFed at 5. **Most-cited domains:** caredge.com 19 rows, reddit.com 11, steermeright.com 11, youtube.com 9, carwhere.com 9, delivrdto.me 7, truecar.com 7. [OBSERVED]
- **Google AI Mode is the hardest engine for us:** 1 of 16. On S01, Reddit, YouTube, Edmunds and Rolo Rides carried the answer. The Dec 6 review's S01 run did cite our compare page, but that run was personalized, so the two aren't comparable. [OBSERVED / HYPOTHESIS for the cause]

## Brand prompts (R01, R02)

All four engines found the business, called it real and cited only our own pages, plus our YouTube channel (AI Mode and Bing, R01) and the old driverightcarbuying.com domain (Bing R01). Every one said independent reviews are scarce: AI Mode said "limited public track record", Gemini "limited independent reviews outside its own website", and ChatGPT ended with "proceed with caution". Bing was the most positive ("a credible option"). [OBSERVED]

Most plan facts were right: $395, $695, $1,995, the 200-mile limit, the refund before negotiation starts, no dealer pay, the Drive Right rename. Errors:

- **Used and CPO on the $395 plan:** AI Mode R02 and Bing R01 (and ChatGPT S03). Used cars have been Pro only since November 29. `used-car-buying-service.html` and the homepage are right now, so these answers probably come from pages crawled before the change. Recheck next run before changing anything. [HYPOTHESIS]
- **"Broker":** AI Mode R02 ended by calling it a "flat-fee broker". Gemini R01 had one passing line, "a good broker will tell you up front", that implies it; that row was scored `mentioned`.
- **Bing R02:** says the refund policy is "not stated publicly" and leaves out the $395 plan's 200-mile limit.

The CSV scores AI Mode R02, Bing R01, Bing R02 and ChatGPT S03 as `mischaracterized`.

## Caveats

- One run per prompt and engine. Report a change only when it holds across three or more runs.
- Two engines (Copilot, Perplexity) gave no answers signed out, so "all engines" in this file means four.
- The answers were localized to Colorado. Local brokers and dealers in the B and P answers will change if the location does.
- Gemini may undercount citations (hover-only links). ChatGPT entity-card sources aren't counted.
- The brand rows' `smr_recommended` values are uneven across engines. Read those rows for sources and fact accuracy, not as a count.

## Next run

On or after **January 6, 2027**:

1. Follow the [prompt suite](2026-12-06-ai-answer-prompt-suite.md) exactly. Check Google's footer location first, try Copilot and Perplexity once each, and record them blocked if they still need a sign-in.
2. Save the rows as `docs/seo/<date>-ai-answer-run.csv` with the same columns, and add a short section here or a new dated summary.
3. Compare each engine and prompt group with this run: cited, named, recommended, and which of our pages were cited. Read the brand rows for whether any outside source (Google reviews, Reddit, BBB, Trustpilot, a roundup, a YouTube video) is cited yet.
4. Note what changed off-site in between (reviews, roundup mentions, videos) so a change can be tied to a cause.
