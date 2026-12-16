# Bonus result cards

The five original card IDs are unchanged. All new art is generated at 1080 × 1350 in the existing results renderer. The preview, download and native share use the same PNG. Swipe and arrow navigation follow the list of visible pages, independent of their stable IDs. Optional cards can arrive after the reveal. Rebuilding the deck discards old renders and keeps the visible page if it still exists.

- **Under pressure** uses the exact lines tapped in the fictional email, the order, the Send button and the elapsed time. The eleven fixed edit keys and elapsed time are local to that run. The existing analytics adapter still sends only role taps and the number of controls for that round. A timeout credits Max with sending. Send is never counted as an edit.
- **Cofounder wanted** uses the ordered top two jobs to select a personal ad. The wanted job follows the pairing on the read card. Smooth gets an open call. The ad is playful suggested copy, not a claim about the player's actual employer or recruiting plans.
- **Reference check** needs a supported X or GitHub read. It shows the existing quiz result, the sample size where known and one short observation per included source. It skips failed, unsupported, inconclusive or missing sources. A line at the top is written for the combination of styles. Counts, titles and post totals are context only. This does not implement the combined scorer in the draft profile plan. It adds no network requests or new storage.

The original five cards keep the existing export analytics. All bonus pages remain outside those counters. No profile data or additional answer fields go to analytics.

## Agent output handoff

The browser and agent run are separate. Do not assume someone visiting an agent share link is the person in the result. Never silently join a link with social profiles saved in that browser.

The shared renderer in `prototype/results.js` also exports two synchronous drawing functions. Use the same fonts, game setup and canvas as `agent/card.cjs`. Call `renderCofounderCard(canvas, report)` with the existing scored agent report. Call `renderReferenceCard(canvas, report, gh, x)` only with explicitly provided reads. One may be null. It uses the agent name and its approved tell in the first row and returns null when there is no comparison. Otherwise each function draws into the supplied canvas and returns alt text in `.alt`. Encode the canvas as PNG after drawing. No additional MCP tool, request, link field or automatic public share is introduced. Agent answers are untimed, so skip the time-pressure card for them.
