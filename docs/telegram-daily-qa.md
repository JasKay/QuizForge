# Telegram Daily — private test candidate

The game is a static Main Mini App: the same ordered 10-question mixed quiz for a UTC day, hearts and personal results, no Trivia Clan signup, backend, bot token, analytics or user/chat data. A new round opens at 00:00 UTC; day-specific links keep up to six previous rounds playable. A player can choose to send an editable self-reported score to a chat via Telegram's official share chooser. We do not claim verified rankings. Unconfigured builds disable sharing rather than linking to a placeholder bot.

## Package and verify

- Run `node scripts/build-telegram-daily.cjs /tmp/telegram-daily-qa` (use a new directory), then serve the output over HTTP for browser QA or HTTPS for the Telegram client.
- Run `node --test scripts/verify-telegram-daily.cjs` for deterministic daily/URL checks. With Playwright Chromium installed, `TELEGRAM_TEST_BROWSER=1 node --test scripts/verify-telegram-daily.cjs` builds and tests two independent Chromium clients, a simulated Telegram bridge, every question, and a touch-width result-share gesture.
- Keep the packaged question bank unchanged through an active challenge and its seven-day share window; the exact selection depends on the bank revision.

## Real client gate (not done)

1. After Discord is ready, set up an owner-controlled Telegram bot with [BotFather](https://t.me/BotFather) and configure its **Main Mini App** with the HTTPS URL of the tested static package. Set its actual username in the package's `config.js`. No bot token is needed by the browser and none should be committed.
2. Test the real Main Mini App direct link on Android/iOS and Desktop in a private group. Verify the user-initiated chooser, precise day replay from the shared link, two independent identical question sequences, and 00:00 UTC rollover. No messages should go out before players explicitly choose Send. If a Telegram client does not support the native routing, verify the ordinary share link fallback before announcing.
3. Treat shared scores as informal. A trusted group leaderboard, retention metrics or reminders would be separate changes with their own consent and server-side verification.

Official docs: [Telegram Main Mini App](https://core.telegram.org/bots/webapps#launching-the-main-mini-app) · [Telegram sharing button](https://core.telegram.org/widgets/share).
