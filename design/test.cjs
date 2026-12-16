const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseHTML } = require("linkedom");
const vm = require("node:vm");
require("./build.cjs");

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
const balanced = [
  "hot",
  true,
  "slop",
  "sre",
  "hot",
  false,
  "slop",
  "hot",
  true,
  "sre",
  "adult",
  true,
  "slop",
];
function consistent(id) {
  const answers = [];
  while (answers.length < game.total) {
    const q = game.current(answers),
      keys = Object.keys(q.choices || {});
    if (q.kind === "confess") answers.push(q.role === id);
    else if (q.kind === "calendar") answers.push(keys.find((k) => k !== id));
    else answers.push(q.choices[id] ? id : keys[0]);
  }
  return answers;
}
test("Monday changes Tuesday and Wednesday, and Friday remembers Tuesday", () => {
  const callbacks = new Set();
  for (const i of [3, 7]) {
    const scenarios = new Set();
    for (const id of game.ids) {
      const a = consistent(id);
      const q = game.current(a.slice(0, i));
      scenarios.add(q.messages[0][1]);
      assert.deepEqual(Object.keys(q.choices).sort(), [...game.ids].sort());
      for (const answer of game.ids) {
        a[3] = answer;
        callbacks.add(game.epilogue(a).messages[1][1]);
      }
    }
    assert.equal(scenarios.size, 4);
  }
  assert.equal(callbacks.size, 16);
});
test("Signed scores, split replies, confession ties and adaptive final", () => {
  const a = ["sre", false, "adult", "hot", "adult", true];
  assert.deepEqual(game.credits(a, 0), [
    ["sre", 2],
    ["adult", 1],
  ]);
  assert.deepEqual(game.credits(a, 1), [["hot", -1]]);
  assert.deepEqual(game.credits(a, 2), [
    ["adult", 3],
    ["hot", 1],
  ]);
  assert.deepEqual(game.credits(a, 4), [["adult", -2]]);
  assert.deepEqual(game.credits(a, 5), [["sre", 2]]);
  assert.deepEqual(game.standings(a).points, {
    hot: 2,
    slop: 0,
    sre: 4,
    adult: 3,
  });
  // Both styles have 8 points. The review wins despite the later confession.
  const tie = game.standings([
    "hot",
    false,
    "slop",
    "adult",
    "sre",
    false,
    "adult",
    "hot",
    true,
    "sre",
    "slop",
    true,
  ]);
  assert.equal(tie.points.slop, tie.points.adult);
  assert.equal(tie.order[0], "slop");
  assert.deepEqual(game.credits(balanced, 12), [["slop", 3]]);
});
test("Every path produces a verdict and no earlier answer forces a result", () => {
  const wins = Object.fromEntries(outcomes.map((k) => [k, 0]));
  const seen = new Map(),
    pairs = new Set(),
    blends = new Set();
  const a = [],
    evidence = [];
  function walk() {
    const q = game.current(a);
    if (q.kind === "final") {
      const [first, second] = game.standings(a).order;
      if (!q.choices[first] || !q.choices[second])
        assert.fail("Wrong final pair");
      pairs.add(q);
      for (const id of Object.keys(q.choices)) {
        a.push(id);
        const r = game.result(a);
        if (!(r.id in wins) || !r.line || !r.mix || !r.blind)
          assert.fail("Invalid result");
        if (
          r.id !== "smooth" &&
          r.points[r.id] === r.points[r.runner] &&
          r.id !== id
        )
          assert.fail("Wrong tiebreak");
        wins[r.id]++;
        blends.add(r.subtype);
        for (const set of evidence) set.add(r.id);
        a.pop();
      }
      return;
    }
    for (const id of q.kind === "confess"
      ? [true, false]
      : Object.keys(q.choices)) {
      const key = [a.length, q.prompt, id].join("/");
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
    1048576,
  );
  for (const n of Object.values(wins)) assert.ok(n > 0);
  for (const [key, set] of seen) assert.ok(set.size > 1, key);
});
test("Biased players favor their own type half the time, otherwise choose randomly", () => {
  let seed = 1234;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  const pick = (items) => items[Math.floor(random() * items.length)];
  const matrix = {},
    n = 20000;
  let smooth = 0;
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
        else
          a.push(biased && q.choices[id] ? id : pick(Object.keys(q.choices)));
      }
      row[game.result(a).id]++;
    }
    smooth += row.smooth;
    assert.ok(row[id] / n >= 0.7, id);
  }
  console.table(matrix);
  const rate = smooth / (game.ids.length * n);
  console.log("Smooth share", rate);
  assert.ok(rate >= 0.03 && rate <= 0.05);
});
test("The tell quotes an answer, the roast follows the review and Smooth stays distinct", () => {
  const a = consistent("slop");
  const original = game.result(a);
  assert.equal(original.line, game.questions[8].prompt);
  const roasts = new Set();
  for (const id of game.ids) {
    a[10] = id;
    const r = game.result(a);
    assert.equal(r.id, "slop");
    roasts.add(r.blind);
    assert.ok(r.experiment);
  }
  assert.equal(roasts.size, 4);
  a[8] = false;
  assert.equal(game.result(a).line, game.questions[9].choices.slop.text);
  a[9] = "sre";
  a[10] = "slop";
  assert.equal(game.result(a).line, game.questions[10].choices.slop.text);
  assert.equal(game.result(balanced).id, "smooth");
  assert.equal(game.result(balanced).blind, "Pick one.");
});

