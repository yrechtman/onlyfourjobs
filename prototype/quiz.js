(() => {
  const posters = /*POSTERS*/ null;
  const $ = (id) => document.getElementById(id);
  const { roles, ids, total } = game;
  const answers = [];
  const flipFinal = Math.random() < 0.5;
  let first = null,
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
    btn?.classList.add("chosen");
    const sending = btn?.classList.contains("reply");
    if (sending) btn.parentElement.classList.add("sent");
    const next = () => {
      answers.push(value);
      first = null;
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
    if (first !== null) first = null;
    else if (answers.length) {
      const prev = answers.pop();
      if (Array.isArray(prev)) first = prev[0];
    }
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
  function render() {
    const q = game.current(answers);
    const i = answers.length;
    document.body.classList.toggle("result", !q);
    body.replaceChildren();
    info.replaceChildren();
    $("why")?.remove();
    $("track").replaceChildren();
    $("count").textContent = q ? pad(i + 1) + " / " + pad(total) : "Complete";
    for (let k = 0; k < total; k++)
      add($("track"), "i", k < i ? "done" : k === i ? "now" : "");
    back.disabled = i === 0 && !first;
    const scene = add(body, "div", q?.kind || "");
    scene.id = "scene";
    if (!q) {
      showResult(scene);
      return;
    }
    const label = add(scene, "div", "label");
    info.textContent = i === 0 ? "Startup personality test · 1 min" : "";
    if (q.kind === "confess") {
      label.textContent = "Confession";
      const copy = add(scene, "h2", "big statement", q.prompt);
      const actions = add(scene, "div", "actions");
      const no = button(actions, "action no", "← Disagree", () =>
        commit(false, no),
      );
      const yes = button(actions, "action ok", "Agree →", () =>
        commit(true, yes),
      );
      swipe(copy, (d) => (d > 0 ? yes.click() : no.click()), true);
      info.textContent = "Swipe or tap";
    } else {
      if (q.kind === "chat") {
        label.className = "thread-title";
        const people = add(label, "div", "people");
        people.setAttribute("aria-hidden", "true");
        for (const name of ["Max", "Jo"])
          add(people, "span", "avatar " + name.toLowerCase(), name[0]);
        add(label, "strong", "", q.subject);
        add(
          label,
          "span",
          "stamp",
          ["Today 9:01 AM", "Today 10:14 AM", "Today 4:11 PM"][i / 4],
        );
        const chat = add(scene, "div", "chat");
        q.messages.forEach(([name, msg], k) => {
          const row = add(chat, "div", "bubble");
          add(
            row,
            "span",
            "avatar " + name.toLowerCase(),
            name[0],
          ).setAttribute("aria-hidden", "true");
          const copy = add(row, "div", "incoming");
          add(copy, "div", "who", name);
          add(copy, k === 0 ? "h2" : "p", "msg", msg);
        });
      } else {
        label.textContent =
          q.kind === "final" ? "Final call" : "Rank your top two";
        add(scene, "h2", q.kind === "final" ? "big" : "", q.prompt);
      }
      const bottom = add(scene, "div", "bottom");
      if (q.kind !== "final")
        add(
          bottom,
          "div",
          "hint",
          q.kind === "chat"
            ? "Tap to reply"
            : first
              ? "Now pick your second choice"
              : "Pick your first choice",
        );
      const list = add(bottom, "div", "choices");
      const options = Object.entries(q.choices);
      if (q.kind === "final" && flipFinal) options.reverse();
      options.forEach(([id, text], k) => {
        if (q.kind === "final" && k === 1) add(list, "div", "or", "or");
        const b = button(
          list,
          { chat: "reply", rank: "pick", final: "versus" }[q.kind],
          "",
          () => {
            if (locked) return;
            if (q.kind !== "rank") {
              commit(id, b);
              return;
            }
            if (first && first !== id) {
              b.firstElementChild.textContent = "2";
              commit([first, id], b);
              return;
            }
            first = first ? null : id;
            render();
          },
        );
        if (q.kind === "rank") {
          b.setAttribute("aria-pressed", String(id === first));
          add(b, "span", "mark", id === first ? "1" : "");
        }
        add(b, "span", "", text);
      });
      if (q.kind === "rank")
        info.textContent = first ? "Tap 1 to undo" : "In order";
      if (q.kind === "final") info.textContent = "Go with your gut";
    }
  }
  function explain(report) {
    const dialog = add(document.body, "dialog", "review");
    dialog.setAttribute("aria-labelledby", "review-title");
    const head = add(dialog, "div", "review-head");
    add(head, "strong", "", "Your answers").id = "review-title";
    button(head, "", "Done", () => dialog.close());
    const { id, runner, points } = report;
    const gap = points[id] - points[runner];
    add(dialog, "h2", "", roles[id].title);
    add(
      dialog,
      "p",
      "summary",
      gap
        ? "You put " +
            roles[id].trait.toLowerCase() +
            " first. " +
            roles[id].title +
            " beat " +
            roles[runner].title +
            " by " +
            gap +
            " point" +
            (gap === 1 ? "" : "s") +
            "."
        : "You tied with " +
            roles[runner].title +
            ". Your final choice gave " +
            roles[id].title +
            " the edge.",
    );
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
      "A reply can show two instincts. The main one gets 3 points and the second gets 1. Agreeing with a confession adds 2.",
    );
    answers.forEach((answer, i) => {
      const q = game.current(answers.slice(0, i));
      const row = add(dialog, "div", "decision");
      add(
        row,
        "small",
        "",
        pad(i + 1) + " / " + (q.kind === "chat" ? q.context : q.prompt),
      );
      const text =
        q.kind === "confess"
          ? answer
            ? "Agree"
            : "Disagree"
          : Array.isArray(answer)
            ? answer.map((k) => q.choices[k]).join(" → ")
            : q.choices[answer];
      add(row, "p", "", text);
      const earned = game.credits(answers, i);
      add(
        row,
        "div",
        "earned",
        earned.length
          ? earned
              .map(([key, n]) => "+" + n + " " + roles[key].title)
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
      add(scene, "p", "", report.read);
    }
    const why = button(back.parentElement, "why", "Why this result?", () =>
      explain(report),
    );
    why.id = "why";
    back.after(why);
    button(info, "", "Play again ↻", () => {
      answers.length = 0;
      first = null;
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
    const arrows = ["ArrowLeft", "ArrowRight"];
    const idx = arrows.indexOf(e.key);
    if (idx !== -1 && (!q || q.kind === "confess" || q.kind === "final")) {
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
