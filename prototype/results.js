// Render at the same resolution as the printed covers. Downloads use this exact bitmap.
function renderCards(report, posters) {
  const { id, runner, order, points, line, context } = report;
  const role = game.roles[id];
  const all = [
    {
      url: posters[role.title].url,
      alt: role.title + ". " + posters[role.title].caption,
    },
  ];
  const names = ["The type", "The tell", "The split", "The blind spot"];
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
    text("0" + (i + 1) + " / 04", 1032, 80, 41, "800 Inter", ink, 330, "right");
    rect(48, 108, 984, 6);
    text(label.toUpperCase(), 48, 184, 38);
    rect(48, 1259, 984, 6);
    text("onlyfourjobs.com", 48, 1320, 39);
    text(
      names[i].toUpperCase(),
      1032,
      1320,
      37,
      "800 Inter",
      ink,
      520,
      "right",
    );
  }
  function block(value, y, height, maxSize, display = false) {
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
        if (current && c.measureText(next).width > 974) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      step = size * (display ? 1.12 : 1.09);
      if (step * lines.length <= height) break;
    }
    const top =
      y + (height - lines.length * step) / 2 + size * (display ? 0.92 : 0.85);
    lines.forEach((s, i) => text(s, 48, top + step * i, size, family));
  }
  function capture(alt) {
    all.push({ url: canvas.toDataURL("image/png"), alt });
  }
  frame("#f8f7ef", "#131311", 1, role.title + "   /   " + context);
  block(
    "“" + line.replace(/[“”]/g, "").toUpperCase() + "”",
    228,
    610,
    182,
    true,
  );
  for (let j = 0; j < 90; j++) {
    const h =
      10 +
      Math.pow(Math.sin(j * 0.14 + game.ids.indexOf(id)), 4) *
        94 *
        (0.6 + 0.4 * Math.cos(j * 0.85));
    rect(48 + j * 11, 918 - h / 2, 8, h, role.color);
  }
  block(role.tell, 987, 245, 56);
  capture(role.title + ". " + context + ". " + line + " " + role.tell);
  frame("#141412", "#f8f7ef", 2, "Your mix");
  order.forEach((key, i) => {
    const job = game.roles[key],
      y = 310 + i * 192;
    text(job.title.toUpperCase(), 48, y, 102, "400 Anton", ink, 810);
    text(points[key] + " PT", 1032, y, 43, "800 Inter", ink, 160, "right");
    rect(48, y + 28, 984, 37, "#353533");
    rect(48, y + 28, (984 * points[key]) / points[id], 37, job.color);
  });
  const mixes = {
    hot: {
      slop: "You promise it over dinner and build it on the way home.",
      sre: "You get the intro. Then you make sure the handoff actually happens.",
      adult: "You know exactly who to call and when to walk away.",
    },
    slop: {
      hot: "You send the prototype to a customer before you send it to the team.",
      sre: "You ship at midnight and stay up to watch the logs.",
      adult: "You can build it in a day. You still want to know who’ll pay.",
    },
    sre: {
      hot: "You can fix the outage and talk the customer off the ledge.",
      slop: "Every time the team hits the same snag, you build a tool.",
      adult: "You’ve read both the incident report and the contract.",
    },
    adult: {
      hot: "You can say no and still get invited to dinner.",
      slop: "You kill the big project and have a smaller one live by Friday.",
      sre: "You turn a hard lesson into a check that runs every time.",
    },
  };
  const mix = mixes[id][runner];
  block(mix, 1022, 214, 56);
  capture(
    order
      .map((k) => game.roles[k].title + " " + points[k] + " points")
      .join(", ") +
      ". " +
      mix,
  );
  frame(role.color, role.ink, 3, role.title);
  block(role.blind.toUpperCase(), 230, 505, 166, true);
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
  block(role.test, 1010, 220, 57);
  capture(role.title + ". " + role.blind + " " + role.test);
  return all;
}
