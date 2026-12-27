// PRRP v2, inferred from the December 2026 client. Unknown records are skipped by size.
// Items and entities use the game's family and template IDs, not public page IDs.
(() => {
  "use strict";
  const displayOrder = [0, 13, 12, 11, 15, 14, 16];
  const fmt = (v) => v.toLocaleString("en-US");
  let replayCatalog;
  async function loadCatalog() {
    if (replayCatalog) return replayCatalog;
    const [world, items] = await Promise.all(
      ["data/replay-world.json", "data/replay-items.json"].map((path) =>
        window.RogueCodexUtils.fetchJsonCached(path),
      ),
    );
    requireValid(world?.perks && items, "Could not load replay reference data. Please try again.");
    replayCatalog = { ...world, items };
    return replayCatalog;
  }
  const mobName = (id) => replayCatalog.monsters[id] || "Monster " + id;
  const goldKey = "3/20/0";
  const viewRadius = 14;
  function worldObject(kind, x, y) {
    // An instance slot can be reused. Resolve its label from the template,
    // including type zero (Door), never from a recording's custom text.
    return { object: true, kind, x, y, name: replayCatalog.objects?.[kind] || "Object " + kind };
  }
  function locationAt(point) {
    const areas = replayCatalog.locales;
    const x = Math.floor(point.x / 16);
    const run = areas?.rows[Math.floor(point.y / 16)]?.find(([lo, hi]) => lo <= x && x < hi);
    return run ? areas.names[run[2]] : null;
  }

  function playerAppearance(override, base) {
    // A zero override restores the base sprite. The adjacent byte at +37
    // has not been confirmed as a race ID, so don't use it to guess a race.
    const frames = override
      ? replayCatalog.sprites?.overrides?.[override]
      : replayCatalog.sprites?.players?.[base];
    // The base portrait stays the same when gear replaces the visible sprite.
    const baseName = replayCatalog.baseNames?.[base];
    const [, race, gender] = baseName?.match(/^(.+) (Male|Female)$/) || [];
    const name = override
      ? replayCatalog.overrideNames?.[override] || "Avatar " + override
      : baseName || "Player";
    return { override, base, frames, name, race, gender };
  }

  // PRRP v2 stores two separate, zero-padded fields before the slot at byte 34.
  // Keep the bare name for matching combat lines, even when a guild is present.
  function localIdentity(data, decoder) {
    const name = decoder.decode(data.subarray(4, 29)).split("\0")[0].trim();
    if (!/^[\p{L}\p{M}\p{N} ._'-]+$/u.test(name)) return;
    const tag = decoder.decode(data.subarray(29, 34)).split("\0")[0].trim();
    return /^[\p{L}\p{N}_-]+$/u.test(tag) ? { name, guildTag: tag } : { name };
  }

  function playerLabel({ name, guildTag }) {
    return guildTag ? guildTag + " " + name : name;
  }

  function opponentLabel(run, name) {
    return run.opponentLabels?.get(name) || name;
  }

  function nearbyPlayer(number, pos, look, health, identity) {
    return {
      ...pos, player: true, kind: "Player", name: "Player " + number, ...identity,
      look, health,
    };
  }

  function inventoryItem(key, qty, slot, rarity, rolls, additional) {
    const [name, img, innate] = replayCatalog.items[key] || ["Unknown item " + key, null];
    const item = { key, name, img, qty, slot, rarity };
    // Tattered Imbuements store the effect in the same field as an equipment roll.
    if (key === "3/20/75" && additional) {
      item.additionalCode = additional;
      item.imbuement = replayCatalog.perks?.[additional] || "Unknown perk (" + additional + ")";
    }
    if (innate != null) {
      const perk = (code) => (code ? replayCatalog.perks?.[code] || "Unknown (" + code + ")" : "None");
      item.rolls = rolls;
      item.innate = perk(innate);
      item.additionalCode = additional;
      item.additional = perk(additional);
    }
    return item;
  }

  // PRRP v2 item +64 is cumulative XP. The client uses skill_exp[10 * level]
  // from player_tables.json. Keep the cutoffs here so playback also works offline.
  const masteryXP = [0, 1000, 12500, 87500, 387500, 1237500, 2887500, 6037500, 10862500, 17312500, 25000000];
  const masteryLevels = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  // Item +60 uses client bit order, independent of planner display groups.
  const keystoneNames = [
    "Elemental Offense", "Elemental Defense", "Venomous", "Infectious", "Hemorrhaging",
    "Precision", "Brutality", "Vampiric", "Relentless", "Antivenom", "Immunity",
    "Regeneration", "Vitality", "Fortification", "Fire Resistance", "Cold Resistance",
    "Electric Resistance", "Holy Resistance", "Dark Resistance", "Acid Resistance",
    "Poison Resistance", "Disease Resistance",
  ];

  function keystones(mask) {
    if (!Number.isInteger(mask) || mask <= 0 || mask >= 2 ** keystoneNames.length) return [];
    const names = keystoneNames.filter((_, bit) => mask & (1 << bit));
    return names.length === 1 || names.length === 3 ? names : [];
  }

  // Only equipment numbers cross tabs. Keep the replay, player and inventory in the viewer.
  function gearPayload(rows) {
    return rows.map((row) => [
      row.slot, ...row.key.split("/").map(Number), row.rarity, ...(row.rolls || []), row.additionalCode,
      ...(row.mastery == null ? [] : [row.mastery, row.keystoneMask]),
    ]);
  }

  function plannerEquipment(payload) {
    const invalid = "This equipment set contains an unsupported item or slot.";
    requireValid(Array.isArray(payload) && payload.length > 0, "No equipped items at this point.");
    requireValid(payload.length <= displayOrder.length, invalid);
    const slots = new Set();
    return payload.map((values) => {
      requireValid(Array.isArray(values) && (values.length === 9 || values.length === 11) &&
        values.slice(0, 9).every((v) => Number.isInteger(v) && v >= 0 && v <= 65535), invalid);
      const [slot, type, family, localId, rarityIndex, bonusStr, bonusDex, bonusCon, effect, mastery, mask] = values;
      const keys = keystones(mask);
      if (values.length === 11) {
        requireValid(Number.isInteger(mastery) && mastery >= 0 && mastery <= 10 &&
          (mask === 0 || (mastery >= 5 && keys.length > 0)), invalid);
      }
      const weapon = slot === 0;
      requireValid(displayOrder.includes(slot) && !slots.has(slot) && localId < 200 &&
        (weapon ? type === 1 : type === 2 && family === slot), invalid);
      slots.add(slot);
      const key = [type, family, localId].join("/");
      const name = replayCatalog.items[key]?.[0];
      requireValid(name, invalid);
      const perk = effect && replayCatalog.perks[effect]?.match(/^(.+) \(Tier ([123])\)$/);
      requireValid(!effect || perk, "Unrecognized perk on " + name + ".");
      return {
        kind: weapon ? "weapon" : "armor",
        id: (weapon ? family : family - 11) * 200 + localId,
        name, rarityIndex, bonusStr, bonusDex, bonusCon,
        mastery, keystone: keys.length === 1 ? keys[0] : "",
        offerMask: keys.length === 3 ? mask : 0,
        extraPerkName: perk ? perk[1] : null,
        extraPerkTier: perk ? Number(perk[2]) : null,
        recorded: true,
      };
    });
  }
  function readItems(view, length, gear) {
    const h = gear ? 4 : 2;
    if (length < h) return null;
    const count = view.getUint8(h - 2),
      width = view.getUint8(h - 1);
    if (width !== 72 || length !== h + (width + Number(gear)) * count) return null;
    const rows = [];
    for (let i = 0; i < count; i++) {
      const first = h + i * (width + Number(gear)),
        p = first + Number(gear);
      const word = (offset) => view.getUint16(p + offset, true);
      const key = [word(14), word(12), word(10)].join("/");
      const item = inventoryItem(key, word(24), gear ? view.getUint8(first) : null,
        word(32), [word(34), word(36), word(38)], word(46));
      if (gear && item.rolls) {
        // Store only the attained rank. Routine XP updates must not create gear changes.
        const xp = view.getBigUint64(p + 64, true);
        item.mastery = masteryXP.findLastIndex(threshold => xp >= threshold);
        // Three offers can be present long before V. Respect the in-game unlock.
        const mask = view.getUint32(p + 60, true);
        item.keystoneMask = item.mastery >= 5 && keystones(mask).length ? mask : 0;
      }
      rows.push(item);
    }
    const rank = (slot) => (displayOrder.includes(slot) ? displayOrder.indexOf(slot) : 99);
    if (gear) rows.sort((a, b) => rank(a.slot) - rank(b.slot));
    return rows;
  }

  const indexAt = (list, t) => {
    let l = 0,
      r = list.length;
    while (l < r) {
      const mid = (l + r) >> 1;
      if (list[mid].time <= t) l = mid + 1;
      else r = mid;
    }
    return l - 1;
  };
  const lastAt = (list, t) => list[indexAt(list, t)];

  // A ground record contains a stack count of 1 even for hundreds of coins.
  // Match a single disappearing stack to a simultaneous backpack increase.
  // Keep each spawn separate: ground IDs can be reused within a recording.
  function matchPickups(bags, removed) {
    const pickups = [];
    let previous;
    for (const [i, bag] of bags.entries()) {
      // Only the final snapshot at a timestamp shows the full change.
      if (bags[i + 1]?.time === bag.time) continue;
      const counts = new Map();
      for (const row of bag.rows) {
        const qty = row.rolls ? 1 : row.qty;
        const entry = counts.get(row.key) || { total: 0, variants: new Map() };
        // Separate copies with different rolls and stacks with different imbuements.
        const variant = row.imbuement || [row.rarity, row.rolls, row.additionalCode].join("/");
        const stack = entry.variants.get(variant) || { row, qty: 0 };
        stack.qty += qty;
        entry.variants.set(variant, stack);
        entry.total += qty;
        counts.set(row.key, entry);
      }
      if (previous) {
        for (const [key, entry] of counts) {
          const drop = removed.get(bag.time + "/" + key);
          const before = previous.get(key);
          const gain = entry.total - (before?.total || 0);
          if (!drop || gain <= 0) continue;
          const added = [...entry.variants].filter(([id, stack]) =>
            stack.qty > (before?.variants.get(id)?.qty || 0),
          );
          if (added.length !== 1) continue;
          const [id, stack] = added[0];
          if (stack.qty - (before?.variants.get(id)?.qty || 0) !== gain || (stack.row.rolls && gain !== 1))
            continue;
          if (key === goldKey) drop.gold = gain;
          pickups.push({ time: bag.time, drop, item: stack.row, qty: gain });
        }
      }
      previous = counts;
    }
    return pickups;
  }

  function itemHistory(pickups, logs) {
    const items = pickups.filter((p) => p.drop.key !== goldKey);
    if (!logs) return items;
    // Loot messages can be batched and reordered (up to 1.43s after the bag
    // change in the combat sample). Match each by name once, never by list index.
    const queues = new Map();
    for (const pickup of items) {
      const name = pickup.item.name.toLowerCase();
      if (!queues.has(name)) queues.set(name, { times: [], next: 0 });
      queues.get(name).times.push(pickup.time);
    }
    for (const e of logs) {
      if (!e.isLoot || e.goldPickup) continue;
      const name = e.txt.slice(2).trim();
      const plain = name.toLowerCase();
      const queue = queues.get(plain) || queues.get(plain.replace(/^(?:common|rare|epic|mythical|ascendant) /, ""));
      if (queue) {
        while (queue.next < queue.times.length && queue.times[queue.next] < e.time - 2000) queue.next++;
        if (queue.next < queue.times.length && queue.times[queue.next] <= e.time) {
          queue.next++;
          continue;
        }
      }
      // A pickup message is useful even without a visible drop or starting bag.
      items.push({ time: e.time, item: { name } });
    }
    return items.sort((a, b) => a.time - b.time);
  }

  const tileKey = ({ x, y }) => x + "/" + y;
  const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

  function likelyPlayer(drop, center, actors, vanished) {
    // A player can drop underfoot or one tile away, including diagonals.
    // Ignore distant players, even if one is the closest in the whole scene.
    if (actors.size + vanished.size > 512) return;
    for (const mob of vanished.values()) if (distance(mob, drop) <= 1) return;
    let best = Infinity,
      name;
    function consider(player, label) {
      if (distance(player, drop) > 1 || distance(player, center) > viewRadius) return;
      const d = (player.x - drop.x) ** 2 + (player.y - drop.y) ** 2;
      if (d < best) {
        name = label;
        best = d;
      } else if (d === best) name = "Unknown Player";
    }
    consider(center, "Recorded Player");
    for (const actor of actors.values()) {
      if (actor.mob && distance(actor, drop) <= 1) return;
      if (actor.player) consider(actor, playerLabel(actor));
    }
    return name;
  }

  function trackLoot(parts, outgoing) {
    const removed = new Map(),
      kills = [];
    for (const { events, points } of parts) {
      const actors = new Map(),
        ground = new Map();
      for (let i = 0; i < events.length; ) {
        // Resolve a whole timestamp together. Ground and actor packets can
        // arrive in either order. Never carry actors across a map transition.
        const time = events[i].time;
        const appeared = new Map(),
          vanished = new Map();
        while (i < events.length && events[i].time === time) {
          const event = events[i++];
          const { id, fields } = event;
          if (fields?.ground) {
            const old = ground.get(id);
            const tile = tileKey(fields);
            if (old?.key === fields.key && tileKey(old) === tile) {
              event.fields = old; // Refresh, not a second drop.
              continue;
            }
            ground.set(id, fields);
            if (!appeared.has(tile)) appeared.set(tile, []);
            appeared.get(tile).push(fields);
          } else if (!fields && ground.has(id)) {
            const drop = ground.get(id);
            const key = time + "/" + drop.key;
            removed.set(key, removed.has(key) ? null : drop);
            ground.delete(id);
          } else if (fields?.mob || fields?.player) {
            actors.set(id, fields);
          } else if (actors.has(id)) {
            const actor = actors.get(id);
            if (fields) actors.set(id, { ...actor, ...fields });
            else {
              if (actor.mob) {
                const tile = tileKey(actor);
                vanished.set(tile, vanished.has(tile) ? { ...actor, ambiguous: true } : actor);
              }
              actors.delete(id);
            }
          }
        }
        if (!appeared.size) continue;
        const center = lastAt(points, time);
        const before = lastAt(points, center.time - 1);
        const hit = lastAt(outgoing, time);
        for (const [tile, pile] of appeared) {
          const drop = pile[0];
          const mob = vanished.get(tile);
          if (
            mob && !mob.ambiguous && hit && !hit.kill && time - hit.time <= 60 && mobName(mob.kind) === hit.who
          ) {
            hit.kill = true;
            kills.push(hit);
            for (const item of pile) item.source = hit.who;
            continue;
          }
          // A newly visible tile may have held its loot long before this step.
          // Allow one update for the edge of the 29 x 29 view to fill in.
          const revealed =
            time === points[0].time ||
            distance(center, drop) > viewRadius ||
            (before && time - center.time <= 60 && distance(before, drop) > viewRadius);
          const player = revealed ? "Unknown Player" : likelyPlayer(drop, center, actors, vanished);
          // Only monster sources participate in opponent-filtered loot totals.
          if (player) for (const item of pile) item.playerSource = player;
        }
      }
    }
    return { removed, kills };
  }

  // Status ticks can land in the same frame as an unrelated attack, even a
  // miss. Only associate direct modifiers with the attack they follow.
  const healing = new Set(["Lifesteal", "Bloodthirst", "Bloodthirster", "Blood Siphon",
    "Crimson Feast", "Second Wind", "Vampirism", "Runic"]);
  const statusDamage = new Set(["Burning", "Bleeding", "Freezing", "Shocked", "Poison", "Disease"]);
  const periodic = new Set([...statusDamage, "Vampirism", "Crimson Feast"]);
  const modifiers = new Set([...healing, ...statusDamage, "Critical", "Overshield", "Flame Buffet"]);
  function readEffect(txt) {
    const reduction = /^(Parry|Juggernaut): -(\d{1,3})%$/.exec(txt);
    if (reduction && Number(reduction[2]) <= 100)
      return { name: reduction[1], value: Number(reduction[2]), percent: true };
    const match = /^([^:]+): \+?(\d[\d,]{0,14})$/.exec(txt);
    if (match && modifiers.has(match[1]))
      return { name: match[1], value: Number(match[2].replaceAll(",", "")) };
  }

  // A respawn can replace the last pre-death reading without ever showing 0 HP.
  function markRespawns(health, deaths) {
    let i = 0;
    for (const death of deaths) {
      while (i < health.length && (health[i].time < death.time || !health[i].hp)) i++;
      if (health[i]) health[i++].respawn = true;
    }
  }

  function matchDamage(health, events) {
    const claimed = new Set();
    for (const e of events) {
      // A shield decay update can precede the hit at the same timestamp.
      // Only use an exact change, and never assign one update twice.
      const after = lastAt(health, e.time + 25);
      if (!after || after.time < e.time || after.respawn || claimed.has(after)) continue;
      const before = lastAt(health, Math.min(e.time, after.time - 1));
      if (!before || before.max !== after.max) continue;
      const taken = before.hp - after.hp, absorbed = before.shield - after.shield;
      if (taken < 0 || absorbed < 0 || taken + absorbed !== e.value) continue;
      claimed.add(after);
      e.seek = after.time;
      e.split = { taken, absorbed };
      if (absorbed > 0) e.extra.unshift(fmt(absorbed) + " shield · " + fmt(taken) + " HP");
    }
  }

  function analyze(data, parts, start, duration) {
    const attacks = [];
    const deaths = [], ticks = [];
    let gold = 0,
      hitSum = 0,
      hurtSum = 0,
      missN = 0,
      critN = 0;
    const logs = [];
    let attackAtFrame;
    for (const line of data.lines) {
      const { time, code, txt } = line;
      const amount = txt.match(/^(.+?):\s*([\d,]{1,15}|Miss)(?:\s*\((.+)\))?$/);
      const isLoot = code === 0 && txt.startsWith("+ ");
      const goldPickup = isLoot && /^\+ [\d,]{1,15} Gold$/.test(txt);
      if (goldPickup) gold += Number(txt.replace(/[^\d]/g, ""));
      const death = code === 5 && /^(You died|You were slain by .+)$/.test(txt);
      const effect = code === 0 && !isLoot && readEffect(txt);
      if (attackAtFrame?.time !== time || isLoot || code >= 2) attackAtFrame = null;
      if (attackAtFrame && !line.standalone && !periodic.has(effect?.name)) {
        if (attackAtFrame.code === 2 && !attackAtFrame.miss && effect?.name === "Critical" && !attackAtFrame.crit) {
          critN++;
          attackAtFrame.crit = true;
        }
        if (effect) (attackAtFrame.effects ??= []).push(effect);
        attackAtFrame.extra.push(txt);
        continue;
      }
      const attack = !death && !!amount && (code === 2 || code === 5);
      const miss = attack && amount[2] === "Miss";
      const value = attack && !miss ? Number(amount[2].replaceAll(",", "")) : 0;
      if (!Number.isSafeInteger(value)) continue;
      const e = {
        time,
        txt,
        code,
        attack,
        miss,
        isLoot,
        goldPickup,
        value,
        extra: [],
        who: attack ? amount[1] : "",
        element: attack ? amount[3] : null,
      };
      if (attack) {
        attackAtFrame = e;
        if (code === 2) hitSum += value;
        if (code === 5) hurtSum += value;
        if (miss) missN++;
        attacks.push(e);
      } else if (death) {
        e.death = true;
        const prefix = "You were slain by ";
        if (txt.startsWith(prefix)) e.txt = prefix + opponentLabel(data, txt.slice(prefix.length));
        deaths.push(e);
      } else if (effect) {
        e.effects = [effect];
        if (statusDamage.has(effect.name)) {
          e.status = effect.name;
          e.value = effect.value;
          ticks.push(e);
        }
      }
      logs.push(e);
    }
    const outgoing = attacks.filter((e) => e.code === 2 && !e.miss);
    // The log precedes related state updates by about one frame in the sample.
    const refresh = [...data.health, ...data.gears].sort((a, b) => a.time - b.time);
    markRespawns(data.health, deaths);
    for (const e of attacks) {
      const after = lastAt(refresh, e.time + 25);
      // A simultaneous equipment change can follow the respawn packet.
      const death = lastAt(deaths, e.time + 25);
      e.seek = !e.miss && !(death?.time >= e.time) && after?.time >= e.time ? after.time : e.time;
    }
    matchDamage(data.health, logs.filter((e) => e.status || (e.attack && e.code === 5 && !e.miss)));
    const { removed, kills } = trackLoot(parts, outgoing);
    const pickups = matchPickups(data.bags, removed);
    // Ignore duplicate gear refreshes during combat. Rolls and extra perks
    // distinguish two copies of the same item.
    const changes = [];
    let previousGear;
    for (const gear of data.gears) {
      const signature = JSON.stringify(gear.rows);
      if (previousGear && signature === previousGear.signature) gear.rows = previousGear.rows;
      else if (previousGear) {
        const before = new Map(previousGear.rows.map((r) => [r.slot, r]));
        const after = new Map(gear.rows.map((r) => [r.slot, r]));
        const added = gear.rows.find((r) => !before.has(r.slot));
        const removed = previousGear.rows.find((r) => !after.has(r.slot));
        const swapped = gear.rows.find((r) => r.key !== before.get(r.slot)?.key);
        const progress = gear.rows.find(r => r.mastery !== before.get(r.slot)?.mastery ||
          r.keystoneMask !== before.get(r.slot)?.keystoneMask);
        const row = added || removed || swapped || progress;
        const name = added ? "Equipped" : removed ? "Removed" : swapped ? "Swapped" :
          progress ? "Mastery " + masteryLevels[progress.mastery] : "Gear change";
        changes.push({ time: gear.time, name, slot: row?.slot, item: row?.name });
      }
      previousGear = { signature, rows: gear.rows };
    }
    const low = data.health.reduce((best, p) => (!best || p.hp * best.max < best.hp * p.max ? p : best), null);
    for (const part of parts) {
      // Long routes can exceed the argument limit of Math.min(...points).
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (const { x, y } of part.points) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      part.bounds = [left, right, top, bottom];
    }
    const chapters = parts.map((s) => ({
      time: s.time,
      name: parts.length === 1 ? locationAt(s.points[0]) || "Start" : s.name,
    }));
    if (parts.length === 1 && !attacks.length) {
      chapters.push(...changes.slice(0, 3));
    }
    if (parts.length === 1 && attacks.length) {
      const firstHit = outgoing[0] || attacks.find((e) => !e.miss),
        firstLoot = logs.find((e) => e.isLoot),
        lastLoot = logs.findLast((e) => e.isLoot);
      for (const [mark, name] of [
        [firstHit || attacks[0], firstHit ? "First hit" : "First miss"],
        [low, "Lowest HP"],
        [lastLoot, firstLoot === lastLoot ? "Pickup" : "Last pickup"],
        [firstLoot, "First pickup"],
      ]) {
        const time = mark?.seek ?? mark?.time;
        if (time != null && chapters.length < 4 && !chapters.some((s) => s.time === time))
          chapters.push({ time, name });
      }
    }
    chapters.sort((a, b) => a.time - b.time);
    return {
      parts,
      duration,
      count: data.count,
      snapshot: { start },
      ...data,
      logs,
      deaths,
      ticks,
      chapters,
      kills,
      pickups,
      changes,
      hitSum,
      hurtSum,
      missN,
      critN,
      gold,
      attacks,
      low,
      visible: logs.filter((e) => !e.miss),
    };
  }

  // Timed effects have no reliable opponent ID. Keep them out of filtered
  // totals, even if an attack happened in that frame.
  function selectOpponents(run, names) {
    if (!names.size) return run;
    const attacks = run.attacks.filter((e) => names.has(e.who));
    const pickups = run.pickups.filter((p) => names.has(p.drop.source));
    const selected = {
      ...run,
      scoped: true,
      attacks,
      logs: attacks,
      ticks: [],
      kills: attacks.filter((e) => e.kill),
      hitSum: attacks.reduce((n, e) => (e.code === 2 ? n + e.value : n), 0),
      hurtSum: attacks.reduce((n, e) => (e.code === 5 ? n + e.value : n), 0),
      critN: attacks.filter((e) => e.crit).length,
      pickups,
      gold: pickups.reduce((n, p) => n + (p.drop.gold || 0), 0),
    };
    selected.metrics = summarize(selected);
    return selected;
  }

  // Estimate sustained DPS from consecutive direct attempts. Do not divide
  // isolated hits by a made-up duration or bridge downtime between fights.
  function* encounters(attacks, deaths) {
    let first, previous, damage = 0, death = 0;
    for (const e of attacks) {
      while (deaths[death]?.time < e.time) death++;
      if (!previous || e.time - previous.time > 5000 || deaths[death - 1]?.time >= previous.time) {
        if (previous) yield { first, last: previous, damage };
        first = e;
        damage = 0;
      }
      if (e.code === 2) damage += e.value;
      previous = e;
    }
    if (previous) yield { first, last: previous, damage };
  }

  function combatRate(attacks, deaths) {
    let activeMs = 0, activeDamage = 0;
    for (const { first, last, damage } of encounters(attacks, deaths)) {
      if (last.time - first.time < 1000) continue;
      activeMs += last.time - first.time;
      activeDamage += damage;
    }
    return { activeMs, activeDamage, combatDps: activeMs ? (activeDamage * 1000) / activeMs : null };
  }

  // Damage uses the primary combat line only. Modifiers can already be
  // included in that line, and healing can be capped before the HP update.
  function summarize(run) {
    const outgoing = run.attacks.filter((e) => e.code === 2 && !e.miss);
    const incoming = run.attacks.filter((e) => e.code === 5);
    const seconds = run.duration / 1000;
    const enemies = new Map(),
      heals = new Map(),
      effects = new Map(),
      elements = new Map(),
      statuses = new Map(),
      itemPickups = run.scoped ? itemHistory(run.pickups, null)
        : run.windowItems ?? itemHistory(run.pickups, run.logs);
    const missed = run.attacks.length - incoming.length - outgoing.length;
    let biggest, hardest, critDamage = 0, tickDamage = 0, tickHP = 0, tickShield = 0;
    let absorbed = 0,
      matched = 0,
      hpDamage = 0,
      recovered = run.scoped || (run.shared && (!run.shared.combat || run.shared.legacy)) ? null : 0;
    for (const e of run.logs) {
      for (const effect of e.effects || []) {
        const { name, value, percent } = effect;
        if (name === "Critical") continue;
        const group = statusDamage.has(name) ? statuses : effects;
        const stat = group.get(name) || { count: 0, amount: 0, min: value, max: value, percent };
        stat.count++;
        stat.amount += value;
        stat.min = Math.min(stat.min, value);
        stat.max = Math.max(stat.max, value);
        group.set(name, stat);
        if (healing.has(name)) heals.set(name, stat);
      }
      if (e.status) {
        tickDamage += e.value;
        tickHP += e.split?.taken || 0;
        tickShield += e.split?.absorbed || 0;
      }
      if (!e.attack) continue;
      const group = enemies.get(e.who) || { hits: 0, damage: 0, taken: 0, kills: 0 };
      if (!e.miss) {
        const name = e.element || "Unspecified";
        const total = elements.get(name) || { dealt: 0, taken: 0 };
        total[e.code === 2 ? "dealt" : "taken"] += e.value;
        elements.set(name, total);
      }
      if (e.code === 2 && !e.miss) {
        if (!biggest || e.value > biggest.value) biggest = e;
        if (e.crit) critDamage += e.value;
        group.hits++;
        group.damage += e.value;
        if (e.kill) group.kills++;
      }
      if (e.code === 5) {
        if (!e.miss && (!hardest || e.value > hardest.value)) hardest = e;
        group.taken += e.value;
        if (e.split) {
          absorbed += e.split.absorbed;
          hpDamage += e.split.taken;
          matched++;
        }
      }
      enemies.set(e.who, group);
    }
    if (recovered != null) {
      for (let i = 1; i < run.health.length; i++) {
        const p = run.health[i];
        if (!p.respawn) recovered += Math.max(0, p.hp - run.health[i - 1].hp);
      }
    }
    const misses = incoming.filter((e) => e.miss).length;
    return {
      enemies,
      heals,
      effects,
      elements,
      statuses,
      tickDamage, tickHP, tickShield,
      biggest, hardest, missed,
      ...combatRate(run.attacks, run.deaths),
      accuracy: outgoing.length + missed ? 100 * outgoing.length / (outgoing.length + missed) : null,
      meanCrit: run.critN ? critDamage / run.critN : null,
      meanHit: outgoing.length > run.critN ? (run.hitSum - critDamage) / (outgoing.length - run.critN) : null,
      itemPickups,
      items: itemPickups.length,
      recovered,
      absorbed,
      hpDamage,
      matched,
      misses,
      landed: outgoing.length,
      received: incoming.length - misses,
      dps: run.hitSum / seconds,
      goldRate: (run.gold * 3600) / seconds,
      critRate: outgoing.length ? (run.critN * 100) / outgoing.length : null,
      missRate: incoming.length ? (misses * 100) / incoming.length : null,
    };
  }

  const near = (a, b) => distance(a, b) <= 2;
  class ReplayError extends Error {}
  function requireValid(
    ok,
    message = "This recording is incomplete or damaged. Try the original .rpl file.",
  ) {
    if (!ok) throw new ReplayError(message);
  }
  // Decode one PRRP record at a time. Both the 5-byte header and its payload
  // can straddle deflate chunks. Never allocate from a file-supplied length.
  async function readRecords(file, length, visit) {
    const reader = file.slice(12).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const header = new Uint8Array(5);
    const headerView = new DataView(header.buffer);
    // The largest recognized packet is a full 255-slot gear snapshot.
    const payload = new Uint8Array(4 + 255 * 73);
    const view = new DataView(payload.buffer);
    let consumed = 0, headerBytes = 0, payloadBytes = 0, size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        requireValid(consumed + value.length <= length);
        for (let pos = 0; pos < value.length; ) {
          if (headerBytes < header.length) {
            const n = Math.min(header.length - headerBytes, value.length - pos);
            header.set(value.subarray(pos, pos + n), headerBytes);
            pos += n;
            headerBytes += n;
            if (headerBytes < header.length) break;
            size = headerView.getUint32(1, true);
            requireValid(consumed + pos + size <= length);
          }
          const n = Math.min(size - payloadBytes, value.length - pos);
          if (size <= payload.length) payload.set(value.subarray(pos, pos + n), payloadBytes);
          payloadBytes += n;
          pos += n;
          if (payloadBytes === size) {
            // Unknown oversized packets are skipped, but malformed time and
            // end records must still be rejected by the parser.
            visit(header[0], size, payload, view);
            headerBytes = payloadBytes = 0;
          }
        }
        consumed += value.length;
      }
      requireValid(consumed === length && headerBytes === 0);
    } finally {
      await reader.cancel().catch(() => {});
    }
  }

  async function parse(file) {
    requireValid(
      typeof DecompressionStream === "function",
      "Replay playback needs a browser with DecompressionStream support.",
    );
    requireValid(/\.rpl$/i.test(file.name), "Choose a Project Rogue .rpl file.");
    requireValid(file.size >= 14);
    const header = new DataView(await file.slice(0, 12).arrayBuffer());
    requireValid(header.getUint32(0) === 0x50525250, "Choose a Project Rogue .rpl file.");
    requireValid(header.getUint32(4, true) === 2, "Only Project Rogue replay format v2 is supported.");
    const length = header.getUint32(8, true);
    requireValid(length > 0);
    let time = 0,
      ended = false,
      count = 0,
      track;
    // Kind 14 duplicates part of the kind 15 log. Count each event only once.
    const parts = [],
      snapshot = {},
      combat = { health: [], gears: [], bags: [], lines: [], appearances: [], opponentLabels: new Map() };
    const decoder = new TextDecoder();
    // A slot is only valid until departure or a change of scene. Give each
    // encounter a separate anonymous number, even when the game reuses a slot.
    const nearby = new Map();
    let nextPlayer = 2;
    function leavePlayer(slot) {
      const previous = nearby.get(slot);
      if (previous) track.events.push({ time, id: "U" + previous.number, fields: null });
      nearby.set(slot, null);
    }
    await readRecords(file, length, (kind, n, data, view) => {
      requireValid(!ended);
      const u16 = (i) => view.getUint16(i, true),
        u32 = (i) => view.getUint32(i, true);
      if (kind === 1) {
        requireValid(n === 4 && u32(0) >= time);
        time = u32(0);
      }
      if (kind === 9) {
        requireValid(n === 0);
        ended = true;
      }
      if (kind === 8 && n === 8 && time === 0) {
        const start = Number(view.getBigUint64(0, true));
        if (start > 0 && start <= 8640000000000000 - 0xffffffff) snapshot.start = start;
      }
      if (n > data.length) return;
      if (kind === 10 && n >= 4 && u16(0) === 0) {
        const rows = readItems(view, n, true);
        if (rows) combat.gears.push({ time, rows });
      }
      if (kind === 16) {
        const rows = readItems(view, n, false);
        if (rows) combat.bags.push({ time, rows });
      }
      if (kind === 15 && n > 1 && n <= 1024) {
        const txt = decoder
          .decode(data.subarray(1, n))
          .replace(/@[0-9a-f]{2}/gi, "")
          .replace(/[\0-\x1f]/g, "")
          .trim();
        if (txt) combat.lines.push({ time, code: data[0], txt });
      }
      if (kind !== 3 || n < 4 || u16(0) !== 0) return;
      const type = view.getUint16(2);
      const playerState = (type === 0x0301 || type === 0x0306) && n === 52;
      const playerMove = type === 0x0303 && n === 10;
      const playerId = playerState ? u16(34) : playerMove ? u16(8) : 0;
      // Appearance can change without movement. In particular, the first
      // packet after removing an item may still have HP above the new max.
      if (playerState && playerId === 1) {
        combat.localPlayer ??= localIdentity(data, decoder);
        const override = data[36],
          base = u16(38);
        const last = combat.appearances.at(-1);
        if (last?.override !== override || last.base !== base)
          combat.appearances.push({ time, ...playerAppearance(override, base) });
      }
      if (type === 0x0301 && playerId === 1) {
        const max = u16(46),
          hp = u16(48),
          previous = combat.health.at(-1);
        // A max-HP decrease can arrive one tick before the corresponding
        // current-HP cap. Only bridge this when the prior HP is repeated.
        if (max && (hp <= max || (previous?.hp === hp && previous.max > max))) {
          combat.health.push({ time, max, hp: Math.min(hp, max), shield: u16(50) });
        }
      }
      const xy = (offset) => ({ x: u16(offset), y: u16(offset + 2) });
      if (playerId === 1 && ((type === 0x0301 && !track) || playerMove)) {
        const point = { ...xy(type === 0x0301 ? 40 : 4), time };
        requireValid(point.x < 8192 && point.y < 4096);
        count++;
        const prev = track?.points.at(-1);
        if (!prev || Math.max(Math.abs(point.x - prev.x), Math.abs(point.y - prev.y)) > 1) {
          nearby.clear();
          const link =
            prev && replayCatalog.portals.find((port) => near(prev, port.entry) && near(point, port.exit));
          if (link) track.name = link.from;
          track = {
            name: link?.to || "Section " + (parts.length + 1),
            time,
            points: [],
            events: [],
            linked: !!link,
          };
          parts.push(track);
        }
        track.points.push(point);
      } else if (track) {
        const event = (id, fields) => track.events.push({ time, id, fields });
        if (playerId > 1) {
          const pos = xy(playerState ? 40 : 4);
          if (pos.x >= 8192 || pos.y >= 4096) return;
          let actor = nearby.get(playerId);
          if (playerMove && actor === null) return; // Late move after an exit.
          if (playerMove && actor) {
            event("U" + actor.number, pos);
            return;
          }
          let identity, look, health;
          if (playerState) {
            identity = localIdentity(data, decoder);
            if (actor?.identity && identity && actor.identity.name !== identity.name) {
              leavePlayer(playerId);
              actor = null;
            }
            if (identity) {
              // Combat lines identify opponents by name alone. If the tag changes,
              // only the time-specific map markers can safely show it.
              const label = playerLabel(identity);
              const previous = combat.opponentLabels.get(identity.name);
              combat.opponentLabels.set(identity.name, previous && previous !== label ? identity.name : label);
            }
            look = playerAppearance(data[36], u16(38));
            const max = u16(46), hp = u16(48);
            // The client sends 1/1 before another player's health is visible.
            if (max > 1 && hp <= max) health = { hp, max, shield: u16(50) };
          }
          if (!actor) actor = { number: nextPlayer++ };
          if (identity) actor.identity = identity;
          nearby.set(playerId, actor);
          event("U" + actor.number, nearbyPlayer(actor.number, pos, look, health, actor.identity));
        }
        if (type === 0x0302 && (n === 6 || n === 8) && u16(4) > 1) leavePlayer(u16(4));
        if (type === 0x0401 && n === 24)
          event("M" + u16(4), {
            ...xy(6),
            mob: true,
            kind: u16(20),
            hp: u32(12),
            max: u32(16),
            name: "",
          });
        if (type === 0x0402 && n === 6) event("M" + u16(4), null);
        if (type === 0x0403 && n === 10) event("M" + u16(8), xy(4));
        if (type === 0x0c01 && n === 76) {
          const key = [u16(18), u16(16), u16(14)].join("/");
          event("L" + u16(12), {
            ...xy(22),
            ground: true,
            key,
            name: replayCatalog.items[key]?.[0] || "Item",
            img: replayCatalog.items[key]?.[1],
          });
        }
        if (type === 0x0c0b && n === 6) event("L" + u16(4), null);
        if (type === 0x0501 && n === 16) event(u16(12), { ...xy(4), kind: u16(14), name: "" });
        if (type === 0x0502 && n === 10) event(u16(8), xy(4));
        if (type === 0x0503 && n === 6) event(u16(4), null);
        if (type === 0x0505 && n === 44) {
          const name = decoder.decode(data.subarray(7, 32)).split("\0")[0];
          if (/^[a-zA-Z0-9 .'-]{1,25}$/.test(name)) event(u16(4), { name });
        }
        if (type === 0x0701 && n === 16) {
          const { x, y } = xy(10);
          if (x < 8192 && y < 4096) event("O" + u16(4), worldObject(u16(8), x, y));
        }
        if (type === 0x0702 && n === 8) event("O" + u16(4), null);
      }
    });
    requireValid(ended && time > 0 && parts.length > 0 && parts[0].time === 0);
    combat.count = count;
    return analyze(combat, parts, snapshot.start, time);
  }

  // A small fictional encounter. No player recordings are bundled with the site.
  function sample() {
    const time = 30000;
    const points = [
      [0, 0],
      [2, 0],
      [4, -2],
      [6, -2],
      [8, -4],
      [10, -4],
      [11, -5],
      [13, -5],
      [15, -7],
    ];
    const route = points.map(([x, y], i) => ({ time: i * 980, x: 1354 + x, y: 1903 + y }));
    route.push(
      { time: 14500, x: 1370, y: 1896 },
      { time: 15800, x: 1371, y: 1895 },
      { time: 21400, x: 1372, y: 1895 },
      { time: 23200, x: 1372, y: 1894 },
      { time: 24500, x: 1372, y: 1893 },
    );
    const part = { time: 0, points: route, name: "Garnea", events: [] };
    const act = (time, id, fields) => part.events.push({ time, id, fields });
    const loot = (time, id, x, y, key) => {
      const [name, img] = replayCatalog.items[key];
      act(time, id, { x, y, key, name, img, ground: true });
    };
    act(0, 1, { x: 1358, y: 1901, kind: 75, name: "" });
    act(0, "O1", worldObject(0, 1368, 1906));
    loot(1960, "L3", 1372, 1895, "3/20/7"); // Already on the eastern edge.
    act(2100, "M1", { x: 1371, y: 1894, mob: true, kind: 109, hp: 130, max: 130, name: "" });
    act(3300, "U2", nearbyPlayer(2, { x: 1370, y: 1897 }, playerAppearance(24, 8),
      { hp: 420, max: 500, shield: 30 }));
    loot(4000, "L4", 1370, 1896, "3/20/5");
    act(4800, "M2", { x: 1375, y: 1892, mob: true, kind: 112, hp: 240, max: 240, name: "" });
    act(4900, "O2", worldObject(37, 1375, 1894));
    [176, 177, 177, 178].forEach((kind, i) =>
      act(5880, "O" + (i + 3), worldObject(kind, 1376 + i, 1896)));
    act(6420, "M1", { x: 1370, y: 1895 });
    act(8100, "U2", { x: 1370, y: 1896 });
    act(9010, "M1", null);
    loot(9010, "L1", 1370, 1895, goldKey);
    act(10200, "U2", null);
    act(11500, "M2", { x: 1373, y: 1893 });
    act(14500, "L4", null);
    act(15800, "L1", null);
    act(17310, "M2", { x: 1373, y: 1893, hp: 112 });
    act(20810, "M2", null);
    loot(20810, "L2", 1373, 1893, "1/1/10");
    act(21400, "L3", null);
    act(24500, "L2", null);
    const lines = [
      [7100, 5, "Orc: Miss"],
      [8200, 5, "Orc: 25"],
      [9000, 2, "Orc: 130 (Cold)"],
      [9000, 0, "Critical: +35"],
      [9000, 0, "Lifesteal: +12"],
      [9000, 0, "Overshield: +20"],
      [14300, 5, "Orc Warrior: 45"],
      [15800, 0, "+ 90 Gold"],
      [17300, 2, "Orc Warrior: 128 (Cold)"],
      [17300, 0, "Lifesteal: +8"],
      [19300, 5, "Orc Warrior: Miss"],
      [20800, 2, "Orc Warrior: 112 (Cold)"],
      [20800, 0, "Lifesteal: +8"],
      [24500, 0, "+ Broad Sword"],
    ].map(([time, code, txt]) => ({ time, code, txt }));
    const health = [
      [0, 500, 0],
      [8210, 475, 0],
      [9010, 487, 20],
      [14310, 462, 0],
      [17310, 470, 0],
      [20810, 478, 0],
    ].map(([time, hp, shield]) => ({ time, hp, max: 500, shield }));
    const item = (key, qty, slot = null, rolls = [0, 0, 0], effect = 0) =>
      inventoryItem(key, qty, slot, effect ? 2 : 1, rolls, effect);
    const gears = [
      { time: 0, rows: [
        { ...item("1/3/35", 1, 0, [2, 3, 1], 2), mastery: 9, keystoneMask: 1 << 4 },
        { ...item("2/13/32", 1, 13, [1, 1, 4], 1), mastery: 7, keystoneMask: 1 | (1 << 4) | (1 << 11) },
      ] },
    ];
    const bags = [
      { time: 0, rows: [item("3/20/5", 4)] },
      { time: 14500, rows: [item("3/20/5", 5)] },
    ];
    bags.push({ time: 15800, rows: [...bags.at(-1).rows, item(goldKey, 90)] });
    bags.push({ time: 21400, rows: [...bags.at(-1).rows, item("3/20/7", 1)] });
    bags.push({ time: 24500, rows: [...bags.at(-1).rows, item("1/1/10", 1)] });
    const appearances = [{ time: 0, ...playerAppearance(0, 4) }];
    return analyze({ count: route.length, health, gears, bags, lines, appearances }, [part], null, time);
  }

  window.ReplayReader = {
    ReplayError,
    viewRadius,
    analyze,
    inventoryItem,
    worldObject,
    playerAppearance,
    playerLabel,
    opponentLabel,
    nearbyPlayer,
    loadCatalog,
    gearPayload,
    masteryLevels,
    keystones,
    plannerEquipment,
    parse,
    lastAt,
    indexAt,
    sample,
    summarize,
    encounters,
    selectOpponents,
    locationAt,
    setCatalog(data) {
      replayCatalog = data;
    },
  };
})();
