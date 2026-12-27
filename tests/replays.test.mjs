import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { deflateSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";

const window = {};
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
runInNewContext(read("js/replay-reader.js"), { window, TextDecoder, DecompressionStream });
const reader = window.ReplayReader;
runInNewContext(read("js/replay-analysis.js"), { window });
const analysis = window.ReplayAnalysis;
const world = JSON.parse(read("data/replay-world.json"));
reader.setCatalog({ ...world, items: JSON.parse(read("data/replay-items.json")) });

test("terrain covers both world halves, clips edges and reuses chunks across cameras", () => {
  const encoded = readFileSync(new URL("../data/replay-terrain.bin", import.meta.url));
  const png = readFileSync(new URL("../images/replay-tiles.png", import.meta.url));
  assert.equal(createHash("sha256").update(encoded).update(png).digest("hex").slice(0, 12), world.terrainRevision);
  const data = gunzipSync(encoded);
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  const sheet = { naturalWidth: png.readUInt32BE(16), naturalHeight: png.readUInt32BE(20) };
  let built = 0, allocated = 0;
  const document = { createElement(tag) {
    assert.equal(tag, "canvas");
    allocated++;
    const cells = new Map();
    return { cells, getContext() {
      built++;
      return { drawImage(image, sx, sy, sw, sh, x, y) {
        assert.equal(image, sheet);
        cells.set(x / 16 + "," + y / 16, (sy / 16) * 32 + sx / 16);
      } };
    } };
  } };
  const env = { window: {}, document };
  runInNewContext(read("js/replay-terrain.js"), env);
  const { create } = env.window.ReplayTerrain;
  const draw = create(buffer, sheet);
  function center(x, y) {
    let value;
    const scale = 21;
    draw({
      canvas: { width: scale * 29 }, save() {}, resetTransform() {}, restore() {},
      drawImage(image, left, top, w, h) {
        assert.equal(w, scale * 16);
        assert.equal(h, w);
        const i = 14 - left / scale, j = 14 - top / scale;
        if (i >= 0 && i < 16 && j >= 0 && j < 16) value = image.cells.get(i + "," + j);
      },
    }, x - 14, y - 14, 29);
    return value;
  }
  assert.equal(center(1385, 1894), 736); // Bank floor
  const initial = built;
  assert.equal(center(1385, 1894), 736);
  assert.equal(built, initial);
  assert.equal(center(1376, 1886), 646); // Wall
  assert.equal(center(1378, 1886), 645); // Window
  assert.equal(center(1395, 1886), 8); // Road
  assert.equal(center(1391, 1887), 32); // Grass
  assert.equal(center(7160, 704), 59); // Underground
  assert.equal(center(0, 0), 614);
  assert.equal(center(8191, 4095), 0);
  assert.equal(center(-1, 0), undefined);
  assert.equal(center(8192, 4096), undefined);
  for (let x = 1300; x <= 1600; x += 32) center(x, 1894);
  assert.ok(built > allocated && allocated <= 32);
  assert.equal(center(1385, 1894), 736);
  assert.throws(() => create(buffer.slice(2), sheet), /layout/);
  new DataView(buffer).setUint16(0, 65535, true);
  assert.throws(() => create(buffer, sheet), /reference/);
});

test("sprite references cover character and object IDs and fit the bundled 16px sheet", () => {
  const png = readFileSync(new URL("../images/replay-sprites.png", import.meta.url));
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  assert.equal(createHash("sha256").update(png).digest("hex").slice(0, 12), world.spriteRevision);
  assert.equal(width % 16, 0);
  assert.equal(height % 16, 0);
  for (const group of ["monsters", "npcs", "players", "overrides", "objects"]) {
    if (world[group]) assert.deepEqual(Object.keys(world.sprites[group]), Object.keys(world[group]));
    for (const sequence of Object.values(world.sprites[group])) {
      assert.ok(sequence.length > 0);
      assert.ok(
        sequence.every((frame) => Number.isInteger(frame) && frame >= 0 && frame < (width * height) / 256),
      );
    }
  }
  assert.notDeepEqual(world.sprites.monsters[109], world.sprites.npcs[109]);
  assert.equal(world.objects[0], "Door");
  assert.equal(world.objects[112], "Altar of Power");
  assert.equal(world.objects[113], "Inactive Altar of Power");
  assert.equal(world.sprites.objects[112].length, 8);
  assert.equal(new Set(world.sprites.objects[112]).size, 4);
  assert.equal(world.sprites.objects[113].length, 1);
  assert.ok(!world.sprites.objects[112].includes(world.sprites.objects[113][0]));
  assert.equal(world.objects[177], "Table");
  assert.equal(new Set([176, 177, 178].map(id => world.sprites.objects[id][0])).size, 3);
  assert.equal(world.sprites.objects[37].length, 2);
  for (const id of [26, 27, 30, 31]) assert.equal(world.sprites.objects[id].length, 4);
  assert.equal(Object.keys(world.sprites.players).length, 16);
  assert.equal(world.overrideNames[57], "Rune Warrior");
  assert.equal(world.overrideNames[73], "Hells Warden");
  assert.equal(world.types.Orc, "Humanoid");
  assert.equal(world.types.Venomdrake, "Poison Beast");
});

// All binary fixtures are generated here. No player files are needed.
function record(kind, bytes = Buffer.alloc(0)) {
  const header = Buffer.alloc(5);
  header[0] = kind;
  header.writeUInt32LE(bytes.length, 1);
  return Buffer.concat([header, bytes]);
}
function time(t) {
  const data = Buffer.alloc(4);
  data.writeUInt32LE(t);
  return record(1, data);
}
function state(hp = 200, shield = 0, x = 30, y = 60, override = 0, type = 0x0301, max = 200, base = 4, id = 1) {
  const data = Buffer.alloc(52);
  data.writeUInt16BE(type, 2);
  data.writeUInt16LE(id, 34);
  data[36] = override;
  data[37] = 8;
  data.writeUInt16LE(base, 38);
  data.writeUInt16LE(x, 40);
  data.writeUInt16LE(y, 42);
  data.writeUInt16LE(max, 46);
  data.writeUInt16LE(hp, 48);
  data.writeUInt16LE(shield, 50);
  return record(3, data);
}
function log(code, text) {
  return record(15, Buffer.concat([Buffer.from([code]), Buffer.from(text)]));
}
function recording(records, version = 2, size) {
  const body = Buffer.concat(records);
  const header = Buffer.alloc(12);
  header.write("PRRP");
  header.writeUInt32LE(version, 4);
  header.writeUInt32LE(size ?? body.length, 8);
  return new File([header, deflateSync(body)], "test.rpl");
}

test("world objects have independent slots, exact tiles, exits and reuse including door type zero", async () => {
  function scenery(slot, kind, x, y) {
    const bytes = Buffer.alloc(kind == null ? 8 : 16);
    bytes.writeUInt16BE(kind == null ? 0x0702 : 0x0701, 2);
    bytes.writeUInt16LE(slot, 4);
    if (kind != null) {
      bytes.writeUInt16LE(kind, 8);
      bytes.writeUInt16LE(x, 10);
      bytes.writeUInt16LE(y, 12);
      bytes.writeUInt16LE(1, 14);
    }
    return record(3, bytes);
  }
  const clip = await reader.parse(recording([
    state(), scenery(1, 0, 16, 46), scenery(2, 177, 36, 60),
    scenery(3, 68, 8192, 100), scenery(4, 68, 10, 4096),
    time(300), scenery(1), time(400), scenery(1, 26, 44, 74), time(500), record(9),
  ]));
  assert.deepEqual(JSON.parse(JSON.stringify(clip.parts[0].events)), [
    { time: 0, id: "O1", fields: { object: true, kind: 0, x: 16, y: 46, name: "Door" } },
    { time: 0, id: "O2", fields: { object: true, kind: 177, x: 36, y: 60, name: "Table" } },
    { time: 300, id: "O1", fields: null },
    { time: 400, id: "O1", fields: { object: true, kind: 26, x: 44, y: 74, name: "Large Portal" } },
  ]);
  assert.equal(clip.pickups.length + clip.kills.length, 0);
});

test("portal jumps split the route and noncombat rates have no denominator", async () => {
  const { entry, exit, from, to } = world.portals[0];
  const step = Buffer.alloc(10);
  step.writeUInt16BE(0x0303, 2);
  step.writeUInt16LE(exit.x, 4);
  step.writeUInt16LE(exit.y, 6);
  step.writeUInt16LE(1, 8);
  const clip = await reader.parse(
    recording([
      state(200, 0, entry.x, entry.y),
      record(99),
      time(200),
      record(3, step),
      time(1000),
      record(9),
    ]),
  );
  assert.equal(clip.parts.length, 2);
  assert.equal(reader.lastAt(clip.parts, 199).name, from);
  assert.equal(reader.lastAt(clip.parts, 200).name, to);
  assert.equal(reader.summarize(clip).critRate, null);
  assert.equal(reader.summarize(clip).missRate, null);
});

test("combat totals exclude duplicate events and pair logged damage with HP and shield changes", async () => {
  const clip = await reader.parse(
    recording([
      state(200, 10),
      time(100),
      log(5, "Orc: Miss"),
      time(200),
      log(5, "Orc: 30"),
      time(220),
      state(180),
      time(500),
      record(14, Buffer.from("Orc: 60")),
      log(2, "@13Orc: 60 (Cold)"),
      log(0, "Critical: +12"),
      log(0, "Lifesteal: +15"),
      time(520),
      state(190),
      log(0, "+ 1,050 Gold"),
      log(0, "+ Boots"),
      time(2000),
      record(9),
    ]),
  );
  const stats = reader.summarize(clip);
  assert.equal(clip.hitSum, 60);
  assert.equal(clip.hurtSum, 30);
  assert.equal(clip.gold, 1050);
  assert.equal(stats.items, 1);
  assert.equal(stats.itemPickups[0].item.name, "Boots");
  assert.equal(stats.itemPickups[0].drop, undefined);
  assert.equal(clip.kills.length, 0);
  assert.equal(stats.dps, 30);
  assert.equal(stats.critRate, 100);
  assert.equal(stats.missRate, 50);
  assert.equal(stats.absorbed, 10);
  assert.equal(stats.hpDamage, 20);
  assert.equal(stats.heals.get("Lifesteal").amount, 15);
  assert.equal(stats.recovered, 10);
  assert.equal(clip.low.time, 220);
  assert.equal(reader.lastAt(clip.logs, 520).txt, "+ Boots");
});

test("timed effects, reductions and respawns stay separate from direct damage and healing", async () => {
  const run = await reader.parse(recording([
    state(200, 40),
    time(100), state(200, 30), log(5, "Orc: 70 (Cold)"), log(0, "Parry: -80%"),
    time(120), state(160),
    time(250), log(2, "Orc: Miss"), log(0, "Disease: 60"), log(0, "Crimson Feast: 10"),
    time(270), state(100),
    time(280), log(0, "Vampirism: 25"), time(300), state(125),
    time(900), log(5, "Orc: 200"), time(920), log(5, "You were slain by Orc"), state(175),
    time(950), state(190), time(1000), log(5, "You died"), state(0),
    time(1060), state(200), time(1600), record(9),
  ]));
  const m = reader.summarize(run);
  assert.equal(run.deaths.length, 2);
  assert.equal(run.hurtSum, 270);
  assert.equal(m.absorbed, 30);
  assert.equal(m.hpDamage, 40);
  assert.equal(m.matched, 1);
  assert.equal(run.attacks.at(-1).seek, 900);
  assert.equal(m.tickDamage, 60);
  assert.equal(m.tickHP, 60);
  assert.equal(m.statuses.get("Disease").count, 1);
  assert.equal(m.heals.get("Vampirism").amount, 25);
  assert.equal(m.heals.get("Crimson Feast").amount, 10);
  assert.equal(m.effects.get("Parry").max, 80);
  assert.equal(m.recovered, 40);
  assert.equal(m.accuracy, 0);
  assert.equal(m.misses, 0);
  assert.equal(m.missed, 1);
  assert.equal(m.combatDps, null);
  const selected = reader.selectOpponents(run, new Set(["Orc"]));
  assert.equal(selected.metrics.effects.size, 1);
  assert.equal(selected.metrics.heals.size, 0);
  assert.equal(selected.metrics.tickDamage, 0);
  assert.equal(selected.metrics.hpDamage, 40);
});

test("offense separates run DPS, combat time, hits, crits and percentage lows", async () => {
  const run = await reader.parse(recording([
    state(200), time(200), log(2, "Orc: 100 (Cold)"), log(0, "Vampirism: 12"), log(0, "Critical: +30"),
    log(0, "Flame Buffet: +75"), log(0, "Overshield: +20"),
    time(1200), log(5, "Orc: Miss"), time(2200), log(2, "Orc: 40 (Fire)"),
    time(3000), log(5, "You died"), state(120), time(4000), log(2, "Orc: 30"),
    time(5000), log(2, "Orc: Miss"),
    time(6300), state(80, 0, 30, 60, 0, 0x0301, 80),
    time(13000), log(2, "Orc: 10"), time(14000), record(9),
  ]));
  const m = reader.summarize(run);
  assert.equal(run.low.time, 3000);
  assert.equal(m.activeMs, 3000);
  assert.equal(m.activeDamage, 170);
  assert.equal(m.combatDps, 170 / 3);
  assert.equal(m.dps, 180 / 14);
  assert.equal(m.accuracy, 80);
  assert.equal(m.missRate, 100);
  assert.equal(m.meanHit, 80 / 3);
  assert.equal(m.meanCrit, 100);
  assert.equal(m.biggest.value, 100);
  assert.equal(m.elements.get("Cold").dealt, 100);
  assert.equal(m.elements.get("Fire").dealt, 40);
  assert.equal(m.effects.get("Overshield").amount, 20);
  assert.equal(m.effects.get("Flame Buffet").amount, 75);
});

test("bag quantities and equipped items follow the latest snapshot at the playhead", async () => {
  function bag(qty) {
    const data = Buffer.alloc(74);
    data.set([1, 72]);
    data.writeUInt16LE(5, 12);
    data.writeUInt16LE(20, 14);
    data.writeUInt16LE(3, 16);
    data.writeUInt16LE(qty, 26);
    return record(16, data);
  }
  function weapon(id) {
    const data = Buffer.alloc(77);
    data.set([0, 0, 1, 72, 0]);
    data.writeUInt16LE(id, 15);
    data.writeUInt16LE(id === 35 ? 3 : 1, 17);
    data.writeUInt16LE(1, 19);
    return record(10, data);
  }
  const clip = await reader.parse(
    recording([state(), bag(257), weapon(10), time(900), bag(256), weapon(35), record(9)]),
  );
  assert.equal(reader.lastAt(clip.bags, 899).rows[0].qty, 257);
  assert.equal(reader.lastAt(clip.bags, 900).rows[0].qty, 256);
  assert.equal(clip.bags[0].rows[0].name, "Magical Healing Potion");
  assert.equal(reader.lastAt(clip.gears, 900).rows[0].name, "Cosmic Flail");
  assert.equal(reader.lastAt(clip.gears, 0).rows[0].name, "Broad Sword");
});

test("a pouch and stacked imbuements resolve by template and effect, independently of quantity", async () => {
  const rows = [
    [4, 21, 8, 1, 0, null],
    [3, 20, 75, 710, 12, "Alchemist (Tier 1)"],
    [3, 20, 75, 25, 22, "Frozen Heart (Tier 1)"],
    [3, 20, 75, 30, 13, "Knowledge (Tier 1)"],
    [3, 20, 75, 805, 41, "Demonsbane (Tier 1)"],
    [3, 20, 75, 150, 3, "Rejuvenation (Tier 1)"],
    [3, 20, 75, 710, 258, "Bloodthirster (Tier 2)"],
    [3, 20, 75, 25, 65535, "Unknown perk (65535)"],
  ];
  const bag = Buffer.alloc(2 + 72 * rows.length);
  bag.set([rows.length, 72]);
  rows.forEach(([type, family, id, qty, effect], i) => {
    const start = 2 + i * 72;
    bag.writeUInt16LE(id, start + 10);
    bag.writeUInt16LE(family, start + 12);
    bag.writeUInt16LE(type, start + 14);
    bag.writeUInt16LE(qty, start + 24);
    bag.writeUInt16LE(effect, start + 46);
  });
  const run = await reader.parse(recording([state(), record(16, bag), time(500), record(9)]));
  const items = run.bags[0].rows;
  assert.equal(items[0].name, "Collector's Pouch");
  assert.ok(items[0].img);
  rows.forEach((row, i) => {
    assert.equal(items[i].qty, row[3]);
    assert.equal(items[i].imbuement ?? null, row[5]);
  });
});

test("the fictional example pairs kills with nearby removals and drops", () => {
  const clip = reader.sample();
  const stats = reader.summarize(clip);
  assert.equal(clip.kills.length, 2);
  assert.equal(clip.hitSum, 370);
  assert.equal(stats.enemies.get("Orc Warrior").kills, 1);
  assert.equal(stats.hpDamage, 50);
  assert.equal(stats.absorbed, 20);
  assert.equal(stats.recovered, 28);
  assert.equal(stats.goldRate, 10800);
  assert.deepEqual(Array.from(stats.itemPickups, ({ item, drop }) => [item.name, drop.playerSource || drop.source]), [
    ["Magical Healing Potion", "Player 2"],
    ["Greater Cure Potion", "Unknown Player"],
    ["Broad Sword", "Orc Warrior"],
  ]);
});

function packet(type, size, ...fields) {
  const data = Buffer.alloc(size);
  data.writeUInt16BE(type, 2);
  for (const [offset, value] of fields) data.writeUInt16LE(value, offset);
  return record(3, data);
}
const move = (id, x, y) => packet(0x0303, 10, [4, x], [6, y], [8, id]);
const potion = (id, x, y) => packet(0x0c01, 76, [12, id], [14, 5], [16, 20], [18, 3], [22, x], [24, y]);
const orc = (id, x, y) => packet(0x0401, 24, [4, id], [6, x], [8, y], [20, 109]);
const vanish = (id) => packet(0x0402, 6, [4, id]);
const drops = (part) => Array.from(part.events, (e) => e.fields).filter((f) => f?.ground);

function namedState(packet, name, tag = "") {
  packet.write(name, 5 + 4);
  packet.write(tag, 5 + 29);
  return packet;
}

test("local guild tags stay separate from names, combat keys and anonymous players", async () => {
  const name = "A".repeat(25);
  const visitor = (name, tag) => namedState(state(100, 0, 32, 60, 0, 0x0301, 200, 4, 7), name, tag);
  const run = await reader.parse(recording([
    namedState(state(), "Test Player", "HQ"), visitor(name, "TEAM"),
    time(100), log(5, name + ": 200"), time(120), log(5, "You were slain by " + name),
    time(200), visitor("Another", ""), time(300), visitor("Third", "<!>"),
    time(400), packet(0x0302, 6, [4, 7]), time(500), visitor("", "ABC"), time(600), record(9),
  ]));
  const players = run.parts[0].events.filter(e => e.fields?.player).map(e => e.fields);
  assert.equal(reader.playerLabel(run.localPlayer), "HQ Test Player");
  assert.deepEqual(Array.from(players, reader.playerLabel), ["TEAM " + name, "Another", "Third", "Player 5"]);
  assert.equal(players[0].name, name);
  assert.equal(run.attacks[0].who, name);
  assert.equal(reader.opponentLabel(run, name), "TEAM " + name);
  assert.equal(run.deaths[0].txt, "You were slain by TEAM " + name);
  assert.equal(reader.selectOpponents(run, new Set([name])).hurtSum, 200);
});

test("a changed tag updates the map without splitting an opponent or guessing a combat label", async () => {
  const visitor = tag => namedState(state(100, 0, 32, 60, 0, 0x0306, 200, 4, 7), "Visitor", tag);
  const run = await reader.parse(recording([
    state(), visitor("ABC"), time(100), visitor("XYZ"), time(200), visitor(""), time(300), record(9),
  ]));
  const events = run.parts[0].events;
  assert.deepEqual(Array.from(events, e => [e.id, reader.playerLabel(e.fields)]),
    [["U2", "ABC Visitor"], ["U2", "XYZ Visitor"], ["U2", "Visitor"]]);
  assert.equal(reader.opponentLabel(run, "Visitor"), "Visitor");
});

test("nearby players retain looks on movement, skip placeholder health and retire reused slots", async () => {
  function other(name, avatar, base, hp, max, type = 0x0301) {
    return namedState(state(hp, 12, 32, 60, avatar, type, max, base, 7), name, "TAG");
  }
  const run = await reader.parse(recording([
    state(), other("Visitor", 24, 8, 1, 1),
    time(100), other("Visitor", 24, 8, 1912, 3038),
    time(200), move(7, 33, 60), potion(1, 33, 60),
    time(300), other("Visitor", 0, 8, 1800, 3038, 0x0306),
    time(400), packet(0x0302, 8, [4, 7]), move(7, 33, 60), potion(2, 33, 60),
    time(500), other("Another", 0, 4, 1, 1),
    time(600), other("Third", 250, 500, 50, 30),
    time(700), packet(0x0302, 6, [4, 7]), time(800), record(9),
  ]));
  const events = run.parts[0].events.filter(e => e.id.startsWith("U"));
  assert.deepEqual(Array.from(events, e => [e.time, e.id, !!e.fields]), [
    [0, "U2", true], [100, "U2", true], [200, "U2", true], [300, "U2", true], [400, "U2", false],
    [500, "U3", true], [600, "U3", false], [600, "U4", true], [700, "U4", false],
  ]);
  const first = events[0].fields;
  assert.equal(first.name, "Visitor");
  assert.equal(first.guildTag, "TAG");
  assert.equal(first.health, undefined);
  assert.equal(first.look.race, "Orc");
  assert.equal(first.look.gender, "Male");
  assert.equal(first.look.name, "Male Warrior");
  assert.deepEqual(first.look.frames, world.sprites.overrides[24]);
  assert.deepEqual({ ...events[1].fields.health }, { hp: 1912, max: 3038, shield: 12 });
  assert.deepEqual({ ...events[2].fields }, { x: 33, y: 60 });
  assert.equal(events[3].fields.look.name, "Orc Male");
  assert.equal(events[5].fields.look.race, "Dark Elf");
  assert.equal(events[5].fields.health, undefined);
  assert.equal(events[7].fields.look.frames, undefined);
  assert.equal(events[7].fields.health, undefined);
  assert.deepEqual(drops(run.parts[0]).map(d => d.playerSource), ["TAG Visitor", undefined]);
  assert.equal(run.appearances.length, 1);
  assert.equal(run.health.length, 1);
});

test("player estimates use the nearest eligible player at first appearance, even when packets arrive out of order", async () => {
  const other = state(100, 0, 32, 60, 73, 0x0301, 200, 4, 2);
  const run = await reader.parse(recording([
    other, state(), time(100), potion(1, 31, 60), other, // Equidistant.
    time(150), potion(2, 30, 60), potion(3, 29, 61), potion(4, 32, 60), potion(5, 34, 60),
    time(200), potion(6, 31, 60), move(2, 31, 60), // Under the second player.
    time(300), move(2, 32, 61), potion(7, 31, 61), // Adjacent beats diagonal.
    time(400), packet(0x0302, 6, [4, 2]), potion(8, 32, 61), potion(6, 31, 60),
    time(500), packet(0x0c0b, 6, [4, 6]), time(600), potion(6, 31, 60), record(9),
  ]));
  const items = drops(run.parts[0]);
  assert.equal(run.parts.length, 1);
  assert.equal(run.count, 1);
  assert.equal(run.health.length, 1);
  assert.equal(run.appearances.length, 1);
  assert.equal(run.parts[0].points[0].x, 30);
  assert.deepEqual(items.map((d) => d.playerSource), [
    "Unknown Player", "Recorded Player", "Recorded Player", "Player 2", undefined,
    "Player 2", "Player 2", undefined, "Player 2", "Recorded Player",
  ]);
  assert.equal(items[5], items[8]); // A refresh keeps the original source.
  assert.ok(items.every((d) => !d.source));
  assert.equal(run.kills.length, 0);
});

test("initial loot and newly revealed tiles cannot be attributed to someone standing next to them", async () => {
  const run = await reader.parse(recording([
    state(), potion(1, 30, 60), time(100), potion(2, 45, 60), move(2, 45, 60), move(1, 31, 60),
    time(120), potion(3, 45, 61), time(300), potion(4, 45, 59), potion(5, 31, 60),
    time(400), move(1, 120, 120), potion(6, 120, 120), time(500), potion(7, 121, 120), record(9),
  ]));
  assert.deepEqual(drops(run.parts[0]).map((d) => d.playerSource), [
    "Unknown Player", "Unknown Player", "Unknown Player", "Player 2", "Recorded Player",
  ]);
  assert.deepEqual(drops(run.parts[1]).map((d) => d.playerSource), ["Unknown Player", "Recorded Player"]);
});

test("only exact, unambiguous recent monster kills take precedence over player proximity", async () => {
  const run = await reader.parse(recording([
    state(), orc(1, 31, 60), time(100), potion(1, 31, 60), // Live monster.
    time(200), log(2, "Orc: 150"), time(210), potion(2, 31, 60), potion(3, 31, 60), vanish(1),
    time(300), orc(2, 30, 60), orc(3, 30, 60), log(2, "Orc: 150"),
    time(310), vanish(2), potion(4, 30, 60), vanish(3), // Two candidates.
    time(400), orc(4, 30, 60), log(2, "Orc: 150"), time(461), vanish(4), potion(5, 30, 60),
    time(500), orc(5, 30, 60), log(2, "Orc: 150"), time(510), vanish(5), potion(6, 31, 60),
    time(600), potion(7, 30, 60), record(9),
  ]));
  const items = drops(run.parts[0]);
  assert.equal(run.kills.length, 1);
  assert.deepEqual(items.map((d) => d.source), [undefined, "Orc", "Orc", undefined, undefined, undefined, undefined]);
  assert.deepEqual(items.map((d) => d.playerSource), [undefined, undefined, undefined, undefined, undefined, undefined, "Recorded Player"]);
});

test("appearance transitions are independent of walks, health caps and duplicate notifications", async () => {
  const clip = await reader.parse(
    recording([
      state(200, 0, 632, 1010, 73),
      time(100),
      state(200, 0, 632, 1010, 0, 0x0306),
      state(200, 0, 632, 1010, 0, 0x0301, 176),
      time(120),
      state(176, 0, 632, 1010, 0, 0x0301, 176),
      time(200),
      state(176, 0, 632, 1010, 73),
      time(300),
      state(170, 0, 632, 1010, 73, 0x0301, 170),
      time(400),
      state(170, 0, 632, 1010, 255),
      record(9),
    ]),
  );
  assert.equal(clip.appearances.length, 4);
  assert.equal(reader.lastAt(clip.appearances, 399).name, "Hells Warden");
  assert.equal(reader.lastAt(clip.appearances, 100).name, "Dark Elf Male");
  assert.equal(reader.lastAt(clip.appearances, 99).override, 73);
  assert.equal(reader.lastAt(clip.appearances, 400).frames, undefined);
  assert.equal(reader.lastAt(clip.health, 100).hp, 176);
  assert.equal(clip.chapters[0].name, "Parian");
  assert.equal(reader.locationAt({ x: 1355, y: 1902 }), "Garnea");
  assert.equal(reader.locationAt({ x: 655, y: 981 }), "Parian");
  assert.equal(reader.locationAt({ x: 656, y: 981 }), null);
});

test("race and gender follow the base portrait even during transformations", async () => {
  for (const [base, race, gender] of [
    [4, "Dark Elf", "Male"],
    [5, "Dark Elf", "Female"],
    [6, "Komodan", "Male"],
    [8, "Orc", "Male"],
    [255, undefined, undefined],
  ]) {
    const player = (appearance) => state(200, 0, 30, 60, appearance, 0x0301, 200, base);
    const run = await reader.parse(
      recording([player(57), time(50), player(30), time(100), player(0), record(9)]),
    );
    assert.equal(run.appearances[0].name, "Rune Warrior");
    assert.equal(run.appearances[1].name, "Male Warrior");
    for (const appearance of run.appearances) {
      assert.equal(appearance.race, race);
      assert.equal(appearance.gender, gender);
    }
  }
});

test("equipment shows catalog innate effects and the recorded additional perk and rolls", async () => {
  function gear(effect) {
    const data = Buffer.alloc(77);
    data.set([0, 0, 1, 72, 13]);
    data.writeUInt16LE(32, 15);
    data.writeUInt16LE(13, 17);
    data.writeUInt16LE(2, 19);
    data.writeUInt16LE(8, 39);
    data.writeUInt16LE(2, 41);
    data.writeUInt16LE(9, 43);
    data.writeUInt16LE(effect, 51);
    return record(10, data);
  }
  const clip = await reader.parse(
    recording([state(), gear(513), time(100), gear(513), time(200), gear(258), record(9)]),
  );
  const shield = clip.gears[0].rows[0];
  assert.equal(shield.name, "Ethereal Shield");
  assert.deepEqual([...shield.rolls], [8, 2, 9]);
  assert.equal(shield.innate, "Vitality (Tier 3)");
  assert.equal(shield.additional, "Lifesteal (Tier 3)");
  assert.equal(clip.gears[2].rows[0].additional, "Bloodthirster (Tier 2)");
  assert.equal(clip.changes.length, 1);
  assert.equal(clip.changes[0].time, 200);
});

function equipped(xp, mask, slot = 0) {
  const data = Buffer.alloc(77);
  data.set([0, 0, 1, 72, slot]);
  data.writeUInt16LE(slot ? 16 : 27, 15);
  data.writeUInt16LE(slot || 1, 17);
  data.writeUInt16LE(slot ? 2 : 1, 19);
  data.writeUInt32LE(mask, 5 + 60);
  data.writeBigUInt64LE(BigInt(xp), 5 + 64);
  return record(10, data);
}

test("item Mastery uses each tenth skill XP threshold, including the exact boundary", async () => {
  const skill = JSON.parse(read("data/player_tables.json")).player_tables[0].skill_exp;
  const rows = [], expected = [];
  for (let rank = 1; rank <= 10; rank++) {
    const xp = skill[rank * 10];
    rows.push(time(rank * 100), equipped(xp - 1, 1), time(rank * 100 + 1), equipped(xp, 1));
    expected.push(rank - 1, rank);
  }
  const clip = await reader.parse(recording([state(), ...rows, time(1200), equipped(2 ** 32, 1), record(9)]));
  assert.deepEqual(Array.from(clip.gears, g => g.rows[0].mastery), [...expected, 10]);
  assert.equal(clip.changes.length, 10);
  assert.equal(clip.changes[4].time, 501);
  assert.equal(clip.changes[4].item, "Rune Sword");
});

test("only unlocked offers or a single chosen keystone travel to the planner", async () => {
  const offers = (1 << 0) | (1 << 4) | (1 << 11);
  const run = await reader.parse(recording([state(), equipped(825790, offers),
    time(100), equipped(1237500, offers), time(200), equipped(1237512, offers),
    time(300), equipped(1237512, 16), time(400), equipped(24966340, 128, 16),
    time(500), equipped(24966340, 3), time(600), equipped(24966340, 2 ** 22), record(9)]));
  const entries = run.gears.map(g => reader.plannerEquipment(reader.gearPayload(g.rows))[0]);
  assert.equal(entries[0].mastery, 4);
  assert.equal(entries[0].offerMask, 0);
  assert.equal(entries[1].keystone, "");
  assert.deepEqual([...reader.keystones(entries[1].offerMask)], ["Elemental Offense", "Hemorrhaging", "Regeneration"]);
  assert.equal(run.gears[1].rows, run.gears[2].rows);
  assert.equal(entries[3].keystone, "Hemorrhaging");
  assert.equal(entries[4].name, "Bottled Fire");
  assert.equal(entries[4].mastery, 9);
  assert.equal(entries[4].keystone, "Vampiric");
  assert.equal(entries[5].keystone, "");
  assert.equal(entries[6].keystone, "");
  runInNewContext(read("js/build-mastery.js"), { window });
  const names = Array.from({ length: 22 }, (_, i) => reader.keystones(2 ** i)[0]);
  assert.deepEqual(names.sort(), [...window.BuildMastery.effects.keys()].sort());
  for (const [level, mask] of [[4, 1], [11, 0], [6, 3], [6, 2 ** 22], [7, "8"], [5.5, 0], [5, -1]]) {
    assert.throws(() => reader.plannerEquipment([[0, 1, 1, 27, 4, 0, 0, 0, 0, level, mask]]), reader.ReplayError);
  }
});

test("planner handoff carries only numeric equipment and rejects partial or invalid sets", () => {
  const payload = reader.gearPayload(reader.sample().gears[0].rows);
  assert.ok(payload.every((row) => row.length === 11 && row.every(Number.isInteger)));
  const [weapon, shield] = reader.plannerEquipment(JSON.parse(JSON.stringify(payload)));
  assert.equal(weapon.id, 635);
  assert.equal(weapon.kind, "weapon");
  assert.equal(shield.id, 432);
  assert.equal(shield.kind, "armor");
  assert.equal(shield.name, "Ethereal Shield");
  assert.equal(shield.extraPerkName, "Lifesteal");
  assert.equal(shield.extraPerkTier, 1);
  assert.deepEqual([shield.bonusStr, shield.bonusDex, shield.bonusCon], [1, 1, 4]);
  const invalid = [
    [], [payload[0], payload[0]], [payload[0], [13, 2, 13, 32]],
    [[11, 2, 13, 32, 2, 2, 3, 4, 1]], [[0, 1, 3, 35, 4, 2, 3, 4, 65535]],
    [[0, 1, 3, 35, 4, 2, 3, "4", 1]], [[0, 3, 20, 75, 4, 2, 3, 4, 1]],
  ];
  for (const set of invalid) assert.throws(() => reader.plannerEquipment(set), reader.ReplayError);
});

test("item history reconciles batched logs, stack gains and distinct rolls without counting gear moves", async () => {
  function item(type, family, id, qty, perk = 0, rarity = 0) {
    const row = Buffer.alloc(72);
    for (const [offset, value] of [[10, id], [12, family], [14, type], [24, qty], [32, rarity], [46, perk]])
      row.writeUInt16LE(value, offset);
    return row;
  }
  const bag = (...rows) => record(16, Buffer.concat([Buffer.from([rows.length, 72]), ...rows]));
  function ground(id, row) {
    const data = Buffer.alloc(row ? 76 : 6);
    data.writeUInt16BE(row ? 0x0c01 : 0x0c0b, 2);
    if (row) row.copy(data, 4);
    data.writeUInt16LE(id, row ? 12 : 4);
    return record(3, data);
  }
  const sword = item(1, 1, 10, 1);
  const rare = item(1, 1, 10, 1, 513, 4);
  const alchemist = item(3, 20, 75, 10, 12);
  const frost = (qty) => item(3, 20, 75, qty, 22);
  const spear = item(1, 4, 3, 1);
  const run = await reader.parse(recording([
    state(), bag(sword, alchemist, frost(25)), ground(1, rare), ground(2, frost(4)), ground(3, spear),
    time(50), ground(3), // A disappearing item with no gain.
    time(100), ground(1), bag(sword, alchemist, frost(25), rare),
    time(400), ground(2), bag(sword, alchemist, frost(25), rare), bag(sword, alchemist, frost(29), rare),
    time(800), bag(sword, alchemist, frost(29), rare, spear), // Backpack change alone.
    time(1530), log(0, "+ Tattered Imbuement"), log(0, "+ Ascendant Broad Sword"),
    time(1600), ground(4, sword), time(1700), ground(4), bag(sword, alchemist, frost(29), rare, spear, sword),
    time(1800), log(0, "+ Broad Sword"), log(0, "+ Broad Sword"), log(0, "+ 15 Gold"),
    time(2000), record(9),
  ]));
  const { items, itemPickups, goldRate } = reader.summarize(run);
  assert.equal(items, 4);
  assert.deepEqual(Array.from(itemPickups, (p) => p.time), [100, 400, 1700, 1800]);
  assert.equal(itemPickups[0].item.additional, "Lifesteal (Tier 3)");
  assert.equal(itemPickups[1].item.imbuement, "Frozen Heart (Tier 1)");
  assert.equal(itemPickups[1].qty, 4);
  assert.equal(itemPickups[2].item.rarity, 0);
  assert.equal(itemPickups[3].drop, undefined);
  assert.equal(goldRate, 27000);
  assert.equal(analysis.windowed(run, { from: 1500, to: 1550 }).metrics.items, 0);
  assert.equal(analysis.windowed(run, { from: 1600, to: 1800 }).metrics.items, 2);
});

test("gold follows unique ground removals and bag changes, including recycled IDs and pooled logs", async () => {
  function bag(qty) {
    const data = Buffer.alloc(74);
    data.set([1, 72]);
    data.writeUInt16LE(20, 14);
    data.writeUInt16LE(3, 16);
    data.writeUInt16LE(qty, 26);
    return record(16, data);
  }
  function pile(id, remove = false) {
    const data = Buffer.alloc(remove ? 6 : 76);
    data.writeUInt16BE(remove ? 0x0c0b : 0x0c01, 2);
    data.writeUInt16LE(id, remove ? 4 : 12);
    if (!remove) {
      data.writeUInt16LE(20, 16);
      data.writeUInt16LE(3, 18);
      data.writeUInt16LE(1, 28);
    }
    return record(3, data);
  }
  const clip = await reader.parse(
    recording([
      state(),
      bag(50),
      pile(1),
      pile(2),
      time(100),
      pile(1, true),
      bag(227),
      time(200),
      bag(376),
      pile(2, true),
      time(300),
      log(0, "+ 326 Gold"),
      time(400),
      pile(1),
      pile(3),
      time(500),
      pile(1, true),
      pile(3, true),
      bag(776),
      time(600),
      pile(4),
      record(9),
    ]),
  );
  const piles = clip.parts[0].events.filter((e) => e.fields?.ground);
  assert.deepEqual(
    Array.from(piles, (e) => e.fields.gold),
    [177, 149, undefined, undefined, undefined],
  );
  assert.equal(clip.pickups.length, 2);
  assert.equal(clip.gold, 326);
  assert.equal(reader.summarize(clip).itemPickups.length, 0);
});

test("multi-select scopes combat, matched healing and likely drops without changing the overall report", () => {
  const run = reader.sample();
  const orc = reader.selectOpponents(run, new Set(["Orc"]));
  assert.equal(orc.hitSum, 130);
  assert.equal(orc.hurtSum, 25);
  assert.equal(orc.metrics.dps, 130 / 30);
  assert.equal(orc.metrics.critRate, 100);
  assert.equal(orc.metrics.hpDamage, 25);
  assert.equal(orc.metrics.recovered, null);
  assert.equal(orc.metrics.heals.get("Lifesteal").amount, 12);
  assert.equal(orc.gold, 90);
  assert.equal(orc.metrics.goldRate, 10800);
  assert.equal(orc.metrics.items, 0);
  assert.equal(orc.pickups[0].drop.gold, 90);
  const warrior = reader.selectOpponents(run, new Set(["Orc Warrior"]));
  assert.equal(warrior.metrics.absorbed, 20);
  assert.equal(warrior.metrics.items, 1);
  assert.equal(warrior.metrics.itemPickups[0].item.name, "Broad Sword");
  assert.equal(warrior.metrics.itemPickups[0].drop.source, "Orc Warrior");
  assert.equal(warrior.metrics.itemPickups[0].time, 24500);
  assert.equal(warrior.gold, 0);
  const both = reader.selectOpponents(run, new Set(["Orc", "Orc Warrior"]));
  assert.equal(both.hitSum, 370);
  assert.equal(both.kills.length, 2);
  assert.equal(reader.selectOpponents(run, new Set()), run);
  assert.equal(reader.selectOpponents(run, new Set(["Absent"])).metrics.critRate, null);
});

test("analysis windows preserve original event times, include both bounds and seed state", () => {
  const run = reader.sample();
  run.metrics = reader.summarize(run);
  const original = JSON.stringify(run);
  const range = analysis.windowed(run, { from: 14300, to: 17300 });
  assert.equal(range.duration, 3000);
  assert.equal(range.hitSum, 128);
  assert.equal(range.hurtSum, 45);
  assert.equal(range.metrics.dps, 128 / 3);
  assert.equal(range.metrics.biggest.time, 17300);
  assert.equal(range.health[0].time, 14300);
  assert.equal(range.health[0].hp, 487);
  assert.equal(range.low.hp, 462);
  assert.equal(range.metrics.recovered, 0);
  assert.equal(range.metrics.items, 1);
  assert.equal(range.gold, 90);
  assert.equal(range.metrics.goldRate, 108000);
  assert.equal(range.bags.at(-1).time, 15800);
  const filtered = reader.selectOpponents(range, new Set(["Orc Warrior"]));
  assert.equal(filtered.metrics.dps, 128 / 3);
  assert.equal(filtered.metrics.items, 0);
  assert.equal(filtered.gold, 0);
  const idle = analysis.windowed(run, { from: 25000, to: 26000 });
  assert.equal(idle.metrics.dps, 0);
  assert.equal(idle.metrics.combatDps, null);
  assert.equal(idle.low.hp, 478);
  assert.equal(idle.metrics.items, 0);
  assert.equal(analysis.windowed(run, { from: 0, to: run.duration }), run);
  for (const range of [[0, 0], [1, 0], [0, 0.5], [1, NaN], [-1, 1], [0, run.duration + 1]])
    assert.throws(() => analysis.windowed(run, { from: range[0], to: range[1] }), /Invalid analysis window/);
  assert.equal(JSON.stringify(run), original);
});

test("encounters split on death or a gap over five seconds, even with isolated attempts", () => {
  const attacks = [0, 5000, 10001, 10100, 10400].map(time => ({ time, code: 2, value: 25 }));
  const fights = reader.encounters(attacks, [{ time: 10100 }]);
  assert.deepEqual(Array.from(fights, f => [f.first.time, f.last.time, f.damage]),
    [[0, 5000, 50], [10001, 10100, 50], [10400, 10400, 25]]);
});

test("death recap separates incoming damage, recovery and respawn and never invents a killer", async () => {
  const run = await reader.parse(recording([
    state(150, 20), time(50), log(5, "Orc: 40"), time(70), state(130),
    time(500), log(5, "Orc: 30"), time(520), state(100),
    time(600), state(130), time(700), log(2, "Orc: 200"),
    time(810), log(0, "Disease: 50"), time(830), state(80),
    time(10400), log(5, "Orc: 200"), time(10420), log(5, "You were slain by Orc"), state(180),
    time(10500), log(0, "Burning: 195"), time(10520), log(5, "You died"), state(190),
    time(10800), record(9),
  ]));
  const one = analysis.recap(run, run.deaths[0]);
  assert.equal(one.from, 420);
  assert.equal(one.to, 10420);
  assert.equal(one.direct, 230);
  assert.equal(one.timed, 50);
  assert.equal(one.recovered, 30);
  assert.equal(one.before.hp, 80);
  assert.deepEqual(Array.from(one.rows, r => r.time), [500, 600, 810, 10400]);
  const range = analysis.windowed(run, one);
  assert.equal(range.health.at(-1).hp, 80);
  assert.equal(range.metrics.recovered, 30);
  assert.equal(range.deaths.length, 1);
  assert.equal(analysis.sceneTime(run, 10420), 10419);
  assert.equal(analysis.sceneTime(run, 10421), 10421);
  const two = analysis.recap(run, run.deaths[1]);
  assert.equal(two.from, 10421);
  assert.equal(two.recovered, 0);
  assert.equal(two.direct, 0);
  assert.equal(two.timed, 195);
  assert.equal(two.before.hp, 180);
  assert.equal(two.death.txt, "You died");
});

function duelFixture(reverse, distance = 1) {
  const who = reverse ? "Blue" : "Red";
  const pos = { x: reverse ? 30 + distance : 30, y: 60 };
  const other = { x: reverse ? 30 : 30 + distance, y: 60 };
  const attacks = [170, 0, 200, 280, 120].map((value, i) => ({
    who, value, miss: !value, element: value ? "Fire" : undefined,
    time: 1000 + 700 * i + (reverse ? [-186, -180, -175, -192, -184][i] : 0),
    code: (i % 2 === 0) === reverse ? 5 : 2,
  }));
  const events = [{ time: 0, id: "U2", fields: { player: true, name: who, ...other } }];
  return { duration: 5000, snapshot: { start: null }, attacks, deaths: reverse ? [{ time: 3636 }] : [],
    parts: [{ time: 0, points: [{ ...pos, time: 0 }], events }] };
}

test("synced duels pair opposite hits and misses, ignoring unrelated fights and clock jitter", () => {
  const a = duelFixture(false), b = duelFixture(true);
  b.attacks.splice(1, 0, { ...b.attacks[0], who: "Orc", time: 1010 });
  const [duel] = analysis.matchDuels(a, b);
  assert.deepEqual([...duel.names], ["Blue", "Red"]);
  b.opponentLabels = new Map([["Blue", "TEAM Blue"]]);
  const [tagged] = analysis.matchDuels(a, b);
  assert.deepEqual([...tagged.names], ["TEAM Blue", "Red"]);
  assert.deepEqual(tagged.pairs, duel.pairs);
  assert.equal(duel.pairs.length, 5);
  assert.equal(duel.deaths[1].time, 3636);
  assert.equal(duel.pairs[1].x.miss, true);
  for (const pair of duel.pairs) assert.equal(analysis.alignedTime(duel, pair.time), pair.other);
  assert.equal(analysis.alignedTime(duel, 1350), 1167);
  assert.equal(analysis.alignedTime(duel, duel.from), 0);
  assert.ok(analysis.alignedTime(duel, duel.to) <= b.duration);
  assert.equal(analysis.matchDuels(b, a)[0].pairs.length, 5);
});

test("duels require local, visible, nearby players and multiple reciprocal damage matches", () => {
  const a = duelFixture(false), b = duelFixture(true);
  for (const bad of [
    { ...b, shared: { combat: true } }, { ...b, attacks: b.attacks.slice(0, 3) },
    { ...b, attacks: b.attacks.filter(e => e.code === 5) },
    { ...b, attacks: b.attacks.map(e => ({ ...e, element: "Ice" })) },
    { ...b, parts: [{ ...b.parts[0], events: [] }] }, duelFixture(true, 42), a,
  ]) assert.equal(analysis.matchDuels(a, bad).length, 0);
  b.parts[0].events.push({ time: 2000, id: "U2", fields: null });
  assert.equal(analysis.matchDuels(a, b).length, 0);
});

test("ambiguous damage matches are skipped in either direction and separate bouts stay separate", () => {
  const a = duelFixture(false), b = duelFixture(true);
  for (const run of [a, b]) {
    run.snapshot.start = 10000 + (run === a ? 0 : 180);
    run.duration += 10000;
    run.attacks.push(...run.attacks.map(e => ({ ...e, time: e.time + 10000 })));
  }
  a.attacks.splice(1, 0, { ...a.attacks[0], time: a.attacks[0].time + 20 });
  const forward = analysis.matchDuels(a, b), reverse = analysis.matchDuels(b, a);
  assert.deepEqual(Array.from(forward, d => d.pairs.length), [4, 5]);
  assert.deepEqual(Array.from(reverse, d => d.pairs.length), [4, 5]);
  assert.ok(forward[0].to < forward[1].from);
});

test("the reader validates the file type without applying sharing limits", async () => {
  const file = recording([state(), time(100), record(9)]);
  await reader.parse(new File([file], "test.RPL"));
  await assert.rejects(reader.parse(new File([file], "test.rpl.txt")), /Choose a Project Rogue/);
});

test("streamed playback handles large files, split packet headers and long timestamps", async () => {
  // Uncompressed deflate blocks let us cross both former byte limits cheaply.
  const body = Buffer.concat([record(99, Buffer.alloc(16377)), state(),
    record(99, Buffer.alloc(17 * 1024 * 1024)), time(0xffffffff), log(2, "Orc: 15"), record(9)]);
  const header = Buffer.alloc(12);
  header.write("PRRP");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(body.length, 8);
  const file = new File([header, deflateSync(body, {level: 0})], "long.rpl");
  assert.ok(file.size > 8 * 1024 * 1024);
  const run = await reader.parse(file);
  assert.equal(run.duration, 0xffffffff);
  assert.equal(run.health[0].hp, 200);
  assert.equal(run.hitSum, 15);
  assert.equal(run.attacks[0].time, run.duration);
});

test("long routes and busy recordings do not hit record or argument-count limits", async () => {
  const step = Buffer.alloc(10);
  step.writeUInt16BE(0x0303, 2);
  step.writeUInt16LE(31, 4);
  step.writeUInt16LE(60, 6);
  step.writeUInt16LE(1, 8);
  const path = Buffer.concat(Array(180001).fill(record(3, step)));
  const run = await reader.parse(recording([state(), path, time(7200000), record(9)]));
  assert.equal(run.count, 180002);
  assert.deepEqual([...run.parts[0].bounds], [30,31,60,60]);
});

test("unsupported, truncated, nonmonotonic or corrupt files fail safely", async () => {
  const ok = [state(), time(100), record(9)];
  for (const file of [
    new File(["this is unrelated text"], "fake.rpl"),
    recording(ok, 3),
    recording(ok, 2, 16777217),
    recording(ok, 2, 0xffffffff),
    recording([state(), time(55), Buffer.from([9,0,0])]),
    recording([state(), time(55), record(9, Buffer.alloc(20000))]),
    recording(ok, 2, 1),
    recording(ok, 2, 123),
    new File([recording(ok).slice(0, -2)], "short.rpl"),
    recording([state(), time(100)]),
    recording([state(), time(100), time(50), record(9)]),
    recording([time(100), record(9)]),
    recording([state(), record(9)]),
    recording([state(100, 0, 8192), time(100), record(9)]),
    recording([...ok, time(900)]),
  ])
    await assert.rejects(reader.parse(file));
});
