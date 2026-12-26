// One time scale per recording. Opponent filters affect damage, never recorded HP.
(() => {
  "use strict";
  const { indexAt, lastAt, opponentLabel } = window.ReplayReader;
  const colors = { health: "#78dbad", shield: "#69dcf3", dealt: "#83c3ff", taken: "#ff927f",
    status: "#cd9ffc", death: "#ff6775" };
  const fmt = (n) => n.toLocaleString("en-US");
  const xAt = (time, duration, width) => (time * width) / duration;

  // Draw once on resize, not on pointer movement. The marker is a separate layer.
  function draw(canvas, run, selected, hasDamage) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    const x = (t) => xAt(t - (run.from || 0), run.duration, width);
    const top = hasDamage ? (run.health.length ? Math.round(height * 0.49) : 0) : height;
    const base = (top + height) / 2;
    ctx.fillStyle = "#34465966";
    for (let i = 1; i < 4; i++) ctx.fillRect(width * i / 4, 0, 1, height);
    if (top && run.health.length) {
      let peak = 1;
      for (const p of run.health) peak = Math.max(peak, (p.hp + p.shield) / p.max);
      const y = (p, shield) => top - 3 - (top - 9) * (p.hp + (shield ? p.shield : 0)) / p.max / peak;
      // Trace both edges of the shield band. A death breaks the step at the next respawn.
      for (const shield of [true, false]) {
        ctx.fillStyle = shield ? "#56d9f385" : "#1c3b36";
        ctx.strokeStyle = shield ? colors.shield : colors.health;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        let previous;
        for (const p of run.health) {
          const left = Math.round(x(p.time)), value = y(p, shield);
          if (previous) {
            const start = Math.round(x(previous.time)), last = y(previous, shield);
            ctx.fillRect(start, last, left - start, top - last);
            ctx.lineTo(left, last);
          }
          if (!previous || p.respawn) ctx.moveTo(left, value);
          else ctx.lineTo(left, value);
          previous = p;
        }
        const last = y(previous, shield), start = Math.round(x(previous.time));
        ctx.fillRect(start, last, width - start, top - last);
        ctx.lineTo(width, last);
        ctx.stroke();
      }
    }
    if (hasDamage) {
      let max = 1;
      for (const e of run.logs) if (e.attack || e.status) max = Math.max(max, e.value);
      ctx.fillStyle = "#475769";
      ctx.fillRect(0, base, width, 1);
      const bar = Math.min(6, Math.max(1.5, width / 130));
      for (const e of run.logs) {
        if ((!e.attack && !e.status) || e.miss) continue;
        const up = e.code === 2;
        const size = Math.max(2, (e.value / max) * (base - top - 5));
        ctx.fillStyle = colors[e.status ? "status" : up ? "dealt" : "taken"];
        ctx.globalAlpha = selected.size && !selected.has(e.who) ? 0.16 : 1;
        ctx.fillRect(Math.min(width - bar, Math.max(0, x(e.time) - bar / 2)), up ? base - size : base + 1, bar, size);
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = colors.death;
    for (const e of run.deaths) {
      const at = Math.min(width - 1, x(e.time));
      ctx.fillRect(at, 0, 1.5, height);
      ctx.fillRect(at - 3, 3, 7.5, 2);
    }
  }

  function create({ node, run, original, filtered, selected, stamp, letter, seek, initial, zoom, watchRange, share }) {
    const from = run.from || 0, to = from + run.duration;
    initial = Math.max(from, Math.min(initial, to));
    const area = node("section", null, "combat-chart");
    const m = filtered.metrics;
    const hasDamage = run.metrics.landed + run.metrics.received + run.ticks.length > 0;
    const events = run.logs.filter(e => e.death || (!selected.size && e.status) ||
      (e.attack && !e.miss && (!selected.size || selected.has(e.who))));
    area.setAttribute("aria-label", letter ? "Combat timeline " + letter : "Combat timeline");
    const legend = node("div", null, "trace-legend");
    if (letter) legend.append(node("b", letter));
    for (const [color, label, show] of [
      ["health", "HP", run.health.length], ["shield", "Shield", run.health.some(h => h.shield)],
      ["dealt", "Dealt ↑", run.metrics.landed], ["taken", "Taken ↓", run.metrics.received],
      ["status", "Timed ↓", run.ticks.length], ["death", "Death", run.deaths.length],
    ]) {
      if (!show) continue;
      const item = node("span", label);
      item.style.setProperty("--key", colors[color]);
      legend.append(item);
    }
    const vitals = node("span", null, "trace-vitals");
    legend.append(vitals);
    const plot = node("div", null, "combat-plot");
    const canvas = node("canvas");
    canvas.setAttribute("aria-hidden", "true");
    if (!hasDamage) plot.classList.add("health-only");
    const marker = node("span");
    const range = node("input");
    range.type = "range";
    range.min = from;
    range.max = to;
    range.step = 1;
    range.setAttribute("aria-label", "Inspect timeline" + (letter ? " " + letter : "") +
      (events.length ? ". Arrow keys step through events." : ".") +
      (seek ? " Enter opens the viewer." : ""));
    const shade = node("div", null, "trace-selection");
    shade.hidden = true;
    range.title = "Drag to select a time window";
    plot.append(canvas, marker, shade, range);
    const axis = node("div", null, "trace-axis");
    for (let n = 0; n <= 4; n++) {
      const label = stamp(from + run.duration * n / 4);
      axis.append(node("span", run.duration < 4000 ? label : label.split(".")[0]));
    }
    const controls = node("div", null, "trace-controls");
    const detail = node("div", null, "trace-detail");
    const moment = node("strong");
    const description = node("span");
    detail.append(moment, " ", description);
    const back = node("button", "‹"), next = node("button", "›");
    const watch = node("button", "Watch", "trace-watch");
    let current, pinned;
    const nearest = time => {
      const i = indexAt(events, time);
      if (i < 0) return events[0];
      if (i + 1 === events.length || time - events[i].time <= events[i + 1].time - time) return events[i];
      return events[i + 1];
    };
    // Two events can share a timestamp. Keep their individual positions so
    // that stepping backward never gets stuck on the first one.
    function neighbor(direction) {
      let i = indexAt(events, current.time);
      if (events[i]?.time !== current.time) return events[direction > 0 ? i + 1 : i];
      if (current.attack || current.status || current.death) {
        while (i >= 0 && events[i] !== current && events[i].time === current.time) i--;
      }
      return events[i + direction];
    }
    function inspect(entry) {
      current = entry;
      const t = entry.time;
      const snap = entry.seek ?? t;
      const p = lastAt(run.health, snap);
      const at = xAt(t - from, run.duration, 100);
      marker.style.left = at + "%";
      range.value = t;
      vitals.textContent = entry.death ? "Death recorded" : p && !(p.respawn && p.time > t)
        ? fmt(p.hp) + " / " + fmt(p.max) + " HP" + (p.shield ? " · +" + fmt(p.shield) + " shield" : "") : "";
      moment.textContent = stamp(t);
      const outgoing = entry.code === 2;
      const notes = [];
      if (entry.attack) {
        notes.push(fmt(entry.value) + (entry.element ? " " + entry.element : "") +
          (outgoing ? " to " : " from ") + opponentLabel(run, entry.who));
        if (entry.crit) notes.push("Critical");
        if (entry.kill) notes.push("Likely kill");
        for (const fx of entry.effects || []) if (fx.percent) notes.push(fx.name + " −" + fx.value + "%");
      } else if (entry.death) notes.push(entry.txt);
      else if (entry.status) notes.push(fmt(entry.value) + " " + entry.status + " damage");
      else if (entry === run.low) notes.push("Lowest HP");
      else notes.push(seek ? "Replay position" : "Comparison");
      if (entry.split?.absorbed) notes.push(fmt(entry.split.absorbed) + " absorbed");
      description.textContent = notes.join(" · ");
      range.setAttribute("aria-valuetext", [moment.textContent, description.textContent, vitals.textContent].join(" "));
      back.disabled = !neighbor(-1);
      next.disabled = !neighbor(1);
      for (const [button, event] of shortcuts) button.setAttribute("aria-pressed", String(entry === event));
    }
    function select(entry) {
      pinned = entry;
      inspect(entry);
    }
    function step(delta) {
      const entry = neighbor(delta);
      if (entry) select(entry);
    }
    for (const [button, label, direction] of [[back, "Previous event", -1], [next, "Next event", 1]]) {
      button.setAttribute("aria-label", label);
      button.onclick = () => step(direction);
    }
    if (events.length) controls.append(back);
    controls.append(detail);
    if (events.length) controls.append(next);
    if (seek) {
      watch.onclick = () => seek(Math.min(to, current.seek ?? current.time));
      controls.append(watch);
    }
    const shortcuts = new Map(), marks = node("div", null, "trace-marks");
    for (const [label, entry] of [
      ["Lowest HP", run.low?.hp < run.low?.max ? run.low : null],
      ["Biggest hit", m.biggest], ["Hardest hit taken", m.hardest], ["Last death", run.deaths.at(-1)],
    ]) {
      if (!entry) continue;
      const button = node("button", label);
      button.title = stamp(entry.time);
      button.onclick = () => select(entry);
      marks.append(button);
      shortcuts.set(button, entry);
    }
    function point(time) {
      const e = nearest(time);
      return e && Math.abs(e.time - time) <= 600 &&
        Math.abs(xAt(e.time - time, run.duration, plot.clientWidth)) <= 7 ? e : { time };
    }
    function timeAt(e) {
      const rect = plot.getBoundingClientRect();
      return from + Math.round(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * run.duration);
    }
    let down;
    range.onpointerdown = e => {
      if (e.button || !e.isPrimary) return;
      e.preventDefault();
      range.focus({ preventScroll: true });
      range.setPointerCapture(e.pointerId);
      down = { x: e.clientX, time: timeAt(e), id: e.pointerId };
    };
    range.onpointermove = e => {
      const t = timeAt(e);
      if (down?.id === e.pointerId) {
        const l = Math.min(t, down.time), r = Math.max(t, down.time);
        shade.hidden = Math.abs(e.clientX - down.x) < 5;
        shade.style.left = xAt(l - from, run.duration, 100) + "%";
        shade.style.width = xAt(r - l, run.duration, 100) + "%";
        moment.textContent = stamp(l) + " – " + stamp(r);
        description.textContent = stamp(r - l) + " selected";
      } else if (e.pointerType === "mouse" && !e.buttons) inspect(point(t));
    };
    range.onpointerleave = () => { if (!down) inspect(pinned); };
    range.oninput = () => { if (!down) select(point(range.valueAsNumber)); };
    range.onlostpointercapture = () => {
      if (!down) return;
      down = null;
      shade.hidden = true;
      inspect(pinned);
    };
    range.onpointerup = e => {
      if (down?.id !== e.pointerId) return;
      const start = down, time = timeAt(e);
      down = null;
      shade.hidden = true;
      if (Math.abs(e.clientX - start.x) >= 5 && time !== start.time) {
        zoom({ from: Math.min(time, start.time), to: Math.max(time, start.time) });
        return;
      }
      select(point(time));
      if (seek && e.pointerType === "mouse") watch.click();
    };
    range.onkeydown = e => {
      if (e.key === "Enter" && seek) watch.click();
      if (!events.length || !["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      step(["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1);
    };
    area.append(legend, plot, axis, controls);
    if (marks.childElementCount) area.append(marks);
    area.append(windowTools({ node, original, stamp, letter, from, to, zoom, watchRange, share }));
    if (run.deaths.length) area.append(deathRecaps({
      node, original, stamp, letter, deaths: run.deaths, select, seek, watchRange, share, zoom, windowStart: from,
    }));
    const here = nearest(initial);
    const start = here?.seek === initial || here?.time === initial ? here : { time: initial };
    const lowest = run.low?.hp < run.low?.max ? run.low : null;
    select(filtered.scoped ? m.biggest || m.hardest || start
      : initial > 0 ? start : lowest || m.biggest || start);
    canvas.paint = () => draw(canvas, run, selected, hasDamage);
    return area;
  }

  function action(node, label, onclick) {
    const button = node("button", label);
    button.type = "button";
    button.onclick = onclick;
    return button;
  }

  function windowTools({ node, original, stamp, letter, from, to, zoom, watchRange, share }) {
    const bar = node("form", null, "time-tools");
    const selected = from !== 0 || to !== original.duration;
    const suffix = letter ? " " + letter : "";
    const label = node("strong", "Window");
    label.title = "Drag on the graph or enter minutes and seconds. Times use the original replay clock.";
    function input(title, value) {
      const el = node("input");
      el.value = stamp(value).replace(/\.000$/, "");
      el.setAttribute("aria-label", title + suffix);
      el.maxLength = 12;
      el.title = title + " (mm:ss.sss or seconds)";
      return el;
    }
    const start = input("Window start", from), end = input("Window end", to);
    const apply = node("button", "Apply");
    apply.type = "submit";
    bar.append(label, start, "–", end, apply);
    bar.onsubmit = e => {
      e.preventDefault();
      const l = window.ReplaySharing.parseTime(start.value), r = window.ReplaySharing.parseTime(end.value);
      if (!(l >= 0 && l < r && r <= original.duration)) {
        end.setCustomValidity("Enter an increasing range from 00:00 to " + stamp(original.duration) + ".");
        end.reportValidity();
        return;
      }
      zoom({ from: l, to: r });
    };
    bar.oninput = () => end.setCustomValidity("");
    const fights = node("select");
    fights.setAttribute("aria-label", "Select encounter" + suffix);
    fights.title = "A death or more than 5 seconds between attacks starts a new encounter.";
    fights.append(node("option", "Encounters"));
    const ranges = [];
    for (const { first, last } of window.ReplayReader.encounters(original.attacks, original.deaths)) {
      const l = Math.max(0, first.time - 500, (lastAt(original.deaths, first.time - 1)?.time ?? -1) + 1);
      const death = original.deaths[indexAt(original.deaths, last.time - 1) + 1];
      const r = Math.min(last.time + 500, original.duration, death?.time ?? Infinity);
      if (l >= r) continue;
      const option = node("option", stamp(first.time).split(".")[0] + " · " + opponentLabel(original, first.who));
      option.selected = selected && l === from && r === to;
      fights.append(option);
      ranges.push({ from: l, to: r });
    }
    fights.options[0].disabled = true;
    fights.onchange = () => zoom(ranges[fights.selectedIndex - 1]);
    if (ranges.length) bar.append(fights);
    if (selected) {
      bar.classList.add("active");
      bar.append(action(node, "Reset", () => zoom(null)));
      if (watchRange) bar.append(action(node, "Play window", () => watchRange({ from, to })));
      if (share) bar.append(action(node, "Share clip", () => share({ from, to })));
    } else bar.append(node("small", "Drag on the chart to zoom"));
    return bar;
  }

  function deathRecaps({ node, original, stamp, letter, deaths, select, seek, watchRange, share, zoom, windowStart }) {
    const panel = node("details", null, "death-recap");
    const summary = node("summary"), body = node("div");
    const choice = node("select");
    choice.setAttribute("aria-label", "Select death" + (letter ? " " + letter : ""));
    deaths.forEach((d, i) => choice.append(node("option", "#" + (i + 1) + " · " + stamp(d.time))));
    choice.selectedIndex = deaths.length - 1;
    function update() {
      const death = deaths[choice.selectedIndex];
      const { from, to, before, direct, timed, absorbed, recovered, rows } = window.ReplayAnalysis.recap(original, death);
      const tools = node("div", null, "recap-tools");
      if (deaths.length > 1) tools.append(choice);
      tools.append(node("span", stamp(from) + " – " + stamp(to) + " · All sources"));
      if (from < to) {
        if (watchRange) tools.append(action(node, "Watch recap", () => watchRange({ from, to })));
        tools.append(action(node, "Analyze", () => zoom({ from, to })));
        if (share) tools.append(action(node, "Share clip", () => share({ from, to })));
      }
      const metrics = node("div", null, "recap-measures");
      const hp = before ? fmt(before.hp) + (before.shield ? " + " + fmt(before.shield) + " shield" : "") : "—";
      for (const [name, value] of [
        ["Direct", fmt(direct)], ["Timed", fmt(timed)], ["Absorbed*", fmt(absorbed)],
        ["HP recovered", before ? fmt(recovered) : "—"], ["Last HP", hp],
      ]) {
        const stat = node("span", name);
        stat.append(node("b", value));
        metrics.append(stat);
      }
      const list = node("ol", null, "recap-log");
      for (const { time, event, gain } of rows) {
        const row = node("li", null, gain ? "gain" : event.status ? "timed" : "hit");
        const when = !seek && time < windowStart ? node("time", stamp(time)) : action(node, stamp(time), () => {
          if (seek) seek(Math.min(to, event?.seek ?? time));
          else select(event || { time });
        });
        if (when.tagName === "BUTTON") when.title = seek ? "Watch this moment" : "Inspect on timeline";
        const detail = gain ? "HP recovered" : event.status ||
          [opponentLabel(original, event.who), event.element, event.split?.absorbed && fmt(event.split.absorbed) + " absorbed"].filter(Boolean).join(" · ");
        row.append(when, node("span", detail), node("b", gain ? "+" + fmt(gain) : "−" + fmt(event.value)));
        list.append(row);
      }
      const end = node("li", null, "hit");
      end.append(action(node, stamp(to), () => seek ? seek(to) : select(death)), node("b", death.txt));
      list.append(end);
      body.replaceChildren(tools, metrics, list, node("small",
        "* Matched shield loss only. Last HP is the final reading before death. Recaps use up to 10 seconds of the original replay."));
      summary.replaceChildren(node("b", "Death recap" + (deaths.length > 1 ? " (" + deaths.length + ")" : "")),
        node("span", stamp(to) + " · " + death.txt));
      if (panel.open) {
        select(death);
        list.scrollTop = list.scrollHeight;
      }
    }
    choice.onchange = update;
    panel.append(summary, body);
    update();
    panel.ontoggle = () => {
      if (!panel.open) return;
      select(deaths[choice.selectedIndex]);
      const list = body.querySelector("ol");
      list.scrollTop = list.scrollHeight;
    };
    return panel;
  }

  window.ReplayTimeline = { create };
})();
