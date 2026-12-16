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

For hosting, serve **`dist/web/`** as the site root. The build also writes `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (a four-pointed star, one point per job) and a 1200 × 630 `og.png` link preview (a star plot and "There are only four jobs."), all drawn from the four job colors in [design/brand.cjs](design/brand.cjs). The preview tags point at `https://onlyfourjobs.com/og.png`. It contains the quiz and its content-hashed assets. For a local preview, run `python3 -m http.server 8080 --directory dist/web` and open [localhost](http://localhost:8080/). Configure the host to compress HTML, revalidate the HTML on repeat visits and cache hashed assets for a year. No account or server-side application is needed.

**Optional GitHub comparison** is available on the first question and at results on the hosted site. Enter a username or GitHub profile URL for a fifth, shareable card. The browser makes one credential-free request for [up to 100 public events from the past 30 days](https://docs.github.com/en/rest/activity/events#list-public-events-for-a-user). No account verification or sign-in. The username and activity stay out of quiz analytics and the username stays off the PNG. Remove the comparison or replay to clear it.

The comparison is a playful guess. Pushes and opened pull requests suggest Slop Cannon, closed issues suggest SRE, reviews suggest Adult, and comments suggest Hot Person. A tie gets Smooth. Fewer than three relevant actions get “In stealth.” The quiz score is independent. A [shared network rate limit](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) or a quiet public profile can limit the comparison. [X comparison proposal and cost model](docs/x-comparison.md).

**Private analytics** are optional. The Vercel production build uses a server-only Neon writer. Run `npm run stats` for daily completion rates, result mixes, answer choices, timed rounds, replays and card exports. [Setup and metric definitions](stats/README.md) cover reporting, privacy and testing.

The web build loads small WebP portraits on phones. It prepares the winning cover during the Friday wrap-up and renders other cards on demand or while the browser is idle. Downloads and native file shares still use 1080 × 1350 PNGs. The tests cap the compressed page and all fonts together at 250 KiB.

For offline play, open `dist/quiz.html` in a browser. The single file includes all four portraits, fonts, questions, and result cards. It works offline. Answers stay in memory and reset on reload. The [source page](prototype/quiz.html) runs with text-only results before a build.

**Launch Week** follows Max, Jo and a new hire named Priya from Monday’s accidental launch announcement to Friday at 6 pm. The 14 rounds mix group chats, emoji reactions, four swipeable confessions, a calendar, a six-pair speed round, a laptop check, a performance review, a final dilemma and a 25-second launch email. Monday changes Tuesday’s crisis, Wednesday’s lead, the 6 pm callback and the headline.

Only three rounds offer one answer per job: Monday’s opener, the calendar and the review. Everything else is two choices or hides its split. The laptop shows the screens of your current second and third jobs, so it settles your blend. The final pits your top two.

Tap a meeting or drag it to the trash. Swipe a confession left for Not me or right for Guilty. Both timed rounds open with a short briefing and an example, and the clock starts only when you tap I’m ready. In the speed round each pair disappears after 4 seconds. On Friday the launch email goes to 4,812 customers in 25 seconds. Tap a typo to fix it, a risky claim to cut it, a suggestion to add it, or Send. Nothing is labeled. Fixes count toward SRE, cuts toward Adult, personal lines toward Hot Person, and extras or sending toward Slop Cannon. Suggestions sit above the draft and Send sits in its header, so nothing you might tap moves. If time runs out, Max sends it. On a keyboard use 1–5 to answer, Backspace to undo, and the left and right arrows for confessions, the speed round, the final and results.

After launch, Jo hands you a retro award built from your week, then The Launch Wire runs its headline. Swipe through four 1080 × 1350 cards: your job, a personality read backed by your choices, your blend with its star plot, and a roast from your review. The star plot card also names the pop-culture character whose shape is closest to yours (cosine similarity over the four axes): all four women of Sex and the City, plus Ted Lasso, Olivia Pope, Monica Geller, Hermione Granger, Q, Tony Stark, Ms. Frizzle, Miranda Priestly and Leslie Knope. Their outline is dashed behind yours. Choose **Why this result?** for every round and its points.

## Scoring

[Questions and scoring](prototype/game.js), [interactions](prototype/quiz.js) and [card rendering](prototype/results.js) are separate. Most answers score two jobs. Guilty adds two points, Not me subtracts one, and canceling a meeting subtracts two. Each speed-round pick adds one point. The final adds three. In the launch email each job earns up to three points for its edits, plus one for the first thing you touched. Send counts as a Slop Cannon edit. Ties favor the latest deliberate positive choice.

How people play also counts, without telling them. A median answer time under 2.5 seconds adds a point to Slop Cannon. Over 7 seconds, or letting Max say “hello??” twice, adds one to Adult. Going back twice or more adds one to SRE. The breakdown shows these as “How you played”.

The four axes stay fixed across players. Each radius is relative to the highest score, with negative scores plotted at the center. Smooth overrides the pair when all four scores are at least 4 and their spread is 7 or less.

## Balance checks

The tests walk all 65,536 combinations of the regular rounds, rotate through five speed-round patterns and try five launch patterns at each leaf, for 327,680 results. They check all six finals and five results, and verify that no single earlier answer guarantees a verdict. A seeded simulation plays 20,000 runs per job, favoring that job on half of decisions. Players get their own job 84–88% of the time. Smooth appears in about 4% of runs.

These are synthetic checks. The next step is a playtest with about ten people to check pacing and how often the results feel right.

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
