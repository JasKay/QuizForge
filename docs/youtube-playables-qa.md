# Trivia Clan Quick Play for YouTube Playables

Separate, solo QA build. It keeps the ten-question experience, category choices, explanations, replay, and best score **for this session only**. No account, server, ad calls, tracking, external site links, sharing prompts, exit button, or durable progress. It is silent and uses no custom playback controls. The only non-bundled resource is the mandatory official YouTube SDK; scores stay inside the game.

## Stage and test

```sh
node --test scripts/test-youtube-playables.cjs
node scripts/build-youtube-playables.cjs /tmp/trivia-clan-youtube-playables-qa
cd /tmp/trivia-clan-youtube-playables-qa
zip -q /tmp/trivia-clan-youtube-playables-qa.zip index.html youtube-adapter.js questions.js game.js styles.css bird.png
```

Choose a new output directory each time; the builder refuses to overwrite an existing one. Keep `index.html` at the archive root. This touches no hosted arcade files or existing platform ZIPs.

The mock covers SDK order and pause/resume (including pause before readiness), paused gameplay input, all ten questions, final score, replay, and refusal of an injected external request. It does not replace testing in Google's Playables test suite. Validate real SDK lifecycle on desktop and both YouTube mobile apps, keyboard/touch, load time, asset paths, and required publisher metadata/thumbnail variants. No production submission has been made. If not already granted access, use the [Playables interest form](https://developers.google.com/youtube/gaming/playables/support/contact); after access, follow the [developer portal release process](https://developers.google.com/youtube/gaming/playables/developer_portal). Networked Friend Duel is not in this package; local pass-and-play is not implemented.

Sources: [SDK](https://developers.google.com/youtube/gaming/playables/reference/getting_started) · [Integration](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration) · [Privacy and network](https://developers.google.com/youtube/gaming/playables/certification/requirements_privacydata) · [Design](https://developers.google.com/youtube/gaming/playables/certification/requirements_design) · [Monetization](https://developers.google.com/youtube/gaming/playables/certification/requirements_monetization).
