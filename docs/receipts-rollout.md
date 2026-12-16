# One profile: rollout

Operations for the combined quiz + GitHub + X result in [the brief](receipts-profile.md). The build is **off by default**. Turn it on only after the scorer beats the quiz alone on a held-out set. The first run didn't: see [the tuning log](../stats/github-prompt-log.md).

What's built, behind `PROFILE=1` in a production build (the flag also needs the web build and analytics, like `X_PILOT`):

- `prototype/profile.js` maps GitHub and X onto the source contract in `docs/x-integration.md` and calls `/api/profile`.
- `api/profile.js` and `stats/profile-model.cjs`: one DeepSeek V4 Flash call, temperature 0, numbers and states only, strict validation, quiz fallback. Prompt version `profile-v1`.
- Guards from #37: the endpoint refuses unless `PROFILE=1`, production and a database are all set, so open tabs stop when the flag goes off. If the quiz leads by four or more raw points, a response that flips, ties or flattens the leader is discarded whole and the quiz result stands. A Smooth quiz has no single leader to protect, so receipts can still move it.
- `game.result(answers, signals, combined)` recomputes type, runner-up, blend, receipts and match from the combined scores, and keeps the quiz-only result. Without scores it returns exactly today's result.
- All of it lives in `prototype/profile.js`. `quiz.js` and `results.js` only call it through a few one-line hooks, so the flag adds almost nothing to the files other work touches.
- No GitHub, X or Reference check card. The sources are woven into cards 2, 3 and 5. One receipts button and dialog replace the GitHub and X links. The intro adds "I don't have one" for each field.
- Saved X reads use a separate key (`x2p`) with the flag on, since reads saved before it lack numeric features.

To turn it on:

1. Run `npm run db:init` with the owner connection, then `GRANT EXECUTE ON FUNCTION quiz.reserve_profile_read(text) TO quiz_writer;`. The quota is 12 scoring calls per network per ten minutes and 30,000 a month.
2. Set `PROFILE=1` in Vercel Production and deploy.
3. To stop, remove the flag and redeploy. Without it, nothing calls `/api/profile` and the cards are the regular ones.

Where the build differs from this brief:

- **No source stamp on card 1.** The poster is a pre-rendered image. The stamp is on card 3 instead.
- **X starts at Start, not Friday.** That's the live X pilot's behavior (`docs/x-comparison.md`), kept as is.
- **X features come from the separate extractor.** With `PROFILE=1`, `api/x.js` runs `extractSignals` from `stats/x-signals.cjs` on the same scrubbed posts, in parallel with the card, as `docs/x-integration.md` describes. That's one extra model call per X read. Only counts and the four axes reach the browser. Taste and the rubric stay server-side. If extraction fails, X contributes counts only and the card is untouched.
- **Analytics unchanged.** Snapshots still record the quiz only. Logging the final result, source states and prompt version waits for rollout, per the handoff. No disclosure copy.
- **Smooth on combined scores is untuned:** floor 5, spread 1. It needs real data.
- **The GitHub and X dialogs keep their bonus-card copy.** The receipts dialog opens them for entry.
