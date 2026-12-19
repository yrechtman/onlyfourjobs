(() => {
  const posters = /*POSTERS*/ null;
  const agentPrompt = /*AGENT_PROMPT*/ null;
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
    undoStep = null;
  // Only a successful read can put a handle on a card.
  let xAttributionOnly = false, submittedX = "";
  let xReceipt = null, xPending = null, xProblem = "", xHandle = "";
  function resetX() {
    xAttributionOnly = false;
    xPending?.abort();
    xPending = xReceipt = null;
    xProblem = xHandle = "";
  }
  function trackX(status, handle) {
    submittedX = handle || "";
    xAttributionOnly = !!stats && status === "full" && !!handle;
    stats?.source("x", status, handle);
  }
  function xStatus(data) {
    if (!data) return xCompare.full ? "full" : "failed";
    if (data.mode === "sparse") return "quiet";
    if (data.mode === "ai") return "read";
    return data.mode === "unavailable" && !data.signals ? "failed" : "counts";
  }
  async function startX(handle) {
    resetX();
    trackX("pending", handle);
    const request = (xPending = new AbortController());
    const result = await xCompare.read(handle, request);
    if (request !== xPending) return;
    xPending = null;
    xReceipt = result.data || null;
    xProblem = result.error || "";
    if (xReceipt) xHandle = handle;
    trackX(xStatus(xReceipt), handle);
    // Keep the current question, timers and result page intact.
    if (document.body.classList.contains("result")) render();
  }
  const xEnabled =
    typeof xCompare !== "undefined" && !!window.crypto?.randomUUID;
  function xFull(message) {
    // A failed edit must not discard a previously successful source.
    if (!xReceipt) {
      resetX();
      xAttributionOnly = !!stats;
      xProblem = message;
    }
    render();
  }
  const captions = typeof portraitCopy === "undefined" ? null : portraitCopy.session();
  const stories = captions && portraitCopy.session();
  function captionInput(report, evidence) {
    if (profile?.pending || xPending) return null;
    return portraitCopy.select(report.id, evidence.publicFacts, [profile?.name, xHandle]);
  }
  const profile =
    typeof github === "undefined"
      ? null
      : github.create((jump) => {
          const status = profile.pending ? "pending" : !profile.hasName ? null :
            profile.state === "stealth" ? "quiet" :
            ["read", "counts"].includes(profile.state) ? profile.state : "failed";
          stats?.source("github", status, profile.submittedLogin);
          if (!document.body.classList.contains("result")) return;
          if (jump && !receipts) page = githubPage;
          if (!profile.receipt && page === githubPage) page = 0;
          render();
        });
  // One profile (PROFILE flag): GitHub and X shape the result. See profile.js.
  const receipts =
    typeof receiptsProfile !== "undefined" && profile
      ? receiptsProfile.session({
          github: profile,
          x: () => ({ data: xReceipt, handle: xHandle, problem: xProblem, pending: !!xPending, enabled: xEnabled, full: xEnabled && xCompare.full }),
          editX: () =>
            xCompare.edit(xReceipt, (result, handle) => {
              resetX();
              xReceipt = result;
              if (result) xHandle = handle || "";
              trackX(result ? xStatus(result) : null, handle);
              render();
            }, xProblem, xFull, trackX),
          clearX: () => { resetX(); trackX(null); },
          clearGitHub: () => stats?.source("github", null),
          render: () => render(),
          add,
          button,
        })
      : null;
  // What you do at work. Hosted builds only, since the read comes from /api/work.
  // Only the AI's short label and lines are shown, never what was typed.
  const asks = !!profile;
  let work = null, xAvailability = null;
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
    // Time spent reading the premise does not count toward answer speed.
    if (!opening && kind !== "speed" && kind !== "party")
      signals.ms[answers.length] = Date.now() - shownAt;
    const next = () => {
      opening = false;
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
    if (undoStep?.()) {
      signals.undos++;
      return;
    }
    const previous = answers.pop();
    stats?.undo();
    signals.undos++;
    outro = 0;
    cards = null;
    // Back returns to the last decision inside a multi-step round.
    const q = game.current(answers);
    render(q.kind === "speed" ? previous.slice(0, -1) :
      q.kind === "party" ? previous.slice(0, -1) : null);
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
  // A modal must not spend a speed pick or count as time thinking about a reply.
  function pauseRound() {
    const paused = Date.now();
    const pending = Array.from(timers.values());
    clearTimers();
    return () => {
      shownAt += Date.now() - paused;
      for (const { fn, due } of pending) later(fn, Math.max(0, due - paused));
    };
  }
  // Backgrounding the quiz must not spend timed answers or add chat nudges.
  let resumeVisible;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (!resumeVisible && !document.querySelector("dialog[open]")) {
        resumeVisible = pauseRound();
        document.body.classList.add("paused");
      }
    } else if (resumeVisible) {
      document.body.classList.remove("paused");
      resumeVisible();
      resumeVisible = null;
    }
  });
  function agentButton(parent, cls) {
    const trigger = button(parent, cls, "Make your agent do it", copyAgentPrompt);
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.title = "Copy the prompt for your agent";
    return trigger;
  }
  function promptForPlayer() {
    if (document.querySelector(".work-profiles:not([open])")) return agentPrompt;
    // Include only normalized profile URLs, even for a draft on the work screen.
    const gh = $("work-github"), x = $("work-x");
    const login = gh ? github.username(gh.value) : profile?.submittedLogin;
    const handle = x ? xCompare.username(x.value) : submittedX;
    const links = [login && "https://github.com/" + login, handle && "https://x.com/" + handle].filter(Boolean);
    return (links.length ? "My public profiles: " + links.join(" and ") + "\n" : "") + agentPrompt;
  }
  async function copyAgentPrompt() {
    if (locked || document.querySelector("dialog[open]")) return;
    const prompt = promptForPlayer();
    stats?.click("agent");
    const resume = pauseRound();
    const dialog = add(document.body, "dialog", "agent-copy");
    dialog.setAttribute("aria-labelledby", "handoff-title");
    const title = add(dialog, "h2", "big", "Copying prompt…");
    title.id = "handoff-title";
    title.setAttribute("aria-live", "polite");
    add(dialog, "p", "", "Paste it into ChatGPT, Claude or your usual agent. It’ll find your handles and answer as you. Open its link and we’ll check GitHub and X for your six cards.");
    const backLabel = opening ? "Back to the start" : document.body.classList.contains("result") ? "Back to my result" : "Keep playing";
    const play = button(dialog, "action dark", backLabel, () => dialog.close());
    credit(dialog, "Claude Code and MCP setup", "/agent", "agent-setup");
    dialog.onclose = () => {
      dialog.remove();
      resume();
    };
    dialog.showModal();
    try {
      await navigator.clipboard.writeText(prompt);
      stats?.click("prompt");
      title.textContent = "Prompt copied.";
    } catch {
      if (!dialog.isConnected) return;
      title.textContent = "Copy this prompt";
      const field = add(dialog, "textarea");
      field.readOnly = true;
      field.setAttribute("aria-label", "Agent prompt to copy");
      field.value = prompt;
      play.before(field);
      field.focus();
      field.select();
    }
  }
  function header(scene, stamp) {
    scene.classList.add("chat");
    add(scene, "div", "stamp", stamp);
    return add(scene, "div", "chat");
  }
  function message(chat, [name, text], lead) {
    const last = chat.lastElementChild;
    if (last?.dataset.speaker === name) {
      add(last, "p", "msg", text);
      return;
    }
    const copy = add(chat, "div", "incoming");
    copy.dataset.speaker = name;
    const title = !answers.length ? { Max: "Max · CEO", Jo: "Jo · Cofounder" }[name] : null;
    add(copy, "div", "who", title || name);
    add(copy, lead ? "h2" : "p", "msg", text);
  }
  // Give people the whole first day to play before asking them to type.
  const workAfter = 3;
  function askWork(scene) {
    const chat = header(scene, game.day(workAfter - 1) + " 4:25 PM");
    message(chat, ["Jo", "what do you actually do here? real answer, not the linkedin one"], true);
    const form = add(scene, "form", "work-form");
    const label = add(form, "label", "sr", "What you do at work");
    const job = add(form, "input");
    label.htmlFor = job.id = "work-input";
    job.placeholder = "your job, roughly";
    job.autocomplete = "off";
    job.maxLength = 80;
    const submitProfiles = workProfiles(form);
    const actions = add(form, "div", "work-actions");
    add(actions, "button", "work-send", "Continue").type = "submit";
    button(actions, "work-skip", "Skip", () => finish(""));
    function finish(text) {
      if (text) readWork(text);
      else {
        work = { read: declined };
        stats?.field("declined");
      }
      render();
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      if (work || locked || !submitProfiles()) return;
      finish(job.value.replace(/\s+/g, " ").trim());
    };
  }
  function workProfiles(form) {
    const profiles = add(form, "details", "work-profiles");
    const summary = add(profiles, "summary");
    const fields = add(profiles, "div", "profile-fields");
    function account(id, name, placeholder) {
      const label = add(fields, "label", "profile-field");
      add(label, "span", "profile-name", name);
      const input = add(label, "input");
      label.htmlFor = input.id = id;
      input.placeholder = placeholder;
      input.autocomplete = "off";
      input.setAttribute("aria-describedby", "profile-note");
      input.setAttribute("autocapitalize", "none");
      input.spellcheck = false;
      input.maxLength = 120;
      return input;
    }
    let xField = xEnabled && (stats || !xCompare.full) ? account("work-x", "X", "@handle") : null;
    const field = account("work-github", "GitHub", "username");
    function labelProfiles() {
      summary.textContent = xField ? "Add X or GitHub (optional)" : "Add GitHub (optional)";
    }
    labelProfiles();
    const invite = add(profiles, "p", "profile-invite", "Optional. Yoni can see your handles and quiz answers.");
    invite.id = "profile-note";
    function unavailable() {
      if (!form.isConnected) return;
      stats?.xClosed();
      if (stats) {
        invite.textContent += " X lookups are closed, so X won’t affect your result.";
      } else if (!xField.value && document.activeElement !== xField) {
        xField.parentElement.remove();
        xField = null;
        labelProfiles();
      }
    }
    if (xField && xCompare.full) unavailable();
    else if (xField && /^https?:$/.test(window.location?.protocol)) {
      xAvailability ??= xCompare.checkAvailability();
      xAvailability.then(available => { if (!available) unavailable(); });
    }
    function accounts() {
      const x = xField?.value.trim();
      const gh = field.value.trim();
      const handle = x && xCompare.username(x);
      const login = gh && github.username(gh);
      const invalid = x && !handle ? xField : gh && !login ? field : null;
      return { handle, login, invalid };
    }
    const error = add(profiles, "p", "gh-error");
    error.setAttribute("role", "alert");
    function edited() {
      const { invalid } = accounts();
      if (!invalid?.hasAttribute("aria-invalid")) error.textContent = "";
      for (const input of [field, xField])
        if (input && input !== invalid) input.removeAttribute("aria-invalid");
    }
    field.addEventListener("input", edited);
    xField?.addEventListener("input", edited);
    // Validate both handles before sending any part of the form.
    return () => {
      // Closing the disclosure keeps drafts editable but opts out of sending them.
      if (!profiles.hasAttribute("open")) return true;
      const { login, handle, invalid } = accounts();
      if (invalid) {
        error.textContent = invalid === xField
          ? "Use your X handle or x.com/username."
          : "Use just your handle or github.com/username.";
        invalid.setAttribute("aria-invalid", "true");
        invalid.focus();
        return false;
      }
      if (xEnabled && xCompare.full) stats?.xClosed();
      if (login) profile.start(login, false);
      if (handle) {
        if (xCompare.full) trackX("full", handle);
        else startX(handle);
      }
      return true;
    };
  }
  function thread(scene, q, i) {
    const chat = header(scene, game.day(i) + " " + q.time);
    const bubble = (m, k) => message(chat, m, k === 0);
    const epilogue = q.kind === "epilogue";
    // The verdict is fixed now. Load only this cover during the two outro screens.
    if (epilogue && posters) {
      const report = game.result(answers, signals);
      const cover = posters[roles[report.id].title];
      // Hide the caption call behind the outro when the job is already known.
      if (captions && !receipts)
        captions.read(captionInput(report, playerEvidence(game, answers, report, profile?.receipt, xReceipt)));
      loadedCard(cover.url, null, cover.preview);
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
      // Reserve room for Max so the replies stay put when he nudges.
      const hint = scene.querySelector(".hint");
      if (i === 0) hint.textContent = "Pick a reply";
      if (opening) return;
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
    if (opening || reduced()) show();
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
      sre: "ops_tracker_v7.xlsx",
    };
    const win = add(b, "span", "window " + id);
    win.setAttribute("aria-hidden", "true");
    add(win, "span", "titlebar", titles[id]);
    const preview = add(win, "span", "preview");
    if (id === "slop") add(preview, "span", "", "$ test test test ▋");
    if (id === "sre") for (let k = 0; k < 18; k++) add(preview, "i");
    if (id === "adult") for (let k = 0; k < 5; k++) add(preview, "i");
    if (id === "hot") for (let k = 0; k < 3; k++) add(preview, "i");
  }
  function choices(scene, q) {
    const bottom = add(scene, "div", "bottom");
    if (q.kind === "chat" || q.kind === "react") add(bottom, "div", "hint");
    const list = add(bottom, "div", "choices");
    const bin =
      q.kind === "calendar"
        ? add(bottom, "div", "bin", "Drop here to cancel")
        : null;
    if (bin) add(bin, "i", "trash").setAttribute("aria-hidden", "true");
    const options = Object.entries(q.choices);
    const vs = q.kind === "final";
    if (vs && flipFinal) options.reverse();
    options.forEach(([id, { text, from }]) => {
      const cls = vs
        ? "versus"
        : {
            chat: "reply",
            react: "reply",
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
      add(b, "span", "", text);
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
  // The first real pair doubles as practice. Nothing times out until a pick.
  function runSpeed(scene, q, picks = []) {
    const top = add(scene, "div", "speed-top");
    const pips = add(top, "div", "pips");
    pips.setAttribute("aria-hidden", "true");
    q.pairs.forEach(() => add(pips, "i"));
    const step = add(top, "div", "step");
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
      if (n) countdown(arena, q.seconds);
      else {
        add(arena, "div", "speed-hint", "Next five pairs · " + q.seconds + "s each");
      }
      add(arena, "span", "sr", "Pair " + (n + 1) + " of " + q.pairs.length + (n ? ". " + q.seconds + " seconds." : "."));
      const duel = add(arena, "div", "duel");
      pair.forEach(([id, text], k) => {
        if (k === 1) add(duel, "div", "vs", "vs");
        const b = button(duel, "versus tile" + (k ? " dark" : ""), text, () => {
          if (locked) return;
          b.classList.add("chosen");
          picks.push(id);
          step.className = "step";
          step.textContent = "";
          next();
        });
      });
      if (n) later(() => {
        picks.push(null);
        step.className = "step slow";
        step.textContent = "Too slow";
        next();
      }, q.seconds * 1000);
    }
    undoStep = () => {
      if (!picks.length) return false;
      picks.pop();
      step.className = "step";
      step.textContent = "";
      next();
      return true;
    };
    next();
  }
  // One print sheet for the seven scenes and the closing toast. Start loading it on the final dilemma.
  const partyArt = "../design/art/launch-party.webp";
  const panels = { "": 0, a: 1, b: 2, aa: 3, ab: 4, ba: 5, bb: 6 };
  function partyPanel(parent, panel, cls) {
    const room = add(parent, "div", "party-panel " + cls);
    room.setAttribute("aria-hidden", "true");
    room.style.backgroundImage = "url(" + partyArt + ")";
    const col = panel % 2, row = Math.floor(panel / 2);
    room.style.backgroundPosition = col * 100 + "% " + row * 100 / 3 + "%";
  }
  function partyRound(scene, q, path) {
    const event = q.scenes[path];
    add(scene.querySelector(".label"), "span", "party-step", (path.length + 1) + " / 3");
    partyPanel(scene, panels[path], "party-room");
    add(scene, "h2", "party-problem", event.problem);
    const actions = add(scene, "div", "party-actions");
    event.moves.forEach(([text], k) => {
      const next = path + "ab"[k];
      const b = button(actions, "party-pick", text, () => {
        if (locked) return;
        if (q.choices[next]) return commit(next, b);
        if (reduced()) return render(next);
        locked = true;
        b.classList.add("chosen");
        later(() => {
          locked = false;
          render(next);
        }, 200);
      });
    });
    undoStep = () => {
      if (!path) return false;
      render(path.slice(0, -1));
      return true;
    };
  }
  // The landing page is the actual first decision.
  function intro(scene, q) {
    scene.classList.add("intro");
    const title = add(scene, "div", "intro-title");
    add(title, "h1", "", "Which one are you?");
    add(title, "span", "duration", "2 min quiz");
    const jobs = add(title, "ul", "job-names");
    for (const id of ids) add(jobs, "li", "", roles[id].title).style.borderColor = roles[id].color;
    if (agentPrompt) {
      const agent = agentButton(scene, "agent-link");
      agent.setAttribute("aria-label", agent.textContent);
      const hint = add(agent, "span", "agent-hint", "Copy a prompt for ChatGPT or Claude");
      hint.id = "agent-hint";
      agent.setAttribute("aria-describedby", hint.id);
    }
    thread(scene, q, 0);
    const tools = add(scene, "div", "intro-tools");
    credit(tools, "Original post by @yrechtman", "https://99d.substack.com/p/there-will-only-be-four-jobs")
      .addEventListener("click", () => stats?.click("post"));
    if (asks) {
      // Public address with a random per-play referral key.
      const canonical = document.querySelector('link[rel="canonical"]').href;
      const url = stats?.link(canonical, "copy") || canonical;
      let reset;
      const copy = button(tools, "copy-link", "Copy link", async () => {
        window.clearTimeout(reset);
        try {
          await navigator.clipboard.writeText(url);
          stats?.click("copy");
          copy.textContent = "Copied!";
          reset = window.setTimeout(() => { copy.textContent = "Copy link"; }, 2000);
        } catch {
          // If clipboard access is blocked, select the same plain text for manual copying.
          if (!tools.isConnected) return;
          const field = tools.querySelector("input") || add(tools, "input");
          field.readOnly = true;
          field.value = url;
          field.setAttribute("aria-label", "Quiz link to copy");
          field.focus();
          field.select();
        }
      });
      copy.setAttribute("aria-live", "polite");
    }
  }
  function coverage(scene) {
    const [line, sub] = game.headline(answers);
    const paper = add(scene, "div", "paper");
    add(paper, "div", "masthead", "The Launch Wire");
    add(paper, "h2", "", line);
    partyPanel(paper, 7, "toast");
    add(paper, "p", "", sub);
    if (work?.read?.headline) add(paper, "p", "brief", work.read.headline);
    const wrap = add(scene, "div", "bottom");
    button(wrap, "action dark", "See my result →", () => {
      outro = 2;
      render();
    });
  }
  function render(resume = null) {
    clearTimers();
    undoStep = null;
    shownAt = Date.now();
    // Short landscape screens can scroll to an answer. Start each new scene at its question.
    if (window.scrollY && !document.querySelector("dialog[open]")) window.scrollTo(0, 0);
    const i = answers.length;
    const q =
      (asks && !work && i === workAfter && { kind: "work" }) ||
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
    $("track").replaceChildren();
    const playing = i < total && q?.kind !== "work";
    $("count").textContent = playing ? pad(i + 1) + " / " + pad(total) : "";
    for (let k = 0; playing && k < total; k++)
      add($("track"), "i", k < i ? "done" : k === i ? "now" : "");
    back.disabled = i === 0;
    const scene = add(body, "div", q?.kind || "");
    scene.id = "scene";
    if (opening) {
      intro(scene, q);
      return;
    }
    if (agentPrompt) agentButton(info, "prompt-link");
    if (!q) {
      showResult(scene);
      return;
    }
    if (["chat", "react", "epilogue"].includes(q.kind)) {
      thread(scene, q, i);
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
    if (q.kind === "final") {
      const preload = new Image();
      preload.src = partyArt;
    }
    const title = { speed: "Speed round", party: "Launch party" }[q.kind];
    add(scene, "div", "label", title || game.day(i));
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
    } else if (q.kind === "speed") {
      runSpeed(scene, q, resume || []);
    } else if (q.kind === "party") partyRound(scene, q, resume || "");
    else {
      add(scene, "h2", q.kind === "final" ? "big" : "", q.prompt);
      choices(scene, q);
    }
  }
  function explain(report, view, openDialog) {
    // A late read can change the card while the player is reading this dialog.
    // Reuse its modal and Done button so focus and scroll survive the refresh.
    const dialog = openDialog || add(document.body, "dialog", "breakdown");
    const scroll = dialog.scrollTop;
    const expanded = Array.from(dialog.querySelectorAll("details[open]"), el => el.className);
    let head = dialog.firstElementChild;
    if (!head) {
      dialog.setAttribute("aria-labelledby", "review-title");
      head = add(dialog, "div", "review-head");
      add(head, "strong").id = "review-title";
      button(head, "", "Done", () => dialog.close());
      dialog.onclose = () => {
        dialog.remove();
        $("why")?.focus({ preventScroll: true });
      };
    }
    while (dialog.lastElementChild !== head) dialog.lastElementChild.remove();
    head.firstChild.textContent = "Why this result?";
    fillExplanation(dialog, head, report, view);
    if (openDialog) {
      for (const el of dialog.querySelectorAll("details"))
        if (expanded.includes(el.className)) el.open = true;
      dialog.scrollTop = scroll;
    } else dialog.showModal();
  }
  function fillExplanation(dialog, head, report, view) {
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
        add(dialog, "h3", "", id ? "In the wild" : "What stood out");
        for (const example of xReceipt.examples) {
          const row = add(dialog, "div", "decision");
          if (example.role) add(row, "small", "", roles[example.role].title);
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
      const detail = id && !points
        ? xReceipt.ambiguity
        : id
          ? "Two different posts need to show the same habit. A third can boost the score."
          : xExplanation(xReceipt);
      if (detail) add(dialog, "p", "guide", detail);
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
      return;
    }
    const { id, runner, points } = report;
    const leader = report.order[0];
    const gap = points[leader] - points[runner];
    add(dialog, "h2", "", roles[id].title);
    const evidence = report.evidence;
    add(dialog, "p", "read-lead", evidence.pick.headline);
    add(dialog, "p", "summary read-story", evidence.story);
    // Keep the arithmetic available without opening on an answer key.
    const scoring = add(dialog, "details", "scoring");
    add(scoring, "summary", "", "How it added up");
    receipts?.explain(scoring, report, view);
    if (!receipts && xProblem && xCompare.full) add(scoring, "p", "summary", xProblem);
    if (scoring.querySelector(".retry-score")) scoring.open = true;
    const summary = report.combined
      ? receipts.summary(report)
      : id === "smooth"
        ? "You scored at least " +
          game.smoothFloor +
          " on every axis, with " +
          (points[leader] - points[report.order[3]]) +
          " points between highest and lowest. Smooth needs all four within " +
          game.smoothSpread + " points and the top two within " + game.smoothLead + "."
        : gap
          ? roles[leader].title + " beat " + roles[runner].title + " by " + gap +
            (gap === 1 ? " point." : " points.")
          : "Your last choice broke the tie with " + roles[runner].title + ".";
    add(scoring, "p", "summary", summary);
    if (!report.combined) {
      const grid = add(scoring, "div", "scores");
      report.order.forEach((key) => {
        const score = add(grid, "div", "score");
        score.style.borderColor = roles[key].color;
        add(score, "strong", "", roles[key].title + " · " + points[key]);
        add(score, "span", "", roles[key].trait);
      });
    } else {
      add(scoring, "h3", "", "Quiz points before receipts");
      add(scoring, "p", "summary", report.quiz.order
        .map((key) => roles[key].title + " " + report.quiz.points[key]).join(" · "));
    }
    const rounds = add(scoring, "details", "rounds");
    add(rounds, "summary", "", "Points by answer");
    answers.forEach((answer, i) => {
      const q = game.current(answers.slice(0, i));
      const row = add(rounds, "div", "decision");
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
          : q.kind === "speed"
            ? answer
                .map((id, k) => (id ? q.pairs[k][id] : "too slow"))
                .join(" · ")
            : (q.kind === "calendar" ? "Canceled — " : "") + item.text;
      add(row, "p", "", text);
      const earned = Object.entries(evidence.rounds[i].points);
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
      const row = add(rounds, "div", "decision");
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
    const { comp } = report;
    const crew = game.cluster(comp);
    if (crew.length) {
      const matches = add(dialog, "details", "matches");
      add(matches, "summary", "", "More matches like " + comp.name);
      for (const other of crew) add(matches, "p", "summary", other.name + " · " + other.from);
    }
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
  function credit(parent, text, href, cls = "") {
    const a = add(parent, "a", cls, text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }
  function showResult(scene) {
    const combined = receipts?.prepare(scene, game.standings(answers, signals).points);
    if (combined === false) return;
    // After the initial hold, allow browsing, but only export a settled verdict.
    const checking = !!receipts?.checking;
    const report = game.result(answers, signals, combined?.combined);
    // While rescoring, or after a failed score, the unified deck is quiz-only.
    const ghRead = !receipts || combined?.bySource?.github ? profile?.receipt : null;
    const xRead = !receipts || combined?.bySource?.x ? xReceipt : null;
    report.evidence = playerEvidence(game, answers, report, ghRead, xRead);
    report.work = work?.read || null;
    const view = receipts?.reveal(scene, report);
    const role = roles[report.id];
    add(scene, "h2", posters ? "sr" : "", role.title);
    if (posters) {
      // Render only the current card. Cache the player’s PNG for save and share.
      const bonus = receipts ? null : profile?.receipt;
      // Logical card IDs stay stable when either optional result arrives or is removed.
      const pages = Array.from({ length: githubPage }, (_, i) => i);
      report.pressure = pressureRead(game, answers[13]);
      report.references = receipts ? null : referenceCheck(report, bonus, xReceipt);
      pages.push(pressurePage, cofounderPage);
      if (report.references) pages.push(referencePage);
      if (bonus) pages.push(githubPage);
      if (xReceipt && !receipts) pages.push(xPage);
      if (!pages.includes(page)) page = 0;
      const deck = (cards = []);
      let caption = "quiz";
      const lines = captions?.read(captionInput(report, report.evidence), (personal) => {
        if (cards !== deck) return;
        report.evidence.portrait = personal;
        caption = "profile";
        stats?.personalized();
        delete deck[0];
        if (page === 0) go(0);
      });
      if (lines) {
        report.evidence.portrait = lines;
        caption = "profile";
      }
      const storyRequest = stories && !checking && combined && !profile?.pending && !xPending
        ? portraitCopy.storyInput(report.id, report.evidence, [profile?.name, xHandle]) : null;
      function applyStory(copy) {
        const selected = report.evidence.candidates.find(c => c.key === copy.scene);
        if (!selected) return false;
        report.evidence.pick = selected;
        report.evidence.story = copy.story;
        return true;
      }
      const story = stories?.read(storyRequest, (copy) => {
        if (cards !== deck || !applyStory(copy)) return;
        delete deck[1];
        if (page === 1) go(0);
        const dialog = document.querySelector("dialog.breakdown[open]");
        const lead = dialog?.querySelector(".read-lead");
        const paragraph = dialog?.querySelector(".read-story");
        if (lead) lead.textContent = report.evidence.pick.headline;
        if (paragraph) paragraph.textContent = copy.story;
      });
      if (story) applyStory(story);
      const used = (combined?.bySource?.github ? 1 : 0) | (combined?.bySource?.x ? 2 : 0);
      // Counts-only X outages, quiet accounts and failed reads don't sign the deck.
      const xPlayer = xRead?.mode === "ai" && ids.includes(xRead.id) && xHandle;
      const player = xPlayer
        ? "@" + xHandle
        : ghRead?.id && profile.name
          ? "@" + profile.name
          : "";
      function getCard(i) {
        if (deck[i]) return deck[i];
        let card, failure;
        try {
          card = renderCard(report, posters, i, view || (i === xPage ? xReceipt : bonus), undefined, {
            // A GitHub username is not necessarily the player's DM address.
            player: i === cofounderPage && !xPlayer ? "" : player,
            onImage: () => {
              if (cards !== deck) return;
              delete deck[i];
              if (page === i) go(0);
            },
          });
        } catch (error) {
          failure = error;
        }
        if (!card?.url) {
          stats?.cardFailed(failure);
          card = { url: null, alt: card?.alt || "This card couldn’t load." };
        }
        return (deck[i] = card);
      }
      function canShareFile(file) {
        try {
          return !!(navigator.share && navigator.canShare?.({ files: [file] }));
        } catch {
          return false;
        }
      }
      const img = add(scene, "img", "card");
      const fallback = add(scene, "p", "card-fallback");
      fallback.hidden = true;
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
      let compare, xLink;
      if (receipts) receipts.bar(scene);
      else if (profile) {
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
        if (xEnabled && (!xCompare.full || xReceipt))
          xLink = button(bar, "github-link x-link", "", () => {
            if (xPending) {
              resetX();
              trackX(null);
              render();
              return;
            }
            if (xReceipt && page !== xPage) return go(0, xPage);
            if (xCompare.full) {
              xCompare.remove(xReceipt);
              resetX();
              trackX(null);
              render();
              return;
            }
            xCompare.edit(xReceipt, (result, handle) => {
              resetX();
              xReceipt = result;
              if (result) xHandle = handle || "";
              trackX(result ? xStatus(result) : null, handle);
              page = result ? xPage : 0;
              render();
            }, xProblem, xFull, trackX);
          });
      }
      if (xAttributionOnly)
        button($("github-results"), "github-edit remove-x-handle", "Remove X handle", () => {
          resetX();
          trackX(null);
          render();
        });
      if (xLink) {
        xLink.setAttribute("aria-live", "polite");
        if (xPending) xLink.setAttribute("aria-label", "Reading X posts. Cancel lookup");
      }
      const save = add(actions, "a", "action", "Save PNG");
      // Sharing a PNG works on phones. On iPhone that sheet is also the only
      // way into Photos, so Save opens it with the image alone.
      const canShare = typeof File === "function" &&
        canShareFile(new File(["png"], "card.png", { type: "image/png" }));
      const ios =
        /iP(hone|ad|od)/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const toPhotos = canShare && ios;
      if (toPhotos) save.textContent = "Save image";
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
        if (!canShareFile(f)) return false;
        try {
          await navigator.share(text ? { files: [f], text } : { files: [f] });
          return true;
        } catch (e) {
          if (e.name === "AbortError") return null;
          return false;
        }
      }
      save.addEventListener("click", async (event) => {
        const card = getCard(page);
        if (checking || !card.url || card.preparing) return event.preventDefault();
        const saving = page, savedCaption = caption;
        if (!toPhotos) {
          stats?.card("saved", saving, savedCaption);
          return;
        }
        event.preventDefault();
        if (save.getAttribute("aria-disabled") === "true") return;
        const done = await sheet();
        if (done === false) download();
        if (done !== null) stats?.card("saved", saving, savedCaption);
      });
      const share = canShare && button(actions, "action dark", "Share", async () => {
        if (checking || !getCard(page).url) return;
        const sharing = page, sharedCaption = caption;
        const url = "https://onlyfourjobs.com/play";
        const done = await sheet(
          "I’m " +
            (report.id === "smooth" ? "" : report.id === "sre" || report.id === "adult" ? "an " : "a ") +
            role.title +
            ". Which job are you? " + (stats?.link(url, "share") || url) + " via @yrechtman",
        );
        if (done) stats?.card("shared", sharing, sharedCaption);
        else if (done === false) download();
      });
      function updateShare() {
        if (!canShare) return;
        const card = getCard(page);
        const waiting = card.url && (card.preparing || pending(card));
        share.disabled = checking || !card.url || !!waiting;
        share.textContent = !checking && waiting ? "Preparing…" : "Share";
        if (toPhotos) save.setAttribute("aria-disabled", String(share.disabled));
      }
      if (!canShare) save.classList.add("dark");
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
              ? xCompare.full ? "Remove X" : "Edit X"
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
        img.hidden = !card.url;
        fallback.hidden = !!card.url;
        if (img.hidden) {
          img.removeAttribute("src");
          fallback.textContent = card.alt;
        }
        img.onerror = null;
        img.style.backgroundImage = "";
        // If the PNG is still loading, show only the artwork from the preview.
        // Never offer the generic caption as a download during that interval.
        const waitingCover = page === 0 && card.preparing;
        img.style.clipPath = waitingCover ? "inset(0 0 25% 0)" : "";
        if (waitingCover) {
          img.src = cover.preview || cover.url;
        } else if (page === 0 && cover.preview && card.url === cover.url) {
          img.style.backgroundImage = "url(" + cover.thumb + ")";
          img.style.backgroundSize = "cover";
          img.onerror = () => {
            img.onerror = null;
            img.style.backgroundImage = "";
            img.src = cover.url;
          };
          img.src = cover.preview;
        } else if (card.url) img.src = card.url;
        img.alt = position + 1 + " of " + pages.length + ". " + card.alt;
        if (canShare && card.url && !card.preparing) {
          const shown = deck;
          prepareShare(card)?.then(() => {
            if (cards === shown) updateShare();
          });
        }
        if (checking || !card.url || card.preparing) save.removeAttribute("href");
        else save.href = card.url;
        save.setAttribute("aria-disabled", String(checking || !card.url || !!card.preparing));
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
      stats?.reveal(report.id, checking, used, receipts ? receiptsProfile.version : undefined, !!lines);
      if (profile) {
        const links = add(scene, "div", "creator-links");
        credit(links, "Follow @yrechtman", "https://x.com/yrechtman")
          .addEventListener("click", () => stats?.click("author"));
        credit(links, "Subscribe to 99% Derisible", "https://99d.substack.com/subscribe")
          .addEventListener("click", () => stats?.click("subscribe"));
      }
    } else {
      add(scene, "p", "", report.evidence.pick.headline + " " + report.evidence.story);
      add(scene, "p", "", report.subtype + " · " + report.mix);
      add(scene, "p", "", "Same shape as " + report.comp.name + ".");
      add(scene, "p", "", report.blind + " " + report.experiment);
    }
    const why = button(
      back.parentElement,
      "why",
      page === xPage || (page === githubPage && profile?.receipt?.citations)
        ? "See evidence"
        : "Why this result?",
      () => explain(report, view),
    );
    why.id = "why";
    back.after(why);
    const openDialog = document.querySelector("dialog.breakdown[open]");
    if (openDialog) explain(report, view, openDialog);
    const bar = $("github-results");
    const parent = !agentPrompt ? info : bar?.childElementCount === 1 ? bar : scene;
    // Load the current quiz even when the player left the result tab open across a deploy.
    const hosted = agentPrompt && /^https?:$/.test(window.location?.protocol);
    const replay = add(parent, hosted ? "a" : "button", "replay", "Retake quiz");
    if (hosted) replay.href = "/play?via=replay";
    else replay.type = "button";
    replay.onclick = (event) => {
      stats?.replay();
      if (hosted && navigator.onLine !== false) return;
      event.preventDefault();
      // Standalone copies and offline tabs can still play from the beginning.
      opening = true;
      work = xAvailability = null;
      captions?.reset();
      stories?.reset();
      receipts?.reset();
      profile?.reset();
      answers.length = 0;
      resetX();
      fetched.clear();
      signals.ms.length = 0;
      signals.undos = signals.nudged = 0;
      submittedX = "";
      stats?.reset();
      outro = 0;
      cards = null;
      page = 0;
      render();
    };
    if (replay.parentElement === scene) scene.querySelector(".creator-links")?.before(replay);
  }
  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    // Fields take their own keys, and Enter on a focused link or button
    // does what it natively does.
    const target = e.target?.closest?.(
      "a, button, summary, input, select, textarea, [contenteditable]",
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
    // The work question is a form: keys belong to its fields and buttons.
    if ($("work-input")) return;
    // The opener also has agent and clipboard controls.
    if (opening) {
      if (/^[1-4]$/.test(e.key)) body.querySelectorAll(".reply")[+e.key - 1]?.click();
      return;
    }
    const q = game.current(answers);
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
