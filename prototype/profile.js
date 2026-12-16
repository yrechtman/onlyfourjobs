// One profile from the quiz plus GitHub and X. Built only when the PROFILE flag is on.
// Everything for the combined result lives here so the shared quiz and card files
// carry only small hooks. Maps each source's live state onto the scoring contract
// in docs/x-integration.md and asks /api/profile for combined scores. Handles,
// titles and posts never leave the browser.
const receiptsProfile = (() => {
  const version = "profile-v1";
  const jobs = ["slop", "sre", "adult", "hot"];
  const sourceName = { github: "GitHub", x: "X" };
  const vector = (v) =>
    v &&
    jobs.every((k) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 10)
      ? Object.fromEntries(jobs.map((k) => [k, v[k]]))
      : null;

  // GitHub client states: read, counts, stealth, missing, invalid, failed, or null.
  function github(state, receipt, optOut) {
    if (optOut) return { state: "opt_out" };
    if (!state) return { state: "skipped" };
    if (state === "stealth") return { state: "quiet" };
    if ((state === "read" || state === "counts") && receipt?.features?.signals)
      return {
        state: "read",
        features: {
          signals: { ...receipt.features.signals },
          subject: vector(receipt.features.subject),
        },
      };
    return { state: "failed" };
  }
  // X: a live response, an error, or nothing. A failed read never means anything.
  function x(data, problem, optOut) {
    if (optOut) return { state: "opt_out" };
    if (problem) return { state: "failed" };
    if (!data) return { state: "skipped" };
    if (data.mode === "sparse") return { state: "quiet" };
    // Numeric features from the separate extractor, when the server ran it.
    const sig = data.signals;
    if (sig?.version === "x-signals-v1" && vector(sig.axes) && sig.counts) {
      const c = sig.counts;
      const ok = ["total", "originals", "replies", "threads", "quotes"].every(
        (k) => Number.isInteger(c[k]) && c[k] >= 0 && c[k] <= 100,
      );
      if (ok && c.originals + c.replies + c.threads + c.quotes === c.total)
        return {
          state: "read",
          features: {
            counts: {
              total: c.total,
              originals: c.originals,
              replies: c.replies,
              threads: c.threads,
              quotes: c.quotes,
            },
            axes: vector(sig.axes),
          },
        };
    }
    if (data.mode === "unavailable") return { state: "failed" };
    const n = (k) => (Number.isInteger(data[k]) && data[k] >= 0 ? data[k] : 0);
    const total = Math.min(n("total"), 100),
      replies = n("replies"),
      threads = n("threads"),
      quotes = n("quotes");
    const originals = total - replies - threads - quotes;
    if (!total || originals < 0) return { state: "failed" };
    return {
      state: "read",
      features: {
        counts: { total, originals, replies, threads, quotes },
        // The whole-timeline verdict has no vector. Never invent one from a winner.
        axes: vector(data.points),
      },
    };
  }
  const contributes = (s) => ["opt_out", "quiet", "read"].includes(s.state);
  // Resolves to validated scores, or null when there is nothing to add or anything fails.
  async function score(quiz, sources, signal) {
    if (!contributes(sources.github) && !contributes(sources.x)) return null;
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version,
          quiz: Object.fromEntries(jobs.map((k) => [k, quiz[k]])),
          github: sources.github,
          x: sources.x,
        }),
        signal,
      });
      if (!res.ok) return null;
      const out = await res.json();
      if (!vector(out?.combined) || !vector(out?.bySource?.quiz)) return null;
      return out;
    } catch {
      return null;
    }
  }
  // A stable key per input snapshot, so a late reply for old inputs is ignored.
  const key = (quiz, sources) => JSON.stringify([quiz, sources]);

  const topOf = (v) => jobs.reduce((a, k) => (v[k] > v[a] ? k : a), "slop");
  // The copy cards 2, 3 and 5 need when receipts shaped the result.
  function view(report, sources, scored) {
    const read = ["github", "x"].filter(
      (k) => sources[k]?.state === "read" && scored?.bySource?.[k],
    );
    const used = ["github", "x"].filter((k) =>
      ["read", "quiet"].includes(sources[k]?.state),
    );
    const optOut = ["github", "x"].filter((k) => sources[k]?.state === "opt_out");
    const final = report.id;
    const quizTop = report.quiz.id === "smooth" ? report.quiz.order[0] : report.quiz.id;
    const tops = Object.fromEntries(read.map((k) => [k, topOf(scored.bySource[k])]));
    const title = (k) => game.roles[k].title;
    const moved = report.combined && final !== report.quiz.id;
    let verdict;
    if (moved && !read.length && optOut.length)
      verdict = "No " + sourceName[optOut[0]] + ". Checks out.";
    else if (moved) verdict = "Your receipts moved you.";
    else if (!read.length) verdict = "Your quiz says it all.";
    else {
      const off = read.filter((k) => tops[k] !== quizTop);
      if (!off.length)
        verdict =
          (read.length === 2 ? "GitHub and X agree." : "Your " + sourceName[read[0]] + " agrees.") +
          " No notes.";
      else if (off.length === 1)
        verdict = "You say " + title(quizTop) + ". " + sourceName[off[0]] + " says " + title(tops[off[0]]) + ".";
      else if (tops.github === tops.x)
        verdict = "You say " + title(quizTop) + ". The internet disagrees.";
      else verdict = "Quiz, GitHub and X all disagree. Classic.";
    }
    const reason = (k) => scored?.reasons?.find((r) => r.source === k)?.text || null;
    const backer = read.find((k) => tops[k] === final && reason(k));
    const dissent = read.find((k) => tops[k] !== final);
    const bySource = scored?.bySource || null;
    return {
      unified: true,
      verdict,
      stamp: ["QUIZ", ...used.map((k) => sourceName[k].toUpperCase())].join(" + "),
      bySource,
      outlines: read,
      receipt: backer ? sourceName[backer].toUpperCase() + ": " + reason(backer) : null,
      dissent: dissent
        ? sourceName[dissent] + " says " + title(tops[dissent]) + "." +
          (reason(dissent) ? " " + reason(dissent) : "")
        : null,
      // Card 3: the quiz alone solid, GitHub dashed, X dotted, all from the same call.
      draw({ poly, point, axes, text, c }) {
        if (!bySource) return;
        const outline = (v, dash, color, width) => {
          const top = Math.max(...Object.values(v), 1);
          c.setLineDash(dash);
          poly(axes.map((axis) => point(axis, v[axis[0]] / top)), null, color, width);
          c.setLineDash([]);
        };
        outline(bySource.quiz, [], "#ffd9a0", 4);
        if (read.includes("github")) outline(bySource.github, [17, 9], "#52e3ff", 5);
        if (read.includes("x")) outline(bySource.x, [3, 9], "#f8f7ef", 6);
        const legend = [
          ["QUIZ", "#ffd9a0"],
          ...read.map((k) => (k === "github" ? ["GITHUB DASHED", "#52e3ff"] : ["X DOTTED", "#f8f7ef"])),
        ];
        legend.forEach(([label, color], i) =>
          text(label, 1032, 1000 - (legend.length - 1 - i) * 34, 26, "800 Inter", color, 300, "right"),
        );
      },
    };
  }

  // One results session. quiz.js passes its state in and calls a handful of hooks.
  // ctx: { github, x(), editX(), clearX(), render, add, button }
  function session(ctx) {
    const optOut = { github: false, x: false };
    let scored = null,
      scoring = null,
      held = false,
      holdTimer = null,
      shownType = null,
      moved = null,
      last = null;
    const onResults = () => document.body.classList.contains("result");
    const pending = () => ctx.github.pending || ctx.x().pending;
    function sources() {
      const xs = ctx.x();
      return {
        github: github(ctx.github.pending ? null : ctx.github.state, ctx.github.receipt, optOut.github),
        x: x(xs.data, xs.problem, optOut.x),
      };
    }
    function reset() {
      scoring?.abort();
      scoring = scored = moved = shownType = last = null;
      window.clearTimeout(holdTimer);
      holdTimer = null;
      held = false;
      optOut.github = optOut.x = false;
    }
    // Scores the current inputs once. A reply for older inputs is ignored.
    function rescore(points, src) {
      const k = key(points, src);
      if (scored?.key === k || scoring?.key === k) return k;
      scoring?.abort();
      scoring = null;
      if (!contributes(src.github) && !contributes(src.x)) {
        scored = { key: k, data: null };
        return k;
      }
      const request = new AbortController();
      request.key = k;
      scoring = request;
      score(points, src, request.signal).then((data) => {
        if (scoring !== request) return;
        scoring = null;
        scored = { key: k, data };
        if (onResults()) ctx.render();
      });
      return k;
    }
    // Before the reveal: returns false while holding, else the combined scores (or null).
    function prepare(scene, points) {
      const src = sources();
      const k = rescore(points, src);
      const busy = pending() || scoring?.key === k;
      // Give pending receipts up to four seconds before the first reveal.
      if (busy && !held && !shownType) {
        ctx.add(scene, "p", "holding", "Checking your receipts…");
        // One deadline for the whole wait, so arrivals can't stretch it.
        holdTimer ??= window.setTimeout(() => {
          holdTimer = null;
          held = true;
          if (onResults()) ctx.render();
        }, 4000);
        // Arrivals during the wait redraw as soon as they land.
        const watch = () =>
          window.setTimeout(() => {
            if (!onResults() || !document.querySelector(".holding")) return;
            if (pending()) watch();
            else ctx.render();
          }, 300);
        watch();
        return false;
      }
      // Nothing left to wait for: drop the deadline so it can't redraw for nothing.
      window.clearTimeout(holdTimer);
      holdTimer = null;
      held = true;
      last = { src, data: scored?.data || null };
      return last.data;
    }
    // After the result is computed: the view for the cards, and a note if the type changed.
    function reveal(scene, report) {
      const v = view(report, last.src, last.data);
      if (shownType && report.id !== shownType) moved = { from: shownType, to: report.id };
      shownType = report.id;
      if (moved)
        ctx
          .add(scene, "p", "moved", "Your result changed. " + game.roles[moved.from].title + " → " + game.roles[moved.to].title)
          .setAttribute("role", "status");
      // Card 2: one receipt can come from a source that supports the result.
      if (v.receipt) report.receipts = [...report.receipts.slice(0, 2), v.receipt];
      return v;
    }
    function label() {
      const xs = ctx.x();
      const part = (k, name) => {
        if (optOut[k]) return "No " + name;
        if (k === "github") {
          if (ctx.github.pending) return "GitHub…";
          if (!ctx.github.hasName) return null;
          return last?.src.github.state === "failed" ? "GitHub failed" : ctx.github.label;
        }
        if (xs.pending) return "X…";
        if (xs.problem) return "X failed";
        return xs.data ? "X ✓" : null;
      };
      const parts = [part("github", "GitHub"), xs.enabled && part("x", "X")].filter(Boolean);
      return parts.length ? "Receipts: " + parts.join(" · ") : "＋ Add receipts";
    }
    // One button for both sources on results.
    function bar(scene) {
      const el = ctx.add(scene, "div", "github-bar");
      el.id = "github-results";
      ctx.button(el, "github-link", label(), edit);
    }
    function edit() {
      const src = last?.src || sources();
      const xs = ctx.x();
      const dialog = ctx.add(document.body, "dialog", "github-dialog receipts-dialog");
      dialog.setAttribute("aria-labelledby", "receipts-title");
      const head = ctx.add(dialog, "div", "gh-top");
      ctx.add(head, "span", "", "Your receipts");
      ctx.button(head, "gh-close", "×", () => dialog.close()).setAttribute("aria-label", "Close");
      ctx.add(dialog, "h2", "big", "Bring receipts").id = "receipts-title";
      ctx.add(dialog, "p", "", "GitHub and X can settle a close quiz. A clear quiz lead stays.");
      const states = {
        skipped: "Not added",
        opt_out: "You don't have one",
        quiet: "Found, but little public activity",
        read: "Read",
        failed: "Couldn't read it. It doesn't count.",
      };
      const row = (k, name, has, busy, open, remove) => {
        const box = ctx.add(dialog, "div", "receipt-row");
        ctx.add(box, "strong", "", name);
        ctx.add(box, "span", "", busy ? "Checking…" : states[src[k].state]);
        if (!optOut[k])
          ctx.button(box, "github-link", has ? "Edit" : "Add", () => {
            dialog.close();
            open();
          });
        if (has && !optOut[k])
          ctx.button(box, "github-edit", "Remove", () => {
            dialog.close();
            remove();
            ctx.render();
          });
        ctx.button(box, "github-edit optout", optOut[k] ? "Undo" : "I don't have one", () => {
          optOut[k] = !optOut[k];
          if (optOut[k]) remove();
          dialog.close();
          ctx.render();
        });
      };
      row("github", "GitHub", ctx.github.hasName, ctx.github.pending, () => ctx.github.edit(true), () => ctx.github.reset());
      if (xs.enabled)
        row("x", "X", !!(xs.data || xs.problem || xs.pending), xs.pending, ctx.editX, ctx.clearX);
      dialog.onclose = () => dialog.remove();
      dialog.showModal();
    }
    // The intro: a plainer title and "I don't have one" for each field. A blank field is not evidence.
    function intro(box, title, fields) {
      title.firstChild.textContent = "Bring receipts ";
      const outs = ctx.add(box, "div", "profile-optouts");
      for (const [k, name] of [["github", "GitHub"], ["x", "X"]]) {
        const input = fields[k];
        if (!input) continue;
        const toggle = ctx.button(outs, "optout", "", () => {
          optOut[k] = !optOut[k];
          show();
        });
        const show = () => {
          input.disabled = optOut[k];
          if (optOut[k]) input.value = "";
          toggle.textContent = optOut[k] ? "No " + name + " · undo" : "I don't have " + name;
          toggle.setAttribute("aria-pressed", String(optOut[k]));
          input.dispatchEvent(new window.Event("input"));
        };
        show();
      }
      // Keep the opt-outs above the error line.
      const error = box.querySelector(".gh-error");
      if (error) box.append(error);
    }
    // "Why this result?": what each source did, and the summary on the combined scale.
    function explain(dialog, report, v) {
      if (!v || !last) return;
      ctx.add(dialog, "p", "summary", v.verdict);
      const notes = {
        skipped: "Not added.",
        opt_out: "You said you don't have one. That counts a little.",
        quiet: "Account found with little public activity. That counts a little.",
        read: "Read from public activity counts.",
        failed: "Couldn't read it, so it didn't count.",
      };
      ctx.add(dialog, "p", "summary", "GitHub: " + notes[last.src.github.state]);
      if (ctx.x().enabled) ctx.add(dialog, "p", "summary", "X: " + notes[last.src.x.state]);
      for (const r of last.data?.reasons || []) ctx.add(dialog, "p", "summary", "· " + r.text);
      if (!last.data && (contributes(last.src.github) || contributes(last.src.x)))
        ctx.add(dialog, "p", "summary", "The receipts scorer didn't answer, so this is your quiz result.");
    }
    function summary(report) {
      const { id, order } = report;
      if (id === "smooth")
        return "Quiz and receipts together put all four jobs within a point of each other, out of 10.";
      return (
        report.subtype + " · " + game.roles[order[0]].title + " + " + game.roles[order[1]].title +
        ". Your receipts settled it. " + report.mix
      );
    }
    return { reset, prepare, reveal, bar, intro, explain, summary };
  }
  return { version, github, x, contributes, score, key, view, session };
})();
if (typeof module !== "undefined") module.exports = receiptsProfile;
