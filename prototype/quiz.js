(() => {
  const posters = /*POSTERS*/ null;
  const $ = (id) => document.getElementById(id);
  const { roles, ids, total } = game;
  const answers = [];
  const flipFinal = Math.random() < 0.5;
  let revealed = false,
    locked = false,
    page = 0,
    cards = null;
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
  if (posters) {
    for (const id of ids) {
      const cell = add($("cast"), "div", "pair");
      const img = add(cell, "img");
      img.alt = "";
      img.src = posters[roles[id].title].url;
    }
  } else {
    document.querySelector("aside").style.display = "none";
    document.querySelector("main").style.display = "block";
  }
  function commit(value, btn) {
    if (locked) return;
    locked = true;
    clearTimers();
    btn?.classList.add("chosen");
    const sending = btn?.classList.contains("reply");
    if (sending) btn.parentElement.classList.add("sent");
    const next = () => {
      answers.push(value);
      revealed = false;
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
    revealed = false;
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
  const timers = [];
  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }
  function clearTimers() {
    while (timers.length) window.clearTimeout(timers.pop());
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
    const show = () => {
      chat.replaceChildren();
      q.messages.forEach(bubble);
      if (epilogue) {
        const wrap = add(scene, "div", "bottom");
        button(wrap, "action dark", "See my result →", () => {
          revealed = true;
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
    if (q.kind === "calendar")
      add(bottom, "div", "hint", "Drag one to the trash or tap it to cancel");
    const list = add(bottom, "div", "choices");
    const bin =
      q.kind === "calendar"
        ? add(bottom, "div", "bin", "Drop here to cancel")
        : null;
    if (bin) add(bin, "i", "trash").setAttribute("aria-hidden", "true");
    const options = Object.entries(q.choices);
    const vs = q.kind === "final" || q.kind === "either";
    if (vs && flipFinal) options.reverse();
    options.forEach(([id, { text, from }], k) => {
      if (vs && k === 1) add(list, "div", "or", "or");
      const cls = vs
        ? "versus"
        : {
            chat: "reply",
            calendar: "meeting",
            inbox: "dm",
            screen: "laptop",
            review: "feedback",
          }[q.kind];
      const b = button(list, cls, "", () => commit(id, b));
      if (q.kind === "inbox") {
        add(b, "span", "avatar", from[0].toUpperCase()).setAttribute(
          "aria-hidden",
          "true",
        );
        const body = add(b, "span", "mail");
        add(body, "strong", "sender", from);
        add(body, "span", "excerpt", text);
      } else {
        if (bin) {
          add(b, "span", "clock", from);
          calendarDrag(b, bin, id);
        }
        if (q.kind === "screen") miniScreen(b, id);
        if (q.kind === "review")
          add(b, "span", "quote", "“").setAttribute("aria-hidden", "true");
        add(b, "span", "", text);
      }
    });
  }
  function render() {
    clearTimers();
    const i = answers.length;
    const q = game.current(answers) || (!revealed && game.epilogue(answers));
    document.body.classList.toggle("result", !q);
    body.replaceChildren();
    info.replaceChildren();
    $("why")?.remove();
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
    if (q.kind === "chat" || q.kind === "epilogue") {
      if (i === 0) info.textContent = "Launch week · 90 sec";
      thread(scene, q, i);
      return;
    }
    const labels = {
      confess: "Confession",
      inbox: "4 unread",
      calendar: "Calendar",
      screen: "Screen check",
      review: "Performance review",
      either: "This or that",
      final: "Launch day",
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
    } else {
      add(
        scene,
        "h2",
        ["either", "final"].includes(q.kind) ? "big" : "",
        q.prompt,
      );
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
      "Some answers count toward two jobs. Guilty adds 2, Not me costs 1 and canceling a meeting costs 2. Friday adds 3. The plot stops at zero.",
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
      const text =
        q.kind === "confess"
          ? answer
            ? "Guilty"
            : "Not me"
          : (q.kind === "inbox"
              ? item.from + " — "
              : q.kind === "calendar"
                ? "Canceled — "
                : "") + item.text;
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
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }
  function showResult(scene) {
    const report = game.result(answers);
    const role = roles[report.id];
    add(scene, "h2", posters ? "sr" : "", role.title);
    if (posters) {
      if (!cards) cards = renderCards(report, posters);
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
      const share = button(actions, "action dark", "Share ↗", async () => {
        const card = cards[page];
        try {
          const bytes = Uint8Array.from(atob(card.url.split(",")[1]), (c) =>
            c.charCodeAt(0),
          );
          const files = [
            new File([bytes], save.download, { type: "image/png" }),
          ];
          if (navigator.canShare?.({ files })) await navigator.share({ files });
          else save.click();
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
      if (!canShare) {
        share.textContent = "Next card →";
        share.onclick = () => go(1);
      }
      function go(step) {
        page = (page + step + 4) % 4;
        const card = cards[page];
        img.src = card.url;
        img.alt = page + 1 + " of 4. " + card.alt;
        save.href = card.url;
        save.download = posters[role.title].filename.replace(
          ".png",
          page
            ? "-" + ["", "tell", "split", "blind-spot"][page] + ".png"
            : ".png",
        );
        Array.from(dots.children).forEach((b, i) =>
          b.setAttribute("aria-current", String(i === page)),
        );
        if (!canShare)
          share.textContent = page === 3 ? "Cover →" : "Next card →";
      }
      cards.forEach((card, i) => {
        const b = button(dots, "", "", () => go(i - page));
        b.setAttribute(
          "aria-label",
          ["Your type", "Your tell", "Your working style", "Your blind spot"][
            i
          ],
        );
        add(b, "i");
      });
      swipe(img, (d) => go(-d));
      go(0);
    } else {
      add(scene, "p", "", report.line);
      add(scene, "p", "", report.subtype + " · " + report.mix);
      add(scene, "p", "", report.blind + " " + report.experiment);
    }
    const why = button(back.parentElement, "why", "Why this result?", () =>
      explain(report),
    );
    why.id = "why";
    back.after(why);
    button(info, "", "Play again ↻", () => {
      answers.length = 0;
      revealed = false;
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
    if (!q && !revealed) {
      if (e.key === "Enter" || e.key === "1") {
        e.preventDefault();
        body.querySelector(".action")?.click();
      }
      return;
    }
    const arrows = ["ArrowLeft", "ArrowRight"];
    const idx = arrows.indexOf(e.key);
    if (
      idx !== -1 &&
      (!q || q.kind === "confess" || q.kind === "final" || q.kind === "either")
    ) {
      const buttons = body.querySelectorAll(
        q ? ".actions button, .versus" : ".controls > button",
      );
      buttons[idx]?.click();
      e.preventDefault();
    } else if (q && /^[1-4]$/.test(e.key))
      body.querySelectorAll("button")[+e.key - 1]?.click();
  });
  render();
})();
