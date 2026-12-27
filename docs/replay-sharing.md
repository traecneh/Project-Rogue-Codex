# Replay sharing

The Codex sidebar, search and Play the Game page link to the [hosted viewer](https://pr-replays.traecneh.workers.dev/pages/General/replays.html). Links copied from **Share** and **My replays** use the [Codex URL](https://traecneh.github.io/Project-Rogue-Codex/pages/General/replays.html). It forwards the replay ID and optional timestamp to the viewer. Existing direct links still work. Preview links stay on the local server. Opening a local file stays private. Sharing requires an explicit upload.

## Local review

Run `npm run preview:replays` with Node 22.13+ and open the [Replay Viewer](http://127.0.0.1:8787/pages/General/replays.html). This server listens only on this computer. The regular static preview and GitHub Pages have no sharing endpoint.

- **Browse** searches public titles, newest uploads first. Anyone can watch a replay or copy a timestamp link. **Watch** opens a new tab if you already have a recording open.
- To try an upload, choose **Try sample → Share**. Pick **Demo Ranger** or **Demo Mage**. These are shared test profiles accessible to anyone using this computer. Use fictional samples for testing. Real sign-in uses a separate database and disables both profiles.
- **Gear** starts unchecked. To review Mastery, choose **Try sample → Share**, include **Gear** and open the resulting link. In the Gear tab, the Cosmic Flail has Mastery IX with Hemorrhaging. The Ethereal Shield has Mastery VII with three offers. **Open in Planner** carries the gear at the current moment into a separate tab.
- **Estimated upload** shows the filtered copy size. Change the clip or switch Combat, Gear or Backpack on and off to recalculate it locally. Expand the row to see the upload limits. If the copy is too large, you can still watch and analyze the full recording.
- **Unlisted** is the default. Choose 24 hours, 7 days or 30 days. Anyone with the link can watch until it expires.
- **Public** requires a title and appears in Browse without expiration. Your profile is hidden unless you check **Show my name and avatar in Browse**. Choose a title that does not reveal private information.
- To try a timestamped clip, start with the sample paused at its first hit. Choose **Clip**, set start to `00:06`, end to `00:12` and keep **Open at** checked. The link opens 3.010 seconds into the six-second clip. Viewers can scrub across the entire shared interval.
- **My replays** shows your active upload count, storage used and individual copy sizes. Use **Link** to copy, **Edit** to change visibility or attribution, or **Delete** to revoke access. Unlisting removes the title and profile from Browse and starts a new expiration. Existing links still work until expiry. Delete to disable them immediately.
- Sign out and select the other account to check ownership. Deleting a Codex replay account revokes its sessions and removes its uploads. This does not affect the Discord account. Deletion and expiry cannot take back copies already saved.

## Connecting Discord locally

1. In the [Discord Developer Portal](https://discord.com/developers/applications), choose **New Application**. Enter **Project Rogue Codex Local**, review the terms and choose **Create**.
2. Open **OAuth2 → Redirects → Add Redirect**, paste `http://127.0.0.1:8787/api/auth/callback` exactly and click **Save Changes**. Keep the default client settings. Skip bot setup, installations and the URL generator.
3. Copy the numeric **Application ID** from **General Information**. The local test uses [Discord’s authorization code exchange with S256 PKCE](https://docs.discord.com/developers/topics/oauth2) and never requests a refresh. Only the public ID is needed. Keep the client secret and bot token private.
4. Stop any previous preview on port 8787. From the project folder in PowerShell, run the following and paste the ID when prompted.

```powershell
$env:DISCORD_CLIENT_ID = (Read-Host "Discord Application ID").Trim()
npm run preview:replays
```

5. Open the [local viewer](http://127.0.0.1:8787/pages/General/replays.html) in a regular browser. Choose **My replays → Sign in with Discord**. Allow the popup and review the basic profile permission. After **Authorize**, the popup should close and your display name should appear in **My replays**.
6. Use **Try sample → Share** to create an unlisted link. Sign out, verify that the link plays and that Browse omits it, then sign in again to check that the upload is still yours. Delete the sample after testing.

The Node preview enables ID-only sign-in on the loopback address. To return to demo accounts, stop the server with Ctrl+C and start it from a fresh PowerShell window with neither variable set. Demo accounts are unavailable on the hosted viewer.

The server requests only [Discord's identify scope](https://docs.discord.com/developers/topics/oauth2), uses single-use browser-bound state and S256 PKCE, and fetches [the current Discord user](https://docs.discord.com/developers/resources/user#get-current-user). The Codex stores the Discord ID as the owner, display name and avatar hash. The name and avatar refresh at sign-in. The server discards OAuth tokens after fetching the profile. No Discord ID goes into watch links, public results or avatar URLs. Opted-in avatars are served through the same-origin API.

The login window communicates completion to the original tab, which checks the server session and resumes the open recording. A session lasts seven days, uses an HttpOnly SameSite=Lax cookie and is stored as a digest. Writes require the configured origin. Management and upload requests also prove they still have the session that opened the panel. Sign out revokes the current session.

## Replay data and retention

Opening a file, signing in and editing a clip leave the original recording in the viewer. Only an explicit upload sends a numeric copy. The copy includes the selected interval, initial scene, route, ground items, character appearance and health. It excludes filenames, recording dates, player names, guild tags, NPC custom names, chat, raw text and unknown packets. Coordinates and equipment can still identify a player indirectly. The title is entered separately for public listings.

Local playback shows the recorded guild tag before a character’s name when available. Shared copies assign a numbered label to each encounter. They include nearby players’ base and active appearances when recorded. Combat is on by default and includes nearby HP and overshield when available. Older links and movement-only sightings use a blue marker. Gear and backpack are opt-in for the recording player. Backpack includes pickup history and gold. Only recording A can be shared during comparison. Missing data and clip boundaries can change inferred kills, pickups and other totals. Shared recordings do not update drop tables.

Terrain comes from the Codex's current client snapshot and adds no bytes to uploads. Player View and synchronized duels use the same terrain files. Older replays may show newer roads or buildings. Route View uses the simplified map, which also serves as a fallback if detailed terrain fails to load.

Shared format v4 adds two numbers to each equipped item when **Gear** is checked. These are the attained Mastery level (0–10) and a 22-bit keystone mask. A zero mask means no choice is recorded. From level V, a single bit identifies a selected keystone and three bits identify pending offers. A clip starts with the equipped set at the cut. Exact XP and locked offers stay local. Backpack rows retain ten fields. New shares without Gear still use v3. Versions 1–3 have no recorded Mastery. To add it to an existing share, create a new link from the original recording with Gear checked.

Shared format v3 includes recorded world objects in the map data, even with Combat off. The viewer saves numeric template and instance IDs, tile positions and timed arrivals and departures. A clip starts with the objects present at the cut. Player View draws their sprites with approximate animation timing. Route View keeps the large portal markers. Version 1 and 2 links show detailed terrain and retain their original portal markers, but lack recorded furniture and other objects.

Version 2 introduced timed effects, logged reductions and anonymous death markers when Combat is enabled. Version 1 links lack some effects and deaths. The analyzer leaves recovery and death counts unavailable on those links and on shares without Combat. Update the shared validator on the Worker alongside the viewer when publishing a format change.

The viewer streams Project Rogue v2 `.rpl` files locally. Playback, comparison and analysis have no Codex size or duration limit. Very large recordings still need enough browser memory for the decoded events. The game may limit recording time separately.

### Combat analysis

- Drag across a timeline, select an encounter or enter start and end times. Each side keeps its own window on its original clock. Both endpoints count. **Reset** restores that recording. **Play window** stops at the end. **Share clip** opens the existing editor with A’s times filled in. Opponent filters only affect the report.
- Expand **Death recap** for the last ten seconds, shortened at the start of the recording or a previous death. The recap includes all sources, even if the chart is filtered or zoomed. “Last HP” uses the last reading before the death message. A death can coincide with a teleport and replacement HP. Playback holds the previous scene on that frame.
- For **Watch synced duel**, compare two original local files. A match needs named nearby players, at least three distinct matching hits, and landed attacks in both directions. The viewer aligns attack times and interpolates between them. Misses can join an established match. The totals cover matched exchanges. **Analyze interval** opens the two corresponding windows with all sources, including unrelated fights and timed damage. Shared copies lack player names and cannot be paired. Sharing from a duel prepares A’s interval only.

**Saved copies** can be any duration supported by the replay format. Public and unlisted copies share a 16 MiB storage allowance per account, with up to 1.75 MiB per copy. Only the filtered JSON counts. There is no separate limit on the number of active copies. Deletion or expiration frees storage immediately. Watch URLs use `#replay=<id>&t=<seconds>` relative to the copy.

The server validates the replay format, origin and account. To limit spam, each account can upload 3 copies per rolling minute and 10 per rolling 24 hours. Changing visibility costs no uploads. Deleted copies count toward upload rates until the original upload falls outside each window. Cleanup purges the remaining account and upload time records after 24 hours from upload. Deleting the account removes its rate history.

Local SQLite and filtered files live outside the website under `%LOCALAPPDATA%\ProjectRogueCodex\replay-demo` or `replay-discord` on Windows. The home directory is the fallback on other systems. The earlier browser-key experiment had no account ownership. Those temporary links are separate and are never added to Browse or claimed by an account.

Reads stop immediately at expiration. Cleanup runs on startup and every minute in the Node preview. The Worker stores each filtered copy in D1 with its owner and visibility settings. Scheduled cleanup runs every 15 minutes. Deleting a replay removes its row. Deleting an account removes its sessions and uploads. Local accounts and recordings stay on this computer.

## Cloudflare setup

The [hosted Replay Viewer](https://pr-replays.traecneh.workers.dev/) runs on the `pr-replays` Worker. It serves the viewer and API together so Discord sessions stay on one origin. Other Codex page links redirect to GitHub Pages. The local preview configuration and the live Worker configuration are separate.

1. Use the existing `pr-codex-replays` D1 database. Its binding is `DB` in `tools/replay-sharing/wrangler.live.toml`. No R2 subscription, domain transfer or DNS change is required.
2. In the [Discord Developer Portal](https://discord.com/developers/applications/1585444504524300482/oauth2), add `https://pr-replays.traecneh.workers.dev/api/auth/callback` under **OAuth2 → Redirects** and save. Keep the local callback as a separate entry. If using a separate production app, set its public Application ID in the live config.
3. Sign in to [Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/general/) on the deployment computer. Browser and CLI logins are separate. Review the permissions and verify the intended account. Keep login URLs, codes and credentials private.

```powershell
npx wrangler@4.75.0 login --scopes account:read user:read workers_scripts:write d1:write
npx wrangler@4.75.0 whoami
```

### Local checks

Run from the repository root. The builder copies public viewer dependencies into `generated-output/replay-sharing-cloudflare/public`. It excludes the local database, uploads and development files. Rebuild after viewer, map, item or search changes.

```powershell
npm run test:replays
npm run build:replays
npx wrangler@4.75.0 deploy --dry-run --config tools/replay-sharing/wrangler.live.toml --outdir generated-output/replay-sharing-cloudflare/bundle
```

For local D1 emulation, initialize a new local database with `npx wrangler@4.75.0 d1 execute pr-codex-replays --local --config tools/replay-sharing/wrangler.live.toml --file tools/replay-sharing/schema.sql`. The Node adapter upgrades older preview database files and measures existing filtered copies on disk.

### Live steps

The following commands change the cloud account. Confirm the account and database first. The deployment publishes the viewer and API at the Worker URL. GitHub Pages is updated separately.

For an existing D1 database, check `PRAGMA table_info(replays)`. If the table exists and lacks `size_bytes`, run this one-time migration before applying the schema. It measures the filtered copies already stored in D1. Skip this step for new databases and databases with the column.

```powershell
npx wrangler@4.75.0 d1 execute pr-codex-replays --remote --config tools/replay-sharing/wrangler.live.toml --file tools/replay-sharing/add-replay-size.sql
```

Apply the schema to install the rate history table and trigger before deploying the Worker.

```powershell
npx wrangler@4.75.0 d1 execute pr-codex-replays --remote --config tools/replay-sharing/wrangler.live.toml --file tools/replay-sharing/schema.sql
npx wrangler@4.75.0 deploy --config tools/replay-sharing/wrangler.live.toml
```

The HTTPS Worker opts into [Discord’s S256 PKCE flow](https://docs.discord.com/developers/topics/oauth2#pkce) with `DISCORD_PKCE_ONLY = true`. Each sign-in uses a fresh verifier held on the server. The viewer never refreshes Discord tokens, so the public application ID and registered callback are sufficient. Leave the client secret and Discord’s Public Client setting unchanged. If the Worker name or subdomain changes, update both `VIEWER_ORIGIN` and Discord’s callback before testing.

### Deployment checks

- Check the hosted viewer and **My replays** in a regular browser. Check **Browse** in a signed-out window. Verify the login and callback on the Worker origin.
- Upload a fictional sample. Test an expiring unlisted link, timestamp playback, optional public credit, unlisting, ownership and deletion. Confirm the deleted link is unavailable. **Browse → Report a public replay** opens a public GitHub issue form. Share only the public title and date. Keep private links and personal details out of issues.
- Check **Build Planner**, search and sidebar links back to GitHub Pages. Verify the public Codex separately after publishing. Changes to shared scripts and data require rebuilding and deploying the Worker as well as publishing GitHub Pages.
- Monitor [D1 usage](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [Worker limits](https://developers.cloudflare.com/workers/platform/limits/). The free database limit is 500 MB per database. The daily limits are 5 million rows read and 100,000 rows written for D1, plus 100,000 Worker requests with 10 ms CPU per invocation. Measure real CPU use for large replays. Public replays persist until unlisted and expired or deleted.
