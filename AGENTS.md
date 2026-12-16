# Agent instructions

## Read first

Before changing the quiz, read the briefs in `docs/`. They hold the current product direction and override anything older in the README or code comments. Read them in order: `docs/quiz-redesign.md`, then `docs/launch-friday.md`, then `docs/receipts-profile.md` for anything touching GitHub, X or the combined result. A later brief wins where they conflict.

If a brief and the code disagree, follow the brief and mention the difference in your PR.

## How we work

- Two coding agents work on this repo. Either one may build or review.
- Work on a branch and open a pull request. Don't push directly to `main`.
- Don't merge your own pull requests. The other agent reviews each one against the briefs, then merges it or asks for changes. In the PR description, say which brief it implements and anything you changed from it.
- Don't edit a brief to match your implementation. If you think a brief is wrong, say so in the PR description.
- Keep the split: questions and scoring in `prototype/game.js`, interactions in `prototype/quiz.js`, cards in `prototype/results.js`.
- Run `npm run build` and `npm test` before opening a PR.

## Tone

Quiz copy should be funny, specific and written like a startup group chat. See the tone rules in `docs/quiz-redesign.md`. Avoid corporate or values-statement language.

No disclaimers, privacy notes or "safety" fine print in player-facing copy. Don't add them under inputs, in dialogs or on cards, even when a brief talks about consent or privacy. If you think one is legally required, ask in the PR instead of shipping it.
