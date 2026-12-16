# Brief: one profile, not three verdicts

**Status: draft. Don't implement until the GitHub and X reads are stable in production.**

Follows `docs/quiz-redesign.md`, `docs/launch-friday.md` and `docs/x-comparison.md`. Where they conflict, this one wins. It overrides two things on purpose: the receipts now change the result, and they are no longer separate cards.

## Problem

A player with both handles gets seven cards and three verdicts: the quiz says one thing, card 6 says what GitHub thinks, card 7 says what X thinks. Each has its own dialog, radar and evidence panel. It reads like three products stapled together, and the quiz result ignores everything we learned from the receipts.

## Decisions

1. **One score.** The result comes from the quiz plus whichever receipts the player connected. The quiz stays the main input.
2. **Woven in.** No receipts cards. Cards 6 ("The receipts") and 7 ("The timeline") go away. The five existing cards absorb the readings.
3. **Cards only.** No profile URL, no stored handles, no sign-in. Sharing is the PNG, as today.
4. **Ask on the intro, allow it later.** Both fields sit on the intro. Either can be added, edited or removed from results.
5. **Neither connected means nothing changes.** A player with no handles gets exactly today's result and cards. This is a hard requirement and a test.

## The blend

Each source already produces a four-axis `points` object: GitHub from subject and habits, X from its 0 to 10 ratings. The quiz has raw scores. Blend in quiz units so every existing rule (tie-break, Smooth, radar) still works:

```
q        = quiz raw scores (today's game.result)
m        = max(q)
scaled_s = points_s / max(points_s) * m      for each source that read OK
blended  = w_q * q + sum(w_s * scaled_s)
```

| Connected and readable | Quiz | GitHub | X |
|---|---|---|---|
| Neither | 100% | | |
| GitHub only | 80% | 20% | |
| X only | 80% | | 20% |
| Both | 70% | 15% | 15% |

Why these numbers: a single source that fully contradicts the quiz flips the result only when the quiz runner-up is at least 75% of the leader. Two sources agreeing against the quiz flip it at 57%. So a clear quiz result survives one loud source, a close one doesn't, and two sources agreeing matter more than one. Keep the weights in one constant in `game.js` so they can be tuned.

Rules:

- A source counts only if it returned validated points. Counts only, Too few posts, Too close to call, In stealth and errors all contribute 0% and the quiz absorbs their weight.
- Type, runner-up and the match use `blended`. Ties fall back to the quiz's existing tie-break.
- Smooth runs today's rule on `blended`. Retune its thresholds so the rate stays in the 3 to 5% band for players with receipts.
- Negative quiz scores stay negative. Source scores are never negative.

## Entry

**Intro.** One optional block under the four jobs: "Bring receipts", with a GitHub field and an X field. Start works with either, both or neither filled in.

- GitHub starts reading when the player taps Start, as today.
- X starts reading on Friday at the final dilemma, so people who quit Monday don't burn paid pilot lookups.
- The X field carries the same disclosure as today's dialog, right under it, and sends a new consent version (`x-ai-v2`). Old clients can't consent silently.
- Hide the X field when the pilot is full or the flag is off. Don't show a field that will fail.

**Results.** One button replaces the two links. It reads `＋ Add receipts` with nothing connected, `@name · @name` with something connected, and a retry label on failure. It opens one dialog with both fields, each with its own status and Remove. Adding or removing a source recomputes the blend.

**Replay** clears both, as today.

## Timing

X can take up to 25 seconds. The 6 pm chat, award and Launch Wire usually cover it. When they don't:

- Before the reveal, wait at most 4 seconds on a "checking your receipts" beat. Then reveal with whatever has arrived.
- If a late read **changes the type**, show a one-time re-reveal: "Your X outvoted you. SRE → Hot Person." Then the new deck. This is a feature, not an error. It's the contradiction the redesign brief wanted.
- If a late read **doesn't change the type**, update cards 2, 3 and 5 in place with a small "X added" note.
- The same applies when a source is added from results.

## The cards

