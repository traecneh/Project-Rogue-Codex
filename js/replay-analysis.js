// Analysis views keep the original recording clocks. They never edit a replay or its share data.
(() => {
  "use strict";
  const { lastAt, indexAt, summarize, viewRadius, opponentLabel } = window.ReplayReader;

  function between(rows, from, to) {
    return rows.slice(indexAt(rows, from - 1) + 1, indexAt(rows, to) + 1);
  }

  function sceneTime(run, time) {
    return time > 0 && lastAt(run.deaths, time)?.time === time ? time - 1 : time;
  }

  function windowed(run, range) {
    if (!range) return run;
    const { from, to } = range;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > run.duration || from >= to)
      throw new RangeError("Invalid analysis window");
    if (!from && to === run.duration) return run;
    const slice = rows => between(rows, from, to);
    const attacks = slice(run.attacks), logs = slice(run.logs);
    const frame = sceneTime(run, to);
    const health = between(run.health, from, frame), initial = lastAt(run.health, from);
    if (initial && initial.time < from) health.unshift({ ...initial, time: from, respawn: false });
    const result = {
      ...run, from, to, duration: to - from, attacks, logs, health,
      deaths: slice(run.deaths), ticks: slice(run.ticks), kills: slice(run.kills),
      gears: run.gears.slice(0, indexAt(run.gears, frame) + 1),
      bags: run.bags.slice(0, indexAt(run.bags, frame) + 1),
      low: health.reduce((low, p) => !low || p.hp * low.max < low.hp * p.max ? p : low, null),
      hitSum: attacks.reduce((n, e) => e.code === 2 ? n + e.value : n, 0),
      hurtSum: attacks.reduce((n, e) => e.code === 5 ? n + e.value : n, 0),
      critN: attacks.filter(e => e.crit).length,
      gold: logs.reduce((n, e) => e.goldPickup ? n + Number(e.txt.replace(/[^\d]/g, "")) : n, 0),
      pickups: slice(run.pickups),
      // Deduplicate before slicing so a delayed log line cannot create a second item.
      windowItems: slice((run.metrics || summarize(run)).itemPickups),
    };
    result.metrics = summarize(result);
    return result;
  }

  function recap(run, death) {
    const to = death.time;
    const previous = lastAt(run.deaths, to - 1);
    const from = Math.max(0, to - 10000, previous ? previous.time + 1 : 0);
    const logs = between(run.logs, from, to);
    const rows = [];
    let direct = 0, timed = 0, absorbed = 0, recovered = 0;
    for (const e of logs) {
      if (e === death) break;
      if (e.attack && e.code === 5 && !e.miss) direct += e.value;
      else if (e.status) timed += e.value;
      else continue;
      absorbed += e.split?.absorbed || 0;
      rows.push({ time: e.time, event: e });
    }
    let hp = lastAt(run.health, from);
    for (const p of between(run.health, from + 1, to)) {
      if (!p.respawn && hp && p.hp > hp.hp) {
        recovered += p.hp - hp.hp;
        rows.push({ time: p.time, gain: p.hp - hp.hp });
      }
      hp = p;
    }
    rows.sort((a, b) => a.time - b.time);
    const before = lastAt(run.health, to - 1);
    return { from, to, death, before, rows, direct, timed, absorbed, recovered };
  }

  // Local files can identify nearby players. Shared copies deliberately discard
  // names and dates, so never attempt to reconstruct a pairing from those.
  function playerAttacks(run) {
    const active = new Map(), names = new Set();
    let part, cursor;
    return run.attacks.filter(e => {
      const current = lastAt(run.parts, e.time);
      if (part !== current) {
        names.clear();
        active.clear();
        part = current;
        cursor = 0;
      }
      while (cursor < part.events.length && part.events[cursor].time <= e.time) {
        const { id, fields } = part.events[cursor++];
        if (fields && !fields.player) continue;
        if (active.has(id)) {
          names.delete(active.get(id));
          active.delete(id);
        }
        if (fields?.name && !/^(Opponent|Player(?: #?\d+)?)$/i.test(fields.name)) {
          names.add(fields.name);
          active.set(id, fields.name);
        }
      }
      return names.has(e.who);
    });
  }

  function nearby(a, b, x, y) {
    const p = lastAt(lastAt(a.parts, x)?.points || [], x);
    const q = lastAt(lastAt(b.parts, y)?.points || [], y);
    return p && q && Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) <= viewRadius;
  }

  const signature = (e, invert) => [(e.code === 2) !== invert, e.miss, e.value, e.element].join("/");
  function bySignature(events, invert) {
    const index = new Map();
    for (const e of events) {
      const key = signature(e, invert);
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(e);
    }
    return index;
  }

  function matchDuels(a, b) {
    if (a.shared || b.shared || a === b) return [];
    const left = playerAttacks(a), right = playerAttacks(b);
    if (!left.length || !right.length) return [];
    const lookup = bySignature(right, true);
    // Use unique reverse-direction hits to estimate the clock offset even
    // when the two players' system clocks disagree. Misses never establish sync.
    const offsets = [];
    const leftIndex = bySignature(left, false);
    for (const [key, list] of leftIndex) {
      const candidates = lookup.get(key);
      if (list.length === 1 && candidates?.length === 1 && list[0].value > 0)
        offsets.push(candidates[0].time - list[0].time);
    }
    let offset;
    if (offsets.length >= 3) {
      offsets.sort((l, r) => l - r);
      offset = offsets[Math.floor(offsets.length / 2)];
    } else if (a.snapshot.start && b.snapshot.start) offset = a.snapshot.start - b.snapshot.start;
    else return [];

    const groups = new Map();
    let last = -1;
    for (const x of left) {
      const candidates = lookup.get(signature(x, false));
      if (!candidates) continue;
      const expected = x.time + offset;
      const i = indexAt(candidates, expected - 151) + 1;
      const y = candidates[i];
      if (!y || y.time > expected + 150 || candidates[i + 1]?.time <= expected + 150 ||
          y.time <= last || x.who === y.who || !nearby(a, b, x.time, y.time)) continue;
      // An exchange must also have a unique match when read from B to A.
      const reverse = leftIndex.get(signature(x, false));
      const j = indexAt(reverse, y.time - offset - 151) + 1;
      if (reverse[j] !== x || reverse[j + 1]?.time <= y.time - offset + 150) continue;
      const key = JSON.stringify([y.who, x.who]);
      if (!groups.has(key)) groups.set(key, []);
      const group = groups.get(key);
      if (x.time === group.at(-1)?.time) continue;
      group.push({ time: x.time, other: y.time, x, y });
      last = y.time;
    }
    const duels = [];
    for (const group of groups.values()) {
      let pairs = [];
      function finish() {
        const hits = pairs.filter(p => p.x.value > 0);
        if (new Set(hits.map(p => signature(p.x, false))).size < 3 ||
            !hits.some(p => p.x.code === 2) || !hits.some(p => p.y.code === 2)) return;
        const first = pairs[0], end = pairs.at(-1);
        const from = first.time - Math.min(1000, first.time, first.other);
        const to = end.time + Math.min(750, a.duration - end.time, b.duration - end.other);
        const names = [opponentLabel(b, first.y.who), opponentLabel(a, first.x.who)];
        const deaths = [a, b].map((r, i) => {
          const t = i ? end.other : end.time;
          return between(r.deaths, t, t + to - end.time)[0];
        });
        duels.push({ from, to, pairs, names, deaths });
      }
      for (const pair of group) {
        const prev = pairs.at(-1);
        if (prev && (pair.time - prev.time > 5000 || pair.other - prev.other > 5000 ||
            lastAt(a.deaths, pair.time - 1)?.time >= prev.time ||
            lastAt(b.deaths, pair.other - 1)?.time >= prev.other)) {
          finish();
          pairs = [];
        }
        pairs.push(pair);
      }
      finish();
    }
    return duels.sort((x, y) => x.from - y.from);
  }

  // Interpolate between confirmed exchanges, keeping both clocks monotone.
  function alignedTime({ pairs }, time) {
    const i = indexAt(pairs, time);
    const p = pairs[Math.max(0, i)], q = pairs[i + 1];
    if (i < 0 || !q) return time + p.other - p.time;
    return p.other + Math.round((time - p.time) * (q.other - p.other) / (q.time - p.time));
  }

  window.ReplayAnalysis = { windowed, recap, matchDuels, alignedTime, sceneTime };
})();
