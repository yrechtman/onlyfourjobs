// The demo survives only in v5 runs and existing agent links.
const live = {
  kind: "live",
  prompt: "The demo froze.",
  routes: {
    mic: {
      text: "Take the mic",
      prompt: "You’re on the mic.",
      who: "Dana",
      message: "wait, is it free forever like max said?",
      picks: ["hot", "adult"],
    },
    screen: {
      text: "Share my screen",
      prompt: "Your screen is live.",
      who: "Priya",
      message: "fyi nobody’s tested the new version yet",
      picks: ["slop", "sre"],
    },
  },
  choices: {
    hot: {
      text: "“For everyone on this call, yes.”",
      award: "turning 4,812 witnesses into lifetime members",
      sub: "All 4,812 viewers got free accounts. Finance has requested the recording.",
      roast: "You bought the room a round. Every month. Forever.",
    },
    adult: {
      text: "“For the first 14 days, yes.”",
      award: "negotiating forever down to two weeks",
      sub: "The company clarified that “forever” lasts exactly two weeks.",
      roast: "You put an expiration date on Max’s personality.",
    },
    slop: {
      text: "Run the new version live",
      award: "recruiting 4,812 unpaid beta testers",
      sub: "The new version passed its first test in front of 4,812 witnesses.",
      roast: "You just made 4,812 people your QA team.",
    },
    sre: {
      text: "Play yesterday’s recording",
      award: "saving a live demo with a .mov file",
      sub: "Thursday’s rehearsal received a standing ovation on Friday.",
      roast: "You had a backup plan. It even had better lighting.",
    },
  },
};
for (const [route, { picks }] of Object.entries(live.routes))
  for (const id of picks) {
    const other = picks.find((k) => k !== id);
    Object.assign(live.choices[id], { route, weights: { [id]: 3, [other]: 1 } });
  }
module.exports = live;
