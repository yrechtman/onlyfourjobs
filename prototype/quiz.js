(() => {
  const posters = /*POSTERS*/ null;
  const $ = (id) => document.getElementById(id);
  const { roles, ids, total } = game;
  const answers = [];
  const flipFinal = Math.random() < 0.5;
  // How people play, kept quietly alongside their answers.
  const signals = { ms: [], undos: 0, nudged: 0 };
  const stats = window.startQuizStats?.(answers, signals);
  let shownAt = Date.now();
  // After Friday: 0 is the 6 pm chat, 1 is the headline, 2 is the result.
  let outro = 0,
    locked = false,
    page = 0,
    cards = null;
  const profile =
    typeof github === "undefined"
      ? null
      : github.create((jump) => {
          const trigger = $("github-start");
          if (trigger) trigger.textContent = profile.label;
          if (!$("github-results")) return;
          if (jump) page = 4;
          if (!profile.receipt && page === 4) page = 0;
          render();
        });
  function add(parent, tag, cls = "", text = "") {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    parent.append(n);
    return n;
  }
  function button(parent, cls, text, fn) {
    const b = add(parent, "button", cls, text);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  const pad = (n) => String(n).padStart(2, "0");
  const info = $("note"),
    back = $("back"),
    body = $("content");
  const reduced = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // The four colors without the four faces: the portraits stay a surprise.
  ["ONLY", "FOUR", "JOBS", "?"].forEach((word, k) => {
    const band = add($("cast"), "div", "band", word);
    band.style.background = roles[ids[k]].color;
    band.style.color = roles[ids[k]].ink;
  });
  function commit(value, btn) {
    if (locked) return;
    locked = true;
    clearTimers();
    btn?.classList.add("chosen");
    const sending = btn?.classList.contains("reply");
    if (sending) btn.parentElement.classList.add("sent");
    const kind = game.current(answers)?.kind;
    if (kind !== "speed" && kind !== "chaos")
      signals.ms[answers.length] = Date.now() - shownAt;
    const next = () => {
      answers.push(value);
      stats?.progress();
      outro = 0;
      locked = false;
      page = 0;
      cards = null;
      render();
    };
    if (reduced()) next();
    else window.setTimeout(next, sending ? 300 : 160);
  }
  function undo() {
    if (locked) return;
    if (!answers.length) return;
    answers.pop();
    stats?.undo();
    signals.undos++;
    outro = 0;
    cards = null;
    render();
  }
  back.onclick = undo;
  function swipe(node, fn, visual) {
    let start = null;
    node.onpointerdown = (e) => {
      if (e.isPrimary && e.button === 0 && !locked) {
        start = [e.clientX, e.clientY];
        node.setPointerCapture?.(e.pointerId);
      }
    };
    node.onpointermove = (e) => {
      if (!start || !visual || reduced()) return;
      const x = Math.max(-90, Math.min(90, e.clientX - start[0]));
      node.style.transform =
        "translateX(" + x * 0.5 + "px) rotate(" + x * 0.06 + "deg)";
      node.style.color = Math.abs(x) < 30 ? "" : x < 0 ? "#cb271c" : "#21720a";
    };
    node.onpointercancel = () => {
      start = null;
      node.style.transform = "";
      node.style.color = "";
    };
    node.onpointerup = (e) => {
      if (!start) return;
      const dx = e.clientX - start[0],
        dy = e.clientY - start[1];
      node.onpointercancel();
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35)
        fn(Math.sign(dx));
    };
  }
  const timers = new Map();
  function later(fn, ms) {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.set(id, { fn, due: Date.now() + ms });
  }
  function clearTimers() {
    for (const id of timers.keys()) window.clearTimeout(id);
    timers.clear();
  }
  function thread(scene, q, i) {
    scene.classList.add("chat");
    const title = add(scene, "div", "thread-title");
    const people = add(title, "div", "people");
    people.setAttribute("aria-hidden", "true");
    for (const name of ["Max", "Jo"])
      add(people, "span", "avatar " + name.toLowerCase(), name[0]);
    add(title, "strong", "", "Launch crew");
    add(title, "span", "stamp", game.day(i) + " " + q.time);
    const chat = add(scene, "div", "chat");
    function bubble([name, text], k) {
      const row = add(chat, "div", "bubble");
      add(row, "span", "avatar " + name.toLowerCase(), name[0]).setAttribute(
        "aria-hidden",
        "true",
      );
      const copy = add(row, "div", "incoming");
      add(copy, "div", "who", name);
      add(copy, k === 0 ? "h2" : "p", "msg", text);
    }
    const epilogue = q.kind === "epilogue";
    // The verdict is fixed now. Load only this cover during the two outro screens.
    if (epilogue && posters) {
      const { id } = game.result(answers, signals);
      const cover = posters[roles[id].title];
      if (cover.preview) {
        const preload = new Image();
        preload.src = cover.preview;
        if (navigator.share && navigator.canShare) prepareShare(cover);
      }
    }
    const show = () => {
      chat.replaceChildren();
      q.messages.forEach(bubble);
      if (epilogue) {
        const wrap = add(scene, "div", "bottom");
        button(wrap, "action dark", "Read the coverage →", () => {
          outro = 1;
          render();
        });
        return;
      }
      choices(scene, q);
      // Use the divider's space so a nudge never moves a reply under a finger.
      const hint = scene.querySelector(".hint");
      later(() => {
        hint.classList.add("nudge");
        hint.replaceChildren();
        add(hint, "span", "nudge-name", "Max");
        add(hint, "span", "nudge-text", "hello??");
        signals.nudged++;
      }, 8000);
      later(() => {
        add(hint, "span", "nudge-text", "👀");
      }, 12500);
    };
    if (reduced()) show();
    else {
      add(chat, "div", "typing", "Max is typing…");
      later(show, 420);
    }
  }
  function calendarDrag(b, bin, id) {
    let start = null,
      drag = false,
      over = false;
    b.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || locked) return;
      start = [e.clientX, e.clientY];
      drag = false;
      b.setPointerCapture?.(e.pointerId);
    };
    b.onpointermove = (e) => {
      if (!start) return;
      const dx = e.clientX - start[0],
        dy = e.clientY - start[1];
      if (!drag && Math.hypot(dx, dy) < 7) return;
      drag = true;
      const r = bin.getBoundingClientRect();
      over =
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom;
      bin.classList.toggle("over", over);
      b.classList.add("dragging");
      b.style.transform = "translate(" + dx + "px," + dy + "px)";
    };
    const reset = () => {
      start = null;
      over = false;
      b.classList.remove("dragging");
      b.style.transform = "";
      bin.classList.remove("over");
    };
    b.onpointercancel = reset;
    b.onpointerup = (e) => {
      if (!start) return;
      b.onpointermove(e);
      if (drag && over) commit(id, b);
      reset();
    };
    // Ignore the synthetic click after a drag, including an abandoned drop.
    b.onclick = (e) => {
      if (!drag || e.detail === 0) commit(id, b);
    };
  }
  function miniScreen(b, id) {
    const titles = {
      hot: "launch party 🔥",
      slop: "localhost:3000",
      adult: "Launch plan   ·   40",
      sre: "Datadog",
    };
    const win = add(b, "span", "window " + id);
    win.setAttribute("aria-hidden", "true");
    add(win, "span", "titlebar", titles[id]);
    const preview = add(win, "span", "preview");
    if (id === "slop") add(preview, "span", "", "$ test test test ▋");
    if (id === "sre")
      for (const n of [
        4, 5, 3, 5, 6, 4, 3, 4, 5, 4, 5, 4, 3, 5, 4, 4, 5, 6, 5, 4, 5,
      ])
        add(preview, "i").style.height = n * 4 + "%";
    if (id === "adult") for (let k = 0; k < 5; k++) add(preview, "i");
    if (id === "hot") for (let k = 0; k < 3; k++) add(preview, "i");
  }
  function choices(scene, q) {
    const bottom = add(scene, "div", "bottom");
    if (q.kind === "chat") add(bottom, "div", "hint", "Tap to reply");
    if (q.kind === "react") add(bottom, "div", "hint", "React");
    if (q.kind === "calendar")
      add(bottom, "div", "hint", "Drag one to the trash or tap it to cancel");
    const list = add(bottom, "div", "choices");
    const bin =
      q.kind === "calendar"
        ? add(bottom, "div", "bin", "Drop here to cancel")
        : null;
    if (bin) add(bin, "i", "trash").setAttribute("aria-hidden", "true");
    const options = Object.entries(q.choices);
    const vs = q.kind === "final";
    if (vs && flipFinal) options.reverse();
    options.forEach(([id, { text, from }], k) => {
      if (vs && k === 1) add(list, "div", "or", "or");
      const cls = vs
        ? "versus"
        : {
            chat: "reply",
            react: "reaction",
            calendar: "meeting",
            screen: "laptop",
            review: "feedback",
          }[q.kind];
      const b = button(list, cls, "", () => commit(id, b));
      if (bin) {
        add(b, "span", "clock", from);
        calendarDrag(b, bin, id);
      }
      if (q.kind === "screen") miniScreen(b, id);
      if (q.kind === "review")
        add(b, "span", "quote", "“").setAttribute("aria-hidden", "true");
      add(b, "span", "", text);
      if (q.kind === "react") b.setAttribute("aria-label", "React " + text);
    });
  }
  function countdown(scene, seconds) {
    const bar = add(scene, "div", "timer");
    bar.setAttribute("aria-hidden", "true");
    const fill = add(bar, "i");
    fill.style.animationDuration = seconds + "s";
    if (reduced()) {
      // No sliding bar: step it down and show the seconds left.
      const left = add(bar, "span", "left");
      const steps = Math.ceil(seconds);
      const show = (k) => {
        fill.style.transform = "scaleX(" + Math.max(0, 1 - k / seconds) + ")";
        left.textContent = Math.max(0, Math.ceil(seconds - k)) + "s";
      };
      show(0);
      for (let k = 1; k < steps; k++) later(() => show(k), k * 1000);
    }
    return bar;
  }
  // A timed round explains itself first. The clock starts when they're ready.
  function brief(scene, title, copy, example, run) {
    const intro = add(scene, "div", "brief");
    add(intro, "h2", "big", title);
    add(intro, "p", "", copy);
    if (example) intro.append(example);
    const wrap = add(intro, "div", "bottom");
    button(wrap, "action dark go", "I’m ready →", () => {
      intro.remove();
      run();
    });
  }
  // Six gut calls. A pair that times out counts for nobody.
  function speedRound(scene, q) {
    const sample = document.createElement("div");
    sample.className = "sample choices";
    add(sample, "div", "versus", "Coffee");
    add(sample, "div", "or", "or");
    add(sample, "div", "versus", "Tea");
    brief(
      scene,
      "Speed round.",
      "Six quick pairs, " +
        q.seconds +
        " seconds each. Tap whichever is more you. If the bar runs out, it skips.",
      sample,
      () => runSpeed(scene, q),
    );
    info.textContent = "Timed";
  }
  function runSpeed(scene, q) {
    const picks = [];
    const cheers = ["Noted.", "Decisive.", "Gut call.", "No notes.", "Easy."];
    const top = add(scene, "div", "speed-top");
    const pips = add(top, "div", "pips");
    pips.setAttribute("aria-hidden", "true");
    q.pairs.forEach(() => add(pips, "i"));
    const step = add(top, "div", "step", "Go");
    const arena = add(scene, "div", "arena");
    function next() {
      clearTimers();
      const n = picks.length;
      Array.from(pips.children).forEach((pip, k) => {
        pip.className =
          k < n ? (picks[k] ? "hit" : "miss") : k === n ? "now" : "";
      });
      if (n === q.pairs.length) {
        commit(picks.slice());
        return;
      }
      const pair = Object.entries(q.pairs[n]);
      if (Math.random() < 0.5) pair.reverse();
      arena.replaceChildren();
      countdown(arena, q.seconds);
      const duel = add(arena, "div", "duel");
      pair.forEach(([id, text], k) => {
        if (k === 1) add(duel, "div", "vs", "vs");
        const b = button(duel, "versus tile" + (k ? " dark" : ""), text, () => {
          if (locked) return;
          b.classList.add("chosen");
          picks.push(id);
          step.className = "step";
          step.textContent = cheers[n % cheers.length];
          next();
        });
      });
      later(() => {
        picks.push(null);
        step.className = "step slow";
        step.textContent = "Too slow";
        next();
      }, q.seconds * 1000);
    }
    next();
    info.textContent = "← → or tap";
  }
  // Fifteen seconds of launch. Tap what you'd handle. The rest piles up.
  function chaosRound(scene, q) {
    const sample = document.createElement("div");
    sample.className = "sample pings";
    const ping = add(sample, "div", "ping");
    add(ping, "span", "app", "!").style.background = "#b42318";
    add(ping, "strong", "", "pagerbot");
    add(ping, "span", "", "502s on /signup");
    add(sample, "div", "step", "↑ Tap one to handle it");
    brief(
      scene,
      "Launch time.",
      "For " +
        q.seconds +
        " seconds, messages pour in faster than anyone could answer. Tap the ones you’d handle. Ignore the rest.",
      sample,
      () => runChaos(scene, q),
    );
    info.textContent = "Timed";
  }
  // Each source looks like its own app. None of them use a job's color.
  const apps = {
    Mentions: ["@", "#14171a"],
    pagerbot: ["!", "#b42318"],
    Sam: ["S", "#6941c6"],
    Max: ["M", "#3b6fd4"],
    Jo: ["J", "#8e55c7"],
    Legal: ["§", "#475467"],
    Finance: ["$", "#16794a"],
    Recruiting: ["R", "#0e7090"],
    Priya: ["P", "#805dbb"],
  };
  function runChaos(scene, q) {
    add(scene, "h2", "", q.prompt);
    const bar = countdown(scene, q.seconds);
    const tally = add(scene, "div", "tally");
    const doneEl = add(tally, "span", "", "0 handled");
    const unreadEl = add(tally, "span", "unread", "0 unread");
    // Fixed slots: a message never moves once it lands, so it stays tappable.
    const list = add(scene, "div", "pings slots");
    list.setAttribute("aria-live", "polite");
    const slots = Array.from({ length: 5 }, (_, n) => {
      const slot = add(list, "div", "slot");
      slot.dataset.key = n + 1;
      return slot;
    });
    const arrived = new Map();
    const handled = {},
      shown = {},
      taps = [];
    let first = null,
      done = 0,
      missed = 0,
      k = 0;
    function heat() {
      const open = list.querySelectorAll(".ping:not(.handled)").length;
      unreadEl.textContent = open + missed + " unread";
      scene.style.setProperty("--heat", Math.min(1, (open + missed) / 14));
    }
    function arrive() {
      if (k >= q.feed.length) return;
      const item = q.feed[k++];
      shown[item.role] = (shown[item.role] || 0) + 1;
      // Land in a free slot. If none is free, bury the oldest unanswered one.
      let slot = slots.find(
        (s) => !s.firstChild || s.firstChild.classList.contains("handled"),
      );
      if (!slot) {
        slot = slots.reduce((a, b) =>
          arrived.get(a) < arrived.get(b) ? a : b,
        );
        missed++;
        slot.classList.remove("bumped");
        void slot.offsetWidth;
        slot.classList.add("bumped");
      }
      arrived.set(slot, k);
      slot.replaceChildren();
      const b = add(slot, "button", "ping");
      b.type = "button";
      const [glyph, color] = apps[item.from] || [item.from[0], "#475467"];
      const icon = add(b, "span", "app", glyph);
      icon.style.background = color;
      icon.setAttribute("aria-hidden", "true");
      add(b, "strong", "", item.from);
      add(b, "span", "", item.text);
      b.onclick = () => {
        if (locked || b.classList.contains("handled")) return;
        b.classList.add("handled");
        handled[item.role] = (handled[item.role] || 0) + 1;
        taps.push(item.role);
        first = first || item.role;
        doneEl.textContent = ++done + " handled";
        window.setTimeout(() => b.remove(), reduced() ? 0 : 200);
        heat();
      };
      heat();
      later(arrive, q.every * 1000);
    }
    arrive();
    later(() => {
      bar.classList.add("over");
      commit({
        first,
        taps: taps.slice(),
        handled: { ...handled },
        shown: { ...shown },
      });
    }, q.seconds * 1000);
    info.textContent = "Tap or press 1–5";
  }
  function coverage(scene) {
    const [line, sub] = game.headline(answers);
    const paper = add(scene, "div", "paper");
    add(paper, "div", "masthead", "The Launch Wire");
    add(paper, "div", "dateline", "Friday · 6:00 PM");
    add(paper, "h2", "", line);
    add(paper, "p", "", sub);
    const wrap = add(scene, "div", "bottom");
    button(wrap, "action dark", "See my result →", () => {
      outro = 2;
      render();
    });
  }
  function render() {
    clearTimers();
    shownAt = Date.now();
    const i = answers.length;
    const q =
      game.current(answers) ||
      (outro === 0
        ? game.epilogue(answers, signals)
        : outro === 1
          ? { kind: "headline" }
          : null);
    document.body.classList.toggle("result", !q);
    body.replaceChildren();
    info.replaceChildren();
    $("why")?.remove();
    $("github-start")?.remove();
    $("track").replaceChildren();
    $("count").textContent =
      i < total ? pad(i + 1) + " / " + pad(total) : "Complete";
    for (let k = 0; k < total; k++)
      add($("track"), "i", k < i ? "done" : k === i ? "now" : "");
    back.disabled = i === 0;
    const scene = add(body, "div", q?.kind || "");
    scene.id = "scene";
    if (!q) {
      showResult(scene);
      return;
    }
    if (["chat", "react", "epilogue"].includes(q.kind)) {
      if (i === 0) {
        info.textContent = "2 min · ";
        credit(info, "by @yrechtman", links.x);
        if (profile) {
          const trigger = button(
            back.parentElement,
            "github-link",
            profile.label,
            () => {
              if (locked) return;
              const paused = Date.now();
              const pending = Array.from(timers.values());
              clearTimers();
              profile.edit(false, () => {
                // Pause both the reply clock and Max’s nudges while typing.
                shownAt += Date.now() - paused;
                for (const { fn, due } of pending)
                  later(fn, Math.max(0, due - paused));
              });
            },
          );
          trigger.id = "github-start";
          back.after(trigger);
        }
      }
      thread(scene, q, i);
      return;
    }
    if (q.kind === "headline") {
      coverage(scene);
      return;
    }
    const labels = {
      confess: "Confession",
      calendar: "Calendar",
      speed: "Speed round",
      screen: "Screen check",
      review: "Performance review",
      final: "Launch day",
      chaos: "Launch",
    };
    add(scene, "div", "label", game.day(i) + "  /  " + labels[q.kind]);
    if (q.kind === "confess") {
      const copy = add(scene, "h2", "big statement", q.prompt);
      const actions = add(scene, "div", "actions");
      const no = button(actions, "action no", "← Not me", () =>
        commit(false, no),
      );
      const yes = button(actions, "action ok", "Guilty →", () =>
        commit(true, yes),
      );
      swipe(copy, (d) => (d > 0 ? yes.click() : no.click()), true);
      info.textContent = "Swipe or tap";
    } else if (q.kind === "speed") speedRound(scene, q);
    else if (q.kind === "chaos") chaosRound(scene, q);
    else {
      add(scene, "h2", q.kind === "final" ? "big" : "", q.prompt);
      choices(scene, q);
    }
  }
  function explain(report) {
    const dialog = add(document.body, "dialog", "breakdown");
    dialog.setAttribute("aria-labelledby", "review-title");
    const head = add(dialog, "div", "review-head");
    add(head, "strong", "", "Your answers").id = "review-title";
    button(head, "", "Done", () => dialog.close());
    const { id, runner, points } = report;
    const leader = report.order[0];
    const gap = points[leader] - points[runner];
    add(dialog, "h2", "", roles[id].title);
    const summary =
      id === "smooth"
        ? "You scored at least " +
          game.smoothFloor +
          " on every axis, with " +
          (points[leader] - points[report.order[3]]) +
          " points between highest and lowest. Smooth needs a gap of " +
          game.smoothSpread +
          " or less."
        : report.subtype +
          " · " +
          roles[leader].title +
          " + " +
          roles[runner].title +
          ". " +
          (gap
            ? "You led by " + gap + " point" + (gap === 1 ? "" : "s") + "."
            : "Your last choice broke the tie.") +
          " " +
          report.mix;
    add(dialog, "p", "summary", summary);
    const grid = add(dialog, "div", "scores");
    report.order.forEach((key) => {
      const score = add(grid, "div", "score");
      score.style.borderColor = roles[key].color;
      add(score, "strong", "", roles[key].title + " · " + points[key]);
      add(score, "span", "", roles[key].trait);
    });
    add(
      dialog,
      "p",
      "guide",
      "Most answers count toward two jobs. Guilty adds 2, Not me costs 1 and canceling a meeting costs 2. Each speed-round pick adds 1 and the final call adds 3. At launch, each job earns up to 3 for what you handled plus 1 for what you grabbed first. The plot stops at zero.",
    );
    answers.forEach((answer, i) => {
      const q = game.current(answers.slice(0, i));
      const row = add(dialog, "div", "decision");
      add(
        row,
        "small",
        "",
        pad(i + 1) + " / " + game.day(i) + " · " + q.prompt,
      );
      const item = q.choices?.[answer];
      const handled = (n) => Object.values(n).reduce((a, b) => a + b, 0);
      const text =
        q.kind === "confess"
          ? answer
            ? "Guilty"
            : "Not me"
          : q.kind === "speed"
            ? answer
                .map((id, k) => (id ? q.pairs[k][id] : "too slow"))
                .join(" · ")
            : q.kind === "chaos"
              ? "Handled " +
                handled(answer.handled) +
                " of " +
                handled(answer.shown) +
                (answer.first ? ". First: " + roles[answer.first].title : "")
              : (q.kind === "calendar" ? "Canceled — " : "") + item.text;
      add(row, "p", "", text);
      const earned = game.credits(answers, i);
      add(
        row,
        "div",
        "earned",
        earned.length
          ? earned
              .map(
                ([key, n]) => (n > 0 ? "+" : "") + n + " " + roles[key].title,
              )
              .join("  ·  ")
          : "No points",
      );
    });
    if (report.habits.length) {
      const row = add(dialog, "div", "decision");
      add(row, "small", "", "How you played");
      add(
        row,
        "div",
        "earned",
        report.habits
          .map(([key, n]) => "+" + n + " " + roles[key].title)
          .join("  ·  "),
      );
    }
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }
  // Cache one in-flight download for the active cover. Never load other jobs' PNGs.
  let shareCover;
  function prepareShare(cover) {
    if (shareCover?.url !== cover.url) {
      shareCover = {
        url: cover.url,
        ready: fetch(cover.url, { priority: "low" })
          .then((response) => (response.ok ? response.blob() : null))
          .catch(() => null),
      };
    }
    return shareCover.ready;
  }
  // Credit for the idea: the post, the newsletter and the author.
  const links = {
    post: "https://99d.substack.com/p/there-will-only-be-four-jobs",
    subscribe: "https://99d.substack.com/subscribe",
    x: "https://x.com/yrechtman",
  };
  function credit(parent, text, href, cls = "") {
    const a = add(parent, "a", cls, text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }
  function credits(scene) {
    const box = add(scene, "div", "credit");
    const line = add(box, "p");
    line.append("Based on ");
    credit(line, "There will only be four jobs", links.post);
    line.append(" by Yoni Rechtman.");
    const row = add(box, "div", "credit-links");
    credit(row, "Subscribe to 99% Derisible ↗", links.subscribe, "action dark");
    credit(row, "Follow @yrechtman ↗", links.x, "action");
  }
  function showResult(scene) {
    stats?.reveal();
    const report = game.result(answers, signals);
    const role = roles[report.id];
    add(scene, "h2", posters ? "sr" : "", role.title);
    if (posters) {
      // Keep canvas encoding off the first result paint. Cache each page on use.
      const bonus = profile?.receipt;
      const deck = (cards = Array(bonus ? 5 : 4).fill(null));
      let compare;
      if (profile) {
        const bar = add(scene, "div", "github-bar");
        bar.id = "github-results";
        compare = button(
          bar,
          "github-link",
          bonus
            ? "See GitHub card →"
            : !profile.hasName
              ? "＋ Compare with GitHub"
              : profile.label,
          () => {
            if (bonus) go((page === 4 ? 0 : 4) - page);
            else profile.edit(true);
          },
        );
        if (bonus)
          button(bar, "github-edit", "Edit", () =>
            profile.edit(true),
          ).setAttribute("aria-label", "Edit GitHub username");
      }
      const getCard = (i) =>
        (deck[i] ??= renderCard(report, posters, i, bonus));
      const img = add(scene, "img", "card");
      img.width = 1080;
      img.height = 1350;
      img.draggable = false;
      const controls = add(scene, "div", "controls");
      const prev = button(controls, "", "←", () => go(-1));
      prev.setAttribute("aria-label", "Previous card");
      const dots = add(controls, "div", "dots");
      const next = button(controls, "", "→", () => go(1));
      next.setAttribute("aria-label", "Next card");
      const actions = add(scene, "div", "actions");
      const save = add(actions, "a", "action", "Save PNG ↓");
      save.addEventListener("click", () => stats?.card("saved", page));
      // Fetch just the winner on devices with file sharing. Do it before the
      // tap so navigator.share can run while the user gesture is still active.
      let coverBlob,
        preparing = false;
      const share = button(actions, "action dark", "Share ↗", async () => {
        const card = getCard(page);
        const sharing = page;
        try {
          let data = coverBlob;
          if (card.url.startsWith("data:")) {
            data = Uint8Array.from(atob(card.url.split(",")[1]), (c) =>
              c.charCodeAt(0),
            );
          }
          if (!data) {
            save.click();
            return;
          }
          const files = [
            new File([data], save.download, { type: "image/png" }),
          ];
          const text =
            "I’m " +
            (/^[AEIOU]/.test(role.title) ? "an " : "a ") +
            role.title +
            ". Which job are you? onlyfourjobs.com via @yrechtman";
          if (navigator.canShare?.({ files })) {
            await navigator.share({ files, text });
            stats?.card("shared", sharing);
          } else save.click();
        } catch (e) {
          if (e.name !== "AbortError") save.click();
        }
      });
      const canShare = !!(
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({
          files: [new File(["png"], "card.png", { type: "image/png" })],
        })
      );
      const cover = posters[role.title];
      function updateShare() {
        if (!canShare) {
          share.textContent =
            page === deck.length - 1 ? "Cover →" : "Next card →";
          return;
        }
        share.disabled = page === 0 && preparing;
        share.textContent = share.disabled ? "Preparing…" : "Share ↗";
      }
      if (canShare && cover.preview) {
        preparing = true;
        prepareShare(cover)
          .then((blob) => {
            coverBlob = blob;
          })
          .finally(() => {
            preparing = false;
            if (cards === deck) updateShare();
          });
      }
      if (!canShare) {
        share.textContent = "Next card →";
        share.onclick = () => go(1);
      }
      function go(step) {
        page = (page + step + deck.length) % deck.length;
        if (bonus)
          compare.textContent =
            page === 4 ? "← Back to my result" : "See GitHub card →";
        const card = getCard(page);
        img.onerror = null;
        img.style.backgroundImage = "";
        if (page === 0 && cover.preview) {
          img.style.backgroundImage = "url(" + cover.thumb + ")";
          img.style.backgroundSize = "cover";
          img.onerror = () => {
            img.onerror = null;
            img.style.backgroundImage = "";
            img.src = cover.url;
          };
          img.src = cover.preview;
        } else img.src = card.url;
        img.alt = page + 1 + " of " + deck.length + ". " + card.alt;
        save.href = card.url;
        save.download = posters[role.title].filename.replace(
          ".png",
          page
            ? "-" + ["", "read", "split", "blind-spot", "github"][page] + ".png"
            : ".png",
        );
        Array.from(dots.children).forEach((b, i) =>
          b.setAttribute("aria-current", String(i === page)),
        );
        updateShare();
      }
      cards.forEach((card, i) => {
        const b = button(dots, "", "", () => go(i - page));
        b.setAttribute(
          "aria-label",
          [
            "Your type",
            "Your read",
            "Your working style",
            "Your blind spot",
            "GitHub comparison",
          ][i],
        );
        add(b, "i");
      });
      swipe(img, (d) => go(-d));
      go(0);
      // Warm one page per idle period. A swipe can always render it sooner.
      function warm(i) {
        if (i >= deck.length || !window.requestIdleCallback) return;
        window.requestIdleCallback(() => {
          if (cards !== deck) return;
          getCard(i);
          warm(i + 1);
        });
      }
      if (document.fonts)
        document.fonts.ready.then(() => {
          if (cards === deck) warm(1);
        });
    } else {
      add(scene, "p", "", report.core + " " + report.receipts.join(". "));
      add(scene, "p", "", report.subtype + " · " + report.mix);
      add(scene, "p", "", report.blind + " " + report.experiment);
    }
    credits(scene);
    const why = button(back.parentElement, "why", "Why this result?", () =>
      explain(report),
    );
    why.id = "why";
    back.after(why);
    button(info, "", "Play again ↻", () => {
      stats?.replay();
      profile?.reset();
      answers.length = 0;
      shareCover = undefined;
      signals.ms.length = 0;
      signals.undos = signals.nudged = 0;
      stats?.reset();
      outro = 0;
      cards = null;
      page = 0;
      render();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || locked) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      undo();
      return;
    }
    const q = game.current(answers);
    if (e.key === "Enter" && body.querySelector(".go")) {
      e.preventDefault();
      body.querySelector(".go").click();
      return;
    }
    if (!q && outro < 2) {
      if (e.key === "Enter" || e.key === "1") {
        e.preventDefault();
        body.querySelector(".action")?.click();
      }
      return;
    }
    const arrows = ["ArrowLeft", "ArrowRight"];
    const idx = arrows.indexOf(e.key);
    if (idx !== -1 && (!q || ["confess", "final", "speed"].includes(q.kind))) {
      const buttons = body.querySelectorAll(
        q ? ".actions button, .versus" : ".controls > button",
      );
      buttons[idx]?.click();
      e.preventDefault();
    } else if (q && /^[1-5]$/.test(e.key))
      (q.kind === "chaos"
        ? body
            .querySelectorAll(".slot")
            [+e.key - 1]?.querySelector(".ping:not(.handled)")
        : body.querySelectorAll("button")[+e.key - 1]
      )?.click();
  });
  render();
})();
