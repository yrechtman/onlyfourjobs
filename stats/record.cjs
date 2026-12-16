const game = require("../prototype/game.js");
const { fields } = require("./work-model.cjs");
const int = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const role = (id) => game.ids.includes(id);
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

// Replay the actual branching quiz. Persist only closed-set choices, never raw input.
function snapshot(s) {
  if (
    !s ||
    s.v !== 3 ||
    (s.field !== undefined && s.field !== "declined" && !fields.includes(s.field)) ||
    typeof s.id !== "string" ||
    !uuid.test(s.id) ||
    !int(s.seq, 1000000) ||
    !int(s.seconds, 86400) ||
    !int(s.undos, 999) ||
    !int(s.nudges, 999) ||
    !int(s.saved, 31) ||
    !int(s.shared, 31) ||
    !int(s.median, 86400000) ||
    ![s.seen, s.replay, s.fault].every((b) => typeof b === "boolean") ||
    !Array.isArray(s.path) ||
    s.path.length > game.total
  )
    return null;
  const answers = [];
  for (const a of s.path) {
    const q = game.current(answers);
    if (q.kind === "chaos") {
      if (
        !a ||
        a.count !== q.feed.length ||
        !Array.isArray(a.taps) ||
        a.taps.length > a.count
      )
        return null;
      const shown = {},
        handled = {};
      for (const { role } of q.feed.slice(0, a.count))
        shown[role] = (shown[role] || 0) + 1;
      for (const id of a.taps) {
        if (!role(id) || !shown[id]) return null;
        handled[id] = (handled[id] || 0) + 1;
        if (handled[id] > shown[id]) return null;
      }
      answers.push({ first: a.taps[0] || null, taps: a.taps, shown, handled });
    } else {
      if (
        q.kind === "confess"
          ? typeof a !== "boolean"
          : q.kind === "speed"
            ? !Array.isArray(a) ||
              a.length !== q.pairs.length ||
              !a.every(
                (id, i) =>
                  id === null || (role(id) && Object.hasOwn(q.pairs[i], id)),
              )
            : typeof a !== "string" || !Object.hasOwn(q.choices, a)
      )
        return null;
      answers.push(a);
    }
  }
  const result =
    answers.length === game.total
      ? game.result(answers, {
          ms: [s.median],
          undos: s.undos,
          nudged: s.nudges,
        })
      : null;
  if ((s.seen && !result) || (!s.seen && (s.shared || s.saved || s.replay)))
    return null;
  return [
    s.id,
    s.seq,
    s.v,
    answers.length,
    s.seconds,
    JSON.stringify(answers),
    s.undos,
    s.nudges,
    result?.id ?? null,
    result?.runner ?? null,
    result ? JSON.stringify(result.points) : null,
    s.seen,
    s.saved,
    s.shared,
    s.replay,
    s.fault,
    s.field ?? null,
  ];
}
const insert = `SELECT quiz.record_run_with_field($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`;
module.exports = { snapshot, insert };
