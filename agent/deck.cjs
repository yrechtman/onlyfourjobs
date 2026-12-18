// The link is the entire state of an agent game. Don't read the visitor's
// local quiz, social accounts or handles when showing someone else's result.
const { email } = require("../prototype/legacy-email.cjs");
const game = require("../prototype/game.js");
const { agentMark } = require("./marks.cjs");
const { deck, imagePath } = require("./card.cjs");
const { stampFooter } = require("../prototype/results.js");

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const css = `
main.result{max-width:970px;display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,1fr);gap:42px;align-items:start;padding:clamp(16px,4vh,48px) 24px 44px}
.gallery{min-width:0}
.profile-status{position:sticky;top:0;z-index:1;padding:12px;text-align:center;background:#1145f4;color:white;font-weight:800}
.checking:not(.preview) main.result,.checking .tools{display:none}
.checking:not(.preview) .profile-status{display:grid;min-height:100svh;place-items:center;font-size:clamp(20px,5vw,40px)}
.checking .deck a{pointer-events:none}
.deck{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none}
.deck::-webkit-scrollbar{display:none}
.deck.ready{overflow:clip;touch-action:pan-y pinch-zoom}
.deck.ready figure{transform:translateX(var(--offset))}
@media(prefers-reduced-motion:no-preference){.deck.ready figure{transition:transform .18s ease-out}}
.deck figure{flex:0 0 100%;margin:0;min-width:0;scroll-snap-align:start;scroll-snap-stop:always}
.deck img{margin:0;aspect-ratio:4/5;background:#eae8dd}
.pager,.tools,.heading,.score{display:flex;align-items:center;gap:10px}
.pager{margin:2px 0 6px}
.pager button,.tools button,.tools a{display:flex;justify-content:center;align-items:center;color:inherit;min-height:46px;border:2px solid;background:transparent;cursor:pointer;font:800 16px Inter,system-ui,sans-serif;text-decoration:none}
.pager button{min-width:48px;padding:0;font-size:25px;border:0}
.pager button:disabled{opacity:.32;cursor:default}
.pager .position{flex:1;text-align:center;font-weight:600;line-height:1.3;font-size:15px}
#counter{margin-left:10px;color:#5d5b56;font-size:13px;font-variant-numeric:tabular-nums}
.tools>*{flex:1}
.tools a{color:#f8f7ef;background:#131311;border-color:#131311;padding:12px 4px}
.tools [hidden]{display:none}
:focus-visible{outline:3px solid #1145f4;outline-offset:2px}
.summary{min-width:0;border-top:4px solid;padding-top:12px}
.heading{justify-content:space-between;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.02em}
.heading a{color:inherit;text-decoration:none}
.heading span{display:flex;align-items:center;gap:6px}
.summary h1{font-size:clamp(42px,6.3vw,64px);line-height:1.08;margin:18px 0 12px}
.summary p{line-height:1.44}
.scores{margin:20px 0;display:grid;gap:8px}
.sources{font-size:12px;font-weight:800;letter-spacing:.02em;color:#56544e}
.score{font-weight:800;font-size:15px;line-height:1.4}
.job{min-width:7em}
.track{background:#e5e3da;flex:1}
.track i{display:block;height:13px}
.points{min-width:2em;text-align:right;font-variant-numeric:tabular-nums}
.summary details{border-block:2px solid #131311;padding:0;margin:18px 0 24px}
.summary summary{padding:13px 0}
.round{border-top:1px solid #c9c7bd;padding:12px 0;font-size:15px}
.round p{margin:3px 0}
.round small{color:#56544e;display:block;font-size:14px}
.round strong{font-size:13px;text-transform:uppercase}
.result .action{margin-top:10px}
.play-yourself{display:block;text-align:center;padding:14px 0;color:inherit;font-weight:700;text-underline-offset:3px}
.creator{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:13px;margin:16px 0}
.creator a{color:inherit;text-underline-offset:3px}
@media(max-width:760px){
  main.result{display:block;max-width:512px;padding:14px 16px 34px}
  .summary{margin-top:26px}
}
@media(max-height:720px) and (min-width:761px){main.result{max-width:860px;padding-top:14px}}
@media(max-width:360px){main.result{padding:10px 12px 28px}.pager{gap:6px}.pager .position,.tools a,.tools button{font-size:14px}}
`;

