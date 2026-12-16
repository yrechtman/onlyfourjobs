# Only Four Jobs

A mobile personality test for people who work in startups. Based on [There will only be four jobs](https://99d.substack.com/p/there-will-only-be-four-jobs) and [Arvid Picciani’s follow-up](https://exys.org/post/2026-12-12-there-are-only-4-jobs).

![All four Poster verdicts](design/archetypes.png)

## Play the quiz

Run with Node.js 22 or newer.

```sh
npm ci
npm run build
npm test
```

Open `dist/quiz.html` in a browser. The single file includes all four portraits, fonts, questions, and result cards. It works offline. Answers stay in memory and reset on reload. The [source page](prototype/quiz.html) runs with text-only results before a build.

**Launch Week** follows Max, Jo and a new hire named Priya from Monday’s accidental launch announcement to Friday at 6 pm. The 13 decisions include three group chats, four swipeable confessions, a DM inbox, a calendar, a laptop screen, a performance review and two dilemmas. Monday changes Tuesday’s crisis and Wednesday’s lead. Jo's final message remembers how you handled Tuesday.

Tap a meeting or drag it to the trash. Swipe a confession left for Not me or right for Guilty. On a keyboard use 1–4 to answer, Backspace to undo, and the left and right arrows for confessions, dilemmas and results. Chat nudges have no effect on scores.

Swipe through four 1080 × 1350 cards. The poster gives your job. The tell quotes an answer you picked. The split names the combination of your two leading styles and shows your star plot. The blind spot comes from your review. Choose **Why this result?** for all 13 decisions and their signed points. Save the current PNG or share it through the browser’s native share sheet when supported.

## Scoring

[Questions and scoring](prototype/game.js), [interactions](prototype/quiz.js) and [card rendering](prototype/results.js) are separate. Some answers score two styles. Guilty adds two points, Not me subtracts one, and canceling a meeting subtracts two from its style. Friday pits your two leading styles against each other and gives the chosen one three points. Ties favor the latest direct positive choice. Neither a confession nor a canceled meeting breaks a tie.

The four axes stay fixed across players. Each radius is relative to the highest score, with negative scores plotted at the center. The labels retain the actual scores. The 12 ordered pairs have distinct names and one-liners. Smooth overrides the pair when all four scores are at least 2 and their spread is 7 or less. Its cover combines all four portraits in grayscale.

## Balance checks

The tests enumerate 1,048,576 paths, check all six finals and five results, and verify that no single earlier answer guarantees a verdict. A separate seeded simulation plays 20,000 runs per style. On half of decisions the player favors that style, when available. On the rest they pick uniformly at random. Favoring a style means admitting its confession, denying the others, and sparing its meeting. The test prints a confusion matrix with intended styles in rows and actual results in columns.

These are synthetic checks. The next step is a playtest with about ten people to check pacing and how often the results feel right. The quiz has no account connections or analytics.

## Earlier visual studies

Open `dist/index.html` in a browser. On desktop the three designs advance together. On mobile, use the tabs to switch styles and swipe to change cards. The gallery works offline. Each downloadable PNG is 1080 × 1350.

## Archetype colors

[The palette](design/archetypes.json) assigns red to Hot Person, acid green to Slop Cannon, electric blue to SRE and gold to Adult. The build writes four full-size PNGs to `dist/jobs/` and a comparison sheet to `dist/archetypes.png`.

## Design studies

![Three treatments for a fictional Hot Person result](design/covers.png)

- **Quarterly** pairs a magazine masthead with an illustrated object for each job.
- **Signal** gives the quiz, X and GitHub readings their own geometric forms.
- **Poster** uses bold type and a two-color illustration that reads at feed size.

Each set follows the same fictional person across a verdict, a revealing quiz response, a comparison of three identities and a blind spot. The quiz and gallery are separate prototypes. No personal account data is included.

The artwork is generated in `design/cards.cjs`. The build converts type to vector outlines and renders the PNGs locally. Fonts are distributed by Fontsource under their respective licenses.

## Hot Person cover study

[Compare both portraits](design/hot-person.png). The red cover is in the gallery. The earlier blue Signal × Poster experiment is archived in `dist/signal-poster.png`. Both use the same type and dimensions. The source illustrations and [generation prompts](design/art/prompts.md) are in `design/art`.

## Character studies

The original red Hot Person sets the print style for the series. Each portrait uses a tight crop, a solid background and a few tapered strokes to define the faces.

Each poster pairs a woman and a man so the job belongs to either of them. Give every pair a moment someone would be proud to recognize in themselves. Hot Person has chemistry. One Slop Cannon is still typing when the other has the next idea. The bleary-eyed SREs sip coffee side by side. One Adult raises an eyebrow at the viewer while the other pinches the bridge of his nose, fitness tracker in view.

The alternate one-person Slop Cannon is rendered to `dist/slop-cannon-solo.png`. Compare it with the current pair in `dist/slop-cannon-study.png`.