| Card | Neither | One or both sources |
|---|---|---|
| 1. The type | Today | Blended type. A small source stamp: `QUIZ + GITHUB`, `QUIZ + X` or `QUIZ + GITHUB + X`. Posters are pre-rendered, so the stamp is composited on top. |
| 2. The read | Today | One of the three receipts can come from a source that agrees with the final type, prefixed `GITHUB` or `X`. Use the generated habit line, never raw commit titles or post text. |
| 3. The split | Today | Filled shape is the blend. Thin outlines for quiz (solid), GitHub (dashed) and X (dotted). The headline becomes the verdict: see below. |
| 4. The match | Today | Same card, computed from the blend. |
| 5. The blind spot | Today | If a source disagrees with the quiz, the roast uses it: "Says Adult. Merges without review." Otherwise unchanged. |

Card 3 headlines, one line, group chat tone:

- Agree: "Your GitHub agrees. No notes."
- One disagrees: "You say SRE. GitHub says Slop Cannon."
- Both agree with each other against the quiz: "You say Adult. The internet disagrees."
- All three differ: "Quiz, GitHub and X all disagree. Classic."
- Result flipped: "Your receipts moved you."

**Evidence.** One "See receipts" section in the "Why this result?" breakdown replaces the two evidence panels. It shows the weight bar (quiz 70 · GitHub 15 · X 15), what each source read, its evidence and source links, and any source that didn't count and why ("X: too few posts"). Source links and raw evidence never go on a PNG.

## Every case

| Case | Result | What the player sees |
|---|---|---|
| Neither entered | Quiz only | Today's deck |
| Entered, all failed or too thin | Quiz only | Today's deck plus a quiet note in the breakdown |
| GitHub OK | 80 / 20 | Stamp, card 3 overlay, maybe a receipt and roast |
| X OK | 80 / 20 | Same, with X |
| Both OK | 70 / 15 / 15 | Same, both overlays |
| One OK, one thin or failed | 80 / 20 with the OK one | As if only that one was entered. Breakdown says why the other didn't count |
| A read arrives after the reveal | Recomputed | Re-reveal if the type changed, quiet update if not |
| A source removed | Recomputed | Re-reveal if the type changed |

## Analytics

This reverses `docs/x-comparison.md` and the README, which keep receipts out of quiz analytics. Once receipts change the result, a quiz-only log can't explain what players saw. Log:

- quiz-only result (keeps balance tuning clean)
- blended result
- sources: `none`, `github`, `x` or `both`, and each source's status

Still never log handles, titles, post text, IDs or source scores.

## Code

Keep the split. The blend and the weights live in `game.js` next to `result()`. One merged receipts module replaces the two dialogs in `quiz.js` and `x.js`. `results.js` loses the receipts and timeline cards and the `githubPage`/`xPage` paging. `api/github.js` and `api/x.js` don't change.

## Tests

1. With no sources, the full path enumeration produces exactly today's results. Byte for byte.
2. One fully contrary source never flips a quiz result whose runner-up is under 75% of the leader.
3. Biased-player simulation with synthetic source readings (agreeing, random, contrary): report how often receipts change the type, by source and by job.
4. Smooth stays at 3 to 5% with and without sources.
5. Every row in "Every case" has a deck test, including late arrival and removal.

## Risks

- **Source bias.** GitHub mostly sees engineering work, so it will drag people toward Slop Cannon and SRE. X probably drags toward Hot Person. Watch the logged flip rates by job. If one source pushes everyone the same way, calibrate it against its own player average before raising its weight.
- **Borrowed handles.** Anyone can type a famous dev's handle to change their result. Fine for PNG-only cards. It becomes a real problem the day there's a profile URL, which would need sign-in.
- **X pilot cap.** Intro placement means more people try X, so the 100 lookups go faster. The blend has to look complete with GitHub alone.

## Open questions

1. What share of players with receipts should see their type change? My guess is 10 to 25%. Below that the receipts feel decorative. Above it the quiz feels pointless.
2. Should the 6 pm award or the Launch Wire mention receipts? Recommendation: no, keep the story about the week.
3. After the pilot, does X stay in the blend at all, or does the quiz-plus-GitHub version become the default?
