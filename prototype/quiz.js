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
    opening = true,
    locked = false,
    page = 0,
    cards = null,
    undoSpeed = null;
  let xReceipt = null, xPending = null, xProblem = "";
  function resetX() {
    xPending?.abort();
    xPending = xReceipt = null;
    xProblem = "";
  }
  async function startX(handle) {
    resetX();
    const request = (xPending = new AbortController());
    const result = await xCompare.read(handle, request);
    if (request !== xPending) return;
    xPending = null;
    xReceipt = result.data || null;
    xProblem = result.error || "";
    // Keep the current question, timers and result page intact.
    if ($("github-results") || document.querySelector(".holding")) render();
  }
  const xEnabled =
    typeof xCompare !== "undefined" && !!window.crypto?.randomUUID;
  const profile =
    typeof github === "undefined"
      ? null
      : github.create((jump) => {
          const trigger = $("github-start");
          if (trigger) trigger.textContent = profile.label;
          if (!$("github-results") && !document.querySelector(".holding"))
            return;
          if (jump) page = githubPage;
          if (!profile.receipt && page === githubPage) page = 0;
          render();
        });
  // One profile (PROFILE flag): GitHub and X shape the result instead of adding
  // their own cards. Pending reads count as skipped until they land.
  const unified = typeof receiptsProfile !== "undefined" && !!profile;
  const optOut = { github: false, x: false };
  let scored = null,
    scoring = null,
    held = false,
    holdTimer = null,
    shownType = null,
    moved = null;
  function sources() {
    return {
      github: receiptsProfile.github(
        profile?.pending ? null : profile?.state,
        profile?.receipt,
        optOut.github,
      ),
      x: receiptsProfile.x(xReceipt, xProblem, optOut.x),
    };
  }
  function resetProfile() {
    scoring?.abort();
    scoring = scored = moved = shownType = null;
    window.clearTimeout(holdTimer);
    holdTimer = null;
    held = false;
    optOut.github = optOut.x = false;
  }
  // Scores the current inputs once. A reply for older inputs is ignored.
  function rescore(points, src) {
    const key = receiptsProfile.key(points, src);
    if (scored?.key === key || scoring?.key === key) return key;
    scoring?.abort();
    scoring = null;
    if (!receiptsProfile.contributes(src.github) && !receiptsProfile.contributes(src.x)) {
      scored = { key, data: null };
      return key;
    }
    const request = new AbortController();
    request.key = key;
    scoring = request;
    receiptsProfile.score(points, src, request.signal).then((data) => {
      if (scoring !== request) return;
      scoring = null;
      scored = { key, data };
      if (document.body.classList.contains("result")) render();
    });
    return key;
  }
  // What you do at work. Hosted builds only, since the read comes from /api/work.
  // Only the AI's short label and lines are shown, never what was typed.
  const asks = !!profile;
  let work = null;
  const declined = {
    field: "declined",
    label: "Classified",
    chat: "still don't know what you do here. great launch though",
    headline: "Sources Unable To Confirm What Local Employee Does",
    roasts: {
      slop: "Nobody knows what you do, but you shipped it before anyone could ask.",
      sre: "Your job is a mystery, and so is how anything here still works.",
      adult: "Wouldn't say what you do. Very Adult. Very reviewed by legal.",
      hot: "Nobody knows your title. Everybody knows your name.",
      smooth: "Undisclosed role, undisclosed opinions. Smooth all the way down.",
    },
  };
  function tidy(read) {
    const line = (v, max) =>
      typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null;
    if (!read || !/^[a-z]{2,20}$/.test(read.field)) return null;
    const out = {
      field: read.field,
      label: line(read.label, 24),
      chat: line(read.chat, 90),
      headline: line(read.headline, 100),
      roasts: {},
    };
    for (const k of ["slop", "sre", "adult", "hot", "smooth"])
      out.roasts[k] = line(read.roasts?.[k], 140);
    return out.label ? out : null;
  }
  function readWork(text) {
    const ask = (work = { read: null });
    if (typeof fetch !== "function") return;
    const stop = new AbortController();
    const timer = window.setTimeout(() => stop.abort(), 9000);
    fetch("/api/work", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      credentials: "omit",
      signal: stop.signal,
    })
      .then((r) => (r.status === 200 ? r.json() : null))
      .catch(() => null)
      .then((read) => {
        window.clearTimeout(timer);
        if (work !== ask) return;
        ask.read = tidy(read);
        if (ask.read) stats?.field(ask.read.field);
      });
  }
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
    if (undoSpeed?.()) {
      signals.undos++;
      return;
    }
    const previous = answers.pop();
    stats?.undo();
    signals.undos++;
    outro = 0;
    cards = null;
    // Reopen the last pair when returning from the round after speed.
    render(
      game.current(answers)?.kind === "speed" ? previous.slice(0, -1) : null,
    );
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
  function header(scene, stamp) {
    scene.classList.add("chat");
    const title = add(scene, "div", "thread-title");
    const people = add(title, "div", "people");
    people.setAttribute("aria-hidden", "true");
    for (const name of ["Max", "Jo"])
      add(people, "span", "avatar " + name.toLowerCase(), name[0]);
    add(title, "strong", "", "Launch crew");
    add(title, "span", "stamp", stamp);
    return add(scene, "div", "chat");
  }
  function message(chat, [name, text], lead) {
    const row = add(chat, "div", "bubble");
    add(row, "span", "avatar " + name.toLowerCase(), name[0]).setAttribute(
      "aria-hidden",
      "true",
    );
    const copy = add(row, "div", "incoming");
    add(copy, "div", "who", name);
    add(copy, lead ? "h2" : "p", "msg", text);
  }
  // Monday, before the first message: what you actually do. Skippable.
  function askWork(scene) {
    const chat = header(scene, game.day(0) + " 8:58 AM");
    message(chat, ["Max", "ok quick one before launch eats the week"], true);
    message(chat, ["Jo", "what do you actually do here. real answer, not the linkedin one"]);
    const bottom = add(scene, "form", "bottom work-form");
    const label = add(bottom, "label", "sr", "What you do at work");
    label.htmlFor = "work-input";
    const row = add(bottom, "div", "work-row");
    const field = add(row, "input");
    field.id = "work-input";
    field.placeholder = "your job, roughly";
    field.autocomplete = "off";
    field.maxLength = 80;
    add(row, "button", "work-send", "Send").type = "submit";
    const note = add(
      bottom, "small", "",
      "AI reads your answer for the roast. We save only your job category or that you skipped. Leave out names and contact info.",
    );
    note.id = "work-note";
    field.setAttribute("aria-describedby", note.id);
    const skip = button(bottom, "reply work-skip", "i'd rather not say", () => {
      work = { read: declined };
      stats?.field("declined");
      render();
    });
    skip.type = "button";
    bottom.onsubmit = (e) => {
      e.preventDefault();
      const text = field.value.replace(/\s+/g, " ").trim();
      if (!text) {
        field.focus();
        return;
      }
      readWork(text);
      render();
    };
  }
  function thread(scene, q, i) {
    const chat = header(scene, game.day(i) + " " + q.time);
    const bubble = (m, k) => message(chat, m, k === 0);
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
      if (epilogue && work?.read?.chat) bubble(["Jo", work.read.chat], 1);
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
  function runSpeed(scene, q, picks = []) {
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
    undoSpeed = () => {
      if (!picks.length) return false;
      picks.pop();
      step.className = "step";
      step.textContent = "Go";
      next();
      return true;
    };
    next();
    info.textContent = "← → or tap";
  }
  // Friday: fix, cut, add or send. What you spend 25 seconds on is the read.
  function chaosRound(scene, q) {
    const sample = document.createElement("div");
    sample.className = "sample mail";
    add(sample, "span", "line fix", "Were thrilled to finally share this.");
    add(sample, "div", "step", "↑ Tap anything in the draft to change it");
    brief(
      scene,
      "Launch email.",
      "Max hits send to 4,812 customers in " +
        q.seconds +
        " seconds. Fix it, cut it, add to it, or send it yourself.",
      sample,
      () => runEmail(scene, q),
    );
    info.textContent = "Timed";
  }
  function runEmail(scene, q) {
    const started = Date.now();
    const bar = countdown(scene, q.seconds);
    const status = add(scene, "div", "step", "Max sends in " + q.seconds + "s");
    // Suggestions sit above the draft and Send sits in its header, so nothing
    // you might tap moves when the email grows.
    const chips = add(scene, "div", "chips");
    const mail = add(scene, "div", "mail");
    const head = add(mail, "div", "mail-head");
    const meta = add(head, "div", "mail-meta");
    add(meta, "div", "", "To: " + q.to);
    add(meta, "strong", "", q.subject);
    const body = add(mail, "div", "mail-body");
    const sign = document.createElement("p");
    sign.className = "sign";
    sign.textContent = "— The team";
    const handled = {},
      shown = {},
      taps = [],
      edits = [];
    let first = null,
      done = false;
    function tap(item) {
      if (item.key) edits.push(item.key);
      handled[item.role] = (handled[item.role] || 0) + 1;
      taps.push(item.role);
      first = first || item.role;
    }
    function finish(sent) {
      if (done) return;
      done = true;
      bar.classList.add("over");
      commit({
        first,
        taps: taps.slice(),
        edits: edits.slice(),
        elapsed: sent ? Math.min(q.seconds, Math.max(0, Date.now() - started) / 1000) : q.seconds,
        handled: { ...handled },
        shown: { ...shown },
        sent,
      });
    }
    for (const item of q.feed) {
      shown[item.role] = (shown[item.role] || 0) + 1;
      if (item.kind === "send") continue;
      if (item.kind === "add") {
        const chip = button(chips, "chip", "+ " + item.text, () => {
          if (locked || done || chip.disabled) return;
          // Stays in place, faded, so the draft below never shifts.
          chip.disabled = true;
          add(body, "p", "added", item.text);
          body.append(sign);
          tap(item);
        });
        continue;
      }
      const line = button(body, "line " + item.kind, item.text, () => {
        if (locked || done || line.classList.contains("done")) return;
        line.classList.add("done");
        if (item.kind === "fix") line.textContent = item.fixed;
        tap(item);
      });
    }
    body.append(sign);
    const send = q.feed.find((item) => item.kind === "send");
    button(head, "send", send.text + " ➤", () => {
      if (locked || done) return;
      tap(send);
      finish(true);
    });
    for (let k = 1; k < q.seconds; k++)
      later(() => {
        status.textContent = "Max sends in " + (q.seconds - k) + "s";
      }, k * 1000);
    later(() => finish(false), q.seconds * 1000);
    info.textContent = "Tap to edit";
  }
  // Before Monday: what the quiz is, where it comes from, and optional profiles.
  function premise(scene) {
    $("count").textContent = "2 min";
    $("track").replaceChildren();
    add(scene, "h2", "big", "There will only be four jobs.");
    const list = add(scene, "ul", "jobs");
    for (const [key, line] of [
      ["slop", "Ships the thing, with every tool, from any team."],
      ["sre", "Keeps all that stuff stable, secure and boring."],
      ["adult", "Says “hey, come on” before it goes off a cliff."],
      ["hot", "The interface layer. Many ways to be hot."],
    ]) {
      const row = add(list, "li");
      const tag = add(row, "b", "", roles[key].title);
      tag.style.background = roles[key].color;
      tag.style.color = roles[key].ink;
      add(row, "span", "", line);
    }
    const pitch = add(scene, "p", "pitch");
    pitch.append(
      "Play through launch week to find yours. From ",
    );
    credit(pitch, "the world-historic post", links.post);
    pitch.append(" by ");
    credit(pitch, "@yrechtman", links.x);
    pitch.append(".");
    const form = add(scene, "form", "bottom");
    let field, xField, error;
    if (profile) {
      const box = add(form, "div", "intro-github");
      const title = add(box, "div", "bonus-title",
        unified
          ? "Bring receipts "
          : (xEnabled ? "Add your GitHub and X" : "Add your GitHub") +
            " for best results on your truest self ");
      add(title, "span", "", "optional");
      const fields = add(box, "div", xEnabled ? "profile-fields" : "");
      function account(id, name, placeholder) {
        const label = add(fields, "label", xEnabled ? "profile-field" : "");
        add(label, "span", xEnabled ? "profile-name" : "sr", name);
        const input = add(label, "input");
        label.htmlFor = input.id = id;
        input.placeholder = placeholder;
        input.autocomplete = "off";
        input.setAttribute("autocapitalize", "none");
        input.spellcheck = false;
        input.maxLength = 120;
        return input;
      }
      field = account("intro-github", "GitHub", "username");
      if (xEnabled) xField = account("intro-x", "X", "@handle");
      if (unified) {
        // "I don't have one" is evidence. A blank field is not.
        const outs = add(box, "div", "profile-optouts");
        for (const [k, input, name] of [
          ["github", field, "GitHub"],
          ["x", xField, "X"],
        ]) {
          if (!input) continue;
          const toggle = button(outs, "optout", "", () => {
            optOut[k] = !optOut[k];
            show();
          });
          const show = () => {
            input.disabled = optOut[k];
            if (optOut[k]) input.value = "";
            toggle.textContent = optOut[k]
              ? "No " + name + " · undo"
              : "I don't have " + name;
            toggle.setAttribute("aria-pressed", String(optOut[k]));
          };
          show();
        }
      }
      error = add(box, "p", "gh-error");
      error.setAttribute("role", "alert");
    }
    const go = add(form, "button", "action dark", "Start →");
    go.type = "submit";
    // Hosted only: agent mode runs on the server.
    if (asks) {
      const skip = add(form, "a", "action agent-link", "Let your AI agent take it →");
      skip.href = "/agent";
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!opening) return;
      const typed = field?.value?.trim();
      const xTyped = xField?.value?.trim();
      const login = typed && github.username(typed);
      const handle = xTyped && xCompare.username(xTyped);
      if (typed && !login) {
        error.textContent = "Use just your handle or github.com/username.";
        field.focus();
        return;
      }
      if (xTyped && !handle) {
        error.textContent = "Use your X handle or x.com/username.";
        xField.focus();
        return;
      }
      opening = false;
      if (login) profile.start(login, false);
      if (handle) startX(handle);
      render();
    };
  }
  function coverage(scene) {
    const [line, sub] = game.headline(answers);
    const paper = add(scene, "div", "paper");
    add(paper, "div", "masthead", "The Launch Wire");
    add(paper, "div", "dateline", "Friday · 6:00 PM");
    add(paper, "h2", "", line);
    add(paper, "p", "", sub);
    if (work?.read?.headline) {
      const brief = add(paper, "p", "brief");
      add(brief, "b", "", "Also in this issue: ");
      brief.append(work.read.headline);
    }
    const wrap = add(scene, "div", "bottom");
    button(wrap, "action dark", "See my result →", () => {
      outro = 2;
      render();
    });
  }
  function render(speedPicks = null) {
    clearTimers();
    undoSpeed = null;
    shownAt = Date.now();
    const i = answers.length;
    const q =
      (opening && !i && { kind: "intro" }) ||
      (asks && !work && !i && { kind: "work" }) ||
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
    if (q.kind === "intro") {
      premise(scene);
      return;
    }
    if (q.kind === "work") {
      askWork(scene);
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
      chaos: "Launch email",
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
    } else if (q.kind === "speed") {
      if (speedPicks) runSpeed(scene, q, speedPicks);
      else speedRound(scene, q);
    } else if (q.kind === "chaos") chaosRound(scene, q);
    else {
      add(scene, "h2", q.kind === "final" ? "big" : "", q.prompt);
      choices(scene, q);
    }
  }
  function explain(report, view, src, data) {
    const dialog = add(document.body, "dialog", "breakdown");
    dialog.setAttribute("aria-labelledby", "review-title");
    const head = add(dialog, "div", "review-head");
    add(head, "strong", "", "Your answers").id = "review-title";
    button(head, "", "Done", () => dialog.close());
    const bonus = profile?.receipt;
    if (page === xPage && xReceipt) {
      head.firstChild.textContent = "The X read";
      const { id, total, points, replies, threads, quotes } = xReceipt;
      add(dialog, "h2", "", id ? roles[id].title : xFallbackLabel(xReceipt));
      add(
        dialog,
        "p",
        "summary",
        [
          `${total} public ${xPost(total)}`,
          `${replies} ${xReply(replies)} to others`,
          `${threads} ${xReply(threads)} to yourself`,
          `${quotes} quote ${xPost(quotes)}`,
        ].join(" · "),
      );
      if (id || xReceipt.reason === "mixed" || xReceipt.reason === "single") {
        for (const example of xReceipt.examples) {
          const row = add(dialog, "div", "decision");
          add(
            row,
            "small",
            "",
            (example.role ? roles[example.role].title + " · " : "") +
              "POST " +
              example.post +
              " OF " +
              total,
          );
          add(row, "p", "", example.observation);
        }
      }
      if (id && points) {
        const scores = add(dialog, "div", "scores");
        for (const key of ids) {
          const score = add(scores, "div", "score");
          score.style.borderColor = roles[key].color;
          add(
            score,
            "strong",
            "",
            roles[key].title + " · " + points[key] + "/10",
          );
          add(score, "span", "", roles[key].trait);
        }
      }
      add(
        dialog,
        "p",
        "guide",
        id && !points
          ? xReceipt.ambiguity || "AI looked for a pattern across at least two of your posts. Your quiz score stays separate."
          : id
          ? "AI looks for the same move in two different posts. A third can boost the score. Replies count the same as original posts. Newest first."
          : xExplanation(xReceipt),
      );
      dialog.onclose = () => dialog.remove();
      dialog.showModal();
      return;
    }
    if (page === githubPage && bonus?.citations) {
      head.firstChild.textContent = "The GitHub read";
      add(dialog, "h2", "", roles[bonus.id].title);
      for (const [label, key, explanation, proof] of [
        ["What you work on", bonus.subject, bonus.evidence],
        [
          "How you work",
          bonus.style,
          bonus.process ||
            "Too little timing or collaboration evidence to call this one.",
          bonus.proof,
        ],
      ]) {
        const row = add(dialog, "div", "decision");
        add(row, "small", "", label.toUpperCase());
        if (key)
          add(
            row,
            "strong",
            "github-lens",
            roles[key].title,
          ).style.borderColor = roles[key].color;
        add(row, "p", "", explanation);
        if (proof) add(row, "div", "earned", proof);
      }
      if (bonus.others?.length)
        add(dialog, "p", "guide", bonus.others.join(" · "));
      const scores = add(dialog, "div", "scores");
      for (const key of ids) {
        const score = add(scores, "div", "score");
        score.style.borderColor = roles[key].color;
        add(
          score,
          "strong",
          "",
          roles[key].title + " · " + bonus.points[key] + "/10",
        );
        add(score, "span", "", roles[key].trait);
      }
      add(
        dialog,
        "p",
        "guide",
        "AI read " +
          bonus.sampled +
          " public titles from 90 days. " +
          (bonus.style
            ? "Work habits count for " +
              bonus.weight +
              "% of the GitHub score, using 30 days of events and 90 days of commits. "
            : "The score uses the work alone. ") +
          "Each shape scales to its own strongest score. Your answers stay separate.",
      );
      for (const item of bonus.citations) {
        const row = add(dialog, "div", "decision");
        add(row, "small", "", item.kind.toUpperCase() + "  /  GITHUB");
        credit(row, item.title + " ↗", item.url, "github-source");
      }
      add(
        dialog,
        "p",
        "guide",
        bonus.citations.length
          ? "These links stay off your share card. This is a guess from a public sample."
          : "Saved on this device. Source links and titles were left out for privacy.",
      );
      dialog.onclose = () => dialog.remove();
      dialog.showModal();
      return;
    }
    const { id, runner } = report;
    // Combined scores are 0 to 10. The breakdown keeps talking in quiz points.
    const points = report.combined ? report.quiz.points : report.points;
    const leader = report.order[0];
    const gap = points[leader] - points[runner];
    add(dialog, "h2", "", roles[id].title);
    if (view) {
      add(dialog, "p", "summary", view.verdict);
      const notes = {
        skipped: "Not added.",
        opt_out: "You said you don't have one. That counts a little.",
        quiet: "Account found with little public activity. That counts a little.",
        read: "Read from public activity counts.",
        failed: "Couldn't read it, so it didn't count.",
      };
      for (const [k, name] of [["github", "GitHub"], ["x", "X"]]) {
        if (k === "x" && !xEnabled) continue;
        add(dialog, "p", "summary", name + ": " + notes[src[k].state]);
      }
      for (const r of data?.reasons || [])
        add(dialog, "p", "summary", "· " + r.text);
      if (!data && (receiptsProfile.contributes(src.github) || receiptsProfile.contributes(src.x)))
        add(dialog, "p", "summary", "The receipts scorer didn't answer, so this is your quiz result.");
    }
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
          (report.combined
            ? "Your receipts settled it."
            : gap
            ? "You led by " + gap + " point" + (gap === 1 ? "" : "s") + "."
            : "Your last choice broke the tie.") +
          " " +
          report.mix;
    add(dialog, "p", "summary", summary);
    const { comp } = report;
    add(
      dialog,
      "p",
      "summary",
      "Same shape as " + comp.name + " (" + comp.from + "). " + comp.why,
    );
    // The card has room for three. Everyone else in the type is here.
    const crew = game.cluster(comp);
    if (crew.length)
      add(
        dialog,
        "p",
        "summary",
        (comp.type === "smooth"
          ? "Also Smooth: "
          : "Also " + game.typeName(comp.type) + ": ") +
          crew.map((o) => o.name + " (" + o.from + ")").join(", ") +
          ".",
      );
    // The roast took the experiment's place on the blind-spot card.
    if (report.work?.roasts?.[report.id] && report.experiment)
      add(dialog, "p", "summary", report.blind + " " + report.experiment);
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
  // Hosted cards must be in memory before the tap: iOS only opens the share
  // sheet while the tap is still fresh. Fetch each card when shown, give up
  // after 15 seconds, and try again the next time a failed card is shown.
  const fetched = new Map();
  function prepareShare(card) {
    if (card.url.startsWith("data:")) return;
    let entry = fetched.get(card.url);
    if (!entry || entry.failed) {
      entry = { blob: null, failed: false };
      const stop = new AbortController();
      const timer = window.setTimeout(() => stop.abort(), 15000);
      entry.ready = fetch(card.url, { priority: "low", signal: stop.signal })
        .then((response) => (response.ok ? response.blob() : null))
        .catch(() => null)
        .then((blob) => {
          window.clearTimeout(timer);
          entry.blob = blob;
          entry.failed = !blob;
        });
      fetched.set(card.url, entry);
    }
    return entry.ready;
  }
  function cardData(card) {
    if (card.url.startsWith("data:"))
      return Uint8Array.from(atob(card.url.split(",")[1]), (c) =>
        c.charCodeAt(0),
      );
    return fetched.get(card.url)?.blob;
  }
  // Still loading. A failed card is not pending: its buttons download instead.
  function pending(card) {
    const entry = !card.url.startsWith("data:") && fetched.get(card.url);
    return !!entry && !entry.blob && !entry.failed;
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
  // One button for both sources on results.
  function receiptsLabel(src) {
    const part = (k, name) => {
      if (optOut[k]) return "No " + name;
      if (k === "github") {
        if (profile.pending) return "GitHub…";
        if (!profile.hasName) return null;
        return src.github.state === "failed" ? "GitHub failed" : profile.label;
      }
      if (xPending) return "X…";
      if (xProblem) return "X failed";
      return xReceipt ? "X ✓" : null;
    };
    const parts = [part("github", "GitHub"), xEnabled && part("x", "X")].filter(Boolean);
    return parts.length ? "Receipts: " + parts.join(" · ") : "＋ Add receipts";
  }
  function editReceipts(src) {
    const dialog = add(document.body, "dialog", "github-dialog receipts-dialog");
    dialog.setAttribute("aria-labelledby", "receipts-title");
    const head = add(dialog, "div", "gh-top");
    add(head, "span", "", "Your receipts");
    button(head, "gh-close", "×", () => dialog.close()).setAttribute("aria-label", "Close");
    add(dialog, "h2", "big", "Bring receipts").id = "receipts-title";
    add(dialog, "p", "", "GitHub and X can settle a close quiz. A clear quiz lead stays.");
    const states = {
      skipped: "Not added",
      opt_out: "You don't have one",
      quiet: "Found, but little public activity",
      read: "Read",
      failed: "Couldn't read it. It doesn't count.",
    };
    const row = (k, name, has, edit, remove) => {
      const box = add(dialog, "div", "receipt-row");
      add(box, "strong", "", name);
      add(
        box,
        "span",
        "",
        (k === "github" ? profile.pending : xPending) ? "Checking…" : states[src[k].state],
      );
      if (!optOut[k])
        button(box, "github-link", has ? "Edit" : "Add", () => {
          dialog.close();
          edit();
        });
      if (has && !optOut[k])
        button(box, "github-edit", "Remove", () => {
          dialog.close();
          remove();
          render();
        });
      button(box, "github-edit optout", optOut[k] ? "Undo" : "I don't have one", () => {
        optOut[k] = !optOut[k];
        if (optOut[k]) remove();
        dialog.close();
        render();
      });
    };
    row("github", "GitHub", profile.hasName, () => profile.edit(true), () => profile.reset());
    if (xEnabled)
      row(
        "x",
        "X",
        !!(xReceipt || xProblem || xPending),
        () =>
          xCompare.edit(
            xReceipt,
            (result) => {
              resetX();
              xReceipt = result;
              render();
            },
            xProblem,
          ),
        () => resetX(),
      );
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }
  function showResult(scene) {
    let src = null,
      view = null,
      data = null;
    if (unified) {
      src = sources();
      const key = rescore(game.standings(answers, signals).points, src);
      const busy = profile.pending || !!xPending || scoring?.key === key;
      // Give pending receipts up to four seconds before the first reveal.
      if (busy && !held && !shownType) {
        add(scene, "p", "holding", "Checking your receipts…");
        // One timer for the whole wait, so arrivals can't stretch it.
        holdTimer ??= window.setTimeout(() => {
          holdTimer = null;
          held = true;
          if (document.body.classList.contains("result")) render();
        }, 4000);
        return;
      }
      data = scored?.data || null;
    }
    stats?.reveal();
    const report = game.result(answers, signals, data?.combined);
    report.work = work?.read || null;
    if (unified) {
      view = receiptsView(report, src, data);
      if (shownType && report.id !== shownType)
        moved = { from: shownType, to: report.id };
      shownType = report.id;
    }
    const role = roles[report.id];
    add(scene, "h2", posters ? "sr" : "", role.title);
    if (moved)
      add(
        scene,
        "p",
        "moved",
        "Your result changed. " +
          roles[moved.from].title +
          " → " +
          roles[moved.to].title,
      ).setAttribute("role", "status");
    if (posters) {
      // Keep canvas encoding off the first result paint. Cache each page on use.
      const bonus = unified ? null : profile?.receipt;
      // Logical card IDs stay stable when either optional result arrives or is removed.
      const pages = Array.from({ length: githubPage }, (_, i) => i);
      report.pressure = pressureRead(answers[13]);
      report.references = referenceCheck(report, bonus, xReceipt);
      pages.push(pressurePage, cofounderPage);
      // One profile weaves the sources into cards 2, 3 and 5 instead.
      if (report.references && !unified) pages.push(referencePage);
      if (bonus) pages.push(githubPage);
      if (xReceipt && !unified) pages.push(xPage);
      if (!pages.includes(page)) page = 0;
      const deck = (cards = []);
      let compare, xLink;
      if (unified) {
        const bar = add(scene, "div", "github-bar");
        bar.id = "github-results";
        const label = receiptsLabel(src);
        button(bar, "github-link", label, () => editReceipts(src));
      } else if (profile) {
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
            if (bonus) go(0, page === githubPage ? 0 : githubPage);
            else profile.edit(true);
          },
        );
        if (bonus)
          button(bar, "github-edit", "Edit", () =>
            profile.edit(true),
          ).setAttribute("aria-label", "Edit GitHub username");
        if (xEnabled)
          xLink = button(bar, "github-link x-link", "", () => {
            if (xPending) {
              resetX();
              render();
              return;
            }
            if (xReceipt && page !== xPage) return go(0, xPage);
            xCompare.edit(xReceipt, (result) => {
              resetX();
              xReceipt = result;
              page = result ? xPage : 0;
              render();
            }, xProblem);
          });
      }
      if (xLink) {
        xLink.setAttribute("aria-live", "polite");
        if (xPending) xLink.setAttribute("aria-label", "Reading X posts. Cancel lookup");
      }
      const getCard = (i) =>
        (deck[i] ??= renderCard(
          report,
          posters,
          i,
          unified ? view : i === xPage ? xReceipt : bonus,
        ));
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
      // Sharing a PNG works on phones. On iPhone that sheet is also the only
      // way into Photos, so Save opens it with the image alone.
      const canShare = !!(
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({
          files: [new File(["png"], "card.png", { type: "image/png" })],
        })
      );
      const ios =
        /iP(hone|ad|od)/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const toPhotos = canShare && ios;
      if (toPhotos) save.textContent = "Save image ↓";
      const cover = posters[role.title];
      function file() {
        const data = cardData(getCard(page));
        return data && new File([data], save.download, { type: "image/png" });
      }
      function download() {
        const a = document.createElement("a");
        a.href = save.href;
        a.download = save.download;
        a.click();
      }
      // Share without text: with text attached, iOS drops "Save Image".
      async function sheet(text) {
        const f = file();
        if (!f) {
          // Download now, and fetch again so the next tap can share.
          const shown = deck;
          prepareShare(getCard(page))?.then(() => {
            if (cards === shown) updateShare();
          });
          return false;
        }
        if (!navigator.canShare({ files: [f] })) return false;
        try {
          await navigator.share(text ? { files: [f], text } : { files: [f] });
          return true;
        } catch (e) {
          if (e.name === "AbortError") return null;
          return false;
        }
      }
      save.addEventListener("click", async (event) => {
        const saving = page;
        if (!toPhotos) {
          stats?.card("saved", saving);
          return;
        }
        event.preventDefault();
        if (save.getAttribute("aria-disabled") === "true") return;
        const done = await sheet();
        if (done === false) download();
        if (done !== null) stats?.card("saved", saving);
      });
      const share = button(actions, "action dark", "Share ↗", async () => {
        const sharing = page;
        const done = await sheet(
          "I’m " +
            (/^[AEIOU]/.test(role.title) ? "an " : "a ") +
            role.title +
            ". Which job are you? onlyfourjobs.com via @yrechtman",
        );
        if (done) stats?.card("shared", sharing);
        else if (done === false) download();
      });
      function updateShare() {
        if (!canShare) {
          share.textContent = page === pages.at(-1) ? "Cover →" : "Next card →";
          return;
        }
        const waiting = pending(getCard(page));
        share.disabled = waiting;
        share.textContent = waiting ? "Preparing…" : "Share ↗";
        if (toPhotos) save.setAttribute("aria-disabled", String(waiting));
      }
      if (!canShare) {
        share.textContent = "Next card →";
        share.onclick = () => go(1);
      }
      function go(step, target = page) {
        const position =
          (Math.max(0, pages.indexOf(target)) + step + pages.length) %
          pages.length;
        page = pages[position];
        if (xLink)
          xLink.textContent = xPending
            ? "Reading X… ×"
            : xProblem
              ? "Retry X →"
              : !xReceipt
            ? "＋ Compare with X"
            : page === xPage
              ? "Edit X"
              : "See X card →";
        if (bonus)
          compare.textContent =
            page === githubPage ? "← Back to my result" : "See GitHub card →";
        if ($("why"))
          $("why").textContent =
            page === xPage || (page === githubPage && bonus?.citations)
              ? "See evidence"
              : "Why this result?";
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
        img.alt = position + 1 + " of " + pages.length + ". " + card.alt;
        if (canShare) {
          const shown = deck;
          prepareShare(card)?.then(() => {
            if (cards === shown) updateShare();
          });
        }
        save.href = card.url;
        save.download = posters[role.title].filename.replace(
          ".png",
          page
            ? "-" +
                ["", "read", "split", "match", "blind-spot", "github", "x", "pressure", "cofounder", "references"][
                  page
                ] +
                ".png"
            : ".png",
        );
        Array.from(dots.children).forEach((b, i) =>
          b.setAttribute("aria-current", String(i === position)),
        );
        updateShare();
      }
      pages.forEach((i) => {
        const b = button(dots, "", "", () => go(0, i));
        b.setAttribute(
          "aria-label",
          [
            "Your type",
            "Your read",
            "Your working style",
            "Your match",
            "Your blind spot",
            "GitHub comparison",
            "X comparison",
            "Under pressure",
            "Cofounder wanted",
            "Reference check",
          ][i],
        );
        add(b, "i");
      });
      swipe(img, (d) => go(-d));
      go(0);
      // Warm one page per idle period. A swipe can always render it sooner.
      function warm(i) {
        if (i >= pages.length || !window.requestIdleCallback) return;
        window.requestIdleCallback(() => {
          if (cards !== deck) return;
          getCard(pages[i]);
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
      add(scene, "p", "", "Same shape as " + report.comp.name + ".");
      add(scene, "p", "", report.blind + " " + report.experiment);
    }
    credits(scene);
    const why = button(
      back.parentElement,
      "why",
      page === xPage || (page === githubPage && profile?.receipt?.citations)
        ? "See evidence"
        : "Why this result?",
      () => explain(report, view, src, data),
    );
    why.id = "why";
    back.after(why);
    button(info, "", "Play again ↻", () => {
      stats?.replay();
      profile?.reset();
      answers.length = 0;
      resetX();
      if (unified) resetProfile();
      fetched.clear();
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
    // Fields take their own keys, and Enter on a focused link or button
    // does what it natively does.
    const target = e.target?.closest?.(
      "a, button, input, select, textarea, [contenteditable]",
    );
    if (
      target &&
      (e.key === "Enter" ||
        e.key === " " ||
        target.matches("input, select, textarea, [contenteditable]"))
    )
      return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || locked) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      undo();
      return;
    }
    // The work question is a form: keys belong to its field and buttons.
    if (asks && !work && !opening && !answers.length) return;
    if (opening && !answers.length) {
      if (e.key === "Enter" && !target) {
        e.preventDefault();
        body.querySelector("#scene.intro form")?.onsubmit(e);
      }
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
      body.querySelectorAll("button")[+e.key - 1]?.click();
  });
  render();
})();
