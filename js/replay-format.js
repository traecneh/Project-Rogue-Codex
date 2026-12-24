// Shared between the viewer and the upload Worker. Only numeric records cross
// this boundary. No arbitrary strings, HTML, URLs, file names or original bytes.
(() => {
  "use strict";
  const maxBytes = 1024 * 1024;
  // Existing links can still play up to one hour. Limit only new shares.
  const maxShareMs = 30 * 60 * 1000;
  const types = {
    START: 0, STEP: 1, HP: 2, LOOK: 3, MOB: 4, PLAYER: 5, NPC: 6, PORTAL: 7, LOOT: 8,
    EXIT: 9, GEAR: 10, BAG: 11, HIT: 12, HURT: 13, EFFECT: 14, GOLD: 15, PICKUP: 16,
  };
  const flags = { combat: 1, gear: 2, bag: 4, clip: 8 };
  const elements = ["", "Fire", "Cold", "Ice", "Electric", "Holy", "Dark", "Acid", "Poison", "Disease"];
  const effects = ["Critical", "Lifesteal", "Bloodthirster", "Bloodthirst", "Blood Siphon", "Crimson Feast",
    "Second Wind", "Vampirism", "Runic", "Overshield"];
  const widths = [4, 4, 5, 4, 8, 5, 6, 5, 8, 4, 0, 0, 5, 5, 4, 3, 5];
  const uint = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 0xffffffff;
  const { START, STEP, HP, LOOK, MOB, PLAYER, NPC, PORTAL, LOOT, EXIT, GEAR, BAG, HIT, HURT, EFFECT, GOLD } = types;

  // v1 = [version, durationMs, options, [[timeMs, type, ...values], ...]]
  function valid(body) {
    if (!Array.isArray(body) || body.length !== 4) return false;
    const [version, duration, options, rows] = body;
    if (version !== 1 || !uint(duration) || duration < 1 || duration > 3600000 ||
        !uint(options) || options > 15 || !Array.isArray(rows) || rows.length > 30000 ||
        rows[0]?.[0] !== 0 || rows[0]?.[1] !== START) return false;
    let last = 0, sections = 0, points = 0, inventories = 0;
    for (const row of rows) {
      if (!Array.isArray(row) || !row.every(uint)) return false;
      const [time, type, a, b, c, d] = row;
      if (time < last || time > duration || type >= widths.length || type === undefined) return false;
      last = time;
      if (type === GEAR || type === BAG) {
        if (!(options & (type === GEAR ? flags.gear : flags.bag)) || row.length < 2 ||
            (row.length - 2) % 10 || row.length > (type === GEAR ? 72 : 2552)) return false;
        inventories += (row.length - 2) / 10;
        if (inventories > 18000) return false;
        for (let i = 2; i < row.length; i++) if (row[i] > 65535) return false;
        continue;
      }
      // Legacy PLAYER rows have just the encounter number and position.
      // New copies may append override/base and, with Combat, HP/max/shield.
      if (type === PLAYER && row.length !== widths[PLAYER]) {
        if ((row.length !== 7 && row.length !== 10) || d > 255 || row[6] > 65535) return false;
        if (row.length === 10 && (!(options & flags.combat) || row[8] <= 1 ||
            row[7] > row[8] || row[8] > 65535 || row[9] > 65535)) return false;
      } else if (row.length !== widths[type]) return false;
      if (type === START && ++sections > 150) return false;
      if (type <= STEP && (++points > 20000 || a >= 8192 || b >= 4096)) return false;
      if (type === HP && (!b || a > b || b > 65535 || c > 65535)) return false;
      if (type === LOOK && (a > 255 || b > 65535)) return false;
      if (type >= MOB && type <= LOOT) {
        if (a > 65535 || b >= 8192 || c >= 4096 || d > 65535) return false;
        if (type === LOOT && (row[6] > 65535 || row[7] > 65535)) return false;
      }
      if (type === EXIT && (a < MOB || a > LOOT || b > 65535)) return false;
      if (type >= HIT && type <= EFFECT && !(options & flags.combat)) return false;
      if ((type === HIT || type === HURT) && (a > 65536 || c >= elements.length)) return false;
      if (type === EFFECT && a >= effects.length) return false;
      if (type >= GOLD && !(options & flags.bag)) return false;
    }
    return true;
  }

  globalThis.ReplayFormat = Object.freeze({ maxBytes, maxShareMs, types, flags, elements, effects, valid });
})();
