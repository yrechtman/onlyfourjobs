# Only Four Jobs

A mobile personality test for people who work in startups. Based on [There will only be four jobs](https://99d.substack.com/p/there-will-only-be-four-jobs) and [Arvid Picciani’s follow-up](https://exys.org/post/2026-12-12-there-are-only-4-jobs).

![Three treatments for a fictional Hot Person result](design/covers.png)

## Try the prototypes

Open [the eight-question quiz](prototype/quiz.html) locally in a browser. The sample scoring is provisional. There are no sign-ins or live account integrations.

To compare the three visual directions, install Node.js 22 or newer and run the following commands.

```sh
npm ci
npm run build
npm test
```

Open `dist/index.html` in a browser. On desktop the three designs advance together. On mobile, use the tabs to switch styles and swipe to change cards. The gallery works offline. Each downloadable PNG is 1080 × 1350.

## Design studies

- **Quarterly** pairs a magazine masthead with an illustrated object for each job.
- **Signal** gives the quiz, X and GitHub readings their own geometric forms.
- **Poster** uses bold type and a two-color illustration that reads at feed size.

Each set follows the same fictional person across a verdict, a revealing quiz response, a comparison of three identities and a blind spot. The quiz and gallery are separate prototypes. No personal account data is included.

The artwork is generated in `design/cards.cjs`. The build converts type to vector outlines and renders the PNGs locally. Fonts are distributed by Fontsource under their respective licenses.

## Hot Person cover study

[Compare both portraits](design/hot-person.png). The warm Poster cover is in the gallery. The blue Signal × Poster cover is an alternate rendered to `dist/signal-poster.png`. Both use the same type and dimensions. The source illustrations and [generation prompts](design/art/prompts.md) are in `design/art`.
