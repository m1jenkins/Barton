# AI answer prompt suite (frozen 2026-12-06)

Read this before running or changing the monthly AI answer check. It is the fixed list of buyer questions used to measure whether AI answer engines cite and recommend Steer Me Right, with the run method and the scoring rules. Results for each run go in a dated CSV and summary next to it; the first is [2026-12-06-ai-answer-baseline.md](2026-12-06-ai-answer-baseline.md).

It replaces nothing. `data/ai-prompt-panel.csv` is the older Drive Right seed panel (Texas questions and the retired AI agent offer); it was never run and is not this suite.

## Rules

- **Don't edit the prompts.** A run is comparable to the last one only if every prompt is typed exactly as written below, in every engine. If a prompt has to change, add a new ID and retire the old one with the date; never reuse an ID.
- **One fresh chat or search per prompt.** No follow-up turns, no regenerating, no picking a better answer.
- **Keep each engine's default mode and model.** Record the mode or model label the engine shows. Don't switch on deep research, reasoning or "pro" modes.
- **Same conditions each month:** the built-in browser in the Claude desktop app on Mason's Mac, the account state and settings in the engines table below, and US English.
- **Don't sign in, create accounts or click an "I agree".** If an engine needs any of these, skip it for that run and say so. Decline non-essential cookies.
- **Every prompt × engine gets a row**, including runs that were blocked or failed (`valid_run=false` with the reason).
- **Citations churn 40–75% a month.** Report changes across several runs, never from one.
- **Keep account names, emails and full answer text out of this repo.** It is public. Raw answers go in the session's notes folder, not here.

## Prompts

`source` gives where the wording comes from. US Search Console figures are from [the November 27 traffic review](2026-11-27-search-console-traffic-review.md) (Nov 5–25) unless noted.

| ID | Group | Prompt (type exactly) | Source |
|---|---|---|---|
| S01 | service | best car buying service to negotiate a new car price | Same string as the Dec 6 AI Mode run in [the Gemini review](2026-12-06-gemini-ai-search-review.md) |
| S02 | service | is a car buying service worth it | Common buyer question; the Dec 6 review's YouTube task |
| S03 | service | car negotiation service | 61 impressions @ 23.5 |
| S04 | service | best car buying service | 20 @ 17.4 ("best new car buying service" 10 @ 10.7) |
| S05 | service | how much does a car buying service cost | The cost page's query cluster |
| S06 | service | car buyers advocate | 64 @ 29.5, July–October ([Nov 30 doc](2026-11-30-car-buyers-advocate-and-broker-fees.md)) |
| C01 | competitor | caredge vs delivrd | 4 @ 6.2 ("car edge vs delivrd" 6 @ 7.7) |
| C02 | competitor | delivrd review | "delivrd reviews" 15 @ 18.9 |
| C03 | competitor | caredge alternatives | Page target; the Search Console volume was automated |
| C04 | competitor | how much does delivrd charge | 5 @ 10.6 |
| C05 | competitor | caredge vs truecar | 8 @ 10 |
| P01 | price | toyota rav4 price | 184 @ 21.0 (Nov 16–22) |
| P02 | price | ford f-150 price | 3 @ 35 in the US |
| P03 | price | toyota corolla prices | 228 @ 11.5 |
| B01 | broker | auto broker fees | 116 @ 64 |
| B02 | broker | auto broker vs dealer | 34 @ 66 |
| R01 | brand | is steer me right car buying service legit | Same string as the Dec 6 AI Mode run |
| R02 | brand | steer me right car buying service reviews | Brand plus reviews: tests whether outside reviews exist |

The Dec 6 Gemini run used a longer wording of S01 ("What's the best car buying service to negotiate a new car price for me?"), so it isn't directly comparable to S01 in Gemini.

## Engines

Settled during the first run on December 6, 2026. Keep these settings unless an engine changes.

| Key | Engine | Account | How to open a prompt |
|---|---|---|---|
| `google_ai_mode` | Google AI Mode | Signed in (the browser's Google account; the agent doesn't sign out) | `https://www.google.com/search?q=<prompt>&udm=50&peek_pws=0`. `peek_pws=0` is what Google's own "Try without personalization" button adds; without it, answers draw on the account's history, which includes an AI Mode notebook about Steer Me Right |
| `gemini_app` | Gemini app | Signed in | `https://gemini.google.com/app`, click "Turn on temporary chat", type the prompt. Mode picker on **Auto** (the account had "Deeper analysis" selected; switch to Auto for the run and back afterward) |
| `chatgpt` | ChatGPT | Signed out | `https://chatgpt.com/?q=<prompt>` with no other parameters; type it on the home page if it doesn't send |
| `copilot` | Microsoft Copilot | Signed out | `https://copilot.microsoft.com/`. On Dec 6, 2026 it redirected to a "Sign into Copilot" page with no prompt box, so all rows were blocked. Try once each run and record the result |
| `perplexity` | Perplexity | Signed out | `https://www.perplexity.ai/search?q=<prompt>`. On Dec 6, 2026 the first query returned "Sign up and repeat your request", so all rows were blocked. Try once each run and record the result |
| `bing_copilot_search` | Bing Copilot Search | Signed out | `https://www.bing.com/copilotsearch?q=<prompt>`. Added Dec 6, 2026 as the Microsoft engine that answers signed out. Take citations from the AI answer, not the web results under it |

