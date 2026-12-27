// Build a share from selected state and events, never from the original file.
(() => {
  "use strict";
  const { types: T, flags, elements, effects, valid, maxBytes } = ReplayFormat;
  const { lastAt, inventoryItem, playerAppearance, nearbyPlayer, analyze, ReplayError } = ReplayReader;
  const prefixes = { [T.MOB]: "M", [T.PLAYER]: "U", [T.NPC]: "", [T.PORTAL]: "P", [T.LOOT]: "L", [T.OBJECT]: "O" };
  const idFor = (type, n) => type === T.NPC ? n : prefixes[type] + n;
  const numbers = (key) => key.split("/").map(Number);
  function typeOf(a) {
    if (a.object) return T.OBJECT;
    if (a.mob) return T.MOB;
    if (a.player) return T.PLAYER;
    if (a.ground) return T.LOOT;
    return a.portal ? T.PORTAL : T.NPC;
  }
  const tooLarge = "Over " + maxBytes / 1048576 + " MiB. Shorten the clip or leave out inventory.";

  function prepare(run, catalog, { from = 0, to = run.duration, combat = true, gear = false, bag = false } = {}) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > run.duration || from >= to)
      throw new ReplayError("Choose a start before the end, inside the recording.");
    // Keep copies without Gear byte-compatible with v3. No Mastery goes into bags.
    const version = gear ? 4 : 3;
    const options = (combat ? flags.combat : 0) | (gear ? flags.gear : 0) | (bag ? flags.bag : 0) |
      (from > 0 || to < run.duration ? flags.clip : 0);
    const rows = [];
    let minimumBytes = 0;
    function add(time, ...data) {
      // Even single-digit fields need a digit and a separator. Stop building
      // oversized copies before duplicating a large local replay in memory.
      minimumBytes += 2 * (1 + data.length) + 2;
      if (minimumBytes > maxBytes) {
        const error = new ReplayError(tooLarge);
        error.overLimit = true;
        throw error;
      }
      rows.push([Math.max(time - from, 0), ...data]);
    }
    function snapshots(series, emit) {
      const first = lastAt(series, from);
      if (first) emit(first);
      for (let i = ReplayReader.indexAt(series, from) + 1; i < series.length && series[i].time <= to; i++)
        emit(series[i]);
    }

    for (let i = ReplayReader.indexAt(run.parts, from); i < run.parts.length; i++) {
      const part = run.parts[i];
      if (part.time > to) break;
      let start = true;
      snapshots(part.points, ({ time, x, y }) => {
        add(time, start ? T.START : T.STEP, x, y);
        start = false;
      });
      // Seed the visible scene at the cut. Discard old movements, names,
      // inferred loot sources, and all future information about an item.
      const actors = new Map();
      function actor(time, id, a) {
        const type = typeOf(a);
        const n = typeof id === "number" ? id : Number(id.slice(1));
        const fields = [type, n, a.x, a.y];
        if (type === T.MOB) fields.push(a.kind, a.hp, a.max);
        if (type === T.PLAYER && a.look) {
          fields.push(a.look.override, a.look.base);
          if (combat && a.health) fields.push(a.health.hp, a.health.max, a.health.shield);
        }
        if (type === T.NPC || type === T.OBJECT) fields.push(a.kind);
        if (type === T.LOOT) fields.push(...numbers(a.key));
        add(time, ...fields);
      }
      let seeded = false;
      function seed() {
        if (seeded) return;
        for (const [id, a] of actors) actor(from, id, a);
        seeded = true;
      }
      for (const { id, fields, time } of part.events) {
        if (time > to) break;
        // Fold updates exactly on the cut into one starting state. Emitting
        // both states would include the previous tile and pre-hit health.
        if (time > from) seed();
        const prev = actors.get(id);
        if (!fields) {
          if (prev && time > from) add(time, T.EXIT, typeOf(prev), typeof id === "number" ? id : Number(id.slice(1)));
          actors.delete(id);
        } else if ("x" in fields && (prev || fields.portal || "name" in fields)) {
          const next = fields.ground || fields.mob || fields.player || fields.object ? fields : { ...prev, ...fields };
          actors.set(id, next);
          if (time > from) actor(time, id, next);
        }
      }
      seed();
    }
    snapshots(run.health, (h) => add(h.time, T.HP, h.hp, h.max, h.shield));
    snapshots(run.appearances, (a) => add(a.time, T.LOOK, a.override, a.base));
    for (const [enabled, type, series] of [[gear, T.GEAR, run.gears], [bag, T.BAG, run.bags]]) {
      if (!enabled) continue;
      snapshots(series, ({ time, rows }) => {
        add(time, type, ...rows.flatMap((r) => [
          r.slot ?? 0, ...numbers(r.key), r.qty, r.rarity, ...(r.rolls || [0, 0, 0]), r.additionalCode || 0,
          ...(type === T.GEAR ? [r.mastery ?? 0, r.mastery >= 5 ? r.keystoneMask ?? 0 : 0] : []),
        ]));
      });
    }
    const monsters = new Map(Object.entries(catalog.monsters).map(([k, v]) => [v, Number(k)]));
    const items = new Map(Object.entries(catalog.items).map(([k, v]) => [v[0].toLowerCase(), k]));
    for (const e of run.logs) {
      if (e.time < from || e.time > to) continue;
      if (combat && e.attack) {
        // Unknown names (including PvP opponents) collapse to a single anonymous label.
        add(e.time, e.code === 2 ? T.HIT : T.HURT, monsters.get(e.who) ?? 65536,
          e.miss ? 0 : e.value + 1, Math.max(0, elements.indexOf(e.element)));
      }
      if (combat && e.death) add(e.time, T.DEATH);
      if (combat && e.effects) {
        for (const { name, value } of e.effects) {
          const index = effects.indexOf(name);
          if (index >= 0) add(e.time, e.attack ? T.EFFECT : T.STANDALONE, index, value);
        }
      }
      if (!bag || !e.isLoot) continue;
      if (e.goldPickup) add(e.time, T.GOLD, Number(e.txt.replace(/\D/g, "")));
      else {
        const name = e.txt.slice(2).trim().toLowerCase();
        const key = items.get(name) || items.get(name.replace(/^(?:common|rare|epic|mythical|ascendant) /, ""));
        if (key) add(e.time, T.PICKUP, ...numbers(key));
      }
    }
    rows.sort((a, b) => a[0] - b[0]);
    const body = [version, to - from, options, rows];
    if (!valid(body)) throw new ReplayError("This recording contains unsupported replay data.");
    // Numeric JSON is ASCII. The string length is the exact UTF-8 body size.
    const text = JSON.stringify(body);
    if (text.length > maxBytes) {
      const error = new ReplayError(tooLarge);
      error.bytes = text.length;
      throw error;
    }
    return { body, text };
  }

  function unpack(body, catalog) {
    if (!valid(body)) throw new ReplayError("This replay link contains unsupported data.");
    const [version, duration, options, rows] = body;
    const data = { count: 0, health: [], appearances: [], bags: [], gears: [], lines: [] };
    const parts = [];
    let part;
    for (const row of rows) {
      const [time, type, a, b, c, d, e, f] = row;
      if (type === T.START) {
        const name = ReplayReader.locationAt({ x: a, y: b }) || "Section " + (parts.length + 1);
        part = { name, time, points: [], events: [] };
        parts.push(part);
      }
      if (type <= T.STEP) {
        part.points.push({ time, x: a, y: b });
        data.count++;
      } else if (type === T.HP) data.health.push({ time, hp: a, max: b, shield: c });
      else if (type === T.LOOK) data.appearances.push({ time, ...playerAppearance(a, b) });
      else if (type === T.BAG || type === T.GEAR) {
        const items = [];
        const width = ReplayFormat.itemWidth(version, type);
        for (let i = 2; i < row.length; i += width) {
          const key = row.slice(i + 1, i + 4).join("/");
          const item = inventoryItem(key, row[i + 4], type === T.GEAR ? row[i] : null,
            row[i + 5], row.slice(i + 6, i + 9), row[i + 9]);
          if (width === 12 && item.rolls) {
            item.mastery = row[i + 10];
            item.keystoneMask = row[i + 11];
          }
          items.push(item);
        }
        (type === T.BAG ? data.bags : data.gears).push({ time, rows: items });
      } else if (type === T.EXIT) part.events.push({ time, id: idFor(a, b), fields: null });
      else if (type === T.OBJECT) {
        part.events.push({ time, id: idFor(type, a), fields: ReplayReader.worldObject(d, b, c) });
      } else if (type >= T.MOB && type <= T.LOOT) {
        const fields = { x: b, y: c, name: "" };
        if (type === T.PLAYER) {
          const look = row.length >= 7 ? playerAppearance(d, e) : undefined;
          const health = row.length === 10 ? { hp: f, max: row[8], shield: row[9] } : undefined;
          Object.assign(fields, nearbyPlayer(a, { x: b, y: c }, look, health));
        }
        if (type === T.MOB) Object.assign(fields, { mob: true, kind: d, hp: e, max: f });
        if (type === T.NPC) fields.kind = d;
        if (type === T.PORTAL) fields.portal = true;
        if (type === T.LOOT) {
          const key = [d, e, f].join("/");
          const [name, img] = catalog.items[key] || ["Item"];
          Object.assign(fields, { ground: true, key, name, img });
        }
        part.events.push({ time, id: idFor(type, a), fields });
      } else if (type === T.HIT || type === T.HURT) {
        const who = catalog.monsters[a] || "Opponent";
        const txt = who + ": " + (b ? b - 1 : "Miss") + (c ? " (" + elements[c] + ")" : "");
        data.lines.push({ time, code: type === T.HIT ? 2 : 5, txt });
      } else if (type === T.EFFECT || type === T.STANDALONE) {
        const amount = ReplayFormat.reductions.has(effects[a]) ? "-" + b + "%" : "+" + b;
        data.lines.push({ time, code: 0, standalone: type === T.STANDALONE, txt: effects[a] + ": " + amount });
      } else if (type === T.DEATH) data.lines.push({ time, code: 5, txt: "You died" });
      else if (type === T.GOLD) data.lines.push({ time, code: 0, txt: "+ " + a + " Gold" });
      else if (type === T.PICKUP) {
        const item = catalog.items[[a, b, c].join("/")];
        if (item) data.lines.push({ time, code: 0, txt: "+ " + item[0] });
      }
    }
    const result = analyze(data, parts, null, duration);
    result.shared = Object.fromEntries(Object.entries(flags).map(([k, mask]) => [k, !!(options & mask)]));
    result.shared.legacy = version === 1;
    return result;
  }

  window.ReplayCopy = {
    pack: (...args) => prepare(...args).body,
    serialize: (...args) => prepare(...args).text,
    unpack,
  };
})();
