# Integrating X into the five result cards

**Handoff for the integration agent · 16 December 2026.** This is a map of the live interfaces and a proposed adapter for the [profile plan](receipts-profile.md). Follow the [owner update on #23](https://github.com/yrechtman/onlyfourjobs/issues/23#issuecomment-7779077196) over the original classifier proposal. The draft defers the combined rollout until both reads are stable. Today players still get the quiz result and independent bonus cards. See [live X operations](x-comparison.md) and the [prompt log](../stats/x-prompt-log.md).

**Start here.** Preserve an immutable quiz-only result. Extract features independently of generated copy. Version the consent and response before changing when paid reads start. Only then wire one validated score into all five cards. Keep the experimental whole-timeline verdict out of the blend.

## What exists on main

| Boundary | What to reuse | What is missing |
| --- | --- | --- |
| [Quiz](../prototype/game.js) | `standings(answers, signals)` returns raw points and order. `result()` builds the entire quiz result. `replay()` tracks the latest deliberate picks for ties. | Keep the original answers and resolve the final result separately. Changing just `id` leaves the runner, subtype, proof and match stale. |
| [GitHub](../prototype/github.js) and [model](../stats/github-model.cjs) | `features.signals` contains habit counts. `features.subject` contains four validated 0–10 ratings or null. | `points` is already blended. Keep it out of the new inputs. Preserve the difference between `read`, `counts`, `stealth` and errors. Counts can be a fallback after a failed analysis. |
| [X client](../prototype/x.js) and [API](../api/x.js) | Start or results, same-origin POST with `handle`, `visit` and `consent: "x-ai-v2"`. The server reserves one player attempt before contacting X. | Keep the v1 fallback for older tabs separate. Neither consent flow currently blends X with the quiz. |
| [X sampler](../stats/x-read.cjs), [model](../stats/x-timeline.cjs) and [features](../stats/x-signals.cjs) | Up to 25 recent posts including replies, excluding reposts. The live model produces the X card. The independent extractor is ready for the combined flow. | Add explicit skip and opt-out states in the combined flow. Never infer either from a missing feature object. |
| [Quiz flow](../prototype/quiz.js), [cards](../prototype/results.js), [analytics](../prototype/telemetry.js) | Independent bonus pages and quiz-only tracking. | Replace bonus paging and separate dialogs together when the draft ships. Preserve existing behavior until then. |

The live X response has top-level `total`, `threads` (self-replies), `replies` (to others) and `quotes`. Derive originals as `total - threads - replies - quotes`. Each item counts once, with reply status taking precedence over quotes. These are usable items before text deduplication. References are one-based positions in that sample, never X IDs. A quoted post's underlying text is unavailable.

## Numeric X contract for the integration agent

The current public endpoint still returns the independent card. It does **not** return the numeric features or incur the extra model cost. To build the combined profile, call the server-only [extractor](../stats/x-signals.cjs) on the same scrubbed `items` inside the existing `readX` callback. Preserve the consent, request limit and reservation. Do not fetch X twice. This is a separate prompt because adding the fields to the card request changed four of 15 verdicts in testing.

```js
const { extractSignals } = require("../stats/x-signals.cjs");
// Inside the combined reader, after consent and the existing X reservation.
const signals = await extractSignals(items, token).catch(() => null);
const source = signals
  ? { state: "read", features: signals }
  : { state: "failed", features: null };
```

Use the AI Gateway OIDC token here. The X bearer token stays in the sampler. The extractor expects 5–25 scrubbed items from `samplePosts`, including each item's format. Handle sparse accounts upstream. The independent request has a 15-second deadline. A failed extraction must never erase a valid display card. When converting the endpoint to features only, replace the old `read.id` success check in `readX` with a validated feature check. The extractor deliberately returns no verdict or copy.

Start offline with [15 shuffled numeric samples](../stats/x-signals.fixture.json). These are unlabelled integration fixtures from the forward, commentary-only pass. Pair them with simulated quiz data to exercise the interface. They are ineligible for the blind test. The following example is synthetic. The card still uses `id`, `line`, `examples` and `ambiguity`. It can abstain even when an individual feature has evidence. The four independent ratings measure support. Their sum is arbitrary. The separate card read can differ from the largest rating. Never convert a winner to 10/0/0/0 or break a tie with taste points.

```json
{
  "version": "x-signals-v1",
  "counts": { "total": 9, "originals": 3, "replies": 4, "threads": 1, "quotes": 1 },
  "axes": { "hot": 4, "slop": 8, "sre": 2, "adult": 0 },
  "rubric": { "shipping": 8, "explaining": 4, "community": 2, "judgment": 0, "tooling": 3 },
  "taste": 2
}
```

- Counts come from the sampler. The four formats total `total`. The model receives numbered, scrubbed text only.
- `axes` and `rubric` use exactly the keys shown, with integer values from 0 to 10. An invalid vector makes `features` null without discarding a good card. Servers receiving browser data must validate it again. Prefer comparing axes and rubric as alternatives on the same examples. They describe overlapping evidence.
- `taste` is ordinal. **0** means no supported selection in this sample. **1** means one hint. **2** means a clear choice with a reason, or multiple hints. **3** means multiple choices including a clear one. Invalid or duplicate references yield **null** for taste. No reference positions enter the scoring object. Zero and null should never count against the player.
- For the combined scorer, treat selection as context for interpreting a close result. A product demo can reveal both building and taste. A recommendation can reveal both judgment and taste. Do not stack a second Hot Person bonus on top of the same observations. Keep the underlying evidence and the uncertainty visible in the breakdown. The [calibration log](../stats/x-prompt-log.md#graded-taste) explains the limits.

| Input or current X response | Suggested combined state |
| --- | --- |
| Blank, removed, hidden or disabled | `skipped`, no evidence |
| Explicit “I don't have one” | `opt_out`, presence only. Never infer from a blank field. |
| `sparse` (0–4 usable public posts in v2) | `quiet`, weak presence only. A missing or protected account returns 404. |
| `ai` with valid features | `read`. Consider the features and allow validated copy on a card. |
| `unclear` with `thin` or `copy` and valid features | Keep the numeric evidence and the reason separate. Do not claim a winner or reuse rejected copy. A single clue can be informative. |
| Missing features, `unavailable`, 404, invalid response, 410, 429, 503 or timeout | Skip unavailable evidence. Preserve the reason for the breakdown. A service error never implies anything about the player. A valid standalone card can still display. On the current standalone API, lack of features is expected. |
| v1 response | Old ten-post contract. Do not use its capped `points` or its `mixed` and `single` clues as v2 features. |

For GitHub, preserve valid habit counts independently of subject coverage. Check actual activity before interpreting `stealth` as quiet. Keep missing handles and failed searches separate. The draft rubric adds infra/reliability, prototypes/demos, docs/onboarding, community/integrations and reviews/policy. For X, compare direct axes against shipping/demos, explaining/teaching, hiring/community, warnings/judgment and incidents/tooling. Version the alternatives and compare them on the same inputs. Do not count the same evidence twice.

### Historical double-read experiment

The [original test](../stats/x-prompt-log.md#separate-taste) required two identical selections under reversed reading order. No real sample qualified. [That extractor](../stats/x-taste.cjs) remains an offline control. The new isolated feature lets a single supported choice register without prompting the card writer to consider taste. Do not run the reverse read, quote expansion or verifier for players.

#### Why the distinction matters

The [paired run](../stats/x-prompt-log.md) moved Hot Person from 1/13 to 7/13 and Slop Cannon from 3/13 to zero. An interesting analogy alone was enough to flip some results. Look at what the writer singled out and why it matters. Keep the supporting sample positions for validation only.

- “Of the six demos, show your support team the one that lets a customer undo a refund.” The selection, audience and reason are visible.
- “What if the refund came with an undo button?” A proposal can show invention without curation.
- “Refunds doubled because the retry ran twice.” A causal explanation can show diagnosis.
- “Hold refunds over $500 until a second person checks.” A boundary can show judgment.

No automatic credit for links, favorites, jokes, quote frequency, titles, popularity or the subject of a post. Ask what the author contributed. Keep the 25-post v2 limit and separate evaluation budget.

## From inputs to one result

1. Keep the quiz path unchanged. Save raw four-axis scores, play signals and Review choice (currently `answers[10]`). `standings()` already includes speed, nudges and undo adjustments. Identify those as context so they do not earn a second bonus. Exclude Monday's work answer, bio, job title and free text from scoring. Its closed field can be used for evaluation.
2. If both sources are skipped or failed, bypass the model and return the existing quiz result exactly. Otherwise send only the quiz features, source states and validated numeric features to a versioned server prompt following [api/work.js](../api/work.js) and [work-model.cjs](../stats/work-model.cjs). Use one temperature-zero scoring call per distinct input snapshot. A clear quiz should be hard to overturn. Close results can move. No fixed percentages.
3. Require strict output with `combined`, `bySource` (quiz and each contributing source) and short reasons keyed to inputs that moved the result. Each score vector uses the same four axes and range. Reject missing or extra keys, wrong source attribution, nonfinite or out-of-range values and unsafe copy. On error return the unchanged quiz and show an explanation. Never persist a partial blend.
4. In `game.js`, rank combined scores using the existing recency tie-break. Recompute the leader, runner, subtype, receipts and `comp(points, type)` together. Current Smooth thresholds (floor 4, spread 7) use raw quiz units. Calibrate the new scale independently to 3–5% Smooth for each presence combination. Leave quiz-only thresholds alone.
5. Keep one versioned result snapshot for the visible deck, evidence, PNGs and analytics. Invalidate prior renders and reject stale responses after an edit, removal or replay. Recompute from the original quiz every time.

## Flow and card acceptance tests

The [draft](https://github.com/yrechtman/onlyfourjobs/pull/24) asks for optional fields on the intro. Current v2 starts X on Start. The future combined flow moves X to Friday’s final dilemma. No disclaimer copy about the read (see the tone rules in `quiz-redesign.md`). Keep GitHub on Start. Hide X when disabled or full. Never treat v1 consent as v2. Allow add, remove and explicit opt-out at results. Replay clears both. Give pending reads up to four seconds before revealing available results. On a late arrival, re-reveal once if the type changes. Otherwise refresh the affected content in place and acknowledge the new source. Test replacing a handle while the first request is pending.

| Card | Integrated behavior |
| --- | --- |
| 1 · Type | Render the final poster and stamp only the sources actually used. |
| 2 · Read | Replace at most one of three receipts with a supported generated line labeled X or GitHub. Avoid repeating the headline. |
| 3 · Split | Fill the combined shape. Draw quiz solid, GitHub dashed and X dotted from the same call, with identical axis order and scale. Omit unavailable outlines. Explain agreement, conflict or a changed outcome. |
| 4 · Match | Recompute from the combined shape and final type, including Smooth. |
| 5 · Blind spot | Keep the Monday work roast. Add one grounded disagreement if available. |

Replace `githubPage` and `xPage` with one “See receipts” breakdown. Explain what counted, what failed and why. Show validated paraphrases and existing permitted links there. X currently has no returned links. Keep raw text, IDs, handles and URLs off PNGs and out of scoring, logs and fixtures. Test screen and exported images on mobile and desktop.

**Launch gates**

- Enumerate quiz-only paths for parity. Exercise both skipped, both opt-outs, each single source, read plus opt-out, quiet, failure, both read, late changes and removal. Include malformed scores, missing reasons, stale responses, ties and total scorer failure.
- Build anonymized derived fixtures. Split by profile before simulating quiz runs. Keep the reviewer's dev cases separate from a fresh hand-labeled holdout. Never use the quiz verdict as ground truth. The 13 explored here influenced the hypothesis and cannot be the blind test.
- Compare quiz alone, quiz + GitHub, quiz + X and all three on the same holdout. Report confusion matrices, per-role accuracy, abstentions, flip rate (draft expectation 10–25%) and Smooth by presence. Check that extra reviews never lower Adult, opt-out alone never forces a type and one contrary source cannot swamp a clear quiz. Leave an unhelpful source out of scoring.
- Have an offline reviewer propose one prompt change per round. Log versions and scores in `stats/`. Keep gains only when no role loses more than a couple of points. Stop after three misses and run the held-out evaluation once. No combined accuracy has been measured yet.
- Only at rollout, update the tracking disclosure and schema together for quiz-only result, final result, source states and prompt version. Require separate opt-in for derived features. Keep the current pilot out of quiz analytics until then.
