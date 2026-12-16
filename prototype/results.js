// Render at the same resolution as the printed covers. Downloads use this exact bitmap.
function renderCards(report, posters) {
  const { id, points, line, read, context, mix, blind, experiment } = report;
  const role = game.roles[id];
  const all = [
    {
      url: posters[role.title].url,
      alt: role.title + ". " + posters[role.title].caption,
    },
  ];
  const names = ["The type", "The tell", "The mix", "The blind spot"];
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
  block(line.toUpperCase(), 222, 545, 174, true);
  for (let j = 0; j < 90; j++) {
    const h =
      10 +
      Math.pow(Math.sin(j * 0.14 + game.ids.indexOf(id)), 4) *
        94 *
        (0.6 + 0.4 * Math.cos(j * 0.85));
    rect(48 + j * 11, 835 - h / 2, 8, h, role.color);
  }
  block(read, 922, 287, 55);
  capture(role.title + ". " + context + ". " + line + " " + read);

  frame("#141412", "#f8f7ef", 2, "Your working style");
  text(
    "RELATIVE STRENGTH",
    1032,
    182,
    28,
    "800 Inter",
    "#bdbdb8",
    385,
    "right",
  );
  // These positions never rotate, so two people's shapes can be compared.
  const axes = [
    ["slop", 0, -1, 540, 261, 490, "center"],
    ["sre", 1, 0, 937, 571, 201, "center"],
    ["adult", 0, 1, 540, 950, 384, "center"],
    ["hot", -1, 0, 142, 571, 216, "center"],
  ];
  const labels = {
    slop: "Speed",
    sre: "Reliability",
    adult: "Judgment",
    hot: "Trust",
  };
  const cx = 540,
    cy = 616,
    radius = 268;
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
  const shape = axes.map((axis) => point(axis, points[axis[0]] / points[id]));
  c.lineJoin = "round";
  poly(shape, role.color + "65", "#f8f7ef", 7);
  axes.forEach(([key, dx, dy, x, y, w, align], i) => {
    const { title, color } = game.roles[key];
    const accent =
      key === "sre" ? "#6995ff" : key === "hot" ? "#ff625b" : color;
    const [vx, vy] = shape[i];
    if (points[key]) {
      circle(vx, vy, 19, "#141412");
      circle(vx, vy, 13, accent);
    }
    text(title.toUpperCase(), x, y, 56, "400 Anton", accent, w, align);
    text(
      labels[key] + " · " + points[key],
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
  block(mix, 1020, 203, 55);
  capture(
    "Working style, relative to your strongest score. " +
      axes
        .map(([key]) => game.roles[key].title + " " + points[key] + " points")
        .join(", ") +
      ". " +
      mix,
  );
  frame(role.color, role.ink, 3, role.title);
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
  block(experiment, 1001, 235, 56);
  capture(role.title + ". " + blind + " " + experiment);
  return all;
}
