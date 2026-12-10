const esbuild = require("esbuild");
esbuild.buildSync({
  entryPoints: ["portal-prototypes/discord-friend-duel/sdk-entry.js"],
  bundle: true, minify: true, platform: "browser", target: "es2020",
  legalComments: "eof", outfile: "public/discord-activity-sdk.js",
});
