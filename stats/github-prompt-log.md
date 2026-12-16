# GitHub and combined-scorer prompt experiments

## Private playtest

Run `npm run check:profile` from the repository root. It exercises the browser scoring adapter, [server contract](profile-model.cjs) and [quiz result](../prototype/game.js) using local fixtures. It needs no account list, API key or network. The fixture replies are scripted, so passing these checks says nothing about model accuracy.

- A 12–10 Hot Person lead can move to Adult with GitHub or Slop Cannon with X. With both sources, a tie follows quiz order and a flat 6/5/5/5 becomes Smooth.
- A 14–10 Hot Person lead survives an attempted flip, tie or flat result. A quiz that already returned Smooth can still move.
- Skips and failed reads supply no evidence. Quiet accounts and opt-outs supply only their state. An unavailable scorer or a bad score leaves the original result intact.

The studies below are optional. Store aggregate results here, never handles, titles or labels per account.

## Reproducible quiz baseline

Run `node stats/github-tune/sim.cjs` from the repository root. It uses the local quiz and the same 500 seeds per job at each bias. Run `node --test stats/github-tune/test.cjs` for synthetic scorer and X calibration checks. Neither command uses a network or requires a key.

With the [e81f972 quiz](https://github.com/yrechtman/onlyfourjobs/blob/e81f9728deb9aecf1346d84e631e4c3536e23219/prototype/game.js), the fixed-seed simulation gives these counts. The last column shows the older method for comparison.

| Bias | Runs | Smooth | Correct quiz verdict | Correct if forced into one of four jobs |
|---|---:|---:|---:|---:|
| 0.3 | 2,000 | 231 | 1,269 (63.45%) | 1,364 (68.20%) |
| 0.5 | 2,000 | 72 | 1,731 (86.55%) | 1,764 (88.20%) |

These are simulated quiz results. There are no new model results or player labels. The simulation, comparison and tuning logs identify the exact game and simulator files by SHA-256. To repeat this quiz version, set `GAME_SHA256=dc9539c931e1a51c242514b053f0ec6a6eca85b2c77ad86ec781e29a6a19682f` before running the commands. A mismatch stops the run before scoring. Rebuild the paired baseline and all candidate scores together after a change.

## Optional paired research

From the repository root, run `node stats/github-tune/paired.cjs stats/github-tune/data/holdout.json`. This dry run validates every row, reports the quiz baseline and prints a call count. The ignored file must contain a JSON array of objects with exactly `label`, `github` and `x`. Use a hand-assigned job ID and the two numeric `read` objects from [the profile contract](../docs/x-integration.md). See [the synthetic test](github-tune/paired-test.cjs) for an example. Keep real cases out of Git. Never use names, titles, post text or quiz-derived labels.

For a future study, freeze the scorer and the order of independently labeled profiles. Each profile gets the same three simulated quizzes across quiz alone, quiz with GitHub, quiz with X and quiz with both. The report fingerprints the fixture, scorer, prompt, game and simulation. Only the explicit `--paid` option runs the checked-out production scorer through the gateway. This uses nine calls per profile and shares the tuning budget. Use the same revision for all four comparisons.

Read the paired correct counts, helped and harmed cases, per-job recall, Smooth rate and failures for each combination. A fallback keeps its quiz verdict in the denominator. Treat an outage or missing job coverage as inconclusive. The three plays per person share a label. Report the number of independent people alongside the number of plays. This check measures active accounts. Use separate fixtures to examine quiet accounts and opt-outs.

## Optional paid experiments

Run the following experiments from [`stats/github-tune/`](github-tune/). It needs `gh` (search API only: commits, issues, repositories, users) and gateway access through `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN`. On Node 22.21 or newer behind a proxy, add `NODE_USE_ENV_PROXY=1`. Collected data goes to `stats/github-tune/data/`, which is ignored.

1. `node sample.cjs`: candidate accounts by bio keyword (the weak label). Accounts matching two labels are dropped.
2. `node collect.cjs`: 90 days of commits, PRs and issues, 30 days of reviews and comments, and recently pushed repos, from search only. Stops at 16 active accounts per label.
3. `node extract.cjs`: checklist scores from titles and repo descriptions (Gemini 2.5 Flash-Lite).
4. `node compare.cjs`: signal check and scorer comparison on the dev split.
5. `node tune.cjs <scorer> <reviewer> <rounds>`: the reviewer loop. `GH_INPUT=raw` sends titles and repo descriptions instead of the checklist.

Cases pair each account with three simulated quiz runs for its label (bias 0.3 twice, 0.5 once) using the repo's biased-player simulation. Splits are by account, two thirds dev and one third test. Both the model comparison and reviewer use dev accounts only. Freeze the account list and extractor output before comparing runs. The starting prompt competes on dev. A change needs two more correct cases, no more than two percentage points of lost recall on any job and no increase in failures. The loop uses exact counts and stops after three consecutive rejections. Only the final prompt is scored on the held-out accounts, once against their paired quiz verdicts.

The quiz baseline and fallbacks keep Smooth. The game resolves ties and combined Smooth from the original simulated answers and timing. The production guard protects a named quiz winner with a lead of at least four raw points. A Smooth quiz can move even with that gap. An invalid response, a lost clear lead or a request failure falls back to the actual quiz result. Logs count each separately. In the GitHub-only comparison a tie or failure yields no prediction. The X `--whole` calibration separately credits explicit `unclear` responses and counts rejected replies as invalid.

## 2026-12-16 · Historical first run

**Limitations.** These numbers predate the scoring fixes and the quiz rebalance. The original run replaced Smooth with the leading job, accepted incomplete and out-of-range replies, and allowed a ten-point recall loss per job. The large-model signal check included test accounts. The checklist row scored the same unchanged prompt twice, producing the two different test percentages shown below. The historical 70% tie cannot establish parity with the quiz. The playtest uses the behavior checks above.

**Sample.** 277 candidates from 24 bio keywords. 64 active accounts (16 per label) and 21 quiet ones. 192 cases: 132 dev, 60 test. Labels: `"site reliability"`, SRE, platform, DevOps, infra and security engineers as SRE. Indie hackers, building in public, hackathons and prototyping as Slop Cannon. CTOs, engineering managers, VPs and heads of engineering, principal engineers and tech leads as Adult. Developer advocates, devrel, community managers, evangelists and solutions engineers as Hot Person.

**Is there signal in GitHub?** Claude Opus 5.5 reading raw titles, repo descriptions and counts, GitHub only: 42% against 25% chance. Almost all of it is Slop Cannon (15 of 16 right) and some Hot Person (6 of 16). It called 12 of 16 Adults Slop Cannon and got 0 right. The four cheap scorers, reading the checklist instead of raw titles, were at chance (25 to 27%). The checklist step loses what little signal exists.

**Quiet accounts by label.** SRE 7 of 23, Slop 5 of 21, Adult 4 of 20, Hot 5 of 21. No support here for "a quiet GitHub means Hot Person or Adult". The sample was found on GitHub, so this can't test opting out.

**Scorer comparison, starting prompt, dev split (quiz alone 69.7%).**

| Scorer | Quiz + GitHub | Helped | Harmed | Changed the type |
|---|---:|---:|---:|---:|
| openai/gpt-4.1-nano | 38.6% | 8 | 49 | 74 |
| anthropic/claude-haiku-4.5 | 56.8% | 10 | 27 | 51 |
| google/gemini-2.5-flash-lite | 59.1% | 5 | 19 | 31 |
| deepseek/deepseek-v4-flash | 67.4% | 1 | 4 | 8 |

**Tuning (DeepSeek V4 Flash scorer, Claude Opus 5.5 reviewer).**

| Input | Rounds | Kept | Dev | Test: quiz alone | Test: starting prompt | Test: tuned |
|---|---:|---:|---:|---:|---:|---:|
| Checklist | 3 | 0 | 68.2% | 70.0% | 63.3% | 65.0% |
| Raw titles | 4 | 1 | 69.7% | 70.0% | 71.7% | 70.0% |

The one kept change: "If the quiz lead is 4 or more, the quiz leader stays on top." Every other proposal tried to read routine engineering more carefully and made things worse or no better. `prompts/raw-v1.txt` is the kept version. A production version (`profile-v1`, adapted to the live source contract) was merged behind the disabled profile flag in [#29](https://github.com/yrechtman/onlyfourjobs/pull/29).

**Spend.** $1.65 across 2,275 gateway calls: $0.71 Opus reviewing, $0.40 Opus signal check, $0.27 DeepSeek scoring, $0.19 Haiku comparison, the rest under $0.02 each.

**Playtest decision.** The game can proceed to private testing without a labeling task. The benefit of GitHub remains an open question. If players opt in to share feedback later, use it to look for examples that fell flat.
