# In-game Help review · December 27, 2026

Compared all 50 topics in Project Rogue build `2026-12-26_170100` with Codex revision `da6be0b`. The Help header dates configuration figures to December 23, 2026. The [previous review](help-review-2026-12-23.md) covered 32 topics. The 18 additions are marked below.

Help file SHA-256 `006DB3233B556B88B41E3378B6226427DE0537FE394E02E1FFB7968D382086F2`. Help substitutes the player’s key bindings. Play the Game uses example bindings.

## Follow-up · December 27, 2026 · 2026-12-27_095329

Compared the installed Help with the topic list and guides below. All 50 titles remain. The 51st is **Combat → Status effects**. This comparison uses the earlier review as the baseline, without assuming every other sentence stayed the same.

Help file SHA-256 `533A761C8371A9C52DC61726FD567077BB88EC622F0D5BC3122F9467E7874CEA`. The header dates the configuration figures to December 23 and identifies server scripts as the source for effect times. This Help review leaves the sidebar game data snapshot unchanged.

- **Statistics.** The damage multiplier, HP, two-second regeneration interval and Dexterity formula match the planner. Added the armor roll, ranged reduction, Intelligence requirement and a [statistics reference](../pages/General/play-the-game.html#statistics). The simpler Dex / (800 + Dex) is equivalent to d / (1 + d) with d = Dex × 0.00125. Help does not settle fractional armor rounding or base versus total Dexterity. Skills still train to 110. The planner accepts manual racial bonuses up to +10.
- **Altars.** Added the Altar of Ability as an alternative to the Spectral Assessor and the Altar of Transformation for race and gender. The single-stat Scroll of Regret and the separate Altar of Power retain their own rules.
- **Status effects.** Added [damage shares, intervals, durations, refresh behavior, prevention and cures](../pages/systems/perks.html#status-effects). Kept the December 26 overshield penalty alongside the Help healing penalty. Updated Strength, Constitution and potion details. The analyzer recognizes all six labels on numeric status lines. Only Disease and Burning occurred as ticks in the local sample. The other four have synthetic coverage. No ticks are extrapolated from a hit.
- **Mastery.** Help confirms the bonuses and permanent choice at V. The XP thresholds and recorded keystones below come from the client separately.

### Replay equipment checks

In nine original PRRP v2 recordings, 36 local equipment snapshots contained 246 item rows, including trinkets. The installed client reads an unsigned 64-bit cumulative XP field at byte 64 of each 72-byte item and compares it to every tenth entry in the skill XP table through index 100. The [Mastery table](../pages/systems/mastery.html) shows cumulative XP. Both the reader and the page are tested against `data/player_tables.json`.

At byte 60, the low 22 bits use the client's keystone order. One set bit means selected, three mean pending. There were 37 selected rows and three pending rows at or above V. The 206 rows below V also held three bits. Their choices stay hidden and out of planner transfers until V. The trinket slot uses armor bonuses in the client tooltip. Two separate recordings contain selected trinket keystones. No sample reached X, so the exact X boundary is tested synthetically.

Local handoffs append rank and mask to the original nine numbers. [Shared replay gear](replay-sharing.md#replay-data-and-retention) carries the same values from format v4 onward. The planner accepts both handoff lengths. The replay format lacks a game build identifier, so recheck these thresholds and the name order if the client changes.

## Keeping sources separate

Keep dated source comparisons here and in the [Discord review](discord-review-2026-12-23.md). The [timeline references](timeline-sources.md) follow the same convention. Player guides show the rule and any uncertainty. For item relationships, keep the supporting notes in `evidence` and put only player instructions in `tip`.

## Decisions and source differences

- **Mastery.** [Help](../pages/systems/mastery.html) specifies +0.5% damage or +1% AC per level, plus flat +5 to-hit or +3 AC at X. Arakard’s August 11, 2026 keystone guide supplies the random offers and no stacking for identical keystones. The December 15 patch supersedes the abbreviated PvE Elemental Offense description. Kept the December 22 and December 26 interaction updates. No XP curve or per-item odds were inferred.
- **Monsters.** Help calls the top rank Legendary. Its three multipliers match the old Elite+ entry. The alias is inferred. Help guarantees at least Rare gear across ranks. It leaves the old Epic minimum, encounter odds and lightning colors unconfirmed. The older hard-boss note does not establish a separate guaranteed corruption source.
- **Anti-Zerg.** The [December 14 chart](discord-review-2026-12-23.md) still supplies the exact standard PvP reductions. Help rounds examples and specifies an equal healing penalty for the smaller side. The guild-leaver penalty has no published duration here. No combined drop formula was inferred.
- **Equipment.** Normal in Help corresponds to Common in the Codex. Help describes the tier of the crafted scroll and gives no exact odds. Kept the existing percentages as Codex estimates. The installed client’s Augment Orb description specifies tier III. Craft calls it Berserker Potion. The item and Help use Berserk Potion. Both describe the same attack effect.
- **Skills.** Help lists swords, unarmed and bows alongside pole arms, blunts and axes. The client also names Large Blades and Small Blades. Kept the existing melee groups and described the other Help skills without assuming new equipment records.
- **Logout.** Help still lists Esc. The December 15 server note says movement or combat cancels logout and client input alone does not. Play flags the difference.
- **Build scope.** This is a Help comparison. The 13 packed JSON files match the previous game data apart from generation timestamps, map chunks and two new object types, Altar of Transformation and Altar of Ability. The sidebar still identifies the existing game data snapshot, `2026-12-26_103630`. Object behavior and placement were outside this review.

## Coverage

| Category | Topic and guide | New topic | Finding |
| --- | --- | --- | --- |
| Getting Started | [First steps](../pages/General/play-the-game.html#controls) | — | Peace mode, NPCs, pickup, inspection and beginner combat already match. |
| Getting Started | [Using this window](../pages/General/play-the-game.html#controls) | — | F1, category navigation, scrolling and closing Help already match. |
| Getting Started | [Leaving the game](../pages/General/play-the-game.html#logout) | — | Both logout delays and the idle timer match. Kept the Esc discrepancy visible. |
| Getting Started | [Project Rogue Codex](../pages/General/play-the-game.html#controls) | Yes | Added the unofficial, player-made status and the Help reference. |
| Controls | [Moving](../pages/General/play-the-game.html#controls) | — | Movement, diagonals, right-click movement and Y to toggle auto-run match. |
| Controls | [Mouse](../pages/General/play-the-game.html#maps) | — | Mouse actions, targeting, scrolling and window controls match across Play. |
| Controls | [All keys](../pages/General/play-the-game.html#controls) | — | All listed actions have shortcuts on Play. Examples use the reviewed bindings. |
| Controls | [Changing keys](../pages/General/play-the-game.html#controls) | — | Settings, action selection and Shift or Alt chords already match. |
| Controls | [Settings](../pages/General/play-the-game.html#settings) | Yes | Added Game, Display, Combat and Monsters settings, with a link to Alignment Lock. |
| Controls | [Power Bars](../pages/General/play-the-game.html#settings) | Yes | Added movable health and berserk bars and the two-minute potion effect. |
| Chat | [Talking](../pages/systems/chat.html) | — | T, channel cycling, send, cancel, expanded view and rate limits match. |
| Chat | [Chat channels](../pages/systems/chat.html) | — | Say, adjacent Whisper, safe-zone Global and guild-wide reach match. |
| Chat | [Linking an item](../pages/systems/chat.html) | — | Backpack, bank and equipped links, single-item limit and Backspace behavior match. |
| Chat | [Chat commands](../pages/systems/chat.html) | — | The guild exit command is already in Chat and Guild. |
| Combat | [Attacking](../pages/General/play-the-game.html#combat) | — | Mode, selecting and clearing, attack delay, ammunition, range and stationary delay match. |
| Combat | [Target protection](../pages/General/play-the-game.html#combat) | — | F4 and NPC protection already match. |
| Combat | [Reset attack timer](../pages/General/play-the-game.html#combat) | — | V starts a full attack delay. |
| Combat | [Combat tracker and bestiary](../pages/General/play-the-game.html#combat) | — | Combat Tracker and Bestiary keys and purposes already match. |
| Combat | [Misses](../pages/General/play-the-game.html#combat) | Yes | Both directions and the Combat setting are already covered. |
| Combat | [Kill tracker](../pages/General/play-the-game.html#combat) | Yes | Added Settings → Monsters to start tracking and both skill tracker controls. Kept click-to-remove from the December 26 patch follow-up. |
| Combat | [Monster ranks](../pages/systems/encounter.html#ranks) | Yes | Added Legendary alongside Elite+ and updated the equipment floor. All three sets of combat and drop multipliers agree. |
| Combat | [Anti-zerg](../pages/systems/anti-zerg.html) | Yes | Added matching healing loss to the calculator, Zerg count location, guild exceptions, leaving penalty and double item drops at size five or less. |
| Items | [Picking up and moving](../pages/General/play-the-game.html#items) | — | Pickup, moving, using equipped items, pinning and inspection match. |
| Items | [Quick slots](../pages/General/play-the-game.html#items) | — | Dragging items or skills to slots and using 1–0 already match. |
| Items | [Trading](../pages/General/play-the-game.html#items) | — | Starting, accepting and confirming trades match. |
| Items | [Bank and Auction House](../pages/General/play-the-game.html#items) | — | Banker access, remote browsing and auctioneer requirements match. |
| Items | [Shops and Global Wares](../pages/General/play-the-game.html#items) | Yes | Added Rare+ equipment, shop search, purchase, price basis and removal of the oldest entries. |
| Items | [Rarity and corruption](../pages/systems/corruption.html) | Yes | Added the UTC night window, Corrupted drops and backpack Cleanse. Explained the base tier and bonuses on [Rarity](../pages/systems/rarity.html). |
| Items | [Imbuements and perks](../pages/systems/imbuements.html) | Yes | Added source perks, eligibility, trinket restriction, tier timing and backpack space. Kept 250 per scroll, 25 returned, automatic purge and the three-copy cap. |
| Items | [Collector's pouch](../pages/items/useables.html?useable=8) | Yes | Added automatic collection from your own kills, backpack placement and the 100,000 Ethereal Shard recipe. |
| Guilds and Parties | [Starting a guild](../pages/systems/guild.html) | — | Guild Master, 50 gold and restrictions already match. |
| Guilds and Parties | [Guild window](../pages/systems/guild.html) | — | Invite, remove, rank, leave, rename, retag and leader-only disband already match. |
| Guilds and Parties | [Parties](../pages/systems/guild.html) | — | A/B/C grouping, player information, chat drops and individual loot and XP match. Added the Zerg count. |
| Guilds and Parties | [Guild bank](../pages/systems/guild.html) | — | Member access, withdrawals and leader quest requirement for deposits match. |
| Your Character | [Statistics](../pages/General/play-the-game.html#character) | — | Points, progress bars, full reset and the latest Scroll of Regret rules already match. |
| Your Character | [Skills](../pages/stats/skills.html#training) | Yes | Added weapon training, accuracy, gathering and processing stations and tracker controls. Kept the 110 base cap. |
| Your Character | [Mastery](../pages/systems/mastery.html) | Yes | Added per-level damage and AC, level X bonuses, all ten totals, random choice and duplicate rule. Kept the current 22 effects. |
| Your Character | [Alignment and reputation](../pages/systems/pvp-system.html#reputation) | Yes | Added nine thresholds, kill gains, losses and permanent criminal status below zero. Kept the Scourge lock exception. |
| Your Character | [Quests](../pages/General/quests.html) | — | NPC interaction, J, tracking and abandonment already match. No quest counts supplied. |
| Your Character | [Tinker tools](../pages/General/play-the-game.html#character) | — | All seven tabs are linked. Added Cleanse under Purge and expanded the Tinker Tools item links. |
| Crime and Jail | [Becoming a criminal](../pages/systems/pvp-system.html) | — | Five minutes, warnings, guard response and safe-zone vulnerability match. |
| Crime and Jail | [Crime counts](../pages/systems/pvp-system.html) | — | Permanent counts, two per kill and one per looted item match. |
| Crime and Jail | [Jail](../pages/systems/pvp-system.html) | — | Jail at 50, 20 seconds per count, no attacks, one rock at a time, five counts per rock and release at zero match. |
| Death | [Dying](../pages/systems/pvp-system.html#death) | — | Gate, 75% HP, two-minute body timer, drop rules, XP bands, Arena, Space and Global restrictions match. Clarified temporary flag versus Scourge. |
| Replays | [Recording](../pages/General/play-the-game.html#replays) | Yes | Added perspective and chat exclusion. Kept F9, the menu and 30-minute recording limit. |
| Replays | [Watching](../pages/General/play-the-game.html#replays) | Yes | Logout, title screen, pause, speeds, timeline and exit match the in-game controls. |
| Replays | [Saving part of a replay](../pages/General/play-the-game.html#replays) | Yes | Start here, End here and Save part already match. |
| Replays | [Sharing](../pages/General/play-the-game.html#replays) | Yes | Client/Replays transfer already covered separately from optional Codex sharing. |
| Maps and Windows | [Maps](../pages/General/play-the-game.html#maps) | — | Minimap expansion and world map shortcuts match. |
| Maps and Windows | [Screen size](../pages/General/play-the-game.html#maps) | — | Full screen, window sizing and screenshot shortcuts match. |
