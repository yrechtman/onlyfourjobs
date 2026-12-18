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
  "Under pressure",
  "Cofounder wanted",
  "Reference check",
];
const githubPage = cardNames.indexOf("The receipts");
const xPage = cardNames.indexOf("The timeline");
const pressurePage = cardNames.indexOf("Under pressure");
const cofounderPage = cardNames.indexOf("Cofounder wanted");
const referencePage = cardNames.indexOf("Reference check");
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
// These are stories about a run. They never feed back into scoring.
function cofounderAd({ id, runner }) {
  // Each combination gets a promise and the missing half of it.
  const ads = {
    slop: {
      hot: ["I’ll have a demo and six people on the waitlist by dinner.", "You tell me which of the six is a customer and which five are just friends."],
      sre: ["I can build it this weekend and keep it running for years.", "You have until Friday to ask if anyone wants it."],
      adult: ["I’ll try ten ideas and kill nine of them.", "You hide my laptop until I’ve given the tenth one a full week."],
    },
    hot: {
      slop: ["I’ll get us a meeting and build the demo in the cab.", "You make sure it opens on their Wi-Fi."],
      sre: ["I know everyone’s name, birthday and last support ticket.", "You fix the bug they’re all being very nice about."],
      adult: ["I can talk a customer down from a full refund to a feature request.", "You make sure they only have to ask once."],
    },
    sre: {
      hot: ["I’ll fix the bug and write the world’s best incident report.", "You tell people the product exists before they read about the outage."],
      slop: ["I built a tool that saves me three hours a week.", "You find the other ten thousand people with the same extremely specific problem."],
      adult: ["I can explain every way this could go wrong.", "You get someone excited enough to try it anyway."],
    },
    adult: {
      hot: ["I can get six opinionated people to agree on a Tuesday.", "You have a working version by Wednesday, before they start thinking again."],
      sre: ["I’ve got the risks, the budget and a rollback plan.", "You give us something to roll back."],
      slop: ["I know which idea is worth a weekend.", "You start on Friday night before I turn it into a planning exercise."],
    },
  };
  const [offer, ask] = id === "smooth"
    ? ["I can cover any job on the team.", "You pick one before I end up doing all four."]
    : ads[id][runner];
  return { wanted: { slop: "adult", adult: "slop", sre: "hot", hot: "sre" }[id], offer, ask };
}

function pressureRead(game, answer) {
  const { roast, picks } = game.party.choices[answer];
  return { headline: roast, picks };
}

function referenceCheck(report, gh, x) {
  // Use only the public-safe copy already cleared for each bonus PNG. No
  // account identifiers, links, titles, raw posts, or inferred missing votes.
  const rows = [{
    source: report.agentName || "Quiz",
    detail: report.subtype,
    id: report.id,
    line: report.tell || report.mix,
  }];
  const fits = (s) => typeof s === "string" && s.trim() && s.length <= 150 &&
    !/@|https?:|www\.|\p{C}/iu.test(s) && s.split(/\s+/).every((w) => w.length <= 24);
  for (const [source, read] of [["GitHub", gh], ["X", x]]) {
    if (!read || !["slop", "hot", "adult", "sre"].includes(read.id)) continue;
    if (source === "X" && read.mode !== "ai") continue;
    if (source === "GitHub" && !["read", "counts"].includes(read.state)) continue;
    const line = source === "X"
      ? [read.line, ...(Array.isArray(read.examples) ? read.examples.map((e) => e?.observation) : [])].find(fits)
      : read.line;
    if (!fits(line)) continue;
    let detail = "";
    if (source === "X" && Number.isInteger(read.total) && read.total > 0)
      detail = read.total + " posts";
    if (read.state === "read" && Number.isInteger(read.sampled) && read.sampled > 0)
      detail = read.sampled + " titles";
    if (read.state === "counts" && Number.isInteger(read.repos) && read.repos > 0)
      detail = read.repos + (read.repos === 1 ? " repo" : " repos");
    rows.push({ source, detail, id: read.id, line: line.trim() });
  }
  if (rows.length < 2) return null;
  const styles = [...new Set(rows.map((r) => r.id))].sort();
  const lines = {
    slop: "Even your references are in beta.",
    hot: "Every reference asked if you’re free for dinner.",
    sre: "Your references all have backups.",
    adult: "Your references called you for advice.",
    "adult/hot": "You get invited to the party to shut it down.",
    "adult/slop": "You’re both the bad idea and the adult supervision.",
    "adult/sre": "You’re why the worst-case scenario is still hypothetical.",
    "hot/slop": "You’re selling it in one tab and building it in another.",
    "hot/sre": "You brought the crowd and a backup generator.",
    "slop/sre": "You’re on call for your own shortcuts.",
    "adult/hot/slop": "You’re the pitch, the prototype and the veto.",
    "adult/hot/sre": "You can host a launch, fix it or call it off.",
    "adult/slop/sre": "You ship it, break it and chair the inquiry.",
    "hot/slop/sre": "You sell it, build it and answer the support email.",
  };
  return { rows, headline: lines[styles.join("/")] || "The quiz couldn’t pin you down. Your references tried." };
}

