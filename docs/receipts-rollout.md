# One profile: rollout

Operations for the combined quiz + GitHub + X result in [the brief](receipts-profile.md). The build is **off by default**. For private play, use the gameplay checks below. Hand labeling and the [paired comparison](../stats/github-prompt-log.md) are optional research. A gameplay check tests the rules and the experience. It cannot establish whether the combined result is more accurate.

What's built, behind `PROFILE=1` in a production build (the flag also needs the web build and analytics, like `X_PILOT`):

- `prototype/profile.js` maps GitHub and X onto the source contract in `docs/x-integration.md` and calls `/api/profile`.
- `api/profile.js` and `stats/profile-model.cjs`: one GPT-6 Luna call with a strict response schema for the submitted sources, temperature 0, numbers and states only, strict validation, quiz fallback. Prompt version `profile-v1`.
- Guards from #37: the endpoint refuses unless `PROFILE=1`, production and a database are all set, so open tabs stop when the flag goes off. If the quiz leads by four or more raw points, a response that flips, ties or flattens the leader is discarded whole and the quiz result stands. A Smooth quiz has no single leader to protect, so receipts can still move it.
- `game.result(answers, signals, combined)` recomputes type, runner-up, blend, receipts and match from the combined scores, and keeps the quiz-only result. Without scores it returns exactly today's result.
- The server and browser both use `game.acceptsProfile` to guard the quiz lead. The browser keeps source state in `prototype/profile.js` and refreshes the open explanation alongside the cards.
- No GitHub, X or Reference check card. The sources are woven into cards 2, 3 and 5. One receipts button and dialog replace the GitHub and X links. The intro adds "I don't have one" for each field.
- Saved X reads use a separate key (`x2p`) with the flag on, since reads saved before it lack numeric features.

## Reading the scores

The scorer sees all four raw quiz scores with play adjustments already applied, each available GitHub score (including tenths) and X axis, plus counts and source states. It uses the counts as context when a score is present. The model picks a positive integer weight for each available source. Only accounts with missing vectors get estimated scores. The model cannot replace a measured vector or supply the final score.

The quiz weight starts at 5–10. Measured accounts get 1–10, counts alone 1–3, an explicit opt-out 1–2 and quiet accounts 1. For each job, multiply each source score by its weight, sum and divide by the sum of weights. Round once to the nearest whole score. If a protected leader would be lost, raise the quiz weight until the existing four-point rule passes. Impossible or malformed inputs revert to the quiz. The browser checks the same arithmetic. Percentages are rounded for display and are shown when every weighted input has a column.

A missing score can still leave usable counts. A standalone X verdict is never converted into invented points.

“Why this result?” shows a column for the quiz, each successful read and the final result. The chart uses the same values. The quiz scales down proportionally if the top score exceeds ten and stops at zero. The original quiz ledger appears below. A quiet account or explicit opt-out can supply context without getting a made-up score column. Skips and failures add no evidence. A failed blend can be retried from this dialog without another account lookup.

## Before rollout

Run `npm test` with profiles on and off. The offline `npm run check:profile` exercises the scoring rules with synthetic replies. Play through a close call and a clear winner on mobile and desktop. Check that the type, examples, explanation and saved card agree.

- Verify that the server rejects profile requests when the flag is off, even from previously open tabs. A named winner with a lead of at least four raw points must stay a unique winner. Reject a reversal, tie for first or change to Smooth and discard its explanations. A quiz that starts Smooth can move.
- Check a skipped field, an explicit opt-out, a quiet account and a failed read separately. Only the middle two supply weak evidence. A successful read supplies numeric features.
- Delay a lookup past the four-second hold. The explanation and the current card must update together, even while the dialog is open. Combined scores and outlines use the same 0–10 scale. The raw quiz ledger stays separate.
- Remove a source during scoring, then simulate an outage. Check for a quiz-only result with no stale stamp, handle, evidence or reasons. Explicit removal and opt-out clear the saved read for that account. Replay clears the session and retains completed reads for reuse.

## Activation and rollback

1. On an existing quiz database, run `node --env-file-if-exists=.env.local stats/init-profile.cjs` with the owner’s `DATABASE_URL_UNPOOLED`. This installs only the profile quota and its function grant, preserving existing counters. The quota is 12 scoring calls per network per ten minutes and 60,000 a month shared with portrait and read copy.
2. Set `PROFILE=1` in Vercel Production and deploy.
3. To stop, remove the flag and redeploy. Verify the regular cards and check that the server rejects a request from an older tab before reserving quota.

Where the build differs from this brief:

- **No source stamp on card 1.** The poster is a pre-rendered image. The stamp is on card 3 instead.
- **X starts at Start, not Friday.** That's the live X pilot's behavior (`docs/x-comparison.md`), kept as is.
- **X features come from the separate extractor.** With `PROFILE=1`, `api/x.js` runs `extractSignals` from `stats/x-signals.cjs` on the same scrubbed posts, in parallel with the card, as `docs/x-integration.md` describes. That's one extra model call per X read. Only counts and the four axes reach the browser. Taste and the rubric stay server-side. If extraction fails, X contributes counts only and the card is untouched.
- **Analytics unchanged.** Snapshots still record the quiz only. Logging the final result, source states and prompt version waits for rollout, per the handoff. No disclosure copy.
- **Smooth on combined scores is untuned:** floor 5, spread 1. It needs real data.