// With JS disabled the full deck still scrolls, and every image opens on its own.
const controls = `<script>
(() => {
  const strip = document.querySelector(".deck");
  const slides = [...strip.children];
  const prev = document.querySelector('[aria-label="Previous card"]');
  const next = document.querySelector('[aria-label="Next card"]');
  const title = document.getElementById("card-title");
  const counter = document.getElementById("counter");
  const save = document.querySelector("a[download]");
  const share = document.getElementById("share");
  const files = new Map();
  let sharing = false;
  try {
    if (navigator.share && navigator.canShare && typeof File !== "undefined")
      share.hidden = !navigator.canShare({files:[new File(["png"], "card.png", {type:"image/png"})]});
  } catch { /* Save PNG is always available. */ }
  // Fetch on selection so the share sheet can open directly on the tap.
  // Keep the ordinary download available even during a slow or failed request.
  function showShare() {
    const file = files.get(save.href);
    share.disabled = sharing || file === null;
    share.textContent = file === null ? "Preparing…" : file ? "Share image" : "Retry image";
  }
  async function prepareShare() {
    if (share.hidden) return;
    const url = save.href, name = save.download;
    if (files.has(url)) return showShare();
    files.set(url, null);
    showShare();
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    try {
      const response = await fetch(url, {signal:stop.signal});
      if (!response.ok || !response.headers.get("Content-Type")?.startsWith("image/png")) throw Error();
      const data = await response.blob();
      if (!data.size) throw Error();
      files.set(url, new File([data], name, {type:"image/png"}));
    } catch {
      files.set(url, false);
    } finally {
      clearTimeout(timer);
      if (url === save.href) showShare();
    }
  }
  share.onclick = async () => {
    const url = save.href, file = files.get(url);
    if (sharing || file === null) return;
    if (!file) {
      files.delete(url);
      return prepareShare();
    }
    sharing = true;
    showShare();
    try {
      await navigator.share({files:[file]});
    } catch (error) {
      if (error.name !== "AbortError" && save.href === url) share.textContent = "Retry share";
    } finally {
      sharing = false;
      share.disabled = files.get(save.href) === null;
    }
  };
  // Only the original handoff has a signature. Consume it on this page,
  // then keep the image, its download and the share sheet on one local PNG.
  const stampFooter = ${stampFooter.toString()};
  let player = "";
  const signed = new Map();
  async function sign(item) {
    const img = item.querySelector("img");
    const link = item.querySelector("a");
    link.removeAttribute("href");
    try {
      await Promise.all([img.decode(), document.fonts.load("800 36px Inter")]);
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const c = canvas.getContext("2d");
      c.drawImage(img, 0, 0);
      // Sample the paper and the divider so all four palettes stay intact.
      const color = y => "rgb(" + c.getImageData(80, y, 1, 1).data.slice(0, 3).join(",") + ")";
      stampFooter(c, player, color(1270), color(1261), 610, item.dataset.format === "card");
      const png = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      img.src = URL.createObjectURL(png);
      img.alt = player + ". " + img.alt;
    } catch { /* Fall back to the original server image. */ }
    link.href = img.src;
  }
  let index = 0;
  strip.classList.add("ready");
  async function select(i) {
    index = Math.min(slides.length-1, Math.max(0,i));
    strip.style.setProperty("--offset", -100 * index + "%");
    const item = slides[index];
    title.textContent = item.dataset.label;
    counter.textContent = (index + 1) + " / " + slides.length;
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    slides.forEach((slide,k) => slide.toggleAttribute("inert",k !== index));
    if (player && ["card", "read", "split", "blind"].includes(item.dataset.format)) {
      save.removeAttribute("href");
      share.disabled = true;
      if (!signed.has(item)) signed.set(item, sign(item));
      await signed.get(item);
      if (item !== slides[index]) return;
    }
    save.href = item.querySelector("img").src;
    save.download = "only-four-jobs-" + item.dataset.format + ".png";
    prepareShare();
  }
  function move(by) { select(index + by); }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  // Keep a single selected index for the card and its PNG even on rotation.
  let start;
  strip.addEventListener("touchstart", (e) => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  strip.addEventListener("touchcancel", () => { start = null; });
  strip.addEventListener("touchend", (e) => {
    if (!start || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
  }, {passive:true});
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.target.tagName === "TEXTAREA") return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowLeft" ? -1 : 1);
    }
  });
  if (typeof history !== "undefined" && history.state?.agentPlayer) {
    player = history.state.agentPlayer;
    history.replaceState(null, "", location.pathname);
  }
  document.addEventListener("agent-player", event => {
    player = event.detail;
    select(index);
  }, { once: true });
  select(0);
})();
</script>`;

const title = (id) => game.roles[id].title;
function explanation(r) {
  const [top, next, , low] = r.order;
  const gap = r.points[top] - r.points[next];
  const changed = r.combined && r.quiz.id !== r.id ? "The quiz alone gave you " + title(r.quiz.id) + ". " : "";
  if (r.id === "smooth") {
    if (r.combined) return changed + "All four jobs scored at least 5 out of 10 and finished within one point of each other.";
    const spread = r.points[top] - r.points[low];
    const confession = r.evidence.rounds.filter(q => q.kind === "confess" && q.guilty);
    const all = confession.length === 4
      ? " " + r.agentName + " marked all four confessions guilty. That added " +
        confession[0].points[confession[0].role] + " points to every job."
      : "";
    return (spread === 0 ? "All four jobs tied at " + r.points[top] + "." :
      "Only " + (spread === 1 ? "one point separates" : spread + " points separate") +
      " first and last.") + all;
  }
  if (gap) return changed + title(top) + " beat " + title(next) + " by " + gap + (gap === 1 ? " point." : " points.");
  return changed + title(top) + (r.combined ? " won the tie on quiz ranking." : " won the tie on the most recent deliberate pick.");
}

