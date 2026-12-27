// Planner-only rules. See pages/systems/mastery.html and docs/help-review-2026-12-27.md.
window.BuildMastery = (() => {
  const levels = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  const groups = {
    Offense: {
      Precision: "+5% critical hit chance.",
      Brutality: "+10% critical damage.",
      Relentless: "+5 to hit.",
      Venomous: "+5% poison chance if you can already inflict poison.",
      Infectious: "+5% disease chance if you can already inflict disease.",
      Hemorrhaging: "+5% bleed chance if you can already inflict bleed.",
    },
    "Defense and recovery": {
      Vampiric: "+2% lifesteal.",
      Regeneration: "+5 HP per regeneration tick.",
      Vitality: "+2% maximum HP.",
      Antivenom: "+5% chance to prevent poison. Separate from elemental resistance.",
      Immunity: "+5% chance to prevent disease. Separate from elemental resistance.",
      Fortification: "+2 armor class.",
    },
    Elements: {
      "Elemental Offense": "PvE adds 0.05× only to matchups above 1.00×. PvP ignores 5% of matching resistance. Does not add an element or change base DPS.",
      "Elemental Defense": "+10% to each nonzero resistance, up to +1 per element.",
      ...Object.fromEntries(["Fire", "Cold", "Electric", "Holy", "Dark", "Acid", "Poison", "Disease"]
        .map(name => [name + " Resistance", "+3 " + name.toLowerCase() + " resistance."])),
    },
  };
  const effects = new Map(Object.values(groups).flatMap(group => Object.entries(group)));
  // These have no existing base stat in the planner. Show the contribution on
  // the keystone itself instead of presenting it as a character total.
  const standalone = {
    Vampiric: "+2% lifesteal",
    Antivenom: "+5% poison prevention",
    Immunity: "+5% disease prevention",
  };
  const round = value => Math.round((value + Number.EPSILON) * 100) / 100;

  function normalize(level, keystone) {
    const mastery = Number.isInteger(level) ? Math.max(0, Math.min(level, 10)) : 0;
    return { mastery, keystone: mastery >= 5 && effects.has(keystone) ? keystone : "" };
  }

  function itemBonus(item) {
    const level = item.mastery || 0;
    // Base AC only. Keep fractional contributions until display, separate from rarity.
    return item.kind === "weapon"
      ? { dps: item.dps * level / 200, toHit: level === 10 ? 5 : 0 }
      : { armor: item.armor * level / 100, flat: level === 10 ? 3 : 0 };
  }

  function summarize(items, enabled) {
    const sources = new Map();
    const result = { sources, armor: 0, flat: 0, dps: 0, toHit: 0 };
    for (const item of items) {
      if (item.slot === "Cosmetic" || !item.mastery) continue;
      if (item.keystone) {
        if (!sources.has(item.keystone)) sources.set(item.keystone, []);
        sources.get(item.keystone).push(item);
      }
      if (enabled) {
        for (const [stat, value] of Object.entries(itemBonus(item))) result[stat] += value;
      }
    }
    // Keep assignments even when previewing the build without bonuses.
    const has = key => enabled && sources.has(key);
    return {
      ...result, has,
      fortification: has("Fortification") ? 2 : 0,
      relentless: has("Relentless") ? 5 : 0,
      precision: has("Precision") ? 5 : 0,
      brutality: has("Brutality") ? 0.1 : 0,
      regen: has("Regeneration") ? 5 : 0,
      vitality: has("Vitality") ? 0.02 : 0,
      bleed: has("Hemorrhaging") ? 5 : 0,
    };
  }

  function resistance(base, element, has) {
    const name = element[0].toUpperCase() + element.slice(1) + " Resistance";
    const single = has(name) ? 3 : 0;
    const defense = has("Elemental Defense") ? Math.min(1, Math.max(0, base + single) / 10) : 0;
    const raw = round(base + single + defense);
    return { single, defense, raw, effective: Math.min(60, raw) };
  }

  // An enabling perk works regardless of attack element. With rerolls or
  // competing overrides the attack's final element isn't known in advance.
  const overrides = new Set(["Radiance", "Shadowstrike", "Flame Strike", "Iceburst",
    "Lightning Javelin", "Plague", "Sulfuric", "Toxicity", "Elementalist"]);
  function statusBonuses(weapon, perks, canBleed) {
    const names = new Set([...perks].map(label => label.split(" (")[0]));
    const types = [...names].filter(name => overrides.has(name));
    function status(element, enabler, override) {
      const active = "+5% " + element.toLowerCase() + " chance";
      if (names.has(enabler)) return active;
      if (types.length > 1 || types.includes("Elementalist")) return "Situational";
      const match = types.length ? types[0] === override : weapon?.element === element;
      return match ? active : "Needs " + element.toLowerCase();
    }
    return {
      Venomous: status("Poison", "Envenomation", "Toxicity"),
      Infectious: status("Disease", "Lycan", "Plague"),
      Hemorrhaging: canBleed ? "" : "Needs 100 base Strength",
      "Elemental Offense": "Situational",
    };
  }

  return { levels, groups, effects, standalone, normalize, round, summarize, resistance, itemBonus, statusBonuses };
})();
