# Friend duels: isolated preview

This is separate from account matchmaking, leaderboards, the solo browser arcade game, and each submitted portal ZIP. It is disabled by default. In a private Vercel **Preview** environment, set `GUEST_DUEL_ENABLED=1` and a `DATABASE_URL` pointing to an isolated preview database, then redeploy. Do not enable in Production before validation.

Open `/arcade/guest-duel` in the preview. Create a private room, open its invite in another independent browser session, and click Join room. Wait for the countdown. Both seats get the same 10 questions, 12 seconds each plus a 3-second answer reveal. The database scores 100 for a right answer plus an elapsed-time bonus of up to 50; wrong answers and skips are zero. Higher score wins, ties draw. There is no account, chat, player name entry, public lobby, or score sharing to account leagues. Keep the tab open during the match; seat tokens are in memory only. A room expires 10 minutes after creation while waiting, or 10 minutes after join when active.

Run the two-seat engine regression with `npx tsx --test tests/guest-duel-storage.test.ts`. This uses local PGlite and no production service. For a manual browser verification, use two independent sessions with the protected preview open. The full flow takes approximately 154 seconds. Test invite creation, second device join, answer locking, mirrored scores, result, third-seat rejection, and expiration.

The invite ID and seat credential are different. The only shareable value is the room ID in the URL fragment. The URL fragment is removed after the page reads it and the route is excluded from Vercel Analytics. Keep the private link between the intended two people: the first friend with the link can claim the guest seat. Nothing is transmitted to Facebook, itch.io or CrazyGames by this change.

Before any portal integration: verify portal rules and iframe networking independently, use a scoped anonymous API origin policy if required, test on two physical devices, and add infrastructure-level abuse controls before a broadly public rollout. No existing sign-in or CORS policy is relaxed.

## Local full-browser regression

From the checked-out draft branch with project dependencies installed, run:

```sh
node scripts/verify-guest-duel-local.cjs
# If using a different Chrome binary:
CHROMIUM_PATH=/path/to/chromium node scripts/verify-guest-duel-local.cjs
```

The harness binds only to localhost on a random port, uses disposable in-memory PGlite and the actual duel React component, API handler, and SQL. The browser runs two independent Chromium contexts (1440px desktop and emulated 320px touch mobile). It advances the test database clock rather than waiting 15 seconds between questions. It exercises invite removal from the address bar, all ten timed questions, button bounds, locked choices, temporary offline/online resume without tab reload, and mirrored scores. Use a writable temporary directory because Chromium and Playwright need to create temporary browser profiles and artifacts. The public website and platform accounts are not accessed.

## Itch companion: QA only, not attached to the live listing

Keep the public Quick Play ZIP unchanged. An isolated test listing or equivalent private QA page should host the same guest-duel interface in a click-to-open iframe whose URL points to a dedicated, enabled HTTPS preview. The game and its API stay on the same Trivia Clan origin inside the frame. Do not allow the shared itch upload origin to act as a player identity or relax company-wide CORS. If the test confirms itch's nested iframe behavior, constrain only the guest-duel response's frame-ancestors policy to the exact HTTPS creator page and upload-host origins confirmed during QA; prohibit unrelated origins. Verify sign-in-free play, two independent devices, copying or manually sharing the private room code, pause/offline recovery, and the end score from inside the itch frame. Check Safari/iOS and fullscreen separately. Where framing is unsupported, only use a clearly marked website link if itch and the owner permit it; do not market that fallback as in-portal multiplayer.

Itch documents that cross-domain resources and APIs must use HTTPS: https://itch.io/docs/creators/html5. No iframe approval or successful itch multiplayer test is claimed yet. Existing Vercel project environment metadata does not confirm a preview-only database; never use the all-target database entry for that test.

The dormant launcher is `portal-prototypes/itch-friend-duel/index.html`. An empty `data-preview-url` keeps it inert. It rejects the live Trivia Clan domain, non-HTTPS URLs, URLs outside the unique Vercel preview pattern, and query/fragment input; a player must click before the frame is created. The public creator origin observed for existing Quick Play is `https://triviaclan.itch.io` and the upload iframe origin observed is `https://html-classic.itch.zone`. Re-verify both for the eventual private QA listing and permit only the verified ancestor chain on a dedicated test response. Don't disable preview authentication or deploy this placeholder in the reviewed public ZIP.
