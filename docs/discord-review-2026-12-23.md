# Project Rogue source review · December 23, 2026

Compared the supplied excerpts and charts from Project Rogue Discord #information and #updates with Codex commit `2b7a3cc`, the December client export and in-game Help. Repeated excerpts and charts count once. These dates identify posts or patch titles. A file date or a Codex edit date alone cannot establish when a server change went live.

## December decisions

### Pending Special Effects · undated

Received December 30, 2026. The supplied notes say **Pending Patch** and give no release date. The [Perks page](../pages/systems/perks.html) previews these changes separately. Keep the July 29 values in the active descriptions, equipment tooltips and Build Planner until the patch is confirmed.

- **Rampage** grants 2.5% damage per kill for 15 seconds. Kills refresh the timer and player kills fill all stacks. Start with a cap of 3 and add 1/2/3 per T1/T2/T3 copy. Three matching copies cap at 6/9/12 stacks (+15/22.5/30%).
- **Second Wind** triggers when a hit would leave the player at or below 35% HP. Add 15/20/25% healing and subtract 5/10/15 seconds from the 105-second base cooldown per copy. Three matching copies heal 45/60/75% with a 90/75/60-second cooldown.
- **Finisher** adds 6/9/12% damage per copy against targets at or below 35% HP. Three matching copies give 18/27/36%.

The two-copy examples and single-copy Rampage caps follow from these rules. The remaining examples come directly from the supplied notes.

### December 26 patch and follow-up

Arakard posted **Patch 12/26/2026** in Project Rogue Discord #updates. The supplied excerpt labels the main post 2:38 PM, the continuation 2:51 PM and a separate pending patch 4:15 PM. Only the main post includes a calendar date.

| Topic | Finding and Codex treatment |
| --- | --- |
| Server | The developers reported moving perks, masteries, world objects and combat to Lua, modernizing the live database and fixing startup issues. Client data cannot verify server formulas. |
| Crafting | All 39 equipment recipes match the table below. Arakard confirmed unchanged equipment and material drop rates. The team expects crafting’s extra equipment supply to fall from about 20% to 10% after some individual items became 500–1,200% more available. These estimates describe supply, not drop chances. |
| Tuning | The client calls the 1,000-cost potion Magical Healing Potion. [Bolstered Strength](../pages/systems/perks.html?perk=Bolstered%20Strength) now gives +25/50/75 carry weight per copy, superseding July’s +125/175/225. Bleeding reduces healing and overshield received by 30%. The post gives no new combined-ailment formula or rounding rule. |
| Spawns and quests | More mid-level undead in Silvest and more Liches near Zolkranion. Most kill quests after Silvest require 2–3 times as many kills and award more XP. The post supplies no individual counts, rewards or spawn coordinates. Keep the July observations dated. |
| Client follow-up | [Scroll of Regret](../pages/items/useables.html?useable=49) moved from Reforge to the backpack. It refunds up to 10 orbs from one stat, with a base minimum of 5. The old five-per-stat instructions are obsolete. Deconstruct purges applied perks first. Standalone Purge remains available. Updated skill tracking, equipment tooltip locking and Mastery preview guidance. Login messages and centered container text need no gameplay changes. |
| **Pending** | Ctrl-click priority would be players, monsters, NPCs, items, then objects. A third Player Statistics panel would show race, perks and masteries. Neither appears in the active instructions pending confirmation. |

Build `2026-12-26_103630` differs from `2026-12-26_084251` only in generation timestamps across the 13 packed JSON files. Item use type 0 alone does not describe the scroll. Its displayed use comes from the developer’s post.

### In-game observation · December 26, 2026

