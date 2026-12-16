// Pre-rendered pop-culture match cards, keyed by character. Hosted builds only.
const matchCards = /*MATCHES*/ null;
const cardNames = [
  "The type",
  "The read",
  "The split",
  "The match",
  "The blind spot",
  "The receipts",
  "The timeline",
];
const githubPage = cardNames.indexOf("The receipts");
const xPage = cardNames.indexOf("The timeline");
const xPost = (count) => (count === 1 ? "post" : "posts");
const xReply = (count) => (count === 1 ? "reply" : "replies");
function xFallbackLabel(receipt) {
  if (receipt.mode === "unavailable") return "Counts only";
  if (receipt.reason === "mixed") return "Split decision";
  if (receipt.reason === "single") return "One clue";
  if (receipt.reason === "copy") return "Counts only";
  if (receipt.reason === "thin") return "No clear pattern";
  return receipt.total < 5 ? "Too few posts" : "Too close to call";
}
function xExplanation(receipt) {
  if (receipt.mode === "unavailable")
    return "The AI read was unavailable. Your quiz still counts.";
  if (receipt.total < 5) return "Five posts minimum. Your quiz still counts.";
  if (receipt.reason === "mixed")
    return "These styles tied. Your quiz result stands.";
  if (receipt.reason === "single")
    return "One post gives us a clue. We need two to call it.";
  if (receipt.reason === "copy")
    return "We couldn’t verify the wording, so we left it off the card.";
  return "No clear pattern across these posts.";
}
// One profile: the copy cards 2, 3 and 5 need when receipts shaped the result.
// sources: live states per source. scored: validated /api/profile output.
const sourceName = { github: "GitHub", x: "X" };
function topOf(v) {
  return ["slop", "sre", "adult", "hot"].reduce((a, k) => (v[k] > v[a] ? k : a), "slop");
}
function receiptsView(report, sources, scored) {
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
  return {
    unified: true,
    verdict,
    stamp: ["QUIZ", ...used.map((k) => sourceName[k].toUpperCase())].join(" + "),
    bySource: scored?.bySource || null,
    outlines: read,
    receipt: backer ? { label: sourceName[backer].toUpperCase(), text: reason(backer) } : null,
    dissent: dissent
      ? sourceName[dissent] + " says " + title(tops[dissent]) + "." +
        (reason(dissent) ? " " + reason(dissent) : "")
      : null,
  };
}
// Render at the same resolution as the printed covers. Downloads use this exact bitmap.
function renderCard(report, posters, index, bonus) {
  const { id, points, line, sub, subtype, context, mix, blind, experiment, work } =
    report;
  const role = game.roles[id];
  // Your job, plus what you do at work when the AI read it.
  const who = (title) => (work?.label ? title + "  ·  " + work.label : title);
  const roast = work?.roasts?.[id] || null;
  if (index === 0) {
    const poster = posters[role.title];
    return { url: poster.url, alt: role.title + ". " + poster.caption };
  }
  if (index === 3 && matchCards?.[report.comp.name]) {
    const { url, alt } = matchCards[report.comp.name];
    return { url, alt };
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext("2d");
  let ink;
  function text(
    value,
    x,
    y,
    size,
    font = "800 Inter",
    color = ink,
    max = 984,
    align = "left",
  ) {
    c.fillStyle = color;
    c.font = font.replace(/(\d+) /, "$1 " + size + "px ");
    c.textAlign = align;
    c.letterSpacing = (font.includes("Inter") ? -size * 0.045 : 0) + "px";
    c.fillText(value, x, y, max);
  }
  function rect(x, y, w, h, color = ink) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function frame(bg, fg, i, label) {
    ink = fg;
    rect(0, 0, 1080, 1350, bg);
    text("ONLY FOUR JOBS", 48, 80, 43);
    text(
      i >= githubPage
        ? "BONUS"
        : "0" + (i + 1) + " / " + String(githubPage).padStart(2, "0"),
      1032,
      80,
      41,
      "800 Inter",
      ink,
      330,
      "right",
    );
    rect(48, 108, 984, 6);
    // Shrink a long label rather than squeeze it.
    let size = 38;
    c.font = "800 " + size + "px Inter";
    while (size > 26 && c.measureText(label.toUpperCase()).width > 984) {
      size -= 2;
      c.font = "800 " + size + "px Inter";
    }
    text(label.toUpperCase(), 48, 184, size);
    rect(48, 1259, 984, 6);
    // Cards travel without links, so the credit rides on every one.
    text("onlyfourjobs.com  ·  @yrechtman", 48, 1320, 39);
    text(
      cardNames[i].toUpperCase(),
      1032,
      1320,
      37,
      "800 Inter",
      ink,
      520,
      "right",
    );
  }
  function block(value, y, height, maxSize, display = false, x = 48, w = 974) {
    const family = display ? "400 Anton" : "800 Inter";
    const words = value.split(" ");
    let lines, step, size;
    for (size = maxSize; size >= 28; size -= 2) {
      c.font = family.replace(/(\d+) /, "$1 " + size + "px ");
      c.letterSpacing = (display ? 0 : -size * 0.045) + "px";
      lines = [""];
      for (const word of words) {
        const current = lines[lines.length - 1];
        const next = current ? current + " " + word : word;
        if (current && c.measureText(next).width > w) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      step = size * (display ? 1.12 : 1.09);
      if (step * lines.length <= height) break;
    }
    const top =
      y + (height - lines.length * step) / 2 + size * (display ? 0.92 : 0.85);
    lines.forEach((s, i) => text(s, x, top + step * i, size, family));
  }
  function capture(alt) {
    return { url: canvas.toDataURL("image/png"), alt };
  }
  const timeline = index === xPage;
  if (timeline && bonus.id && !bonus.points) {
    const peer = game.roles[bonus.id];
    const proof = bonus.examples.slice(0, 2);
    frame("#141412", "#f8f7ef", xPage, "Your X read  /  " + bonus.total + " posts");
    rect(48, 222, 984, 250, peer.color);
    text(peer.title.toUpperCase(), 76, 430, 196, "400 Anton", peer.ink, 928);
    block(bonus.line, 495, 282, 76);
    proof.forEach(({ post, observation }, i) => {
      const y = 807 + i * 185;
      rect(48, y, 984, 3, "#686865");
      text("POST " + post, 48, y + 61, 34, "800 Inter", "#52e3ff", 170);
      block(observation, y + 14, 155, 46, false, 234, 798);
    });
    text("QUIZ  /  " + role.title.toUpperCase(), 48, 1220, 37);
    text(bonus.id === id ? "SAME JOB" : "DIFFERENT JOB", 1032, 1220, 35,
      "800 Inter", "#52e3ff", 460, "right");
    return capture("Quiz: " + role.title + ". X says " + peer.title + ". " +
      bonus.line + " " + proof.map((e) => e.observation).join(" "));
  }
  if (timeline && !bonus.id) {
    const { total, replies, threads, quotes } = bonus;
    const label = xFallbackLabel(bonus);
    frame("#141412", "#f8f7ef", xPage, "Your posts on X");
    if (bonus.reason === "mixed" || bonus.reason === "single") {
      const entries = bonus.examples;
      block(label.toUpperCase(), 212, 170, 140, true);
      const step = Math.floor(700 / entries.length);
      const tags = [];
      entries.forEach(({ role, observation, post }, i) => {
        const y = 414 + i * step;
        const style = game.roles[role];
        rect(48, y, 984, step - 16, style.color);
        ink = style.ink;
        text(style.title.toUpperCase(), 80, y + 56, 42);
        text("POST " + post, 999, y + 55, 34, "800 Inter", ink, 240, "right");
        block(observation, y + 67, step - 103, 68, false, 80, 918);
        tags.push(style.title + ". " + observation);
      });
      ink = "#f8f7ef";
      block(xExplanation(bonus), 1115, 120, 50);
      return capture(
        "X. " + label + ". " + tags.join(" ") + " " + xExplanation(bonus),
      );
    }
    block(label.toUpperCase(), 215, 265, 148, true);
    rect(48, 515, 984, 3);
    const rows = [
      [total, "public " + xPost(total)],
      [replies, xReply(replies) + " to others"],
      [threads, "self-" + xReply(threads)],
      [quotes, "quote " + xPost(quotes)],
    ];
    rows.forEach(([count, name], i) => {
      const y = 640 + 134 * i;
      text(String(count), 48, y, 110, "400 Anton", "#52e3ff", 165);
      text(name.toUpperCase(), 240, y, 68, "400 Anton", ink, 780);
    });
    block(xExplanation(bonus), 1100, 130, 52);
    return capture(
      "X. " +
        label +
        ". " +
        rows.map(([n, name]) => n + " " + name).join(". ") +
        ".",
    );
  }
  if (timeline)
    bonus = { ...bonus, proof: "AI READ  /  " + bonus.total + " POSTS" };
  const comparison = (index === githubPage || timeline) && bonus?.points;
  if (index === githubPage && !comparison) {
    const peer = game.roles[bonus.id] || {
      title: "In stealth",
      color: "#deddd5",
      ink: "#131311",
    };
    const verdict = !bonus.id
      ? "Too little public activity."
      : bonus.id === id
        ? "GitHub agrees."
        : "GitHub disagrees.";
    frame("#141412", "#f8f7ef", 5, verdict);
    if (bonus.id === id) {
      rect(48, 230, 984, 335, role.color);
      text("YOU BOTH SAY", 84, 302, 39, "800 Inter", role.ink);
      text(role.title.toUpperCase(), 80, 512, 198, "400 Anton", role.ink, 912);
      [
        [bonus.total, "ITEM"],
        [bonus.days, "ACTIVE DAY"],
        [bonus.repos, "REPO"],
      ].forEach(([n, label], i) => {
        const x = 48 + 332 * i;
        text(String(n), x, 766, 177, "400 Anton", role.color, 303);
        text(label + (n === 1 ? "" : "S"), x, 842, 38, "800 Inter", ink, 311);
      });
    } else
      [
        [role, "YOU SAY"],
        [peer, "GITHUB SAYS"],
      ].forEach(([r, label], i) => {
        const y = 230 + 323 * i;
        rect(48, y, 984, 313, r.color);
        text(label, 84, y + 65, 39, "800 Inter", r.ink);
        text(r.title.toUpperCase(), 80, y + 267, 182, "400 Anton", r.ink, 912);
      });
    block(bonus.line, 894, 172, 66);
    rect(48, 1090, 984, 3);
    block(bonus.evidence, 1108, 76, 43);
    text(
      "COUNTS ONLY  /  EVENTS 30 DAYS  /  COMMITS 90 DAYS",
      48,
      1230,
      29,
      "800 Inter",
      "#bdbdb8",
    );
    return capture(
      verdict +
        " You say " +
        role.title +
        ". GitHub says " +
        peer.title +
        ". " +
        bonus.line +
        " " +
        bonus.evidence.replace(/\.$/, "") +
        (bonus.id === id
          ? ". Active days: " + bonus.days + ". Repos: " + bonus.repos
          : "") +
        ". Counts only. Public events sampled in the last 30 days: " +
        bonus.sampled +
        ". Authored commits sampled in the last 90 days: " +
        bonus.signals.commits +
        ".",
    );
  }
  if (index === 1) {
    // Who you are, then the receipts from your own week.
    const { core, receipts, pairing } = report;
    frame(
      "#f8f7ef",
      "#131311",
      1,
      work?.label ? who(role.title) : role.title + "   /   The read",
    );
    rect(48, 228, 984, 500, role.color);
    ink = role.ink;
    block(core.toUpperCase(), 262, 432, 132, true, 88, 904);
    ink = "#131311";
    text("FROM YOUR WEEK", 48, 800, 32, "800 Inter", "#77756f");
    const extra = bonus?.unified ? bonus.receipt : null;
    const shown = receipts.slice(0, extra ? 2 : 3);
    if (extra) shown.push(extra.label + ": " + extra.text);
    shown.forEach((line, i) => {
      rect(48, 850 + i * 108, 24, 24, game.roles[report.order[0]].color);
      block(line, 822 + i * 108, 104, 50, false, 96, 936);
    });
    rect(48, 1170, 984, 3);
    block(pairing, 1180, 70, 40);
    return capture(
      role.title + ". " + core + " " + shown.join(". ") + ". " + pairing,
    );
  }
  if (index === 2 || comparison) {
    if (comparison) {
      const peer = game.roles[bonus.id];
      const accent = "#52e3ff";
      frame(
        "#141412",
        "#f8f7ef",
        index,
        (timeline ? "X" : "GitHub") +
          (bonus.id === id ? " agrees." : " disagrees."),
      );
      text(
        bonus.proof?.toUpperCase() ||
          "AI READ  /  " + bonus.sampled + " TITLES",
        1032,
        184,
        31,
        "800 Inter",
        "#bdbdb8",
        450,
        "right",
      );
      [
        [role, "QUIZ", ink],
        [peer, timeline ? "X" : "GITHUB", accent],
      ].forEach(([r, label, color], i) => {
        const x = 48 + i * 505;
        rect(x, 236, 58, 9, color);
        text(label, x + 76, 254, 36, "800 Inter", color);
        text(r.title.toUpperCase(), x, 357, 100, "400 Anton", color, 478);
      });
    } else {
      frame(
        "#141412",
        "#f8f7ef",
        2,
        bonus?.unified
          ? bonus.verdict
          : id === "smooth"
            ? "All four"
            : role.title + " × " + game.roles[report.runner].title,
      );
      text(
        bonus?.unified ? bonus.stamp : "YOUR MIX",
        1032,
        182,
        30,
        "800 Inter",
        "#bdbdb8",
        bonus?.unified ? 640 : 240,
        "right",
      );
    }
    // These positions never rotate, so two people's shapes can be compared.
    const axes = [
      ["slop", 0, -1, 540, 261, 490, "center"],
      ["sre", 1, 0, 937, 539, 201, "center"],
      ["adult", 0, 1, 540, 884, 384, "center"],
      ["hot", -1, 0, 142, 539, 216, "center"],
    ];
    const cx = 540,
      cy = comparison ? 679 : 584,
      radius = comparison ? 205 : 236;
    const point = ([, dx, dy], ratio) => [
      cx + dx * radius * ratio,
      cy + dy * radius * ratio,
    ];
    function poly(coords, fill, stroke, width) {
      c.beginPath();
      coords.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      poly(
        axes.map((axis) => point(axis, j / 4)),
        null,
        j === 4 ? "#787875" : "#484846",
        j === 4 ? 4 : 3,
      );
    }
    rect(cx - radius, cy - 1, radius * 2, 3, "#767670");
    rect(cx - 1, cy - radius, 3, radius * 2, "#767670");
    // Below-zero scores stop at the center, never on the opposite axis.
    const max = Math.max(...Object.values(points));
    const shape = axes.map((axis) =>
      point(axis, Math.max(0, points[axis[0]]) / max),
    );
    c.lineJoin = "round";
    poly(shape, comparison ? "#f8f7ef33" : role.color + "65", "#f8f7ef", 7);
    // One profile: the quiz alone solid, GitHub dashed, X dotted, all from the same call.
    if (bonus?.unified && bonus.bySource) {
      const outline = (v, dash, color, width) => {
        const top = Math.max(...Object.values(v), 1);
        c.setLineDash(dash);
        poly(
          axes.map((axis) => point(axis, v[axis[0]] / top)),
          null,
          color,
          width,
        );
        c.setLineDash([]);
      };
      outline(bonus.bySource.quiz, [], "#ffd9a0", 4);
      if (bonus.outlines.includes("github"))
        outline(bonus.bySource.github, [17, 9], "#52e3ff", 5);
      if (bonus.outlines.includes("x"))
        outline(bonus.bySource.x, [3, 9], "#f8f7ef", 6);
      const legend = [["QUIZ", "#ffd9a0"], ...bonus.outlines.map((k) =>
        k === "github" ? ["GITHUB DASHED", "#52e3ff"] : ["X DOTTED", "#f8f7ef"])];
      legend.forEach(([label, color], i) =>
        text(label, 1032, 1000 - (legend.length - 1 - i) * 34, 26, "800 Inter", color, 300, "right"));
    }
    if (comparison) {
      const strongest = Math.max(...Object.values(bonus.points));
      const other = axes.map((axis) =>
        point(axis, bonus.points[axis[0]] / strongest),
      );
      c.setLineDash([17, 9]);
      poly(other, "#52e3ff30", "#52e3ff", 9);
      c.setLineDash([]);
      axes.forEach(([key], i) => {
        const top = i === 0,
          bottom = i === 2;
        const [x, y] = shape[i];
        circle(x, y, 12, ink);
        const [u, v] = other[i];
        circle(u, v, 9, "#52e3ff");
        const r = game.roles[key];
        text(
          r.title.toUpperCase(),
          top || bottom ? 540 : i === 1 ? 908 : 166,
          top ? 444 : bottom ? 948 : 696,
          47,
          "400 Anton",
          key === "sre" ? "#6995ff" : key === "hot" ? "#ff625b" : r.color,
          top || bottom ? 460 : 285,
          "center",
        );
      });
      rect(48, 971, 984, 3, "#686865");
      block(bonus.line, 987, 139, 60);
      if (bonus.style) {
        [
          [48, "WHAT YOU WORK ON", bonus.subject],
          [555, "HOW YOU WORK", bonus.style],
        ].forEach(([x, label, job]) => {
          text(label, x, 1160, 30, "800 Inter", "#bdbdb8", 456);
          text(
            game.roles[job].title.toUpperCase(),
            x,
            1230,
            62,
            "400 Anton",
            job === "sre" ? "#6995ff" : game.roles[job].color,
            467,
          );
        });
      } else
        text(
          timeline
            ? bonus.evidence.toUpperCase()
            : "BASED ON PUBLIC TITLES ONLY",
          48,
          1205,
          35,
          "800 Inter",
          "#bdbdb8",
        );

      return capture(
        "Quiz: " +
          role.title +
          (timeline ? ". X says " : ". GitHub says ") +
          game.roles[bonus.id].title +
          ". " +
          bonus.line +
          " " +
          bonus.evidence +
          (bonus.style
            ? " What you work on: " +
              game.roles[bonus.subject].title +
              ". How you work: " +
              game.roles[bonus.style].title +
              ". " +
              bonus.proof +
              "."
            : "") +
          (timeline
            ? ". Relative strengths, quiz and X respectively. "
            : " Relative strengths, quiz and GitHub respectively. ") +
          axes
            .map(
              ([k]) =>
                game.roles[k].title +
                " " +
                Math.round((Math.max(0, points[k]) / max) * 100) +
                "% and " +
                Math.round((bonus.points[k] / strongest) * 100) +
                "%",
            )
            .join(", ") +
          ".",
      );
    }

    axes.forEach(([key, dx, dy, x, y, w, align], i) => {
      const { title, color } = game.roles[key];
      const accent =
        key === "sre" ? "#6995ff" : key === "hot" ? "#ff625b" : color;
      const [vx, vy] = shape[i];
      if (points[key] > 0) {
        circle(vx, vy, 19, "#141412");
        circle(vx, vy, 13, accent);
      }
      text(title.toUpperCase(), x, y, 56, "400 Anton", accent, w, align);
      text(
        game.roles[key].trait + " · " + points[key],
        x,
        y + 44,
        35,
        "800 Inter",
        ink,
        w,
        align,
      );
    });
    circle(cx, cy, 6, ink);
    // The match gets its own card next, so this one stays on your shape.
    text(subtype.toUpperCase(), 48, 1062, 96, "400 Anton");
    block(mix, 1100, 140, 46);
    return capture(
      (bonus?.unified ? bonus.verdict + " " + bonus.stamp + ". " : "") +
        subtype +
        ". Relative to your strongest score. " +
        axes
          .map(([key]) => game.roles[key].title + " " + points[key] + " points")
          .join(", ") +
        ". " +
        mix,
    );
  }
  if (index === 3) {
    // Without the pre-rendered art (the offline file), name the match in type.
    const { comp } = report;
    frame("#f8f7ef", "#131311", 3, "Your match");
    block(comp.name.toUpperCase(), 240, 420, 170, true);
    text(comp.from, 48, 760, 48, "800 Inter", "#77756f");
    block(comp.why, 800, 200, 56);
    return capture(
      "Your match: " + comp.name + ", " + comp.from + ". " + comp.why,
    );
  }
  frame(role.color, role.ink, 4, who(role.title));
  block(blind.toUpperCase(), 230, 505, 166, true);
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(48, 865);
  c.quadraticCurveTo(540, 623, 1032, 865);
  c.quadraticCurveTo(540, 1107, 48, 865);
  c.fill();
  function circle(x, y, r, color) {
    c.beginPath();
    c.fillStyle = color;
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  circle(540, 865, 110, role.color);
  circle(540, 865, 69, ink);
  circle(568, 830, 18, role.color);
  // The AI roast for your job and work, when there is one. Otherwise the experiment.
  const last = roast || experiment;
  const dissent = bonus?.unified ? bonus.dissent : null;
  if (last) block(last, 1001, dissent ? 160 : 235, 56);
  if (dissent) block(dissent, 1180, 70, 40);
  return capture(
    who(role.title) + ". " + blind + " " + last + (dissent ? " " + dissent : ""),
  );
}
// Agent mode: one card for a quiz someone's agent took for them. Drawn on the
// server (agent/card.cjs) onto a canvas it passes in, so the browser never runs
// it. "card" is the 1080 × 1350 share image, "og" the 1200 × 630 link preview.
function renderAgentCard(canvas, report, format = "card") {
  const c = canvas.getContext("2d");
  const role = game.roles[report.id];
  const paper = "#f8f7ef",
    dark = "#131311",
    gray = "#77756f";
  const by =
    report.agent === "other" ? "MY AGENT" : report.agentName.toUpperCase();
  const title = role.title.toUpperCase();
  // Servers have no emoji font, so the reactions become words.
  const reactions = {
    "🔥": "hyped up",
    "🫡": "saluted",
    "👀": "side-eyed",
    "🤔": "squinted at",
  };
  const words = (line) =>
    line
      .replace(/You reacted (\S+) to/u, (all, e) =>
        reactions[e] ? "You " + reactions[e] : all,
      )
      .replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, "");
  function text(value, x, y, size, font = "800 Inter", color = dark, max, align = "left") {
    c.fillStyle = color;
    c.font = font.replace(/(\d+) /, "$1 " + size + "px ");
    c.textAlign = align;
    c.letterSpacing = (font.includes("Inter") ? -size * 0.045 : 0) + "px";
    c.fillText(value, x, y, max);
  }
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  // Wrap to the box, shrinking until it fits. Same approach as renderCard.
  function block(value, x, y, w, height, maxSize, display, color) {
    const family = display ? "400 Anton" : "800 Inter";
    const words = value.split(" ");
    let lines, step, size;
    for (size = maxSize; size >= 24; size -= 2) {
      c.font = family.replace(/(\d+) /, "$1 " + size + "px ");
      c.letterSpacing = (display ? 0 : -size * 0.045) + "px";
      lines = [""];
      for (const word of words) {
        const current = lines[lines.length - 1];
        const next = current ? current + " " + word : word;
        if (current && c.measureText(next).width > w) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      step = size * (display ? 1.02 : 1.12);
      if (
        step * lines.length <= height &&
        lines.every((l) => c.measureText(l).width <= w)
      )
        break;
    }
    const top =
      y + (height - lines.length * step) / 2 + size * (display ? 0.9 : 0.85);
    lines.forEach((s, i) => text(s, x, top + step * i, size, family, color));
  }
  if (format === "og") {
    rect(0, 0, 1200, 630, paper);
    rect(0, 0, 560, 630, role.color);
    text("MY AGENT SAYS", 48, 92, 34, "800 Inter", role.ink);
    block(title, 48, 120, 464, 360, 190, true, role.ink);
    text(report.subtype.toUpperCase(), 48, 570, 40, "400 Anton", role.ink, 464);
    text("ONLY FOUR JOBS", 608, 92, 34);
    rect(608, 116, 544, 5, dark);
    if (report.tell) {
      block("“" + report.tell + "”", 608, 138, 544, 376, 66);
    } else {
      block("My agent took the quiz for me.", 608, 150, 544, 210, 64);
      block(report.mix, 608, 380, 544, 130, 34, false, gray);
    }
    rect(608, 536, 544, 3, dark);
    text("ANSWERED BY " + by, 608, 588, 28, "800 Inter", dark, 544);
    return;
  }
  rect(0, 0, 1080, 1350, paper);
  text("ONLY FOUR JOBS", 48, 80, 43);
  text("AGENT MODE", 1032, 80, 41, "800 Inter", dark, 330, "right");
  rect(48, 108, 984, 6, dark);
  text("ANSWERED BY " + by, 48, 184, 38, "800 Inter", dark, 984);
  rect(48, 228, 984, 520, role.color);
  text("MY AGENT SAYS", 88, 300, 39, "800 Inter", role.ink);
  block(title, 84, 318, 912, 250, 230, true, role.ink);
  text(report.subtype.toUpperCase(), 88, 624, 54, "400 Anton", role.ink, 904);
  block(report.mix, 88, 640, 904, 96, 38, false, role.ink);
  if (report.tell) {
    text("WHAT GAVE ME AWAY", 48, 837, 36, "800 Inter", gray);
    block("“" + report.tell + "”", 48, 866, 984, 354, 86);
  } else {
    text("WHAT IT PICKED FOR ME", 48, 820, 32, "800 Inter", gray);
    report.receipts.forEach((line, i) => {
      rect(48, 876 + i * 100, 24, 24, report.id === "smooth" ? dark : role.color);
      block(words(line), 96, 840 + i * 100, 936, 96, 46);
    });
    rect(48, 1162, 984, 3, dark);
    block("Blind spot: " + report.blind, 48, 1172, 984, 80, 42);
  }
  rect(48, 1259, 984, 6, dark);
  text("onlyfourjobs.com/agent", 48, 1320, 39);
  if (!report.tell) text("@yrechtman", 1032, 1320, 39, "800 Inter", dark, 420, "right");
}
if (typeof module !== "undefined") module.exports = { renderAgentCard };
