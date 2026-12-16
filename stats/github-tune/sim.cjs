// The repo's biased-player simulation, with the bias as a parameter.
const game = require("../../prototype/game.js");
function rng(seed) { return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32; }
function play(id, bias, seed) {
  const random = rng(seed), pick = (xs) => xs[Math.floor(random() * xs.length)];
  const a = [];
  while (a.length < game.total) {
    const q = game.current(a), biased = random() < bias;
    if (q.kind === "confess") a.push(biased ? q.role === id : random() < 0.5);
    else if (q.kind === "calendar") a.push(pick(game.ids.filter((x) => !biased || x !== id)));
    else if (q.kind === "speed") a.push(q.pairs.map((p) => (random() < 0.1 ? null : random() < bias && p[id] ? id : pick(Object.keys(p)))));
    else if (q.kind === "chaos") {
      const handled = {}; for (const r of game.ids) handled[r] = Math.floor(random() * 3) + (r === id && random() < bias ? 2 : 0);
      a.push({ first: biased ? id : pick(game.ids), handled, shown: {} });
    } else a.push(biased && q.choices[id] ? id : pick(Object.keys(q.choices)));
  }
  const r = game.result(a, { ms: Array.from({ length: 10 }, () => 1500 + random() * 6000), undos: random() < 0.2 ? 2 : 0 });
  return { points: r.points, quiz: r.id, order: r.order };
}
module.exports = { play, ids: game.ids };
if (require.main === module) {
  for (const bias of [0.5, 0.3]) {
    let hit = 0, n = 0, smooth = 0;
    for (const id of game.ids) for (let s = 1; s <= 500; s++) { const r = play(id, bias, s * 7919 + id.length); n++; if (r.quiz === id) hit++; if (r.quiz === "smooth") smooth++; }
    console.log("bias", bias, "quiz-alone accuracy", (hit / n).toFixed(3), "smooth", (smooth / n).toFixed(3));
  }
  console.log(JSON.stringify(play("hot", 0.3, 42)));
}
