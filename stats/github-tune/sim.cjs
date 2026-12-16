// The repo's biased-player simulation, with the bias as a parameter.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const game = require("../../prototype/game.js");
// Content hashes also identify local edits and work in archives without Git.
const digest = (path) => createHash("sha256").update(fs.readFileSync(path)).digest("hex");
const revision = { game: digest(require.resolve("../../prototype/game.js")), simulation: digest(__filename) };
if (process.env.GAME_SHA256 && process.env.GAME_SHA256 !== revision.game)
  throw Error("GAME_SHA256 mismatch. Rebuild paired cases with the pinned quiz revision.");
function rng(seed) { return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32; }
function play(id, bias, seed) {
  const random = rng(seed), pick = (xs) => xs[Math.floor(random() * xs.length)];
  const a = [];
  while (a.length < game.total) {
    const q = game.current(a), biased = random() < bias;
    if (q.kind === "confess") a.push(biased ? q.role === id : random() < 0.5);
    else if (q.kind === "calendar") a.push(pick(game.ids.filter((x) => !biased || x !== id)));
    else if (q.kind === "speed") a.push(q.pairs.map((p, k) => (random() < 0.1 && k > 0 ? null : random() < bias && p[id] ? id : pick(Object.keys(p)))));
    else if (q.kind === "party") {
      let path = "";
      while (q.scenes[path]) {
        const pair = q.scenes[path].moves;
        const preferred = pair.findIndex(([, job]) => job === id);
        const lean = path ? random() < bias : biased;
        path += lean && preferred >= 0 ? "ab"[preferred] : pick("ab");
      }
      a.push(path);
    }
    else a.push(biased && q.choices[id] ? id : pick(Object.keys(q.choices)));
  }
  const signals = { ms: Array.from({ length: 10 }, () => 1500 + random() * 6000), undos: random() < 0.2 ? 2 : 0 };
  const r = game.result(a, signals);
  return { points: r.points, quiz: r.id, order: r.order, answers: a, signals };
}
module.exports = { play, ids: game.ids, revision };
if (require.main === module) {
  console.log(JSON.stringify({ revision }));
  for (const bias of [0.5, 0.3]) {
    let correct = 0, n = 0, smooth = 0, forcedLeaderCorrect = 0;
    for (const id of game.ids) for (let s = 1; s <= 500; s++) {
      const r = play(id, bias, s * 7919 + id.length);
      n++;
      correct += Number(r.quiz === id);
      smooth += Number(r.quiz === "smooth");
      forcedLeaderCorrect += Number(r.order[0] === id);
    }
    console.log(JSON.stringify({ bias, n, correct, accuracy: correct / n, smooth, forcedLeaderCorrect }));
  }
}
