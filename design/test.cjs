const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseHTML } = require("linkedom");
const vm = require("node:vm");
if (!fs.existsSync("dist/agent-art.json")) require("./build.cjs");

function page(file) {
  const { document, window } = parseHTML(fs.readFileSync(file, "utf8"));
  vm.runInNewContext(document.querySelector("script").textContent, {
    document,
    window,
  });
  return (id) => document.getElementById(id);
}
test("Every direction has four unique 1080 × 1350 cards", () => {
  const files = fs.readdirSync("dist/cards").filter((x) => x.endsWith(".png"));
  assert.equal(files.length, 12);
  for (const file of files) {
    const raw = fs.readFileSync("dist/cards/" + file);
    assert.deepEqual(
      [raw.readUInt32BE(16), raw.readUInt32BE(20)],
      [1080, 1350],
    );
  }
  assert.equal(
    new Set(
      files.map((file) => fs.readFileSync("dist/cards/" + file, "base64")),
    ).size,
    12,
  );
});
test("Every gallery position saves the corresponding PNG", () => {
  const $ = page("dist/index.html");
  const columns = Array.from($("grid").children);
  assert.equal(columns.length, 3);
  for (let k = 0; k < 4; k++) {
    columns.forEach((col, i) => {
      $("switch").children[i].click();
      assert(col.classList.contains("current"));
      const a = col.querySelector("a");
      assert(a.download.includes("-0" + (k + 1) + "-"));
      assert.equal(col.querySelector("img").src, a.href);
      assert.equal(
        a.href.split(",")[1],
        fs.readFileSync("dist/cards/" + a.download, "base64"),
      );
    });
    $("next").click();
  }
  $("prev").click();
  assert.match($("count").textContent, /04 \/ 04/);
  $("pages").children[0].click();
  assert.match($("count").textContent, /01 \/ 04/);
  const face = columns[0].querySelector("button");
  face.setPointerCapture = () => {};
  face.onpointerdown({ clientX: 250 });
  face.onpointerup({ clientX: 30 });
  face.onclick({ detail: 1 });
  assert.match($("count").textContent, /02 \/ 04/);
});
const game = require("../prototype/game.js");
const outcomes = [...game.ids, "smooth"];
const SPEED = 7,
  LAPTOP = 9,
  REVIEW = 10,
  PARTY = 13;
const leaning = (id) => (pair) => (pair[id] ? id : Object.keys(pair)[0]);
function consistent(id, answers = []) {
  answers = answers.slice();
  while (answers.length < game.total) {
    const q = game.current(answers),
      keys = Object.keys(q.choices || {});
    if (q.kind === "confess") answers.push(q.role === id);
    else if (q.kind === "calendar") answers.push(keys.find((k) => k !== id));
    else if (q.kind === "speed") answers.push(q.pairs.map(leaning(id)));
    else if (q.kind === "party") answers.push(keys.find(k => q.choices[k].weights[id] === 3));
    else answers.push(q.choices[id] ? id : keys[0]);
  }
  return answers;
}
const balanced = [
  "sre",
  true,
  "hot",
  "slop",
  "sre",
  true,
  "slop",
  ["slop", "hot", "slop", "adult", "slop", "adult"],
  false,
  "slop",
  "sre",
  true,
  "sre",
];
balanced.push("aab");
test("Monday shapes Tuesday, Wednesday and the launch, and Friday remembers Tuesday", () => {
  const callbacks = new Set(),
    headlines = new Set(),
    leads = new Set();
  for (const id of game.ids) {
    const a = consistent(id);
    const tuesday = game.current(a.slice(0, 3));
    // Two replies on Tuesday, each worth points to two jobs.
    assert.equal(Object.keys(tuesday.choices).length, 2);
    for (const { weights } of Object.values(tuesday.choices))
      assert.equal(Object.keys(weights).length, 2);
    leads.add(game.current(a.slice(0, 6)).messages[0][1]);
    for (const answer of Object.keys(tuesday.choices)) {
      const b = consistent(id, [...a.slice(0, 3), answer]);
      callbacks.add(game.epilogue(b).messages[1][1]);
      headlines.add(game.headline(b)[0]);
    }
  }
  assert.equal(leads.size, 4);
  assert.equal(callbacks.size, 8);
  assert.equal(headlines.size, 8);
});
test("Four-way rounds are rare, and Hacker News replies split points", () => {
  const a = consistent("hot");
  const four = [];
  for (let i = 0; i < game.total; i++) {
    const q = game.current(a.slice(0, i));
    if (q.kind === "party") {
      assert.equal(Object.keys(q.scenes).length, 7);
      for (const scene of Object.values(q.scenes)) assert.equal(scene.moves.length, 2);
    } else if (Object.keys(q.choices || {}).length === 4) four.push(q.kind);
    if (q.kind === "react") {
      for (const { weights, text } of Object.values(q.choices)) {
        assert.equal(Object.keys(weights).length, 2);
        assert.match(text, /[a-z]+ [a-z]+/);
      }
    }
  }
  assert.deepEqual(four, ["chat", "react", "calendar", "review"]);
});
test("The laptop pits your second and third jobs, and the final your top two", () => {
  for (const id of game.ids) {
    const a = consistent(id);
    const before = game.standings(a.slice(0, LAPTOP)).order;
    assert.deepEqual(
      Object.keys(game.current(a.slice(0, LAPTOP)).choices).sort(),
      [before[1], before[2]].sort(),
    );
    const top = game.standings(a.slice(0, 12)).order;
    const final = game.current(a.slice(0, 12));
    assert.ok(final.choices[top[0]] && final.choices[top[1]]);
  }
});
test("Signed scores, split replies, speed picks, launch taps and ties", () => {
  const a = ["sre", false, "adult", "sre", "adult", true];
  assert.deepEqual(game.credits(a, 0), [["sre", 3]]);
  assert.deepEqual(game.credits(a, 1), [["hot", -1]]);
  assert.deepEqual(game.credits(a, 2), [
    ["adult", 1],
    ["sre", 1],
  ]);
  assert.deepEqual(game.credits(a, 4), [["adult", -2]]);
  assert.deepEqual(game.credits(a, 5), [["sre", 3]]);
  assert.deepEqual(game.standings(a).points, {
    hot: -1,
    slop: 0,
    sre: 9,
    adult: 0,
  });
  const b = consistent("slop");
  b[SPEED] = ["slop", null, "slop", null, "hot", "sre"];
  assert.deepEqual(game.credits(b, SPEED), [
    ["slop", 2],
    ["hot", 1],
    ["sre", 1],
  ]);
  // The changed speed picks can also change the laptop and final.
  const friday = consistent("slop", b.slice(0, SPEED + 1));
  friday[PARTY] = "bab";
  assert.deepEqual(game.credits(friday, PARTY), [
    ["sre", 3],
    ["slop", 1],
  ]);
});
test("Reactions and laptop choices are weak, while confessions outweigh a speed sweep", () => {
  const exposure = { hot: 0, slop: 0, sre: 0, adult: 0 };
  for (const role of game.ids) {
    const a = consistent(role);
    for (const [id, n] of game.credits(a, 2)) {
      assert.equal(n, 1);
      exposure[id] += n;
    }
    assert.deepEqual(game.credits(a, LAPTOP), [[a[LAPTOP], 1]]);
    const confession = game.questions.findIndex((q) => q.role === role);
    assert.deepEqual(game.credits(a, confession), [[role, 3]]);
    assert.equal(a[SPEED].filter((id) => id === role).length, 3);
    assert.equal(Object.fromEntries(game.credits(a, SPEED))[role], 2);
  }
  assert.deepEqual(Object.values(exposure), [2, 2, 2, 2]);
});
test("Ties go to the most recent deliberate pick", () => {
  let speedTies = 0,
    launchTies = 0,
    seed = 99;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  // Varied weeks, so plenty of rounds end level.
  const week = (n) => {
    const a = [];
    while (a.length < n) {
      const q = game.current(a);
      const keys = Object.keys(q.choices || {});
      if (q.kind === "confess") a.push(random() < 0.5);
      else if (q.kind === "speed")
        a.push(q.pairs.map((p) => Object.keys(p)[random() < 0.5 ? 0 : 1]));
      else a.push(keys[Math.floor(random() * keys.length)]);
    }
    return a;
  };
  for (let trial = 0; trial < 200; trial++) {
    const before = week(SPEED);
    const pairs = game.questions[SPEED].pairs;
    for (let mask = 0; mask < 64; mask++) {
      const picks = pairs.map((p, k) => Object.keys(p)[(mask >> k) & 1]);
      const { order, points } = game.standings([...before, picks]);
      const [a, b] = order;
      const last = (x) => picks.lastIndexOf(x);
      if (points[a] !== points[b] || (last(a) < 0 && last(b) < 0)) continue;
      speedTies++;
      assert.ok(last(a) > last(b), "speed tie went to " + a);
    }
    const friday = week(PARTY);
    for (const [path, choice] of Object.entries(game.party.choices)) {
      const id = choice.jobs.at(-1);
      const { order, points } = game.standings([...friday, path]);
      if (points[id] !== points[order[0]] || points[id] !== points[order[1]]) continue;
      launchTies++;
      assert.equal(order[0], id);
    }
  }
  assert.ok(speedTies > 0 && launchTies > 0, speedTies + " / " + launchTies);
});
test("Awards and headlines only claim what was recorded", () => {
  const a = consistent("hot");
  const award = (run, signals = { ms: [4000] }) =>
    game.epilogue(run, signals).messages[3][1];
  for (const [id, pick] of Object.entries(game.party.choices)) {
    const run = [...a.slice(0, PARTY), id];
    assert.equal(award(run), "for " + pick.award + " 🏆");
    assert.equal(game.headline(run)[1], pick.sub);
  }
  const plain = a;
  assert.doesNotMatch(award(plain, { ms: [7100] }), /hello/);
  assert.match(award(plain, { ms: [7100] }), /sweet time/);
  assert.match(award(plain, { ms: [4000], nudged: 3 }), /hello\?\?” 3 times/);
  // The Google Form only grows between Tuesday and 6 pm.
  const form = consistent("sre", ["sre", true, "sre", "slop"]);
  assert.match(game.epilogue(form).messages[1][1], /10,000 rows/);
});
test("Card two reads your personality and only cites answers that scored for it", () => {
  const cores = new Set();
  for (const id of game.ids) {
    const r = game.result(consistent(id));
    assert.equal(r.id, id);
    assert.ok(r.core && r.pairing);
    assert.ok(r.receipts.length >= 1 && r.receipts.length <= 3);
    cores.add(r.core);
  }
  assert.equal(cores.size, 4);
  // Monday's reply went to Hot Person, so a Slop Cannon read never quotes it.
  const mixed = consistent("slop", ["hot"]);
  const r = game.result(mixed);
  assert.equal(r.id, "slop");
  assert.ok(
    r.receipts.every((line) => !line.includes("get ahead of the replies")),
  );
  assert.equal(
    game.result(balanced).core,
    "You can do all four. That’s the problem.",
  );
});
test("Every pop-culture match is reachable and fits its own shape", () => {
  const names = new Set();
  for (const c of game.comps) {
    assert.equal(game.comp(c.shape), c, c.name);
    names.add(c.name);
  }
  assert.equal(names.size, game.comps.length);
  for (const name of [
    "Samantha Jones",
    "Carrie Bradshaw",
    "Charlotte York",
    "Miranda Hobbes",
  ])
    assert.ok(names.has(name), name);
  // Results stay inside their own type. Smooth gets a Smooth character.
  assert.equal(game.result(balanced).comp.type, "smooth");
  for (const id of game.ids) assert.ok(game.result(consistent(id)).comp.why);
});
test("Two Improvisers with identical scores can trade the lead and an Also tile", () => {
  // One races the spreadsheet live. The other chooses Doc and Dinner.
  const rush = ["slop", false, "sre", "sre", "adult", false, "slop",
    ["slop", "hot", null, "adult", "slop", "adult"], true, "sre", "hot", false, "slop", "aba"];
  const writer = ["slop", false, "slop", "sre", "adult", false, "slop",
    ["adult", "hot", null, "hot", "slop", "sre"], true, "sre", "hot", false, "slop", "aba"];
  const { peers } = require("./match.cjs");
  for (const scores of [undefined, { hot: 8, slop: 9, sre: 5, adult: 4 }]) {
    const a = game.result(rush, {}, scores), b = game.result(writer, {}, scores);
    assert.deepEqual(a.points, b.points);
    assert.equal(a.comp.type, "slop/hot");
    assert.equal(b.comp.type, a.comp.type);
    assert.equal(game.comp(a.points, a.comp.type).name, "The Flash");
    assert.equal(a.comp.name, "The Flash");
    assert.equal(b.comp.name, "Carrie Bradshaw");
    assert.ok(peers(a.comp).includes(b.comp));
    assert.ok(peers(b.comp).includes(a.comp));
    assert.equal(game.result(structuredClone(writer), {}, scores).comp, b.comp);
  }
});
test("Every match type has a cluster, and every photo has a placed face", () => {
  const { slug } = require("./match.cjs");
  const focus = require("./art/comps/focus.json");
  const types = new Set(game.comps.map((c) => c.type));
  assert.equal(types.size, 13);
  for (const type of types) assert.ok(game.typeName(type), type);
  for (const c of game.comps) {
    // Everyone shown needs a real photo with a placed face.
    const file = "design/art/comps/" + slug(c.name) + ".jpg";
    assert.ok(fs.existsSync(file), c.name + " has no photo");
    const [x, y, size] = focus[slug(c.name)];
    for (const v of [x, y, size]) assert.ok(v > 0 && v < 1, c.name);
  }
  // Sex and the City: one woman per job.
  const lead = (name) =>
    game.comps.find((c) => c.name === name).type.split("/")[0];
  assert.deepEqual(
    [
      "Samantha Jones",
      "Carrie Bradshaw",
      "Miranda Hobbes",
      "Charlotte York",
    ].map(lead),
    ["hot", "slop", "sre", "adult"],
  );
});
test("The match card shows the three closest in its type, and Why lists the rest", () => {
  const { peers } = require("./match.cjs");
  for (const c of game.comps)
    assert.deepEqual(peers(c), game.cluster(c).slice(0, 3), c.name);
  class CachedImage { complete = true; naturalWidth = 1080; }
  const { $, $$, click } = quiz(true, "dist/web/index.html", { Image: CachedImage });
  for (let i = 0; i < 21; i++) click(0);
  click(0);
  click(0);
  for (let i = 0; i < 3; i++) $('[aria-label="Next card"]').click();
  const alt = $(".card").alt;
  const comp = game.comps.find((c) => alt.includes("Your match: " + c.name + ","));
  assert.ok(comp, alt);
  const crew = game.cluster(comp);
  // The card's alt text names only the tiles it shows.
  for (const o of crew) assert.equal(alt.includes(o.name), crew.indexOf(o) < 3, o.name);
  $("#why").click();
  assert.deepEqual($$(".matches p").map(p => p.textContent),
    crew.map(o => o.name + " · " + o.from));
  if (crew.length) assert.equal($(".matches").hasAttribute("open"), false);
});

test("A missing match image falls back to the same downloadable character without another fetch", () => {
  const requests = [];
  class DelayedImage {
    complete = false;
    set src(url) { if (url.includes("match-")) requests.push(this); }
  }
  const { $, click } = quiz(true, "dist/web/index.html", { Image: DelayedImage });
  for (let i = 0; i < 23; i++) click(0);
  $('[aria-label="Your match"]').click();
  const image = $(".card"), save = $(".actions a");
  const alt = image.alt;
  assert.match(alt, /^4 of 7\. Your match: /);
  assert.equal(save.hasAttribute("href"), false);
  assert.equal(requests.length, 1);
  requests[0].complete = true;
  requests[0].onerror();
  assert.equal(image.alt, alt);
  assert.match(image.src, /^data:image\/png/);
  assert.equal(save.href, image.src);
  assert.equal(save.getAttribute("aria-disabled"), "false");
  assert.match(save.download, /-match\.png$/);
  $('[aria-label="Next card"]').click();
  $('[aria-label="Your match"]').click();
  assert.equal(requests.length, 1);
  assert.equal(image.alt, alt);
});

