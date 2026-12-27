import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { openDatabase } from "../tools/replay-sharing/sqlite.mjs";
import worker, { handle, cleanup } from "../tools/replay-sharing/worker.mjs";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const catalog = { ...JSON.parse(read("data/replay-world.json")), items: JSON.parse(read("data/replay-items.json")) };
const ctx = { TextDecoder, DecompressionStream };
ctx.window = ctx;
for (const js of ["replay-reader", "replay-format", "replay-copy"]) runInNewContext(read("js/" + js + ".js"), ctx);
const { ReplayReader: reader, ReplayCopy: copy, ReplayFormat: format } = ctx;
reader.setCatalog(catalog);
const encode = (run, opts) => JSON.parse(JSON.stringify(copy.pack(run, catalog, opts)));
const decode = (wire) => copy.unpack(wire, catalog);

test("Gear shares restore the selected keystone and pending offers in the planner", () => {
  const run = reader.sample();
  const wire = encode(run, { gear: true, combat: false });
  assert.equal(wire[0], 4);
  assert.equal(wire[2], format.flags.gear);
  const [weapon, shield] = reader.plannerEquipment(reader.gearPayload(decode(wire).gears[0].rows));
  assert.equal(weapon.mastery, 9);
  assert.equal(weapon.keystone, "Hemorrhaging");
  assert.equal(weapon.offerMask, 0);
  assert.equal(shield.mastery, 7);
  assert.equal(shield.keystone, "");
  assert.deepEqual([...reader.keystones(shield.offerMask)], ["Elemental Offense", "Hemorrhaging", "Regeneration"]);
});

test("Backpack never includes Mastery and Gear omits XP and locked offers", () => {
  const run = reader.sample();
  const bag = encode(run, { bag: true });
  assert.equal(bag[0], 3);
  const weapon = run.gears[0].rows[0];
  Object.assign(weapon, { mastery: 4, keystoneMask: 0 });
  const both = encode(run, { gear: true, bag: true });
  Object.assign(weapon, { xp: 12345678, keystoneMask: 2065 });
  Object.assign(run.bags[0].rows[0], { mastery: 8, keystoneMask: 16 });
  assert.deepEqual(encode(run, { bag: true }), bag);
  assert.deepEqual(encode(run, { bag: true, gear: true }), both);
  const shared = decode(both);
  assert.equal(shared.bags[0].rows[0].mastery, undefined);
  assert.equal(shared.gears[0].rows[0].mastery, 4);
  assert.equal(shared.gears[0].rows[0].keystoneMask, 0);
});

test("clipped Gear starts at the cut and preserves a later keystone selection", () => {
  const run = reader.sample();
  const weapon = run.gears[0].rows[0];
  const snapshot = (time, mastery, keystoneMask) => ({ time, rows: [{ ...weapon, mastery, keystoneMask }] });
  run.gears = [snapshot(0, 4, 0), snapshot(1000, 5, 2065), snapshot(2000, 5, 1 << 11), { time: 3500, rows: [] }];
  const shared = decode(encode(run, { from: 1200, to: 3000, gear: true }));
  assert.equal(shared.gears.length, 2);
  assert.equal(shared.gears[0].time, 0);
  const at = t => reader.plannerEquipment(reader.gearPayload(reader.lastAt(shared.gears, t).rows))[0];
  assert.equal(at(799).offerMask, 2065);
  assert.equal(at(800).keystone, "Regeneration");
  assert.equal(shared.changes[0].time, 800);
});

test("v1–3 gear stays unranked and v4 validates levels, choices and field widths", () => {
  const { START, GEAR, BAG } = format.types;
  const { gear, bag } = format.flags;
  const item = [0, 1, 3, 35, 1, 2, 2, 3, 1, 2];
  const body = (version, fields, type = GEAR, flags = gear) =>
    [version, 100, flags, [[0, START, 10, 20], [0, type, ...fields]]];
  for (const v of [1, 2, 3]) {
    const rows = decode(body(v, item)).gears[0].rows;
    assert.equal(rows[0].mastery, undefined);
    assert.equal(reader.gearPayload(rows)[0].length, 9);
    assert.equal(format.valid(body(v, [...item, 9, 16])), false);
  }
  for (const extra of [[], [5], [11, 0], [4, 16], [6, 3], [7, 15], [7, 2 ** 22], [9, -1], [5.5, 0]]) {
    assert.equal(format.valid(body(4, [...item, ...extra])), false);
  }
  const full = [...item, 10, 1 << 21];
  assert.equal(decode(body(4, full)).gears[0].rows[0].keystoneMask, 1 << 21);
  assert.equal(format.valid(body(4, [])), true);
  assert.equal(format.valid(body(4, [...item, 0, 0])), true);
  assert.equal(format.valid(body(4, full, BAG, bag)), false);
  assert.equal(format.valid(body(4, full, GEAR, bag)), false);
  assert.equal(format.valid(body(4, [65536, ...full.slice(1)])), false);
  assert.equal(format.valid(body(4, Array(8).fill(full).flat())), false);
});

test("default share keeps combat and positions but never transports free text, original dates or inventories", () => {
  const run = reader.sample();
  run.filename = "Secret-Name.rpl";
  run.snapshot.start = 1234567891011;
  run.parts[0].events[0].fields.name = "Private NPC label";
  run.logs.push({ time: 29000, txt: "whisper", code: 0 });
  run.logs.push({ time: 29001, attack: true, code: 5, who: "Secret-Name", value: 2, extra: ["private text"] });
  const wire = encode(run);
  assert.match(JSON.stringify(wire), /^[\d,\[\]]+$/);
  assert.equal(wire[2], format.flags.combat);
  const shared = decode(wire);
  assert.equal(shared.snapshot.start, null);
  assert.equal(shared.parts[0].events[0].fields.name, "");
  assert.equal(shared.attacks.at(-1).who, "Opponent");
  assert.equal(shared.gears.length + shared.bags.length + shared.pickups.length, 0);
  assert.equal(shared.hitSum, 370);
  assert.equal(shared.critN, 1);
  assert.equal(shared.gold, 0);
  assert.equal(shared.kills.length, 2);
  assert.equal(shared.parts[0].points.length, run.parts[0].points.length);
  assert.equal(shared.appearances[0].name, run.appearances[0].name);
  assert.equal(shared.parts[0].events.find(e => e.id === "L1").fields.gold, undefined);
  assert.equal(run.pickups.length, 4);
});