function roundText(round) {
  if (round.kind === "confess") return (round.guilty ? "Guilty" : "Not me") + " · " + round.prompt;
  if (round.kind === "speed") return round.picks.join(" · ");
  if (round.kind === "live") return round.first + " → " + round.text;
  if (round.kind === "chaos") {
    const edits = round.edits.map((key) => email.find(e => e.key === key).text);
    return [...edits, round.sent ? "Hit Send" : "Let Max send it"].join(" · ");
  }
  if (round.kind === "calendar") return "Canceled · " + round.text;
  return round.text;
}

function shareBody(r, promptButton = "") {
  const cards = deck(r);
  const mark = agentMark(r.agent);
  const logo = mark
    ? `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="${mark}"/></svg>`
    : "";
  const base = "/a/" + r.code + "/";
  const max = r.combined ? 10 : r.points[r.order[0]];
  const sources = r.profileView ? `<div class="sources">${escape(r.profileView.stamp)} · SCORES OUT OF 10</div>` : "";
  const quizTotals = r.combined
    ? `<p>Quiz points before profiles · ${r.quiz.order.map(id => escape(title(id)) + " " + r.quiz.points[id]).join(" · ")}</p>`
    : "";
  const figures = cards.map(({ format, label, alt }, i) =>
    `<figure data-format="${format}" data-label="${escape(label)}" aria-label="${escape(label)}">
      <a href="${base}${imagePath(format)}"><img src="${base}${imagePath(format)}" width="1080" height="1350" alt="${escape(alt)}"${i ? ' loading="lazy"' : ''}></a>
    </figure>`).join("");
  const scores = r.order.map(id =>
    `<div class="score"><span class="job">${escape(title(id))}</span><span class="track" aria-hidden="true"><i style="width:${100 * Math.max(0, r.points[id]) / max}%;background:${game.roles[id].color}"></i></span><span class="points">${r.points[id]}</span></div>`).join("");
  const picks = r.evidence.rounds.map(round => {
    const delta = Object.entries(round.points).map(([id,n]) => title(id) + " " + (n > 0 ? "+" : "") + n);
    return `<div class="round"><strong>${escape(round.day)} · ${escape(round.kind === "confess" ? "Confession" : round.prompt)}</strong>
      <p>${escape(roundText(round))}</p><small>${escape(delta.join(" · ") || "No points")}</small></div>`;
  }).join("");
  return `<section class="gallery" aria-label="Result cards">
    <div class="deck" tabindex="0" aria-label="Swipe or use the arrow keys">${figures}</div>
    <div class="pager">
      <button type="button" aria-label="Previous card" disabled>←</button>
      <div class="position" aria-live="polite" aria-atomic="true"><span id="card-title">${escape(cards[0].label)}</span><span id="counter">1 / ${cards.length}</span></div>
      <button type="button" aria-label="Next card">→</button>
    </div>
    <div class="tools"><a href="${base}${imagePath("card")}" download="only-four-jobs-card.png">Save PNG</a><button type="button" id="share" aria-live="polite" hidden>Share image</button></div>
    ${promptButton}
    <a class="play-yourself" href="/play?via=agent">Take the quiz yourself</a>
    </section>
    <section class="summary">
      <div class="heading"><a href="/?via=agent">Only Four Jobs</a><span>${logo}${escape(r.agentName)}</span></div>
      <h1>Why ${escape(r.title)}?</h1>
      <p>${escape(explanation(r))}</p>
      <div class="scores">${sources}${scores}</div>
      <details><summary>What ${escape(r.agentName)} picked</summary>
        ${quizTotals}
        ${!r.combined && r.id === "smooth" ? `<p>Smooth means every job scored at least ${game.smoothFloor} and the four scores are within ${r.quizVersion >= 7 ? game.smoothSpread : game.v6.smoothSpread} points of each other${r.quizVersion >= 7 ? ", with the top two within " + game.smoothLead : ""}.</p>` : ""}
        ${picks}</details>
      <div class="creator"><a href="https://x.com/yrechtman" rel="noreferrer">Follow @yrechtman</a>
        <a href="https://99d.substack.com/subscribe" rel="noreferrer">Subscribe to 99% Derisible</a></div>
    </section>${controls}`;
}
module.exports = { css, escape, explanation, shareBody };
