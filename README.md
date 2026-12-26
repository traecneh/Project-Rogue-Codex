# Project Rogue Codex

Static reference site for Project Rogue game data, including weapons, armors, monsters, systems pages, and supporting assets.

## Site Entry Points

- `index.html`: static-site entry page.
- `nav.html`: shared navigation markup.
- `pages/`: content and data pages.
- `js/`: shared browser-side behavior.
- `css/`: shared styling.
- `images/`: item, monster, race, and UI assets.

## Replay Viewer and Combat Analyzer

Open the [Replay Viewer](https://pr-replays.traecneh.workers.dev/pages/General/replays.html) or serve `pages/General/replays.html` locally. **Try sample** uses a fictional encounter. The viewer streams PRRP v2 files through the browser's Deflate decoder. Local playback and analysis have no Codex size or duration limit. Opening a file makes no upload. The page requests the map, reference data and matching item icons from the site. Analytics are disabled on this page.

**Sharing** — Anyone can browse public replays or watch a link. Sign in with Discord and choose **Share** to upload a filtered copy of a replay or clip. Unlisted links expire after 1, 7 or 30 days. Public replays stay listed until their owner unlists or deletes them. Use **My replays** to manage uploads or delete your replay account. [Privacy and hosting details](docs/replay-sharing.md).

**Local sharing preview** — Run `npm run preview:replays` with Node 22.13+ and visit [Replay Viewer](http://127.0.0.1:8787/pages/General/replays.html). Guests can browse public replays and follow timestamp links. Sign in to upload or manage a filtered copy. The preview uses two local demo accounts unless Discord is configured. [Review steps, Discord setup and privacy](docs/replay-sharing.md).

- `js/replay-reader.js` parses the observed December 2026 format. Combat totals use the primary log entries. Likely kills require a recent hit, disappearance and loot on the same tile. These estimates cannot establish kill credit. Timing and item fields may change with the game.
- `python -m tools.browser_assets` rebuilds the item lookup. `data/replay-world.json` holds client NPC, monster and object templates and portal endpoints. Check its client release when refreshing game data. The two map images are local copies of the Project Rogue Map project's `img/Map_Combined.png` and `img/Map_Combined-preview.webp` named `images/replay-map.png` and `images/replay-overview.webp`.
- Player View places objects from the replay's `0701` and `0702` records behind ground items and characters. Object animations follow the same approximate frame timing as characters. Shared copies from version 3 onward preserve those placements. Earlier links retain their portal markers.
- Player View and both duel cameras draw 29 × 29 tiles from the Codex's current client snapshot. The viewer loads the simplified map for Route View or if the terrain assets fail. Older recordings may show newer terrain. Actor animation uses an estimated 200 ms per frame and follows the replay clock. Reduced motion keeps the sprites still. A gold marker covers missing artwork and the zoomed-out route. Location names come from the current 16-tile chunk, then the matched portal route. Wilderness marks an unnamed area.
- The observed 52-byte player records (`0301`, `0306`) store the active appearance override at byte 36 and the inferred base sprite at 38. Equipment tooltips use the catalog innate effect and the recorded item's bonus STR/DEX/CON at 34/36/38 and additional effect at 46. Treat these offsets as build-specific.
- **Gear → Open in Planner** opens a new tab with the equipment at the playhead. The temporary URL fragment carries only numeric gear fields. **Build Planner → Import Replay** previews the starting set and subsequent changes, then replaces equipment on confirmation. Empty slots clear and character settings stay unchanged. Both pages keep replay files in memory and disable analytics. The usual build link saves the gear, including its recorded perk in place of the default corruption.
- The replay catalog includes useables such as Collector's Pouch (`4/21/8`). Tattered Imbuements (`3/20/75`) use the effect at byte 46 for perk and tier. The stack quantity is independent.
- **Analysis → Loot → Item pickups** expands the pickup history. A single ground removal and matching backpack gain give a pickup time and quantity. A stack gain counts as one pickup. The reader pairs each item with at most one matching log message in the next two seconds to handle delayed batches. Select a timestamp in the primary recording to highlight the item in the backpack. *Log only* entries open the event log instead.
- Ground tooltips and pickup history estimate the source at first sight. A matching hit within 60 ms and one monster disappearing on the exact tile at the same timestamp take priority. Otherwise, with no monster on or next to the tile, the closest player on or adjacent to it is the likely source. Numbered players are inferred from replay slots and still need multiplayer verification. Ties, starting loot and loot revealed while moving into view show *Likely from Unknown Player*. These may include older monster drops. Other inconclusive cases show *Source unknown*. These guesses stay in the viewer and never update the Codex drop tables.
- Ground gold amounts are inferred from a single stack disappearing at the same timestamp as a backpack increase. Unresolved stacks stay unknown. Overall gold comes from the pickup log. Opponent filters include only pickups linked to likely kills, so filtered totals can differ. Gold per hour uses the full recording duration, including travel and downtime.
- To refresh sprites and terrain after a game update, run `python -m tools.replay_sprites RAW_JSON_DIRECTORY GRAPHICS_JSON_DIRECTORY` with matching client data exports of `npcs.json`, `monsters.json`, `armors.json`, `locales.json`, `objecttypes.json`, `map.json` and `tiles.json` and graphics exports of `avatars.json`, `objects.json` and `tiles.json`. Add `--locales ../project-rogue-map/data/locales.json` to refresh locale names from Project Rogue Map. The script updates `data/replay-world.json`, `images/replay-sprites.png`, `images/replay-tiles.png` and `data/replay-terrain.bin`. Rebuild the browser assets afterward.
- Run `node --test tests/replays.test.mjs` for synthetic recordings and the regular site smoke checks for playback. Keep player files outside the site.

## Codex Data Pipeline

Codex-only validation and export tooling lives in `tools/codex_pipeline/`. Extractor scripts are repo-owned under `tools/codex_pipeline/extractors/`; configured game client data remains an external input. Current clients can be read from the packed `Data\ClientPack\rogue_data.vpack` source, with `PROJECT_ROGUE_CLIENT_ROOT` available when the install path differs from the default.

For the current source-of-truth flow, module map, safe change pattern, and verification sequence, see `docs/codex-pipeline-architecture.md`.

Run validation before committing data or drop-source changes:

```powershell
python -m tools.codex_pipeline validate
```

Run browser smoke checks before pushing page behavior changes. This starts a
temporary local static server and verifies Monsters, Weapons, and Armors deep
links, reload persistence, row-click URL updates, Close URL clearing, and
detail-panel cross-links:

```powershell
npm install
python -m tools.codex_pipeline smoke-site
```

GitHub Actions also runs the unit tests, `release-check`, local browser smoke checks, and whitespace checks on pushes and pull requests targeting `main`.

After editing searchable page text, search metadata, game JSON, or the original navigation logos, rebuild the browser assets:

```powershell
python -m tools.browser_assets
python -m tools.browser_assets --check
npm run test:browser-cache
```

This prepares `data/search-index.json`, per-file JSON content versions in `data/browser-release.json`, and 128/256-pixel navigation logos. The browser validates the small release manifest on each document and reuses data only when its content version matches. Standard `refresh-manifest` game-data updates rebuild these assets automatically. CI rejects stale generated assets.

The same build creates `data/equipment-materials.json` from visible equipment records. Collectable details use this small index to link back to gear. Quantities and sale values come from the client. Confirm availability and shop prices in game.

Catalog tables render after their own records and visibility rules load (plus equipment perk labels where needed). Supporting details load afterward and update only their own sections. Hovering a local page link for 150 ms, or focusing it with the keyboard, warms that destination's versioned assets and data. Prefetch waits for the current catalog, limits itself to four destinations per document, and skips data-saving or very slow connections.

The first pipeline slice validates weapons, armors, monsters, image manifests, inline page scripts, special drop-source overrides from `data/codex-overrides/drop_sources.json`, and corrupted perk label overrides from `data/codex-overrides/perk_labels.json`.

Audit drop-source overrides and the derived monster loot view:

```powershell
python -m tools.codex_pipeline drop-report
```

Before exporting from local game client data, check the configured extractor scripts, source `.dat` files, destination folders, and extractor syntax:

```powershell
python -m tools.codex_pipeline doctor
```

`validate-sources` is an alias for the same pre-export check.

After a game update, generate a review-only update report. This exports current client data into `generated-output/codex-data/`, compares it against the site JSON, compares client images against site images, reports generated unknown fields, validates drop overrides against generated data, and reports whether generated output is safe to review and sync:

```powershell
python -m tools.codex_pipeline game-update-report
```

To run the normal review workflow in one command. This starts with a client install inventory diff against `data/client_inventory_snapshot.json`, then runs the export/data/image review steps:

```powershell
python -m tools.codex_pipeline game-update-workflow
```

Add `--write-summary` when you want compact review artifacts at `generated-output/codex-data/game_update_workflow_summary.md`, `generated-output/codex-data/gameplay_impact_report.md`, `generated-output/codex-data/gameplay_impact_report.json`, `generated-output/codex-data/impact_validation_plan.json`, and `generated-output/codex-data/game_update_run.json`. The gameplay reports keep public additions/removals and readable changes to combat, defense, requirements, elements, perks, progression, monster traits, and tatter drops while counting and filtering animation, price, raw, and metadata churn. The JSON companion assigns deterministic high, medium, or low review risk to each signal for future automated Codex update runs. The impact validation plan maps those signals to the affected site surfaces: element changes route resistance and monster-recommendation checks; perk changes route perks, item cards, recommendations, and the build planner; public additions/removals route search, images, deep links, and relationships. The run ledger combines the report digest with a client-inventory fingerprint, tracks every workflow stage and artifact hash, and exposes the exact next action. The workflow summary also covers client inventory changes, generated data diffs, hidden exclusions, image diffs, unknown fields, blockers, and the recommended next action. Use it with `--write-image-review` to add links to the generated image-review Markdown and contact sheets. Records and images blocked in `data/allowlists.json` are treated as hidden during generated data diff review, asset review, and asset sync. Low-priority image churn alone does not block sync readiness; added, removed, meaningful, or unreadable images still require review before apply.

Use `--risk-gate` with `game-update-workflow --apply` to enforce the gameplay-impact policy. Low-risk-only runs may apply automatically and medium-risk runs require `--write-summary`. High-risk review artifacts include a deterministic `sha256:...` report digest; pass that exact value with `--acknowledge-impact DIGEST` on the apply run. The workflow rebuilds the report and rejects stale or mismatched acknowledgements. This gate is opt-in and independent of `--force-apply`, which continues to control the existing sync-readiness check.

```powershell
python -m tools.codex_pipeline game-update-workflow --risk-gate --write-summary
python -m tools.codex_pipeline game-update-workflow --apply --risk-gate --write-summary --acknowledge-impact sha256:<reviewed-digest>
```

To inspect or refresh the client install baseline directly:

```powershell
python -m tools.codex_pipeline client-inventory --diff-snapshot
python -m tools.codex_pipeline client-inventory --write-snapshot
```

The sidebar shows the game build used for the accepted client inventory. Inventory reads the last confirmed `Installed release` or `Up to date, release` entry in `Updater/updater.log` beside the `Client` folder. Only the release ID enters the snapshot. Writing the default snapshot refreshes the browser manifest, which supplies the label without another request. The label stays hidden if no confirmed release is available. A review or a launcher check alone leaves the site unchanged.

Use `--apply` to sync reviewed generated data and image assets. After apply syncs and local validation succeed, the workflow automatically runs the browser smoke suite when the impact plan routes any browser checks. Only then does it refresh `data/client_inventory_snapshot.json` so the accepted client install becomes the new baseline. After a push/deploy, run `verify-deploy` with the reviewed impact plan to bind the local evidence, deployed commit, and live checks to the same report digest.

To reproduce only the browser checks selected for a reviewed update, pass its plan to `smoke-site`. Plan-aware smoke runs execute the affected page groups, every added or removed public record, and a deterministic five changed records per affected data type. Record probes verify site search, detail routes and reloads, rendered images, and local relationship destinations when those checks are routed. Every CLI smoke run writes `impact_validation_results.json` under its output directory by default, recording the report digest, selected groups and records, pass/fail results, durations, failure details, and a deterministic fingerprint of the tested HTML, CSS, JavaScript, data, and image tree. Use `--smoke-results-path` to choose another evidence location.

```powershell
python -m tools.codex_pipeline smoke-site --impact-plan generated-output/codex-data/impact_validation_plan.json
python -m tools.codex_pipeline game-update-status
python -m tools.codex_pipeline game-update-history
python -m tools.codex_pipeline verify-deploy --impact-plan generated-output/codex-data/impact_validation_plan.json
```

`game-update-status` verifies every recorded artifact hash and, once local validation is complete, compares the reviewed source fingerprint with the current tree, worktree state, local `HEAD`, configured GitHub repository, and `origin/<branch>`. It reports actionable states such as `READY_TO_COMMIT`, `READY_TO_PUSH`, `READY_TO_DEPLOY`, `STALE_EVIDENCE`, or `REMOTE_DIVERGED` without changing the ledger. Use `--update-run-path` for a non-default review directory. Rechecking the same client update preserves completed stages; a different client-inventory fingerprint starts a fresh run. Deployment refuses a ledger with incomplete local stages or artifact hashes from another review.

The deployment verifier requires local `HEAD` to resolve to the requested deployment commit, a clean tracked worktree, and no untracked files in the deployable site tree. It then verifies that `origin` identifies the configured GitHub repository and queries the remote directly to require `origin/<branch>` at that same commit. With a plan, it also requires the sibling `game_update_run.json` and local `impact_validation_results.json`, verifies their digest and artifact hashes, and rejects smoke evidence whose source-tree fingerprint differs from the committed site. It preserves the local result, reruns the same routed checks against the live site into `live_impact_validation_results.json`, and writes `deployment_validation_results.json` in that directory. After a successful live verification, it atomically archives the finalized ledger and every hashed run artifact under `generated-output/game-update-history/<run-id>/`, with an archive manifest containing the report digest, commit, source fingerprint, file sizes, and checksums. Existing archives are verified and reused but never overwritten. The final deployment record includes the archive path, local and remote Git provenance, the source-tree and Codex content digests, plan and evidence hashes, GitHub workflow results, deployed-data checks, and the live browser result. Use `--update-run-path`, `--local-smoke-results-path`, `--deployment-results-path`, or `--update-archive-dir` only when those artifacts live elsewhere.

Run `game-update-history` to list every archived release and recheck all archived sizes and hashes. Pass `--update-run-path` to additionally require that a completed active run has a valid matching archive. The command returns a failure status for corrupt archives, invalid identities, or missing completed-run evidence.

Export client data into the intermediate generated-output folder without touching site files:

```powershell
python -m tools.codex_pipeline export-client-data
```

Inventory current unknown fields in site data, or generated output after an export:

```powershell
python -m tools.codex_pipeline unknown-fields
python -m tools.codex_pipeline unknown-fields --source generated
```

Armor exports preserve existing site values for audited unknown fields (`unknown_26`, `unknown_27`) and suppress newly generated `unknown_29` values until those fields are mapped to a known meaning. Meaningful generated fields such as perks, corrupted perks, and image frame data still appear in review diffs. Corrupted perk labels that only match the base perk fallback are removed so unknown corrupted perk values stay numeric until they are explicitly mapped in `data/codex-overrides/perk_labels.json`.

Sync generated files into the site after reviewing them:

```powershell
python -m tools.codex_pipeline diff-generated
python -m tools.codex_pipeline sync-generated --dry-run
python -m tools.codex_pipeline sync-generated
```

Sync reviewed client image changes into the site image folders:

```powershell
python -m tools.codex_pipeline sync-assets --dry-run
python -m tools.codex_pipeline sync-assets
```

For atlas-based update reviews, `game-update-workflow` defaults asset syncing to priority scope, which applies added/removed images and meaningful or unreadable changed images while leaving background-only or encoding-only churn untouched. Use `--image-sync-scope all` only when you intentionally want to sync low-priority changed-image churn:

```powershell
python -m tools.codex_pipeline sync-assets --dry-run --asset-source atlas --image-sync-scope priority
python -m tools.codex_pipeline game-update-workflow --apply --force-apply
```

To export and sync in one step after you are comfortable with the generated output:

```powershell
python -m tools.codex_pipeline export-sync
```

Use `--target monsters`, `--target weapons`, or `--target armors` to run a narrower export or sync.

When CSS or JavaScript changes, bump the shared static asset version so browsers fetch the new files instead of serving stale cached assets:

```powershell
python -m tools.codex_pipeline bump-static-version --asset-version codex-YYYY-MM-DD
```

The command updates local `css/` and `js/` links in validated HTML pages, writes `data/codex-overrides/static_asset_version.txt`, and ensures the HTML no-cache meta tags are present. Use a new token for each frontend release that changes static assets.

Before pushing a release commit, run the release gate from a clean worktree:

```powershell
python -m tools.codex_pipeline release-check
```

`release-check` runs Codex validation, confirms validated HTML pages are already on the configured static asset version, and fails if Git reports uncommitted changes. Add `--verify-live` only when you intentionally want to include live-site checks in the same command.

The static site is published from `origin/main` to:

```text
https://traecneh.github.io/Project-Rogue-Codex/
```

After pushing `main`, wait for GitHub Actions/Pages and verify the public site in one command. For a game-data update, pass the reviewed plan so deployment verification rejects stale local evidence and reruns the same routed checks live:

```powershell
python -m tools.codex_pipeline verify-deploy --impact-plan generated-output/codex-data/impact_validation_plan.json
```

Without `--impact-plan`, `verify-deploy` retains the full-site behavior for ordinary site changes. Both modes first seal the clean local commit, deployable source-tree fingerprint, configured GitHub repository, and pushed remote branch head. They then wait for the expected GitHub workflow runs for that commit, verify deployed JSON data, image manifests, image hashes, and the Codex manifest, run live page behavior smoke checks, and write deployment evidence. The lower-level commands remain available when you need to run one part directly:

```powershell
python -m tools.codex_pipeline verify-live
python -m tools.codex_pipeline smoke-site --live
```

Use `--site-url` if the deployment target changes.
