// One profile from the quiz plus GitHub and X. Built only when the PROFILE flag is on.
// Everything for the combined result lives here so the shared quiz and card files
// carry only small hooks. Maps each source's live state onto the scoring contract
// in docs/x-integration.md. Only numeric features and source states go to /api/profile.
// A stale GitHub cache entry must not invalidate the other source's score.
function profileGitHubSignals(signals) {
  if (!signals || typeof signals !== "object" || Array.isArray(signals)) return null;
  const { signalKeys } = typeof module === "undefined" ? github : require("./github.js");
  if (!signalKeys.every((k) => Object.hasOwn(signals, k) &&
      Number.isInteger(signals[k]) && signals[k] >= 0 && signals[k] <= 100)) return null;
  return Object.fromEntries(signalKeys.map((k) => [k, signals[k]]));
}
const receiptsProfile = (() => {
  const version = "profile-v1";
  const jobs = ["slop", "sre", "adult", "hot"];
  const sourceName = { github: "GitHub", x: "X" };
  const providers = Object.keys(sourceName);
  const vector = (v) =>
    v && Object.keys(v).length === jobs.length &&
    jobs.every((k) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 10)
      ? Object.fromEntries(jobs.map((k) => [k, v[k]]))
      : null;

  // GitHub client states: read, counts, stealth, missing, invalid, failed, or null.
  function github(state, receipt, optOut) {
    if (optOut) return { state: "opt_out" };
    if (!state) return { state: "skipped" };
    if (state === "stealth") return { state: "quiet" };
    const signals = profileGitHubSignals(receipt?.features?.signals);
    // GitHub combines work and habits locally to one decimal place. Older
    // receipts can still contribute their numeric features without this vector.
    const points = receipt?.points;
    const scored = state === "read" && points && jobs.every((k) =>
      typeof points[k] === "number" && Number.isInteger(points[k] * 10) &&
      points[k] >= 0 && points[k] <= 10);
    if ((state === "read" || state === "counts") && signals)
      return {
        state: "read",
        features: {
          signals,
          subject: vector(receipt.features.subject),
          ...(scored ? { points: Object.fromEntries(jobs.map((k) => [k, points[k]])) } : {}),
        },
      };
    return { state: "failed" };
  }
  // X: a live response, an error, or nothing. A failed read never means anything.
  function x(data, problem, optOut) {
    if (optOut) return { state: "opt_out" };
    if (problem) return { state: "failed" };
    if (!data) return { state: "skipped" };
    if (data.version != null && data.version !== 2) return { state: "failed" };
    if (data.mode === "sparse" && Number.isInteger(data.total) && data.total >= 0 && data.total < 5)
      return { state: "quiet" };
    if (!["ai", "unclear", "unavailable"].includes(data.mode) || !Number.isInteger(data.total) ||
        data.total < 5 || data.total > 25) return { state: "failed" };
    // Numeric features from the separate extractor, when the server ran it.
    const sig = data.signals;
    if (sig?.version === "x-signals-v1" && vector(sig.axes) && sig.counts) {
      const c = sig.counts;
      const ok = ["total", "originals", "replies", "threads", "quotes"].every(
        (k) => Number.isInteger(c[k]) && c[k] >= 0 && c[k] <= 100,
      );
      if (ok && c.total === data.total && c.originals + c.replies + c.threads + c.quotes === c.total)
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
    // The text reader and the numeric extractor run independently. An
    // unavailable card contributes only when its separate scores validated.
    if (data.mode === "unavailable") return { state: "failed" };
    const { total, replies, threads, quotes } = data;
    if (![replies, threads, quotes].every((n) => Number.isInteger(n) && n >= 0))
      return { state: "failed" };
    const originals = total - replies - threads - quotes;
    if (originals < 0) return { state: "failed" };
    return {
      state: "read",
      features: {
        counts: { total, originals, replies, threads, quotes },
        axes: null,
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
      const expected = ["quiz", ...providers.filter((k) => contributes(sources[k]))];
      if (
        out?.version !== version || !game.acceptsProfile(quiz, out.combined) ||
        Object.keys(out.bySource || {}).length !== expected.length ||
        !expected.every((k) => vector(out.bySource[k])) ||
        !Array.isArray(out.reasons) || !out.reasons.length || out.reasons.length > 3 ||
        new Set(out.reasons.map((r) => r?.source)).size !== out.reasons.length ||
        !out.reasons.every((r) => expected.includes(r?.source) &&
          typeof r.text === "string" && r.text.trim() && r.text.length <= 100)
      ) return null;
      // Use the same tenths for the table, outlines and arithmetic.
      out.bySource.quiz = game.profileQuizPoints(quiz);
      if (sources.github.features?.points)
        out.bySource.github = sources.github.features.points;
      if (sources.x.features?.axes) out.bySource.x = sources.x.features.axes;
      // Older tabs and replies use the original v1 shape without weights.
      if (out.weights) {
        if (Object.keys(out.weights).length !== expected.length ||
            !expected.every((k) => Number.isInteger(out.weights[k]) &&
              out.weights[k] > 0 && out.weights[k] <= (k === "quiz" ? 200 : 10))) return null;
        const combined = game.combineProfile(out.bySource, out.weights);
        if (jobs.some((job) => combined[job] !== out.combined[job])) return null;
      }
      return out;
    } catch {
      return null;
    }
  }
  // Failed and skipped are distinct on screen, but neither reaches the model.
  const key = (quiz, sources) => JSON.stringify([
    quiz, ...providers.map((k) => contributes(sources[k]) ? sources[k] : null),
  ]);

  // Two equally weighted accounts should show the same share. Put any
  // rounding remainder on a distinct weight. There are at most three inputs.
  function shareLabels(weights) {
    const total = weights.reduce((sum, n) => sum + n, 0);
    const shares = weights.map((n) => Math.max(1, Math.round(100 * n / total)));
    const rest = 100 - shares.reduce((sum, n) => sum + n, 0);
    if (rest) {
      const unique = weights.findIndex((n) => weights.indexOf(n) === weights.lastIndexOf(n));
      if (unique === -1) return weights.map(() => "33⅓%");
      shares[unique] += rest;
    }
    return shares.map((n) => n + "%");
  }
  function topOf(v) {
    const top = Math.max(...Object.values(v));
    const winners = jobs.filter((k) => v[k] === top);
    return winners.length === 1 ? winners[0] : null;
  }
  // Keep the scores if a reason just repeats internal axis names.
  function reasonFor(scored, source) {
    const text = scored?.reasons.find((r) => r.source === source)?.text;
    return text && !/\b(?:slop|sre|hot|adult|(?:post|tweet)\s*#?\s*\d+)\b/i.test(text)
      ? text : null;
  }
  // The copy cards 2, 3 and 5 need when receipts shaped the result.
  function view(report, sources, scored) {
    if (!scored || !report.combined) return null;
    const used = providers.filter((k) => contributes(sources[k]) && scored.bySource[k]);
    const read = used.filter((k) => sources[k].state === "read");
    const optOut = used.filter((k) => sources[k].state === "opt_out");
    const final = report.id;
    const quizTop = report.quiz.id;
    const tops = Object.fromEntries(read.map((k) => [k, topOf(scored.bySource[k])]));
    const clear = read.filter((k) => tops[k]);
    const title = (k) => game.roles[k].title;
    const moved = report.combined && final !== report.quiz.id;
    let verdict;
    if (moved && used.length === 1 && optOut.length)
      verdict = "No " + sourceName[optOut[0]] + ". Checks out.";
    else if (moved) verdict = "Your receipts moved you.";
    else if (!clear.length || quizTop === "smooth") verdict = "Your quiz result held up.";
    else {
      const off = clear.filter((k) => tops[k] !== quizTop);
      if (!off.length)
        verdict =
          (clear.length === 2 ? "GitHub and X agree." : "Your " + sourceName[clear[0]] + " agrees.") +
          " No notes.";
      else if (off.length === 1)
        verdict = "You say " + title(quizTop) + ". " + sourceName[off[0]] + " says " + title(tops[off[0]]) + ".";
      else if (tops.github === tops.x)
        verdict = "You say " + title(quizTop) + ". The internet disagrees.";
      else verdict = "Quiz, GitHub and X all disagree. Classic.";
    }
    const reason = (k) => reasonFor(scored, k);
    const dissent = clear.find((k) => tops[k] !== final);
    const { bySource } = scored;
    return {
      unified: true,
      verdict,
      stamp: ["QUIZ", ...used.map((k) =>
        (optOut.includes(k) ? "NO " : "") + sourceName[k].toUpperCase(),
      )].join(" + "),
      bySource,
      outlines: read,
      weights: scored.weights,
      dissent: dissent
        ? sourceName[dissent] + " says " + title(tops[dissent]) + "." +
          (reason(dissent) ? " " + reason(dissent) : "")
        : null,
      // Card 3 and the explanation share the same four axes and source scores.
      draw({ poly, point, axes, text, c }) {
        const outline = (v, dash, color, width) => {
          c.setLineDash(dash);
          poly(axes.map((axis) => point(axis, v[axis[0]] / 10)), null, color, width);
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
    const scores = new Map();
    let scoring = null,
      held = false,
      holdTimer = null,
      shownType = null,
      shownScore = null,
      last = null;
    const onResults = () => document.body.classList.contains("result");
    const pending = () => ctx.github.pending || ctx.x().pending;
    function sources() {
      const xs = ctx.x();
      return {
        github: github(ctx.github.pending ? null : ctx.github.state, ctx.github.receipt, optOut.github),
        x: xs.enabled && !xs.pending ? x(xs.data, xs.problem, optOut.x) : { state: "skipped" },
      };
    }
    function cancelScore() {
      if (!scoring) return;
      window.clearTimeout(scoring.timer);
      scoring.controller.abort();
      scoring = null;
    }
    function reset() {
      cancelScore();
      scores.clear();
      shownType = shownScore = last = null;
      window.clearTimeout(holdTimer);
      holdTimer = null;
      held = false;
      optOut.github = optOut.x = false;
    }
    // Cache only this run's numeric snapshots. An aborted request may still
    // resolve, even after removing a source and adding the same one back.
    function rescore(points, src, k) {
      if (scoring && scoring.key !== k) cancelScore();
      if (scoring || scores.has(k) || !providers.some((p) => contributes(src[p]))) return;
      // Wait for the pair instead of spending a call on a half-finished edit.
      // At the initial deadline, use whatever has arrived.
      if (pending() && (!held || shownType)) return;
      const request = { key: k, controller: new AbortController() };
      scoring = request;
      function finish(data) {
        if (scoring !== request) return;
        window.clearTimeout(request.timer);
        scoring = null;
        scores.set(k, data);
        if (onResults()) ctx.render();
      }
      request.timer = window.setTimeout(() => {
        request.controller.abort();
        finish(null);
      }, 12000);
      score(points, src, request.controller.signal).then(finish);
    }
    // Returns false only during the initial hold. Source completion and the
    // scorer both trigger render, so a single deadline covers the whole wait.
    function prepare(scene, points) {
      const src = sources();
      const k = key(points, src);
      rescore(points, src, k);
      if (!held && (pending() || scoring)) {
        ctx.add(scene, "p", "holding", "Checking your receipts…");
        holdTimer ??= window.setTimeout(() => {
          holdTimer = null;
          held = true;
          if (onResults()) ctx.render();
        }, 4000);
        return false;
      }
      window.clearTimeout(holdTimer);
      holdTimer = null;
      held = true;
      last = { key: k, src, data: scores.get(k) || null, checking: !!scoring || pending() };
      return last.data;
    }
    // Report a change once, without announcing the interim quiz-only fallback
    // as a new verdict each time a source is edited.
    function reveal(scene, report) {
      if (shownType && !last.checking && report.id !== shownType)
        ctx
          .add(scene, "p", "moved", "Your result changed. " + game.roles[shownType].title + " → " + game.roles[report.id].title)
          .setAttribute("role", "status");
      else if (shownType && !last.checking && last.data && last.data !== shownScore) {
        const used = providers.filter((k) => last.data.bySource[k]).map((k) => sourceName[k]);
        ctx.add(scene, "p", "moved", used.join(" and ") + " counted. Your result held up.")
          .setAttribute("role", "status");
      }
      if (!shownType || !last.checking) {
        shownType = report.id;
        shownScore = last.data;
      }
      return view(report, last.src, last.data);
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
        if (last.src.x.state === "failed") return "X failed";
        return xs.data ? (xs.handle ? "@" + xs.handle : "X ✓") : null;
      };
      const parts = [part("github", "GitHub"), xs.enabled && part("x", "X")].filter(Boolean);
      if (!parts.length) return "＋ Add receipts";
      if (parts.length === 2 && parts.every((p) => p.startsWith("@"))) {
        if (parts[0].toLowerCase() === parts[1].toLowerCase())
          return "GitHub + X · " + parts[1];
        return "GitHub " + parts[0] + " · X " + parts[1];
      }
      return "Receipts: " + parts.join(" · ");
    }
    function status(k) {
      if (k === "github" ? ctx.github.pending : ctx.x().pending) return "Checking…";
      return {
        skipped: "Not added",
        opt_out: "You don't have one",
        quiet: "Found, but little public activity",
        read: "Read",
        failed: "Couldn't read it. It doesn't count.",
      }[last.src[k].state];
    }
    // One button for both sources on results.
    function bar(scene) {
      const el = ctx.add(scene, "div", "github-bar");
      el.id = "github-results";
      ctx.button(el, "github-link", label(), edit);
      // A lookup can finish while the receipts dialog is still open.
      for (const k of providers) {
        const line = document.querySelector(".receipt-state-" + k);
        if (line) line.textContent = status(k);
      }
    }
    function edit() {
      const xs = ctx.x();
      const dialog = ctx.add(document.body, "dialog", "github-dialog receipts-dialog");
      dialog.setAttribute("aria-labelledby", "receipts-title");
      const head = ctx.add(dialog, "div", "gh-top");
      ctx.add(head, "span", "", "Your receipts");
      ctx.button(head, "gh-close", "×", () => dialog.close()).setAttribute("aria-label", "Close");
      ctx.add(dialog, "h2", "big", "Bring receipts").id = "receipts-title";
      const row = (k, has, open, remove) => {
        const box = ctx.add(dialog, "div", "receipt-row");
        ctx.add(box, "strong", "", sourceName[k]);
        ctx.add(box, "span", "receipt-state-" + k, status(k));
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
      row("github", ctx.github.hasName, () => ctx.github.edit(true), () => ctx.github.remove());
      if (xs.enabled)
        row("x", !!(xs.data || xs.problem || xs.pending), ctx.editX, () => {
          xCompare.remove(ctx.x().data);
          ctx.clearX();
        });
      dialog.onclose = () => dialog.remove();
      dialog.showModal();
    }
    // The intro: a plainer title and "I don't have one" for each field. A blank field is not evidence.
    function intro(box, title, fields) {
      title.firstChild.textContent = fields.x ? "Include X and GitHub " : "Include GitHub ";
      const outs = ctx.add(box, "div", "profile-optouts");
      // Match the visual order of the fields, even when X is disabled.
      for (const k of ["x", "github"]) {
        const name = sourceName[k];
        const input = fields[k];
        if (!input) continue;
        const toggle = ctx.button(outs, "optout", "", () => {
          optOut[k] = !optOut[k];
          show();
        });
        toggle.setAttribute("aria-controls", input.id);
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
    // A side-by-side scorecard. Quiet and absent accounts can carry context,
    // but never get a column suggesting we measured their work or posts.
    function scorecard(dialog, report, v) {
      const columns = ["quiz", ...v.outlines];
      const table = ctx.add(dialog, "table", "source-scores");
      ctx.add(table, "caption", "", "Combined scores · out of 10");
      const header = ctx.add(ctx.add(table, "thead"), "tr");
      for (const name of ["Job", ...columns.map((k) => sourceName[k] || "Quiz"), "Final"])
        ctx.add(header, "th", "", name).setAttribute("scope", "col");
      // Only show the split when every contributing source has a column.
      if (v.weights && Object.keys(v.weights).length === columns.length) {
        const labels = shareLabels(columns.map((k) => v.weights[k]));
        labels.forEach((label, i) => ctx.add(header.children[i + 1], "span", "score-share", label));
      }
      const body = ctx.add(table, "tbody");
      for (const id of report.order) {
        const row = ctx.add(body, "tr");
        ctx.add(row, "th", "", game.roles[id].title).setAttribute("scope", "row");
        for (const k of columns) ctx.add(row, "td", "", String(v.bySource[k][id]));
        ctx.add(row, "td", "", String(report.points[id]));
      }
    }
    // "Why this result?": what each source did, and the summary on the combined scale.
    function explain(dialog, report, v) {
      if (!last || (!last.checking && providers.every((k) => last.src[k].state === "skipped"))) return;
      if (v) {
        ctx.add(dialog, "p", "summary", v.verdict);
        scorecard(dialog, report, v);
      }
      function explainSource(name, text) {
        const row = ctx.add(dialog, "p", "summary");
        ctx.add(row, "strong", "", name + " · ");
        ctx.add(row, "span", "", text);
      }
      const quizReason = reasonFor(last.data, "quiz");
      if (quizReason) explainSource("Quiz", quizReason);
      const notes = {
        opt_out: "You said you don't have one.",
        quiet: "Account found with little public activity.",
        read: "Read from public activity counts.",
        failed: "Couldn't read it, so it didn't count.",
      };
      const xs = ctx.x();
      for (const k of providers) {
        if (k === "x" && !xs.enabled) continue;
        const busy = k === "github" ? ctx.github.pending : xs.pending;
        const state = last.src[k].state;
        if (state === "skipped" && !busy) continue;
        let note = busy ? "Checking…" : notes[state];
        if (state === "read") {
          const features = last.src[k].features;
          if (features.subject) note = "Read from your public work and activity counts.";
          if (features.axes) note = "Read from your public posts and activity counts.";
          note = reasonFor(last.data, k) || note;
        }
        if (state === "failed") {
          const problem = k === "github" ? ctx.github.problem : xs.problem;
          if (problem) note = problem + " It didn't count.";
          else if (k === "x" && xs.data?.mode === "unavailable")
            note = "Post analysis was unavailable, so it didn't count.";
        }
        if (last.data?.bySource[k] && ["opt_out", "quiet"].includes(state))
          note += " That counts a little.";
        explainSource(sourceName[k], note);
      }
      if (!last.data && last.checking)
        ctx.add(dialog, "p", "summary", "We're still checking your receipts. This is your quiz result for now.");
      else if (!last.data && providers.some((k) => contributes(last.src[k]))) {
        ctx.add(dialog, "p", "summary", "The receipts scorer didn't answer, so this is your quiz result.");
        ctx.button(dialog, "retry-score action", "Try combining again", () => {
          // Reuse the reads. Only a deliberate retry can repeat a failed call.
          scores.delete(last.key);
          ctx.render();
        });
      }
    }
    function summary(report) {
      const { id, order } = report;
      if (id === "smooth")
        return "Quiz and receipts together put all four jobs within a point of each other, out of 10.";
      return (
        report.subtype + " · " + game.roles[order[0]].title + " + " + game.roles[order[1]].title +
        ". Quiz and receipts scored together. " + report.mix
      );
    }
    return { reset, prepare, reveal, bar, intro, explain, summary };
  }
  return { version, github, x, contributes, score, key, view, session, shareLabels };
})();
if (typeof module !== "undefined") module.exports = receiptsProfile;
