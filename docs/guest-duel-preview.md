# Friend duels: isolated preview

This is separate from account matchmaking, leaderboards, the solo browser arcade game, and each submitted portal ZIP. It is disabled by default. In a private Vercel **Preview** environment, set `GUEST_DUEL_ENABLED=1` and a `DATABASE_URL` pointing to an isolated preview database, then redeploy. Do not enable in Production before validation.

Open `/arcade/guest-duel` in the preview. Create a private room, open its invite in another independent browser session, and click Join room. Wait for the countdown. Both seats get the same 10 questions, 12 seconds each plus a 3-second answer reveal. The database scores 100 for a right answer plus an elapsed-time bonus of up to 50; wrong answers and skips are zero. Higher score wins, ties draw. There is no account, chat, player name entry, public lobby, or score sharing to account leagues. Keep the tab open during the match; seat tokens are in memory only. A room expires 10 minutes after creation while waiting, or 10 minutes after join when active.

Run the two-seat engine regression with `npx tsx --test tests/guest-duel-storage.test.ts`. This uses local PGlite and no production service. For a manual browser verification, use two independent sessions with the protected preview open. The full flow takes approximately 154 seconds. Test invite creation, second device join, answer locking, mirrored scores, result, third-seat rejection, and expiration.

The invite ID and seat credential are different. The only shareable value is the room ID in the URL fragment. The URL fragment is removed after the page reads it and the route is excluded from Vercel Analytics. Keep the private link between the intended two people: the first friend with the link can claim the guest seat. Nothing is transmitted to Facebook, itch.io or CrazyGames by this change.

Before any portal integration: verify portal rules and iframe networking independently, use a scoped anonymous API origin policy if required, test on two physical devices, and add infrastructure-level abuse controls before a broadly public rollout. No existing sign-in or CORS policy is relaxed.