test("all six timed effects remain separate from simultaneous attacks in combat copies", () => {
  const { parts, health, bags, gears, appearances } = reader.sample();
  const names = ["Burning", "Bleeding", "Freezing", "Shocked", "Poison", "Disease"];
  const lines = [{ time: 8000, code: 5, txt: "Opponent: 100" },
    ...names.map(name => ({ time: 8000, code: 0, txt: name + ": 10" }))];
  const run = reader.analyze({ health, bags, gears, appearances, lines }, parts, null, 30000);
  const shared = decode(encode(run));
  for (const replay of [run, shared]) {
    const m = reader.summarize(replay);
    assert.equal(m.tickDamage, 60);
    assert.equal(replay.hurtSum, 100);
    assert.deepEqual([...m.statuses.keys()], names);
  }
  assert.equal(format.effects.indexOf("Burning"), 10);
  assert.equal(format.effects.indexOf("Juggernaut"), 14);
});

test("combat shares round-trip anonymous deaths, reductions and periodic effects without raw text", () => {
  const { parts, health, bags, gears, appearances } = reader.sample();
  const lines = [
    [8200, 5, "Visitor: 25"], [8200, 0, "Parry: -90%"],
    [9000, 2, "Visitor: 15"], [9000, 0, "Critical: +8"], [9000, 0, "Flame Buffet: +50"],
    [9000, 0, "Vampirism: 136"], [9100, 0, "Vampirism: +135"],
    [9150, 0, "(+) Crimson Feast (86)"], [9200, 0, "Crimson Feast: 86"],
    [9400, 5, "Visitor: Miss"], [9400, 0, "Burning: 235"], [9500, 0, "Disease: 130"],
    [9600, 0, "Visitor whispered"], [14310, 5, "You were slain by Visitor"],
  ].map(([time, code, txt]) => ({time, code, txt}));
  const run = reader.analyze({ health, bags, gears, appearances, lines }, parts, null, 30000);
  const original = reader.summarize(run);
  const body = encode(run);
  assert.equal(body[0], 3);
  assert.match(JSON.stringify(body), /^[\d,\[\]]+$/);
  const shared = decode(body), m = reader.summarize(shared);
  assert.equal(shared.deaths.length, 1);
  assert.equal(shared.deaths[0].txt, "You died");
  assert.equal(shared.critN, 1);
  assert.deepEqual(original.effects, m.effects);
  assert.deepEqual(original.statuses, m.statuses);
  assert.equal(m.effects.get("Parry").min, 90);
  assert.equal(m.heals.get("Vampirism").amount, 271);
  assert.equal(m.heals.get("Crimson Feast").count, 1);
  assert.equal(m.tickDamage, 365);
  assert.equal(m.recovered, original.recovered);
  const cut = decode(encode(run, { from: 9100, to: 9400 }));
  assert.equal(cut.deaths.length, 0);
  assert.equal(reader.summarize(cut).heals.get("Vampirism").amount, 135);
  assert.equal(reader.summarize(cut).tickDamage, 235);
  const quiet = decode(encode(run, {combat:false}));
  assert.equal(quiet.lines.length, 0);
  assert.equal(reader.summarize(quiet).recovered, null);
});

test("objects round-trip without Combat, clip at the cut and never carry names or stale slots", () => {
  const { OBJECT, EXIT } = format.types;
  const run = reader.sample();
  run.parts[0].events = [
    {time: 0, id: "O5", fields: {...reader.worldObject(0, 1368, 1906), name: "Private text"}},
    {time: 500, id: "O6", fields: reader.worldObject(37, 1360, 1902)},
    {time: 900, id: "O6", fields: null},
    {time: 1200, id: "O5", fields: null},
    {time: 1300, id: "O5", fields: reader.worldObject(176, 1366, 1900)},
  ];
  const body = encode(run, {from: 900, to: 1400, combat: false});
  assert.equal(body[0], 3);
  assert.equal(body[2], format.flags.clip);
  assert.deepEqual(body[3].filter(r => r[1] === OBJECT || r[1] === EXIT), [
    [0, OBJECT, 5, 1368, 1906, 0], [300, EXIT, OBJECT, 5], [400, OBJECT, 5, 1366, 1900, 176],
  ]);
  const events = decode(body).parts[0].events;
  assert.equal(events[0].fields.name, "Door");
  assert.equal(events[1].fields, null);
  assert.equal(events[2].fields.name, "Table");
  assert.equal(events[2].id, "O5");
  assert.equal(decode(encode(run, {from: 1200, to: 1299})).parts[0].events.length, 0);
});

test("old portal links still play and v3 and later accept bounded numeric scenery records", () => {
  const { START, OBJECT, PORTAL, EXIT } = format.types;
  const body = (v, ...rows) => [v, 100, 0, [[0, START, 10, 20], ...rows]];
  for (const v of [1, 2]) {
    const old = decode(body(v, [0, PORTAL, 1, 12, 21], [100, EXIT, PORTAL, 1]));
    assert.equal(old.parts[0].events[0].fields.portal, true);
    assert.equal(old.parts[0].events[1].id, "P1");
    assert.equal(format.valid(body(v, [0, OBJECT, 1, 12, 21, 0])), false);
    assert.equal(format.valid(body(v, [0, EXIT, OBJECT, 1])), false);
  }
  for (const fields of [[1, 12, 21], [1, 12, 21, 0, 0], [1, 12, 21, "text"], [65536, 1, 1, 0],
    [1, 8192, 0, 0], [1, 0, 4096, 0], [1, 0, 1, 65536]]) {
    assert.equal(format.valid(body(3, [0, OBJECT, ...fields])), false);
  }
  assert.equal(format.valid(body(3, [0, EXIT, OBJECT, 65536])), false);
  assert.equal(format.valid(body(3, [0, EXIT, 10, 5])), false);
  assert.equal(format.valid(body(3, [0, format.types.DEATH])), false);
  assert.equal(format.valid(body(3, [0, format.types.STANDALONE, 7, 100])), false);
});

