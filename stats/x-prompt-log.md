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
