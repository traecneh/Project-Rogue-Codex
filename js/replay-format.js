// Shared between the viewer and the upload Worker. Only numeric records cross
// this boundary. No arbitrary strings, HTML, URLs, file names or original bytes.
(() => {
  "use strict";
  // A D1 row can hold 2,000,000 bytes including the title and other metadata.
  const maxBytes = 1792 * 1024;
  const storage = 16 * 1024 * 1024;
  const perMinute = 3, perDay = 10;
  const types = {
    START: 0, STEP: 1, HP: 2, LOOK: 3, MOB: 4, PLAYER: 5, NPC: 6, PORTAL: 7, LOOT: 8,
    EXIT: 9, GEAR: 10, BAG: 11, HIT: 12, HURT: 13, EFFECT: 14, GOLD: 15, PICKUP: 16,
    DEATH: 17, STANDALONE: 18, OBJECT: 19,
  };
  const flags = { combat: 1, gear: 2, bag: 4, clip: 8 };
  const elements = ["", "Fire", "Cold", "Ice", "Electric", "Holy", "Dark", "Acid", "Poison", "Disease"];
  const effects = ["Critical", "Lifesteal", "Bloodthirster", "Bloodthirst", "Blood Siphon", "Crimson Feast",
    "Second Wind", "Vampirism", "Runic", "Overshield",
    "Burning", "Disease", "Flame Buffet", "Parry", "Juggernaut",
    // Append only. Existing anonymous combat copies store these numeric positions.
    "Bleeding", "Freezing", "Shocked", "Poison"];
  const reductions = new Set(["Parry", "Juggernaut"]);
  const widths = [4, 4, 5, 4, 8, 5, 6, 5, 8, 4, 0, 0, 5, 5, 4, 3, 5, 2, 4, 6];
  const uint = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 0xffffffff;
  const { START, STEP, HP, LOOK, MOB, PLAYER, LOOT, EXIT, GEAR, BAG, HIT, HURT, EFFECT, GOLD, OBJECT } = types;

  // The first ten fields are unchanged for inventories of every version.
  // Only equipped items in v4 add the Mastery level and unlocked keystone mask.
  const itemWidth = (version, type) => version >= 4 && type === GEAR ? 12 : 10;

  function validMastery(level, mask) {
    // The enclosing row has already been checked for unsigned integers.
    if (level > 10 || mask >= 2 ** 22) return false;
    if (!mask) return true;
    if (level < 5) return false;
    let count = 0;
    for (let bits = mask; bits; bits &= bits - 1) count++;
    return count === 1 || count === 3;
  }

  // v2 adds anonymous death markers, standalone effects and reductions.
  // v3 adds scenery [time, OBJECT, instance, x, y, template] and its exits.
  // v4 carries Mastery on opt-in gear snapshots. Backpack items stay unchanged.
  // Keep v1 readable. Its combat data omitted deaths and some ticks.
  function valid(body) {
    if (!Array.isArray(body) || body.length !== 4) return false;
    const [version, duration, options, rows] = body;
    if (![1, 2, 3, 4].includes(version) || !uint(duration) || duration < 1 ||
        !uint(options) || options > 15 || !Array.isArray(rows) ||
        rows[0]?.[0] !== 0 || rows[0]?.[1] !== START) return false;
    let last = 0;
    for (const row of rows) {
      if (!Array.isArray(row) || !row.every(uint)) return false;
      const [time, type, a, b, c, d] = row;
      if (time < last || time > duration || type >= widths.length || type === undefined) return false;
      last = time;
      if (type === GEAR || type === BAG) {
        const width = itemWidth(version, type);
        const count = (row.length - 2) / width;
        if (!(options & (type === GEAR ? flags.gear : flags.bag)) ||
            !Number.isInteger(count) || count > (type === GEAR ? 7 : 255)) return false;
        for (let i = 2; i < row.length; i += width) {
          for (let j = 0; j < 10; j++) if (row[i + j] > 65535) return false;
          if (width === 12 && !validMastery(row[i + 10], row[i + 11])) return false;
        }
        continue;
      }
      // Legacy PLAYER rows have just the encounter number and position.
      // New copies may append override/base and, with Combat, HP/max/shield.
      if (type === PLAYER && row.length !== widths[PLAYER]) {
        if ((row.length !== 7 && row.length !== 10) || d > 255 || row[6] > 65535) return false;
        if (row.length === 10 && (!(options & flags.combat) || row[8] <= 1 ||
            row[7] > row[8] || row[8] > 65535 || row[9] > 65535)) return false;
      } else if (row.length !== widths[type]) return false;
      if (type <= STEP && (a >= 8192 || b >= 4096)) return false;
      if (type === HP && (!b || a > b || b > 65535 || c > 65535)) return false;
      if (type === LOOK && (a > 255 || b > 65535)) return false;
      if ((type >= MOB && type <= LOOT) || type === OBJECT) {
        if (a > 65535 || b >= 8192 || c >= 4096 || d > 65535) return false;
        if (type === LOOT && (row[6] > 65535 || row[7] > 65535)) return false;
      }
      if (type === EXIT && ((a !== OBJECT && (a < MOB || a > LOOT)) || b > 65535)) return false;
      if (version < 3 && (type === OBJECT || (type === EXIT && a === OBJECT))) return false;
      if (version === 1 && type > types.PICKUP) return false;
      if (((type >= HIT && type <= EFFECT) || type === types.DEATH || type === types.STANDALONE) &&
          !(options & flags.combat)) return false;
      if ((type === HIT || type === HURT) && (a > 65536 || c >= elements.length)) return false;
      if (type === EFFECT || type === types.STANDALONE) {
        if (a >= (version === 1 ? 10 : effects.length) || (reductions.has(effects[a]) && b > 100)) return false;
      }
      if ((type === GOLD || type === types.PICKUP) && !(options & flags.bag)) return false;
    }
    return true;
  }

  globalThis.ReplayFormat = Object.freeze({ maxBytes, storage, perMinute, perDay, types, flags, elements, effects, reductions, itemWidth, valid });
})();
