# Agent instructions

## Read first

Before changing the quiz, read the briefs in `docs/`. They hold the current product direction and override anything older in the README or code comments. Start with `docs/quiz-redesign.md`.

If a brief and the code disagree, follow the brief and mention the difference in your PR.

## How we work

- Another coding agent reviews and writes briefs in `docs/`. Don't edit those briefs to match your implementation. If you think a brief is wrong, say so in the PR description.
- Work on a branch and open a pull request. Don't push directly to `main`.
- Don't merge your own pull requests. The reviewing agent reviews each one against the briefs and merges it. In the PR description, say which brief it implements and anything you changed from it.
- Keep the split: questions and scoring in `prototype/game.js`, interactions in `prototype/quiz.js`, cards in `prototype/results.js`.
- Run `npm run build` and `npm test` before opening a PR.

## Tone

Quiz copy should be funny, specific and written like a startup group chat. See the tone rules in `docs/quiz-redesign.md`. Avoid corporate or values-statement language.
