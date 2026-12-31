// The browser plays each original monster GIF on its own clock. Drawing an animated
// GIF straight into the landscape canvas would only display its first frame.
window.createGateCreatures = function createGateCreatures(canvas, reduced, treads) {
  "use strict";
  const cast = [
    { name: "Balron", size: 1.31, hover: 0.09 },
    { name: "Rune Warrior", size: 1.24 },
    { name: "Dune Lord", size: 1.36 },
    { name: "Abyssal Ravager", size: 1.29 },
    { name: "Obsidian Ravager", size: 1.28 },
    { name: "Void Disciple", size: 1.29, hover: 0.11 },
    { name: "Cinderbone Harrower", size: 1.12, hover: 0.31 },
  ];
  const kelvor = { name: "Gen Kelvor", size: 1.52 };
  const leviathan = { name: "Obsidian Leviathan", size: 1.64 };
  const visit = 7;
  const { min, max, round, sin } = Math;
  function ease(t, start, end) {
    const u = min(1, max(0, (t - start) / (end - start)));
    return u * u * (3 - 2 * u);
  }

  // A single layer for visitors and two for the finale. Reuse the front one for guests.
  function slot() {
    const node = document.createElement("span");
    node.className = "gate-creature";
    node.setAttribute("aria-hidden", "true");
    node.hidden = true;
    const img = new Image();
    img.alt = "";
    const still = document.createElement("canvas");
    still.width = still.height = 16;
    still.hidden = true;
    img.onload = () => {
      const ctx = still.getContext("2d");
      ctx.clearRect(0, 0, 16, 16);
      ctx.drawImage(img, 0, 0);
    };
    node.append(img, still);
    canvas.after(node);
    return { node, img, still };
  }
  const front = slot(),
    back = slot();
  let scaleX, scaleY;
  function resize(width, height) {
    scaleX = width / canvas.width;
    scaleY = height / canvas.height;
  }

  // Travel across the flat stones, dropping over each lip in the last part of a stride.
  // Hovering creatures glide over the same steps. Only their shadows touch the ground.
  function descent(monster, y, r, advance) {
    const last = monster === leviathan ? 3 : 2;
    const end = treads[last].top + (treads[last].lip - treads[last].top) * 0.55;
    const entry = y + r * 0.39;
    const distance = entry + advance * (end - entry);
    if (monster.hover) return distance;
    for (let i = 0; i < last; i++) {
      const { top, lip } = treads[i];
      const next = treads[i + 1].top;
      if (distance < top || distance > next) continue;
      // Keep moving on the tread, then settle onto the next one.
      const stride = (distance - top) / (next - top);
      return top + (lip - top) * stride + (next - lip) * ease(stride, 0.58, 1);
    }
    return distance;
  }

  // Snap the resting sprite to whole multiples of 16 CSS pixels.
  function show(slot, monster, ctx, x, y, r, offset, advance, alpha, hover = 0) {
    const { node, img, still } = slot;
    const feet = descent(monster, y, r, advance);
    const cx = x + r * offset, base = feet - hover * r;
    const size = 16 * max(1, round((monster.size * r * scaleX) / 16));
    const edge = round((1 - advance) * 0.78 * r * scaleX + advance * size);
    if (node.dataset.monster !== monster.name) {
      node.dataset.monster = monster.name;
      img.src = "images/monsters/" + monster.name + ".gif";
    }
    if (img.hidden !== reduced.matches) {
      img.hidden = reduced.matches;
      still.hidden = !reduced.matches;
    }
    slot.shown = true;
    node.style.left = round(cx * scaleX - edge / 2) + "px";
    node.style.top = round(base * scaleY - edge) + "px";
    node.style.width = edge + "px";
    node.style.opacity = alpha;
    // A shadow anchors the untouched sprite. Backlighting stays behind the pixel art.
    ctx.save();
    ctx.globalAlpha = advance * alpha;
    const reach = (edge / scaleX) * 0.84;
    const lift = base - (edge / scaleY) * 0.44;
    const halo = ctx.createRadialGradient(cx, lift, 0, cx, lift, reach);
    halo.addColorStop(0, "#a2ffd7ad");
    halo.addColorStop(0.58, "#88ffcc55");
    halo.addColorStop(1, "#88ffcc00");
    ctx.fillStyle = halo;
    ctx.fillRect(cx - reach, lift - reach, 2 * reach, 2 * reach);
    // Let the shadow slide across a lip without painting the vertical face.
    ctx.beginPath();
    for (const { top, lip } of treads) ctx.rect(0, top, canvas.width, lip - top);
    ctx.clip();
    ctx.globalAlpha = alpha * ease(feet, treads[0].top, treads[0].top + r * 0.1) * (1 - hover);
    ctx.fillStyle = "#030811c9";
    ctx.beginPath();
    ctx.ellipse(cx, feet, (edge / scaleX) * 0.42, r * 0.064, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
    return base;
  }

  function reveal(ctx, x, y, r, elapsed) {
    if (elapsed < 0) {
      if (!reduced.matches && elapsed > -4)
        show(front, kelvor, ctx, x, y, r, 0, 0, 0.65 * ease(elapsed, -4, -1));
      return;
    }
    const t = reduced.matches ? 8 : elapsed;
    const left = ease(t, 0, 3.1);
    const right = ease(t, 2.5, 6.2);
    // Leave through the middle of the landing before splitting to opposite sides.
    if (t > 2.25) show(back, leviathan, ctx, x, y, r, 0.85 * ease(right, 0.27, 1), right, ease(t, 2.25, 3.2));
    show(front, kelvor, ctx, x, y, r, -0.85 * ease(left, 0.32, 1), left, 0.65 + 0.35 * ease(t, 0, 0.6));
  }

  function paint(ctx, x, y, r, monster, t, side) {
    const advance = ease(t, 0.45, 3.3);
    const dissolve = ease(t, 5.4, 7);
    const hover = monster.hover ? monster.hover + (reduced.matches ? 0 : 0.04 * sin(t * 4)) : 0;
    const dx = side * 0.16 * advance;
    const base = show(front, monster, ctx, x, y, r, dx, advance, ease(t, 0, 0.75) * (1 - dissolve), hover);
    if (!dissolve) return;
    ctx.save();
    ctx.globalAlpha = sin(dissolve * Math.PI);
    for (let i = 0; i < 48; i++) {
      const rise = (i * 0.618 + t * 0.61) % 1;
      const u = dx + sin(i * 7.9) * (0.41 + 0.3 * rise);
      ctx.fillStyle = i % 3 ? "#92ffb5" : "#ffe798";
      ctx.fillRect(round(x + r * u), round(base - r * rise * 1.48), i % 5 ? 1 : 2, 2);
    }
    ctx.restore();
  }

  // Sample without replacement. The first draw of the next round cannot repeat the last visitor.
  let bag = [],
    last;
  function choose() {
    if (!bag.length) bag = cast.slice();
    const options = bag.filter((m) => m !== last);
    last = options[Math.floor(Math.random() * options.length)];
    bag.splice(bag.indexOf(last), 1);
    return last;
  }
  let timer = performance.now() + 4000 + Math.random() * 3000;
  let current,
    side,
    preview = "",
    pausedAt;
  function start(monster, ms) {
    current = monster;
    side = Math.random() < 0.5 ? -1 : 1;
    timer = ms;
  }
  function reset(ms) {
    current = null;
    preview = "";
    timer = ms + 12000 + Math.random() * 12000;
  }
  return {
    names: cast.map((m) => m.name),
    preview(value) {
      const ms = pausedAt ?? performance.now();
      const monster = value === "all" ? cast[0] : cast.find((m) => m.name === value);
      if (!monster) return reset(ms);
      preview = value;
      start(monster, ms);
    },
    pause(hidden) {
      const ms = performance.now();
      if (hidden) pausedAt ??= ms;
      else if (pausedAt != null) {
        timer += ms - pausedAt;
        pausedAt = null;
      }
    },
    resize,
    draw(ctx, x, y, r, ms, state, elapsed) {
      front.shown = back.shown = false;
      if (state.phase === "final" || state.phase === "open") {
        reveal(ctx, x, y, r, state.phase === "open" ? max(0, elapsed) : min(-0.001, elapsed));
      } else {
        visitGate(ctx, x, y, r, ms, reduced.matches, state.left);
      }
      for (const slot of [front, back]) {
        if (slot.node.hidden === slot.shown) slot.node.hidden = !slot.shown;
      }
    },
    get active() {
      return !!current;
    },
    get mode() {
      return preview;
    },
  };
  function visitGate(target, cx, cy, radius, ms, still, remaining) {
    if (pausedAt != null) ms = pausedAt;
    if (remaining <= 10 || (!current && remaining <= 10 + visit)) {
      if (current) reset(ms);
      return;
    }
    if (still && !preview) return;
    if (!current && ms >= timer) start(choose(), ms);
    if (!current) return;
    const t = (ms - timer) / 1000;
    if (t >= visit) {
      const next = cast[cast.indexOf(current) + 1];
      if (preview === "all" && next && remaining > 11 + visit) start(next, ms + 600);
      else reset(ms);
      return;
    }
    if (t >= 0) paint(target, cx, cy, radius, current, still ? 4.2 : t, side);
  }
};
