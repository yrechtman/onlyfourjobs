# Brief: one profile, not three verdicts

**Status: draft. Don't implement until the GitHub and X reads are stable in production. The calibration work below can start now.**

Follows `docs/quiz-redesign.md`, `docs/launch-friday.md` and `docs/x-comparison.md`. Where they conflict, this one wins. It overrides two things on purpose: the receipts now change the result, and they are no longer separate cards.

## Problem

A player with both handles gets seven cards and three verdicts: the quiz says one thing, card 6 says what GitHub thinks, card 7 says what X thinks. It reads like three products stapled together, and the quiz result ignores everything the receipts tell us.

## Decisions

1. **One score.** The result comes from the quiz plus everything we know from GitHub and X, including what's missing.
2. **Quiz + GitHub + X is the default** we design and calibrate for. One or neither are degraded cases.
3. **Woven in.** Cards 6 ("The receipts") and 7 ("The timeline") go away. The five existing cards absorb the readings.
4. **Cards only.** No profile URL, no stored handles, no sign-in. Sharing is the PNG.
5. **Ask on the intro, allow it later.**
6. **Learned, not hand-weighted.** No fixed "quiz 80%, GitHub 20%". A small model learns how much each signal is worth from real profiles and simulated quiz runs.
7. **Skipping is not evidence.** A player who leaves both fields empty gets exactly today's result. This is a hard requirement and a test.

## What counts as a signal