test("legacy links play without inventing recovery and new combat records require permission", () => {
  const { DEATH, EFFECT, STANDALONE } = format.types;
  const body = (version, flags, ...rows) => [version, 200, flags, [[0, 0, 1, 1], ...rows]];
  const old = decode(body(1, 1, [5, 12, 65536, 11, 0], [5, EFFECT, 0, 3], [5, EFFECT, 7, 10]));
  assert.equal(old.critN, 1);
  assert.equal(reader.summarize(old).heals.get("Vampirism").amount, 10);
  assert.equal(reader.summarize(old).recovered, null);
  const parry = format.effects.indexOf("Parry");
  for (const row of [[5, DEATH], [5, STANDALONE, 7, 50], [5, EFFECT, parry, 90]]) {
    assert.equal(format.valid(body(1, 1, row)), false);
    assert.equal(format.valid(body(2, 6, row)), false);
    assert.equal(format.valid(body(2, 1, row)), true);
  }
  assert.equal(format.valid(body(2, 1, [5, DEATH, 1234])), false);
  assert.equal(format.valid(body(2, 1, [5, EFFECT, parry, 101])), false);
  assert.equal(format.valid(body(2, 1, [5, STANDALONE, 99, 3])), false);
  assert.equal(format.valid(body(2, 1, [5, STANDALONE, 0, "name"])), false);
});

test("independent permissions reproduce equipment, inferred sources, pickup history and gold", () => {
  const run = reader.sample();
  for (const gear of [true, false]) for (const bag of [true, false]) for (const combat of [true, false]) {
    const share = decode(encode(run, { gear, bag, combat }));
    assert.equal(share.gears.length, gear ? 1 : 0);
    assert.equal(share.bags.length, bag ? 5 : 0);
    assert.equal(share.gold, bag ? 90 : 0);
    assert.equal(share.kills.length, combat ? 2 : 0);
    assert.equal(share.attacks.length, combat ? run.attacks.length : 0);
    if (gear) assert.deepEqual(reader.gearPayload(share.gears[0].rows), reader.gearPayload(run.gears[0].rows));
    if (bag) {
      assert.equal(share.pickups.length, 4);
      assert.equal(share.pickups[0].drop.playerSource, "Player 2");
      assert.equal(share.pickups[2].drop.playerSource, "Unknown Player");
      assert.equal(share.pickups[3].drop.source, combat ? "Orc Warrior" : undefined);
      assert.equal(reader.summarize(share).items, 3);
    }
  }
});

test("shared clips keep sprites but omit player names and guild tags even at a mid-encounter cut", () => {
  const run = reader.sample();
  const visitor = run.parts[0].events.find(e => e.id === "U2");
  run.localPlayer = { name: "Recorder", guildTag: "HOME" };
  visitor.fields.name = "Private visitor";
  visitor.fields.guildTag = "TEAM";
  run.opponentLabels = new Map([["Private visitor", "TEAM Private visitor"]]);
  for (const combat of [true, false]) {
    const options = { from: 8200, to: 11000, combat };
    const wire = encode(run, options);
    assert.deepEqual(wire, encode(reader.sample(), options));
    assert.match(JSON.stringify(wire), /^[\d,\[\]]+$/);
    const shared = decode(wire);
    assert.equal(shared.localPlayer, undefined);
    assert.equal(shared.opponentLabels, undefined);
    const events = shared.parts[0].events.filter(e => e.id === "U2");
    assert.equal(events.length, 2);
    assert.equal(events[0].time, 0);
    const fields = events[0].fields;
    assert.equal(fields.name, "Player 2");
    assert.equal(fields.guildTag, undefined);
    assert.equal(reader.playerLabel(fields), "Player 2");
    assert.equal(fields.y, 1896);
    assert.equal(fields.look.name, "Male Warrior");
    assert.equal(fields.look.race, "Orc");
    assert.equal(fields.health?.hp, combat ? 420 : undefined);
    assert.equal(fields.health?.shield, combat ? 30 : undefined);
    assert.equal(events[1].time, 2000);
    assert.equal(events[1].fields, null);
    assert.equal(decode(encode(run, { combat, bag: true })).pickups[0].drop.playerSource, "Player 2");
  }
  const after = decode(encode(run, { from: 10200 }));
  assert.ok(!after.parts[0].events.some(e => e.id === "U2"));
});

test("legacy position-only markers work and malformed or unapproved player details are rejected", () => {
  const body = (extra, flags = 1) => [1, 900, flags, [[0, 0, 10, 10], [0, 5, 2, 11, 10, ...extra]]];
  const old = decode(body([])).parts[0].events[0].fields;
  assert.equal(old.name, "Player 2");
  assert.equal(old.look, undefined);
  assert.equal(old.health, undefined);
  assert.equal(format.valid(body([0, 0], 0)), true);
  assert.equal(format.valid(body([24, 8, 150, 200, 0], 0)), false);
  for (const extra of [[24], [24, 8, 99], [256, 8], [24, 65536], [24, 8, 1, 1, 0],
    [24, 8, 2, 1, 1], [24, 8, 220, 200, 0], [24, 8, 0, 65536, 0], [24, 8, 50, 200, 65536],
    [24, 8, 50, 200, 0, 1], [24, "name"]]) assert.equal(format.valid(body(extra)), false);
});

test("clips rebase timestamps, seed visible actors and health, discard prior movement and future inventory changes", () => {
  const run = reader.sample();
  const wire = encode(run, { from: 17310, to: 21500, bag: true });
  assert.ok(wire[3].every(([time]) => time >= 0 && time <= 4190));
  const share = decode(wire);
  assert.equal(share.shared.clip, true);
  assert.equal(share.duration, 4190);
  assert.equal(share.hitSum, 112);
  assert.equal(share.parts[0].points[0].time, 0);
  assert.equal(share.parts[0].points[0].x, 1371);
  assert.equal(share.parts[0].events.find(e => e.id === "M2").fields.hp, 112);
  assert.equal(reader.lastAt(share.health, 3499).hp, 470);
  assert.equal(reader.lastAt(share.health, 3500).hp, 478);
  assert.equal(share.parts[0].events.find(e => e.id === "L2").time, 3500);
  assert.equal(share.bags.at(-1).rows.some(i => i.name === "Broad Sword"), false);
  assert.equal(share.pickups.length, 1);
  assert.equal(share.kills.length, 1);
  assert.throws(() => encode(run, { from: 120, to: 120 }), reader.ReplayError);
  assert.throws(() => encode(run, { from: -1 }), reader.ReplayError);
  assert.throws(() => encode(run, { to: 30001 }), reader.ReplayError);
});

