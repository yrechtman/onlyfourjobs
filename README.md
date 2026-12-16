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

A playthrough has ten rounds. Tap a reply in the group chat, swipe a confession left or right, or rank two choices by tapping them in order. Your first move determines the problem in round five. Your two strongest types determine the final dilemma. Back undoes one pick. On a keyboard, use 1–4 to answer, Backspace to undo, and the left and right arrows for confessions, dilemmas and results.

Swipe through four 1080 × 1350 cards. The first is your poster. The second interprets how you took a reporter’s call and handled the follow-up. The third shows a radar plot and a reading of your leading pair. The last describes a potential blind spot based on your overall style and how you handled a deadline. Choose **Why this result?** for an answer-by-answer breakdown. Save the current PNG or share it through the browser’s native share sheet when supported.

## Scoring

[Questions and scoring](prototype/game.js) are separate from the [interactions](prototype/quiz.js) and [card renderer](prototype/results.js). The quiz asks how you act in a situation shared by all four styles. Taking a reporter’s call can reflect improvisation, rapport, verification or judgment. A chat reply or final choice earns three points for the primary style. In rounds five and nine each reply also gives one point to a second style. Rankings earn three points for first place and one for second. Agreeing to a confession adds two points and disagreeing adds zero. Ties favor the most recent choice in a chat, ranking or final dilemma.

The tests enumerate all 294,912 paths. Each result is equally reachable when every answer is equally likely. This tests the scoring logic. It does not establish how the results are distributed among real people. The radar plot divides each score by the player’s highest score. Its four axes stay in the same positions for every player. The numbers are points on this run, not population percentiles. The quiz has no account connections or analytics.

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
