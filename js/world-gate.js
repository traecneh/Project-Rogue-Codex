// An upright interpretation of the four Large Portal tiles (object IDs 24–31).
// Paint the landscape and carved stone once per size, then animate the gate and its visitor.
window.createWorldGate = function createWorldGate(canvas, state, reduced) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  const scenery = document.createElement("canvas");
  const stone = scenery.getContext("2d");
  const copy = canvas.parentElement.querySelector(".gate-copy");
  const treads = [];
  const creatures = window.createGateCreatures(canvas, reduced, treads);
  let launchAt = performance.now() - state.offsetMs;
  const TAU = Math.PI * 2;
  const { sin, cos, round, floor, hypot, max, min } = Math;
  let w, h, x, y, radius, small, seed, frame, timer;
  let visible = true;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (g, a, b, width, height, color) => {
    g.fillStyle = color;
    g.fillRect(round(a), round(b), round(width), round(height));
  };
  const pixel = (g, a, b, color) => box(g, a, b, 1, 1, color);
  function line(g, a, b, u, v, color, weight = 1) {
    const n = max(1, Math.ceil(max(Math.abs(u - a), Math.abs(v - b))));
    for (let i = 0; i <= n; i++) box(g, a + ((u - a) * i) / n, b + ((v - b) * i) / n, weight, weight, color);
  }
  function light(g, a, b, size, color, opacity = 1) {
    const glow = g.createRadialGradient(a, b, 0, a, b, size);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color + "00");
    g.globalAlpha = opacity;
    box(g, a - size, b - size, size * 2, size * 2, glow);
    g.globalAlpha = 1;
  }
  function pine(a, b, height, color) {
    box(stone, a, b - height, 1, height, color);
    for (let j = 3; j < height - 1; j++) {
      const width = floor(j * (0.09 + (j % 6) * 0.028) * (0.8 + random() * 0.4));
      box(stone, a - width, b - height + j, width * 2 + 1, 1, color);
    }
  }
  function landscape() {
    const sky = stone.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#050e20");
    sky.addColorStop(0.38, "#153252");
    sky.addColorStop(0.67, "#6d9ca6");
    sky.addColorStop(0.93, "#213345");
    box(stone, 0, 0, w, h, sky);
    light(stone, x, y, 2.1 * radius, "#349770", 0.54);
    for (let i = 0; i < w * 0.52; i++) {
      const a = random() * w,
        b = random() * h * 0.61;
      pixel(stone, a, b, random() > 0.42 ? "#a4d8ff8f" : "#f8d693cc");
      if (i % 24 === 2) {
        line(stone, a, b - 2, a, b + 2, "#b0dbec80");
        line(stone, a - 1, b, a + 1, b, "#c0ecff94");
        pixel(stone, a, b, "#fff3be");
      }
    }
    for (let i = 0; i < 44; i++) {
      const a = random() * w,
        b = y + (random() - 0.5) * 1.5 * radius;
      for (let j = 0; j < 6; j++) box(stone, a + random() * 21, b + random() * 4, random() * 26, 1, "#c8ecff10");
    }
    for (let layer = 0; layer < 4; layer++) {
      const color = ["#35536c", "#243e54", "#152d40", "#0b1d2c"][layer];
      let drift = 0;
      for (let a = 0; a < w; a++) {
        drift = drift * 0.9 + (random() - 0.5) * 3;
        const b = round(
          y +
            (layer * 0.29 - 0.05 + sin(a * 0.079 + layer) * 0.17 + cos(a * 0.197 + layer * 21) * 0.08) * radius +
            drift,
        );
        box(stone, a, b, 1, h, color);
        if (!layer && random() > 0.51) box(stone, a, b, 1, random() * 4, "#a8cad05c");
        if (layer >= 2 && random() > 0.83) pine(a, b + 2, 4 + random() * radius * 0.53, color);
      }
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 27; j++) {
        const distance = 1.6 + random() * 2.9;
        pine(x + side * radius * distance, y + radius, (0.28 + random() * 1.58) * radius, "#071520");
      }
    }
    const floorY = round(y + radius * 0.64);
    box(stone, 0, floorY, w, h, "#101925");
    for (let a = 0; a < w; a++) {
      const rise = round(random() * 3 + Math.abs(a - x) * 0.04);
      box(stone, a, floorY - rise, 1, rise, "#101925");
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 80; j++) {
        const a = x + side * (1 + random() * 1.4) * radius,
          b = floorY + random() * (h - floorY);
        if (Math.abs(a - x) < radius * 0.95 + (b - floorY) * 1.35) continue;
        const size = 2 + random() * 9;
        box(stone, a, b, size, random() * 6, "#060f1a");
        box(stone, a, b, size, 1, "#223140");
      }
    }
    staircase(floorY);
    // Vignette the sky on the side of the typeset countdown.
    const shade = small ? stone.createLinearGradient(0, 0, 0, h) : stone.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "#081321eb");
    shade.addColorStop(small ? 0.31 : 0.36, "#091523e6");
    shade.addColorStop(small ? 0.44 : 0.53, "#081425ac");
    shade.addColorStop(small ? 0.61 : 0.69, "#09132000");
    box(stone, 0, 0, w, h, shade);
  }

  // The landing and the exposed tops of the stairs are also the creatures' walkable path.
  function staircase(top) {
    treads.length = 0;
    let distance = (top - y) / radius, half = round(radius * 1.06);
    for (let i = 0; i < 4 || top < h; i++) {
      // Keep the upper landing deep, then widen the lower steps toward the viewer.
      distance += i === 0 ? 0.33 : 0.19 * Math.pow(1.18, i - 1);
      const bottom = y + round(radius * distance);
      const front = round(radius * (1.23 + (distance - 0.97) * 1.34));
      const face = round((bottom - top) * (i === 0 ? 0.24 : 0.37));
      const lip = bottom - face;
      treads.push({ top, lip });
      pave(top, lip, face, half, front, i);
      half = front;
      top = bottom;
    }
    const start = treads[0].top;
    box(stone, x - radius * 0.57, start, radius * 1.14, 2, "#0f282b");
    box(stone, x - radius * 0.39, start, radius * 0.78, 1, "#afffc3");
  }

  function pave(top, lip, face, back, front, row) {
    const colors = ["#354654", "#394d5a", "#3b4c59", "#425360", "#40505e"];
    const count = row === 0 ? 5 : 7;
    // Alternate full and half blocks at the edges. Each joint recedes in perspective.
    const joint = (k) => max(-1, min(1, (2 * k - count - (row % 2)) / count));
    for (let k = 0; k < count + (row % 2); k++) {
      const left = joint(k), right = joint(k + 1);
      const grey = colors[floor(random() * colors.length)];
      const bevel = random() > 0.5 ? "#758997" : "#657b88";
      for (let j = top; j < lip; j++) {
        const width = back + ((front - back) * (j - top)) / max(1, lip - top - 1);
        const a = x + round(left * width), b = x + round(right * width);
        box(stone, a, j, b - a, 1, j === lip - 1 ? bevel : j === top ? "#1b2d37" : grey);
        pixel(stone, a, j, "#101f2d");
        if (j > top + 1) pixel(stone, a + 1, j, "#77889270");
        if (j === top || j === lip - 1) continue;
        for (let n = 0; n < floor((b - a) / 14); n++) {
          const p = a + 2 + random() * (b - a - 6);
          box(stone, p, j, 1 + random() * 2, 1, random() > 0.46 ? "#bbd4d925" : "#1b2b3e5c");
        }
      }
      const a = x + round(left * front), width = x + round(right * front) - a;
      box(stone, a, lip, width, face, "#07121f");
      box(stone, a + 1, lip + 1, width - 2, face - 2, random() > 0.46 ? "#1a2836" : "#162434");
      box(stone, a + 1, lip + 1, width - 2, 1, "#324352");
      if (face > 4) box(stone, a + 2, lip + 2, 2, face - 3, "#41526055");
      if (width > 12 && random() < 0.42) {
        const chip = a + 5 + round(random() * (width - 10));
        box(stone, chip, lip - 1, 3, 1, "#394955");
        pixel(stone, chip + 1, lip - 2, "#263849");
      }
    }
  }

  function pedestal(cx, base, half, height, warm) {
    const a = cx - half, b = base - height, width = half * 2;
    const side = cx < x ? 1 : -1;
    const near = side === 1 ? a + width - 4 : a + 1;
    // The cool stone supports slope back toward the ring. The fire pits sit on shorter blocks.
    if (!warm) {
      const anchor = cx - side * 4;
      for (let j = 0; j < 4; j++) {
        box(stone, anchor - half - 2 + j * side, b - 4 + j, width + 4, 1, "#536774");
        pixel(stone, anchor - side * half + j * side, b - 4 + j, "#79c6a8");
      }
      box(stone, anchor - half - 2, b - 4, width + 4, 1, "#899ca1");
      box(stone, anchor - half, b - 5, width, 1, "#142432");
    }
    box(stone, a - 5, base - 1, width + 10, 4, "#05101a88");
    box(stone, a, b + 3, width, height - 1, "#09111b");
    box(stone, a + 1, b + 3, width - 2, height - 3, "#354554");
    box(stone, a + 3, b + 5, width - 6, height - 7, "#293540");
    box(stone, near, b + 2, 3, height - 2, warm ? "#89573d" : "#456762");
    box(stone, a - 2, base - 3, width + 4, 4, "#0e1926");
    box(stone, a - 1, base - 3, width + 2, 1, "#71848a");
    box(stone, a - 1, base - 2, width + 2, 2, "#3a4956");
    box(stone, a - 1, b, width + 2, 5, "#0e1822");
    box(stone, a, b, width, 3, warm ? "#6d5141" : "#657781");
    box(stone, a + 2, b - 1, width - 4, 1, warm ? "#a3754b" : "#99a7a8");
    box(stone, a, b + 2, width, 1, "#475664");
    box(stone, near, b, 3, 2, warm ? "#bd9253" : "#78ae93");
    if (!warm) {
      box(stone, cx - 3, b + 6, 7, height - 11, "#172737");
      box(stone, cx - 2, b + 7, 5, height - 13, "#41515b");
      box(stone, cx - 1, b + 7, 3, height - 14, "#293943");
    }
  }

  function clipRing(g) {
    g.save();
    g.beginPath();
    g.rect(0, 0, w, treads[0].top);
    g.clip();
  }

  const stones = [];
  const torches = [];
  function masonry() {
    // A shallow bevel, offset rear rim and eight projecting keystones give
    // the gate the silhouette of the four map quarters viewed from the path.
    const r = radius,
      rx = 0.91;
    clipRing(stone);
    for (let dy = -r - 4; dy <= r; dy++)
      for (let dx = -r - 3; dx <= r + 6; dx++) {
        const distance = hypot(dx / rx, dy) / r;
        const back = hypot((dx - 4) / rx, dy + 1) / r;
        const a = x + dx,
          b = y + dy;
        if (back < 1.01 && distance >= 1) pixel(stone, a, b, back > 0.965 ? "#080c15" : "#182434");
        if (distance >= 1 || distance < 0.679) continue;
        const angle = Math.atan2(dy, dx / rx);
        const seam = Math.abs(sin(angle * 12));
        const lit = cos(angle + 2.15);
        const color = lit + 0.7 * random();
        let shade = color > 1.27 ? "#838b91" : color > 0.6 ? "#606e7b" : color > 0 ? "#485562" : "#303d4c";
        if (distance > 0.971) shade = lit > 0.44 ? "#a0aeb4" : "#1b2737";
        if (distance < 0.937) shade = "#152435";
        if (distance < 0.9) shade = color > 1 ? "#465567" : "#293949";
        if (distance < 0.827) shade = "#101925";
        if (distance < 0.786) shade = lit > 0 ? "#4b585b" : "#677677";
        if (distance < 0.753) shade = "#253c40";
        if (distance < 0.718) shade = "#619d89";
        if (distance < 0.693) shade = "#b9ffc7";
        if (seam < 0.13 && distance > 0.708) shade = "#0e1723";
        if (distance > 0.82 && distance < 0.96 && random() > 0.93) shade = "#8b8878";
        pixel(stone, a, b, shade);
      }
    for (let k = 0; k < 8; k++) {
      const angle = (k * TAU) / 8 - TAU / 4;
      const u = cos(angle),
        v = sin(angle);
      const cx = round(x + u * r * 0.89 * rx),
        cy = round(y + v * r * 0.89);
      const size = round(r * (k % 2 ? 0.165 : 0.187));
      // The travel portal has solid, chamfered stones with a split across the sides.
      const side = k === 2 || k === 6;
      const span = size + 4;
      for (let j = -span; j <= span; j++)
        for (let i = -span; i <= span; i++) {
          const along = i * u + j * v;
          const across = i * v - j * u;
          const a = Math.abs(along) * (side ? 0.82 : 1);
          const b = Math.abs(across) * (1 - along * 0.015);
          const edge = max(a, b, (a + b) * 0.65);
          if (edge > size + 1) continue;
          const lit = i * 0.5 + j < 0;
          let color = random() < 0.09 ? "#475360" : j < -size * 0.32 ? "#636f78" : "#525d67";
          if (edge > size - 3) color = lit ? "#818b91" : "#2a3440";
          if (edge > size - 1) color = lit ? "#a1a9aa" : "#192431";
          if (edge > size || (side && j === 0)) color = "#0a131f";
          else if (side && j === 1) color = "#899395";
          else if (along < -size + 2) color = "#73c9a3";
          pixel(stone, cx + i, cy + j, color);
        }
      stones.push({ cx, cy, size, u, v });
    }
    stone.restore();
    for (const side of [-1, 1]) {
      const foot = x + side * round(r * 0.665);
      pedestal(foot, round(y + r * 0.8), round(r * 0.175), round(r * 0.29), false);
      light(stone, foot - side * r * 0.17, y + r * 0.62, r * 0.2, "#54eb9b", 0.32);
      const a = round(x + side * r * 1.29),
        b = round(y + r * 0.37),
        base = treads[2].lip - round(r * 0.04),
        height = round(r * 0.165),
        tall = base - height - b,
        wide = round(r * 0.18);
      pedestal(a, base, round(r * 0.245), height, true);
      light(stone, a, base - height, r * 0.47, "#ef7b2d", 0.23);
      torches.push({ a, b });
      light(stone, a, b - 4, r * 0.78, "#ee671b", 0.42);
      box(stone, a - wide + 1, b, wide * 2 - 1, tall, "#0b1420");
      box(stone, a - wide + 3, b, wide, tall, "#3e3730");
      for (let i = 0; i < 5; i++) {
        const level = b + round((tall * i) / 5);
        box(stone, a - wide + 2, level, 2 * wide - 3, 2, "#1c1921");
        box(stone, a - wide + 2, level + 2, wide, 1, "#736045");
      }
      for (const level of [b + 3, b + tall - 3]) {
        box(stone, a - wide - 1, level, wide * 2 + 3, 5, "#201f24");
        box(stone, a - wide - 1, level, wide * 2 + 3, 1, "#796042");
      }
      for (let j = 0; j < 6; j++) {
        const s = wide + 3 - floor(j * 0.93);
        box(stone, a - s, b + j, s * 2 + 1, 1, j === 0 ? "#ffc368" : j === 2 ? "#794125" : "#23191a");
      }
      box(stone, a, b + 7, 1, max(1, tall - 13), "#9d6135");
    }
  }
  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    // In the stacked layout the copy's bottom padding reserves the entire scene.
    small = copy.offsetWidth > width * 0.7;
    const scale = max(1, width / 660, height / 330);
    w = canvas.width = scenery.width = round(width / scale);
    h = canvas.height = scenery.height = round(height / scale);
    creatures.resize(width, height);
    x = round(w * (small ? 0.5 : 0.782));
    const slot = small
      ? min(width * 0.28, parseFloat(getComputedStyle(copy).paddingBottom) * 0.338) / scale
      : min(w * 0.117, h * 0.35);
    radius = max(1, round(slot));
    // Leave the bottom step clear below the leading boss.
    y = round(min(small ? h : h * 0.45, h - radius * 1.64));
    seed = 42;
    torches.length = stones.length = 0;
    landscape();
    masonry();
    draw(performance.now());
  }

  function torch(a, b, t) {
    const size = radius * 0.38;
    light(ctx, a, b - 6, radius * 0.57, "#ff8214", 0.54 + sin(t * 7 + a) * 0.07);
    for (let j = 0; j < 3; j++) {
      for (let i = -4 + j; i <= 4 - j; i++) {
        const height = size * (1 - Math.abs(i) * 0.15) * (0.95 + 0.16 * sin(i * 7 + t * 11 + a) - 0.22 * j);
        for (let k = 1; k <= height; k++) {
          const drift = sin(t * 7 + k * 0.39 + i * 0.17 + a) * k * 0.19;
          pixel(ctx, a + i + drift, b - k, ["#ff5616", "#ffb728", "#fff5ae"][j]);
        }
      }
    }
    for (let i = 0; i < 11; i++) {
      const f = (t * 0.64 + i * 0.39) % 1;
      pixel(ctx, a + sin(f * 7 + i * 21) * 8, b - 3 - f * size * 2.5, i % 2 ? "#ffde81" : "#ed913a");
    }
  }

  const stages = { waiting: 1, week: 3, day: 5, hour: 7, final: 8, open: 8 };
  const palettes = [
    ["#092e32", "#09513f", "#0f7956", "#12a66b", "#41d388", "#8ff0a1", "#d1ffbf", "#f2ffdc"],
    ["#0b4535", "#0e7044", "#239346", "#35b159", "#66d978", "#a5f585", "#d5ff97", "#ffffcf"],
  ];
  function aperture(t, power, burst) {
    const r = radius * 0.683;
    const palette = palettes[power === 8 ? 1 : 0];
    const speed = 1 + power * 0.09;
    // Logarithmic spiral arms and a rippled core, clipped to the gate's inner bevel.
    for (let j = -floor(r); j <= r; j++) {
      const limit = floor(Math.sqrt(r * r - j * j) * 0.91);
      for (let i = -limit; i <= limit; i++) {
        const u = i / (r * 0.91),
          v = j / r;
        const d = Math.sqrt(u * u + v * v);
        const angle = Math.atan2(v, u);
        const spiral = angle * 3 - 7 * Math.log(d + 0.13) + t * speed;
        const wave = sin(spiral + sin(spiral * 1.64 + d * 6 + t) * 0.62);
        const grain = sin(i * 0.8 + t * 1.9 + cos(j * 0.58)) * sin(j * 0.45 - t * 1.5);
        const charge = power * 0.07 + burst * 4;
        const value = 1.8 + wave * 1.43 + grain + Math.pow(d, 5) * 3.7 + sin(spiral * 2 + d * 9) * 0.53 + charge;
        pixel(ctx, x + i, y + j, palette[min(7, max(0, floor(value)))]);
      }
    }
    const sparkCount = 44 + power * 9;
    for (let j = 0; j < sparkCount; j++) {
      const k = (t * 0.147 + j * 0.428) % 1;
      const angle = t * -0.43 + j * 7 + Math.log(k + 0.2) * 2;
      const distance = r * (0.2 + k * 0.77);
      pixel(ctx, x + cos(angle) * 0.91 * distance, y + sin(angle) * distance, j % 2 ? "#d8ffca" : "#89ff94");
    }
    const glow = power === 8 ? "#ccff7e" : "#6cf19d";
    light(ctx, x, y, radius * 1.54, glow, 0.12 + power * 0.019 + sin(t * 1.55) * 0.035);
  }

  function reflection(t, power) {
    const start = treads[0].top;
    const glow = power === 8 ? "#b5ff73" : "#61ff9c";
    const strength = 0.51 + 0.027 * power + sin(t * 1.55) * 0.04;
    // Light catches only the horizontal surfaces. Keep the front faces in shadow.
    ctx.save();
    ctx.translate(x, start);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.9);
    pool.addColorStop(0, glow);
    pool.addColorStop(1, glow + "00");
    ctx.fillStyle = pool;
    treads.forEach(({ top, lip }, i) => {
      if (top - start > radius * 0.9) return;
      // The reflection widens from between the two supports toward the viewer.
      ctx.save();
      ctx.scale(0.57 + i * 0.25, 1);
      ctx.globalAlpha = strength * (1 - i * 0.18);
      ctx.fillRect(-radius, top - start, 2 * radius, lip - top);
      ctx.restore();
    });
    ctx.restore();
    for (let i = 0; i < 58; i++) {
      const step = i % 4, { top, lip } = treads[step];
      const dx = sin(i * 26.3 + t * 0.34);
      const row = top + floor(((i * 0.618) % 1) * (lip - top));
      ctx.globalAlpha = (1 - Math.abs(dx)) * strength * (1 - step * 0.23);
      box(ctx, x + dx * radius * 0.46, row, 1 + Math.abs(sin(i * 17)) * radius * 0.06, 1, "#a3ffc2");
    }
    ctx.globalAlpha = 1;
    // The eighth stone is buried. Its charge lights the threshold instead.
    if (power === 8) box(ctx, x - radius * 0.27, start, radius * 0.54, 1, "#cdffdd");
  }

  function draw(ms) {
    const t = reduced.matches ? 0 : ms * 0.001;
    const power = stages[state.phase];
    const elapsed = reduced.matches ? state.offsetMs / 1000 : (ms - launchAt) / 1000;
    const open = state.phase === "open";
    const burst = open && !reduced.matches ? max(0, 1 - elapsed / 1.25) : 0;
    ctx.drawImage(scenery, 0, 0);
    clipRing(ctx);
    aperture(t, power, burst);
    stones.forEach(({ cx, cy, size, u, v }, index) => {
      if (index === 4 || [0, 1, 3, 5, 7, 6, 4, 2][index] >= power) return;
      const a = cx - u * size * 0.76,
        b = cy - v * size * 0.76;
      light(ctx, a, b, size * 1.75, "#88ffbd", 0.48 + sin(t * 2 + index) * 0.13);
      const half = round(size * 0.48);
      line(ctx, a - v * half, b + u * half, a + v * half, b - u * half, "#cdffdd");
    });
    ctx.restore();
    reflection(t, power);
    for (const { a, b } of torches) torch(a, b, t);
    for (let i = 0; i < 24 + power * 4; i++) {
      const f = (i * 0.637 + t * 0.13) % 1;
      const a = x + sin(i * 4.27 + t * 0.12) * radius * (0.76 + f * 0.89);
      const b = y + radius * (1.15 - f * 2.36);
      pixel(ctx, a, b, i % 3 ? "#a3fac47a" : "#f7ca75cb");
    }
    if (state.phase === "final") {
      const p = (10 - state.left) / 10;
      light(ctx, x, y, radius * (1.5 + p), "#beffa0", 0.12 + p * 0.3);
      for (let i = 0; i < 36; i++) {
        const d = radius * (0.4 + ((i * 0.389 - ((t * 0.42) % 1) + 1) % 1));
        const a = i * 7.15;
        line(ctx, x + cos(a) * d, y + sin(a) * d, x + cos(a) * (d + 3), y + sin(a) * (d + 3), "#e2ffba9c");
      }
    }
    creatures.draw(ctx, x, y, radius, ms, state, elapsed);
    if (burst) {
      light(ctx, x, y, radius * (1 + 4 * (1 - burst)), "#ffefb5", burst * 0.85);
      const outer = radius * (1 - burst) * 2.4;
      ctx.globalAlpha = min(1, burst * 2);
      for (let i = 0; i < 150; i++) {
        const a = (i * TAU) / 150;
        const d = outer * (1 + sin(i * 73) * 0.17);
        box(ctx, x + cos(a) * d, y + sin(a) * d, 2, 2, "#ffeb9e");
      }
      ctx.globalAlpha = 1;
    }
  }
  function animate(ms) {
    draw(ms);
    const entrance = state.phase === "open" && ms - launchAt < 7200;
    const fps = entrance ? 30 : state.phase === "final" || creatures.active ? 24 : 12;
    timer = setTimeout(
      () => {
        frame = requestAnimationFrame(animate);
      },
      max(0, 1000 / fps - (performance.now() - ms) - 7),
    );
  }
  function sync() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    creatures.pause(!visible || document.hidden);
    if (!visible || document.hidden || !w) return;
    if (reduced.matches) draw(performance.now());
    else animate(performance.now());
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  visibility.observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  resize();
  sync();
  return {
    visitorNames: creatures.names,
    previewVisitor(name) {
      creatures.preview(name);
      sync();
    },
    get visitorMode() {
      return creatures.mode;
    },
    update(next) {
      launchAt = performance.now() - next.offsetMs;
      const changed = state.phase !== next.phase;
      state = next;
      if (changed && (next.phase === "final" || next.phase === "open")) creatures.preview("");
      if (changed || state.phase === "final" || state.phase === "open" || (reduced.matches && creatures.active))
        sync();
    },
  };
};