test("estimates use the uploaded bytes, change with inclusions and clips, and preserve legacy playback", () => {
  const run = reader.sample();
  const sizes = [];
  for (const opts of [{}, { gear: true }, { bag: true }, { combat: false }, { from: 9000, to: 13000 }]) {
    const text = copy.serialize(run, catalog, opts);
    assert.equal(text, JSON.stringify(encode(run, opts)));
    assert.equal(text.length, Buffer.byteLength(text));
    sizes.push(text.length);
  }
  assert.ok(sizes[1] > sizes[0] && sizes[2] > sizes[0] && sizes[3] < sizes[0] && sizes[4] < sizes[0]);
  run.duration = 0xffffffff;
  assert.equal(decode(encode(run)).duration, run.duration);
  assert.equal(decode(encode(run, { from: 100000000, to: 110000000 })).duration, 10000000);
  assert.equal(format.valid([1, 0x100000000, 0, [[0,0,0,0]]]), false);
});

test("busy copies are limited by bytes rather than event, route or inventory counts", () => {
  const run = reader.sample();
  run.duration = 7200000;
  run.parts[0].points = Array.from({length: 30001}, (_, time) => ({time,x:100,y:200}));
  const rows = Array(100).fill(run.bags[0].rows[0]);
  run.bags = Array.from({length: 181}, (_, time) => ({time,rows}));
  const copyText = copy.serialize(run, catalog, {bag:true});
  assert.ok(copyText.length <= format.maxBytes);
  assert.equal(decode(JSON.parse(copyText)).count, 30001);
  const manyPortals = [1, 4000000, 0, Array.from({length: 151}, (_, i) => [i,0,10,10])];
  assert.equal(decode(manyPortals).parts.length, 151);
  run.bags = Array.from({length: 800}, (_, time) => ({time,rows}));
  assert.throws(() => copy.serialize(run, catalog, {bag:true}), /1.75 MiB/);
  assert.ok(copy.serialize(run, catalog, {to: 100,bag:true}).length < format.maxBytes);
});

test("a clip across a portal starts a fresh scene without retaining actors from another section", () => {
  const run = reader.sample();
  run.parts.push({ time: 26000, points: [{time: 26000, x: 50, y: 40}], events: [] });
  const both = decode(encode(run, { from: 20000 }));
  assert.equal(both.parts[1].time, 6000);
  assert.equal(both.parts[1].points[0].time, 6000);
  const last = decode(encode(run, { from: 26000 }));
  assert.equal(last.parts.length, 1);
  assert.equal(last.parts[0].events.length, 0);
  assert.equal(last.parts[0].points[0].x, 50);
});

const origin = "http://127.0.0.1:8787";
const now = 1800000000000;
const day = 86400000;
const path = "/replays";
const listed = { "X-Replay-Visibility": "public", "X-Replay-Title": encodeURIComponent("Garnea · Raid") };
const cookie = response => response.headers.get("Set-Cookie").split(";")[0];
function service() {
  const data = new Map();
  const limit = { limit: () => ({success: true}) };
  const env = {
    VIEWER_ORIGIN: origin, LOCAL_DEMO: true, DB: openDatabase(),
    READS: limit, WRITES: limit,
    REPLAYS: {
      put: (key, body) => data.set(key, {body}),
      get: key => data.get(key),
      delete: keys => [keys].flat().forEach(key => data.delete(key)),
    },
  };
  let session = {};
  const call = (method, url, headers = {}, body, time = now) =>
    handle(new Request(origin + "/api" + url, {method, headers: {Origin: origin, ...session, ...headers}, body}), env, time);
  const login = async (name = "Ranger") => {
    session = {};
    const res = await call("POST", "/auth/demo?as=" + name);
    session.Cookie = cookie(res);
    session["X-Replay-Session"] = (await (await call("GET", "/account")).json()).user.key;
    return session;
  };
  const create = (days = 7, text = JSON.stringify(encode(reader.sample())), headers, time = now) =>
    call("POST", path, { "Content-Type":"application/json", "Content-Length":String(Buffer.byteLength(text)),
      ...(days ? {"X-Replay-Days": String(days)} : {}), ...headers }, text, time);
  const list = async (query = "") => (await (await call("GET", path + "/public" + query)).json()).items;
  const mine = async () => (await (await call("GET", path + "/mine")).json()).items;
  return {call, create, data, env, login, list, mine};
}

test("the service stores exactly the estimated Gear copy and rejects invalid keystone data", async () => {
  const {call, create, env, login, mine} = service();
  delete env.REPLAYS;
  await login();
  const text = copy.serialize(reader.sample(), catalog, { gear: true });
  const res = await create(0, text, listed);
  assert.equal(res.status, 201);
  const { id } = await res.json();
  const raw = await (await call("GET", path + "/" + id, { Cookie: "" })).text();
  assert.equal(raw, text);
  assert.equal((await mine())[0].bytes, Buffer.byteLength(text));
  const wire = JSON.parse(raw);
  assert.equal(decode(wire).gears[0].rows[1].keystoneMask, 2065);
  const gear = wire[3].find(row => row[1] === format.types.GEAR);
  gear[gear.length - 1] = 3;
  assert.equal((await create(7, JSON.stringify(wire))).status, 400);
});

test("guests can watch unlisted links but uploads, lists and edits require the right account", async () => {
  const {call, create, data, login, list, mine} = service();
  assert.equal((await create()).status, 401);
  assert.equal((await call("GET", path + "/mine")).status, 401);
  const first = await login();
  const res = await create();
  assert.equal(res.status, 201);
  const {id, secret} = await res.json();
  assert.match(id, /^[0-9a-f]{32}$/);
  assert.equal(secret, undefined);
  const url = path + "/" + id;
  assert.equal((await mine()).length, 1);
  assert.deepEqual(await list(), []);
  assert.equal((await call("POST", "/logout")).status, 200);
  const get = await call("GET", url, { Cookie: "" });
  assert.match(get.headers.get("Cache-Control"), /no-store/);
  assert.deepEqual(await get.json(), encode(reader.sample()));
  assert.equal((await call("DELETE", url, first)).status, 401);
  await login("Mage");
  assert.deepEqual(await mine(), []);
  assert.equal((await call("DELETE", url)).status, 404);
  assert.equal((await call("PATCH", url, listed)).status, 404);
  assert.equal((await create(7, undefined, {"X-Replay-Session":first["X-Replay-Session"]})).status, 401);
  await login();
  assert.equal((await mine())[0].id, id);
  assert.equal((await call("DELETE", url)).status, 200);
  assert.equal((await call("GET", url)).status, 404);
  assert.equal(data.size, 0);
});

