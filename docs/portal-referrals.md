# Portal referral tracking

For each permitted profile, listing, or end-screen website link, use the relevant public landing page, not the generic root: `https://www.triviaclan.com/play-from/itch`, `/play-from/addicting-games`, `/play-from/gamepix`, `/play-from/arcade-picks`, `/play-from/poki`, `/play-from/crazygames`, `/play-from/facebook`, or `/play-from/youtube`. Install only after confirming the partner placement or feature allows external links. These real pages offer the full site and the no-signup browser round; they do not add cookies, tracking identifiers, query-string attribution or a new provider. The in-review game files and the existing public Quick Play URL do not change.

## Weekly evidence

* For platform reach, record the exact metric shown in each developer dashboard and its date range (plays, unique players, or sessions as available). Never label a session count as unique players; never add unique-player counts across platforms and call the result deduplicated.
* On the owned Vercel project's Analytics page, filter **Pages** by the specific `/play-from/<source>` path. Record landing-page visitors or views with the date range and their correct labels. A landing view is not a completed quiz, a signup, or proof the visitor played on that partner portal. A copied link will keep its source label.
* Where a dashboard provides completed rounds, average play time, or return rate, label that portal, metric, and time period separately. A date-stamped export or a small dashboard screenshot can support an application. Do not count private QA runs as public traction.
* Confirm accepted links and public launch separately from review status. Do not report a platform as live merely because it received the upload.

Dedicated paths preserve source visibility when referrer headers are absent. For a future opt-in owned-site funnel, instrument actual round starts, finishes, and account activations; do not estimate those from landing views. Current implementation is source-specific arrival counts only, using the existing Analytics component.
