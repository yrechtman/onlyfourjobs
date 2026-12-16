# One profile: rollout

Operations for the combined quiz + GitHub + X result in [the brief](receipts-profile.md). The build is **off by default**. For private play, use the gameplay checks below. Hand labeling and the [paired comparison](../stats/github-prompt-log.md) are optional research. A gameplay check tests the rules and the experience. It cannot establish whether the combined result is more accurate.

What's built, behind `PROFILE=1` in a production build (the flag also needs the web build and analytics, like `X_PILOT`):

- `prototype/profile.js` maps GitHub and X onto the source contract in `docs/x-integration.md` and calls `/api/profile`.
- `api/profile.js` and `stats/profile-model.cjs`: one DeepSeek V4 Flash call, temperature 0, numbers and states only, strict validation, quiz fallback. Prompt version `profile-v1`.
- Guards from #37: the endpoint refuses unless `PROFILE=1`, production and a database are all set, so open tabs stop when the flag goes off. If the quiz leads by four or more raw points, a response that flips, ties or flattens the leader is discarded whole and the quiz result stands. A Smooth quiz has no single leader to protect, so receipts can still move it.
- `game.result(answers, signals, combined)` recomputes type, runner-up, blend, receipts and match from the combined scores, and keeps the quiz-only result. Without scores it returns exactly today's result.
- The server and browser both use `game.acceptsProfile` to guard the quiz lead. The browser keeps source state in `prototype/profile.js` and refreshes the open explanation alongside the cards.
- No GitHub, X or Reference check card. The sources are woven into cards 2, 3 and 5. One receipts button and dialog replace the GitHub and X links. The intro adds "I don't have one" for each field.
- Saved X reads use a separate key (`x2p`) with the flag on, since reads saved before it lack numeric features.

## Before rollout

Run `npm test` with profiles on and off. The offline `npm run check:profile` in [#38](https://github.com/yrechtman/onlyfourjobs/pull/38) exercises the scoring rules with synthetic replies. Play through a close call and a clear winner on mobile and desktop. Check that the type, examples, explanation and saved card agree.

- Verify that the server rejects profile requests when the flag is off, even from previously open tabs. A named winner with a lead of at least four raw points must stay a unique winner. Reject a reversal, tie for first or change to Smooth and discard its explanations. A quiz that starts Smooth can move.
- Check a skipped field, an explicit opt-out, a quiet account and a failed read separately. Only the middle two supply weak evidence. A successful read supplies numeric features.
- Delay a lookup past the four-second hold. The explanation and the current card must update together, even while the dialog is open. Combined scores and outlines use the same 0–10 scale. The raw quiz ledger stays separate.
- Remove a source during scoring, then simulate an outage. Check for a quiz-only result with no stale stamp, handle, evidence or reasons. Explicit removal and opt-out clear the saved read for that account. Replay clears the session and retains completed reads for reuse.

## Activation and rollback

1. Run `npm run db:init` with the owner connection, then `GRANT EXECUTE ON FUNCTION quiz.reserve_profile_read(text) TO quiz_writer;`. The quota is 12 scoring calls per network per ten minutes and 30,000 a month.
2. Set `PROFILE=1` in Vercel Production and deploy.
3. To stop, remove the flag and redeploy. Verify the regular cards and check that the server rejects a request from an older tab before reserving quota.

Where the build differs from this brief:

- **No source stamp on card 1.** The poster is a pre-rendered image. The stamp is on card 3 instead.
- **X starts at Start, not Friday.** That's the live X pilot's behavior (`docs/x-comparison.md`), kept as is.
- **X features come from the separate extractor.** With `PROFILE=1`, `api/x.js` runs `extractSignals` from `stats/x-signals.cjs` on the same scrubbed posts, in parallel with the card, as `docs/x-integration.md` describes. That's one extra model call per X read. Only counts and the four axes reach the browser. Taste and the rubric stay server-side. If extraction fails, X contributes counts only and the card is untouched.
- **Analytics unchanged.** Snapshots still record the quiz only. Logging the final result, source states and prompt version waits for rollout, per the handoff. No disclosure copy.
- **Smooth on combined scores is untuned:** floor 5, spread 1. It needs real data.
