const fs = require("node:fs");
const path = require("node:path");
function render(report) {
  const font = (name, weight) => fs.readFileSync(path.join(__dirname, "../node_modules/@fontsource",
    name, "files", name + "-latin-" + weight + "-normal.woff2"), "base64");
  return fs.readFileSync(path.join(__dirname, "pulse.html"), "utf8")
    .replace("ANTON_FONT", font("anton", 400))
    .replace("INTER_FONT", font("inter", 500))
    .replace("REPORT_DATA", () => JSON.stringify(report).replaceAll("<", "\\u003c"));
}
module.exports = { render };