test("How you play adds a hidden point or two", () => {
  const a = consistent("hot");
  const base = game.standings(a).points;
  const fast = game.standings(a, { ms: [900, 1200, 1500] }).points;
  assert.equal(fast.slop, base.slop + 1);
  const slow = game.standings(a, { ms: [9000, 8000, 9500] }).points;
  assert.equal(slow.adult, base.adult + 1);
  const nudged = game.standings(a, { ms: [4000], nudged: 2 }).points;
  assert.equal(nudged.adult, base.adult + 1);
  const undos = game.standings(a, { ms: [4000], undos: 3 }).points;
  assert.equal(undos.sre, base.sre + 1);
  assert.deepEqual(game.standings(a, { ms: [4000] }).points, base);
  assert.match(game.epilogue(a, { ms: [900] }).messages[3][1], /^for /);
});
test("Every regular path produces a verdict and no earlier answer forces a result", () => {
  const wins = Object.fromEntries(outcomes.map((k) => [k, 0]));
  const seen = new Map(),
    pairs = new Set(),
    blends = new Set();
  const a = [],
    evidence = [];
  const speeds = [
    ["slop", null, null, null, null, null],
    ...game.ids.map((id) => game.questions[SPEED].pairs.map(leaning(id))),
  ];
  let turn = 0;
  function walk() {
    const q = game.current(a);
    if (!q) {
      const r = game.result(a);
      if (!(r.id in wins) || !r.line || !r.sub || !r.mix || !r.blind)
        assert.fail("Invalid result");
      wins[r.id]++;
      blends.add(r.subtype);
      for (const set of evidence) set.add(r.id);
      return;
    }
    if (q.kind === "final") pairs.add(q);
    const opts =
      q.kind === "confess"
        ? [true, false]
        : q.kind === "speed"
          ? [speeds[turn++ % speeds.length]]
          : Object.keys(q.choices);
    for (const id of opts) {
      const key = [a.length, q.prompt, JSON.stringify(id)].join("/");
      if (!seen.has(key)) seen.set(key, new Set());
      evidence.push(seen.get(key));
      a.push(id);
      walk();
      a.pop();
      evidence.pop();
    }
  }
  walk();
  assert.equal(pairs.size, 6);
  assert.equal(blends.size, 13);
  assert.equal(
    Object.values(wins).reduce((a, b) => a + b),
    524288,
  );
  for (const n of Object.values(wins)) assert.ok(n > 0);
  for (const [key, set] of seen) assert.ok(set.size > 1, key);
});
test("Biased players favor their own type half the time, otherwise choose randomly", () => {
  let seed = 1234;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  const pick = (items) => items[Math.floor(random() * items.length)];
  const matrix = {}, improvisers = new Set(),
    n = 20000;
  let smooth = 0, previousSmooth = 0;
  for (const id of game.ids) {
    const row = (matrix[id] = Object.fromEntries(outcomes.map((k) => [k, 0])));
    for (let k = 0; k < n; k++) {
      const a = [];
      while (a.length < game.total) {
        const q = game.current(a),
          biased = random() < 0.5;
        if (q.kind === "confess")
          a.push(biased ? q.role === id : random() < 0.5);
        else if (q.kind === "calendar")
          a.push(pick(game.ids.filter((x) => !biased || x !== id)));
        else if (q.kind === "speed")
          a.push(
            q.pairs.map((p, k) =>
              random() < 0.1 && k > 0
                ? null
                : random() < 0.5 && p[id]
                  ? id
                  : pick(Object.keys(p)),
            ),
          );
        else if (q.kind === "party") {
          let path = "";
          while (q.scenes[path]) {
            const pair = q.scenes[path].moves;
            const preferred = pair.findIndex(([, job]) => job === id);
            const lean = path ? random() < 0.5 : biased;
            path += lean && preferred >= 0 ? "ab"[preferred] : pick("ab");
          }
          a.push(path);
        }
        else
          a.push(biased && q.choices[id] ? id : pick(Object.keys(q.choices)));
      }
      const signals = {
        ms: Array.from({ length: 10 }, () => 1500 + random() * 6000),
        undos: random() < 0.2 ? 2 : 0,
      };
      const report = game.result(a, signals);
      row[report.id]++;
      if (game.v6.verdict(report) === "smooth") previousSmooth++;
      if (report.comp.type === "slop/hot") improvisers.add(report.comp.name);
    }
    smooth += row.smooth;
    assert.ok(row[id] / n >= 0.7, id);
  }
  assert.deepEqual(improvisers, new Set(game.comps.filter(c => c.type === "slop/hot").map(c => c.name)));
  console.table(matrix);
  const rate = smooth / (game.ids.length * n);
  console.log("Smooth share", rate);
  const previousRate = previousSmooth / (game.ids.length * n);
  assert.ok(previousRate >= 0.03 && previousRate <= 0.05);
  // Strongly biased players should almost always have a named job.
  assert.ok(rate > 0 && rate < 0.01);
});
test("Smooth needs four strong scores, a narrow range, and no clear winner", () => {
  function judge(points, gameVersion = game) {
    return gameVersion.verdict({ order: game.ids, points: Object.fromEntries(game.ids.map((id, i) => [id, points[i]])) });
  }
  assert.equal(judge([8, 6, 5, 4]), "smooth");
  assert.equal(judge([8, 5, 5, 4]), "hot");
  assert.equal(judge([9, 9, 6, 4]), "hot");
  assert.equal(judge([6, 6, 6, 3]), "hot");
  assert.equal(judge([14, 7, 7, 7]), "hot");
  assert.equal(judge([14, 7, 7, 7], game.v6), "smooth");
});
test("The headline reads the week, the roast follows the review and Smooth stays distinct", () => {
  const a = consistent("slop");
  const [line, sub] = game.headline(a);
  assert.equal(game.result(a).line, line);
  assert.match(sub, /credit card/);
  const roasts = new Set();
  for (const id of game.ids) {
    a[REVIEW] = id;
    const r = game.result(a);
    roasts.add(r.blind);
    assert.ok(r.experiment);
  }
  assert.equal(roasts.size, 4);
  assert.equal(game.result(balanced).id, "smooth");
  assert.equal(game.result(balanced).blind, "Pick one.");
});

function quiz(reduce = true, file = "dist/quiz.html", options = {}) {
  const { keepWork, xPilot, unified, withStats, fillText, ...globals } = options;
  const { document, window } = parseHTML(fs.readFileSync(file, "utf8"));
  window.matchMedia = () => ({ matches: reduce });
  const timers = new Map();
  let serial = 0;
  window.setTimeout = (fn, ms) => {
    timers.set(++serial, [ms, fn]);
    return serial;
  };
  window.clearTimeout = (id) => timers.delete(id);
  // Run the oldest timer with this delay.
  const tick = (ms) => {
    for (const [id, [wait, fn]] of timers)
      if (wait === ms) {
        timers.delete(id);
        fn();
        return;
      }
    assert.fail("No " + ms + " ms timer");
  };
  // Three seconds per answer keeps the pace signal neutral.
  let clock = 0;
  class FakeDate extends Date {
    static now() {
      return (clock += 3000);
    }
  }
  // The first card is the actual exported PNG. Exercise navigation independently of canvas layout.
  const drawing = new Proxy(
    { fillText, measureText: (s) => ({ width: s.length * 40 }) },
    { get: (obj, k) => obj[k] || (() => {}) },
  );
  let encodes = 0;
  const create = document.createElement.bind(document);
  document.createElement = (tag) => {
    const el = create(tag);
    if (tag === "dialog") {
      el.showModal = () => el.setAttribute("open", "");
      el.close = () => {
        el.removeAttribute("open");
        el.onclose?.();
      };
    }
    if (tag === "canvas") {
      el.getContext = () => drawing;
      el.toDataURL = () => {
        encodes++;
        return "data:image/png;base64,AA==";
      };
    }
    return el;
  };
  let script = document.querySelector("script").textContent;
  if (withStats) {
    // Keep the hosted origin and recorder isolated from other linkedom tests.
    globals.window = new Proxy(window, {
      get(target, key) {
        if (key === "location") return { protocol: "https:", search: "" };
        if (key === "fetch") return globals.fetch;
        return Reflect.get(target, key);
      },
    });
    globals.crypto = globalThis.crypto;
    if (!script.includes("window.startQuizStats ="))
      script = fs.readFileSync("prototype/telemetry.js", "utf8") + "\n" + script;
  }
  if (xPilot && !script.includes("const xCompare ="))
    script = fs.readFileSync("prototype/x.js", "utf8") + "\n" + script;
  // Exercise both modes against either hosted build. Unspecified uses the built bundle.
  if (unified === false && script.includes("const receiptsProfile ="))
    script = script.replace(fs.readFileSync("prototype/profile.js", "utf8"), "");
  if (unified && !script.includes("const receiptsProfile ="))
    script = fs.readFileSync("prototype/profile.js", "utf8") + "\n" + script;
  vm.runInNewContext(script, {
    window,
    document,
    navigator: {},
    Date: FakeDate,
    setTimeout,
    clearTimeout,
    AbortController,
    AbortSignal,
    Image: window.Image,
    ...globals,
  });
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  // Ignore the agent and copy buttons when choosing the first reply.
  const buttons = () => $("#scene").querySelectorAll($("#scene.intro") ? ".reply" : "button");
  const answerWork = (text, { login, handle } = {}) => {
    if (text === null) return $(".work-skip").click();
    if (text !== undefined) $("#work-input").value = text;
    if (login) $("#work-github").value = login;
    if (handle) $("#work-x").value = handle;
    $(".work-form").onsubmit({ preventDefault() {} });
  };
  const click = (i) => {
    buttons()[i].click();
    // Keep the same 14 scored rounds for hosted and standalone walkthroughs.
    if (!keepWork && $("#scene.work")) answerWork(null);
  };
  return {
    $,
    $$,
    click,
    toWork(third = 0) {
      click(0);
      click(0);
      click(third);
      assert.ok($("#scene.work"));
    },
    answerWork,
    timers,
    tick,
    window,
    document,
    encodes: () => encodes,
  };
}
test("Every party choice changes the next problem, and Back rewinds just one move", () => {
  const problems = new Set(), outcomes = new Set(), panels = new Set();
  for (const [path, ending] of Object.entries(game.party.choices)) {
    const { $, $$, click, timers } = quiz();
    for (let k = 0; k < 18; k++) click(0);
    for (let i = 0; i < 3; i++) {
      const scene = game.party.scenes[path.slice(0, i)];
      assert.equal($(".party-problem").textContent, scene.problem);
      assert.equal($(".party-step").textContent, (i + 1) + " / 3");
      problems.add(scene.problem);
      assert.match($(".party-room").style.backgroundImage, /data:image\/webp;base64/);
      panels.add($(".party-room").style.backgroundPosition);
      assert.equal($$(".party-pick").length, 2);
      assert.equal(timers.size, 0);
      const idx = "ab".indexOf(path[i]);
      if (i < 2) {
        click(1 - idx);
        assert.equal($(".party-problem").textContent, game.party.scenes[path.slice(0, i) + "ab"[1 - idx]].problem);
        $("#back").click();
        assert.equal($(".party-problem").textContent, scene.problem);
      }
      assert.ok($$(".party-pick")[idx].textContent.includes(ending.picks[i]));
      click(idx);
    }
    assert.ok($("#scene").textContent.includes(ending.chat));
    $("#back").click();
    assert.equal($(".party-problem").textContent, game.party.scenes[path.slice(0, 2)].problem);
    click("ab".indexOf(path[2]));
    click(0);
    assert.ok($(".paper").textContent.includes(ending.sub));
    const toast = $(".paper .toast");
    assert.equal(toast.style.backgroundPosition, "100% 100%");
    assert.ok(!panels.has(toast.style.backgroundPosition));
    outcomes.add(ending.sub);
    click(0);
    $("#why").click();
    assert.ok($$(".decision")[PARTY].textContent.includes(ending.text));
  }
  assert.equal(problems.size, 7);
  assert.equal(panels.size, 7);
  assert.equal(outcomes.size, 8);
});
test("Chat nudges never answer and stop on navigation", () => {
  const { $, click, timers, tick } = quiz(false);
  assert.ok($("header #back + #track"));
  assert.equal($("footer"), null);
  assert.ok($("#scene.intro.chat"));
  assert.equal(timers.size, 0);
  click(0);
  tick(300);
  assert.equal($("#count").textContent, "02 / 14");
  $("#back").click();
  assert.equal($("#scene.intro"), null);
  assert.match($("#scene").textContent, /Max is typing/);
  tick(420);
  assert.equal($(".hint").textContent, "Pick a reply");
  tick(8000);
  assert.match($("#scene").textContent, /hello\?\?/);
  tick(12500);
  assert.match($("#scene").textContent, /👀/);
  assert.equal($("#count").textContent, "01 / 14");
  click(0);
  tick(300);
  $("#back").click();
  tick(420);
  click(1);
  assert.equal(timers.size, 1);
  tick(300);
  assert.equal(timers.size, 0);
});
test("Back rewinds speed pairs, replaces picks and timeouts, and resumes the last pair", () => {
  const { $, $$, click, tick, timers } = quiz();
  for (let i = 0; i < SPEED; i++) click(0);
  assert.ok($(".speed-hint"));
  assert.equal(timers.size, 0);
  const q = game.current(balanced.slice(0, SPEED));
  const pick = (n, id) =>
    $$(".duel button").find((b) => b.textContent === q.pairs[n][id]).click();
  const pair = (n) => {
    assert.equal($("#count").textContent, "08 / 14");
    assert.deepEqual(
      $$(".duel button").map((b) => b.textContent).sort(),
      Object.values(q.pairs[n]).sort(),
    );
    assert.equal($$(".pips i")[n].className, "now");
    // Only the first pair waits indefinitely.
    assert.equal([...timers.values()].filter(([ms]) => ms === 4000).length, n ? 1 : 0);
  };
  pick(0, "slop");
  tick(4000); // Dinner / Dashboard times out.
  pair(2);
  assert.equal($$(".pips .hit").length, 1);
  assert.equal($$(".pips .miss").length, 1);
  $("#back").click();
  pair(1);
  assert.equal($$(".pips .miss").length, 0);
  // Backspace uses the same pair-level undo as the button.
  const document = $("#scene").ownerDocument;
  const event = new document.defaultView.Event("keydown", { cancelable: true });
  event.key = "Backspace";
  document.dispatchEvent(event);
  pair(0);
  assert.equal($$(".pips .hit").length, 0);
  pick(0, "adult");
  pick(1, "sre");
  pick(2, "slop");
  pick(3, "hot");
  pick(4, "hot");
  tick(4000); // The sixth pair completes the round with a timeout.
  assert.equal($("#count").textContent, "09 / 14");
  assert.equal(timers.size, 0);
  $("#back").click();
  pair(5);
  assert.equal($$(".pips .hit").length, 5);
  pick(5, "sre");
  assert.equal($("#count").textContent, "09 / 14");
  // Finish and check the stored answer contains only the revised six picks.
  for (let i = SPEED + 1; i < PARTY; i++) click(0);
  click(0);
  click(0);
  click(0);
  click(0);
  click(0);
  $("#why").click();
  assert.equal(
    $$(".decision")[SPEED].querySelector("p").textContent,
    "Doc · Dashboard · Workaround · Yes, and · Pitch it · Runbook",
  );
  $(".breakdown").close();
  $(".replay").click();
  for (let i = 0; i < SPEED; i++) click(0);
  assert.ok($(".speed-hint"));
  assert.equal(timers.size, 0);
  pair(0);
  // Before any speed picks, Back still reaches the preceding regular question.
  $("#back").click();
  assert.equal($("#count").textContent, "07 / 14");
  assert.ok(![...timers.values()].some(([ms]) => ms === 4000));
  click(0);
  assert.ok($(".speed-hint"));
  assert.equal(timers.size, 0);
});
test("All five results play through speed, launch, coverage, seven PNGs, back and replay", () => {
  const { $, $$, click, tick, timers } = quiz();
  const waiting = (ms) => [...timers.values()].some(([wait]) => wait === ms);
  const pick = (text) =>
    click(
      Array.from($("#scene").querySelectorAll("button")).findIndex((b) =>
        b.textContent.includes(text),
      ),
    );
  for (const id of outcomes) {
    const run = id === "smooth" ? balanced : consistent(id);
    for (let i = 0; i < run.length; i++) {
      const q = game.current(run.slice(0, i));
      assert.equal(
        $("#count").textContent,
        String(i + 1).padStart(2, "0") + " / 14",
      );
      const answer = run[i];
      if (q.kind === "speed") {
        assert.ok(!waiting(q.seconds * 1000));
        assert.match($("#scene").textContent, /Next five pairs/);
        answer.forEach((choice, k) =>
          choice ? pick(q.pairs[k][choice]) : tick(q.seconds * 1000),
        );
        continue;
      }
      if (q.kind === "party") {
        q.choices[answer].picks.forEach(pick);
        continue;
      }
      const choose = () =>
        q.kind === "confess" ? click(+answer) : pick(q.choices[answer].text);
      choose();
      if (i === 4) {
        $("#back").click();
        assert.ok($(".bin"));
        choose();
      }
    }
    assert.match($("#scene").textContent, /we’re live/);
    assert.ok(
      $("#scene").textContent.includes(game.epilogue(run).messages[1][1]),
    );
    click(0);
    assert.ok($(".paper").textContent.includes(game.headline(run)[0]));
    click(0);
    const title = game.roles[id].title;
    assert.equal($("#scene h2").textContent, title);
    const file = title.toLowerCase().replaceAll(" ", "-");
    assert.equal(
      $(".actions a").href.split(",")[1],
      fs.readFileSync("dist/jobs/" + file + ".png", "base64"),
    );
    for (const suffix of ["", "-read", "-split", "-match", "-blind-spot", "-pressure", "-cofounder"]) {
      assert.equal(
        $(".actions a").download,
        "onlyfourjobs-" + file + suffix + ".png",
      );
      assert.equal($(".card").src, $(".actions a").href);
      $('[aria-label="Next card"]').click();
    }
    $(".replay").click();
    assert.ok($("#scene.intro.chat"));
    assert.equal($$(".reply").length, 4);
    assert.equal($("#count").textContent, "01 / 14");
  }
});

test("The homepage advertises a single link preview before JavaScript runs", () => {
  const { document } = parseHTML(fs.readFileSync("dist/web/index.html", "utf8"));
  const { head } = document;
  const home = "https://onlyfourjobs.com/";
  const wide = fs.readFileSync("dist/web/og.png");
  const hash = require("node:crypto").createHash("sha256").update(wide).digest("hex").slice(0, 12);
  const primary = home + "assets/only-four-jobs-" + hash + ".png";
  assert.equal(head.querySelector('link[rel="canonical"]').getAttribute("href"), home);
  const meta = (key) =>
    head.querySelector(`meta[${key.startsWith("og:") ? "property" : "name"}="${key}"]`).getAttribute("content");
  assert.equal(meta("og:url"), home);
  assert.equal(meta("og:title"), "Only Four Jobs");
  assert.equal(meta("twitter:title"), meta("og:title"));
  assert.ok(meta("og:description") && meta("twitter:description"));
  assert.equal(meta("twitter:card"), "summary_large_image");
  assert.equal(meta("twitter:image"), primary);
  assert.equal(meta("twitter:image:alt"), meta("og:image:alt"));
  assert.equal(meta("og:image:secure_url"), primary);

  // Messages tiles multiple og:image entries side by side and crops both.
  assert.equal(head.querySelectorAll('meta[property="og:image"]').length, 1);
  assert.equal(meta("og:image"), primary);
  assert.equal(meta("og:image:type"), "image/png");
  assert.ok(meta("og:image:alt"));
  const data = fs.readFileSync("dist/web" + new URL(primary).pathname);
  assert.deepEqual(data, wide);
  assert.equal(data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  const size = [data.readUInt32BE(16), data.readUInt32BE(20)];
  assert.deepEqual(size, [1200, 630]);
  assert.deepEqual(size, [+meta("og:image:width"), +meta("og:image:height")]);
});

test("Chat shares open the same quiz directly with their own URL and preview", () => {
  const html = fs.readFileSync("dist/web/play.html", "utf8");
  const home = fs.readFileSync("dist/web/index.html", "utf8");
  assert.equal(html.slice(html.indexOf("<body>")), home.slice(home.indexOf("<body>")));
  const { head } = parseHTML(html).document;
  const url = "https://onlyfourjobs.com/play";
  assert.equal(head.querySelector('link[rel="canonical"]').getAttribute("href"), url);
  assert.equal(head.querySelector('[property="og:url"]').content, url);
  assert.equal(head.querySelectorAll('[property="og:image"]').length, 1);
  const src = head.querySelector('[property="og:image"]').content;
  assert.equal(head.querySelector('[name="twitter:image"]').content, src);
  assert.equal(head.querySelector('[property="og:image:secure_url"]').content, src);
  assert.equal(head.querySelector('[property="og:image:width"]').content, "1120");
  assert.equal(head.querySelector('[property="og:image:height"]').content, "720");
  assert.equal(head.querySelector('[name="twitter:title"]').content, "There Are Only Four Jobs");
  const data = fs.readFileSync("dist/web" + new URL(src).pathname);
  const hash = require("node:crypto").createHash("sha256").update(data).digest("hex").slice(0, 12);
  assert.equal(src, "https://onlyfourjobs.com/assets/only-four-jobs-play-" + hash + ".png");
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1120, 720]);
  assert.ok(require("../vercel.json").rewrites.some(r =>
    r.source === "/play" && r.destination === "/play.html"));
});

