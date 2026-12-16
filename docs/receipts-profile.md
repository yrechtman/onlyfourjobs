# Brief: one profile, not three verdicts

**Status: built behind `PROFILE=1` and off in production (#29, #37). Don't turn it on until the combined score beats the quiz alone on a held-out, hand-labeled set. The first tuning run tied at 70%: see `stats/github-prompt-log.md` and `docs/receipts-rollout.md`.**

Follows `docs/quiz-redesign.md`, `docs/launch-friday.md` and `docs/x-comparison.md`. Where they conflict, this one wins. It overrides two things on purpose: the receipts now change the result, and they are no longer separate cards.

## Problem

A player with both handles gets seven cards and three verdicts: the quiz says one thing, card 6 says what GitHub thinks, card 7 says what X thinks. It reads like three products stapled together, and the quiz result ignores everything the receipts tell us.

## Decisions

1. **One score.** The result comes from the quiz plus everything we know from GitHub and X, including what's missing.
2. **Quiz + GitHub + X is the default** we design and tune for. One or neither are degraded cases.
3. **Woven in.** Cards 6 ("The receipts") and 7 ("The timeline") go away. The five existing cards absorb the readings.
4. **Cards only.** No profile URL, no stored handles, no sign-in. Sharing is the PNG.
5. **Ask on the intro, allow it later.**
6. **A tuned prompt, not hand weights or a trained model.** No fixed "quiz 80%, GitHub 20%". One well-designed scoring prompt weighs everything. A separate reviewer model checks its outputs against labeled cases and keeps adjusting the prompt until the scores stop improving.
7. **Skipping is not evidence.** A player who leaves both fields empty gets exactly today's result. This is a hard requirement and a test.

## What counts as a signal

Absence and content matter more than volume. The previous habit work (#22) already showed volume and timing are useless now that coding agents commit for everyone.

**Presence.** Each field has three states, and they mean different things:

| State | Meaning | Signal? |
|---|---|---|
| Skipped | Didn't fill it in | No |
| "I don't have one" | Tapped the opt-out | Yes. No GitHub leans Hot Person or Adult. No X leans SRE or Adult. The scoring prompt says how much, and tuning adjusts it. |
| Handle, no public activity | Exists, quiet | Yes, weaker than the opt-out (private work is common) |
| Handle, activity | Readable | Yes, plus everything below |

**GitHub, what they work on.** Commit, PR and issue titles (already sent), plus repo names, descriptions, topics and languages of the repos they push to. A small model scores these against a fixed rubric: infra and reliability, prototypes and demos, docs and onboarding, community and integrations, reviews and policy. Rubric scores, not a verdict.

**GitHub, how they work.** The integer habit signals from #22: breadth across repos, return days, reviews, comments in other people's repos, closed issues, releases. Passed to the scorer as counts, not as hand-tuned role points.

**X, what they post about.** Same rubric idea for posts: shipping and demos, explaining and teaching, hiring and community, warnings and judgment calls, incidents and tooling. Plus format counts: replies to others, threads, quotes, original posts.

**The quiz.** The raw four-job scores, the speed and back-press signals, and the Review answer.

**Not an input: what they do at work.** The Monday "what do you actually do here" answer stays out of scoring, as decided in #21: the post says "where does my job fit" is the wrong question. Use its closed-set field (engineering, sales and so on) only in evaluation. If GitHub calls every salesperson SRE, something is broken.

## The scorer

Two model steps live, one loop offline.

1. **Feature extraction (live, per source).** Small models turn text into rubric scores: GitHub titles and repo metadata, X posts. Gemini Flash-Lite or GPT-4.1 nano class, fractions of a cent. They never pick the job.
2. **Scoring (live, one call).** One small-model call with the scoring prompt. Input: the quiz's raw scores and play signals, each source's state, rubric scores and counts. No raw titles, posts or handles. Output, validated against a strict JSON schema:
   - 0 to 10 for each job, combined
   - 0 to 10 for each job from each source alone (for the card 3 outlines)
   - one short reason per input that moved the result (for the breakdown)
3. **Deterministic rules after the model.** Code, not the model, turns the scores into a type: highest score wins, ties go to the quiz's existing tie-break, Smooth when the four scores are flat (tuned to 3 to 5%). The match uses the four combined scores. Temperature 0.

The prompt tells the scorer to treat the quiz as the main evidence when it's clear, and the receipts as the deciding evidence when it's close. Tuning decides how strongly.

**No call when there's nothing to add.** Both skipped, or every read failed: no scoring call, quiz result exactly as today. If the scoring call fails or its output doesn't validate, also fall back to the quiz result and say so in the breakdown.

## The tuning loop

The loop is the important part. Two models agreeing with each other isn't the same as being right, so the reviewer always tunes against a fixed answer key.

**The eval set.** A few hundred cases, each a labeled real profile paired with a simulated quiz run:

- **Real profiles.** Public GitHub and X accounts. Training-side labels come from titles in public bios ("eng @ X", "head of growth") plus one larger model reading each full profile once and labeling it with a rationale.
- **Simulated quiz runs.** The biased-player simulation already produces quiz scores for a player of a known type. Pair each profile with runs for its label. Drop a source at random to cover the one-source and no-source cases, and use the opt-out state for profiles that really don't have one.
- **Splits.** A dev split the reviewer sees. A held-out test split it never sees. The author's hand labels (30 to 50 people they know) go only in the test split.

**Each round:**

1. Run the scorer with the current prompt on the dev split.
2. The reviewer (a larger model, offline only) reads the misses: inputs, output, label. It proposes one specific prompt change and says which misses it should fix.
3. Rerun the dev split. Keep the change only if accuracy goes up and no job's accuracy drops by more than a couple of points. Otherwise revert.
4. Every prompt version and its scores goes in a log in `stats/`.

Stop when three rounds in a row don't help. Then score the held-out test split once. If the test score is much worse than dev, the prompt overfit the dev cases: go back to the last version that held up.

**Real players (later).** After launch, an opt-in "help tune this" checkbox logs derived features, the quiz scores, the result, and a one-tap "felt right / felt wrong" on the read card. No handles, titles or post text. "Felt wrong" cases join the dev split.

**Circularity.** If quiz results become the label, the scorer learns to echo the quiz and the receipts stop adding anything. The label is always the profile label, the hand label or "felt right". The quiz is an input, never the answer.

**Cost.** One scoring call per player with receipts, fractions of a cent. Feature extraction for 500 eval profiles is a few dollars. Reviewer rounds are a larger model on a few hundred short cases, a few dollars each. X reads are the expensive part: about $0.06 per profile, so 500 is about $30, outside the 100-lookup player pilot. Budget them separately.

## Entry

**Intro.** One optional block under the four jobs: "Bring receipts". A GitHub field and an X field, each with a small "I don't have one" link.

- GitHub starts reading when the player taps Start.
- X starts reading on Friday at the final dilemma, so people who quit Monday don't burn paid lookups.
- The X field sends a new consent version (`x-ai-v2`). No disclaimer text under the fields (see the tone rules in `quiz-redesign.md`).
- Hide the X field when the pilot is full or the flag is off.

**Results.** One button replaces the two links: `＋ Add receipts`, then `@name · @name` once connected. One dialog with both fields, each with Remove and "I don't have one". Changes recompute the result.

**Replay** clears both.

## Timing

X can take 25 seconds. The 6 pm chat, award and Launch Wire usually cover it.

- Before the reveal, wait at most 4 seconds on a "checking your receipts" beat. Then reveal with what has arrived.
- If a late read **changes the type**, show a one-time re-reveal: "Your X outvoted you. SRE → Hot Person."
- If it **doesn't**, update cards 2, 3 and 5 in place with a small "X added" note.
- Same when a source is added or removed from results.

## The cards

| Card | Skipped both | With receipts |
|---|---|---|
| 1. The type | Today | Final type. Small source stamp: `QUIZ + GITHUB + X`, or whatever was used. Composited on the pre-rendered poster. |
| 2. The read | Today | One of the three receipts can come from a source that supports the type, prefixed `GITHUB` or `X`. Generated line only, never raw titles or posts. |
| 3. The split | Today | Filled shape is the combined score. Thin outlines for the quiz alone (solid), GitHub (dashed) and X (dotted). The headline is the verdict. |
| 4. The match | Today | Same card, from the combined scores. |
| 5. The blind spot | Today | The work roast from Monday stays. If a source disagrees with the quiz, add one line from it: "Says Adult. Merges without review." |

Card 3 headlines:

- Agree: "Your GitHub agrees. No notes."
- One disagrees: "You say SRE. GitHub says Slop Cannon."
- Both against the quiz: "You say Adult. The internet disagrees."
- All three differ: "Quiz, GitHub and X all disagree. Classic."
- Opt-out moved it: "No GitHub. Checks out."
- Result flipped: "Your receipts moved you."

The per-source outlines come from the scorer's per-source scores, so all three shapes come from the same call.

**Evidence.** One "See receipts" section in "Why this result?" replaces both panels. It shows the scorer's reason for each input that moved the result, what each source read, its evidence and links, and anything that didn't count and why. Links and raw evidence never go on a PNG.

## Every case

| Case | Result |
|---|---|
| Both skipped | Quiz only, byte for byte today |
| Both "don't have one" | Quiz plus two presence signals |
| One read, one skipped | Quiz plus that source |
| One read, one opt-out | Quiz plus that source plus a presence signal |
| Handle with no public activity | Weak presence signal |
| Read failed (rate limit, model down, pilot full) | Treated as skipped. Breakdown says why |
| Both read | The default case |
| Late arrival or removal | Recomputed, re-reveal if the type changed |

## Analytics

This reverses `docs/x-comparison.md` and the README, which keep receipts out of quiz analytics. Once receipts change the result, a quiz-only log can't explain what players saw. Log the quiz-only result, the final result, each source's state (skipped, opt-out, quiet, read, failed) and the prompt version. Derived features only with the opt-in above. Never handles, titles, post text or IDs.

## Code

Keep the split. The deterministic rules (type, tie-break, Smooth) stay in `game.js`. The scoring prompt and call live server-side, following the `api/work.js` and `stats/work-model.cjs` pattern, with the prompt as a versioned file. Feature extraction stays server-side in `api/github.js` and `api/x.js`, which return rubric scores and counts instead of a verdict. One merged receipts module replaces the two dialogs. `results.js` loses cards 6 and 7 and the `githubPage`/`xPage` paging. The eval set, tuning script and prompt log live in `stats/`. Labeled handles never enter the repo: only an anonymized feature fixture.

## Tests and evaluation

1. Both skipped: the full path enumeration produces exactly today's results.
2. On the held-out hand-labeled set: accuracy of quiz alone, quiz + GitHub, quiz + X and all three. Each added source should help. If one doesn't, the prompt tells the scorer to ignore it until tuning fixes that.
3. Confusion matrix by job for each presence combination. Watch for a source that pushes everyone the same way (GitHub toward SRE, X toward Hot Person).
4. How often receipts change the quiz's type, overall and by job. Expect roughly 10 to 25%. Far below means the receipts are decoration. Far above means the quiz is pointless.
5. Smooth stays at 3 to 5% for every presence combination.
6. Fixed fixture cases as prompt regression tests: more reviews never lowers Adult, an opt-out alone never forces a type, and a clear quiz result survives one contrary source. Run them on every prompt change.
7. Malformed or out-of-range scorer output falls back to the quiz result.
8. Every row in "Every case" has a deck test.

## Risks

- **Labels are thin.** Bio and larger-model labels are noisy, and the hand-labeled test set is small. Treat a few points of accuracy as noise.
- **Prompt overfitting.** A reviewer that sees the same dev cases every round will tune the prompt to them. The held-out test split and the revert rule are the guard. Refresh the dev split when real player data arrives.
- **Drift.** A provider can change a model under the same name. Pin model versions and rerun the eval set before changing one.
- **Simulated quiz runs are not players.** The joint data assumes quiz behavior and profile are independent given the job. Real players will break that. The opt-in data is what fixes it.
- **Borrowed handles.** Anyone can type a famous dev's handle. Fine for PNG cards. A profile URL would need sign-in.
- **X pilot cap.** The intro field means more X attempts. The result has to look complete with GitHub alone.

## Open questions

1. Which pool the author hand-labels from: friends, portfolio founders, public figures.
2. Should the self-reported work field become a scorer input after all? It is the cheapest strong signal we have. This brief keeps it out, per #21.
3. Should the 6 pm award or the Launch Wire mention receipts? Recommendation: no.
