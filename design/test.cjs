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
test("Quiz supports revising a ranking, all four outcomes and replay", () => {
  const $ = page("dist/quiz.html");
  const click = (i) => $("ofq-body").querySelectorAll("button")[i].click();
  const results = new Set();
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 2; i++) {
        click(i);
        click(k);
        click(j);
        click((j + 1) % 4);
        $("ofq-back").click();
        click((j + 2) % 4);
        click(1 - i);
        click(i);
        click(j);
        click((j + 1) % 4);
        click(k);
        click(1 - i);
        assert.equal($("ofq-count").textContent, "Complete");
        const title = $("ofq-body").querySelector("h2").textContent;
        const id = title.toLowerCase().replaceAll(" ", "-");
        const download = $("ofq-body").querySelector("a");
        assert.equal(download.download, "onlyfourjobs-" + id + ".png");
        assert.equal($("ofq-body").querySelector("img").src, download.href);
        assert.equal(
          download.href.split(",")[1],
          fs.readFileSync("dist/jobs/" + id + ".png", "base64"),
        );
        results.add(title);
        click(0);
        assert.equal($("ofq-count").textContent, "01 / 08");
      }
  assert.equal(results.size, 4);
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
