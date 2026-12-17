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

For hosting, serve **`dist/web/`** as the site root. The homepage points X and Open Graph at a single content-hashed 1200 × 630 PNG so Messages shows one image. For chat, [onlyfourjobs.com/play](https://onlyfourjobs.com/play) opens the same quiz with its own canonical URL and a 1120 × 720 preview. Vercel serves `play.html` at that path without redirecting. The build keeps `/og.png` and `/og-square.png` available for existing links. [design/brand.cjs](design/brand.cjs) draws the preview images and the four-pointed star icons, including `/favicon.ico`. For a local preview, run `python3 -m http.server 8080 --directory dist/web` and open [localhost](http://localhost:8080/). Configure the host to compress HTML, revalidate the HTML on repeat visits and cache hashed assets for a year. No account or server-side application is needed.

**The first screen** opens on Monday’s group chat. Pick a reply to start and set up Tuesday’s crisis. Reading the opener takes as long as you like and has no effect on the speed or nudge score. In the hosted quiz, **Make your agent do it** sits above the first message. Copying the prompt leaves the quiz unstarted. The original post and quiz link sit below the replies.

**What you do** appears only in the hosted quiz. Jo asks after the three Monday decisions, before Tuesday’s crisis. The job, X and GitHub fields appear together and each is optional. **Continue** submits only the fields you filled in. **Skip** discards all three. Leaving the job blank uses the hand-written Classified jokes and skips the job lookup.

Submitting a job sends just that line to `/api/work`, which returns an AI read: a short label like "Enterprise Sales", a closed-set field for stats, a punchline for each job, a line for Jo at 6 pm and a brief in The Launch Wire. Cards 2 and 5 add the label to your job, and the punchline replaces the experiment on the blind-spot card. The server strips common contact details before inference. Quiz stats keep only a job category or the skip choice, never the text or punchline. If the AI is unavailable, the results are the regular ones. Going back keeps your answer. Retaking the quiz clears it. Scoring never uses it.

**Optional GitHub comparison** works from the work question and results. A username or profile URL unlocks a comparison card. The solid shape is the quiz and the dashed one is GitHub. Each is relative to its own strongest score. Open **See evidence** to inspect the two readings and follow the source links. Replay clears the comparison. A handle does not verify ownership.

- **What you work on** comes from up to 14 authored commits on default branches, four PRs and two issues from the previous 90 days. Conventional-commit labels like `fix(scope):` and trailing PR numbers are stripped, since coding agents put them on everything. The browser sends filtered titles, relative timing and numbered projects. Gemini 2.5 Flash-Lite assesses the titles alone and picks two from that list to support its read. A routine bug fix is weak evidence for any job, including SRE.
- **How you work** measures where the work goes, not how much of it there is. Pushes and bursts count toward nothing, because with coding agents everyone pushes in bursts. The signals: commits spread across many repos or new repos created (Slop Cannon), returning to the same repo on many days, closed issues and releases (SRE), PR reviews (Adult), and comments, especially in repos you don't ship to (Hot Person). Each habit is weighted by its share of public activity. Activity uses up to 100 [public events](https://docs.github.com/en/rest/activity/events#list-public-events-for-a-user) from 30 days and up to 50 authored commits from 90 days. Only integer counts leave the browser, and the server scores them with the same rules. GPT-4.1 nano combines the work summary and the strongest habit for the caption. It cannot change the score. Habits contribute up to 60% of the GitHub score. Without a distinctive habit the subject supplies the score. This is a playful interpretation of public signals. Private work, squashed commits and automation can all skew it.
- No quiz answers, source URLs, raw code or profile fields enter the model requests. Titles can still identify a project. Source links stay off the shared PNG. Once a GitHub or X read works, the player's handle (X first, else GitHub) replaces the page counter on all of their cards, so a shared PNG says whose it is. A failed or missing lookup never prints a handle. With combined scoring enabled, supported profiles can change the displayed job. Private analytics retain both the initial quiz verdict and the job shown. With insufficient titles, [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api), or an unavailable model, the card labels the habit scoring alone **Counts only**. Items count measured events and authored commits. A push and its commits can both appear. Active days and repos count once across both samples. Fewer than three public actions and commits get **In stealth**.

The browser caches completed reads under a hashed handle so a replay can skip another lookup. It keeps them for a day for a GitHub AI read, an hour for counts-only or In stealth, and a week for X. Failed lookups and X fallback cards aren't kept. GitHub source URLs and titles stay out of the cache. Removing a result deletes its saved copy. Replays can reuse a saved result when the same handle is entered again. The production endpoint uses Vercel OIDC and a [separate rate limiter](stats/README.md). Local static builds fall back to counts. [X comparison pilot and activation](docs/x-comparison.md). [Integration handoff for scoring and the five cards](docs/x-integration.md) · [X prompt experiments](stats/x-prompt-log.md) · [GitHub and combined-scorer experiments](stats/github-prompt-log.md). The combined result is built behind a flag, off by default: [rollout](docs/receipts-rollout.md).

**Private analytics** are optional. The Vercel production build uses a server-only Neon writer. Run `npm run roundup` to search submitted X and GitHub handles, export a filtered player list, and see results, referral traffic, creator clicks and agent submissions. Handles are self-reported. Run `npm run pulse` for an aggregate HTML dashboard with usage, production checks and AI request limits. Run `npm run stats` for daily completion rates, result mixes, answer choices, timed rounds, replays and card exports. [Setup and metric definitions](stats/README.md) cover reporting, privacy and testing.

The web build loads small WebP portraits on phones. It prepares the winning cover during the Friday wrap-up and renders other cards on demand. Downloads and native file shares still use 1080 × 1350 PNGs. The tests cap the compressed page and all fonts together at 250 KiB.

For offline play, open `dist/quiz.html` in a browser. The single file includes all four portraits, fonts, questions, and result cards. It works offline. Answers stay in memory and reset on reload. The [source page](prototype/quiz.html) runs with text-only results before a build.

**Retake quiz** opens the current quiz at [the start](https://onlyfourjobs.com/play?via=replay) with a fresh play ID, empty profiles and a new work question. The new choices determine the result. Reconnecting the same handles can reuse cached source reads. Offline copies restart in place. Agent decks link to the quiz alongside the agent prompt.

**Launch Week** follows Max, Jo and a new hire named Priya from Monday’s accidental launch announcement to Friday at 6 pm. The 14 rounds mix group chats, a Hacker News dilemma, four swipeable confessions, a calendar, a six-pair speed round, a laptop check, a performance review, a final dilemma and a launch party with 200 RSVPs and eight guests. Monday changes Tuesday’s crisis, Wednesday’s lead, the 6 pm callback and the headline.

Only three rounds offer one answer per job: Monday’s opener, the calendar and the review. Everything else is two choices or hides its split. The laptop shows the screens of your current second and third jobs, so it settles your blend. The final pits your top two.

Tap a meeting or drag it to the trash. Swipe a confession left for Not me or right for Guilty. The first speed pair waits for you. The next five get four seconds each. On Friday, text everyone you know or move to a smaller room. Each fix creates the next problem. Three untimed decisions lead to eight different endings, each with its own group chat reaction and news story. Back undoes one decision at a time. On a keyboard use 1–5 to answer, Backspace to undo, and the left and right arrows for confessions, the speed round, the final and results.

After launch, Jo hands you a retro award built from your week, then The Launch Wire runs its headline. The result opens on one shareable poster. Its punchline comes from the player’s choices, including the party ending. With optional profiles, the hosted quiz can replace that line with a joke about the player's public work or posts. The browser selects observations that agree with the final job. Smooth can draw on multiple roles. One [caption request](stats/portrait-model.cjs) sends the job and up to three paraphrases (one GitHub summary and/or two X examples) through Vercel AI Gateway. Gemini 3.8 Flash looks for a repeated behavior or a telling anecdote. The server checks a supporting phrase against the supplied evidence and checks that the joke uses a distinctive word from it. Gemini 3.1 Flash-Lite can then veto a misleading draft. Both steps share eight seconds. See the [blind comparison](stats/portrait-eval/README.md). The request omits handles, source titles, raw posts, work entries and quiz answers. Paraphrases can still identify a project. The caption never affects scoring. The quiz keeps it in memory for the current result and uses the answer-based caption for thin, slow or failed reads. The endpoint shares the monthly profile budget and has its own short-term network limit. Swipe the poster or use the arrows or page markers to browse the deck. **Why this result?** opens on the same two-part joke as card two. For card two, the browser offers up to five headlines supported by pairs of decisions from this run. A local match can immediately connect one of them to a detail from a public observation. Two writers work in parallel on the same observations, one starting with a real anecdote and one imagining what the player would do next. Each draft must cite a matching phrase. An editor chooses a pair that shows a common habit or a telling contrast, or rejects both. The browser updates the headline and its punchline together in the PNG and explanation. Until then it keeps the local match or the original quiz joke. Writers have ten seconds, with a 1.5 second grace period for a second draft once one passes validation. Review has five seconds. No extra X lookup is needed. Failure logs identify only the stage and outcome. Scores are under **How it added up**, with the full round history under **Points by answer**. The five core 1080 × 1350 cards show your job, a personality read, your blend with its star plot, your match and a blind spot from your review. Two bonus cards follow. **Under pressure** replays all three party decisions with a punchline about how the night ended. **Cofounder wanted** turns your blend into a classified ad. **Reference check** appears with at least one supported X or GitHub read, ahead of the individual comparisons. [Card logic and agent handoff](docs/output-cards.md). On iPhone, Save opens the share sheet with just the image, so “Save Image” puts it in Photos. Card 4 is **the match**: a pop-culture character in your own type. The match starts with cosine similarity over the four axes. For close calls, one characteristic choice adds 0.015 to the similarity and a pair adds 0.06. The same answers and scores always give the same match, without changing the job or blend. The character is shown as a black-and-white portrait in a frame of their lead job’s color, with their tagline and star plot beside it and the three closest others from the same type as tiles below. **Why this result?** lists everyone else in the type. The cast is 57 characters on screen (6 more are held back until they have a photo) across 13 types (12 blends plus Smooth), drawn from Sex and the City, It’s Always Sunny, 30 Rock, Arrested Development, Margin Call, Inception, Ocean’s Eleven, The Lord of the Rings, the 1990s Justice League cartoon, the original Star Wars trilogy, Archer, The Sopranos and The Ringer. Photos live in `design/art/comps` with their sources in `sources.json` and face positions in `focus.json`; held-back characters keep a drawn object as a fallback. Each card is pre-rendered by `design/match.cjs`, and the hosted build fetches only the player’s.

## Agent mode

**Make your agent do it** copies the full prompt in one tap from the opening chat, every round, the ending and the results. Paste it into the agent you work with. No setup or handles are required. The quiz pauses while the confirmation is open, including the clock in the speed round. Closing it returns you to the same screen. If the clipboard is blocked, the prompt is selected for manual copying.

Both the pasted prompt and MCP quiz ask the agent to identify the player's GitHub and X handles automatically using existing context and connected accounts. The prompt includes valid profile links entered for this play, even while a lookup is pending. It leaves out the work description and partial answers. The agent answers as the player and adds each known handle to the first link after `#`. It skips uncertain accounts and never needs to ask for input. A shared agent deck always copies a fresh prompt without the original player's details.

Opening that first link clears the fragment from the address bar and runs the quiz’s public profile readers in parallel. The same caches, X pilot limit, combined scoring and caption writers apply. One available account can contribute on its own. If neither can contribute, the quiz answers still produce the full deck. After a successful read, the site replaces the URL with a replayable result containing the scores, weights and selected public copy. Share that finished URL. It leaves out the handle fields and raw activity, and viewing it or downloading cards makes no further profile requests.

Open the returned link to see six downloadable cards, the four scores and the choices behind them. The [setup page](https://onlyfourjobs.com/agent) also has the prompt, a one-run Claude Code command and instructions for connecting to `https://onlyfourjobs.com/mcp`. See the [design notes](docs/agent-mode.md).

The agent can write a one-liner for the cover and link previews. It starts with “They” or “We” and describes something the agent actually saw. Without a specific example, the cover uses the quiz punchline without quotation marks. Versions before the launch party keep their original job captions. Existing “You” lines still work. Check it before sharing. Anyone with the link can recover every answer, including the confessions. Sharing the PNG file alone shows only the card. We log the job and agent type for usage counts.

## Scoring

[Questions and scoring](prototype/game.js), [interactions](prototype/quiz.js) and [card rendering](prototype/results.js) are separate. The opening reply, review and final each add three points. Tuesday’s crisis and Wednesday’s deal split three points across two jobs. Guilty adds three points, Not me subtracts one, and canceling a meeting subtracts two. Reactions give one point to each of two jobs. The laptop gives one. Speed picks add one each, capped at two per job. The first two party choices are worth one point each. The last is worth two. Ties favor the latest deliberate positive choice.

The [evidence selector](prototype/evidence.js) ranks pairs of decisions for the second card. A supported X or GitHub reading can change the examples and add a labeled observation. It has no effect on points, the star plot, or the job. See [the scoring notes](docs/output-cards.md) for the distinction and versioning.

How people play also counts. A median answer time under 2.5 seconds adds a point to Slop Cannon. Over 7 seconds, or letting Max say “hello??” twice, adds one to Adult. Going back twice or more adds one to SRE. The breakdown shows these as “How you played”.

The four axes stay fixed across players. Each radius is relative to the highest score, with negative scores plotted at the center. In quiz v7, Smooth requires all four scores to be at least 4, the highest and lowest to be within 4 points, and the top two to be within 2. Previously shared decks and v6 telemetry retain the old 7-point range. Combined quiz and profile scores still require at least 5 on every axis and at most 1 point between highest and lowest on the 0–10 scale.

## Balance checks

The tests walk all 65,536 combinations of the regular rounds, rotate through five speed-round patterns and try eight party endings at each leaf, for 524,288 results. They check all six finals and five results, and verify that no single earlier answer guarantees a verdict. A seeded simulation plays 20,000 runs per job, favoring that job on half of decisions. In v7 the intended job won 86.4% of these runs and Smooth appeared in 0.625%. The v6 rule produced 4.3% Smooth in this strongly biased sample, but classified 21 of 82 settled web plays on December 17 as Smooth before profile adjustments. The v7 rule classified 3 of those same 82 quiz scores as Smooth. These runs check scoring consistency under simulated preferences. They cannot test the effect of wording on real players.

Check new plays separately by quiz version. The initial calibration sample is small and includes replays.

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