for (const file of ["index.html", "play.html"]) {
  test(`A chat crop of ${file} keeps the entire headline and plot`, async () => {
    const { createCanvas, loadImage } = require("@napi-rs/canvas");
    const { head } = parseHTML(fs.readFileSync("dist/web/" + file, "utf8")).document;
    const src = head.querySelector('[property="og:image"]').content;
    const image = await loadImage(fs.readFileSync("dist/web" + new URL(src).pathname));
    const { width, height } = image;
    const ctx = createCanvas(width, height).getContext("2d");
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);
    const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
    let left = width, right = -1;
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] === pixels[0]) continue;
      left = Math.min(left, i % width);
      right = Math.max(right, i % width);
    }
    // The observed 840 × 540 bubble is wider than 4:3. Protect the narrower crop too.
    const margin = (width - height * 4 / 3) / 2 + 20;
    assert.ok(left < right, "Missing preview artwork");
    assert.ok(left >= margin && right < width - margin, `Artwork spans x=${left}–${right}`);
  });
}

test("The site ships icons, a root favicon and a public crawler policy", () => {
  const html = fs.readFileSync("dist/web/index.html", "utf8");
  for (const tag of [
    'rel="icon" href="/favicon.svg"',
    'rel="apple-touch-icon" href="/apple-touch-icon.png"',
    'name="twitter:creator" content="@yrechtman"',
    "https://99d.substack.com/p/there-will-only-be-four-jobs",
  ])
    assert.ok(html.includes(tag), tag);
  const size = (file) => {
    const raw = fs.readFileSync("dist/web/" + file);
    return [raw.readUInt32BE(16), raw.readUInt32BE(20)];
  };
  const ico = fs.readFileSync("dist/web/favicon.ico");
  assert.equal(ico.subarray(0, 8).toString("hex"), "0000010001002020");
  assert.ok(ico.subarray(ico.readUInt32LE(18)).equals(fs.readFileSync("dist/web/favicon-32.png")));
  assert.equal(fs.readFileSync("dist/web/robots.txt", "utf8").trim(), "User-agent: *\nAllow: /");
  assert.deepEqual(size("apple-touch-icon.png"), [180, 180]);
  assert.deepEqual(size("favicon-32.png"), [32, 32]);
  assert.match(fs.readFileSync("dist/web/favicon.svg", "utf8"), /^<svg /);
});

test("Hot Person has a distinct Signal × Poster cover in the same format", () => {
  const night = fs.readFileSync("dist/signal-poster.png");
  const day = fs.readFileSync("dist/cards/poster-01-verdict.png");
  assert.deepEqual(
    [night.readUInt32BE(16), night.readUInt32BE(20)],
    [1080, 1350],
  );
  assert.ok(!night.equals(day));
  for (const image of [night, day])
    assert.ok(image.length > 300000, "Portrait should render inside the frame");
});

test("The exported quiz runs offline with embedded styles and type", () => {
  const html = fs.readFileSync("dist/quiz.html", "utf8");
  assert.doesNotMatch(html, /<link rel="stylesheet"|<script src=/);
  assert.doesNotMatch(html, /\/api\/runs|postgres(ql)?:\/\//);
  assert.doesNotMatch(html, /api\.github\.com|Does GitHub agree/);
  assert.match(html, /data:font\/woff2;base64,/);
  assert.match(html, /data:image\/png;base64,/);
});

test("Hosted mobile quiz starts within 250 KiB of HTML and fonts, with no portraits", () => {
  const html = fs.readFileSync("dist/web/index.html", "utf8");
  assert.doesNotMatch(html, /postgres(ql)?:\/\//);
  const tracked =
    Boolean(process.env.DATABASE_URL) &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");
  assert.equal(html.includes("/api/runs"), tracked);
  assert.equal(html.includes("/api/portrait"), tracked);
  assert.equal(html.includes("/api/x"), tracked && process.env.VERCEL_ENV === "production" &&
    process.env.X_PILOT === "1" && Boolean(process.env.X_BEARER_TOKEN));
  assert.doesNotMatch(html, /data:(image|font)\/[^;]+;base64,/);
  const assets = [...new Set(html.match(/assets\/[\w-]+\.(webp|woff2|png)/g))];
  assert.equal(assets.filter((f) => f.endsWith(".woff2")).length, 5);
  // Five job posters plus one pre-rendered match card per character.
  const matches = assets.filter((f) => f.startsWith("assets/match-"));
  assert.equal(matches.length, game.comps.length);
  const posters = assets.filter((f) => f.endsWith(".png") &&
    !matches.includes(f) && !f.startsWith("assets/only-four-jobs-"));
  assert.equal(posters.length, 5);
  assert.equal(assets.filter((f) => f.endsWith(".webp")).length, 11);
  assert.equal(assets.filter((f) => f.startsWith("assets/launch-party-")).length, 1);
  let bytes = require("node:zlib").gzipSync(html).length;
  for (const url of assets) {
    const data = fs.readFileSync("dist/web/" + url);
    assert.match(url, /-[a-f0-9]{12}\./);
    if (url.endsWith(".woff2")) bytes += data.length;
    if (posters.includes(url)) {
      const original = url
        .slice("assets/".length)
        .replace(/-[a-f0-9]{12}\.png$/, ".png");
      assert.ok(data.equals(fs.readFileSync("dist/jobs/" + original)));
    }
  }
  assert.ok(
    bytes <= 250 * 1024,
    "Mobile resources reached " + bytes + " bytes",
  );
});

test("Open quizzes can still load the same art and export size after a deploy", () => {
  const html = fs.readFileSync("dist/web/index.html", "utf8");
  const images = new Set(html.match(/assets\/[\w-]+\.(?:webp|png)/g));
  assert.ok(images.size >= 15 + game.comps.length);
  for (const url of images) {
    const fallback = url.replace(/^assets\/(.+)-[a-f0-9]{12}\./, "art/$1.");
    assert.ok(fallback.startsWith("art/"), url);
    assert.ok(fs.readFileSync("dist/web/" + fallback).equals(fs.readFileSync("dist/web/" + url)), url);
  }
});

test("Hosted preview defers card encoding, caches swipes and downloads the original PNG", () => {
  const { $, $$, click, encodes } = quiz(true, "dist/web/index.html", { keepWork: true });
  // The faces are the payoff. The quiz shows only the four colors.
  assert.equal($$("#cast img").length, 0);
  assert.deepEqual(
    $$("#cast .band").map((b) => b.textContent),
    ["ONLY", "FOUR", "JOBS", "?"],
  );
  assert.equal($$("img").length, 0);
  // Twelve regular rounds, six speed picks and three party moves.
  for (let i = 0; i < 3; i++) click(0);
  $(".work-skip").click();
  for (let i = 3; i < 21; i++) click(0);
  click(0);
  click(0);
  assert.equal(encodes(), 0);
  assert.match($(".card").src, /-1080-.*\.webp$/);
  assert.match($(".actions a").href, /\.png$/);
  const cover = $(".actions a").href;
  assert.equal($(".controls").hidden, false);
  assert.equal($(".more-cards"), null);
  assert.match($(".card").alt, /^1 of 7/);
  const poster = $(".card");
  poster.onpointerdown({ isPrimary: true, button: 0, clientX: 200, clientY: 150 });
  poster.onpointerup({ clientX: 40, clientY: 152 });
  assert.match($(".actions a").download, /-read\.png$/);
  for (let i = 0; i < 6; i++) $('[aria-label="Next card"]').click();
  assert.equal($(".dots button").getAttribute("aria-current"), "true");
  assert.equal($(".actions a").href, cover);
  assert.equal(encodes(), 6); // Includes the matching character's text preview.
  $("#why").click();
  assert.equal($(".scoring").hasAttribute("open"), false);
  assert.ok($(".scoring .rounds"));
  assert.ok($(".read-story").textContent);
  assert.doesNotMatch($(".read-story").textContent, /Manager ·|Guilty ·|Party ·|What gave you away/);
  assert.equal($(".rounds").hasAttribute("open"), false);
  assert.ok($$(".rounds .decision").length >= game.total);
  $(".breakdown").close();
  $(".replay").click();
  assert.ok($("#scene.intro.chat"));
  assert.equal($("#work-input"), null);
  assert.equal($("#count").textContent, "01 / 14");
  for (let i = 0; i < 3; i++) click(0);
  assert.equal($("#work-input").value, "");
});

test("iPhone export recovers after a failed or stalled card download", async () => {
  // The cover PNG fails once, then stalls, then loads.
  const plan = ["503", "stall", "ok"];
  const asked = [];
  const fetch = (url, { signal } = {}) => {
    if (!/\.png$/.test(url)) return Promise.resolve({ ok: false });
    asked.push(url);
    const how = plan.shift() ?? "ok";
    if (how === "503") return Promise.resolve({ ok: false, status: 503 });
    if (how === "stall")
      return new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(new Error("abort"))),
      );
    return Promise.resolve({
      ok: true,
      blob: () => Promise.resolve(new Blob(["png:" + url])),
    });
  };
  const shared = [];
  const navigator = {
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    canShare: () => true,
    share: (data) => (shared.push(data), Promise.resolve()),
  };
  const { $, click, tick } = quiz(true, "dist/web/index.html", {
    navigator,
    fetch,
    AbortController,
    Blob,
    File,
    atob,
  });
  const settle = async () => {
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  };
  for (let i = 0; i < 21; i++) click(0);
  click(0);
  click(0);
  const [save, share] = [$(".actions a"), $(".actions button")];
  const state = () => [share.textContent, share.disabled, save.getAttribute("aria-disabled")];
  await settle();
  // A failure is not "Preparing…": both buttons work and fall back to a download.
  assert.deepEqual(state(), ["Share", false, "false"]);
  // Showing the card again retries. A stalled request gives up after 15 seconds.
  $('[aria-label="Next card"]').click();
  $('[aria-label="Previous card"]').click();
  assert.deepEqual(state(), ["Preparing…", true, "true"]);
  tick(15000);
  await settle();
  assert.deepEqual(state(), ["Share", false, "false"]);
  // A tap on a failed card downloads and fetches again for the next tap.
  share.click();
  await settle();
  assert.equal(shared.length, 0);
  assert.equal(asked.length, 3);
  assert.equal(new Set(asked).size, 1);
  save.click();
  share.click();
  await settle();
  assert.equal(shared.length, 2);
  assert.equal(shared[0].text, undefined);
  assert.ok(shared[1].text.includes("https://onlyfourjobs.com/play"));
  for (const { files } of shared) {
    assert.equal(files[0].name, save.download);
    assert.doesNotMatch(files[0].name, /-(read|split|match|blind-spot)\.png$/);
    assert.equal(await files[0].text(), "png:" + asked[0]);
  }
});

const github = require("../prototype/github.js");

test("GitHub input accepts handles and profile links only", () => {
  for (const name of [
    "Octo-cat",
    " @Octo-cat ",
    "https://github.com/Octo-cat/",
    "github.com/Octo-cat",
  ])
    assert.equal(github.username(name), "Octo-cat");
  for (const name of [
    "",
    "not a user",
    "a--b",
    "-user",
    "user-",
    "x".repeat(40),
    "https://github.com/user/repo",
    "https://github.com.evil.org/octo",
    "a?q=1",
    "a#b",
    "a/b",
    "a%2fb",
  ])
    assert.equal(github.username(name), "");
});

function activity(type, action, n = 3) {
  return Array.from({ length: n }, (_, i) => ({
    type,
    public: true,
    payload: { action },
    repo: { id: 1, name: "do-not-save" },
    created_at: "2026-01-0" + (i + 1) + "T12:00:00Z",
  }));
}

function commit(repo, day) {
  return {
    repository: { full_name: repo },
    commit: {
      author: {
        date: "2026-01-" + String(day).padStart(2, "0") + "T12:00:00Z",
      },
    },
  };
}

test("GitHub habits come from where the work goes, not how much of it there is", () => {
  for (const [type, action, id] of [
    ["IssuesEvent", "closed", "sre"],
    ["IssueCommentEvent", "created", "hot"],
    ["PullRequestReviewEvent", "created", "adult"],
  ]) {
    const result = github.read(activity(type, action));
    assert.equal(result.id, id);
    assert.equal(result.days, 3);
    assert.equal(result.repos, 1);
    assert.doesNotMatch(JSON.stringify(result), /do-not-save/);
  }
  // Pushing a lot, in bursts or not, says nothing about which job you do.
  const burst = activity("PushEvent", undefined, 100).map((e) => ({
    ...e,
    created_at: "2026-01-01T12:00:00Z",
  }));
  for (const events of [burst, activity("PullRequestEvent", "opened")])
    assert.equal(github.read(events).id, "smooth");
  // One repo over weeks reads as upkeep. The same commits across many repos read as starting things.
  const deep = Array.from({ length: 12 }, (_, i) => commit("me/app", i + 1));
  const wide = Array.from({ length: 12 }, (_, i) =>
    commit("me/app" + (i % 6), i + 1),
  );
  assert.equal(github.read([], deep).id, "sre");
  assert.match(
    github.read([], deep).evidence,
    /same repo on 12 different days/,
  );
  assert.equal(github.read([], wide).id, "slop");
  assert.match(github.read([], wide).evidence, /across 6 repos/);
  assert.doesNotMatch(JSON.stringify(github.read([], wide)), /me\/app/);
  const launches = activity("CreateEvent").map((e) => ({
    ...e,
    payload: { ref_type: "repository" },
  }));
  assert.equal(github.read(launches).id, "slop");
  // Comments where you don't ship count for more than replies in your own repo.
  const talk = (repo) =>
    activity("IssueCommentEvent", "created", 4).map((e) => ({
      ...e,
      repo: { id: 2, name: repo },
    }));
  const own = github.read([...activity("PushEvent"), ...talk("do-not-save")]);
  const away = github.read([...activity("PushEvent"), ...talk("someone/else")]);
  assert.equal(own.signals.away, 0);
  assert.equal(away.signals.away, 4);
  assert.ok(
    github.habits(away.signals)[0].weight >
      github.habits(own.signals)[0].weight,
  );
  assert.equal(
    github.read([
      ...activity("IssueCommentEvent", "created"),
      ...activity("PullRequestReviewEvent", "created"),
    ]).id,
    "smooth",
  );
  const few = github.read([
    ...activity("PushEvent", undefined, 2),
    ...activity("WatchEvent", "started"),
    ...activity("IssueCommentEvent", "edited"),
    ...activity("PullRequestReviewEvent", "created").map((e) => ({
      ...e,
      public: false,
    })),
  ]);
  assert.equal(few.total, 2);
  assert.equal(few.id, null);
  assert.equal(few.state, "stealth");
  assert.equal(github.read(launches).state, "counts");
  assert.deepEqual(github.read(launches).features, {
    signals: github.read(launches).signals,
    subject: null,
  });
  assert.equal(github.read([]).id, null);
  assert.deepEqual(Object.keys(few.signals), github.signalKeys);
});

test("PR openings never fabricate commits and commit-only cards show their sample", () => {
  const opened = activity("PullRequestEvent", "opened", 4).map((event, i) => ({
    ...event, repo: { id: i + 1, name: "me/app" + i },
  }));
  const prs = github.read(opened);
  assert.equal(prs.signals.spread, 0);
  assert.equal(prs.id, "smooth");
  assert.doesNotMatch(prs.evidence, /commits/i);
  const commits = opened.map((event, i) => commit(event.repo.name, i + 1));
  const only = github.read([], commits);
  assert.equal(only.id, "slop");
  assert.match(only.evidence, /Commits across 4 repos/);
  assert.deepEqual([only.total, only.days, only.repos], [4, 4, 4]);
  const both = github.read(opened, commits);
  assert.deepEqual([both.total, both.days, both.repos], [8, 4, 4]);
  assert.equal(github.read(opened, commits.slice(0, 1)).signals.spread, 1);
});

test("GitHub sends authored issue and PR titles and drops unrelated commits", async (t) => {
  const now = new Date().toISOString();
  const rows = [1, 2, 3].map((i) => ({
    user: { login: "octo" }, created_at: now, title: "Fix broken search " + i,
    html_url: "https://github.com/octo/demo/" + (i === 1 ? "issues/" : "pull/") + i,
    ...(i === 1 ? {} : { pull_request: {} }),
  }));
  let sent;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url === "/api/github") {
      sent = JSON.parse(opts.body);
      return new Response(null, { status: 503 });
    }
    if (url.includes("events/public")) return Response.json([]);
    if (url.includes("search/commits"))
      return Response.json({ items: [
        { ...commit("bad/repo", 1), author: { login: "other" },
          commit: { author: { date: now }, message: "Unrelated commit" } },
        { ...commit("bad/old", 1), author: { login: "octo" },
          commit: { author: { date: "2001-01-01" }, message: "Too old" } },
      ] });
    return Response.json({ items: decodeURIComponent(url).includes("is:issue")
      ? rows.slice(0, 1) : rows.slice(1) });
  });
  await github.compare("octo", new AbortController().signal);
  assert.deepEqual(sent.items.map((row) => row[0]), ["issue", "PR", "PR"]);
  assert.equal(sent.signals.commits, 0);
  assert.doesNotMatch(JSON.stringify(sent), /octo|demo|Unrelated|Too old/);
});

test("Commit labels and PR numbers are dropped before titles reach the model", () => {
  const now = Date.parse("2026-01-10T00:00:00Z");
  const row = (message, n) => ({
    commit: { author: { date: "2026-01-09T00:00:00Z" }, message },
    author: { login: "octo" },
    html_url: "https://github.com/octo/app/commit/" + String(n).repeat(40),
  });
  const { items } = github.collect(
    "octo",
    [
      row("fix(gateway): release memory after a request (#2246)", 1),
      row("[Fiber] Fix stale state after a render (#38566)", 2),
      row("feat!: add saved filters", 3),
      row("Release memory after a request", 4),
      row("Day 15 video transcript: sandboxes", 5),
      row("[app]: Servers panel lists ports", 6),
      row("Merge remote-tracking branch 'origin/main' into dev", 7),
    ],
    [],
    now,
  );
  assert.deepEqual(
    items.map((i) => i[3]),
    [
      "Release memory after a request",
      "Fix stale state after a render",
      "Add saved filters",
      "Day 15 video transcript: sandboxes",
      "Servers panel lists ports",
    ],
  );
});

