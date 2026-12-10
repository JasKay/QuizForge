"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
function build(destination) {
  if (!destination || fs.existsSync(destination)) throw new Error("Choose a new output directory.");
  const out = path.resolve(destination);
  const source = path.join(root, "portal-prototypes", "telegram-daily");
  const quick = path.join(root, "public", "arcade", "quick-play");
  fs.mkdirSync(out, { recursive: true });
  for (const name of ["index.html", "daily.js", "app.js", "styles.css", "config.js"])
    fs.copyFileSync(path.join(source, name), path.join(out, name));
  for (const name of ["questions.js", "bird.png"])
    fs.copyFileSync(path.join(quick, name), path.join(out, name));
  return out;
}
if (require.main === module) console.log(build(process.argv[2]));
module.exports = { build };