// Load the original once for both caption and handle. A failed image falls back
// to the static poster and must also release any waiting export controls.
const loadedCards = new Map();
function loadedCard(url, notify, fallback) {
  let entry = loadedCards.get(url);
  if (!entry) {
    if (typeof Image === "undefined") return null;
    const image = new Image();
    entry = { image, waiting: new Set() };
    // If the original stalls, the hosted 1080px preview can still take the
    // caption. Clear the wait even when both resources are unavailable.
    let timer;
    const finish = () => {
      clearTimeout(timer);
      entry.done = true;
      const waiting = [...entry.waiting];
      entry.waiting.clear();
      waiting.forEach((f) => f());
    };
    image.onload = finish;
    image.onerror = () => {
      clearTimeout(timer);
      if (!fallback) return finish();
      image.onerror = finish;
      image.src = fallback;
      timer = setTimeout(finish, 10000);
    };
    loadedCards.set(url, entry);
    image.src = url;
    if (image.complete === false) timer = setTimeout(image.onerror, 10000);
  }
  if (entry.image.complete && entry.image.naturalWidth) return entry.image;
  // An image retrieved from a failed cache entry can already be complete
  // before its error event gets delivered.
  if (notify && !entry.done) entry.waiting.add(notify);
  return null;
}
// The match has no author line, so it keeps the handle in the header.
function stampHandle(c, player, color) {
  c.fillStyle = color;
  c.font = "800 41px Inter";
  c.textAlign = "right";
  c.letterSpacing = -41 * 0.045 + "px";
  c.fillText(player, 1032, 80, 420);
}
// The original cover already has an author printed below the rule. Replace
// that whole line, leaving room for the label on cards with a narrower footer.
function stampFooter(c, player, bg, ink, width = 984, agentCover = false) {
  const site = agentCover ? "onlyfourjobs.com/agent" : "onlyfourjobs.com";
  const line = site + "  ·  " + player;
  c.save();
  c.fillStyle = bg;
  c.fillRect(0, 1265, 48 + width, 85);
  c.fillStyle = ink;
  c.textAlign = "left";
  c.letterSpacing = "-1.8px";
  c.font = agentCover ? "800 36px Inter" : "800 39px Inter";
  if (c.measureText(line).width <= width * 1.2) {
    c.fillText(line, 48, 1320, width);
  } else {
    // GitHub usernames can be 39 characters long.
    c.font = "800 32px Inter";
    c.letterSpacing = "-1.4px";
    c.fillText(site, 48, 1298, width);
    c.fillText(player, 48, 1335, width);
  }
  c.restore();
}
// These are the two lines chosen from the player's decisions. Leave the portrait,
// masthead and footer untouched. Web exports and agent fallbacks share this box.
function stampPortrait(c, role, lines) {
  c.save();
  c.fillStyle = role.color;
  c.fillRect(0, 1013, 1080, 246);
  c.fillStyle = role.ink;
  c.textAlign = "left";
  let size = 94;
  for (; ; size -= 2) {
    c.font = "800 " + size + "px Inter";
    c.letterSpacing = -size * 0.05 + "px";
    if (size <= 42 || lines.every(line => c.measureText(line).width <= 984)) break;
  }
  lines.forEach((line, i) => c.fillText(line, 48, 1136 + size * (i * 1.04 - 0.2), 984));
  c.restore();
}
// Render at the same resolution as the printed covers. Downloads use this exact bitmap.
// player: the submitted "@handle" or "". onImage: called
// when a pre-rendered card has loaded and can be drawn again with the handle.
function renderCard(report, posters, index, bonus, targetCanvas, { player = "", onImage, mark } = {}) {
  const { id, points, line, sub, subtype, context, mix, blind, experiment, work } =
    report;
  const role = game.roles[id];
  // Your job, plus what you do at work when the AI read it.
  const who = (title) => (work?.label ? title + "  ·  " + work.label : title);
  const roast = work?.roasts?.[id] || null;
  // Load the match once. Use the same bitmap for display and export, even
  // without a handle. The text card below also works if the image fails.
  const match = index === 3 && matchCards?.[report.comp.name];
  const matchImage = match && loadedCard(match.url, onImage);
  if (index === 0 || matchImage) {
    const poster = posters[role.title];
    const plain = match || { url: poster.url, alt: role.title + ". " + poster.caption };
    const caption = index === 0 && report.evidence?.portrait;
    if (targetCanvas || (!match && !player && !caption)) return plain;
    const image = matchImage || loadedCard(plain.url, onImage, caption && poster.preview);
    if (!image) {
      const entry = loadedCards.get(plain.url);
      if (caption && !entry?.done && entry?.image.complete === false)
        return { ...plain, preparing: true };
      return plain;
    }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const c = canvas.getContext("2d");
      c.drawImage(image, 0, 0, 1080, 1350);
      if (caption) stampPortrait(c, role, caption);
      if (player && !match) stampFooter(c, player, role.color, role.ink);
      if (player && match) {
        // Sample the header because the match card has its own palette.
        const pixel = (x, y) => {
          const [r, g, b] = c.getImageData(x, y, 1, 1).data;
          return "rgb(" + r + "," + g + "," + b + ")";
        };
        const fg = pixel(540, 111);
        c.fillStyle = pixel(1070, 20);
        c.fillRect(600, 36, 480, 60);
        stampHandle(c, player, fg);
      }
      return {
        url: canvas.toDataURL("image/png"),
        alt: (player ? player + ". " : "") + (caption ? role.title + ". " + caption.join(" ") : plain.alt),
      };
    } catch {
      // A cross-origin copy (a local file, say) can't be read back. Keep the plain card.
      return plain;
    }
  }
  const canvas = targetCanvas || document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext("2d");
  const credit = report.agentName;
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
  function frame(bg, fg, i, label, labelWidth = 984) {
    ink = fg;
    rect(0, 0, 1080, 1350, bg);
    text("ONLY FOUR JOBS", 48, 80, 43);
    if (credit) stampAgentCredit(c, report, mark, ink);
    else if (player && i === 3) stampHandle(c, player, ink);
    rect(48, 108, 984, 6);
    // Shrink a long label rather than squeeze it.
    let size = 38;
    c.font = "800 " + size + "px Inter";
    while (size > 26 && c.measureText(label.toUpperCase()).width > labelWidth) {
      size -= 2;
      c.font = "800 " + size + "px Inter";
    }
    text(label.toUpperCase(), 48, 184, size, "800 Inter", ink, labelWidth);
    rect(48, 1259, 984, 6);
    // Keep the offline and loading states identical to the printed match footer.
    if (i === 3) return text("onlyfourjobs.com", 48, 1320, 39);
    if (player) stampFooter(c, player, bg, fg, 610);
    else text("onlyfourjobs.com  ·  @yrechtman", 48, 1320, 39);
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
  function block(value, y, height, maxSize, display = false, x = 48, w = 974, weight = 800) {
    const family = display ? "400 Anton" : weight + " Inter";
    const words = (credit ? agentWords(value) : value).split(" ");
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
    lines.forEach((s, i) => text(s, x, top + step * i, size, family, ink, w));
  }
  function capture(alt) {
    return {
      url: targetCanvas ? null : canvas.toDataURL("image/png"),
      alt: (player ? player + ". " : "") + alt,
    };
  }
  if (index === pressurePage) {
    const { headline, picks } = report.pressure;
    const dark = "#131311", paper = "#f8f7ef";
    frame(paper, dark, index, role.title + "    /    Launch party");
    rect(48, 224, 984, 498, dark);
    ink = paper;
    text("200 RSVPs", 82, 312, 58, "400 Anton", "#b3fa18");
    text("8 SHOWED UP", 994, 312, 58, "400 Anton", "#ffbb18", 610, "right");
    block(headline, 342, 308, 84, false, 82, 916);
    const colors = ["#ff3535", "#b3fa18", "#1145f4", "#ffbb18"];
    for (let k = 0; k < 24; k++)
      rect(48 + 41 * k, 640 + k % 2 * 41, 41, 41, colors[k % 4]);
    ink = dark;
    picks.forEach((line, k) => {
      const y = 761 + k * 161;
      if (k) rect(48, y, 984, 3);
      text(["5:30 PM", "5:40 PM", "5:55 PM"][k], 48, y + 88, 35, "800 Inter", "#676660", 221);
      block(line, y + 8, 140, 51, false, 294, 728);
    });
    return capture(role.title + " under pressure. Launch party. 200 RSVPs, 8 showed up. " +
      headline + " " + picks.join(" → "));
  }
  if (index === cofounderPage) {
    const { wanted, offer, ask } = cofounderAd(report);
    const partner = game.roles[wanted] || game.roles.smooth;
    const target = wanted ? partner.title : "Anyone decisive";
    const paper = "#f8f7ef", dark = "#131311";
    ink = dark;
    rect(0, 0, 1080, 1350, paper);
    text("ONLY FOUR JOBS", 48, 80, 42);
    if (credit) stampAgentCredit(c, report, mark, dark);
    else text("CLASSIFIEDS", 1032, 80, 40, "800 Inter", dark, 420, "right");
    rect(48, 108, 984, 6);
    text("COFOUNDER WANTED", 42, 292, 163, "400 Anton", dark, 995);
    rect(48, 336, 984, 206, partner.color);
    text(target.toUpperCase(), 78, 504, 154, "400 Anton", partner.ink, 896);
    for (const [k, label, line] of [[0, "ME", offer], [1, "YOU", ask]]) {
      const y = 577 + k * 205;
      rect(48, y, 984, 4);
      text(label, 48, y + 98, 68, "400 Anton");
      block(line, y + 8, 187, 54, false, 224, 808);
    }
    rect(48, 987, 984, 4);
    text(role.title.toUpperCase() + (id === "smooth" ? "" : "   /   " + subtype.toUpperCase()), 48, 1054, 36, "800 Inter", dark, 645);
    text(player ? "DM " + player : credit ? "DM ME" : "DM ME ↓", 1032, 1054, 39, "800 Inter", dark, player ? 330 : 258, "right");
    rect(0, 1095, 1080, 255, role.color);
    for (let x = 0; x < 1080; x += 24) rect(x, 1095, 12, 3, dark);
    for (let k = 0; k < 9; k++) {
      if (k) for (let y = 1095; y < 1350; y += 19) rect(k * 120, y, 3, 11, role.ink);
      c.save();
      c.translate(k * 120 + 73, 1328);
      c.rotate(-Math.PI / 2);
      text("onlyfourjobs.com", 0, 0, 29, "800 Inter", role.ink, 209);
      c.restore();
    }
    return capture("Cofounder wanted. " + target + ". Me: " + role.title + ". " + offer + " You: " + ask + " DM me.");
  }
  if (index === referencePage) {
    const { headline, rows } = report.references;
    const paper = "#f8f7ef", dark = "#141412";
    frame(dark, paper, index, "My reference check");
    const height = rows.length === 3 ? 245 : 315;
    const start = 1220 - height * rows.length;
    block(headline, 205, start - 235, rows.length === 3 ? 78 : 92);
    rows.forEach(({ source, detail, id, line }, k) => {
      const y = start + k * height;
      const peer = game.roles[id];
      rect(48, y, 984, 3, "#77756f");
      rect(48, y + 26, 984, 80, peer.color);
      text((source + (detail ? "  /  " + detail : "")).toUpperCase(), 70, y + 79, 35, "800 Inter", peer.ink, 545);
      text(peer.title.toUpperCase(), 1010, y + 90, 59, "400 Anton", peer.ink, 380, "right");
      block(line, y + 114, height - 126, rows.length === 3 ? 45 : 57);
    });
    return capture("My reference check. " + headline + " " +
      rows.map((row) => row.source + " says " + game.roles[row.id].title + ". " +
        (row.detail ? row.detail + ". " : "") + row.line).join(" "));
  }
  const timeline = index === xPage;
  if (timeline && bonus.id && !bonus.points) {
    const peer = game.roles[bonus.id];
    const proof = bonus.examples.slice(0, 2);
    const accent = "#52e3ff";
    frame("#141412", "#f8f7ef", xPage, "Your X read");
    text(bonus.total + " POSTS", 1032, 184, 38, "800 Inter", "#bdbdb8", 300, "right");
    rect(48, 222, 984, 232, peer.color);
    text(peer.title.toUpperCase(), 76, 415, 182, "400 Anton", peer.ink, 928);
    // Older saved reads can be much longer than the current copy brief.
    block(bonus.line, 476, 270, 76);
    text("IN THE WILD", 48, 810, 36, "800 Inter", accent);
    rect(310, 795, 722, 3, "#555551");
    proof.forEach(({ observation }, i) => {
      const y = 835 + i * 157;
      rect(48, y + 14, 7, 127, accent);
      block(observation, y + 7, 143, 46, false, 84, 948, 600);
    });
    rect(48, 1160, 984, 3, "#686865");
    text(bonus.id === id ? "THE QUIZ AGREES" : "THE QUIZ SAID", 48, 1227, 37);
    text(role.title.toUpperCase(), 1032, 1229, 49, "400 Anton", ink, 540, "right");
    return capture("Quiz: " + role.title + ". X says " + peer.title + " across " +
      bonus.total + " posts. " + bonus.line + " In the wild. " +
      proof.map((e) => e.observation).join(" "));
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
      entries.forEach(({ role, observation }, i) => {
        const y = 414 + i * step;
        const style = game.roles[role];
        rect(48, y, 984, step - 16, style.color);
        ink = style.ink;
        text(style.title.toUpperCase(), 80, y + 56, 42);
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
    // Answer pairs are selected once, then shared by preview, PNG and explanation.
    // Standalone agent cards keep their own evidence and never consult the browser.
    const { evidence, pairing } = report;
    const core = evidence?.pick.headline || report.core;
    const story = evidence?.story || report.receipts.join(" ");
    frame(
      "#f8f7ef",
      "#131311",
      1,
      who(role.title),
    );
    rect(48, 228, 984, 500, role.color);
    ink = role.ink;
    block(core.toUpperCase(), 262, 432, 132, true, 88, 904);
    ink = "#131311";
    block(story, 760, 374, 66);
    rect(48, 1170, 984, 3);
    block(pairing, 1180, 70, 40);
    return capture(
      role.title + ". " + core + " " + story + " " + pairing,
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
        bonus?.unified ? 630 : 984,
      );
      if (bonus?.unified) text(bonus.stamp, 1032, 182, 30, "800 Inter", "#bdbdb8", 330, "right");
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
    const max = bonus?.unified ? 10 : Math.max(...Object.values(points));
    const shape = axes.map((axis) =>
      point(axis, Math.max(0, points[axis[0]]) / max),
    );
    c.lineJoin = "round";
    poly(shape, comparison ? "#f8f7ef33" : role.color + "65", "#f8f7ef", 7);
    if (bonus?.unified) bonus.draw({ poly, point, axes, text, c });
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
        (report.combined ? ". Combined scores. " : ". Relative to your strongest score. ") +
        axes
          .map(([key]) => game.roles[key].title + " " + points[key] + (report.combined ? " of 10" : " points"))
          .join(", ") +
        ". " +
        mix,
    );
  }
  if (index === 3) {
    // The offline quiz has no character art. On the web, show the same
    // card while the image loads, then keep it if the request failed.
    const { comp } = report;
    frame("#f8f7ef", "#131311", 3, role.title);
    rect(48, 228, 984, 556, role.color);
    ink = role.ink;
    block(comp.name.toUpperCase(), 250, 395, 170, true, 88, 904);
    rect(88, 664, 904, 4);
    text(comp.from, 88, 743, 48, "800 Inter", ink, 904);
    ink = "#131311";
    block(comp.why, 810, 390, 64);
    const card = capture("Your match: " + comp.name + ", " + comp.from + ". " + comp.why);
    if (match && loadedCards.has(match.url) && !loadedCards.get(match.url).done) card.preparing = true;
    return card;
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
  return capture(who(role.title) + ". " + blind + " " + last + (dissent ? " " + dissent : ""));
}
// Agents don't play timed rounds or inherit social profiles from a browser.
const agentPages = { card: 0, read: 1, split: 2, match: 3, blind: 4, cofounder: cofounderPage };
function stampAgentCredit(c, report, mark, color, { wide = false, byline = false } = {}) {
  const name = report.agent === "other" ? "MY AGENT" : report.agentName.toUpperCase();
  const label = byline ? name : "ANSWERED BY " + name;
  const size = byline ? (wide ? 34 : 40) : (wide ? 28 : 32);
  const baseline = wide ? 578 : 80;
  const icon = byline ? (wide ? 46 : 54) : (wide ? 40 : 46);
  const inset = mark ? icon + 12 : 0;
  const max = (wide ? 428 : 524) - inset;
  c.save();
  c.fillStyle = color;
  c.font = "800 " + size + "px Inter";
  c.letterSpacing = -size * 0.045 + "px";
  c.textAlign = "left";
  const x = wide ? 620 + inset : 1032 - Math.min(max, c.measureText(label).width);
  c.fillText(label, x, baseline, max);
  if (mark) {
    c.translate(x - inset, baseline - size * 0.36 - icon / 2);
    c.scale(icon / 24, icon / 24);
    c.fill(mark);
  }
  c.restore();
}
function agentSubtitle(report) {
  return report.id === "smooth" ? report.spreadLabel || "All four" : report.subtype;
}
// The server has no emoji font. Use the same words for the PNG and alt text.
function agentWords(line) {
  const reactions = {
    "🔥": "hyped up",
    "🫡": "saluted",
    "👀": "side-eyed",
    "🤔": "squinted at",
  };
  return line
    .replace(/You reacted (\S+) to/u, (all, e) => reactions[e] ? "You " + reactions[e] : all)
    .replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, "");
}
// Only the agent cover and its wide social preview need separate layouts.
function renderAgentCard(canvas, report, format = "card", art, mark, caption) {
  if (format !== "card" && format !== "og" && format !== "match")
    return renderCard(report, null, agentPages[format], report.profileView, canvas, { mark });
  const c = canvas.getContext("2d");
  const role = game.roles[report.id];
  const paper = "#f8f7ef",
    dark = "#131311";
  const byline = Boolean(report.tell);
  const intro = report.id === "smooth" ? "MY HUMAN IS"
    : report.id === "sre" || report.id === "adult" ? "MY HUMAN IS AN" : "MY HUMAN IS A";
  const quote = byline ? "“" + report.tell + "”" : caption;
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
  function block(value, x, y, w, height, maxSize, color) {
    const family = "800 Inter";
    const words = value.split(" ");
    let lines, step, size;
    for (size = maxSize; size >= 24; size -= 2) {
      c.font = family.replace(/(\d+) /, "$1 " + size + "px ");
      c.letterSpacing = (-size * 0.045) + "px";
      lines = [""];
      for (const word of words) {
        const current = lines[lines.length - 1];
        const next = current ? current + " " + word : word;
        if (current && c.measureText(next).width > w) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      step = size * 1.04;
      if (
        step * lines.length <= height &&
        lines.every((l) => c.measureText(l).width <= w)
      )
        break;
    }
    const top =
      y + (height - lines.length * step) / 2 + size * 0.85;
    lines.forEach((s, i) => text(s, x, top + step * i, size, family, color, w));
  }
  if (format === "og") {
    // Give the quote half the preview. Keep the verdict and faces together.
    rect(0, 0, 1200, 630, paper);
    rect(0, 0, 580, 630, role.color);
    c.imageSmoothingQuality = "high";
    text(intro, 26, 64, 30, "800 Inter", role.ink);
    if (report.profileView) text(report.profileView.stamp, 554, 64, 22, "800 Inter", role.ink, 265, "right");
    rect(26, 85, 528, 4, role.ink);
    c.drawImage(art, 0, 114, 1080, 333, 0, 89, 580, 179);
    c.drawImage(art, 86, 447, 908, 566, 0, 268, 580, 362);
    text("ONLY FOUR JOBS", 620, 76, 38);
    rect(620, 100, 540, 5, dark);
    block(quote, 620, 124, 540, 372, 72, dark);
    rect(620, 522, 540, 4, dark);
    stampAgentCredit(c, report, mark, dark, { wide: true, byline });
    return;
  }

  const match = format === "match";
  const bg = match ? paper : role.color;
  const fg = match ? dark : role.ink;
  if (byline && !match) {
    // The agent speaks on the cover. Take a central strip of the original
    // portrait at native resolution to give its punchline the extra room.
    rect(0, 0, 1080, 1350, bg);
    text(intro, 48, 80, 43, "800 Inter", fg);
    stampAgentCredit(c, report, mark, fg, { byline });
    c.drawImage(art, 0, 108, 1080, 339, 0, 108, 1080, 339);
    c.drawImage(art, 0, 520, 1080, 420, 0, 447, 1080, 420);
    block(quote, 48, 883, 984, 360, 104, fg);
    rect(47, 1259, 986, 6, fg);
  } else {
    // An agent without a quote gets the same unquoted line as a human player.
    c.drawImage(art, 0, 0);
    rect(492, 20, 588, 82, bg);
    stampAgentCredit(c, report, mark, fg);
    if (match) return;
    if (report.evidence?.portrait) stampPortrait(c, role, report.evidence.portrait);
    rect(0, 1265, 1080, 85, bg);
  }
  text("onlyfourjobs.com/agent  ·  @yrechtman", 48, 1320, 36, "800 Inter", fg, 610);
  const footer = report.profileView?.stamp || (byline ? "ONLY FOUR JOBS" : agentSubtitle(report).toUpperCase());
  text(footer, 1032, 1320, report.profileView ? 32 : 37, "800 Inter", fg, 345, "right");
}
if (typeof module !== "undefined") module.exports = {
  agentPages, cardNames, agentSubtitle, agentWords, stampFooter,
  renderAgentCard, cofounderAd, pressureRead, referenceCheck,
  renderCofounderCard: (canvas, report) => renderCard(report, null, cofounderPage, null, canvas),
  renderReferenceCard(canvas, report, gh, x) {
    const references = referenceCheck(report, gh, x);
    return references && renderCard({ ...report, references }, null, referencePage, null, canvas);
  },
};