test("A single public GitHub request omits credentials and handles common API failures", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json(activity("PushEvent")),
  );
  await assert.rejects(github.lookup("example.com/x"), /username/);
  assert.equal(f.mock.callCount(), 0);
  const signal = new AbortController().signal;
  assert.equal((await github.lookup("octo", signal)).id, "smooth");
  assert.equal(f.mock.callCount(), 1);
  assert.deepEqual(f.mock.calls[0].arguments, [
    "https://api.github.com/users/octo/events/public?per_page=100",
    {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal,
    },
  ]);
  for (const [status, msg] of [
    [404, /profile/],
    [429, /limiting/],
    [403, /limiting/],
    [503, /unavailable/],
    [200, /feed/],
  ]) {
    f.mock.mockImplementationOnce(async () => Response.json({}, { status }));
    await assert.rejects(github.lookup("octo"), msg);
  }
});

test("A missing handle, a failed lookup and a quiet profile stay distinct", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () =>
    Response.json({}, { status: 404 }),
  );
  const profile = github.create(() => {}, github.lookup);
  assert.equal(profile.state, null);
  await profile.start("ghost");
  assert.equal(profile.state, "missing");
  f.mock.mockImplementation(async () => Response.json({}, { status: 503 }));
  await profile.start("octo");
  assert.equal(profile.state, "failed");
  f.mock.mockImplementation(async () => {
    throw new TypeError("network");
  });
  await profile.start("octo");
  assert.equal(profile.state, "failed");
  f.mock.mockImplementation(async () => Response.json([]));
  await profile.start("quiet");
  assert.equal(profile.state, "stealth");
  profile.reset();
  assert.equal(profile.state, null);
});

class FakeStorage {
  constructor() {
    this.map = new Map();
  }
  get length() {
    return this.map.size;
  }
  key(i) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}
const stash = require("../prototype/stash.js");
function withStorage(t, store = new FakeStorage()) {
  globalThis.localStorage = store;
  t.after(() => delete globalThis.localStorage);
  return store;
}

test("Saved reads stay on the device under a hashed key and expire", (t) => {
  assert.equal(stash.get("gh1", "octo"), null);
  stash.set("gh1", "octo", { id: "sre" }, 1000);
  const store = withStorage(t);
  stash.set("gh1", "Octo", { id: "sre" }, 1000, 0);
  assert.deepEqual(stash.get("gh1", "octo", 999), { id: "sre" });
  assert.equal(stash.get("x1", "octo", 999), null);
  assert.doesNotMatch([...store.map.keys()].join(), /octo/i);
  assert.equal(stash.get("gh1", "octo", 1000), null);
  assert.equal(store.length, 0);
  // Writing prunes expired entries and leaves other sites' keys alone.
  store.setItem("other", "keep");
  stash.set("gh1", "old", { id: "hot" }, 10, 0);
  store.setItem("ofj:gh1:broken", "{");
  stash.set("x1", "new", { id: "slop" }, 1000, 50);
  assert.deepEqual([...store.map.keys()].length, 2);
  assert.equal(store.getItem("other"), "keep");
  store.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  stash.set("gh1", "full", { id: "sre" }, 1000);
});

test("A replayed GitHub lookup reuses a saved read but never a failure", async (t) => {
  const localStorage = withStorage(t);
  let calls = 0,
    answer = {
      id: "sre", state: "read",
      citations: [{ title: "Change login flow", url: "https://github.com/octo/demo/issues/1" }],
    };
  const load = async () => {
    calls++;
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const profile = github.create(() => {}, load, stash);
  await profile.start("octo");
  assert.equal(profile.receipt.citations.length, 1);
  assert.doesNotMatch([...localStorage.map.values()].join(), /octo|Change login flow|github\.com/i);
  profile.reset();
  await profile.start("OCTO");
  assert.deepEqual(profile.receipt.citations, []);
  stash.remove(profile.receipt);
  assert.equal(stash.get("gh1", "octo"), null);
  assert.equal(calls, 1);
  assert.equal(profile.receipt.id, "sre");
  assert.equal(profile.state, "read");
  answer = Object.assign(new Error("GitHub is unavailable."), {
    state: "failed",
  });
  await profile.start("ghost");
  await profile.start("ghost");
  assert.equal(calls, 3);
  assert.equal(profile.state, "failed");
  // Counts-only results keep for an hour, in case the model was only briefly down.
  answer = { id: "smooth", state: "counts" };
  await profile.start("quiet");
  const [key] = [...localStorage.map.keys()].filter((k) =>
    JSON.parse(localStorage.getItem(k)).value.state === "counts",
  );
  const { until } = JSON.parse(localStorage.getItem(key));
  assert.ok(until - Date.now() <= 36e5 && until - Date.now() > 35e5);
});

test("Edits and replay discard late GitHub replies even if the fetch ignores abort", async (t) => {
  const pending = [];
  t.mock.method(
    globalThis,
    "fetch",
    (_, opts) =>
      new Promise((resolve) => pending.push({ resolve, signal: opts.signal })),
  );
  const calls = [];
  withStorage(t);
  const profile = github.create((jump) => calls.push(jump), github.lookup, stash);
  const old = profile.start("old", true);
  const current = profile.start("new", true);
  assert.ok(pending[0].signal.aborted);
  pending[1].resolve(Response.json(activity("PushEvent")));
  await current;
  pending[0].resolve(Response.json([]));
  await old;
  assert.equal(profile.receipt.id, "smooth");
  assert.equal(profile.label, "@new");
  assert.equal(stash.get("gh1", "old"), null);
  assert.deepEqual(calls, [false, false, true]);
  const late = profile.start("late", true);
  profile.reset();
  assert.ok(pending[2].signal.aborted);
  pending[2].resolve(Response.json(activity("PushEvent")));
  await late;
  assert.equal(stash.get("gh1", "late"), null);
  assert.equal(profile.receipt, null);
  assert.equal(profile.hasName, false);
});

test("Only selected title lines leave the browser and a failed model preserves the basic card", async (t) => {
  const name = "octocat";
  const entry = (title, n = 0) => ({
    commit: {
      author: { date: new Date().toISOString() },
      message: title + "\nprivate body",
    },
    author: { login: name },
    html_url:
      "https://github.com/octocat/myrepo/commit/" + String(n).repeat(40),
  });
  const commits = [
    entry("octocat fixes myrepo import @abc abc@example.org"),
    entry("Schedule checks", 1),
    entry("Write release notes", 2),
    entry("Write release notes", 2),
    { ...entry("Spoofed author"), author: { login: "other" } },
    { ...entry("Offsite link"), html_url: "https://example.org/" },
  ];
  let status = 200,
    posted;
  const searches = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.startsWith("https://api.github.com/search/")) {
      searches.push(decodeURIComponent(url));
      return Response.json({ items: url.includes("commits") ? commits : [] });
    }
    if (url.startsWith("https://api.github.com/users/"))
      return Response.json(activity("PushEvent"));
    assert.equal(url, "/api/github");
    posted = opts.body;
    return Response.json(
      {
        id: "sre",
        points: { sre: 8, slop: 3, adult: 2, hot: 4 },
        first: 0,
        second: 2,
        what: { slop: 3, sre: 8, adult: 1, hot: 2, extra: 9 },
        headline: "You brought the test suite.",
        reason: "You followed up with a fix.",
      },
      { status },
    );
  });
  const load = () => github.compare(name, new AbortController().signal);
  const read = await load();
  assert.equal(read.id, "sre");
  assert.equal(read.state, "read");
  // The calibrator gets raw inputs, not role points.
  assert.deepEqual(read.features.subject, { slop: 3, sre: 8, adult: 1, hot: 2 });
  assert.equal(read.features.signals.pushes, 3);
  assert.equal(read.sampled, 3);
  assert.equal(read.citations[1].url, commits[2].html_url);
  assert.doesNotMatch(
    posted,
    /octocat|myrepo|abc|private body|github.com|Spoofed|Offsite/,
  );
  // Both search types should be requested explicitly.
  const issueSearches = searches.filter((u) => u.includes("/search/issues"));
  assert.equal(issueSearches.length, 2);
  assert.ok(
    issueSearches.some((u) => u.includes("author:octocat is:pull-request ")),
  );
  assert.ok(issueSearches.some((u) => u.includes("author:octocat is:issue ")));
  assert.ok(
    searches.some(
      (u) => u.includes("/search/commits") && u.endsWith("per_page=50"),
    ),
  );
  assert.match(posted, /"signals":\{"actions":3,"pushes":3/);
  assert.doesNotMatch(posted, /counts/);
  status = 429;
  const fallback = await load();
  assert.equal(fallback.id, "smooth");
  assert.equal(fallback.state, "counts");
});

async function githubFetch(url) {
  if (url.includes("/events/public"))
    return Response.json(activity("PushEvent"));
  if (url.includes("/search/commits"))
    return Response.json({
      items: [0, 1, 2].map((i) => ({
        commit: {
          author: { date: "1970-01-01T00:00:00Z" },
          message: "Fix regression " + i,
        },
        author: { login: "octocat" },
        html_url:
          "https://github.com/octocat/example/commit/" + String(i).repeat(40),
      })),
    });
  if (url.includes("/search/issues")) return Response.json({ items: [] });
  if (url === "/api/github")
    return Response.json({
      id: "sre",
      subject: "sre",
      points: { hot: 0, slop: 3, sre: 7, adult: 1 },
      headline: "You put out the fire.",
      reason: "You fixed the import.",
      first: 0,
      second: 1,
    });
  throw Error("Unexpected request");
}

test("One tap at the start, through launch and on the deck copies a complete independent quiz", async () => {
  const expected = require("../agent/quiz.cjs").pastePrompt();
  const writes = [];
  const { $, $$, click } = quiz(true, "dist/web/index.html", {
    navigator: { clipboard: { writeText: async text => writes.push(text) } },
  });
  async function handoff() {
    const scene = $("#scene");
    const buttons = $$(".agent-link, .prompt-link");
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].firstChild.textContent, "Make your agent do it");
    await buttons[0].onclick();
    assert.deepEqual(writes.splice(0), [expected]);
    assert.equal($(".agent-copy .agent-setup").href, "/agent");
    $(".agent-copy .action").click();
    assert.equal($("#scene"), scene);
  }
  for (let i = 0; i < 23; i++) {
    await handoff();
    click(0);
  }
  $('[aria-label="Next card"]').click();
  const current = $(".card").alt;
  await handoff();
  assert.equal($(".card").alt, current);
  $(".replay").click();
  await handoff();
});

test("Agent prompts carry only normalized public links, including pending reads, until replay", async () => {
  const expected = require("../agent/quiz.cjs").pastePrompt();
  let copied, requests = 0;
  const { $, toWork, answerWork, click } = quiz(true, "dist/web/play.html", {
    keepWork: true, xPilot: true, unified: false,
    fetch: () => { requests++; return new Promise(() => {}); },
    navigator: { clipboard: { writeText: async text => { copied = text; } } },
  });
  async function copy() {
    await $(".agent-link, .prompt-link").onclick();
    $(".agent-copy").close();
    return copied;
  }
  assert.equal(await copy(), expected);
  toWork();
  $("#work-input").value = "private work description";
  $("#work-github").value = "not a handle!";
  $("#work-x").value = "x.com/example/status/1";
  assert.equal(await copy(), expected);
  $("#work-github").value = "github.com/Octo-cat/";
  $("#work-x").value = "@some_one";
  const both = "My public profiles: https://github.com/Octo-cat and https://x.com/some_one\n" + expected;
  assert.equal(await copy(), both);
  assert.equal(requests, 0);
  answerWork();
  assert.equal(await copy(), both);
  for (let i = 3; i < 23; i++) click(0);
  assert.equal(await copy(), both);
  $(".x-link").click(); // Cancel this pending X read.
  assert.equal(await copy(), "My public profiles: https://github.com/Octo-cat\n" + expected);
  $(".replay").click();
  assert.equal(await copy(), expected);
  toWork();
  for (const id of ["work-input", "work-github", "work-x"]) assert.equal($("#" + id).value, "");
  assert.equal(await copy(), expected);
});

test("Both hosted quizzes copy the setup prompt in one tap without losing the current chat", async () => {
  const expected = require("../agent/quiz.cjs").pastePrompt();
  for (const page of ["index", "play"]) {
    const writes = [];
    const { $, click, timers, tick } = quiz(false, "dist/web/" + page + ".html", {
      keepWork: true,
      navigator: { clipboard: { writeText: async text => writes.push(text) } },
    });
    click(0);
    tick(300);
    click(0);
    tick(160);
    tick(420);
    click(0);
    tick(300);
    $("#work-input").value = "unsubmitted work description";
    $("#work-github").value = "octocat";
    await $(".prompt-link").onclick();
    assert.equal($(".agent-copy h2").textContent, "Prompt copied.");
    $(".agent-copy .action").click();
    assert.equal($("#work-input").value, "unsubmitted work description");
    assert.equal($("#work-github").value, "octocat");
    $(".work-skip").click();
    tick(420);
    const question = $("#scene");
    await $(".prompt-link").onclick();
    assert.deepEqual(writes, ["My public profiles: https://github.com/octocat\n" + expected, expected]);
    assert.ok($(".agent-copy[open]"));
    assert.equal(timers.size, 0);
    $(".agent-copy").close();
    assert.equal($(".agent-copy"), null);
    assert.equal($("#scene"), question);
    assert.equal(timers.size, 2);
    click(0);
    tick(300);
    assert.equal($("#count").textContent, "05 / 14");
  }
});

test("The speed round waits for manual prompt copying and resumes the same pair", async () => {
  const { $, click, timers, window } = quiz(true, "dist/web/index.html", {
    navigator: { clipboard: { writeText: async () => { throw Error("Denied"); } } },
  });
  for (let i = 0; i <= SPEED; i++) click(0);
  const pair = $(".duel");
  assert.ok(pair && $(".timer"));
  let selected;
  window.HTMLTextAreaElement.prototype.select = function () { selected = this.value; };
  try {
    await $(".prompt-link").onclick();
    assert.equal(selected, require("../agent/quiz.cjs").pastePrompt());
    assert.ok($(".agent-copy textarea").readOnly);
    assert.doesNotMatch($(".agent-copy h2").textContent, /copied/i);
    assert.equal(timers.size, 0);
    $(".agent-copy .action").click();
    assert.equal($(".duel"), pair);
    assert.equal(timers.size, 4);
    click(0);
    assert.notEqual($(".duel"), pair);
  } finally {
    delete window.HTMLTextAreaElement.prototype.select;
  }
});

test("Copy link writes only the page's public URL without opening Share or starting a quiz", async () => {
  for (const [page, path] of [["index", ""], ["play", "play"]]) {
    const writes = [];
    const { $, tick } = quiz(true, "dist/web/" + page + ".html", {
      navigator: { clipboard: { writeText: async text => writes.push(text) } },
    });
    const opener = $("#scene.intro");
    const copy = $(".copy-link");
    assert.equal(copy.type, "button");
    await copy.onclick();
    assert.deepEqual(writes, ["https://onlyfourjobs.com/" + path]);
    assert.equal(copy.textContent, "Copied!");
    tick(2000);
    assert.equal(copy.textContent, "Copy link");
    assert.equal($("#scene.intro"), opener);
    assert.equal($("#count").textContent, "01 / 14");
  }
});

test("A denied clipboard write offers selectable plain text instead of reporting success", async () => {
  const { $, $$, window } = quiz(true, "dist/web/index.html", {
    navigator: { clipboard: { writeText: async () => { throw Error("Denied"); } } },
  });
  let selected;
  window.HTMLInputElement.prototype.select = function () { selected = this.value; };
  try {
    await $(".copy-link").onclick();
    await $(".copy-link").onclick();
    assert.equal($$(".intro-tools input").length, 1);
    assert.equal(selected, "https://onlyfourjobs.com/");
    assert.equal($(".copy-link").textContent, "Copy link");
  } finally {
    delete window.HTMLInputElement.prototype.select;
  }
});

test("The landing page is Monday’s first scored decision, with no waiting or setup", () => {
  const monday = game.current([]);
  for (const file of ["dist/quiz.html", "dist/web/index.html", "dist/web/play.html"]) {
    const { $, $$, timers } = quiz(false, file);
    assert.ok($("#scene.intro.chat"));
    assert.equal($("#scene.intro h1").textContent, "Which one are you?");
    assert.match($(".intro .duration").textContent, /2 min/);
    assert.deepEqual($$(".job-names li").map(el => el.textContent), game.ids.map(id => game.roles[id].title));
    assert.equal($(".typing, #scene form, #scene input, .profile-invite, #github-start"), null);
    assert.doesNotMatch($("#scene").textContent, /Take the quiz/i);
    assert.equal($("#count").textContent, "01 / 14");
    assert.equal($(".hint").textContent, "Pick a reply");
    if (file.startsWith("dist/web/")) {
      const agent = $(".intro-title + .agent-link");
      assert.equal(agent, $("#scene button"));
      assert.ok($(".agent-link + .stamp + .chat"));
      assert.equal(agent.getAttribute("aria-label"), "Make your agent do it");
      assert.match($("#" + agent.getAttribute("aria-describedby")).textContent, /Copy a prompt for ChatGPT or Claude/);
    }
    assert.deepEqual($$(".msg").map(el => el.textContent), monday.messages.map(([, text]) => text));
    assert.deepEqual($$(".reply").map(el => el.textContent), Object.values(monday.choices).map(c => c.text));
    assert.equal(timers.size, 0);
    assert.equal($(".intro-tools a").href, "https://99d.substack.com/p/there-will-only-be-four-jobs");
  }
});

test("Only a chosen reply starts a play and selects Tuesday’s crisis", () => {
  const monday = game.current([]);
  for (const [i, id] of Object.keys(monday.choices).entries()) {
    const runs = [];
    const q = quiz(true, "dist/web/index.html", {
      withStats: true,
      fetch: async (url, opts) => {
        if (url === "/api/runs") runs.push(JSON.parse(opts.body));
        return new Response(null, { status: 204 });
      },
    });
    assert.deepEqual(runs.map(r => r.path), [[]]);
    q.$$(".reply")[i].click();
    assert.equal(q.$("#count").textContent, "02 / 14");
    assert.deepEqual(runs.map(r => r.path), [[], [id]]);
    assert.equal(runs[1].id, runs[0].id);
    assert.equal(runs[1].nudges, 0);
    assert.equal(runs[1].median, 0); // Reading the intro is not a scored delay.
    q.click(0);
    q.click(0);
    const tuesday = game.current([id, false, "hot"]);
    assert.equal(q.$("#count").textContent, "04 / 14");
    assert.deepEqual(q.$$(".msg").map(el => el.textContent), tuesday.messages.map(([, text]) => text));
    assert.equal(runs.at(-1).path.length, 3);
    q.click(0);
    assert.equal(runs.at(-1).path.length, 4);
    assert.equal(runs.at(-1).field, "declined");
  }
});

