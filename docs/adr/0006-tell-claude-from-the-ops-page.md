# Claude makes small changes to a deal from the ops page, on Mason's plan

Mason decided this on December 1, 2026. When a buyer texts him a change ("she's fine with gray now"), he wants to type it on the deal's ops page and have Claude make it, rather than open a Claude Code session or click through edit forms. He wants it to run on his Claude Max plan, with no API key.

**How.** The Tell Claude box saves a Claude request and starts Mason's cloud scheduled task through its API trigger, a `/fire` endpoint with the task's own token that bills runs to his claude.ai plan. The run reads the request and answers it through `/api/claude-request` on a token of its own (`CLAUDE_REQUEST_TOKEN`), kept as a network secret on the task's cloud environment so the run never sees it. The trigger carries only `Claude request <id>`; the buyer's details stay on our side until the run asks for them.

**What it may change.** Lines of what the buyer wants (a wants change) and one note per request, both as new `deal_events` rows signed `claude`. The intake is never edited: the page lays the newest answer per line over it and shows what each changed line was. Everything else stays with the page's own controls and the deal agents. The token reads only a request that is unanswered and under a day old, and the buyer's wants without contact details, texts, documents, cars or prices.

## Considered options

- **Claude API with an API key, called from the website**: rejected by Mason. He wants his Max plan, not per-token billing.
- **The Agent SDK on Vercel, signed in with Mason's subscription token (`claude setup-token`)**: rejected. Anthropic's docs point Agent SDK use to API keys, and the token would sit in a web server.
- **A job on Mason's Mac running `claude -p`**: kept as the fallback. It needs the Mac awake and the command-line Claude signed in, and the website can't reach the Mac, so it would poll.
- **GitHub Actions with Claude Code**: rejected. The repository is public, so run logs with buyer details would be public too.
- **Edit forms for each line of what the buyer wants**: rejected by Mason. Claude reads a sentence faster than he fills a form, and the forms would need building line by line.
- **Queue the request for the Duet agents**: rejected. They pick it up only on their next run, and they have no way to change what the buyer wants.

## Consequences

- Scheduled tasks and their `/fire` endpoint are a research preview: the beta header (`experimental-cc-routine-2026-04-01`), limits or token rules may change. A failed start shows Anthropic's reason on the page with Try again.
- Each request is a full cloud session on Mason's plan, so it counts against his usage like one he started himself.
- A run that hangs or waits for an OK shows "No answer yet" after 15 minutes; a run that finishes without answering leaves the request unanswered. Either way nothing changes on the deal until an answer arrives.
- The task clones this public repository and runs in auto mode. Its saved prompt and the skill keep the run read-only on the repository, and the task has no connectors.