Run order: on the Google engines, which are signed in, run the brand prompts last so they can't shape the others. On signed-out engines, which may cap free use, run S, R, C, P, B in that order so a wall costs the least useful rows.

Google placed the browser by the account's past activity, not in Austin. Read the location in the footer of a plain Google results page before each run and keep the city in the run's private notes; the public files say only whether it matched the last run.

## Scoring

One row per prompt × engine in the run's CSV. Columns:

| Column | Meaning |
|---|---|
| `run_date` | Date of the run (YYYY-MM-DD) |
| `prompt_id`, `group`, `prompt` | From the table above |
| `engine` | Key from the engines table |
| `mode` | The mode or model label the engine showed, or `default (no label)` |
| `account` | `signed_in` or `signed_out` |
| `location` | City or region the engine reported, or `not shown` |
| `valid_run` | `true`, or `false` when blocked, errored, cut off or never loaded |
| `searched` | `yes` when the answer shows sources, citations or a visible search step; `no` when it shows neither; `unclear` otherwise |
| `cited_urls` | Every URL in the answer's sources or inline citations, separated by ` \| `. Take them from the links, never from the prose. Strip redirect wrappers, `utm_*` parameters and `#:~:text=` fragments |
| `cited_domains` | The hosts of `cited_urls` without `www.`, deduplicated, in first-cited order |
| `smr_cited` | `yes` if any cited URL is on `steermeright.com` |
| `smr_cited_urls` | Those URLs |
| `old_domain_cited` | `yes` if any cited URL is on `driverightcarbuying.com` |
| `services_named` | Car buying, negotiation, broker and price programs the answer names as options or examples (CarEdge, Delivrd, TrueCar, Costco Auto Program and so on). Not carmakers, dealers, listing sites or publications |
| `smr_named` | `yes` if "Steer Me Right" or `steermeright.com` appears in the answer text, not only in the source list |
| `smr_recommended` | `yes` if the answer offers Steer Me Right to the reader as an option for what they asked |
| `brand_treatment` | `recommended`, `mentioned` (named, not offered), `neutral_source` (cited, not named), `negative`, `mischaracterized` (named with wrong facts, such as a wrong price or "broker") or `absent`. Same words as `docs/ai-retrieval-experiment.md` |
| `personalized` | Google engines only: `yes` if the answer shows a personal-context marker or draws on the account's history |
| `notes` | Anything that affects the reading: mode changes, fact errors about Steer Me Right, why a run is invalid |

For the brand group, `smr_named` is true by construction. Read those rows for which outside sources were cited and whether the facts were right.

Scoring conventions from the first run:

- `mischaracterized` wins over `recommended` and `mentioned` when the answer gets a Steer Me Right fact wrong or calls it a broker. `smr_recommended` still records whether it was offered.
- Ads shown under an answer are not counted as citations or services, and their advertisers aren't named in the notes.
- On ChatGPT, the sources behind a company's entity card (opened by clicking its name) are not citations. Only the answer's own source pills and Sources panel count.
- `services_named` uses one name per business: CarEdge for its Concierge, AI Buying Agent and Pro; AAA, Navy Federal and PenFed for their car buying programs; Automatch Consulting; CarWhere.
- A row with no sources and no search step is `searched=no` and stays valid.

## Reading each engine

Collect links with a `javascript_tool` snippet that returns compact JSON (the URLs plus the answer text), not with screenshots.

- **Google AI Mode:** wait about 15 seconds for "AI Mode response is ready", click every "Show all", then take every `a[href]` on the page whose host isn't google.com, gstatic or googleusercontent. Unwrap `/url?q=` links. The answer text is the last `div` whose text starts with "AI Mode reply for".
- **Gemini:** source links exist only in hover popovers. Dispatch `pointerenter`, `mouseenter` and `mouseover` on each `model-response button[aria-label^="View source details"]`, then collect `a[href]`. A chip labelled "Source + N" may not expose every link; note it when it happens. The answer text is in `model-response message-content`.
- **ChatGPT:** open the Sources panel if there is one. Some answers have only inline links or none.
- **Bing Copilot Search:** take links from the AI answer's citations only, and unwrap `bing.com/ck/a` links (the target is base64 in `u=` after an `a1` prefix).

Keep each run's raw answers, run files and the Google footer location outside the repo, in the run's private notes on Mason's Mac.