test("Work and profiles share one optional form after the third reply", async () => {
  const calls = [];
  const { $, $$, toWork, answerWork } = quiz(true, "dist/web/index.html", {
    keepWork: true, unified: false, xPilot: true,
    fetch: async (url, options) => {
      calls.push([url, options?.body]);
      if (url === "/api/work") return Response.json(salesRead);
      if (url === "/api/x") return Response.json(sampleTimeline);
      return githubFetch(url);
    },
  });
  assert.equal($(".agent-link").type, "button");
  toWork();
  assert.equal($$("form").length, 1);
  assert.equal($(".work-form details"), null);
  assert.deepEqual($$(".work-form input").map(i => i.id).sort(), ["work-github", "work-input", "work-x"]);
  assert.equal($$(".work-form button").length, 2);
  assert.equal($(".work-send").type, "submit");
  assert.equal($(".work-skip").type, "button");
  assert.match($(".work-form .profile-invite").textContent, /Yoni can see your handles and quiz answers/);
  assert.doesNotMatch($(".work-form").textContent, /public activity|appear on cards/i);
  assert.deepEqual(calls, []);
  answerWork("enterprise sales", { login: "not a handle!", handle: "@some_one" });
  assert.match($(".work-form .gh-error").textContent, /github.com/);
  assert.equal($("#work-input").value, "enterprise sales");
  assert.deepEqual(calls, []);
  answerWork("enterprise sales", { login: "github.com/octocat", handle: "x.com/some_one" });
  assert.equal($("#count").textContent, "04 / 14");
  await flushReads();
  assert.deepEqual(calls.filter(([u]) => u === "/api/work").map(([, b]) => JSON.parse(b)), [{ text: "enterprise sales" }]);
  assert.deepEqual(calls.filter(([u]) => u === "/api/x").map(([, b]) => JSON.parse(b).handle), ["some_one"]);
  assert.equal(calls.filter(([u]) => u.includes("/users/octocat/events/public")).length, 1);
});

test("Skip ignores invalid drafts and never sends handles or a job description", async () => {
  const requests = [], runs = [], copies = [];
  const q = quiz(true, "dist/web/index.html", {
    keepWork: true, xPilot: true, withStats: true,
    navigator: { clipboard: { writeText: async text => copies.push(text) } },
    fetch: async (url, opts) => {
      if (url === "/api/runs") runs.push(JSON.parse(opts.body));
      else requests.push([url, opts.method || "GET"]);
      return url === "/api/x" ? Response.json({ available: true }) : new Response(null, { status: 204 });
    },
  });
  assert.deepEqual(requests, []);
  q.toWork();
  await flushReads();
  assert.deepEqual(requests, [["/api/x", "GET"]]);
  q.$("#back").click();
  q.click(0);
  await flushReads();
  q.answerWork("private job", { login: "private-handle", handle: "invalid handle!" });
  assert.ok(q.$(".work-form .gh-error").textContent);
  q.answerWork(null);
  assert.equal(q.$("#count").textContent, "04 / 14");
  await q.$(".prompt-link").onclick();
  assert.deepEqual(copies, [require("../agent/quiz.cjs").pastePrompt()]);
  q.$(".agent-copy").close();
  q.click(0);
  assert.equal(runs.at(-1).field, "declined");
  assert.equal(runs.at(-1).profiles.entered, 0);
  assert.doesNotMatch(JSON.stringify(runs), /private job|private-handle|invalid handle/);
  assert.deepEqual(requests, [["/api/x", "GET"]]);
});

test("Keyboard shortcuts leave links and work fields alone and digits choose replies", () => {
  const { $, click, window, document } = quiz(true, "dist/web/index.html", {
    keepWork: true, xPilot: true,
  });
  const press = (el, key) => {
    const e = new window.Event("keydown", { bubbles: true, cancelable: true });
    Object.defineProperty(e, "key", { value: key });
    el.dispatchEvent(e);
    return e;
  };
  for (const link of document.querySelectorAll(".intro a, .intro button")) {
    assert.equal(press(link, "Enter").defaultPrevented, false);
    assert.ok($("#scene.intro"));
  }
  press(document.body, "Enter");
  assert.ok($("#scene.intro"));
  press(document.body, "4");
  assert.equal($("#count").textContent, "02 / 14");
  click(0);
  click(0);
  for (const field of document.querySelectorAll(".work-form input")) {
    for (const key of ["1", "Backspace", "Enter"]) {
      assert.equal(press(field, key).defaultPrevented, false);
      assert.ok($("#scene.work"));
    }
  }
  press(document.body, "1");
  assert.ok($("#scene.work"));
});

// Plays a hosted quiz to the results with a given reply to the work question.
async function playWithWork(reply, read) {
  const sent = [];
  const fetch = async (url, options) => {
    if (url === "/api/work") {
      sent.push(JSON.parse(options.body));
      return read ? Response.json(read) : new Response(null, { status: 503 });
    }
    return new Response(null, { status: 404 });
  };
  const game_ = quiz(true, "dist/web/index.html", { fetch, keepWork: true });
  const { $, click, answerWork } = game_;
  for (let i = 0; i < 3; i++) click(0);
  assert.ok($("#scene.work"));
  assert.match($("#scene.work").textContent, /what do you actually do here/);
  assert.ok($(".work-skip"));
  assert.equal($(".work-form label").htmlFor, "work-input");
  answerWork(reply);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  for (let i = 3; i < 21; i++) click(0);
  return { ...game_, sent };
}
const salesRead = {
  field: "sales",
  label: "Enterprise Sales",
  roasts: {
    slop: "You demo features the roadmap hasn't heard of yet.",
    sre: "Your CRM has fewer duplicates than the product has bugs.",
    adult: "You've talked three deals out of closing because the customer wasn't ready.",
    hot: "Procurement sends you a holiday card.",
    smooth: "Your pipeline is balanced, which means nothing is closing.",
  },
  chat: "who let sales demo the build that doesn't exist yet",
  headline: "Local Rep Sells Feature Before Standup Ends",
};

test("What you do goes to the AI once, and its lines reach the chat, the paper and two cards", async () => {
  const { $, $$, click, sent } = await playWithWork("  enterprise   sales ", salesRead);
  assert.deepEqual(sent, [{ text: "enterprise sales" }]);
  // Six o'clock: Jo has one more line.
  assert.ok($$(".msg").some((m) => m.textContent === salesRead.chat));
  click(0);
  assert.match($(".paper .brief").textContent, /Local Rep/);
  click(0);
  const alts = [];
  for (let i = 0; i < 5; i++) {
    alts.push($(".card").alt);
    $('[aria-label="Next card"]').click();
  }
  // The blind spot carries the roast for your job, labeled with your work.
  assert.match(alts[0], /^1 of 7\. /);
  const title = alts[0].split(". ")[1];
  const id = game.ids.find((k) => game.roles[k].title === title);
  assert.ok(id, alts[0]);
  assert.ok(alts[4].startsWith("5 of 7. " + title + "  ·  Enterprise Sales."));
  assert.ok(alts[4].endsWith(salesRead.roasts[id]));
  // Nothing typed is ever shown back.
  assert.ok(alts.every((a) => !a.includes("enterprise sales")));
});