function quiz(reduce = true) {
  const { document, window } = parseHTML(
    fs.readFileSync("dist/quiz.html", "utf8"),
  );
  window.matchMedia = () => ({ matches: reduce });
  const timers = new Map();
  window.setTimeout = (fn, ms) => {
    timers.set(ms, fn);
    return ms;
  };
  window.clearTimeout = (id) => timers.delete(id);
  const tick = (ms) => {
    const fn = timers.get(ms);
    timers.delete(ms);
    fn();
  };
  // The first card is the actual exported PNG. Exercise navigation independently of canvas layout.
  const drawing = new Proxy(
    { measureText: (s) => ({ width: s.length * 40 }) },
    { get: (obj, k) => obj[k] || (() => {}) },
  );
  const create = document.createElement.bind(document);
  document.createElement = (tag) => {
    const el = create(tag);
    if (tag === "canvas") {
      el.getContext = () => drawing;
      el.toDataURL = () => "data:image/png;base64,AA==";
    }
    return el;
  };
  vm.runInNewContext(document.querySelector("script").textContent, {
    window,
    document,
    navigator: {},
  });
  const $ = (sel) => document.querySelector(sel);
  const click = (i) => $("#scene").querySelectorAll("button")[i].click();
  return { $, click, timers, tick };
}
test("Chat nudges never answer and stop on navigation", () => {
  const { $, click, timers, tick } = quiz(false);
  assert.match($("#scene").textContent, /Max is typing/);
  tick(420);
  tick(8000);
  assert.match($("#scene").textContent, /hello\?\?/);
  tick(12500);
  assert.match($("#scene").textContent, /👀/);
  assert.equal($("#count").textContent, "01 / 13");
  click(0);
  tick(300);
  $("#back").click();
  tick(420);
  click(1);
  assert.equal(timers.size, 1);
  tick(300);
  assert.equal(timers.size, 0);
});
test("All five results support the epilogue, four PNGs, back and replay", () => {
  const { $, click } = quiz();
  for (const id of outcomes) {
    const run = id === "smooth" ? balanced : consistent(id);
    for (let i = 0; i < run.length; i++) {
      const q = game.current(run.slice(0, i));
      assert.equal(
        $("#count").textContent,
        String(i + 1).padStart(2, "0") + " / 13",
      );
      const answer = run[i];
      const pick = () =>
        q.kind === "confess"
          ? click(+answer)
          : click(
              Array.from($("#scene").querySelectorAll("button")).findIndex(
                (b) => b.textContent.includes(q.choices[answer].text),
              ),
            );
      pick();
      if (i === 4) {
        $("#back").click();
        assert.ok($(".bin"));
        pick();
      }
    }
    assert.match($("#scene").textContent, /we’re live/);
    assert.ok(
      $("#scene").textContent.includes(game.epilogue(run).messages[1][1]),
    );
    click(0);
    const title = game.roles[id].title;
    assert.equal($("#scene h2").textContent, title);
    const file = title.toLowerCase().replaceAll(" ", "-");
    assert.equal(
      $(".actions a").href.split(",")[1],
      fs.readFileSync("dist/jobs/" + file + ".png", "base64"),
    );
    for (const suffix of ["", "-tell", "-split", "-blind-spot"]) {
      assert.equal(
        $(".actions a").download,
        "onlyfourjobs-" + file + suffix + ".png",
      );
      assert.equal($(".card").src, $(".actions a").href);
      $('[aria-label="Next card"]').click();
    }
    $("#note button").click();
    assert.equal($("#count").textContent, "01 / 13");
  }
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
  assert.match(html, /data:font\/woff2;base64,/);
  assert.match(html, /data:image\/png;base64,/);
});