test("D1 stores the filtered copy atomically, omits it from listings and removes it with the owner", async () => {
  const {call, create, env, login, list, mine} = service();
  delete env.REPLAYS;
  const session = await login();
  const text = JSON.stringify(encode(reader.sample()));
  const link = await (await create(0, text, listed)).json();
  const url = path + "/" + link.id;
  const record = () => env.DB.prepare("SELECT payload,ready FROM replays WHERE id=?").bind(link.id).first();
  assert.equal(record().payload, text);
  assert.equal(record().ready, 1);
  assert.equal((await list())[0].payload, undefined);
  assert.equal((await mine())[0].payload, undefined);
  assert.equal(await (await call("GET", url, { Cookie: "" })).text(), text);
  await login("Mage");
  assert.equal((await call("DELETE", url)).status, 404);
  assert.equal((await call("PATCH", url, {"X-Replay-Days":"1"})).status, 404);
  assert.equal((await call("DELETE", "/account", session)).status, 200);
  assert.equal(record(), null);
  assert.equal((await call("GET", url)).status, 404);
});

test("a library over 25 uploads paginates with account-wide storage and excludes expired links", async () => {
  const {call, create, env, login} = service();
  delete env.REPLAYS;
  await login();
  const sample = copy.serialize(reader.sample(), catalog);
  for (let i = 0; i < 26; i++) assert.equal((await create(0, sample, listed, now + i * day / 8)).status, 201);
  const end = now + 4 * day;
  const {id} = await (await create(1, undefined, {}, end)).json();
  const page = async (n, time = end) => (await call("GET", path + "/mine?page=" + n, {}, undefined, time)).json();
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const result = await page(i);
    assert.equal(result.count, 27);
    assert.equal(result.used, sample.length * 27);
    assert.equal(result.storage, 16 * 1048576);
    assert.equal(result.more, i < 3);
    for (const item of result.items) seen.add(item.id);
  }
  assert.equal(seen.size, 27);
  assert.equal((await page(0, end + day)).used, sample.length * 26);
  assert.equal((await call("GET", path + "/mine?page=-1")).status, 400);
  assert.equal((await call("GET", path + "/" + id, {}, undefined, end + day)).status, 410);
  await cleanup(env, end + day);
  assert.equal((await call("GET", path + "/" + id)).status, 404);
  assert.equal((await page(0, end + day)).count, 26);
  assert.equal((await create(7, undefined, {}, end + day)).status, 201);
});

test("rolling limits follow the account across sessions, types of link and deletion", async () => {
  const {call, create, env, login} = service();
  delete env.REPLAYS;
  await login();
  const { id } = await (await create(0, undefined, listed)).json();
  await call("PATCH", path + "/" + id, {"X-Replay-Days":"1"});
  await call("DELETE", path + "/" + id);
  await login();
  const concurrent = await Promise.all([create(), create(), create()]);
  assert.deepEqual(concurrent.map(r => r.status).sort(), [201, 201, 429]);
  const minute = concurrent.find(r => r.status === 429);
  assert.equal(minute.headers.get("Retry-After"), "60");
  assert.equal((await minute.json()).limit, "minute");
  await login("Mage");
  assert.equal((await create()).status, 201);
  await login();
  const uploadAt = elapsed => create(0, undefined, listed, now + elapsed);
  assert.equal((await uploadAt(59999)).status, 429);
  for (let i = 1; i <= 7; i++) assert.equal((await uploadAt(i * 60000)).status, 201);
  const denied = await uploadAt(day - 1);
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get("Retry-After"), "1");
  assert.deepEqual(await denied.json(), { limit: "day", retryAt: now + day });
  assert.equal((await uploadAt(day)).status, 201);
  await cleanup(env, now + day);
  assert.equal(env.DB.prepare("SELECT count(*) AS n FROM deleted_uploads").bind().first().n, 0);
});

function inventoryCopy(bytes) {
  // Fill a valid copy with inventory rows, varying the last few digits for exact size.
  const wire = [1, 7200000, format.flags.bag, [[0, 0, 0, 0]]];
  const row = [1, format.types.BAG, ...Array(2500).fill(65535)];
  const rowBytes = JSON.stringify(row).length + 1;
  let left = bytes - JSON.stringify(wire).length;
  while (left > rowBytes) { wire[3].push(row); left -= rowBytes; }
  const fields = Math.ceil((left - 7) / 60) * 10;
  const last = [1, format.types.BAG, ...Array(fields).fill(65535)];
  for (let i = 2, extra = JSON.stringify(last).length + 1 - left; extra > 0; i++, extra--)
    last[i] = 1234;
  wire[3].push(last);
  const full = JSON.stringify(wire);
  assert.equal(full.length, bytes);
  return full;
}

test("public and unlisted copies use the same byte limits without a duration cutoff", async () => {
  assert.equal(format.maxBytes, 1792 * 1024);
  const full = inventoryCopy(format.maxBytes);
  const remainder = inventoryCopy(format.storage % format.maxBytes);
  for (const disk of [true, false]) {
    const {call, create, env, login} = service();
    if (!disk) delete env.REPLAYS;
    await login();
    const tooBig = inventoryCopy(format.maxBytes + 1);
    assert.equal((await create(1, tooBig)).status, 413);
    assert.equal((await create(0, tooBig, listed)).status, 413);
    const first = await create(1, full, {"X-Replay-At":"7199999"});
    assert.equal(first.status, 201);
    const {id} = await first.json();
    const shared = await call("GET", path + "/" + id, {Cookie:""});
    assert.equal(await shared.text(), full);
    // Space out the public copies across the rolling upload windows.
    for (let i = 1; i <= 8; i++)
      assert.equal((await create(0, full, listed, now + i * 60000)).status, 201);
    const at = now + 9 * 60000;
    assert.equal((await create(0, remainder, listed, at)).status, 201);
    const {items,used} = await (await call("GET", path + "/mine", {}, undefined, at)).json();
    assert.equal(used, 16 * 1048576);
    const denied = await create(1, undefined, {}, at);
    assert.equal(denied.status, 409);
    assert.equal((await denied.json()).limit, "storage");
    assert.equal((await call("DELETE", path + "/" + items[0].id, {}, undefined, at)).status, 200);
    assert.equal((await create(0, remainder, listed, now + day)).status, 201);
    assert.equal((await create(1, full, {}, now + day + 60000)).status, 201);
  }
});

