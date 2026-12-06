# Trivia Clan Instant Game — starter build

This is a separate, lightweight Facebook Instant Game entry point. It starts with Quick Play and does not replace or modify the existing Trivia Clan web app.

## What is in this first build

- Meta Instant Games SDK 8.0 initialization with a browser preview fallback.
- Mobile-first five-question rounds, answer feedback, verified source links, and a local round score.
- A small set of 18 original questions already marked `approved` in `lib/questions.ts`.
- `fbapp-config.json` at the bundle root, as required by Meta's current bundle rules.

The rest of the current bank is not included: the repo's question audit reports that no community questions have human editorial approval. This first build is therefore a technical starter, not a content-complete public launch candidate. Expand and review the playable bank before requesting distribution.

## Preview

Serve this directory over HTTPS or a local web server. Opening `index.html` directly from disk will prevent the browser from loading `questions.json`. When the Facebook SDK is absent, the same build runs as a normal web preview.

## Facebook publishing steps

1. In Meta for Developers, create an app and add **Instant Games with Zero Permissions**.
2. In the Instant Games product settings, add the required external domains and confirm the app's connection/privacy configuration.
3. Zip the *contents* of this directory so `fbapp-config.json` and `index.html` are at the ZIP root, then upload the bundle to the app's test channel.
4. Test on Facebook, complete the game's metadata and review materials, and submit the Instant Games app/quality review.
5. Publish only after review passes; start with a small rollout and expand it after checking the live build.

No App ID, secrets, account credentials, or production upload are stored in this folder.
