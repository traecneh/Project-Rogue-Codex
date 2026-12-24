// The primary replay drives a single playhead. The second follows matched attacks.
(() => {
  "use strict";
  const { alignedTime } = window.ReplayAnalysis;
  const { indexAt, lastAt } = window.ReplayReader;
  const fmt = n => n.toLocaleString("en-US");

  function create({ box, node, stamp, recordings, duel, drawScene, attachItemTip, hideItemTip, analyze }) {
    const { from, to, names, pairs, deaths } = duel;
    const panel = node("section", null, "synced-duel");
    const arena = node("div", null, "duel-arena");
    const controls = node("div", null, "duel-controls");
    const play = node("button", "Play duel");
    const back = node("button", "‹"), next = node("button", "›");
    back.setAttribute("aria-label", "Previous exchange");
    next.setAttribute("aria-label", "Next exchange");
    const speed = node("select");
    speed.setAttribute("aria-label", "Duel playback speed");
    for (const value of [0.25, 0.5, 1, 2, 4]) {
      const option = node("option", value + "×");
      option.value = value;
      speed.append(option);
    }
    speed.value = 1;
    const seek = node("input");
    seek.type = "range";
    seek.setAttribute("aria-label", "Synchronized duel timeline");
    seek.title = "Drag to scrub or use the left and right arrows to step through exchanges.";
    seek.min = from;
    seek.max = to;
    seek.step = 1;
    const info = node("div", null, "duel-event");
    const inspect = node("button", "Analyze interval");
    inspect.title = "Open these two time windows in comparison, including all damage sources.";
    inspect.onclick = () => analyze([{ from, to }, { from: alignedTime(duel, from), to: alignedTime(duel, to) }]);
    controls.append(play, back, next, seek, speed, inspect);
    const legend = node("small", "Totals count matched attacks only. HP and equipment reflect each full recording.");
    panel.append(controls, info, arena, legend);
    box.append(panel);
    const sides = recordings.map((run, i) => {
      const pane = node("div", null, "duel-side");
      const head = node("div", null, "duel-head");
      const clock = node("time");
      head.append(node("b", (i ? "B  " : "A  ") + names[i]), clock);
      const score = node("div", null, "duel-score");
      const attempts = pairs.map(p => i ? p.y : p.x).filter(e => e.code === 2);
      const hits = attempts.filter(e => !e.miss);
      const damage = hits.reduce((n, e) => n + e.value, 0);
      score.append(node("b", fmt(damage) + " dealt"), node("span", hits.length + "/" + attempts.length + " hits"),
        node("span", hits.filter(e => e.crit).length + " crits"));
      const track = node("div", null, "duel-health");
      const fill = node("div"), shield = node("div"), hp = node("span");
      track.append(fill, shield, hp);
      const canvas = node("canvas");
      canvas.setAttribute("aria-label", names[i] + " · 29 by 29 player view");
      const gear = node("div", null, "duel-gear");
      pane.append(head, track, score, canvas, gear);
      arena.append(pane);
      const cache = {};
      let previousGear;
      function paint(t, force) {
        clock.textContent = stamp(t);
        const death = deaths[i];
        const dead = death && t >= death.time;
        // The game can replace HP, position and equipment with the respawn
        // on the death frame. Hold the final living scene for the knockout.
        const frame = dead ? Math.max(0, death.time - 1) : t;
        const p = lastAt(run.health, frame);
        hp.textContent = dead ? death.txt : p ? fmt(p.hp) + " / " + fmt(p.max) + " HP" +
          (p.shield ? "  +" + fmt(p.shield) + " shield" : "") : "HP unavailable";
        track.classList.toggle("dead", !!dead);
        fill.style.width = (p && !dead ? 100 * p.hp / p.max : 0) + "%";
        shield.style.width = (p && !dead ? Math.min(100, 100 * p.shield / p.max) : 0) + "%";
        drawScene(run, frame, canvas, cache, force);
        const items = lastAt(run.gears, frame);
        if (previousGear?.rows === items?.rows) return;
        if (previousGear) hideItemTip();
        previousGear = items;
        gear.replaceChildren();
        for (const item of items?.rows || []) {
          const icon = node(item.rolls ? "button" : "span");
          if (item.img) {
            const img = node("img");
            img.src = item.img;
            img.alt = item.name;
            icon.append(img);
          } else icon.textContent = item.name;
          if (item.rolls) attachItemTip(icon, item);
          else icon.title = item.name;
          gear.append(icon);
        }
      }
      return { paint, canvas };
    });

    let time = from, handle, last, playing = false, exchange = -2;
    function render(force = false) {
      const other = alignedTime(duel, time);
      seek.value = time;
      seek.setAttribute("aria-valuetext", "A " + stamp(time) + ", B " + stamp(other));
      sides[0].paint(time, force);
      sides[1].paint(other, force);
      const i = indexAt(pairs, time);
      play.textContent = playing ? "Pause" : time === to ? "Replay" : "Play duel";
      if (i === exchange) return;
      exchange = i;
      back.disabled = i < 0;
      next.disabled = i === pairs.length - 1;
      if (i < 0) {
        info.replaceChildren(node("span", "First exchange at " + stamp(pairs[0].time) + " / " + stamp(pairs[0].other)));
        return;
      }
      const { x, y } = pairs[i];
      const left = x.code === 2;
      const [attack, defense] = left ? [x, y] : [y, x];
      const note = [attack.crit ? "Critical" : "", attack.element,
        ...(defense.effects || []).filter(f => f.percent).map(f => f.name + " −" + f.value + "%"),
        defense.split?.absorbed ? fmt(defense.split.absorbed) + " absorbed" : ""].filter(Boolean);
      info.replaceChildren(node("small", (i + 1) + " / " + pairs.length),
        node("b", names[left ? 0 : 1] + " → " + names[left ? 1 : 0]),
        node("strong", attack.miss ? "Miss" : fmt(attack.value), left ? "left" : "right"),
        node("span", note.join(" · ")));
    }
    function pause() {
      playing = false;
      cancelAnimationFrame(handle);
      play.textContent = time === to ? "Replay" : "Play duel";
    }
    function tick(now) {
      if (!playing) return;
      time = Math.min(to, time + Math.max(0, now - last) * Number(speed.value));
      last = now;
      if (time >= to) pause();
      render();
      if (playing) handle = requestAnimationFrame(tick);
    }
    play.onclick = () => {
      if (playing) return pause();
      if (time >= to) time = from;
      playing = true;
      last = performance.now();
      handle = requestAnimationFrame(tick);
    };
    seek.oninput = () => {
      pause();
      time = seek.valueAsNumber;
      render();
    };
    function step(i) {
      pause();
      // Give the HP update a frame to arrive, without crossing another exchange.
      time = i < 0 ? from : Math.min(to, pairs[i].time + 25, (pairs[i + 1]?.time ?? Infinity) - 1);
      render();
    }
    back.onclick = () => step(exchange - 1);
    next.onclick = () => step(exchange + 1);
    seek.onkeydown = e => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.code === "Space") {
        e.preventDefault();
        if (e.code === "Space") {
          if (!e.repeat) play.click();
        } else if (e.key === "ArrowLeft") back.click();
        else next.click();
      }
    };
    const redraw = () => render(true);
    const observer = new ResizeObserver(redraw);
    for (const side of sides) observer.observe(side.canvas);
    document.addEventListener("visibilitychange", pause);
    redraw();
    return { pause, redraw, dispose() {
      pause();
      document.removeEventListener("visibilitychange", pause);
      observer.disconnect();
    } };
  }

  window.ReplayDuel = { create };
})();
