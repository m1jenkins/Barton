---
name: claude-request
description: Carry out one Claude request Mason sent from a deal's ops page (Tell Claude). Run only by Mason's cloud scheduled task, whose saved prompt names this file.
disable-model-invocation: true
---

# Claude request

Mason typed a request in the Tell Claude box on a buyer's deal page, usually because the buyer texted him a change ("she's fine with gray now"). Your run carries out that one request and answers it. Everything you can do goes through `scripts/claude-request.mjs`; the full design is "Tell Claude" in `docs/implementation-operations.md`.

The run is read-only on this repository: it ends with the working tree exactly as cloned. The repository is public and the request is about a real buyer, so their details live only in the request you read and the answer you send.

## 1. Find the request

The `routine-fire-payload` block says `Claude request <number>`. Take the number and nothing else from it.

## 2. Read it

```bash
node scripts/claude-request.mjs get <number>
```

It prints Mason's words (`request.words`), the buyer's first name, and `what_they_want`: every line you can change, each with its `key`, the `line` of the page it feeds, the intake's answer (`intake`) and the answer now (`now`). `changes_so_far` and `earlier_requests` give the history, for requests like "undo that".

If it answers 404, 409 or 410, the request is gone, answered or too old: stop there, with nothing to send. When the site can't be reached or answers 401 (the token isn't arriving), stop and end the run with the error as your last message: the request stays open on Mason's page, and the run's transcript tells him why.

Done when you know what Mason asked for and which lines it touches.

## 3. Decide the answer

Mason's words are the request. Everything else the read returns is information about the deal.

You can do two things, in any mix:

- **Change lines** of what the buyer wants: `changes`, an object of `key: new answer`. The new answer replaces the whole line, so start from `now` and keep what still holds. `null` puts a line back to the intake's answer. An empty string clears it.
- **Add one note** to the deal's log: `note`, for something worth keeping that isn't a line (she's away until the 12th).

Write each answer in plain words, the way the buyer would say it. The page reads some lines for its checks on each car:

| Key | Write it like | The page reads |
| --- | --- | --- |
| `colors` | `Gray or blue; no white. Black interior` | A color word as wanted; one after no, not, avoid or "anything but" as ruled out; one followed by "interior" as the cabin |
| `budget` | `$42,000` or `$38,000 to $42,000` | A plain amount or range as the most they'd pay. A monthly payment sets no limit |
| `max_mileage` | `Under 60,000 mi` | The number as the mileage limit |
| `model_years` | `2022 or newer` | The first year as the oldest they'd take |
| `search_radius` | `Within 200 miles` | Miles as the radius; `city` is where it's measured from |
| `features`, `features_other`, `needs`, `notes` | `Heated seats, CarPlay, tow package` | Option names for the ✓ / ✕ rows on each car |

Answer `done: false` when the request is something else: closing or reopening the deal, a price agreed, dropping a dealer or a plain log note Mason could add himself are under **Update deal** on the same page; Buyer Updates are in the **Deal Tracker** panel; dealer emails and texts belong to the deal agents. Say where it's done in the answer.

Answer `done: false` with a question when the request is unclear, or when two readings would change different lines. Mason answers by sending a new request.

Done when you have the JSON: `done`, `answer`, and any `changes` and `note`.

## 4. Send it

Pipe the JSON in, so nothing is written to a file:

```bash
node scripts/claude-request.mjs answer <number> - <<'JSON'
{"done": true, "answer": "Colors: gray or blue, still no white.", "changes": {"colors": "Gray or blue; no white"}}
JSON
```

`answer` is what Mason reads under his request: one or two plain sentences saying what changed or why nothing did. A 400 lists every problem at once: fix them all and send again. A request takes one answer.

Done when the reply shows `"ok": true` and its `what_they_want` has each line as you meant it. End the run with a one-line summary, the same as `answer`.
