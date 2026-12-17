# Result cards

## The read

With profiles off, the quiz sets the job, blend, star plot and match. With `PROFILE=1`, a validated combined score can update them together. The same card and explanation must always reflect the current inputs. The [rollout guide](receipts-rollout.md) covers the playtest checks and the quiz-only fallback.

1. `game.trace(answers)` replays the actual branches. It records the fixed choices, the points each awarded, the speed picks and the ordered launch edits. A timeout has no pick. Timing adjustments remain in the score report’s habits. The Monday work answer is excluded.
2. `playerEvidence` in [evidence.js](../prototype/evidence.js) builds a fresh versioned snapshot for each deck. Each candidate points to two distinct rounds, including patterns where a confession or a manager’s note meets a later decision. The opening exchange and its branch provide a fallback when the timers expire. The same snapshot powers the second card, PNG and explanation.
3. The editorial ranking gives 0 to 3 priority levels three points each, plus six for the leading job (four for the opening fallback) or two for the runner-up. Smooth skips that preference. A supporting source can add one point to a candidate, once per source. These are selection weights only. For example, a manager asking the player to finish things and a v2 teaser on launch day can yield “You think announcing v2 counts as finishing v1.”
4. The snapshot accepts a GitHub subject paraphrase from the title reader and distinct X observations from a supported timeline. It ignores counts-only, quiet, failed and inconclusive reads. The card pairs a headline with a handwritten punchline. For a combined result, a separate request to the portrait endpoint sends a fixed scene key and up to three supported observations. The writer sees the corresponding headline and can replace the punchline with one grounded connection. A second model checks the connection. Weak, late or missing evidence leaves the handwritten version available. The card and dialog use the same copy. Scores and individual choices are folded under **How it added up**. Removing a source or replaying rebuilds the selection. The browser does not send this snapshot to analytics or to the other reader.
5. Agent links use separate version numbers. New links start with 3 or 4 and retain the existing optional agent-written observation. Links starting with 1 or 2 replay the earlier questions and weights, including both adaptive rounds. New pasted answers carry `v=4`. Unversioned pasted links replay the old quiz.

## Bonus cards

The five original card IDs are unchanged. All new art is generated at 1080 × 1350 in the existing results renderer. The preview, download and native share use the same PNG. Swipe and arrow navigation follow the list of visible pages, independent of their stable IDs. Optional cards can arrive after the reveal. Rebuilding the deck discards old renders and keeps the visible page if it still exists.

- **Under pressure** uses the exact lines tapped in the fictional email, the order, the Send button and the elapsed time. Version 4 analytics retain the fixed edit keys in tap order and whether the player hit Send. Exact elapsed time stays in the browser. Earlier v3 snapshots have only role taps and the number of controls. A timeout credits Max with sending. Send is never counted as an edit.
- **Cofounder wanted** uses the ordered top two jobs to select a personal ad. The wanted job follows the pairing on the read card. Smooth gets an open call. The ad is playful suggested copy, not a claim about the player's actual employer or recruiting plans.
- **Reference check** needs a supported X or GitHub read. It shows the existing quiz result, the sample size where known and one short observation per included source. It skips failed, unsupported, inconclusive or missing sources. A line at the top is written for the combination of styles. Counts, titles and post totals are context only. This does not implement the combined scorer in the draft profile plan. It adds no network requests or new storage.

The original five cards keep their historical counters. The [private roundup](../stats/README.md) covers all ten cards and includes submitted handles.

## Agent output handoff

The browser and agent run are separate. Do not assume someone visiting an agent share link is the person in the result. Never silently join a link with social profiles saved in that browser.

The shared renderer in `prototype/results.js` also exports two synchronous drawing functions. Use the same fonts, game setup and canvas as `agent/card.cjs`. Call `renderCofounderCard(canvas, report)` with the existing scored agent report. Call `renderReferenceCard(canvas, report, gh, x)` only with explicitly provided reads. One may be null. It uses the agent name and its approved tell in the first row and returns null when there is no comparison. Otherwise each function draws into the supplied canvas and returns alt text in `.alt`. Encode the canvas as PNG after drawing. No additional MCP tool, request, link field or automatic public share is introduced. Agent answers are untimed, so skip the time-pressure card for them.