test("Skipping the work question gets the Classified jokes and makes no request", async () => {
  const { $, $$, click, sent } = await playWithWork(null, salesRead);
  assert.equal(sent.length, 0);
  assert.ok($$(".msg").some((m) => /don't know what you do/.test(m.textContent)));
  click(0);
  assert.match($(".paper .brief").textContent, /Sources Unable To Confirm/);
});

test("If the AI is unavailable the results are the regular ones", async () => {
  const { $, $$, click, sent } = await playWithWork("product", null);
  assert.equal(sent.length, 1);
  assert.equal($$(".msg").length, game.epilogue(balanced, { ms: [], undos: 0, nudged: 0 }).messages.length);
  click(0);
  assert.equal($(".paper .brief"), null);
  click(0);
  for (let i = 0; i < 4; i++) $('[aria-label="Next card"]').click();
  const alt = $(".card").alt;
  assert.ok(!alt.includes("·"), alt);
  assert.ok(Object.values(salesRead.roasts).every((r) => !alt.includes(r)));
});

test("Work is skippable after Monday and Back never repeats a submitted or skipped question", () => {
  for (const reply of ["sales", null]) {
    const { $, click, answerWork } = quiz(true, "dist/web/index.html", { keepWork: true });
    for (let i = 1; i <= 3; i++) {
      assert.equal($("#work-input"), null);
      assert.equal($("#count").textContent, "0" + i + " / 14");
      click(0);
    }
    assert.ok($("#scene.work"));
    assert.equal($("#back").disabled, false);
    $("#back").click();
    assert.equal($("#count").textContent, "03 / 14");
    click(1);
    assert.ok($("#scene.work"));
    answerWork(reply);
    assert.equal($("#count").textContent, "04 / 14");
    $("#back").click();
    assert.equal($("#count").textContent, "03 / 14");
    click(2);
    assert.equal($("#count").textContent, "04 / 14");
    assert.equal($("#scene.work"), null);
  }
});

test("The offline file plays straight through Monday without profiles, agents or work", () => {
  const { $, click } = quiz(true, "dist/quiz.html", { keepWork: true });
  assert.equal($(".agent-link, .profile-field"), null);
  for (let i = 0; i < 3; i++) click(0);
  assert.equal($("#count").textContent, "04 / 14");
  assert.ok($("#scene.chat"));
});

test("Back to Monday keeps profile setup off the first decision", () => {
  const { $, click } = quiz(true, "dist/web/index.html", { unified: false });
  const trigger = $("#scene.intro button.agent-link");
  assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
  assert.equal(trigger.firstChild.textContent, "Make your agent do it");
  click(0);
  $("#back").click();
  assert.ok($("#scene.chat"));
  assert.equal($("#github-start, .profile-field, #scene input"), null);
});

test("Adding, editing and removing GitHub always targets the last card", async () => {
  const { $, $$, click, tick } = quiz(true, "dist/web/index.html", {
    unified: false,
    fetch: githubFetch,
  });
  for (let i = 0; i < 21; i++) click(0);
  click(0);
  click(0);
  assert.equal($$(".dots button").length, 7);
  async function submit() {
    $("#gh-user").value = "octocat";
    $(".github-dialog form").onsubmit({ preventDefault() {} });
    await new Promise((resolve) => setImmediate(resolve));
    assert.match($(".card").alt, /9 of 9/);
    assert.match($(".actions a").download, /-github\.png$/);
    assert.equal($("#why").textContent, "See evidence");
    assert.match(
      $("#github-results .github-link").textContent,
      /Back to my result/,
    );
  }
  assert.doesNotMatch($(".card").alt, /@octocat/);
  $("#github-results .github-link").click();
  await submit();
  $("#why").click();
  assert.equal($$(".github-source").length, 2);
  $(".review-head button").click();
  $('[aria-label="Previous card"]').click();
  assert.match($(".actions a").download, /-references\.png$/);
  assert.match($(".card").alt, /GitHub says SRE.+You put out the fire/);
  // The player's handle appears on the card. Titles never do.
  assert.match($(".card").alt, /^8 of 9\. @octocat\. /);
  assert.doesNotMatch($(".card").alt, /Fix regression/);
  assert.equal($("#why").textContent, "Why this result?");
  $("#github-results .github-link").click();
  assert.equal($("#why").textContent, "See evidence");
  $(".github-edit").click();
  await submit();
  $(".github-edit").click();
  $(".gh-clear").click();
  assert.match($(".card").alt, /1 of 7/);
  assert.doesNotMatch($(".card").alt, /@octocat/);
  assert.equal($$(".dots button").length, 7);
  $('[aria-label="Previous card"]').click();
  assert.match($(".card").alt, /7 of 7/);
});

test("A repeated X lookup on the same device reuses the saved read", async () => {
  const requests = [];
  const result = {
    mode: "ai",
    line: "You make the demo before lunch.",
    evidence: "Quick prototypes",
    examples: [
      { post: 1, observation: "You tested a new checkout with buyers." },
      { post: 3, observation: "You made a mockup to settle a debate." },
    ],
    total: 8,
    replies: 1,
    threads: 1,
    quotes: 0,
    points: { slop: 5, sre: 1, hot: 1, adult: 0 },
    id: "slop",
  };
  const localStorage = new FakeStorage();
  const fetch = async (url, opts) => {
    if (url !== "/api/x") return githubFetch(url);
    requests.push(JSON.parse(opts.body));
    return Response.json(result);
  };
  const { $, click, tick } = quiz(true, "dist/web/index.html", {
    unified: false,
    xPilot: true,
    fetch,
    localStorage,
  });
  for (let i = 0; i < 21; i++) click(0);
  click(0);
  click(0);
  const lookup = async (handle) => {
    $(".x-link").click();
    $("#x-user").value = handle;
    await $(".x-dialog form").onsubmit({ preventDefault() {} });
  };
  await lookup("@example");
  assert.match($(".card").alt, /X says Slop Cannon/);
  assert.doesNotMatch([...localStorage.map.keys()].join(), /example/i);
  await lookup("https://x.com/Example");
  assert.equal(requests.length, 1);
  assert.match($(".card").alt, /X says Slop Cannon/);
  $(".x-link").click();
  $(".x-dialog .gh-clear").click();
  assert.doesNotMatch($(".card").alt, /X says/);
  assert.equal(localStorage.length, 0);
  await lookup("@example");
  assert.equal(requests.length, 2);
  await lookup("@someoneelse");
  assert.equal(requests.length, 3);
});

test("X requires a deliberate lookup, keeps both optional cards and clears on replay", async () => {
  const requests = [];
  let reply;
  const fetch = (url, opts) => {
    if (url !== "/api/x") return githubFetch(url);
    requests.push(JSON.parse(opts.body));
    return new Promise((resolve) => {
      reply = resolve;
    });
  };
  const { $, $$, click, toWork, answerWork } = quiz(true, "dist/web/index.html", {
    keepWork: true, unified: false,
    xPilot: true,
    fetch,
  });
  toWork();
  assert.equal($("#work-x").value, "");
  answerWork(null);
  for (let i = 3; i < 21; i++) click(0);
  click(0);
  click(0);
  $(".x-link").click();
  const submit = () => $(".x-dialog form").onsubmit({ preventDefault() {} });
  $("#x-user").value = "x.com/example/status/123";
  await submit();
  assert.equal(requests.length, 0);
  $("#x-user").value = "https://x.com/example";
  const first = submit();
  await submit();
  assert.equal(requests.length, 1);
  assert.deepEqual(Object.keys(requests[0]).sort(), [
    "consent",
    "handle",
    "visit",
  ]);
  assert.equal(requests[0].consent, "x-ai-v2");
  assert.equal(requests[0].handle, "example");
  reply(new Response(null, { status: 429 }));
  await first;
  assert.match($(".x-dialog .gh-error").textContent, /10 minutes/);
  assert.equal($$(".dots button").length, 7);
  const result = {
    mode: "ai",
    line: "You make the demo before lunch.",
    evidence: "Quick prototypes",
    examples: [
      {post: 1, observation: "You tested a new checkout with buyers."},
      {post: 3, observation: "You made a mockup to settle a debate."},
    ],
    total: 8,
    replies: 1,
    threads: 1,
    quotes: 0,
    points: { slop: 5, sre: 1, hot: 1, adult: 0 },
    id: "slop",
  };
  const second = submit();
  reply(Response.json(result));
  await second;
  assert.match($(".card").alt, /9 of 9.+X says Slop Cannon/);
  // A successful edit commits the handle to the deck.
  assert.match($(".card").alt, /^9 of 9\. @example\. /);
  assert.match($(".actions a").download, /-x\.png$/);
  $("#why").click();
  assert.match($(".breakdown").textContent, /The X read/);
  assert.match($(".breakdown").textContent, /mockup to settle a debate/);
  assert.match($(".breakdown").textContent, /Slop Cannon · 5\/10/);
  assert.equal(
    $(".breakdown .summary").textContent,
    "8 public posts · 1 reply to others · 1 reply to yourself · 0 quote posts",
  );
  $(".review-head button").click();
  $("#github-results .github-link").click();
  $("#gh-user").value = "octocat";
  $(".github-dialog form").onsubmit({ preventDefault() {} });
  await new Promise((resolve) => setImmediate(resolve));
  assert.match($(".card").alt, /9 of 10/);
  $('[aria-label="Reference check"]').click();
  assert.match($(".card").alt, /Quiz says .+GitHub says SRE.+X says Slop Cannon/);
  // With both handles, X signs the card. GitHub titles never appear.
  assert.match($(".card").alt, /^8 of 10\. @example\. /);
  assert.doesNotMatch($(".card").alt, /octocat|Fix regression/);
  $('[aria-label="GitHub comparison"]').click();
  $('[aria-label="Next card"]').click();
  assert.match($(".card").alt, /10 of 10.+X says/);
  $(".github-edit").click();
  $(".gh-clear").click();
  assert.match($(".card").alt, /9 of 9.+X says/);
  $(".x-link").click();
  $(".x-dialog .gh-clear").click();
  assert.match($(".card").alt, /1 of 7/);
  $(".x-link").click();
  $("#x-user").value = "@example";
  const late = submit();
  $(".x-dialog .gh-close").click();
  reply(Response.json(result));
  await late;
  assert.equal($$(".dots button").length, 7);
  $(".x-link").click();
  $("#x-user").value = "@example";
  const third = submit();
  reply(Response.json({ ...result, id: null }));
  await third;
  assert.match($(".card").alt, /Too close to call/);
  for (const reason of ["mixed", "single", "thin", "copy"]) {
    $(".x-link").click();
    $("#x-user").value = "@example";
    const pending = submit();
    const examples = [
      { role: "slop", post: 1, observation: "You tried a quick sketch." },
      { role: "adult", post: 2, observation: "You protected the weekend." },
    ].slice(0, reason === "mixed" ? 2 : reason === "single" ? 1 : 0);
    reply(Response.json({ total: 8, replies: 2, threads: 0, quotes: 0, id: null, mode: "unclear", reason, examples }));
    await pending;
    const alt = $(".card").alt;
    if (reason === "mixed") assert.match(alt, /Split decision.+Slop Cannon.+Adult/);
    if (reason === "single") assert.match(alt, /One clue.+Slop Cannon/);
    if (reason === "thin") assert.match(alt, /No clear pattern/);
    if (reason === "copy") assert.match(alt, /Counts only/);
    $("#why").click();
    assert.equal($$(".breakdown .decision").length, examples.length);
    assert.doesNotMatch($(".breakdown").textContent, /post\s*#?\d/i);
    if (examples.length) assert.match($(".breakdown").textContent, /What stood out.*Slop Cannon/);
    assert.equal($$(".breakdown .score").length, 0);
    $(".review-head button").click();
  }
  $(".replay").click();
  toWork();
  assert.equal($("#work-x").value, "");
  answerWork(null);
  for (let i = 3; i < 21; i++) click(0);
  click(0);
  click(0);
  assert.equal($$(".dots button").length, 7);
});

test("X cards show concrete examples without internal sample positions", () => {
  const render = vm.runInNewContext(
    fs.readFileSync("prototype/results.js", "utf8") +
      "\n(read, canvas) => renderCard({ id: 'slop' }, null, xPage, read, canvas)",
    { game },
  );
  const examples = [
    { post: 3, role: "adult", observation: "You ask who owns the deadline." },
    { post: 11, role: "sre", observation: "You check which clock the graph uses." },
    { post: 25, role: "hot", observation: "You explain the impact on the support team." },
  ];
  for (const read of [
    { id: "hot", total: 25, line: "You know where the story loses people.", examples },
    { id: null, total: 25, reason: "mixed", examples: examples.slice(0, 2) },
    { id: null, total: 25, reason: "single", examples: examples.slice(0, 1) },
  ]) {
    const labels = [];
    const ctx = {
      fillRect() {},
      measureText: (s) => ({ width: s.length * 18 }),
      fillText: (s) => labels.push(s),
    };
    const canvas = { getContext: () => ctx };
    const { alt } = render(read, canvas);
    assert.deepEqual([canvas.width, canvas.height], [1080, 1350]);
    for (const copy of [labels.join(" "), alt]) {
      assert.doesNotMatch(copy, /post\s*#?\d/i);
      assert.match(copy, /who owns the deadline/);
      if (read.examples.length > 1) assert.match(copy, /which clock/);
      assert.doesNotMatch(copy, /support team/);
      if (read.id) assert.match(copy, /In the wild/i);
    }
  }
});

test("X at the work step validates both fields and adds a timeline without changing the quiz", async () => {
  const requests = [];
  let reply, captionReply;
  const { $, $$, toWork, answerWork, click, window } = quiz(true, "dist/web/index.html", {
    keepWork: true, unified: false,
    xPilot: true,
    fetch(url, opts) {
      requests.push([url, JSON.parse(opts.body)]);
      if (url === "/api/portrait")
        return new Promise(resolve => { captionReply = resolve; });
      return new Promise((resolve) => { reply = resolve; });
    },
  });
  toWork();
  assert.deepEqual(
    $$(".profile-field input").map((i) => i.id).sort(),
    ["work-github", "work-x"],
  );
  const type = (id, value) => {
    $("#" + id).value = value;
    $("#" + id).dispatchEvent(new window.Event("input"));
  };
  type("work-x", "x.com/example/status/12");
  answerWork();
  assert.match($(".gh-error").textContent, /X handle/);
  type("work-x", "example");
  assert.equal($(".gh-error").textContent, "");
  assert.equal($("#work-x").hasAttribute("aria-invalid"), false);
  type("work-x", "");
  type("work-github", "bad handle!");
  answerWork();
  assert.match($(".gh-error").textContent, /github.com/);
  type("work-github", "octocat");
  assert.equal($(".gh-error").textContent, "");
  type("work-x", "x.com/example/status/12");
  answerWork();
  assert.match($(".gh-error").textContent, /X handle/);
  type("work-x", "https://x.com/example");
  type("work-github", "bad handle!");
  answerWork();
  assert.equal(requests.length, 0);
  type("work-github", "");
  answerWork();
  assert.equal(requests.length, 1);
  assert.equal(requests[0][0], "/api/x");
  assert.equal(requests[0][1].consent, "x-ai-v2");
  assert.equal(requests[0][1].handle, "example");
  assert.equal($("#count").textContent, "04 / 14");
  $("#back").click();
  click(0);
  assert.equal($("#count").textContent, "04 / 14");
  assert.equal(requests.length, 1);
  for (let i = 3; i < 23; i++) click(0);
  assert.match($(".x-link").textContent, /Reading X/);
  const original = $(".card").alt;
  reply(Response.json({
    version: 2, total: 25, replies: 12, threads: 1, quotes: 2,
    id: "adult", mode: "ai", line: "You check who pays for the shortcut.",
    examples: [
      { post: 3, observation: "You ask who gets left behind." },
      { post: 25, observation: "You consider how the new shift affects drivers." },
    ],
    ambiguity: "One discussion also explored a new possibility.",
  }));
  await new Promise((done) => setImmediate(done));
  assert.equal($(".card").alt.replace("of 9", "of 7"), original);
  $(".x-link").click();
  assert.match($(".card").alt, /9 of 9.+X says Adult.+new shift/);
  assert.match($(".actions a").download, /-x\.png$/);
  $("#why").click();
  assert.equal($$(".breakdown .score").length, 0);
  assert.match($(".breakdown").textContent, /In the wild/);
  assert.match($(".breakdown").textContent, /who gets left behind/);
  assert.match($(".breakdown").textContent, /new shift affects drivers/);
  assert.doesNotMatch($(".breakdown").textContent, /post\s*#?\d/i);
  assert.match($(".breakdown").textContent, /new possibility/);
  $(".review-head button").click();
  $(".x-link").click();
  $(".x-dialog .gh-clear").click();
  assert.equal($(".card").alt, original);
  const job = game.ids.find(k => game.roles[k].title === $("#scene h2").textContent) || "smooth";
  const enabled = fs.readFileSync("dist/web/index.html", "utf8").includes("/api/portrait") &&
    (job === "adult" || job === "smooth");
  assert.equal(requests.length, enabled ? 2 : 1);
  if (enabled) {
    assert.equal(requests[1][0], "/api/portrait");
    assert.deepEqual(requests[1][1], {
      job,
      x: ["You ask who gets left behind.", "You consider how the new shift affects drivers."],
    });
    captionReply(Response.json(["you check the shift.", "drivers get a veto."]));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal($(".card").alt, original);
  }
});

test("Canceled and replayed X reads cannot add stale cards", async () => {
  for (const replay of [false, true]) {
    let reply, signal;
    const { $, $$, toWork, answerWork, click } = quiz(true, "dist/web/index.html", {
      keepWork: true, unified: false,
      xPilot: true,
      fetch(url, opts) {
        assert.equal(url, "/api/x");
        signal = opts.signal;
        return new Promise((resolve) => { reply = resolve; });
      },
    });
    const finish = (handle) => {
      toWork();
      answerWork("", { handle });
      for (let i = 3; i < 23; i++) click(0);
    };
    finish("@example");
    $(replay ? ".replay" : ".x-link").click();
    assert.equal(signal.aborted, true);
    reply(Response.json({ version: 2, total: 0, id: null, mode: "sparse" }));
    await new Promise((done) => setImmediate(done));
    if (replay) finish();
    assert.match($(".x-link").textContent, /Compare with X/);
    assert.equal($$(".dots button").length, 7);
  }
});

// One profile (PROFILE flag). Without combined scores nothing changes.
test("Combined scores recompute every leader field, and none means the exact quiz result", () => {
  for (const id of game.ids) {
    const a = consistent(id);
    const plain = game.result(a);
    assert.deepEqual(game.result(a, undefined, undefined), plain);
    assert.ok(!plain.combined);
    assert.equal(plain.quiz.id, plain.id);
    // A malformed vector is ignored, never half-applied.
    for (const bad of [{ slop: 11, sre: 0, adult: 0, hot: 0 }, { slop: 1, sre: 1, adult: 1 }, { slop: NaN, sre: 1, adult: 1, hot: 1 }])
      assert.equal(game.result(a, undefined, bad).id, plain.id);
    const other = game.ids.find((k) => k !== id);
    const third = game.ids.find((k) => k !== id && k !== other);
    const scores = Object.fromEntries(game.ids.map((k) => [k, k === other ? 9 : k === third ? 6 : 1]));
    const c = game.result(a, undefined, scores);
    assert.equal(c.combined, true);
    assert.equal(c.id, other);
    assert.equal(c.runner, third);
    assert.equal(c.comp.type, other + "/" + third);
    assert.deepEqual(c.points, scores);
    // The quiz-only result rides along untouched.
    assert.equal(c.quiz.id, plain.id);
    assert.deepEqual(c.quiz.points, plain.points);
  }
  // Ties go to the quiz order. Flat, strong scores are Smooth.
  const a = consistent("hot");
  const order = game.result(a).order;
  const tie = Object.fromEntries(game.ids.map((k) => [k, k === order[1] || k === order[2] ? 7 : 2]));
  assert.equal(game.result(a, undefined, tie).id, order[1]);
  assert.equal(game.result(a, undefined, { slop: 6, sre: 5, adult: 6, hot: 6 }).id, "smooth");
});

const profileReply = (top, reasonSource = "github") => ({
  version: "profile-v1",
  combined: Object.fromEntries(game.ids.map((k) => [k, k === top ? 9 : 3])),
  bySource: {
    quiz: { slop: 4, sre: 4, adult: 4, hot: 4 },
    github: Object.fromEntries(game.ids.map((k) => [k, k === top ? 8 : 2])),
  },
  reasons: [{ source: reasonSource, text: "Your reviews tipped a close call." }],
});
// Plays a hosted, unified quiz to the results. Replies come from the given handlers.
function playProfile({ login = "", scorer, handle = "", timeline, localStorage, navigator = {} }) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push([url, options?.body ? JSON.parse(options.body) : null]);
    if (url === "/api/profile") return scorer(JSON.parse(options.body));
    if (url === "/api/x") return timeline();
    return githubFetch(url, options);
  };
  // The final's option order is random. Pin it so every run plays the same quiz.
  const fixed = Object.assign(Object.create(Math), { random: () => 0.9 });
  const q = quiz(true, "dist/web/index.html", {
    fetch, keepWork: true, unified: true, xPilot: !!handle, Math: fixed, localStorage, navigator, File, atob,
  });
  q.toWork();
  q.answerWork("", { login, handle });
  return { ...q, calls };
}
async function toResults(q, ...secondChoiceAt) {
  assert.equal(q.$("#count").textContent, "04 / 14");
  await flushReads();
  for (let i = 3; i < 21; i++) q.click(secondChoiceAt.includes(i) ? 1 : 0);
  q.click(0);
  q.click(0);
  await flushReads();
}
const quizTitle = (() => {
  let title;
  return async () => {
    if (title) return title;
    const q = playProfile({ scorer: () => assert.fail("No receipts, no call") });
    await toResults(q);
    return (title = q.$("#scene h2").textContent);
  };
})();

test("Hosted retakes mark the finished play and link to a clean quiz from any card", async () => {
  for (const file of ["index", "play"]) {
    const sent = [];
    const q = quiz(true, "dist/web/" + file + ".html", {
      keepWork: true, withStats: true, unified: true,
      fetch: async (url, opts) => {
        if (url === "/api/runs") sent.push(JSON.parse(opts.body));
        return new Response(null, {status: 204});
      },
    });
    q.toWork();
    q.answerWork(null);
    await toResults(q);
    q.$('[aria-label="Next card"]').click();
    const link = q.$("a.replay");
    assert.equal(link.getAttribute("href"), "/play?via=replay");
    assert.equal(link.textContent, "Retake quiz");
    const before = sent.at(-1);
    assert.ok(before.seen && before.profiles.job);
    link.click();
    assert.deepEqual(sent.at(-1), { ...before, replay: true, seq: before.seq + 1, seconds: sent.at(-1).seconds });
  }
});

test("One profile with no receipts makes no scoring call and adds no source cards", async () => {
  const q = playProfile({ scorer: () => assert.fail("No receipts, no call") });
  await toResults(q);
  assert.equal(q.calls.filter(([u]) => u === "/api/profile").length, 0);
  // The five quiz cards plus the two quiz bonus cards. No GitHub, X or reference card.
  const labels = q.$$(".dots button").map((b) => b.getAttribute("aria-label"));
  assert.deepEqual(labels.slice(5), ["Under pressure", "Cofounder wanted"]);
  assert.match(q.$("#github-results .github-link").textContent, /^＋ Add (X or )?GitHub$/);
  q.$("#github-results .github-link").click();
  assert.doesNotMatch(q.$(".receipts-dialog").textContent, /don.t have|not added/i);
  assert.equal(q.$(".receipts-dialog .github-edit"), null);
  assert.equal(q.$(".bonus-title"), null);
});

test("GitHub receipts can move the result, add no source cards and never send the handle", async () => {
  const before = await quizTitle();
  const flip = game.ids.find((k) => game.roles[k].title !== before);
  const q = playProfile({ login: "octocat", scorer: () => Response.json(profileReply(flip)) });
  await toResults(q);
  const [, body] = q.calls.find(([u]) => u === "/api/profile");
  assert.equal(body.github.state, "read");
  assert.ok(body.github.features.signals);
  assert.deepEqual(body.x, { state: "skipped" });
  assert.doesNotMatch(JSON.stringify(body), /octocat|Fix regression|github\.com/);
  assert.equal(q.$("#scene h2").textContent, game.roles[flip].title);
  const labels = q.$$(".dots button").map((b) => b.getAttribute("aria-label"));
  assert.equal(labels.length, 7);
  assert.ok(!labels.some((l) => /GitHub|X comparison|Reference/.test(l)));
  assert.match(q.$("#github-results .github-link").textContent, /^@octocat$/);
  q.$('[aria-label="Next card"]').click();
  q.$('[aria-label="Next card"]').click();
  assert.match(q.$(".card").alt, /Your receipts moved you\. QUIZ \+ GITHUB\./);
  q.$("#why").click();
  assert.equal(q.$(".scoring").hasAttribute("open"), false);
  assert.match(q.$(".scoring").textContent, /GitHub · Your reviews tipped a close call/);
  assert.ok(q.$(".scoring .source-scores"));
  assert.ok(q.$(".card").alt.includes("Your receipts moved you"));
  q.$('[aria-label="Previous card"]').click();
  assert.ok(q.$(".card").alt.includes(q.$(".read-story").textContent));
  assert.match(q.$(".breakdown").textContent, /Quiz and receipts scored together/);
  assert.match(q.$(".breakdown").textContent, /Combined scores · out of 10/);
  assert.match(q.$(".breakdown").textContent, /Quiz points before receipts/);
  assert.doesNotMatch(q.$(".breakdown").textContent, /Your points come from the quiz/);
  q.$(".review-head button").click();
  // Removing GitHub goes straight back to the quiz result, with a note.
  q.$("#github-results .github-link").click();
  q.$(".receipts-dialog .github-edit").click();
  for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
  assert.equal(q.$("#scene h2").textContent, before);
  assert.match(q.$(".moved").textContent, new RegExp("Your result changed\\. " + game.roles[flip].title + " → " + before));
});

test("A failed scorer leaves the quiz result and explains the fallback", async () => {
  const q = playProfile({
    login: "octocat",
    scorer: () => new Response(null, { status: 503 }),
  });
  await toResults(q);
  assert.equal(q.$("#scene h2").textContent, await quizTitle());
  q.$("#why").click();
  assert.match(q.$(".breakdown").textContent, /scorer didn't answer/);
});

test("Slow receipts wait four seconds, then a late answer updates the result once", async () => {
  const before = await quizTitle();
  const flip = game.ids.find((k) => game.roles[k].title !== before);
  let reply;
  const q = playProfile({ login: "octocat", scorer: () => new Promise((r) => (reply = r)) });
  await toResults(q);
  assert.match(q.$("#scene").textContent, /Checking your receipts/);
  q.tick(4000);
  assert.equal(q.$("#scene h2").textContent, before);
  assert.equal(q.$(".moved"), null);
  assert.match(q.$("#github-results").textContent, /Checking profiles/);
  assert.equal(q.$(".actions a").getAttribute("href"), null);
  assert.equal(q.$(".actions a").getAttribute("aria-disabled"), "true");
  q.$("#why").click();
  const dialog = q.$(".breakdown");
  assert.equal(dialog.querySelector("h2").textContent, before);
  reply(Response.json(profileReply(flip)));
  for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
  assert.equal(q.$("#scene h2").textContent, game.roles[flip].title);
  assert.match(q.$(".moved").textContent, /Your result changed/);
  assert.ok(q.$(".actions a").getAttribute("href"));
  assert.equal(q.$(".actions a").getAttribute("aria-disabled"), "false");
  assert.equal(q.$(".breakdown"), dialog);
  assert.equal(dialog.querySelector("h2").textContent, game.roles[flip].title);
  assert.match(dialog.textContent, /Your reviews tipped a close call/);
  q.$(".review-head button").click();
  // Replay clears the receipts and the note.
  q.$(".replay").click();
  assert.equal(q.$(".moved"), null);
});

const sampleTimeline = {
  version: 2, total: 25, threads: 0, replies: 4, quotes: 4,
  id: "adult", mode: "ai", line: "You make prototypes.",
  examples: [
    { post: 2, observation: "You shared a website." },
    { post: 5, observation: "You built a product." },
    { post: 7, observation: "You weighed the long-term costs." },
  ],
};
const flushReads = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
};

test("Provisional decks stay browsable, and choosing quiz only unlocks exports and ignores late replies", async () => {
  const before = await quizTitle();
  const flip = game.ids.find((k) => game.roles[k].title !== before);
  for (const waitingOn of ["score", "lookup"]) {
    let reply;
    const shared = [];
    const q = playProfile({
      login: waitingOn === "score" ? "octocat" : "",
      handle: waitingOn === "lookup" ? "synthetic" : "",
      timeline: () => new Promise((r) => { reply = r; }),
      scorer: () => new Promise((r) => { reply = r; }),
      navigator: { userAgent: "iPhone", canShare: () => true, share: async (data) => shared.push(data) },
    });
    await toResults(q);
    q.tick(4000);
    q.$('[aria-label="Next card"]').click();
    await flushReads();
    assert.equal(q.$(".actions a").getAttribute("href"), null);
    assert.equal(q.$(".actions a").getAttribute("aria-disabled"), "true");
    assert.equal(q.$(".actions button").disabled, true);
    q.$(".actions a").click();
    q.$(".actions button").click();
    assert.equal(shared.length, 0);
    assert.equal(q.$("#github-results .github-edit").textContent, "Use quiz only");
    q.$("#github-results .github-edit").click();
    reply(Response.json(waitingOn === "score" ? profileReply(flip) : sampleTimeline));
    await flushReads();
    assert.equal(q.$("#scene h2").textContent, before);
    assert.match(q.$("#github-results").textContent, /Add/);
    assert.match(q.$(".actions a").download, /-read\.png$/);
    assert.equal(q.$(".actions a").getAttribute("aria-disabled"), "false");
    assert.equal(q.$(".actions button").disabled, false);
    q.$(".actions button").click();
    assert.equal(shared.length, 1);
    assert.equal(q.calls.filter(([url]) => url === "/api/profile").length, waitingOn === "score" ? 1 : 0);
  }
});

test("Card footers replace the printed credit once, preferring X then GitHub until removed", async () => {
  const drawn = [];
  const q = quiz(true, "dist/web/index.html", {
    keepWork: true, unified: true, xPilot: true,
    Image: class { complete = true; naturalWidth = 1080; },
    fillText: (s, x, y) => drawn.push([s, y]),
    fetch: async () => new Response(null, { status: 503 }),
  });
  const login = "a".repeat(39);
  q.toWork();
  q.answerWork("", { handle: "https://x.com/Example", login: "github.com/" + login });
  await toResults(q);
  function signedBy(name) {
    const labels = drawn.splice(0).filter(([s]) => s.includes("@"));
    assert.equal(labels.length, 1);
    assert.ok(labels[0][0].endsWith("@" + name) && labels[0][1] > 1265);
    assert.ok(q.$(".card").alt.includes("@" + name));
    assert.equal(q.$(".actions a").href, q.$(".card").src);
  }
  signedBy("Example");
  q.$('[aria-label="Your read"]').click();
  signedBy("Example");
  q.$('[aria-label="Your type"]').click();
  q.$(".remove-x-handle").click();
  signedBy(login);
  q.$("#github-results .github-link").click();
  q.$(".receipt-state-github").parentElement.querySelector(".github-edit").click();
  assert.doesNotMatch(q.$(".card").alt, /@/);
  q.$('[aria-label="Your read"]').click();
  assert.ok(drawn.some(([s]) => s.endsWith("@yrechtman")));
});

test("At the X limit a player can sign the cover and remove the handle without a lookup or score", async () => {
  for (const unified of [false, true]) {
    const writes = [], methods = [];
    const q = quiz(true, "dist/web/index.html", {
      keepWork: true, unified, xPilot: true, withStats: true,
      Image: class { complete = true; naturalWidth = 1080; },
      fetch: async (url, options) => {
        if (url === "/api/x") {
          methods.push(options.method || "GET");
          return Response.json({ available: false });
        }
        if (url === "/api/runs") {
          writes.push(JSON.parse(options.body));
          return new Response(null, { status: 204 });
        }
        return githubFetch(url);
      },
    });
    assert.deepEqual(methods, []);
    q.toWork();
    await flushReads();
    assert.match(q.$(".profile-invite").textContent, /X lookups are closed/);
    q.answerWork("", { handle: "@synthetic" });
    await toResults(q);
    const { profiles } = writes.at(-1);
    assert.equal(profiles.x, "synthetic");
    assert.equal(profiles.xState, "full");
    assert.equal(profiles.used, 0);
    assert.match(q.$(".card").alt, /@synthetic/);
    q.$(".remove-x-handle").click();
    assert.doesNotMatch(q.$(".card").alt, /synthetic/);
    assert.equal(writes.at(-1).profiles.x, undefined);
    assert.equal(writes.at(-1).profiles.xState, "removed");
    assert.deepEqual(methods, ["GET"]);
  }
});

test("An exhausted X pilot explains the skipped lookup and stops offering retries, including on replay", async () => {
  for (const unified of [false, true]) {
    let requests = 0;
    const q = quiz(true, "dist/web/index.html", {
      keepWork: true, unified, xPilot: true,
      fetch: async (url) => {
        if (url !== "/api/x") return githubFetch(url);
        requests++;
        return new Response(null, { status: 410 });
      },
    });
    q.toWork();
    q.answerWork("", { handle: "@synthetic" });
    await toResults(q);
    assert.equal(q.$(".x-link"), null);
    assert.equal(q.$("#github-results .github-link").textContent, unified ? "＋ Add GitHub" : "＋ Compare with GitHub");
    q.$("#why").click();
    assert.match(q.$(".breakdown").textContent, /X lookups are closed/);
    q.$(".review-head button").click();
    if (unified) {
      q.$("#github-results .github-link").click();
      assert.equal(q.$(".receipt-state-x"), null);
      assert.ok(q.$(".receipt-state-github"));
      q.$(".gh-close").click();
    }
    q.$(".replay").click();
    q.toWork();
    q.answerWork(null);
    await toResults(q);
    assert.doesNotMatch(q.$("#github-results").textContent, /X/);
    q.$("#why").click();
    assert.doesNotMatch(q.$(".breakdown").textContent, /X lookups are closed/);
    assert.equal(requests, 1);
  }
});

test("A late 410 withdraws X from an open profile picker without disturbing GitHub", async () => {
  let finish;
  const q = playProfile({
    handle: "synthetic", timeline: () => new Promise(resolve => { finish = resolve; }),
    scorer: () => assert.fail("An exhausted source cannot count"),
  });
  await toResults(q);
  q.tick(4000);
  q.$("#github-results .github-link").click();
  assert.ok(q.$(".receipt-state-x"));
  finish(new Response(null, { status: 410 }));
  await flushReads();
  assert.equal(q.$(".receipt-state-x"), null);
  assert.ok(q.$(".receipt-state-github"));
});

test("A 410 on edit preserves the original X result and still lets the player remove it", async () => {
  let requests = 0;
  const result = profileReply("adult", "x");
  result.bySource.x = result.bySource.github;
  delete result.bySource.github;
  const q = playProfile({
    handle: "synthetic",
    timeline: () => ++requests === 1 ? Response.json(sampleTimeline) : new Response(null, { status: 410 }),
    scorer: () => Response.json(result),
  });
  await toResults(q);
  q.$("#github-results .github-link").click();
  q.$(".receipt-state-x").parentElement.querySelector(".github-link").click();
  q.$("#x-user").value = "another";
  const form = q.$(".x-dialog form");
  await form.onsubmit({ preventDefault() {} });
  assert.match(q.$(".x-dialog .gh-error").textContent, /X lookups are closed/);
  assert.equal(q.$("#x-user"), null);
  await form.onsubmit({ preventDefault() {} });
  assert.equal(requests, 2);
  q.$(".x-dialog .gh-close").click();
  assert.match(q.$("#github-results").textContent, /@synthetic/);
  q.$("#github-results .github-link").click();
  const row = q.$(".receipt-state-x").parentElement;
  assert.equal(row.querySelector(".github-link"), null);
  row.querySelector(".github-edit").click();
  assert.equal(q.$("#github-results .github-link").textContent, "＋ Add GitHub");
  q.$("#why").click();
  assert.doesNotMatch(q.$(".breakdown").textContent, /X lookups are closed|@synthetic|Your reviews tipped/);
});

test("A late X example updates the open explanation without losing the player's place", async () => {
  let respond;
  const q = quiz(true, "dist/web/index.html", {
    keepWork: true, unified: false, xPilot: true,
    Math: Object.assign(Object.create(Math), { random: () => 0.9 }),
    fetch: (url) => url === "/api/x" ? new Promise((r) => (respond = r)) : githubFetch(url),
  });
  q.toWork(1);
  q.answerWork("", { handle: "@synthetic" });
  for (let i = 3; i < 21; i++) q.click([3, 5, 20].includes(i) ? 1 : 0);
  q.click(0);
  q.click(0);
  q.$('[aria-label="Next card"]').click();
  q.$("#why").click();
  const dialog = q.$(".breakdown");
  const done = dialog.querySelector("button");
  dialog.scrollTop = 52;
  assert.match(dialog.textContent, /demo counts as documentation/);
  respond(Response.json(sampleTimeline));
  await flushReads();
  assert.match(q.$(".card").alt, /Two days early/);
  assert.equal(q.$("dialog.breakdown[open]"), dialog);
  assert.equal(dialog.querySelector("button"), done);
  assert.equal(dialog.scrollTop, 52);
  assert.match(dialog.textContent, /Two days early/);
  assert.doesNotMatch(dialog.textContent, /demo counts as documentation/);
});

test("The submitted X handle still signs the card when analysis is unavailable", async () => {
  for (const login of ["octocat", ""]) {
    const q = quiz(true, "dist/web/index.html", {
      keepWork: true, unified: false, xPilot: true,
      fetch: async (url) => url === "/api/x"
        ? Response.json({ version: 2, total: 25, mode: "unavailable", replies: 4, threads: 0, quotes: 4 })
        : githubFetch(url),
    });
    q.toWork();
    q.answerWork("", { login, handle: "@synthetic" });
    await toResults(q);
    q.$('[aria-label="Next card"]').click();
    assert.match(q.$(".card").alt, /@synthetic/);
    assert.doesNotMatch(q.$(".card").alt, /@octocat/);
  }
});

test("Removing a receipt drops its cache and immediately withdraws stale scores and reasons", async () => {
  const localStorage = new FakeStorage();
  const before = await quizTitle();
  const flip = game.ids.find((k) => game.roles[k].title !== before);
  const both = profileReply(flip, "x");
  both.bySource.x = both.combined;
  both.reasons[0].text = "You weighed the tradeoffs.";
  let reply;
  const q = playProfile({
    localStorage, login: "octocat", handle: "synthetic",
    timeline: () => Response.json(sampleTimeline),
    scorer: (body) => body.x.state === "read"
      ? Response.json(both)
      : new Promise((r) => (reply = r)),
  });
  await toResults(q);
  assert.equal(q.$("#scene h2").textContent, game.roles[flip].title);
  const cached = (kind) => [...localStorage.map.keys()].some((k) => k.startsWith("ofj:" + kind + ":"));
  assert.ok(cached("x2p") && cached("gh1"));
  const remove = (source) => {
    q.$("#github-results .github-link").click();
    const row = q.$(".receipt-state-" + source).parentElement;
    row.querySelector(".github-edit").click();
  };
  q.$('[aria-label="Next card"]').click();
  q.$('[aria-label="Next card"]').click();
  assert.match(q.$(".card").alt, /QUIZ \+ GITHUB \+ X/);
  remove("x");
  assert.ok(!cached("x2p") && cached("gh1"));
  assert.equal(q.$("#scene h2").textContent, before);
  assert.doesNotMatch(q.$(".card").alt, /QUIZ \+|@synthetic/);
  assert.match(q.$(".card").alt, /@octocat/);
  q.$("#why").click();
  const dialog = q.$(".breakdown");
  assert.match(dialog.textContent, /still checking/);
  assert.doesNotMatch(dialog.textContent, /You weighed the tradeoffs/);
  reply(new Response(null, { status: 503 }));
  await flushReads();
  assert.match(dialog.textContent, /scorer didn't answer/);
  assert.doesNotMatch(dialog.textContent, /still checking|You weighed the tradeoffs|Combined scores/);
  assert.doesNotMatch(q.$(".card").alt, /QUIZ \+|@synthetic/);
  assert.match(q.$(".card").alt, /@octocat/);
  q.$(".review-head button").click();
  remove("github");
  assert.doesNotMatch(q.$(".card").alt, /@synthetic|@octocat/);
  assert.ok(!cached("gh1"));
  assert.equal(q.calls.filter(([url]) => url === "/api/profile").length, 2);
});

test("A source finishing during the hold wakes the scorer and rejected output stays quiz-only", async () => {
  let respond;
  const q = playProfile({
    handle: "synthetic", timeline: () => new Promise((r) => (respond = r)),
    // An X-only read must never accept GitHub attribution.
    scorer: () => Response.json(profileReply("adult")),
  });
  await toResults(q);
  assert.match(q.$("#scene").textContent, /Checking your receipts/);
  assert.ok(!q.calls.some(([url]) => url === "/api/profile"));
  respond(Response.json(sampleTimeline));
  await flushReads();
  const [, body] = q.calls.find(([url]) => url === "/api/profile");
  assert.equal(body.x.state, "read");
  assert.doesNotMatch(JSON.stringify(body), /synthetic|prototypes|website/);
  assert.equal(q.$("#scene h2").textContent, await quizTitle());
  q.$("#why").click();
  assert.match(q.$(".breakdown").textContent, /scorer didn't answer/);
  assert.doesNotMatch(q.$(".breakdown").textContent, /Your reviews tipped/);
});

test("Even a successful response cannot reverse a four-point lead or leave its explanation", async () => {
  const q = playProfile({ login: "octocat", scorer: () => Response.json(profileReply("adult")) });
  await toResults(q, 15, 20);
  const [, { quiz: raw }] = q.calls.find(([url]) => url === "/api/profile");
  assert.equal(raw.slop - Math.max(raw.hot, raw.sre, raw.adult), 4);
  assert.equal(q.$("#scene h2").textContent, game.roles.slop.title);
  q.$("#why").click();
  assert.doesNotMatch(q.$(".breakdown").textContent, /Combined scores|Your reviews tipped/);
});

test("Late receipts that confirm the result still acknowledge the new evidence", async () => {
  const before = await quizTitle();
  const top = game.ids.find((k) => game.roles[k].title === before);
  let reply;
  const q = playProfile({ login: "octocat", scorer: () => new Promise((r) => (reply = r)) });
  await toResults(q);
  q.tick(4000);
  reply(Response.json(profileReply(top)));
  await flushReads();
  assert.equal(q.$("#scene h2").textContent, before);
  assert.equal(q.$(".moved").textContent, "GitHub counted. Your result held up.");
  assert.equal(q.$(".moved").getAttribute("role"), "status");
});

test("A timed-out scorer cannot change the result after the quiz fallback", async () => {
  let reply;
  const q = playProfile({ login: "octocat", scorer: () => new Promise((r) => (reply = r)) });
  await toResults(q);
  q.tick(4000);
  q.$("#why").click();
  assert.match(q.$(".breakdown").textContent, /still checking/);
  q.tick(12000);
  assert.ok(q.$(".actions a").getAttribute("href"));
  assert.equal(q.$(".actions a").getAttribute("aria-disabled"), "false");
  const before = await quizTitle();
  reply(Response.json(profileReply(game.ids.find((k) => game.roles[k].title !== before))));
  await flushReads();
  assert.equal(q.$("#scene h2").textContent, before);
  assert.match(q.$(".breakdown").textContent, /scorer didn't answer/);
  assert.doesNotMatch(q.$(".breakdown").textContent, /Your reviews tipped/);
});

test("X never saves an unavailable, rejected or canceled read", async () => {
  const localStorage = new FakeStorage();
  let calls = 0, respond;
  const { read } = vm.runInNewContext(
    fs.readFileSync("prototype/stash.js", "utf8") + "\n" +
    fs.readFileSync("prototype/x.js", "utf8") + "\nxCompare",
    {
      localStorage, window: { crypto }, setTimeout, clearTimeout,
      fetch() {
        calls++;
        return new Promise((resolve) => { respond = (data) => resolve(Response.json(data)); });
      },
    },
  );
  const good = {
    mode: "ai", version: 2, total: 25, id: "adult", line: "You check the cost.",
    examples: [
      {post: 1, observation: "You ask who pays."},
      {post: 4, observation: "You check whether the dates work."},
    ],
  };
  for (const data of [
    { mode: "unavailable", total: 25, id: null },
    { mode: "unclear", reason: "copy", total: 25, id: null },
    good,
  ]) {
    const controller = new AbortController();
    const pending = read("test", controller);
    if (data === good) controller.abort();
    respond(data);
    await pending;
    assert.equal(localStorage.length, 0);
  }
  const retry = read("test", new AbortController());
  respond(good);
  await retry;
  assert.equal((await read("TEST", new AbortController())).data.id, "adult");
  assert.equal(calls, 4);
});

test("Under pressure shows the three real picks and a distinct payoff for each ending", () => {
  const { pressureRead } = require("../prototype/results.js");
  const headlines = new Set();
  for (const [id, choice] of Object.entries(game.party.choices)) {
    const read = pressureRead(game, id);
    assert.deepEqual(read.picks, choice.picks);
    assert.equal(read.picks.length, 3);
    assert.equal(Object.values(choice.weights).reduce((n, w) => n + w), 4);
    headlines.add(read.headline);
  }
  assert.equal(headlines.size, 8);
});

test("The cofounder ad is different for every ordered blend and handles Smooth", () => {
  const { cofounderAd } = require("../prototype/results.js");
  const ads = new Set();
  for (const id of game.ids) for (const runner of game.ids) {
    if (id === runner) continue;
    const ad = cofounderAd({ id, runner });
    assert.ok(game.ids.includes(ad.wanted));
    assert.notEqual(ad.wanted, id);
    ads.add(ad.offer + ad.ask);
  }
  assert.equal(ads.size, 12);
  assert.match(cofounderAd({ id: "smooth" }).ask, /all four/);
});

test("Reference checks use supported sources only and omit account metadata", () => {
  const { referenceCheck } = require("../prototype/results.js");
  const report = { id: "slop", mix: "A quiz line.", subtype: "The Improviser" };
  const gh = { state: "read", id: "sre", sampled: 13, line: "You keep the demo online.", citations: ["secret"] };
  const x = { mode: "ai", id: "hot", total: 25, line: "You fill the room.", handle: "secret" };
  const check = referenceCheck(report, gh, x);
  assert.equal(check.rows.length, 3);
  assert.equal(check.rows[1].detail, "13 titles");
  assert.equal(check.rows[2].detail, "25 posts");
  assert.doesNotMatch(JSON.stringify(check), /secret/);
  assert.equal(referenceCheck(report, { ...gh, state: "failed" }, { ...x, id: null }), null);
  assert.equal(referenceCheck(report, { ...gh, line: "@someone" }, { ...x, line: "https://test.invalid" }), null);
  assert.equal(referenceCheck(report, null, { ...x, mode: "unclear" }), null);
  const agent = referenceCheck({ ...report, agentName: "Codex", tell: "You brought a demo." }, null, x);
  assert.equal(agent.rows[0].source, "Codex");
  assert.equal(agent.rows[0].line, "You brought a demo.");
  assert.notEqual(agent.headline, check.headline);
});

test("Review fixes: combined scale in the breakdown and alt text, no idle redraw", async () => {
  const before = await quizTitle();
  const flip = game.ids.find((k) => game.roles[k].title !== before);
  const q = playProfile({ login: "octocat", scorer: () => Response.json(profileReply(flip)) });
  await toResults(q);
  // Every read landed, so the four-second deadline is gone and can't redraw for nothing.
  assert.ok([...q.timers.values()].every(([ms]) => ms !== 4000));
  q.$('[aria-label="Next card"]').click();
  q.$('[aria-label="Next card"]').click();
  assert.match(q.$(".card").alt, /9 of 10/);
  assert.doesNotMatch(q.$(".card").alt, /\d points/);
  // A combined Smooth result explains itself on the combined scale.
  const smooth = playProfile({
    login: "octocat",
    scorer: () => Response.json({ ...profileReply(flip), combined: { slop: 6, sre: 6, adult: 6, hot: 6 } }),
  });
  await toResults(smooth);
  assert.equal(smooth.$("#scene h2").textContent, "Smooth");
  smooth.$("#why").click();
  assert.match(smooth.$(".breakdown").textContent, /within a point of each other, out of 10/);
  assert.doesNotMatch(smooth.$(".breakdown").textContent, /You scored at least/);
});

test("X reads saved before the combined profile are not reused by it", async () => {
  const localStorage = new FakeStorage();
  let calls = 0;
  const good = {
    mode: "ai", version: 2, total: 25, replies: 20, threads: 2, quotes: 1, id: "adult", line: "You check the cost.",
    examples: [{ post: 1, observation: "You ask who pays." }, { post: 4, observation: "You check whether the dates work." }],
  };
  const load = (extra) =>
    vm.runInNewContext(
      fs.readFileSync("prototype/stash.js", "utf8") + "\n" + fs.readFileSync("prototype/x.js", "utf8") + "\nxCompare",
      { localStorage, window: { crypto }, setTimeout, clearTimeout, fetch: async () => (calls++, Response.json(good)), ...extra },
    );
  await load({}).read("test", new AbortController());
  await load({}).read("test", new AbortController());
  assert.equal(calls, 1);
  await load({ receiptsProfile: {} }).read("test", new AbortController());
  assert.equal(calls, 2);
});

test("Submitting the optional work form blank continues without any lookup", () => {
  const requests = [];
  const { $, toWork, answerWork } = quiz(true, "dist/web/index.html", {
    keepWork: true, unified: true, xPilot: true,
    fetch: (url) => { requests.push(url); return new Promise(() => {}); },
  });
  toWork();
  assert.equal($(".profile-optouts"), null);
  assert.ok($("#work-x") && $("#work-github") && $("#work-input"));
  answerWork();
  assert.equal($("#count").textContent, "04 / 14");
  assert.deepEqual(requests, []);
});

const { playerEvidence } = require("../prototype/evidence.js");
test("The read pairs a real review with the party decision", () => {
  const answers = consistent("slop");
  const evidence = playerEvidence(game, answers, game.result(answers));
  assert.equal(evidence.pick.key, "beer");
  assert.deepEqual(evidence.pick.refs, [11, 14]);
  assert.match(evidence.story, /close a tab.*bar tab/);
  assert.doesNotMatch(evidence.story, /Manager ·|Party ·|Put it on my card/);
  answers[PARTY] = "bab";
  assert.ok(!playerEvidence(game, answers, game.result(answers)).candidates.some(c => c.key === "beer"));
});

test("Only supported, distinct public examples can change evidence rank, never the quiz score", () => {
  const answers = consistent("slop");
  const report = game.result(answers);
  const read = (gh, x) => playerEvidence(game, answers, report, gh, x);
  const base = read();
  const gh = {
    state: "read", id: "adult", subject: "slop", sampled: 9,
    evidence: "You built a demo and a quick export tool.",
    citations: [{ title: "private-title", url: "https://example.test/private" }],
  };
  const x = {
    mode: "ai", id: "slop", total: 25, handle: "private-handle",
    examples: [
      { post: 3, observation: "You mocked up a checkout." },
      { post: 7, observation: "You proposed a return label printer." },
      { post: 12, observation: "You suggested making an app for the queue." },
    ],
  };
  const full = read(gh, x);
  assert.equal(full.pick.rank, base.pick.rank + 2);
  assert.equal(read(null, x).pick.rank, base.pick.rank + 1);
  assert.equal(full.publicFacts.at(-1).post, 12);
  assert.equal(read(gh).publicFacts[0].source, "GitHub");
  assert.equal(read(gh).publicFacts[0].role, "slop");
  assert.doesNotMatch(JSON.stringify(full), /private-title|private-handle|https?:/);
  assert.deepEqual(read({ ...gh, state: "counts" }, { ...x, mode: "unclear" }), base);
  assert.deepEqual(read({ ...gh, evidence: "Contact @sample" }, {
    ...x, examples: [x.examples[0], x.examples[0], { post: 99, observation: "Out of range." }],
  }), base);
  assert.deepEqual(read(null, null), base);
  assert.deepEqual(game.result(answers), report);
});

test("Every branch has two traceable observations even when every timer runs out", () => {
  const branches = new Set();
  for (const first of game.ids) {
    for (const reply of Object.keys(game.questions[3].branches[first].choices)) {
      const a = consistent(first, [first, false, first, reply, "hot", false, "adult", ["slop", null, null, null, null, null], false]);
      const report = game.result(a);
      const e = playerEvidence(game, a, report);
      const branch = e.candidates.find(c => c.key === first + "/" + reply);
      assert.ok(branch?.headline);
      branches.add(branch.key);
      assert.equal(new Set(e.pick.refs).size, 2);
      assert.deepEqual(e.rounds.map(r => r.points), a.map((_, i) => Object.fromEntries(game.credits(a, i))));
      assert.ok(e.story && !/undefined|null/.test(e.story));
    }
  }
  assert.equal(branches.size, 8);
});

test("An incomplete GitHub search never makes a player quiet or erases usable counts", async (t) => {
  const profile = require("../prototype/profile.js");
  let events = [], search = () => Response.json({}, { status: 429 });
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("/events/public")) return Response.json(events);
    if (url.includes("/search/")) return search();
    throw Error("Unexpected request");
  });
  const session = github.create(() => {}, github.compare, null);
  const read = async () => {
    await session.start("example");
    return profile.github(session.state, session.receipt, false);
  };
  assert.deepEqual(await read(), { state: "failed" });
  assert.equal(session.receipt, null);
  events = activity("PushEvent");
  assert.equal((await read()).features.signals.pushes, 3);
  events = [];
  search = () => Response.json({ items: [], incomplete_results: true });
  assert.deepEqual(await read(), { state: "failed" });
  search = () => Response.json({ items: [] });
  assert.deepEqual(await read(), { state: "quiet" });
});

test("Malformed GitHub counts cannot invalidate a valid X contribution", () => {
  const profile = require("../prototype/profile.js");
  const { input } = require("../stats/profile-model.cjs");
  const quiz = { hot: 11, slop: 4, sre: 10, adult: -2 };
  const x = { state: "read", features: {
    counts: { total: 9, originals: 3, replies: 4, threads: 1, quotes: 1 },
    axes: { hot: 8, slop: 7, sre: 2, adult: 1 },
  } };
  const { signals } = github.read(activity("PushEvent"));
  const map = (s) => profile.github("counts", { features: { signals: s, subject: null } }, false);
  for (const bad of [{ actions: 3 }, { ...signals, focus: 101 }, { ...signals, stay: 1.5 }]) {
    const mapped = map(bad);
    assert.deepEqual(mapped, { state: "failed" });
    assert.deepEqual(input({ version: profile.version, quiz, github: mapped, x }), { quiz, x });
  }
  assert.deepEqual(map({ ...signals, handle: "ignored" }).features.signals, signals);
});

test("The profile keeps the X scores even if the separate timeline copy fails", () => {
  const profile = require("../prototype/profile.js");
  const axes = { slop: 2, sre: 4, adult: 5, hot: 10 };
  const counts = { total: 25, originals: 17, replies: 4, threads: 0, quotes: 4 };
  const data = { version: 2, mode: "unavailable", total: 25,
    signals: { version: "x-signals-v1", axes, counts } };
  assert.deepEqual(profile.x(data), { state: "read", features: { counts, axes } });
  assert.equal(profile.x({ ...data, total: 21 }).state, "failed");
  assert.equal(profile.x({ ...data, signals: undefined }).state, "failed");
});

test("Both account scores and the adjusted quiz reach one result, including after a scorer retry", async () => {
  const axes = { hot: 9, adult: 4, slop: 3, sre: 1 };
  const counts = { total: 25, originals: 17, replies: 4, threads: 0, quotes: 4 };
  const both = profileReply("adult");
  both.bySource.x = { slop: 8, adult: 0, hot: 1, sre: 2 }; // A bad restatement must not replace X.
  both.reasons.push({ source: "x", text: "You show strong adult, some sre, little slop or hot." });
  let attempts = 0;
  const q = playProfile({
    login: "octocat", handle: "octocat",
    timeline: () => Response.json({ ...sampleTimeline, signals: { version: "x-signals-v1", counts, axes } }),
    scorer(body) {
      assert.deepEqual(body.x.features.axes, axes);
      assert.equal(body.github.state, "read");
      assert.deepEqual(Object.keys(body.quiz).sort(), [...game.ids].sort());
      return ++attempts === 1 ? new Response(null, { status: 503 }) : Response.json(both);
    },
  });
  await toResults(q);
  q.$("#why").click();
  assert.equal(q.$(".source-scores"), null);
  assert.equal(attempts, 1);
  q.$(".retry-score").click();
  await flushReads();
  assert.equal(attempts, 2);
  assert.equal(q.$("#github-results .github-link").textContent, "GitHub + X · @octocat");
  assert.doesNotMatch(q.$(".breakdown").textContent, /some sre|strong adult/);
  assert.match(q.$(".breakdown").textContent, /X · Read from your public posts/);
  assert.equal(q.calls.filter(([url]) => url === "/api/x").length, 1);
  assert.equal(q.calls.filter(([url]) => url.includes("/events/public")).length, 1);
  assert.deepEqual(q.$$(".source-scores thead th").map((e) => e.textContent), ["Job", "Quiz", "GitHub", "X", "Final"]);
  const rows = q.$$(".source-scores tbody tr");
  assert.equal(rows.length, 4);
  for (const row of rows) {
    const id = game.ids.find((k) => game.roles[k].title === row.firstElementChild.textContent);
    const cells = [...row.querySelectorAll("td")].map((e) => Number(e.textContent));
    assert.equal(cells[2], axes[id]);
    assert.equal(cells[3], both.combined[id]);
  }
  assert.doesNotMatch(q.$(".breakdown").textContent, /post\s*#?\d+/i);
});

test("The source table shows the actual split and the browser rejects inconsistent weighted scores", async () => {
  let corrupt = false;
  const scorer = (body) => {
    const out = profileReply("adult");
    out.weights = { quiz: 6, github: 3 };
    const scores = { quiz: game.profileQuizPoints(body.quiz), github: body.github.features.points || out.bySource.github };
    out.combined = game.combineProfile(scores, out.weights);
    if (corrupt) out.combined.hot = out.combined.hot ? 0 : 10;
    return Response.json(out);
  };
  const q = playProfile({ login: "octocat", scorer });
  await toResults(q);
  q.$("#why").click();
  assert.deepEqual(q.$$(".source-scores .score-share").map((el) => el.textContent), ["67%", "33%"]);
  corrupt = true;
  const bad = playProfile({ login: "octocat", scorer });
  await toResults(bad);
  bad.$("#why").click();
  assert.equal(bad.$(".source-scores"), null);
  assert.ok(bad.$(".retry-score"));
});

test("Saved A2 cards can fetch the corrected PNG without following a redirect", () => {
  const legacy = "/assets/only-four-jobs-ef5566aeb26a.png";
  assert.deepEqual(fs.readFileSync("dist/web" + legacy), fs.readFileSync("dist/web/og.png"));
  const config = require("../vercel.json");
  assert.ok(!config.redirects.some(r => r.source === legacy));
  assert.ok(config.redirects.some(r => r.source === "/play/" && r.destination === "/play"));
});

test("Two SREs get different cover jokes for different decisions, stable on replay", () => {
  const choices = consistent("sre");
  const line = (a) => {
    const result = game.result(a);
    assert.equal(result.id, "sre");
    return playerEvidence(game, a, result).portrait.join(" ");
  };
  const first = line(choices);
  assert.match(first, /load-tested a party/);
  choices[3] = "slop";
  const second = line(choices);
  assert.match(second, /600 names by hand/);
  assert.equal(line(choices.slice()), second);
  choices[5] = false;
  assert.doesNotMatch(line(choices), /automate five-minute tasks/);
});

test("The same confession and review don't give every Hot Person the same cover", () => {
  // All of these weeks used to hit “one link. three pitches.” Keep the two
  // answers fixed while varying the launch, Hacker News, deal and party.
  const counts = new Map();
  let total = 0;
  for (const open of game.ids) {
    for (const crisis of Object.keys(game.questions[3].branches[open].choices)) {
      for (const thread of game.ids) {
        for (const deal of ["slop", "adult"]) {
          const week = consistent("hot", [open, true, thread, crisis, "sre", false, deal,
            ["slop", "sre", "slop", "hot", "hot", "adult"]]);
          for (const party of Object.keys(game.party.choices)) {
            if (party === "baa") continue; // The neighbor invite had its own earlier rule.
            const answers = [...week.slice(0, PARTY), party];
            const report = game.result(answers);
            assert.equal(report.id, "hot");
            const lines = playerEvidence(game, answers, report).portrait;
            assert.deepEqual(playerEvidence(game, answers, { id: "hot" }).portrait, lines);
            assert.equal(lines.length, 2);
            const caption = lines.join(" ");
            assert.ok(caption.split(" ").length <= 15, caption);
            counts.set(caption, (counts.get(caption) || 0) + 1);
            total++;
          }
        }
      }
    }
  }
  assert.ok(counts.size >= 12, counts.size + " distinct covers");
  assert.ok(Math.max(...counts.values()) <= total / 5, "one caption dominates the group");
});

test("Portrait captions stay short and use quiz choices even with a different final verdict", () => {
  for (const id of outcomes) {
    const lines = new Set();
    for (const path of Object.keys(game.party.choices)) {
      const a = id === "smooth" ? balanced.slice() : consistent(id);
      a[PARTY] = path;
      a[SPEED] = Array(6).fill(null);
      const report = { ...game.result(a), id, work: { label: "private job" } };
      const e = playerEvidence(game, a, report);
      assert.equal(e.portrait.length, 2);
      const caption = e.portrait.join(" ");
      assert.ok(caption.split(" ").length <= 15, caption);
      assert.doesNotMatch(caption, /private job|undefined|null|user manual/);
      assert.notEqual(caption.toLowerCase(), e.pick.headline.toLowerCase());
      lines.add(caption);
    }
    if (id === "smooth") assert.equal(lines.size, 8);
  }
});

test("A delayed portrait never exports the generic PNG and is cached after loading", () => {
  const images = [];
  class DelayedImage {
    complete = false;
    set src(url) { this.url = url; images.push(this); }
    ready() { this.complete = true; this.naturalWidth = 1080; this.onload(); }
  }
  const { $, click, encodes } = quiz(true, "dist/web/index.html", { Image: DelayedImage });
  for (let i = 0; i < 23; i++) click(0);
  const save = $(".actions a");
  assert.equal(save.getAttribute("href"), null);
  assert.equal(save.getAttribute("aria-disabled"), "true");
  const original = images.find(i => i.url.endsWith(".png"));
  original.ready();
  assert.equal(save.href, $(".card").src);
  assert.match(save.href, /^data:image\/png/);
  assert.equal(save.getAttribute("aria-disabled"), "false");
  const caption = $(".card").alt;
  assert.equal(encodes(), 1);
  $('[aria-label="Next card"]').click();
  $('[aria-label="Previous card"]').click();
  assert.equal($(".card").alt, caption);
  assert.equal(encodes(), 2);
});

test("Hiding the quiz pauses the current speed pair and preserves the keyboard prompt", () => {
  const q = quiz(true, "dist/web/index.html");
  for (let i = 0; i <= SPEED; i++) q.click(0);
  const pair = q.$(".duel");
  assert.match(q.$(".arena .sr").textContent, /Pair 2 of 6/);
  const hide = (hidden) => {
    Object.defineProperty(q.document, "hidden", { configurable: true, value: hidden });
    q.document.dispatchEvent(new q.window.Event("visibilitychange"));
  };
  assert.equal(q.timers.size, 4);
  hide(true);
  hide(true);
  assert.equal(q.timers.size, 0);
  hide(false);
  assert.equal(q.timers.size, 4);
  assert.equal(q.$(".duel"), pair);
  q.click(0);
  assert.match(q.$(".arena .sr").textContent, /Pair 3 of 6/);
});

test("An unavailable X hint asks for no handle and never costs a lookup", async () => {
  const requests = [];
  const check = vm.runInNewContext(fs.readFileSync("prototype/x.js", "utf8") + "\nxCompare", {
    fetch: async (url, options) => {
      requests.push([url, options.method || "GET", options.body]);
      return Response.json({ available: false });
    },
  });
  assert.equal(await check.checkAvailability(), false);
  assert.equal(check.full, true);
  const read = await check.read("synthetic", new AbortController());
  assert.match(read.error, /closed/);
  assert.deepEqual(requests, [["/api/x", "GET", undefined]]);
});

test("A relationship builder who automates gets a winning-job scene with a profile", () => {
  const answers = consistent("hot");
  answers[5] = true;
  answers[10] = "sre";
  answers[PARTY] = "aaa"; // Keep the karaoke scene out of this pair.
  const report = game.result(answers);
  assert.equal(report.id, "hot");
  const gh = {state:"read",subject:"slop",sampled:5,evidence:"You built a tool to index guest lists."};
  const read = playerEvidence(game, answers, report, gh);
  assert.equal(read.pick.key, "serendipity");
  assert.deepEqual(read.pick.refs, [4,6]);
  assert.notEqual(playerEvidence(game, answers, report).pick.key, "serendipity");
  answers[5] = false;
  assert.notEqual(playerEvidence(game, answers, report, gh).pick.key, "serendipity");
});

test("Story choices come from real answer pairs across all jobs, with no effect on scores", () => {
  const portrait = require("../prototype/portrait.js");
  const { readBeats } = require("../prototype/evidence.js");
  const gh = {state:"read", subject:"sre", sampled:8, evidence:"You built a dashboard for restaurant owners."};
  const seen = new Set();
  for (const id of game.ids) {
    const prefix = consistent(id).slice(0,9);
    prefix[1] = prefix[5] = prefix[8] = true;
    const laptop = consistent(id,prefix)[9];
    for (const review of game.ids) {
      const answers = consistent(id,[...prefix,laptop,review]);
      const report = game.result(answers);
      const plain = playerEvidence(game,answers,report);
      const withProfile = playerEvidence(game,answers,report,gh);
      assert.equal(portrait.storyInput(report.id, plain, []), null);
      for (const job of [id,"smooth"]) {
        const sent = portrait.storyInput(job,withProfile,[]);
        assert.equal(sent.job,job);
        assert.ok(sent.alternatives.length <= 4);
        assert.equal(sent.scene,withProfile.pick.key);
        for (const key of [sent.scene,...sent.alternatives]) {
          const item = withProfile.candidates.find(c=>c.key===key);
          assert.equal(item.headline,readBeats[key][0]);
          assert.equal(new Set(item.refs).size,2);
        }
      }
      for (const c of withProfile.candidates) seen.add(c.key);
      assert.deepEqual(report,game.result(answers));
    }
  }
  for (const key of ["introductions","rebuttal","insurance","veto","handoff","disposable"])
    assert.ok(seen.has(key),key);
});
