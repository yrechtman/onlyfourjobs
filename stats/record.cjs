const game = require("../prototype/game.js");
const { fields } = require("./work-model.cjs");
const int = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const role = (id) => game.ids.includes(id);
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

// The eleven editable lines are fixed quiz choices. Send is a separate,
// terminal tap, so its role alone cannot distinguish it from adding a demo.
function launch(feed, a, version) {
  if (!a || a.count !== feed.length || !Array.isArray(a.taps) ||
      a.taps.length > feed.length) return null;
  const shown = {}, handled = {};
  for (const item of feed) shown[item.role] = (shown[item.role] || 0) + 1;
  for (const id of a.taps) {
    if (!role(id) || !shown[id]) return null;
    handled[id] = (handled[id] || 0) + 1;
    if (handled[id] > shown[id]) return null;
  }
  const answer = { first: a.taps[0] || null, taps: a.taps, shown, handled };
  if (version === 3) return answer;
  const { edits, sent } = a;
  if (Object.keys(a).some((k) => !["count", "taps", "edits", "sent"].includes(k)) ||
      !Array.isArray(edits) || typeof sent !== "boolean" ||
      edits.length + Number(sent) !== a.taps.length ||
      new Set(edits).size !== edits.length)
    return null;
  const choices = new Map(feed.filter((e) => e.key).map((e) => [e.key, e.role]));
  if (edits.some((key, i) => choices.get(key) !== a.taps[i]) ||
      (sent && a.taps.at(-1) !== feed.find((e) => e.kind === "send").role))
    return null;
  return { ...answer, edits, sent };
}

const channels = ["direct","x","linkedin","newsletter","reddit","hn","internal","other","share","copy","agent","replay"];
const keys = new Set(["github","x","githubState","xState","entered","used","job","checking",
  "prompt","caption","poster","channel","invite","parent","clicks","saved","shared"]);
const token = v => typeof v === "string" && /^[a-f0-9]{16}$/.test(v);
function validProfiles(p, s) {
  if (![6, 7].includes(s.v) || !p || typeof p !== "object" || Object.keys(p).some(k => !keys.has(k)) ||
      !channels.includes(p.channel) || !token(p.invite) ||
      (["share","copy"].includes(p.channel) ? !token(p.parent) || p.parent === p.invite : p.parent !== undefined) ||
      !int(p.clicks, 63) || !int(p.entered, 3) || !int(p.used, 3) ||
      typeof p.checking !== "boolean" || ![undefined, "profile-v1"].includes(p.prompt)) return false;
  if (!int(p.saved, 1023) || !int(p.shared, 1023) ||
      (p.saved & 31) !== s.saved || (p.shared & 31) !== s.shared ||
      (!s.seen && (p.saved || p.shared))) return false;
  for (const [key, bit, re] of [["github", 1, /^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i],
    ["x", 2, /^[a-z0-9_]{1,15}$/i]]) {
    const status = p[key + "State"], name = p[key];
    if (!["skipped","removed","opt_out","pending","read","quiet","counts","failed"].includes(status)
        && !(key === "x" && ["closed","full"].includes(status))) return false;
    if (["skipped","removed","opt_out","closed"].includes(status)) {
      if (name !== undefined) return false;
    } else if (!(p.entered & bit) || typeof name !== "string" || !re.test(name)) return false;
  }
  if (!s.seen) return !p.used && !p.checking && [p.job,p.caption,p.poster,p.prompt].every(v => v === undefined);
  return (p.job === "smooth" || role(p.job)) && ["quiz","profile"].includes(p.caption) &&
    (p.poster === undefined || (["quiz","profile"].includes(p.poster) && ((s.saved | s.shared) & 1)));
}

// Replay the branching quiz. Other than submitted logins, persist closed-set fields only.
function snapshot(s) {
  if (
    !s ||
    ![3, 4, 5, 6, 7].includes(s.v) ||
    (s.profiles !== undefined && !validProfiles(s.profiles, s)) ||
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
  // Weight changes affect the adaptive laptop and final as well as the score.
  const engine = s.v === 3 ? game.legacy : s.v === 4 ? game.v4 : s.v === 5 ? game.v5 : s.v === 6 ? game.v6 : game;
  const answers = [];
  for (const a of s.path) {
    const q = engine.current(answers);
    if (q.kind === "chaos") {
      const mail = launch(q.feed, a, s.v);
      if (!mail) return null;
      answers.push(mail);
    } else {
      if (
        q.kind === "confess"
          ? typeof a !== "boolean"
          : q.kind === "speed"
            ? !Array.isArray(a) ||
              a.length !== q.pairs.length ||
              !a.every(
                (id, i) =>
                  (id === null && (s.v < 5 || i > 0)) || (role(id) && Object.hasOwn(q.pairs[i], id)),
              )
            : typeof a !== "string" || !Object.hasOwn(q.choices, a)
      )
        return null;
      answers.push(a);
    }
  }
  const result =
    answers.length === game.total
      ? engine.result(answers, {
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
    s.profiles ? JSON.stringify(s.profiles) : null,
  ];
}
const insert = `SELECT quiz.record_play($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`;
module.exports = { snapshot, insert };
