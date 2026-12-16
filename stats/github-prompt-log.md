# GitHub and combined-scorer prompt experiments

Offline only. Spends gateway tokens and GitHub search quota, never the player endpoints or the X budget. Store aggregate results here, never handles, titles or labels per account.

## How to run

The harness is in [`stats/github-tune/`](github-tune/). It needs `gh` (search API only: commits, issues, repositories, users) and gateway access through `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN`. On Node 22.21 or newer behind a proxy, add `NODE_USE_ENV_PROXY=1`. Collected data goes to `stats/github-tune/data/`, which is ignored.

1. `node sample.cjs`: candidate accounts by bio keyword (the weak label). Accounts matching two labels are dropped.
2. `node collect.cjs`: 90 days of commits, PRs and issues, 30 days of reviews and comments, and recently pushed repos, from search only. Stops at 16 active accounts per label.
3. `node extract.cjs`: checklist scores from titles and repo descriptions (Gemini 2.5 Flash-Lite).
4. `node compare.cjs`: signal check and scorer comparison on the dev split.
5. `node tune.cjs <scorer> <reviewer> <rounds>`: the reviewer loop. `GH_INPUT=raw` sends titles and repo descriptions instead of the checklist.

Cases pair each account with three simulated quiz runs for its label (bias 0.3 twice, 0.5 once) using the repo's biased-player simulation. Splits are by account, two thirds dev and one third test. The reviewer sees dev misses only. A change is kept if dev accuracy rises by at least two cases and no label's accuracy drops by more than 10 points. Three rejections in a row stop the loop.

## 2026-12-16 · First run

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

The one kept change: "If the quiz lead is 4 or more, the quiz leader stays on top." Every other proposal tried to read routine engineering more carefully and made things worse or no better. `prompts/raw-v1.txt` is the kept version. A production version (`profile-v1`, adapted to the live source contract) is parked with the rest of the combined-result build in #29.

**Spend.** $1.65 across 2,275 gateway calls: $0.71 Opus reviewing, $0.40 Opus signal check, $0.27 DeepSeek scoring, $0.19 Haiku comparison, the rest under $0.02 each.

**Decision.** Don't ship the combined scorer yet. With these labels GitHub can't improve on the quiz. It can only avoid hurting it. The live integration (endpoint, X extractor wiring, cards) is parked in #29 until a scorer beats the quiz alone on hand-labeled profiles, per `docs/receipts-profile.md`.

**What would change this.** Bio keywords measure job titles, which the post says are the wrong question. Better ground truth is the next step, in this order: hand labels from people who know the account, then "felt right / felt wrong" from opted-in players. Then retest raw titles against the checklist, and try GitHub features the scorer doesn't see yet, such as review comments' content or which repos people comment in.
