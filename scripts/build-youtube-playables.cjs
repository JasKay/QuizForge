"use strict";

const fs = require("node:fs");
const path = require("node:path");
const base = path.resolve(__dirname, "..");
const local = "public/arcade/quick-play/";
const VIDEO_SDK = "https://www.youtube.com/game_api/v1";

function replaceRequired(text, search, value) {
  if (!text.includes(search)) throw new Error("Quick Play template changed; inspect this build transformation.");
  return text.replace(search, value);
}

function stageBuild(read) {
  let index = read(local + "index.html").replaceAll("/arcade/quick-play/", "./");
  index = replaceRequired(index, "<head>", '<head>\n    <script src="' + VIDEO_SDK + '"></script>');
  index = replaceRequired(index, '    <main class="app" id="app">', '    <section class="youtube-loading" id="youtube-loading" role="status"><p>Loading Quick Play…</p></section>\n    <main class="app" id="app" hidden>');
  index = replaceRequired(index, '<button class="back-button" id="quit-button" aria-label="Leave round">←</button>', '');
  index = replaceRequired(index, '<script src="./questions.js"></script>', '<script src="./youtube-adapter.js"></script>\n    <script src="./questions.js"></script>');
  index = replaceRequired(index, "10 questions · no sign-up needed", "10 questions · this session only");
  const JS = replaceRequired(read(local + "game.js"), 'el("quit-button").addEventListener("click", goHome);', "");
  const manifest = {
    "index.html": index,
    "game.js": '"use strict";\nwindow.startYoutubeQuiz(() => {\n' + JS + '\n});\n',
    "questions.js": read(local + "questions.js"),
    "styles.css": read(local + "styles.css") + '\n*{transition:none!important;animation:none!important} .youtube-loading{display:grid;min-height:100dvh;place-items:center;padding:24px;text-align:center}[hidden]{display:none!important}\n',
    "youtube-adapter.js": read("portal-prototypes/youtube-playables/youtube-adapter.js"),
  };
  // Fail closed when the shared game adds networking, tracking, navigation or storage.
  const checks = Object.values(manifest).join("\n").replace(VIDEO_SDK, "");
  if (/https?:\/\/|<a\b|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|\.cookie\b|window\.open|serviceWorker|postMessage\s*\(|<iframe\b|@import\s|url\s*\(/i.test(checks)) {
    throw new Error("YouTube Playables candidate must use package-local resources only (except the official SDK).");
  }
  return manifest;
}

if (require.main === module) {
  const output = process.argv[2];
  if (!output) throw new Error("Pass a new, empty output directory outside the hosted game.");
  const dest = path.resolve(output);
  if (fs.existsSync(dest)) throw new Error("Output already exists; refusing to alter any existing bundle.");
  const staged = stageBuild(file => fs.readFileSync(path.join(base, file), "utf8"));
  fs.mkdirSync(dest);
  for (const [name, value] of Object.entries(staged)) fs.writeFileSync(path.join(dest, name), value);
  fs.copyFileSync(path.join(base, local, "bird.png"), path.join(dest, "bird.png"));
  console.log("YouTube QA directory written. This is not a YouTube submission.");
}

module.exports = { stageBuild, VIDEO_SDK };