The [Altar of Power](../pages/systems/experience.html#altar-of-power) in Parian church shows the shared goal of 1,000,000 gold, personal donations and carried gold. The displayed reward is 2× XP for everyone for one hour. An earlier prompt quoted 10,000 gold and refused a second use while burning. The updated donation options, reset rules and interaction with other XP bonuses remain unconfirmed. This observation comes from the player, separately from Arakard’s posts.

### Earlier posts

| Source | Finding and Codex treatment |
| --- | --- |
| Acry · #updates · December 22, 2026 | Added [replays](../pages/General/play-the-game.html#replays), recording and playback controls, trimming, sharing, the logout warning, chat contrast, kill tracker removal, misses, equipped Mastery choices and notifications. The later post specifies that Alignment Lock is stored per character, carries over initially and permits Scourge reputation gains up to zero. |
| Arakard · #updates · December 16, 2026 · **Originally pending** | The December 26 client and patch notes confirm all 39 proposed [crafting costs](../pages/systems/crafting.html#boss-materials). The patch notes also confirm unchanged drop rates and startup fixes. |
| #updates · December 15, 2026 · patch 2 | Elemental Offense adds 0.05 to a PvE multiplier strictly above 1.00. The client’s PvP description remains separate. All four balance entries agree with the September chart. Updated the corruption note. The client already reflects the weapon animation changes. Monster ability tuning and the locked-door fix supply no new individual ability lists. |
| #updates · December 15, 2026 | Added F1 Help, tooltip details, stolen markers, auction currency filters, guild controls, character selection and AFK behavior. Help says Esc cancels logout. The patch says client input alone does not, so rely on server movement or combat. The 10 and 90 second delays and 15 minute idle period come from Help. |
| Arakard · #information · December 13–14, 2026 and #updates chart · December 14 | Replaced the June 8 Codex lookup and its three-minute window. For A attackers and D defenders, the loss is zero for A ≤ D. Otherwise use 5 × (A / D − 1) + 2.5 × (A − D) percent, capped at 30. The reference checks all 100 chart cells. The sliders also cover 11–14 by formula. The post gives no exact sustain percentage or fixed attack count for Focus Fire. |

### Crafting quantities

| Material | Recipes | December 21 client | December 16 proposal and December 26 client |
| --- | ---: | ---: | ---: |
| Emberash Core | 8 | 400 | 1,000 or 1,500 for Ethereal Shield |
| Plaguelight Cinder | 19 | 400 or 450 | 875 |
| Wraithfire Shard | 12 | 500 or 600 for Dark Sword | 750 or 1,000 for Dark Sword |

The December 23 review used equipment data dated December 12. Build `2026-12-26_084251` now lists the proposed quantities for all 27 weapons and 12 armor items. The proposal left drop rates unchanged. The client files alone cannot establish the server rollout date or the effect on supply.

### Remaining checks

- **Trinkets.** December 15 patch 2 names Shadowstrike for [Shadowforged Pendant](../pages/items/armors.html?armor=1043). The client has numeric perk 54. The Codex labels 54 Sanctified Guard and 56 Shadowstrike. Verify the equipped tooltip before changing any shared mappings. Lightforged Pendant and Prismatic Relic agree on Radiance and Elementalist T1. The patch names no source monsters, so these three items are excluded from level-based drop guesses.
- **Quests.** The manual list dates to July 27, 2026. The December 15 announcement does not identify new quests or revised minimum levels. The page now warns about gaps. No fabricated levels, stages or rewards.
- **Guild bank.** July 22 described testing, the September 1 patch required the final guild leader quest and December Help distinguishes deposits from withdrawals. Use the narrower Help guidance for Ascension to Command. Trial members cannot open the bank. The updated tab layout does not establish a current per-tab capacity.
- **Obsidian Ravager.** The September patch describes Bleed. The exported record has no status effect field. The detail page flags this without creating a client flag. Obsidian Leviathan’s chance to summon monsters when struck is a patch note only. Its client Bleed status is separate.

## July through September 2026

| Source | Comparison |
| --- | --- |
| Arakard · #updates · September 3 | The chart agrees on all 88 combinations of 11 monster types and eight elements. Ice maps to Cold and Electrical Beast to Electric Beast. December 15 confirms Electric vs Giant 1.30×, Electric vs Disease Beast 1.20×, Disease vs Beast 1.25× and Disease vs Animal 1.10×. Duplicate Holy and Dark fallback entries were removed without changing values. |
| Arakard · #updates · posted August 26, titled September 1 | The 10 Magic Crystal weapons are non-elemental at levels 35 or 40. The ten Rage and Divinity weapons span 75–85 and cover all five types. Keep exact client damage ranges and attack speeds, including rounding differences from nominal DPS. No speculative perks. Ravager speeds and levels agree, as do Harrower stats and Ethereal. Added Cinderborne as a search alias for the client’s Cinderbone. Auto-run uses Y by default, with the current Help toggle instructions. Added dated travel notes without changing map geometry or spawn tables. |
| Arakard · #updates · August 11 | Eligible equipment gains Mastery I–X from player XP. At V choose one of three permanent offers from 22 possible keystones. X adds accuracy for weapons and AC for armor. No per-item offer or XP tables supplied. Common remains the client base, followed by Rare, Epic, Mythical and Ascendant. The full path costs 16× base promotion per the post. Removed inferred per-tier promotion charges based on item power. Exact step costs remain unknown. |
| Arakard · #updates · posted July 24, titled August 4 | Used the more specific NPC marker definitions, Scourge exceptions, Global Wares, cooking, boss material bands and healing penalties. December 26 supersedes the old 20% Bleed penalty and its 68% combined-healing example. The retuning notice supplies no exact new damage or Toxic Shell values. |
| Arakard · #updates · July 22 | Player XP matches 250 million at 100 and 5 billion at 105. Skill XP matches 25 million at 100 and 75 million at 110. Rage and Divinity core armor pieces use levels and Dark or Holy resistance. The two cloaks do not show those bonuses. Kept per-item fields. Added dated storage capacities and auction access. |

### Special Effects · Arakard · #information · July 29, 2026

All six guides cover **65 distinct perks**, all present in the 69-entry Codex. Elementalist appears twice. Whirlwind, Augmentation, Knowledge and Windwalker are outside these screenshots. Values are per active copy unless the mechanic specifies otherwise.

| Guide | Comparison |
| --- | --- |
| 01 · Foundations and utility | Added Spartan 5/7/10 AC. Kept client bow protection without inventing a percentage. Magic Shield affects eight resistances. Destruction’s 4/5/6% agrees, but the chart specifies rarity-scaled targets and the client says overall damage. The recommendation estimates assume the target qualifies. |
| 02 · Weapon elements | All eight fixed transformations agree. Flamestrike corresponds to Flame Strike and Ice to Cold. Added 4/6/8 possible elements per Elementalist hit. |
| 03 · Elemental defenses | Filled in Sanctified Guard and Nether Shield at 8/10/12 each, including stacking tooltips and monster matchup recognition. The other six values agree. |
| 04 · Offense and status | Lifesteal, Runic and Bloodthirster show the existing PvE values. Kept separately documented PvP amounts because the screenshot does not identify the single figure as applying to both modes. Epidemic and Lethal Toxins have 3/4/5% damage and 4/6/8% chance. Toxic Shell’s 25/35/45% is dated to the guide pending exact retuned numbers. |
| 05 · Specialist damage | Slayer and all six type-specific matchups agree. Replaced the January Desperation rule of flat 2% plus up to 6/8/10% with 2/3/4% base plus up to 6/7/8%. The monster estimate uses base only. Added Rampage’s bonus, stack cap and decay. |
| 06 · Combat procs | Added Second Wind thresholds, heals and cooldowns, Berserker tradeoff, Retribution after mitigation and Finisher thresholds. Clarified Vengeance lightning scaling, Flame Buffet’s PvP Burning, per-copy avoidance bonuses and Plague Eater’s PvP disease roll. The earlier Plague Eater 5/10/15% reflected-damage estimate and Flame Buffet per-tick interpretation need independent confirmation. No new stacking formulas for unspecified caps. |

## Older material

- **December 3, 2025 · Arakard · Rarity System.** Use July 2026 for Overpower crit damage (3/4/5% vs 5/6/7%) and Epidemic and Lethal Toxins damage (3/4/5% vs 6/8/10%). Windwalker was marked disabled, but the client still has a description. Availability remains uncertain. Matching speed and tier values were retained.
- **March 28, 2025 · Arakard · Miscellaneous.** The Creeper’s three-minute sweep, strictly over eight minutes undisturbed and 8–11 minute lifetime agree. So do the five weighted sets, four-minute reactivation, Elite multipliers, despawns, Spire exceptions and boss leash. The June 8, 2026 Codex revision uses 10 chunks, 1 minute active, 6 minutes of grace, purple Elite at 1 in 33 and Elite+ at 1 in 100. The old guide says 8 chunks, 2 minutes, 8 minutes, blue at 1 in 50 and Elite+ at 1 in 150. Kept the later revision and its Corrupted variant. Server settings remain unverified.
- **October 7, 2024 · Arakard · Stats & Formulas.** Melee, HP, weight, regeneration, crit, bleed damage and the reduction curve agree in form. The old text says above 100 Strength for bleed and base Dexterity for reduction. The Codex uses at least 100 base Strength and total Dexterity for reduction. Retained the current models. The disputed inputs need in-game checks.
- **October 6, 2024 and September 15, 2023 · Arakard · Racial Bonuses.** The eight race bonuses and tier transitions at 71 and 100 match the Codex. Kept current skill names.
- **August 4, 2023 · Arakard · Guilds and Crafting.** Party groups agree with Help. Did not extend old looting exemptions, criminal clearing or color thresholds to current gameplay. The five armor costs 30/55/99/113/158 still match all five sets and sum to 455. The August 4, 2023 post guaranteed success for Frost and Dragon armor. The current rate is unconfirmed. Later cooking and boss recipes supersede the old claim that only those sets can be crafted.
