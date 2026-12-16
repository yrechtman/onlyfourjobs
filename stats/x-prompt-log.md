# X prompt experiments

See the [integration handoff](../docs/x-integration.md) for what can feed the scorer. Entries below measure the X reader in isolation. A combined scorer will need its own version and results.

## 2026-12-16 · Editorial taste

**Decision** — Keep the expanded definition experimental. Test curation separately before letting it affect a player's type. In the whole-sample read it absorbed every Slop Cannon lead. A joke that made an idea vivid and a critique of a popular narrative both counted as evidence of audience influence.

**Versions** — Compare Git blobs of `stats/x-thinking.cjs` at `71fe761cbc6c8286e4f2a2980d529a46b6504607` (control at `025b62a`) and `4be0c7f4a906aefb3e559c18ef4cdfeb96a102e8` (editorial taste). The change broadens Hot Person to include selection and framing. Both versions are experimental. The production prompt lives in `stats/x-model.cjs`.

**Paired sample** — 13 accounts, one fetch each, up to 25 recent posts including replies and excluding reposts. 317 posts returned, 309 usable. Each version read the same cleaned sample newest first and oldest first with `--whole`, plus a separate post-by-post assessment in the original order. GPT-4.1, temperature zero for classification. Six assessments per profile, 78 total. No feedback labels in the prompts.

| Whole-sample read | Hot Person | Slop Cannon | SRE | Adult | No call | Same named type in both orders |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Control, newest first | 1 | 3 | 3 | 4 | 2 | 11/13 |
| Taste, newest first | 7 | 0 | 3 | 3 | 0 | 7/13 |
| Control, oldest first | 1 | 4 | 3 | 4 | 1 | — |
| Taste, oldest first | 6 | 0 | 3 | 3 | 1 | — |

Eight of 13 newest-first outcomes changed. One control sample abstained in both directions. Among seven informal reference judgments, agreement went from 6 to 3 newest first and 6 to 5 oldest first. Some judgments motivated this revision, so these are exploratory cases. Exclude them from blind evaluation. The separate post-by-post approach gave Hot Person a sole lead on zero accounts before and one after. It can abstain or split, and its capped evidence scores behave differently.

**Synthetic controls** — Run `node stats/calibrate-x.cjs --whole --reverse` with development gateway access. The control historically matched 47/52 expected labels and 45/52 including evidence. Taste matched 46/52 and 45/52 on those same cases, plus 8/8 new checks (curation, taste, bare preferences, straight news in both orders). Overall 54/60 labels, 53/60 including evidence, zero errors. Review mixed samples, repeated events and citation selection. This command spends model tokens only. It does not fetch the real profiles.

**Evaluation spend** — 13 operator lookups, accounted separately from the 100 player attempts. At the [published rates](https://docs.x.com/x-api/getting-started/pricing) used for this run, 13 user reads and 317 post reads would be $1.715 before any deduplication. Gateway costs reported for the paired profile assessments totaled $0.33029. These figures exclude the synthetic suite, hosting and taxes. They are estimates, not an invoice. Use a separate bounded evaluation budget before any subsequent live sample. Do not call the player endpoint for calibration.

For each future entry record the model version, prompt hash, sample and split, clean baseline, per-role results, abstentions, evidence failures, order sensitivity, cost and keep/revert decision. Store only aggregate results here.

## Separate taste

**16 December 2026 · Decision** — Leave this signal offline. Separating curation preserved the original four-way results. No sample met the threshold for reassessment, so this run cannot establish whether a strong signal improves a verdict. The broad definition continued to absorb all four Slop Cannon leads. Do not treat a lack of examples as negative evidence.

**Paired run** — 15 accounts including the previous 13, fetched once each. Up to 25 recent posts including replies, excluding reposts. 367 returned and 357 usable. All three approaches saw the same sample within each account in both directions. Prior runs retained no post text, so treat this as a fresh comparison. GPT-4.1 at temperature zero, no handles, quiz answers or labels in the model input. The hand judgments are exploratory. No held-out or combined quiz accuracy was measured.

| Newest first | Hot Person | Slop Cannon | SRE | Adult | No call | Same named type in both orders |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 1 | 4 | 4 | 4 | 2 | 13/15 |
| Taste inside Hot Person | 8 | 0 | 3 | 3 | 1 | 10/15 |
| Taste separate | 1 | 4 | 4 | 4 | 2 | 13/15 |

Eight outcomes changed relative to the broad definition. In the original 13 alone, the separate read returned 1 Hot Person, 3 Slop Cannons, 3 SREs, 4 Adults and 2 abstentions. The broad prompt on those same inputs returned 7, 0, 2, 3 and 1 respectively. One original abstention held in both directions. Another changed to Slop Cannon oldest first.

**Procedure** — Use [original, whole and withSelection](x-thinking.cjs) at Git blob `53cb98ff04139ba6ecf4c12b123968b9ea435e66` and [taste and agreement](x-taste.cjs) at `6cdcd50d0ebad3c0736cdc826d7c5b587619e353`. Run `original` and `whole` as controls. Independently nominate selections, verify them against the texts, then intersect forward and reverse citations by position. Keep the original read unless two independent examples appear in both orders. Only then rerun the whole sample with those positions using `withSelection`, renumbering for reverse order. Preserve both outputs. No score bonus or automatic winner.

| Independent evidence | Profiles |
| --- | ---: |
| Two or more picks in common | 0 |
| One pick in common | 4 |
| At least one pick, no overlap | 4 |
| Neither order found a pick | 7 |

One order alone produced two examples for one profile newest first and zero oldest first. Lowering the common threshold to one would admit four isolated observations. The stronger next test is whether seeing the quoted material improves selection judgments without attributing someone else's work to the author.

**Controls** — `node stats/calibrate-taste.cjs` exercises seven synthetic cases in both directions. The first pass failed the invention and repeated-event cases. Adding an independent audit of the nominated texts passed all seven pairs. A repeated event can still yield different citations in each order. It must never earn two examples.

**Evaluation budget** — 15 operator lookups, zero player reservations. Using the previous experiment's rate assumptions, 15 user reads and 367 returned posts would be $1.985 before repeat-read discounts. The gateway reported $0.29165 for the profile assessments. Excludes synthetic cases, hosting and taxes. No profile labels, handles, examples or post IDs in this log.