test("a failed local write releases its slot without charging an upload", async () => {
  const {create, env, login} = service();
  await login();
  const put = env.REPLAYS.put;
  env.REPLAYS.put = () => { throw Error("disk unavailable"); };
  await assert.rejects(create(), /disk unavailable/);
  env.REPLAYS.put = put;
  for (let i = 0; i < 3; i++) assert.equal((await create()).status, 201);
});

test("live Codex links cross origins only for the hosted viewer and its return links", () => {
  const codex = "https://traecneh.github.io/Project-Rogue-Codex/";
  const worker = "https://pr-replays.traecneh.workers.dev/";
  const viewer = "pages/General/replays.html";
  const monster = "pages/enemies/monsters.html?monster=minion";
  const location = {href: codex + "index.html"};
  const window = {location};
  runInNewContext(read("js/utils.js"), {window, URL, fetch: async () => ({ok:false})});
  const {pageHref} = window.RogueCodexUtils;
  assert.equal(pageHref(viewer), worker + viewer);
  assert.equal(pageHref(monster), monster);
  let destination;
  location.href = codex + viewer + "?ignore=this";
  location.replace = url => {destination = url;};
  const id = "a".repeat(32);
  const ReplaySharing = {target: () => ({id, at:3010})};
  runInNewContext(read("js/replays.js"), {window, location, ReplaySharing});
  assert.equal(destination, worker + viewer + "#replay=" + id + "&t=3.01");
  location.href = worker + viewer;
  assert.equal(pageHref(viewer), viewer);
  assert.equal(pageHref("index.html"), codex + "index.html");
  assert.equal(pageHref(monster), codex + monster);
  assert.equal(pageHref("https://example.org/"), "https://example.org/");
  location.href = origin + "/index.html";
  assert.equal(pageHref(viewer), viewer);
  assert.equal(pageHref(monster), monster);
});

test("copied links round-trip through Pages with clip timestamps and keep preview IDs local", () => {
  const viewer = "/pages/General/replays.html";
  const pages = "https://traecneh.github.io/Project-Rogue-Codex" + viewer;
  const hosted = "https://pr-replays.traecneh.workers.dev" + viewer;
  const id = "b".repeat(32);
  const location = new URL(hosted + "?discard=1#replay=" + "c".repeat(32) + "&t=7");
  const window = {location};
  const fields = new Map();
  const field = key => {
    if (!fields.has(key)) fields.set(key, {
      classList: {toggle() {}}, closest() {return this;}, replaceChildren() {}, showModal() {},
    });
    return fields.get(key);
  };
  const document = {body: {hasAttribute: () => true}, getElementById: field};
  const context = {window, document, location, URL, URLSearchParams, ReplayFormat: format,
    BroadcastChannel: class {}, clearTimeout, fetch: async () => ({ok:false})};
  runInNewContext(read("js/utils.js"), context);
  runInNewContext(read("js/replay-sharing.js"), context);
  const {ReplaySharing} = window;
  for (const [at, suffix] of [[0, ""], [3010, "&t=3.01"], [14400001, "&t=14400.001"]]) {
    location.href = hosted + "?discard=1#unrelated";
    ReplaySharing.open({link: {id, expires: 0}}, at);
    const hash = "#replay=" + id + suffix;
    assert.equal(field("shareAddress").value, pages + hash);
    assert.equal(field("watchShare").href, pages + hash);
    location.href = field("shareAddress").value;
    location.replace = url => {location.href = url;};
    runInNewContext(read("js/replays.js"), {window, location, ReplaySharing});
    assert.equal(location.href, hosted + hash);
    assert.equal(ReplaySharing.target().at, at);
    field("linkAt").checked = false;
    field("linkAt").onchange();
    assert.equal(field("shareAddress").value, pages + "#replay=" + id);
  }
  location.href = origin + viewer + "?discard=1#unrelated";
  ReplaySharing.open({link: {id, expires: now + day}}, 3010);
  assert.equal(field("shareAddress").value, origin + viewer + "#replay=" + id + "&t=3.01");
});

test("hosted viewer routes preserve Codex navigation and do not redirect API calls", async () => {
  const {env} = service();
  const get = url => worker.fetch(new Request(origin + url), env);
  assert.equal((await get("/")).headers.get("Location"), origin + "/pages/General/replays.html");
  assert.equal((await get("/pages/enemies/monsters.html?monster=example")).headers.get("Location"),
    "https://traecneh.github.io/Project-Rogue-Codex/pages/enemies/monsters.html?monster=example");
  assert.equal((await get("/api/account")).status, 200);
  assert.equal((await get("/tools/replay-sharing/worker.mjs")).status, 404);
});

test("expiration boundaries and scheduled cleanup for file-backed shares", async () => {
  const {call, create, data, env, login} = service();
  await login();
  for (const days of [1, 7, 30]) {
    const {id, expires} = await (await create(days)).json();
    const url = path + "/" + id;
    assert.equal(expires, now + days * day);
    assert.equal((await call("GET", url, {}, undefined, expires - 1)).status, 200);
    assert.equal((await call("GET", url, {}, undefined, expires)).status, 410);
    assert.notEqual((await call("PATCH", url, listed, undefined, expires)).status, 200);
  }
  assert.equal((await create(0, undefined, listed, now + 60000)).status, 201);
  assert.equal(data.size, 4);
  await cleanup(env, now + 31 * day);
  assert.equal(data.size, 1);
  assert.equal((await call("GET", path + "/mine")).status, 401);
});

