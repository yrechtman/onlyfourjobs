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
test("Each opening move leads to a different scenario with all four options", () => {
  const branches = game.ids.map((id) =>
    game.current([id, true, ["adult", "sre"], false]),
  );
  assert.equal(new Set(branches.map((q) => q.messages[0][1])).size, 4);
  assert.equal(new Set(branches.map((q) => q.context)).size, 4);
  for (const branch of branches)
    assert.deepEqual(Object.keys(branch.choices).sort(), [...game.ids].sort());
});
test("Every path leads to a supported verdict and every pairing gets a finale", () => {
  const wins = Object.fromEntries(game.ids.map((id) => [id, 0]));
  const pairs = new Set();
  let total = 0;
  function walk(answers) {
    const q = game.current(answers);
    if (q.kind === "final") {
      const leaders = game
        .standings(answers)
        .order.slice(0, 2)
        .sort()
        .join("-");
      const pair = Object.keys(q.choices).sort().join("-");
      assert.equal(pair, leaders);
      pairs.add(pair);
      for (const id of Object.keys(q.choices)) {
        const run = [...answers, id];
        const report = game.result(run);
        assert.ok(report.line && report.context);
        assert.ok(report.points[report.id] >= report.points[report.runner]);
        if (report.points[report.id] === report.points[report.runner])
          assert.equal(id, report.id);
        wins[report.id]++;
        total++;
      }
      return;
    }
    if (q.kind === "confess") {
      for (const answer of [true, false]) walk([...answers, answer]);
      return;
    }
    for (const id of Object.keys(q.choices)) {
      if (q.kind === "rank") {
        for (const second of game.ids)
          if (id !== second) walk([...answers, [id, second]]);
      } else walk([...answers, id]);
    }
  }
  walk([]);
  assert.equal(pairs.size, 6);
  assert.equal(total, 294912);
  for (const n of Object.values(wins))
    assert.ok(Math.abs(n / total - 0.25) < 0.001);
  console.log({ total, wins });
});

test("Quiz supports a revised ranking, four results, all card controls and replay", () => {
  const { document, window } = parseHTML(
    fs.readFileSync("dist/quiz.html", "utf8"),
  );
  window.matchMedia = () => ({ matches: true });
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
  for (const id of game.ids) {
    const answers = [];
    for (let i = 0; i < game.total; i++) {
      const q = game.current(answers);
      assert.equal(
        $("#count").textContent,
        String(i + 1).padStart(2, "0") + " / 10",
      );
      if (q.kind === "confess") {
        click(+(q.role === id));
        answers.push(q.role === id);
        continue;
      }
      const keys = Object.keys(q.choices);
      const pick = keys.indexOf(id);
      if (q.kind === "rank") {
        click(pick);
        click((pick + 1) % 4);
        $("#back").click();
        assert.equal(
          $("#scene")
            .querySelectorAll(".pick")
            [pick].getAttribute("aria-pressed"),
          "true",
        );
        click((pick + 2) % 4);
        answers.push([id, keys[(pick + 2) % 4]]);
      } else {
        const index = Array.from(
          $("#scene").querySelectorAll("button"),
        ).findIndex((b) => b.textContent.startsWith(q.choices[id]));
        click(index);
        answers.push(id);
      }
    }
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
    assert.equal($("#count").textContent, "01 / 10");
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

test("Taking the reporter call can signal any working style", () => {
  for (const key of game.ids) {
    const points = game.standings([key]).points;
    assert.equal(points[key], 3);
    assert.equal(
      Object.values(points).reduce((a, b) => a + b),
      3,
    );
  }
  const answers = [
    "slop",
    true,
    ["slop", "hot"],
    false,
    "slop",
    true,
    ["hot", "slop"],
    false,
    "hot",
    "slop",
  ];
  assert.match(game.current([]).choices.slop, /wing it/);
  assert.deepEqual(game.credits(answers, 4), [
    ["slop", 3],
    ["hot", 1],
  ]);
  assert.equal(game.result(answers).id, "slop");
  const rapport = [...answers];
  rapport[0] = "hot";
  rapport[4] = "hot";
  rapport[9] = "hot";
  assert.equal(game.result(rapport).id, "hot");
  assert.notEqual(game.result(answers).read, game.result(rapport).read);
});

test("Two people with the same primary style can get different reads and blind spots", () => {
  const first = [
    "slop",
    false,
    ["slop", "adult"],
    false,
    "slop",
    true,
    ["slop", "adult"],
    true,
    "adult",
    "slop",
  ];
  const other = first.slice();
  other[4] = "sre";
  other[8] = "slop";
  const a = game.result(first),
    b = game.result(other);
  assert.equal(a.id, b.id);
  assert.notEqual(a.line, b.line);
  assert.notEqual(a.blind, b.blind);
});