Absence and content matter more than volume. The previous habit work (#22) already showed volume and timing are useless now that coding agents commit for everyone.

**Presence.** Each field has three states, and they mean different things:

| State | Meaning | Signal? |
|---|---|---|
| Skipped | Didn't fill it in | No |
| "I don't have one" | Tapped the opt-out | Yes. No GitHub leans Hot Person or Adult. No X leans SRE or Adult. The model learns how much. |
| Handle, no public activity | Exists, quiet | Yes, weaker than the opt-out (private work is common) |
| Handle, activity | Readable | Yes, plus everything below |

**GitHub, what they work on.** Commit, PR and issue titles (already sent), plus repo names, descriptions, topics and languages of the repos they push to. A small model scores these against a fixed rubric: infra and reliability, prototypes and demos, docs and onboarding, community and integrations, reviews and policy. Rubric scores, not a verdict.

**GitHub, how they work.** The integer habit signals from #22: breadth across repos, return days, reviews, comments in other people's repos, closed issues, releases. As features, not as hand-tuned role points.

**X, what they post about.** Same rubric idea for posts: shipping and demos, explaining and teaching, hiring and community, warnings and judgment calls, incidents and tooling. Plus format counts: replies to others, threads, quotes, original posts.

**The quiz.** The raw four-job scores, the speed and back-press signals, and the Review answer.

**Not an input: what they do at work.** The Monday "what do you actually do here" answer stays out of scoring, as decided in #21: the post says "where does my job fit" is the wrong question. Use its closed-set field (engineering, sales and so on) only in evaluation. If GitHub calls every salesperson SRE, something is broken.

## The model

Two layers, both cheap:

1. **Feature extraction.** Small models only turn text into rubric scores. Gemini Flash-Lite or GPT-4.1 nano class, a few thousand tokens per profile, fractions of a cent. They never pick the job.
2. **Calibrator.** A multinomial logistic regression (or something equally small and inspectable) over the quiz scores, presence states, rubric scores and habit counts. It outputs a probability for each job. Weights ship as a constant in `game.js` and run in the browser. No model call decides the result.

The quiz should still dominate when it's clear. The calibrator learns when it isn't.

Type is the most likely job. Runner-up is second. Smooth is a flat posterior, tuned to stay at 3 to 5%. The match uses the posterior as its four-axis vector.

## Training data

We have no real players with quiz answers and handles together yet. Build it from two halves.

**Real profiles (the receipts half).** A few hundred public GitHub and X accounts with a job label:

- **Weak labels.** Titles in public bios ("eng @ X", "head of growth"). A head of sales leans Hot Person, a staff SRE leans SRE.
- **Teacher labels.** One larger model reads each full profile once and labels it with a rationale. These are the training labels.
- **Hand labels.** The author labels 30 to 50 people they know. This is the test set only: never train on it. It checks the teacher, picks the cheapest small model that agrees with it, and scores the calibrator.

**Simulated quiz runs (the quiz half).** The biased-player simulation already produces quiz scores for a player of a known type. Pair each labeled real profile with simulated runs for its label. The joint dataset gives the calibrator quiz + GitHub + X rows for every presence combination: drop a source at random to train the one-source and no-source cases, and use the opt-out state for profiles that really don't have one.

**Real players (later).** After launch, an opt-in "help tune this" checkbox logs derived features, the quiz scores, the result, and a one-tap "felt right / felt wrong" on the read card. No handles, titles or post text. Retrain on it as it grows.

**Circularity.** If quiz results become the label, the receipts learn to agree with the quiz and stop adding anything. Keep teacher labels, hand labels and "felt right" as the ground truth. Use the quiz only as a feature.

**Cost.** Feature extraction for 500 profiles with a small model is a few dollars. X reads are the expensive part: about $0.06 each at current prices, so 500 X profiles is about $30, outside the 100-lookup player pilot. Budget them separately.

## Entry

**Intro.** One optional block under the four jobs: "Bring receipts". A GitHub field and an X field, each with a small "I don't have one" link.

- GitHub starts reading when the player taps Start.
- X starts reading on Friday at the final dilemma, so people who quit Monday don't burn paid lookups.
- The X field carries today's disclosure and a new consent version (`x-ai-v2`).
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
| 1. The type | Today | Calibrated type. Small source stamp: `QUIZ + GITHUB + X`, or whatever was used. Composited on the pre-rendered poster. |
| 2. The read | Today | One of the three receipts can come from a source that supports the type, prefixed `GITHUB` or `X`. Generated line only, never raw titles or posts. |
| 3. The split | Today | Filled shape is the calibrated result. Thin outlines for the quiz alone (solid), GitHub (dashed) and X (dotted). The headline is the verdict. |
| 4. The match | Today | Same card, from the calibrated vector. |
| 5. The blind spot | Today | The work roast from Monday stays. If a source disagrees with the quiz, add one line from it: "Says Adult. Merges without review." |

Card 3 headlines:

- Agree: "Your GitHub agrees. No notes."
- One disagrees: "You say SRE. GitHub says Slop Cannon."
- Both against the quiz: "You say Adult. The internet disagrees."
- All three differ: "Quiz, GitHub and X all disagree. Classic."
- Opt-out moved it: "No GitHub. Checks out."
- Result flipped: "Your receipts moved you."

The per-source outlines need a four-axis reading from each source alone. Get it from the calibrator with the other inputs removed, so all three shapes come from the same model.

**Evidence.** One "See receipts" section in "Why this result?" replaces both panels. It shows how much each input moved the result (from the calibrator's per-feature contributions), what each source read, its evidence and links, and anything that didn't count and why. Links and raw evidence never go on a PNG.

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

This reverses `docs/x-comparison.md` and the README, which keep receipts out of quiz analytics. Once receipts change the result, a quiz-only log can't explain what players saw. Log the quiz-only result, the calibrated result, each source's state (skipped, opt-out, quiet, read, failed) and the calibrator version. Derived features only with the opt-in above. Never handles, titles, post text or IDs.

## Code

Keep the split. Calibrator weights and the scoring function in `game.js`. Feature extraction stays server-side in `api/github.js` and `api/x.js`, which return rubric scores and counts instead of a verdict. One merged receipts module replaces the two dialogs. `results.js` loses cards 6 and 7 and the `githubPage`/`xPage` paging. Training scripts and the evaluation report live in `stats/`. Labeled handles never enter the repo: only an anonymized feature fixture.

## Tests and evaluation

1. Both skipped: the full path enumeration produces exactly today's results.
2. On the held-out hand-labeled set: accuracy of quiz alone, quiz + GitHub, quiz + X and all three. Each added source should help. If one doesn't, it gets no weight until it does.
3. Confusion matrix by job for each presence combination. Watch for a source that pushes everyone the same way (GitHub toward SRE, X toward Hot Person).
4. How often receipts change the quiz's type, overall and by job. Expect roughly 10 to 25%. Far below means the receipts are decoration. Far above means the quiz is pointless.
5. Smooth stays at 3 to 5% for every presence combination.
6. The calibrator's weights are monotonic where they should be (more reviews never lowers Adult) and no single feature outside the quiz can force a type.
7. Every row in "Every case" has a deck test.

## Risks

- **Labels are thin.** Teacher labels are noisy and the hand-labeled test set is small. That's enough for a small linear model and nothing bigger. Don't reach for a bigger calibrator until there's real player data.
- **Simulated quiz runs are not players.** The joint data assumes quiz behavior and profile are independent given the job. Real players will break that. The opt-in data is what fixes it.
- **Borrowed handles.** Anyone can type a famous dev's handle. Fine for PNG cards. A profile URL would need sign-in.
- **X pilot cap.** The intro field means more X attempts. The result has to look complete with GitHub alone.

## Open questions

1. Which pool the author hand-labels from: friends, portfolio founders, public figures.
2. Should the self-reported work field become a calibrator input after all? It is the cheapest strong signal we have. This brief keeps it out, per #21.
3. Should the 6 pm award or the Launch Wire mention receipts? Recommendation: no.