test("public titles are explicit, searchable and permanent, with optional credit and reversible visibility", async () => {
  const {call, create, list, mine, login} = service();
  await login();
  for (const title of ["", " ", "%", "%0d", "<img>", "x".repeat(61)]) {
    assert.equal((await create(0, undefined, {...listed,"X-Replay-Title":title})).status, 400);
  }
  assert.equal((await create(7, undefined, listed)).status, 400);
  assert.equal((await create(7, undefined, {"X-Replay-Credit":"1"})).status, 400);
  const { id, expires } = await (await create(0, undefined, {...listed, "X-Replay-At": "9010"})).json();
  assert.equal(expires, 0);
  const url = path + "/" + id;
  const get = await call("GET", url, { Cookie: "" }, undefined, now + 365 * day);
  assert.equal(get.status, 200);
  assert.equal(get.headers.get("X-Replay-Expires"), "0");
  const [item] = await list("?q=raId");
  assert.equal(item.title, "Garnea · Raid");
  assert.equal(item.start, 9010);
  assert.equal(item.author, null);
  assert.equal(item.owner, undefined);
  assert.deepEqual(await list("?q=%25"), []);
  assert.equal((await call("PATCH", url, {...listed, "X-Replay-Credit": "1"})).status, 200);
  assert.equal((await list())[0].author, "Demo Ranger");
  assert.equal((await call("PATCH", url, {"X-Replay-Days":"1"})).status, 200);
  assert.deepEqual(await list(), []);
  assert.equal((await mine())[0].credit, 0);
  assert.equal((await call("GET", url)).status, 200);
  assert.equal((await call("PATCH", url, listed)).status, 200);
  assert.equal((await list())[0].author, null);
  assert.equal((await call("GET", url + "/avatar")).status, 404);
});

test("account erasure revokes all sessions, cleans only its uploads and retries failed object deletion", async () => {
  const {call, create, data, login, env, list} = service();
  const otherSession = await login();
  await create(1);
  await create(0, undefined, listed);
  await login("Mage");
  const { id } = await (await create(0, undefined, listed)).json();
  await login();
  const remove = env.REPLAYS.delete;
  env.REPLAYS.delete = () => { throw Error("offline"); };
  await assert.rejects(call("DELETE", "/account"), /offline/);
  assert.equal((await call("GET", path + "/mine", otherSession)).status, 401);
  assert.equal((await list()).length, 1);
  assert.equal(data.size, 3);
  env.REPLAYS.delete = remove;
  await cleanup(env, now);
  assert.deepEqual([...data.keys()], ["shares/" + id]);
});

test("Discord OAuth requires single-use browser-bound state and PKCE, with no demo or public Discord ID", async () => {
  const {call, env, list, create} = service();
  const discordId = "123456789012345678";
  env.DISCORD_CLIENT_ID = "test-app";
  env.DISCORD_CLIENT_SECRET = "test-secret";
  assert.equal((await call("POST", "/auth/demo?as=Mage")).status, 404);
  const auth = await call("GET", "/auth/discord");
  const params = new URL(auth.headers.get("Location")).searchParams;
  assert.equal(params.get("scope"), "identify");
  assert.equal(params.get("redirect_uri"), origin + "/api/auth/callback");
  assert.equal(params.get("code_challenge_method"), "S256");
  assert.match(auth.headers.get("Set-Cookie"), /HttpOnly; SameSite=Lax/);
  const callback = "/auth/callback?code=example&state=" + params.get("state");
  const proof = { Cookie: cookie(auth) };
  assert.equal((await call("GET", callback)).status, 403);
  assert.equal((await call("GET", callback + "a", proof)).status, 403);
  const requests = [];
  env.discordFetch = async (url, opts) => {
    requests.push(url);
    assert.equal(opts.redirect, "manual");
    if (url.endsWith("/token")) {
      const body = new URLSearchParams(opts.body);
      assert.equal(opts.headers["Content-Type"], "application/x-www-form-urlencoded");
      const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.get("code_verifier")));
      assert.equal(Buffer.from(hash).toString("base64url"), params.get("code_challenge"));
      assert.equal(body.get("client_secret"), "test-secret");
      return Response.json({access_token:"discard-me"});
    }
    if (url.includes("cdn.discordapp.com")) return new Response("PNG", {headers:{"Content-Type":"image/png"}});
    assert.equal(opts.headers.Authorization, "Bearer discard-me");
    return Response.json({id: discordId, global_name:"A mage", avatar:"a".repeat(32)});
  };
  const result = await call("GET", callback, proof);
  assert.match(result.headers.get("Location"), /#signed-in$/);
  assert.equal((await call("GET", callback, proof)).status, 403);
  assert.equal(requests.length, 2);
  const signed = {Cookie: cookie(result)};
  const {user} = await (await call("GET", "/account", signed)).json();
  assert.equal(user.name, "A mage");
  assert.equal(user.id, undefined);
  const {id} = await (await create(0, undefined, {...listed,...signed,"X-Replay-Session":user.key,"X-Replay-Credit":"1"})).json();
  assert.ok(!JSON.stringify(await list()).includes(discordId));
  assert.equal((await call("GET", path + "/" + id + "/avatar")).status, 200);
  assert.equal((await call("GET", "/account", signed, undefined, now + 7 * day)).status, 200);
  assert.equal((await (await call("GET", "/account", signed, undefined, now + 7 * day)).json()).user, null);
});

test("local Discord sign-in uses only the application ID and S256 PKCE, with no fallback to demo", async () => {
  const {call, env} = service();
  env.DISCORD_CLIENT_ID = "123456789012345678";
  assert.equal((await call("GET", "/auth/discord")).status, 404);
  assert.equal((await call("POST", "/auth/demo?as=Ranger")).status, 404);
  env.LOCAL_PKCE = true;
  assert.deepEqual(await (await call("GET", "/account")).json(), { user: null, discord: true, demo: false });
  const start = await call("GET", "/auth/discord");
  const params = new URL(start.headers.get("Location")).searchParams;
  const state = params.get("state");
  assert.equal(params.get("client_id"), env.DISCORD_CLIENT_ID);
  assert.equal(params.get("scope"), "identify");
  assert.equal(params.get("code_challenge_method"), "S256");
  const proof = { Cookie: cookie(start) };
  const redirect = "/auth/callback?state=" + state + "&code=example&iss=";
  assert.equal((await call("GET", redirect + "https://other.invalid", proof)).status, 403);
  let body;
  env.discordFetch = async (url, opts) => {
    if (url.endsWith("/token")) {
      body = new URLSearchParams(opts.body);
      return Response.json({access_token:"example"});
    }
    return Response.json({id:"123456789012345679",username:"Wizard"});
  };
  const result = await call("GET", redirect + encodeURIComponent("https://discord.com"), proof);
  assert.equal(body.get("client_id"), env.DISCORD_CLIENT_ID);
  assert.equal(body.has("client_secret"), false);
  assert.equal(body.get("redirect_uri"), origin + "/api/auth/callback");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.get("code_verifier")));
  assert.equal(Buffer.from(hash).toString("base64url"), params.get("code_challenge"));
  assert.equal(result.headers.get("Location"), origin + "/pages/General/replays.html#signed-in");
  assert.equal((await (await call("GET", "/account", {Cookie:cookie(result)})).json()).user.name, "Wizard");
  env.VIEWER_ORIGIN = "https://example.org";
  const response = await handle(new Request(env.VIEWER_ORIGIN + "/api/account"), env, now);
  assert.deepEqual(await response.json(), {user:null, discord:false, demo:false});
});

