// Public agent cards still replay from the link alone. Only the displayed
// scores and finished copy may accompany answers, never the lookup inputs.
const game = require("../prototype/game.js");
const { safe } = require("../prototype/portrait.js");
const { view } = require("../prototype/profile.js");
const { readBeats } = require("../prototype/evidence.js");

function record(o, keys) {
  return o && typeof o === "object" && !Array.isArray(o) &&
    Object.keys(o).every(k => keys.includes(k));
}
const integer = (n, max) => Number.isInteger(n) && n > 0 && n <= max;

function readSnapshot(encoded, quiz, scoring = game) {
  if (!encoded || encoded.length > 1600 || !/^[\w-]+$/.test(encoded)) return null;
  let data;
  try {
    const text = Buffer.from(encoded, "base64url").toString("utf8");
    data = JSON.parse(text);
    if (Buffer.from(JSON.stringify(data)).toString("base64url") !== encoded) return null;
  } catch {
    return null;
  }
  if (!record(data, ["v", "combined", "github", "x", "weights", "scene", "story", "portrait"]) ||
      data.v !== 1 || !scoring.acceptsProfile(quiz, data.combined)) return null;
  const sources = {}, bySource = { quiz: game.profileQuizPoints(quiz) };
  for (const provider of ["github", "x"]) {
    const source = data[provider];
    if (source === undefined) {
      sources[provider] = { state: "skipped" };
      continue;
    }
    if (!record(source, ["state", "scores"]) || !["read", "quiet"].includes(source.state) ||
        !record(source.scores, game.ids) ||
        !game.ids.every(k => typeof source.scores[k] === "number" &&
          Number.isInteger(source.scores[k] * 10) && source.scores[k] >= 0 && source.scores[k] <= 10))
      return null;
    sources[provider] = { state: source.state };
    bySource[provider] = source.scores;
  }
  const keys = Object.keys(bySource);
  if (keys.length === 1) return null;
  const { combined, weights, scene, story, portrait } = data;
  if (!record(weights, keys) || !keys.every(k => integer(weights[k], k === "quiz" ? 200 : 10)) ||
      weights.quiz < 5 || keys.some(k => sources[k]?.state === "quiet" && weights[k] !== 1)) return null;
  const expected = game.combineProfile(bySource, weights);
  if (game.ids.some(k => expected[k] !== combined[k])) return null;
  if (scene !== undefined && (typeof scene !== "string" || !Object.hasOwn(readBeats, scene))) return null;
  if (story !== undefined && (!scene || !safe(story) || story.length > 165 ||
      story.split(/\s+/).length > 28 || !/\byou(r|rs)?\b/i.test(story))) return null;
  if (portrait !== undefined && (!Array.isArray(portrait) || portrait.length !== 2 ||
      !portrait.every(line => typeof line === "string" && line.length >= 3 && line.length <= 34 &&
        /^[a-z ,'’?!.-]+$/i.test(line)) || !safe(portrait.join(" ")))) return null;
  return { sources, scored: { combined, bySource, weights, reasons: [] }, scene, story, portrait };
}

function personalize(report, snapshot) {
  const { sources, scored, scene, story, portrait } = snapshot;
  const evidence = report.evidence;
  if (scene) {
    // Re-check that the selected pair was possible for these exact answers.
    const chosen = evidence.candidates.find(item => item.key === scene);
    if (!chosen) return null;
    evidence.pick = chosen;
    evidence.story = story || readBeats[scene][1];
  }
  if (portrait && !report.tell) evidence.portrait = portrait;
  report.profileView = view(report, sources, scored, game);
  return report;
}

module.exports = { readSnapshot, personalize };
