# Integrating X into the five result cards

**Handoff for the integration agent · 16 December 2026.** This is a map of the live interfaces and a proposed adapter for the [draft profile plan at 4e573a6](https://github.com/yrechtman/onlyfourjobs/blob/4e573a6f3b441c75f9c2335c6c1603609121edc3/docs/receipts-profile.md). Follow the [owner update on #23](https://github.com/yrechtman/onlyfourjobs/issues/23#issuecomment-7779077196) over the original classifier proposal. The draft defers the combined rollout until both reads are stable. Today players still get the quiz result and independent bonus cards. See [live X operations](x-comparison.md) and the [prompt log](../stats/x-prompt-log.md).

**Start here.** Preserve an immutable quiz-only result. Extract features independently of generated copy. Version the consent and response before changing when paid reads start. Only then wire one validated score into all five cards. Keep the experimental whole-timeline verdict out of the blend.

## What exists on main

| Boundary | What to reuse | What is missing |
| --- | --- | --- |
| [Quiz](../prototype/game.js) | `standings(answers, signals)` returns raw points and order. `result()` builds the entire quiz result. `replay()` tracks the latest deliberate picks for ties. | Keep the original answers and resolve the final result separately. Changing just `id` leaves the runner, subtype, proof and match stale. |
| [GitHub](../prototype/github.js) and [model](../stats/github-model.cjs) | `features.signals` contains habit counts. `features.subject` contains four validated 0–10 ratings or null. | `points` is already blended. Keep it out of the new inputs. Preserve the difference between `read`, `counts`, `stealth` and errors. Counts can be a fallback after a failed analysis. |
| [X client](../prototype/x.js) and [API](../api/x.js) | Explicit results action. Same-origin POST with `handle`, `visit` and `consent: "x-ai-v1"`. The server reserves one player attempt before contacting X. | No common feature object yet. A 404 can mean no usable posts, missing or protected. Fix that distinction server-side before scoring absence. |
| [X sampler](../stats/x-read.cjs) and [model](../stats/x-model.cjs) | Up to ten recent posts including replies, excluding reposts. Scrubbed text goes to the model. Counts, validated observations and sometimes points come back. | The verdict and copy gates can discard ratings. Separate usable feature validation from presentation. |
| [Quiz flow](../prototype/quiz.js), [cards](../prototype/results.js), [analytics](../prototype/telemetry.js) | Independent bonus pages and quiz-only tracking. | Replace bonus paging and separate dialogs together when the draft ships. Preserve existing behavior until then. |

The live X response has top-level `total`, `threads` (self-replies), `replies` (to others) and `quotes`. Derive originals as `total - threads - replies - quotes`. Each item counts once, with reply status taking precedence over quotes. These are usable items before text deduplication. References are one-based positions in that sample, never X IDs. A quoted post's underlying text is unavailable.

A supported `mode: "ai"` read returns `id`, `points`, `line`, `evidence` and `examples[{post, observation}]`. Each axis takes the strongest two moves at 4 points for clear evidence or 2 for suggestive, plus half of the third. A sole leader needs two examples including one clear move, then independent evidence verification. Scores saturate at 10. They measure support within a sample, not percentages. A tie can lose all axis values in `selectEvidence()`. The experimental [whole read](../stats/x-thinking.cjs) produces **no vector**. Never turn its winner into 10/0/0/0.

## Proposed source contract

Use one allowlisted scoring object per source. Keep temporary UI state, failure explanations, generated copy and citations outside the scoring payload. This example is synthetic and describes a future adapter, not today's response.

```json
{
  "state": "read",
  "features": {
    "version": "x-axes-v1",
    "counts": { "total": 9, "originals": 3, "replies": 4, "threads": 1, "quotes": 1 },
    "axes": { "hot": 4, "slop": 8, "sre": 2, "adult": 0 },
    "rubric": null
  }
}
```

Require nonnegative integer counts that sum to total across formats. Validate exactly four finite 0–10 keys for any present axis vector. Missing measurements are null. Never synthesize zeros for missing data. Keep an internal reason alongside state for the breakdown. Pending is transient. Never give a failure the meaning of an opt-out.

| Input or current X response | Future state and handling |
| --- | --- |
| Blank, removed, hidden or disabled | `skipped`, no evidence |
| Explicit “I don't have one” | `opt_out`, presence only. Never infer from a blank field. |
| Confirmed public account with insufficient activity | `quiet`, weak presence only. Today `sparse` covers 1–4 usable posts. Distinguish a successful empty timeline from a failed request before including zero. |
| Supported `ai` | `read`, validated features. Allow supported copy on a card. |
| `unclear` with `mixed`, `single` or `thin` | Preserve the reason. Use only separately validated features if available. No winning claim. An active split is different from a quiet account. |
| `unclear` with `copy` or no reason | No verified vector today. Fall back unless the new extractor independently validates features. Do not show rejected copy. |
| `unavailable`, ambiguous 404, invalid response, 410, 429, 503, timeout | `failed`, skipped for scoring. Keep distinct reasons for model unavailable, missing/protected, invalid, pilot full, throttled and service error. A failed read never implies anything about the player. |

For GitHub, preserve valid habit counts independently of subject coverage. Check actual activity before interpreting `stealth` as quiet. Keep missing handles and failed searches separate. The draft rubric adds infra/reliability, prototypes/demos, docs/onboarding, community/integrations and reviews/policy. For X, compare direct axes against shipping/demos, explaining/teaching, hiring/community, warnings/judgment and incidents/tooling. Version the alternatives and compare them on the same inputs. Do not count the same evidence twice.

### Taste is a candidate feature

**Latest decision** — Leave taste out of the combined score. In the [15-account follow-up](../stats/x-prompt-log.md#separate-taste), a separate assessment preserved the original four-way result on every account. Only four had even one selection supported in both reading orders. The reader cannot observe the material behind a quote. An empty result must never count against a player.

The offline [taste extractor](../stats/x-taste.cjs) is deliberately blind to jobs. It nominates at most four examples and independently checks the selected texts for existing finds, concrete reasons and retellings. Run `taste(items, handle, token)` and `taste(items.slice().reverse(), handle, token)` on the same scrubbed sample, then pass both results to `agreement(forward, reverse, items.length)`. It converts reverse positions back to forward positions. The handle is only for local copy rejection. Never pass the evidence strings or source positions to the combined scorer.

| Diagnostic | Meaning | Integration decision |
| --- | --- | --- |
| `null` or thrown error | A pass failed or could not be verified | Unknown. Preserve the base read. |
| `none` | Neither order surfaced an example | No evidence in this sample. |
| `unstable` | Some examples, no common post | Suppress. |
| `single` | Exactly one common post | A possible detail for a future card after copy checks. Never claim a habit. |
| `repeated` | At least two common posts | Offline only. Reassess with `withSelection` before considering a change. No real profile in the follow-up exercised this path. |

Keep the experimental double read out of the paid live path. A future test should compare commentary alone with the same commentary plus quoted context, separately attributed. Use only the writer's selection and framing as potential evidence. Do not credit the quoted author's words to the player. Budget extra reads separately and preserve the existing privacy boundary.

#### Why the distinction matters

The [paired run](../stats/x-prompt-log.md) moved Hot Person from 1/13 to 7/13 and Slop Cannon from 3/13 to zero. An interesting analogy alone was enough to flip some results. Keep taste separate in the next evaluation. Look for **two independent selections**, each showing what the writer singled out and why it matters to a particular audience. Keep the supporting sample positions for validation only.

- “Of the six demos, show your support team the one that lets a customer undo a refund.” The selection, audience and reason are visible.
- “What if the refund came with an undo button?” A proposal can show invention without curation.
- “Refunds doubled because the retry ran twice.” A causal explanation can show diagnosis.
- “Hold refunds over $500 until a second person checks.” A boundary can show judgment.

No automatic credit for links, favorites, jokes, quote frequency, titles, popularity or the subject of a post. Ask what the author contributed. The 25-post run is an experiment. Keep the ten-post pilot limit and separate evaluation budget.

## From inputs to one result

1. Keep the quiz path unchanged. Save raw four-axis scores, play signals and Review choice (currently `answers[10]`). `standings()` already includes speed, nudges and undo adjustments. Identify those as context so they do not earn a second bonus. Exclude Monday's work answer, bio, job title and free text from scoring. Its closed field can be used for evaluation.
2. If both sources are skipped or failed, bypass the model and return the existing quiz result exactly. Otherwise send only the quiz features, source states and validated numeric features to a versioned server prompt following [api/work.js](../api/work.js) and [work-model.cjs](../stats/work-model.cjs). Use one temperature-zero scoring call per distinct input snapshot. A clear quiz should be hard to overturn. Close results can move. No fixed percentages.
3. Require strict output with `combined`, `bySource` (quiz and each contributing source) and short reasons keyed to inputs that moved the result. Each score vector uses the same four axes and range. Reject missing or extra keys, wrong source attribution, nonfinite or out-of-range values and unsafe copy. On error return the unchanged quiz and show an explanation. Never persist a partial blend.
4. In `game.js`, rank combined scores using the existing recency tie-break. Recompute the leader, runner, subtype, receipts and `comp(points, type)` together. Current Smooth thresholds (floor 4, spread 7) use raw quiz units. Calibrate the new scale independently to 3–5% Smooth for each presence combination. Leave quiz-only thresholds alone.
5. Keep one versioned result snapshot for the visible deck, evidence, PNGs and analytics. Invalidate prior renders and reject stale responses after an edit, removal or replay. Recompute from the original quiz every time.

## Flow and card acceptance tests

The [draft](https://github.com/yrechtman/onlyfourjobs/pull/24) asks for optional fields on the intro. Start GitHub on Start, X at Friday's final dilemma with fresh `x-ai-v2` disclosure. Hide X when disabled or full. Never treat v1 consent as v2. Allow add, remove and explicit opt-out at results. Replay clears both. Give pending reads up to four seconds before revealing available results. On a late arrival, re-reveal once if the type changes. Otherwise refresh the affected content in place and acknowledge the new source. Test replacing a handle while the first request is pending.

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