test("hosted Discord sign-in uses server-side PKCE only on explicit HTTPS opt-in", async () => {
  const {env} = service();
  env.DISCORD_CLIENT_ID = "123456789012345678";
  env.DISCORD_PKCE_ONLY = true;
  env.VIEWER_ORIGIN = "http://example.org";
  const get = (path, headers) => handle(new Request(env.VIEWER_ORIGIN + "/api" + path, {headers}), env, now);
  assert.equal((await get("/auth/discord")).status, 404);
  env.VIEWER_ORIGIN = "https://example.org";
  assert.deepEqual(await (await get("/account")).json(), {user:null, discord:true, demo:false});
  const start = await get("/auth/discord");
  const params = new URL(start.headers.get("Location")).searchParams;
  assert.equal(params.get("code_challenge_method"), "S256");
  assert.equal(params.get("redirect_uri"), env.VIEWER_ORIGIN + "/api/auth/callback");
  assert.match(start.headers.get("Set-Cookie"), /HttpOnly; SameSite=Lax;.*Secure/);
  let body;
  env.discordFetch = async (url, opts) => {
    if (url.endsWith("/token")) {
      body = new URLSearchParams(opts.body);
      return Response.json({access_token:"example"});
    }
    return Response.json({id:"123456789012345679",username:"Wizard"});
  };
  const callback = "/auth/callback?state=" + params.get("state") + "&code=example";
  const proof = {Cookie:cookie(start)};
  const result = await get(callback, proof);
  assert.equal(body.has("client_secret"), false);
  assert.equal(body.get("client_id"), env.DISCORD_CLIENT_ID);
  assert.equal(body.get("redirect_uri"), params.get("redirect_uri"));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.get("code_verifier")));
  assert.equal(Buffer.from(hash).toString("base64url"), params.get("code_challenge"));
  assert.match(result.headers.get("Set-Cookie"), /HttpOnly; SameSite=Lax;.*Secure/);
  assert.equal((await (await get("/account", {Cookie:cookie(result)})).json()).user.name, "Wizard");
  assert.equal((await get(callback, proof)).status, 403);
});

test("declining Discord consent consumes state without creating a session or exchanging tokens", async () => {
  const {call, env} = service();
  env.DISCORD_CLIENT_ID = "123456789012345678";
  env.LOCAL_PKCE = true;
  const start = await call("GET", "/auth/discord");
  const state = new URL(start.headers.get("Location")).searchParams.get("state");
  const proof = { Cookie: cookie(start) };
  const redirect = "/auth/callback?state=" + state;
  let requests = 0;
  env.discordFetch = async () => { requests++; };
  const denied = await call("GET", redirect + "&error=access_denied", proof);
  assert.match(denied.headers.get("Location"), /#signin-cancelled$/);
  assert.equal((await call("GET", redirect + "&code=test", proof)).status, 403);
  assert.equal(requests, 0);
  assert.equal((await (await call("GET", "/account")).json()).user, null);
});

test("Discord redirects are rejected and failure messages contain no provider data", async () => {
  const {call, env} = service();
  env.DISCORD_CLIENT_ID = "123456789012345678";
  env.LOCAL_PKCE = true;
  for (const [status, step] of [[302, "exchange"], [403, "profile"], [429, "exchange"]]) {
    const start = await call("GET", "/auth/discord");
    const state = new URL(start.headers.get("Location")).searchParams.get("state");
    const redirects = [];
    env.discordFetch = async (url, opts) => {
      redirects.push(opts.redirect);
      if (step === "profile" && url.endsWith("/token")) return Response.json({access_token:"test"});
      return new Response("sensitive", {status, headers:{Location:"https://example.org/private"}});
    };
    const res = await call("GET", "/auth/callback?state=" + state + "&code=test", {Cookie:cookie(start)});
    assert.deepEqual(redirects, step === "profile" ? ["manual", "manual"] : ["manual"]);
    const reason = status === 429 ? "busy" : step + "-" + status;
    assert.equal(res.headers.get("Location"), origin + "/pages/General/replays.html#signin-" + reason);
    assert.equal((await (await call("GET", "/account")).json()).user, null);
  }
});

test("reject raw replay bytes, unrecognized fields, cross-origin writes, oversize payloads and invalid permissions", async () => {
  const {create, data, env, login} = service();
  await login();
  for (const text of ["PRRP", "not JSON", "null", "{}", '["name"]', "[1,0,0,[]]",
    "[1,5,0,[[0,0,0,0],[1,11]]]", "[1,5,0,[[0,0,0,0],[1,12,3,4,1]]]",
    "[1,5,1,[[0,0,2,3],[9,2,1,1,0]]]", "[1,5,1,[[0,0,0,0],[1,99,0]]]",
    "[1,5,1,[[0,0,8192,0]]]", "[1,5,1,[[0,0,1,1],[3,1,1,2],[1,1,2,2]]]"]) {
    assert.equal((await create(1, text)).status, 400, text);
  }
  assert.equal((await create(2)).status, 400);
  assert.equal((await create(1, "[]", {Origin:"https://other.invalid"})).status, 403);
  assert.equal((await create(1, "[]", {"Content-Type":"application/octet-stream"})).status, 415);
  assert.equal((await create(1, "[]", {"Content-Length":String(format.maxBytes + 1)})).status, 413);
  env.WRITES = {limit: () => ({success:false})};
  assert.equal((await create()).status, 429);
  assert.equal(data.size, 0);
});
