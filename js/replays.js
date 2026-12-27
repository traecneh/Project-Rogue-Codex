(() => {
  "use strict";
  // Keep old GitHub Pages bookmarks working. Forward only replay fragments,
  // never sign-in results or arbitrary query parameters.
  const viewerPath = "pages/General/replays.html";
  const viewerUrl = window.RogueCodexUtils.pageHref(viewerPath);
  if (viewerUrl !== viewerPath) {
    const link = ReplaySharing.target();
    const hash = link && /^[a-f0-9]{32}$/.test(link.id)
      ? "#replay=" + link.id + (link.at ? "&t=" + link.at / 1000 : "") : "";
    location.replace(viewerUrl + hash);
    return;
  }
  const $ = (id) => document.getElementById(id);
  const routeMap = new Image();
  let drawTerrain, terrainPending = false;
  const sprites = new Image();
  const lootImages = new Map();
  const { ReplayReader } = window;
  const { lastAt, indexAt, viewRadius, playerLabel, opponentLabel } = ReplayReader;
  const viewTiles = viewRadius * 2 + 1;
  const spriteSize = 16;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let replayCatalog, monsterRoles, comparison;
  const mobName = (id) => replayCatalog.monsters[id] || "Monster " + id;
  const fmt = (v) => v.toLocaleString("en-US");
  const playerBlue = "#85c6ff";
  let scene = {};
  const selection = new Set();
  const windows = new WeakMap();
  let duels = [], duelIndex = -1, duelPlayer;
  const labels = {
    0: "Weapon",
    11: "Armor",
    12: "Helm",
    13: "Shield",
    14: "Legs",
    15: "Gauntlets",
    16: "Trinket",
  };

  const rarityNames = ["Common", "Rare", "Epic", "Mythical", "Ascendant"];
  const localDate = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const npcRole = (id) =>
    typeof id === "string" ? id.replace("Monster|", "") : replayCatalog.npcs[id] || "NPC " + id;
  const npcColor = (role) =>
    role === "Player" ? playerBlue : role === "Loot"
      ? "#e8bd72"
      : monsterRoles.has(role)
        ? "#ff8d79"
        : role.includes("Guard")
          ? "#95c9f4"
          : role === "Banker"
            ? "#83e3b3"
            : role === "Auctioneer"
              ? "#f5a1cb"
              : "#d6def0";
  const itemTip = node("div");
  itemTip.id = "replayItemTip";
  itemTip.setAttribute("role", "tooltip");
  itemTip.hidden = true;
  document.body.append(itemTip);
  let tipTarget;
  function hideItemTip() {
    itemTip.hidden = true;
    tipTarget?.removeAttribute("aria-describedby");
    tipTarget = null;
  }
  function positionItemTip() {
    if (!tipTarget) return;
    const r = tipTarget.getBoundingClientRect();
    const panel = tipTarget.closest("#equipment, #backpack, .pickup-list")?.getBoundingClientRect();
    if (
      r.bottom <= Math.max(0, panel?.top ?? 0) ||
      r.top >= Math.min(innerHeight, panel?.bottom ?? innerHeight)
    ) {
      hideItemTip();
      return;
    }
    const x = r.left + (r.width - itemTip.offsetWidth) / 2;
    const y = r.top - itemTip.offsetHeight - 8;
    itemTip.style.left = Math.max(8, Math.min(x, innerWidth - itemTip.offsetWidth - 8)) + "px";
    itemTip.style.top =
      Math.max(8, Math.min(y >= 8 ? y : r.bottom + 8, innerHeight - itemTip.offsetHeight - 8)) + "px";
  }
  function attachTip(el, populate) {
    el.type = "button";
    function show() {
      if (tipTarget === el) return;
      hideItemTip();
      tipTarget = el;
      populate();
      itemTip.hidden = false;
      el.setAttribute("aria-describedby", itemTip.id);
      positionItemTip();
    }
    el.onfocus = el.onclick = show;
    // Touch browsers synthesize a mouseleave immediately after a tap.
    el.onpointerenter = (event) => {
      if (event.pointerType === "mouse") show();
    };
    el.onpointerleave = el.onblur = (event) => {
      if (event.type === "pointerleave" && event.pointerType !== "mouse") return;
      if (el === tipTarget) hideItemTip();
    };
  }
  function attachItemTip(el, row) {
    attachTip(el, () => {
      const heading = node("strong", row.name);
      heading.dataset.tier = row.rarity;
      const stats = node("div", null, "rolled-stats");
      for (const [i, label] of ["STR", "DEX", "CON"].entries()) {
        const stat = node("span", label + " ");
        stat.append(node("b", "+" + fmt(row.rolls[i])));
        stats.append(stat);
      }
      itemTip.replaceChildren(heading, stats);
      const lines = [["Innate", row.innate], ["Additional", row.additional]];
      if (row.mastery != null) {
        lines.push(["Mastery", ReplayReader.masteryLevels[row.mastery]]);
        const keys = ReplayReader.keystones(row.keystoneMask);
        if (keys.length === 1) lines.push(["Keystone", keys[0]]);
        if (keys.length === 3) lines.push(["Offered", keys.join(" · ")]);
      }
      for (const [key, perk] of lines) {
        const line = node("div");
        line.append(node("span", key), node("b", perk));
        itemTip.append(line);
      }
    });
  }
  function populateAppearanceTip() {
    const player = lastAt(clip.appearances, window.ReplayAnalysis.sceneTime(clip, position));
    const portrait = replayCatalog.sprites?.players?.[player?.base];
    function row(frames, fields) {
      const group = node("section", null, "appearance-row");
      if (frames && sprites.naturalWidth) group.append(spriteIcon(frames[0]));
      for (const [label, value] of fields) {
        const field = node("div");
        field.append(node("span", label), node("b", value || "Unknown"));
        group.append(field);
      }
      return group;
    }
    itemTip.replaceChildren(
      ...(clip.localPlayer ? [node("strong", playerLabel(clip.localPlayer))] : []),
      row(portrait, [
        ["Race", player?.race],
        ["Gender", player?.gender],
      ]),
      row(player?.frames, [["Active appearance", player?.name]]),
    );
  }
  attachTip($("appearance"), populateAppearanceTip);
  window.addEventListener("scroll", positionItemTip, true);
  window.addEventListener("resize", positionItemTip);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideItemTip();
  });
  document.addEventListener("pointerdown", (e) => {
    if (tipTarget && !tipTarget.contains(e.target)) hideItemTip();
  });

  function showItems(list, gear) {
    const panel = $(gear ? "equipment" : "backpack");
    if (tipTarget && panel.contains(tipTarget)) hideItemTip();
    panel.replaceChildren();
    if (!list?.length) {
      const empty = document.createElement("p");
      empty.textContent = list ? "Empty" : "No starting data found.";
      panel.append(empty);
      return;
    }
    for (const row of list) {
      const el = document.createElement(row.rolls ? "button" : "div"),
        img = document.createElement(row.img ? "img" : "span");
      el.className = "item";
      if (row.rolls) attachItemTip(el, row);
      if (row.img) {
        img.alt = "";
        img.src = row.img;
      } else img.className = "blank";
      const details = document.createElement("span"),
        name = document.createElement("b");
      details.className = "details";
      name.textContent = row.name;
      if (gear) {
        const label = document.createElement("small");
        label.textContent = labels[row.slot] || "Slot " + row.slot;
        details.append(label);
      }
      details.append(name);
      if (row.imbuement) details.append(node("small", row.imbuement, "imbuement"));
      el.append(img, details);
      const value = document.createElement("span");
      if (gear) {
        value.className = "tier";
        value.dataset.tier = row.rarity;
        value.textContent = rarityNames[row.rarity] || "Unknown";
      } else {
        value.className = "qty";
        value.textContent = row.qty ? "× " + row.qty.toLocaleString("en-US") : "—";
      }
      el.append(value);
      panel.append(el);
    }
  }
  let lastHP, lastDeath,
    lastGear,
    lastBag,
    highlightedPickup,
    lastLog,
    playerView = true;
  function setPanel(id) {
    hideItemTip();
    for (const button of $("tabs").children) {
      const active = button.dataset.panel === id;
      button.setAttribute("aria-pressed", String(active));
      $(button.dataset.panel).hidden = !active;
    }
  }
  function setCamera(next) {
    playerView = next;
    if (!next) loadRouteMap();
    $("deck").classList.toggle("player-view", next);
    $("mapOverlays").hidden = !next;
    $("map").setAttribute(
      "aria-label",
      next
        ? "Player View, 29 by 29 tiles, player in the center"
        : "Route View with the player's 29 by 29 area outlined",
    );
    $("hint").hidden = true;
    $("follow").setAttribute("aria-pressed", String(next));
    $("overview").setAttribute("aria-pressed", String(!next));
  }
  function drawLog(force) {
    const visible = $("misses").checked ? clip.logs : clip.visible;
    const latest = indexAt(visible, position);
    if (latest === lastLog && !force) return;
    // Keep the rolling event log bounded even during longer recordings.
    lastLog = latest;
    const items = [];
    for (let i = latest; i >= 0 && items.length < 250; i--) {
      const e = visible[i],
        button = document.createElement("button"),
        when = document.createElement("time"),
        label = document.createElement("b");
      when.textContent = shortTime(e.time);
      button.title = "Jump to " + stamp(e.time);
      let name = e.txt,
        color = "#e0e8f3";
      if (e.isLoot) color = "#edc789";
      if (e.attack) {
        const outgoing = e.code === 2;
        const opponent = opponentLabel(clip, e.who);
        color = e.miss ? "#a3b1c3" : outgoing ? "#97d0ff" : "#ff9d8e";
        name = e.miss
          ? outgoing
            ? "Missed " + opponent
            : opponent + " missed"
          : (outgoing ? "Dealt " : "Took ") +
            fmt(e.value) +
            (e.element ? " " + e.element : "") +
            (outgoing ? " to " : " from ") +
            opponent;
        if (e.kill) name += " · Likely kill";
      }
      button.style.setProperty("--ink", color);
      label.textContent = name;
      button.append(when, label);
      if (e.extra.length) {
        const desc = document.createElement("small");
        desc.textContent = e.extra.map((x) => x.replace(": ", " ")).join(" · ");
        button.append(desc);
      }
      button.onclick = () => {
        pause();
        jump(e.seek ?? e.time);
      };
      items.push(button);
    }
    if (!items.length) {
      const p = document.createElement(visible.length ? "button" : "p");
      p.textContent = visible.length
        ? "Jump to first event · " + shortTime(visible[0].time)
        : clip.logs.length
          ? "Turn on Misses to see these events."
          : clip.shared && !clip.shared.combat
            ? "Combat was left out of this share."
            : "No combat or pickups in this clip.";
      if (visible.length)
        p.onclick = () => {
          pause();
          jump(visible[0].seek ?? visible[0].time);
        };
      items.push(p);
    }
    $("log").replaceChildren(...items);
    $("log").scrollTop = 0;
  }
  function showFrame(frame) {
    const hp = lastAt(clip.health, frame),
      bag = lastAt(clip.bags, frame),
      gear = lastAt(clip.gears, frame);
    const death = frame !== position ? lastAt(clip.deaths, position) : null;
    if (hp !== lastHP || death !== lastDeath) {
      lastHP = hp;
      lastDeath = death;
      $("health").classList.toggle("death", !!death);
      $("health").textContent = death ? death.txt : hp ? fmt(hp.hp) + " / " + fmt(hp.max) + " HP" : "HP unknown";
      $("meter").hidden = !hp || !!death;
      if (hp) $("meter").firstElementChild.style.width = (100 * hp.hp) / hp.max + "%";
      $("shield").textContent = hp && !death ? fmt(hp.shield) : "—";
    }
    if (bag !== lastBag) {
      lastBag = bag;
      showItems(bag?.rows, false);
      $("bagCount").textContent = bag?.rows?.length ?? "";
    }
    if (highlightedPickup && (position !== bag?.time || !highlightedPickup.isConnected)) {
      highlightedPickup.classList.remove("picked-up");
      highlightedPickup = null;
    }
    if (lastGear === null || gear?.rows !== lastGear?.rows) {
      lastGear = gear;
      showItems(gear?.rows, true);
      const info = document.createElement("div");
      info.id = "gearInfo";
      if (clip.changes.length) {
        const previous = node("button", "‹"),
          next = node("button", "›");
        const i = indexAt(clip.changes, frame);
        const prevChange = i >= 0 ? clip.changes[i - 1] || { time: 0 } : null;
        const nextChange = clip.changes[i + 1];
        for (const [button, change, label] of [
          [previous, prevChange, "Previous"],
          [next, nextChange, "Next"],
        ]) {
          button.disabled = !change;
          button.setAttribute("aria-label", label + " gear change");
          if (!change) continue;
          button.title =
            shortTime(change.time) +
            " · " +
            (change.name || "Starting equipment") +
            " " +
            (change.item || "");
          button.onclick = () => {
            pause();
            jump(change.time);
            const target =
              $("gearInfo").querySelector('[aria-label="' + label + ' gear change"]:enabled') ||
              $("gearInfo").querySelector("button:enabled");
            target?.focus({ preventScroll: true });
          };
        }
        const change = clip.changes[i];
        const text = change ? change.name + " " + (change.item || "") : "Starting equipment";
        info.append(previous, node("span", text), next);
      } else if (gear) info.textContent = "Starting equipment";
      if (gear?.rows.length) {
        const link = node("a", "Open in Planner ↗");
        const payload = ReplayReader.gearPayload(gear.rows);
        link.href = window.RogueCodexUtils.pageHref("pages/General/build-planner.html") + "#gear=" + encodeURIComponent(JSON.stringify(payload));
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.title = "Open the equipment at this moment in a new Build Planner tab";
        link.addEventListener("click", pause);
        info.append(link);
      }
      $("equipment").prepend(info);
    }
    drawLog(false);
  }
  function preparePanels() {
    $("totals").replaceChildren();
    for (const [value, label, color, group] of [
      [clip.hitSum, "dealt", "#95c9f4", "combat"],
      [clip.hurtSum + clip.metrics.tickDamage, "incoming", "#ff9d8e", "combat"],
      [clip.kills.length, "likely kills", "#e5ebf1", "combat"],
      [clip.gold, "gold looted", "#edc789", "bag"],
    ]) {
      if (clip.shared && !clip.shared[group]) continue;
      const el = document.createElement("span"),
        b = document.createElement("b");
      b.textContent = fmt(value);
      el.style.setProperty("--color", color);
      el.append(b, " " + label);
      $("totals").append(el);
    }
    for (const button of $("tabs").children) {
      const panel = button.dataset.panel;
      button.hidden = !!clip.shared && (panel === "equipment" ? !clip.shared.gear : panel === "backpack" && !clip.shared.bag);
    }
    $("tabs").hidden = !!clip.shared && !clip.shared.bag && !clip.shared.gear;
    $("side").querySelector(".summaryHead").textContent = clip.shared?.clip ? "Shared clip" : "Full recording";
    const showGear = clip.shared ? clip.shared.gear && !clip.shared.combat : !clip.lines.length;
    setPanel(showGear ? "equipment" : "combat");
    $("misses").checked = false;
    setCamera(true);
  }
  $("misses").onchange = () => drawLog(true);
  for (const b of $("tabs").children) b.onclick = () => setPanel(b.dataset.panel);
  $("follow").onclick = () => {
    setCamera(true);
    render(true);
  };
  $("overview").onclick = () => {
    setCamera(false);
    render(true);
  };
  $("trail").onchange = $("grid").onchange = () => render(true);
  reducedMotion.addEventListener("change", () => render(true));
  function lootSource(drop) {
    if (!drop) return "Log only";
    const source = drop.source || drop.playerSource;
    return source ? "Likely from " + source : "Source unknown";
  }

  function pileLabel(items) {
    // Keep sources aligned with their items even when new loot lands on an older stack.
    const shown = items.slice(0, 14).sort((a, b) => (b.name === "Gold") - (a.name === "Gold"));
    const source = lootSource(shown[0]);
    const mixed = shown.some((item) => lootSource(item) !== source);
    const names = shown.map((item) => {
      let name = item.name;
      if (name === "Gold") name = item.gold ? "Gold × " + fmt(item.gold) : "Gold (unknown amount)";
      return mixed ? name + " (" + lootSource(item) + ")" : name;
    });
    return { name: names.join(", ") + (items.length > shown.length ? "…" : ""), source: mixed ? "" : source };
  }

  function playerDetails({ look, health }) {
    const details = [];
    if (look) {
      details.push(["Race", look.race || "Unknown"], ["Gender", look.gender || "Unknown"]);
      details.push(["Appearance", look.frames ? look.name : "Unknown"]);
    }
    if (health) {
      details.push(["HP", fmt(health.hp) + " / " + fmt(health.max)], ["Overshield", fmt(health.shield)]);
    }
    return details;
  }

  let nearbyKey;
  function showNearby(markers) {
    const near = $("near"),
      zone = $("hotspots"),
      tip = $("hint");
    const counts = new Map(),
      loot = new Map(),
      wanted = new Set();
    const current = new Map([...zone.children].map((el) => [el.dataset.key, el]));
    function hide() {
      tip.hidden = true;
    }
    function show(btn) {
      const entry = btn.info;
      const compact = entry.details && zone.clientHeight < 440;
      tip.classList.toggle("nearby-player", !!entry.details);
      tip.classList.toggle("scenery", !!entry.object);
      tip.classList.toggle("compact-player", !!compact);
      tip.replaceChildren(node("strong", entry.name));
      if (entry.sprite != null) {
        if (tip.sprite !== entry.sprite) {
          tip.sprite = entry.sprite;
          tip.icon = spriteIcon(entry.sprite);
        }
        tip.prepend(tip.icon);
      }
      if (entry.details?.length) {
        let fields = entry.details;
        if (compact && entry.look) {
          tip.append(node("span", [entry.look.race, entry.look.gender].filter(Boolean).join(" · "), "identity"));
          fields = fields.slice(2);
        }
        const stats = node("dl");
        for (const [label, value] of fields) stats.append(node("dt", label), node("dd", value));
        tip.append(stats);
      }
      tip.append(node("small", entry.extra));
      tip.hidden = false;
      const x = entry.x,
        y = entry.y;
      tip.style.left =
        Math.max(4, Math.min(zone.clientWidth - tip.offsetWidth - 4, x - tip.offsetWidth / 2)) + "px";
      const gap = btn.offsetHeight / 2 + 5;
      const above = y - tip.offsetHeight - gap;
      const below = y + gap;
      const bottom = zone.clientHeight - tip.offsetHeight - 4;
      const top = above >= 4 || (below > bottom && y > zone.clientHeight / 2) ? above : below;
      tip.style.top = Math.max(4, Math.min(top, bottom)) + "px";
    }
    for (const m of markers) {
      const role = m.object ? m.name : npcRole(m.kind);
      // Loot markers come first. An actor on the same tile can cover the
      // ground button, so include the loot in the actor's tooltip too.
      const tile = m.x + ", " + m.y;
      if (role === "Loot") loot.set(tile, [m.name, m.source].filter(Boolean).join(" · "));
      if (!m.object) {
        if (!counts.has(role)) counts.set(role, { count: 0, sprite: m.sprite });
        counts.get(role).count++;
      }
      const key = m.id + "-" + m.kind;
      wanted.add(key);
      let btn = current.get(key);
      if (!btn) {
        btn = document.createElement("button");
        btn.dataset.key = key;
        btn.onfocus = btn.onclick = () => show(btn);
        btn.onpointerenter = (e) => {
          if (e.pointerType === "mouse") show(btn);
        };
        btn.onpointerleave = (e) => {
          if (e.pointerType === "mouse") hide();
        };
        btn.onblur = hide;
        btn.onkeydown = (e) => {
          if (e.key === "Escape") hide();
        };
        zone.append(btn);
      }
      const name = m.name || role;
      const prefix = m.source || (name === role || name.startsWith(role + " · ") || m.player ? "" : role);
      const extra = [prefix, role !== "Loot" && loot.get(tile), m.onCenter && "On your tile", tile].filter(Boolean).join(" · ");
      const details = m.player ? playerDetails(m) : null;
      btn.info = { name, extra, details, object: m.object, look: m.look, x: m.left, y: m.top, sprite: m.sprite };
      btn.setAttribute("aria-label", [name, extra, ...(details || []).map(pair => pair.join(" "))].join(" · "));
      btn.style.left = m.left + "px";
      btn.style.top = m.top + "px";
    }
    for (const [key, btn] of current) if (!wanted.has(key)) btn.remove();
    const active = zone.querySelector("button:hover, button:focus");
    if (active && !tip.hidden) show(active);
    else if (!active) hide();
    // Movement changes coordinates much more often than the nearby roster.
    const key = JSON.stringify([...counts]);
    if (nearbyKey === key) return;
    nearbyKey = key;
    const title = document.createElement("strong");
    title.id = "near-title";
    title.textContent = "Nearby";
    near.replaceChildren(title);
    for (const [role, group] of [...counts].sort(
      (a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]),
    )) {
      const span = document.createElement("span"),
        b = document.createElement("b");
      span.style.setProperty("--ink", npcColor(role));
      const icon = spriteIcon(group.sprite);
      if (icon) span.append(icon);
      b.textContent = " × " + group.count;
      span.append(role, b);
      near.append(span);
    }
    if (!counts.size) near.append("—");
  }

  const canvas = $("map"),
    ctx = canvas.getContext("2d");
  let clip,
    position = 0,
    playing = false,
    last,
    raf,
    pending = 0,
    playUntil = null;
  const shortTime = (t) => stamp(t).split(".")[0];
  function stamp(t) {
    t = Math.floor(t);
    return (
      String(Math.floor(t / 60000)).padStart(2, "0") + ":" + ((t % 60000) / 1000).toFixed(3).padStart(6, "0")
    );
  }
  function paintCell(target, index, left, top, size) {
    const columns = sprites.naturalWidth / spriteSize;
    target.drawImage(
      sprites,
      (index % columns) * spriteSize,
      Math.floor(index / columns) * spriteSize,
      spriteSize,
      spriteSize,
      left,
      top,
      size,
      size,
    );
  }
  function spriteIcon(index) {
    if (index == null) return null;
    const icon = document.createElement("canvas");
    icon.width = icon.height = spriteSize;
    icon.setAttribute("aria-hidden", "true");
    paintCell(icon.getContext("2d"), index, 0, 0, spriteSize);
    return icon;
  }
  // Animation is reconstructed at the Codex's approximate 200 ms sprite cadence.
  // Using the playhead keeps pause, speed changes and backward jumps deterministic.
  function drawSprite(ctx, playerView, actor, id, tick, x, y, size) {
    const frames = actor.player ? actor.look?.frames : replayCatalog.sprites?.[actor.mob ? "monsters" : "npcs"]?.[actor.kind];
    if (!playerView || !sprites.naturalWidth || !frames?.length) return null;
    const phase = typeof id === "number" ? id : Number(id.slice(1));
    const index = frames[(tick + phase) % frames.length];
    paintCell(ctx, index, x - size / 2, y - size / 2, size);
    return frames[0];
  }

  function lootIcon(src, playerView) {
    if (!src || !playerView) return null;
    if (!lootImages.has(src)) {
      const img = new Image();
      img.onload = redrawScenes;
      img.src = src;
      lootImages.set(src, img);
    }
    return lootImages.get(src);
  }

  // Keep long portal runs cheap to scrub, even with thousands of sections.
  let activeChapter = -1;
  function showChapter(frame) {
    const index = indexAt(clip.chapters, frame);
    if (index === activeChapter) return;
    const box = $("chapters");
    const pageSize = 100;
    const start = Math.floor(index / pageSize) * pageSize;
    if (activeChapter < start || activeChapter >= start + pageSize) {
      const end = Math.min(start + pageSize, clip.chapters.length);
      const buttons = document.createDocumentFragment();
      function buttonAt(i, label) {
        const part = clip.chapters[i];
        const btn = node("button");
        btn.append(node("small", shortTime(part.time)), node("b", label));
        if (part.item) btn.title = part.item;
        btn.onclick = () => jump(part.time);
        buttons.append(btn);
      }
      if (start) buttonAt(start - 1, "← Previous");
      for (let i = start; i < end; i++) {
        const part = clip.chapters[i];
        buttonAt(i, labels[part.slot] ? part.name + " " + labels[part.slot].toLowerCase() : part.name);
      }
      if (end < clip.chapters.length) buttonAt(end, "Next →");
      box.replaceChildren(buttons);
      box.scrollTop = index === end - 1 ? box.scrollHeight : 0;
    }
    box.querySelector('[aria-current="true"]')?.removeAttribute("aria-current");
    box.children[index - start + Number(start > 0)].setAttribute("aria-current", "true");
    activeChapter = index;
  }

  function render(force = false) {
    if (!clip || $("deck").hidden) return;
    $("clock").textContent = stamp(position).slice(0, -2) + " / " + stamp(clip.duration).slice(0, -2);
    $("seek").setAttribute("aria-valuetext", $("clock").textContent);
    $("seek").value = position;
    const epoch = clip.snapshot.start;
    const clockSec = epoch ? Math.floor((epoch + position) / 1000) : 0;
    if ($("date").dataset.second !== String(clockSec)) {
      $("date").textContent = epoch ? localDate.format(new Date(clockSec * 1000)) + " local" : "";
      $("date").dataset.second = clockSec;
    }
    const frame = window.ReplayAnalysis.sceneTime(clip, position);
    showFrame(frame);
    showChapter(frame);
    drawScene(clip, frame, canvas, scene, force, playerView);
  }

  function redrawScenes() {
    render(true);
    duelPlayer?.redraw();
  }

  function loadRouteMap() {
    if (!routeMap.src) routeMap.src = "images/replay-map.png";
  }

  async function loadTerrain() {
    if (drawTerrain || terrainPending) return;
    terrainPending = true;
    try {
      drawTerrain = await window.ReplayTerrain.load(replayCatalog.terrainRevision);
    } catch {
      loadRouteMap();
      if (clip && !$("status").textContent)
        $("status").textContent = "Detailed terrain unavailable. Using the simplified map.";
    } finally {
      terrainPending = false;
    }
    redrawScenes();
  }

  // A duel has two independent actor streams. Keep the viewer's overlays and
  // hit targets attached only to its own canvas.
  function drawScene(run, position, canvas, cache, force, playerView = true) {
    const interactive = cache === scene, ctx = canvas.getContext("2d");
    const part = lastAt(run.parts, position), points = part.points;
    const current = lastAt(points, position);
    const { lastPoint } = cache;
    const eventIndex = indexAt(part.events, position);
    const frame = playerView && !reducedMotion.matches ? Math.floor(position / 200) : 0;
    const player = lastAt(run.appearances, position);
    const changed =
      force ||
      lastPoint?.current !== current ||
      lastPoint.eventIndex !== eventIndex ||
      lastPoint.player !== player;
    if (!changed && lastPoint.frame === frame) return;
    if (interactive && (force || lastPoint?.player !== player)) {
      const label = $("appearance");
      label.replaceChildren(player?.name || "Player");
      if (player?.frames && sprites.naturalWidth) label.prepend(spriteIcon(player.frames[0]));
      if (tipTarget === label) {
        populateAppearanceTip();
        positionItemTip();
      }
    }
    cache.lastPoint = { current, eventIndex, frame, player };
    if (interactive && changed) {
      const area = ReplayReader.locationAt(current);
      const route = part.name.startsWith("Section ") ? null : part.name;
      $("place").textContent = area || route || "Wilderness";
      $("place").title = area ? "Map location" : route ? "Portal route" : "Outside a named map area";
      $("xy").textContent = current.x + ", " + current.y;
    }

    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    // Use a whole number of backing pixels per tile, even at fractional browser zoom.
    const resolution = Math.max(spriteSize, Math.round((w * dpr) / viewTiles)) * viewTiles;
    const width = playerView ? resolution : Math.round(w * dpr);
    const height = playerView ? resolution : Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const [l, r, top, bottom] = part.bounds;
    const scale = playerView
      ? w / viewTiles
      : Math.min(18, w / (r - l + viewTiles + 2), h / (bottom - top + viewTiles + 2));
    const originX = playerView ? current.x - viewRadius : (r + l + 1 - w / scale) / 2;
    const originY = playerView ? current.y - viewRadius : (bottom + top + 1 - h / scale) / 2;
    const X = (x) => (x - originX + 0.5) * scale,
      Y = (y) => (y - originY + 0.5) * scale;
    const inView = (a) =>
      !playerView || (Math.abs(a.x - current.x) <= viewRadius && Math.abs(a.y - current.y) <= viewRadius);
    if (interactive && changed) $("hotspots").style.setProperty("--hit-size", (playerView ? scale : 19) + "px");
    ctx.fillStyle = "#101a23";
    ctx.fillRect(0, 0, w, h);
    if (playerView && drawTerrain) {
      drawTerrain(ctx, originX, originY, viewTiles);
    } else if (routeMap.naturalWidth) {
      ctx.globalAlpha = playerView ? 0.82 : 0.64;
      ctx.drawImage(
        routeMap,
        originX,
        originY,
        playerView ? viewTiles : w / scale,
        playerView ? viewTiles : h / scale,
        0,
        0,
        w,
        h,
      );
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#07132255";
      ctx.fillRect(0, 0, w, h);
    }
    if (!playerView || $("grid").checked) {
      ctx.beginPath();
      const step = playerView ? scale : scale * (scale < 7 ? 8 : 4);
      for (let x = playerView ? step : (-originX * scale) % step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = playerView ? step : (-originY * scale) % step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.strokeStyle = playerView ? "#a5c9dc10" : "#abdbff16";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    function path(until, color, width, dash) {
      ctx.beginPath();
      ctx.setLineDash(dash);
      for (const pt of points) {
        if (pt.time > until) break;
        ctx.lineTo(X(pt.x), Y(pt.y));
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!playerView) {
      const side = viewTiles * scale;
      const left = X(current.x) - side / 2,
        y = Y(current.y) - side / 2;
      ctx.fillStyle = "#a9cce211";
      ctx.fillRect(left, y, side, side);
      ctx.strokeStyle = "#b4dcffbb";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left, y, side, side);
      path(Infinity, "#0c111bc0", 5, []);
      path(Infinity, "#f9efd9c4", 2, [3, 6]);
    }
    if (!playerView || $("trail").checked) {
      path(position, "#141217b0", playerView ? 4 : 7, []);
      path(position, "#f5c985", playerView ? 2 : 3.5, []);
    }
    const actors = cache.actors ??= new Map();
    if (part !== cache.actorPart || eventIndex < cache.actorCursor) {
      actors.clear();
      cache.actorCursor = -1;
      cache.actorPart = part;
    }
    for (let i = cache.actorCursor + 1; i <= eventIndex; i++) {
      const { id, fields } = part.events[i];
      if (!fields) actors.delete(id);
      else if (Object.hasOwn(fields, "name") && "x" in fields) actors.set(id, fields);
      else if (actors.has(id) || fields.portal) actors.set(id, { ...actors.get(id), ...fields });
    }
    cache.actorCursor = eventIndex;
    function dot(x, y, r, fill, border = "#07131d", line = 2) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = line;
      ctx.stroke();
    }
    const marks = [],
      nearby = [],
      scenery = new Map(),
      piles = new Map();
    // Draw objects before loot and characters. All sections of a multi-tile
    // object (such as a portal) must share a frame, regardless of instance ID.
    for (const a of actors.values()) {
      if (a.object && playerView && sprites.naturalWidth && inView(a)) {
        const frames = replayCatalog.sprites?.objects?.[a.kind];
        if (!frames?.length) continue;
        const left = X(a.x), top = Y(a.y);
        paintCell(ctx, frames[frame % frames.length], left - scale / 2, top - scale / 2, scale);
        if (interactive && changed) {
          const tile = a.x + "," + a.y;
          scenery.set(tile, { ...a, id: "O" + tile, left, top, sprite: frames[0] });
        }
      }
      if (!a.ground || !inView(a)) continue;
      const key = a.x + "," + a.y;
      if (!piles.has(key)) piles.set(key, { x: a.x, y: a.y, items: [] });
      const pile = piles.get(key);
      pile.items.push(a);
      if (a.img && (!pile.img || a.name !== "Gold")) pile.img = a.img;
    }
    // Bound interactive markers for unusually crowded or malformed recordings.
    const maxMarkers = 512;
    for (const [id, a] of piles) {
      if (nearby.length >= maxMarkers) break;
      const offset = playerView ? 0 : Math.min(11, scale * 0.4);
      const left = X(a.x) + offset,
        top = Y(a.y) + offset;
      if (left < 0 || top < 0 || left > w || top > h) continue;
      const icon = lootIcon(a.img, playerView);
      if (icon?.naturalWidth) {
        ctx.drawImage(icon, left - scale / 2, top - scale / 2, scale, scale);
      } else {
        ctx.fillStyle = "#e8bd72";
        ctx.strokeStyle = "#191714";
        ctx.lineWidth = 2;
        ctx.fillRect(left - 4, top - 4, 8, 8);
        ctx.strokeRect(left - 4, top - 4, 8, 8);
      }
      nearby.push({
        id: "L" + id,
        kind: "Loot",
        ...pileLabel(a.items),
        x: a.x,
        y: a.y,
        left,
        top,
      });
    }
    for (const [id, a] of actors) {
      if (nearby.length >= maxMarkers) break;
      if (a.ground || !inView(a)) continue;
      // Route View uses a single diamond at the top-left of each large portal.
      // Older shared copies only have the diamond, even in Player View.
      if (a.object && (playerView || (a.kind !== 24 && a.kind !== 26))) continue;
      if (a.player) {
        // Keep both characters visible when they share a tile.
        const onCenter = a.x === current.x && a.y === current.y;
        const size = playerView ? scale : 16;
        const offset = onCenter ? size * 0.73 : 0;
        const left = X(a.x) + offset, top = Y(a.y) + offset;
        const sprite = drawSprite(ctx, playerView, a, id, frame, left, top, size);
        if (sprite == null) dot(left, top, size * 0.27, playerBlue, "#12263d", 1);
        const marker = { id, ...a, name: playerLabel(a), left, top, sprite, onCenter };
        nearby.push(marker);
        marks.push(marker);
      } else if (a.mob) {
        const left = X(a.x),
          top = Y(a.y);
        if (left < 0 || top < 0 || left > w || top > h) continue;
        const role = mobName(a.kind);
        const sprite = drawSprite(ctx, playerView, a, id, frame, left, top, scale);
        if (sprite == null) dot(left, top, 5.5, "#ff8d79");
        const info = a.max > 1 ? role + " · " + fmt(a.hp) + " / " + fmt(a.max) + " HP" : "";
        nearby.push({ id, kind: "Monster|" + role, name: info, x: a.x, y: a.y, left, top, sprite });
        if (a.max > 1) {
          if (sprite != null) {
            ctx.strokeStyle = "#ffb09a";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(left - scale / 2, top - scale / 2, scale, scale, 3);
            ctx.stroke();
          } else dot(left, top, 8.5, "transparent", "#f7c9b6", 1.5);
          marks.push({ ...a, name: role + " · " + fmt(a.hp) + " HP" });
        }
      } else if (a.portal || a.object) {
        const x = X(a.x + 0.5),
          y = Y(a.y + 0.5),
          radius = Math.max(10, scale * 1.22);
        ctx.beginPath();
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
        ctx.fillStyle = "#49215ac7";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#deb5ff";
        ctx.stroke();
      } else {
        const left = X(a.x),
          top = Y(a.y);
        if (left < 0 || top < 0 || left > w || top > h) continue;
        const sprite = drawSprite(ctx, playerView, a, id, frame, left, top, scale);
        if (sprite == null) dot(left, top, a.name ? 5.5 : 4.5, npcColor(npcRole(a.kind)));
        nearby.push({ id, ...a, left, top, sprite });
        if (a.name) marks.push(a);
      }
    }
    if (interactive && changed) {
      // Scenery never takes a hover target away from a character or item.
      scenery.delete(current.x + "," + current.y);
      for (const m of nearby) scenery.delete(m.x + "," + m.y);
      showNearby(nearby.concat([...scenery.values()].slice(0, maxMarkers - nearby.length)));
    }
    ctx.font = '600 12px "Segoe UI", sans-serif';
    const labels = [];
    const gap = playerView ? scale / 2 : 7;
    const obstacles = [...nearby, { left: X(current.x), top: Y(current.y) }];
    for (const a of marks.slice(0, 60)) {
      const x = a.left ?? X(a.x),
        y = a.top ?? Y(a.y);
      if (x < 0 || y < 0 || x > w || y > h) continue;
      const label = ctx.measureText(a.name).width + 16;
      const left = Math.max(2, Math.min(w - label - 2, x - label / 2));
      const base = (
        a.mob ? [y - 65, y + 38, y - 88, y + 62] : [y - 26 - gap, y + gap + 4, y - 57, y + 35]
      ).find(
        (b) =>
          b >= 2 &&
          b + 24 <= h &&
          !obstacles.some(
            (m) =>
              m.left >= left - gap &&
              m.left <= left + label + gap &&
              m.top >= b - gap &&
              m.top <= b + 22 + gap,
          ) &&
          !labels.some((l) => left < l.end + 4 && left + label + 4 > l.start && Math.abs(l.y - b) < 25),
      );
      if (base === undefined) continue;
      labels.push({ start: left, end: left + label, y: base });
      if (a.mob) {
        ctx.beginPath();
        ctx.moveTo(x, base > y ? base : base + 22);
        ctx.lineTo(x, base > y ? y + gap + 3 : y - gap - 3);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "#ffcec2";
        ctx.stroke();
      }
      ctx.fillStyle = a.player ? "#0b2744f5" : "#0b1826eb";
      ctx.beginPath();
      ctx.roundRect(left, base, label, 22, 5);
      ctx.fill();
      if (a.player && a.health) {
        ctx.fillStyle = "#33506a";
        ctx.fillRect(left + 5, base + 20, label - 10, 2);
        ctx.fillStyle = playerBlue;
        ctx.fillRect(left + 5, base + 20, (label - 10) * a.health.hp / a.health.max, 2);
      }
      ctx.fillStyle = a.player ? "#a5d7ff" : "#cae8ff";
      ctx.fillText(a.name, left + 8, base + 15);
    }
    if (playerView && player?.frames?.length && sprites.naturalWidth) {
      const size = width / viewTiles;
      ctx.save();
      ctx.resetTransform();
      paintCell(ctx, player.frames[frame % player.frames.length], viewRadius * size, viewRadius * size, size);
      ctx.restore();
      return;
    }
    const radius = playerView ? Math.min(14, scale * 0.47) : 12;
    dot(X(current.x), Y(current.y), radius, "#edc78922", "#ffdf9ecc", 1.5);
    dot(X(current.x), Y(current.y), radius * 0.6, "#ffce80", "#15202b", Math.min(3, radius / 4));
    dot(X(current.x), Y(current.y), radius * 0.2, "#fff5dd", "#fff5dd", 1);
  }
  function pause() {
    duelPlayer?.pause();
    playing = false;
    cancelAnimationFrame(raf);
    $("play").textContent = clip && position === clip.duration ? "Replay" : "Play";
  }
  function tick(now) {
    if (!playing) return;
    const end = playUntil ?? clip.duration;
    position = Math.min(end, position + Math.max(0, now - last) * Number($("speed").value));
    last = now;
    render();
    if (position >= end) {
      playUntil = null;
      pause();
    }
    else raf = requestAnimationFrame(tick);
  }
  function toggle() {
    if (!clip) return;
    if (playing) return pause();
    if (position >= clip.duration) position = 0;
    playing = true;
    last = performance.now();
    $("play").textContent = "Pause";
    raf = requestAnimationFrame(tick);
  }
  function jump(t) {
    playUntil = null;
    position = t;
    last = performance.now();
    if (!playing) pause();
    render();
  }

  function node(tag, value, cls) {
    const el = document.createElement(tag);
    if (value != null) el.textContent = value;
    if (cls) el.className = cls;
    return el;
  }

  const chartObserver = new ResizeObserver(entries => {
    for (const { target } of entries) target.paint();
  });

  function watchMoment(time) {
    playUntil = null;
    position = time;
    openView(false);
    $("seek").focus({ preventScroll: true });
    $("deck").scrollIntoView({ block: "nearest" });
  }

  function watchRange({ from, to }) {
    watchMoment(from);
    playUntil = to;
    toggle();
  }

  function shareRange(range) {
    pause();
    hideItemTip();
    ReplaySharing.open(clip, range?.from ?? position, replayCatalog, !!comparison, range);
  }

  function disposeDuel() {
    duelPlayer?.dispose();
    duelPlayer = null;
  }

  function analyzerTip(label, explanation) {
    const button = node("button", label, "metric-tip");
    attachTip(button, () => itemTip.replaceChildren(node("strong", label), node("div", explanation)));
    return button;
  }

  function filterLabel(recordings, name) {
    const labels = new Set(recordings.filter(r => r.metrics.enemies.has(name)).map(r => opponentLabel(r, name)));
    return labels.size === 1 ? labels.values().next().value : name;
  }

  function filterOpponents(recordings) {
    const container = $("opponentFilters");
    const names = new Set(recordings.flatMap((run) => [...run.metrics.enemies.keys()]));
    for (const name of selection) if (!names.has(name)) selection.delete(name);
    container.hidden = !names.size;
    container.replaceChildren();
    if (!names.size) return;
    const groups = new Map();
    const options = [];
    function addButton(parent, title, members) {
      const button = node("button", title);
      button.type = "button";
      button.onclick = () => {
        if (!members.length) selection.clear();
        else {
          const clearGroup = members.every((name) => selection.has(name));
          for (const name of members) {
            if (clearGroup) selection.delete(name);
            else selection.add(name);
          }
        }
        update();
        renderAnalysis(true);
      };
      options.push({ button, members });
      parent.append(button);
    }
    function update() {
      for (const { button, members } of options) {
        const count = members.filter((name) => selection.has(name)).length;
        const partial = count > 0 && count < members.length;
        const active = members.length ? count === members.length : selection.size === 0;
        button.setAttribute("aria-pressed", partial ? "mixed" : String(active));
      }
    }
    const opponents = node("div");
    opponents.append(node("span", "Opponents"));
    addButton(opponents, "All", []);
    for (const name of [...names].sort((a, b) => a.localeCompare(b))) {
      addButton(opponents, filterLabel(recordings, name), [name]);
      const type = Object.hasOwn(replayCatalog.types, name) && replayCatalog.types[name];
      if (!type) continue;
      if (!groups.has(type)) groups.set(type, []);
      groups.get(type).push(name);
    }
    container.append(opponents);
    if (groups.size) {
      const types = node("div");
      types.append(node("span", "Type"));
      for (const [type, members] of groups) addButton(types, type, members);
      container.append(types);
    }
    update();
  }

  let pickupsOpen = false;
  function viewPickup(time, item) {
    playUntil = null;
    position = time;
    openView(false);
    const bag = $("backpack");
    const index = lastAt(clip.bags, time)?.rows.indexOf(item);
    const target = bag.children[index];
    // A log-only pickup may have no corresponding inventory snapshot.
    setPanel(target ? "backpack" : "combat");
    $("seek").focus({ preventScroll: true });
    highlightedPickup?.classList.remove("picked-up");
    highlightedPickup = target;
    if (target) {
      target.classList.add("picked-up");
      target.scrollIntoView({ block: "nearest" });
    } else {
      drawLog(true);
    }
    $("deck").scrollIntoView({ block: "nearest" });
  }

  function pickupList(run, letter) {
    const section = node("section", null, "pickup-section");
    const rows = run.metrics.itemPickups;
    if (letter) section.append(node("h3", letter + " · " + run.filename));
    if (!rows.length) {
      section.append(node("p", run.scoped ? "No linked pickups" : "No item pickups"));
      return section;
    }
    const list = node("ol", null, "pickup-list");
    list.setAttribute("aria-label", letter ? "Item pickups " + letter : "Item pickups");
    const more = node("button", "Show more", "pickup-more");
    let shown = 0;
    function showMore() {
      // Keep the initial expansion small even for a long recording.
      const end = Math.min(shown + 50, rows.length);
      for (; shown < end; shown++) {
        const { time, item, drop, qty } = rows[shown];
        const entry = node("li");
        const when = node(letter === "B" ? "span" : "button", stamp(time).slice(0, -2), "pickup-time");
        if (letter !== "B") {
          when.type = "button";
          when.title = "Jump to " + stamp(time);
          when.setAttribute("aria-label", "View " + item.name + " at " + stamp(time));
          when.onclick = () => viewPickup(time, item);
        }
        const icon = node(item.img ? "img" : "span", null, "pickup-icon");
        if (item.img) {
          icon.alt = "";
          icon.loading = "lazy";
          icon.src = item.img;
        }
        const details = node("div");
        const rarity = item.rolls && item.rarity ? rarityNames[item.rarity] : null;
        const label = [rarity, item.name, qty > 1 ? "× " + fmt(qty) : ""].filter(Boolean).join(" ");
        const name = node(item.rolls ? "button" : "span", label, "gear-name");
        if (item.rolls) {
          name.dataset.tier = item.rarity;
          attachItemTip(name, item);
        }
        details.append(name, node("small", [item.imbuement, lootSource(drop)].filter(Boolean).join(" · ")));
        entry.append(when, icon, details);
        list.append(entry);
      }
      more.hidden = shown === rows.length;
    }
    more.onclick = showMore;
    showMore();
    section.append(list, more);
    return section;
  }

  function addPickupDetails(row, runs) {
    if (!runs.some((run) => run.metrics.items)) return;
    const button = node("button", "Item pickups", "pickup-toggle");
    button.type = "button";
    button.setAttribute("aria-controls", "pickup-details");
    row.cells[0].replaceChildren(button);
    row.className = "pickup-row";
    const detail = row.parentElement.insertRow(row.sectionRowIndex + 1);
    detail.id = "pickup-details";
    const cell = detail.insertCell();
    cell.colSpan = row.cells.length;
    function update() {
      button.setAttribute("aria-expanded", String(pickupsOpen));
      detail.hidden = !pickupsOpen;
      if (pickupsOpen && !cell.childElementCount) {
        const lists = node("div", null, "pickup-lists");
        runs.forEach((run, i) => lists.append(pickupList(run, comparison ? ["A", "B"][i] : "")));
        cell.append(lists);
      }
    }
    row.onclick = () => {
      hideItemTip();
      pickupsOpen = !pickupsOpen;
      update();
    };
    update();
  }

  function setComparison(other) {
    comparison = other;
    duelIndex = -1;
    duels = other ? window.ReplayAnalysis.matchDuels(clip, other) : [];
    openView(true);
  }

  function duelOptions() {
    const options = $("duelOptions");
    options.replaceChildren();
    options.hidden = !comparison;
    if (!comparison) return;
    const showing = duelIndex >= 0;
    if (duels.length) {
      const toggle = node("button", showing ? "Back to comparison" : "Watch synced duel", "sync-toggle");
      toggle.onclick = () => {
        duelIndex = showing ? -1 : 0;
        renderAnalysis();
        options.querySelector("button").focus({ preventScroll: true });
      };
      options.append(toggle);
      if (showing && duels.length > 1) {
        const select = node("select");
        select.setAttribute("aria-label", "Select duel");
        for (const duel of duels) select.append(node("option", stamp(duel.from) + " · " + duel.names.join(" vs ")));
        select.selectedIndex = duelIndex;
        select.onchange = () => {
          duelIndex = select.selectedIndex;
          renderAnalysis();
          options.querySelector("select").focus({ preventScroll: true });
        };
        options.append(select);
      }
      const duel = duels[showing ? duelIndex : 0];
      options.append(node("span", !showing && duels.length > 1 ? duels.length + " duels found" :
        duel.names.join(" vs ") + " · " + duel.pairs.length + " matched attempts"));
    } else {
      options.append(node("span", clip.shared ? "Duel sync needs two original recordings." :
        "No matching PvP exchange found. Compare both players’ original files to sync a duel."));
    }
    if (!showing && !clip.shared) {
      const swap = node("button", "Swap A / B");
      swap.title = "Make B the primary recording for watching and sharing.";
      swap.onclick = () => {
        const other = clip, saved = [...selection];
        displayRun(comparison, false);
        for (const name of saved) selection.add(name);
        setComparison(other);
      };
      options.append(swap);
    }
  }

  function renderAnalysis(keepFilters = false) {
    hideItemTip();
    disposeDuel();
    const originals = comparison ? [clip, comparison] : [clip];
    if (!keepFilters) filterOpponents(originals);
    const windowed = originals.some(run => windows.has(run));
    const recordings = originals.map(run => window.ReplayAnalysis.windowed(run, windows.get(run)));
    const scoped = selection.size > 0;
    const runs = recordings.map((run) => ReplayReader.selectOpponents(run, selection));
    $("scopeTitle").textContent = scoped
      ? selection.size === 1
        ? filterLabel(originals, [...selection][0])
        : selection.size + " opponents selected"
      : windowed ? "Selected time" : clip.shared?.clip ? "Shared clip" : "Full recording";
    const letters = ["A", "B"];
    const box = $("analysisData");
    const pct = (v) => (v == null ? "—" : v.toFixed(1) + "%");
    $("removeCompare").hidden = !comparison;
    $("compare").textContent = comparison ? "Replace comparison" : "Compare replay";
    $("runNames").hidden = !comparison;
    $("runNames").replaceChildren(
      ...runs.map((r, i) => {
        const n = node("span", r.filename);
        n.title = r.filename;
        n.prepend(node("b", letters[i]));
        return n;
      }),
    );
    const combat = (r) => (!r.shared || r.shared.combat) && (!scoped || r.attacks.length);
    const bag = (r) => (!r.shared || r.shared.bag) && (!scoped || r.attacks.length || r.pickups.length);
    const complete = (r) => !r.shared || (r.shared.combat && !r.shared.legacy);
    const hasAttacks = runs.some(r => r.attacks.length);
    const rate = (value) => value == null ? "—" : fmt(+value.toFixed(1));
    const seconds = (ms) => fmt(+(ms / 1000).toFixed(ms < 1000 ? 3 : 2)) + "s";
    const low = (r) => r.low ? fmt(r.low.hp) + " HP · " +
      (r.low.hp > 0 && r.low.hp / r.low.max < .001 ? "<0.1%" : pct(100 * r.low.hp / r.low.max)) : "—";
    const rateHint = "Direct damage over the analyzed time, including downtime. Filtered DPS shows the selected opponents’ contribution.";
    const combatHint = "Direct damage over time between attack attempts. A death or more than 5 seconds between attacks ends a fight. Excludes fights under 1 second.";
    chartObserver.disconnect();
    box.replaceChildren();
    duelOptions();
    if (duelIndex >= 0) {
      $("opponentFilters").hidden = true;
      $("scopeTitle").textContent = "PvP duel";
      duelPlayer = window.ReplayDuel.create({
        box, node, stamp, recordings: originals, duel: duels[duelIndex], drawScene, attachItemTip, hideItemTip,
        analyze: ranges => {
          ranges.forEach((range, i) => windows.set(originals[i], range));
          selection.clear();
          duelIndex = -1;
          renderAnalysis();
        },
      });
      return;
    }
    const notes = [];
    if (scoped) notes.push("HP covers all sources. Totals include selected attacks and linked loot only.");
    if (windowed && comparison) notes.push(originals.map((original, i) => {
      const range = windows.get(original);
      return letters[i] + " · " + (range ? stamp(range.from) + " – " + stamp(range.to) : "Full recording");
    }).join("    /    "));
    runs.forEach((r, i) => {
      const prefix = comparison ? letters[i] + " · " : "";
      if (r.shared && !r.shared.combat) notes.push(prefix + "Combat was left out of this share.");
      else if (r.shared?.legacy) notes.push(prefix + "Older share. Deaths and some effects were not saved.");
      else if (!r.attacks.length) notes.push(prefix + (scoped ? "No matching attacks." : "No direct attacks recorded."));
    });
    if (notes.length) box.append(node("p", notes.join(" "), "scope-note"));
    if (hasAttacks || runs.some(r => r.metrics.tickDamage)) {
      const headlines = node("div", null, "headlines");
      for (const [label, tone, help, value, context] of [
        ["Damage dealt", "dealt", "Direct hits only. Critical damage is already included.",
          r => fmt(r.hitSum), m => fmt(m.landed) + " landed · " + fmt(m.missed) + " missed"],
        ["Damage taken", "taken", "Logged incoming hits and timed damage, before subtracting shield absorption. Timed effects have no reliable opponent.",
          r => fmt(r.hurtSum + r.metrics.tickDamage), m => fmt(m.received) + (m.received === 1 ? " hit" : " hits") +
            (m.tickDamage ? " · " + fmt(m.tickDamage) + " timed" : " · " + fmt(m.misses) + " missed")],
        [(windowed ? "Window" : "Run") + (scoped ? " DPS share" : " DPS"), "dps", rateHint,
          r => rate(r.metrics.dps), (_, r) => seconds(r.duration) + " total"],
        ["Critical rate", "crit", "Critical hits divided by your landed attacks.",
          r => pct(r.metrics.critRate), (m, r) => fmt(r.critN) + " of " + fmt(m.landed) + (m.landed === 1 ? " hit" : " hits")],
      ]) {
        const tile = node("div", null, tone);
        tile.append(analyzerTip(label, help));
        runs.forEach((r, i) => {
          const visible = combat(r);
          const number = node("strong", visible ? value(r) : "—");
          if (comparison) number.prepend(node("small", letters[i]));
          tile.append(number, node("small", visible ? context(r.metrics, r) : "Unavailable"));
        });
        headlines.append(tile);
      }
      box.append(headlines);
    }
    const charts = node("div", null, "charts");
    recordings.forEach((run, i) => {
      const original = originals[i];
      if (!original.duration) return;
      const chart = window.ReplayTimeline.create({
        node, run, original, filtered: runs[i], selected: selection, stamp, letter: comparison ? letters[i] : "",
        seek: i ? null : watchMoment, initial: i ? 0 : position,
        watchRange: i ? null : watchRange,
        share: i || original.link || $("shareReplay").hidden ? null : shareRange,
        zoom(range) {
          if (!range || (!range.from && range.to === original.duration)) windows.delete(original);
          else windows.set(original, range);
          renderAnalysis(true);
          const next = box.querySelectorAll(".combat-chart")[i];
          next.querySelector(".combat-plot input").focus({ preventScroll: true });
          next.scrollIntoView({ block: "nearest" });
        },
      });
      charts.append(chart);
      chartObserver.observe(chart.querySelector("canvas"));
    });
    if (charts.childElementCount) box.append(charts);
    const grid = node("div", null, "analysis-grid");
    box.append(grid);
    function table(title, columns, rows, note, wide = false, area = node("div")) {
      area.classList.add("report");
      if (wide) area.classList.add("wide");
      const t = node("table"),
        header = t.createTHead().insertRow();
      if (title) t.prepend(node("caption", title));
      for (const col of columns) {
        const th = node("th", col);
        th.scope = "col";
        header.append(th);
      }
      const body = t.createTBody();
      for (const [label, ...values] of rows) {
        const tr = body.insertRow(),
          th = node("th", label);
        th.scope = "row";
        tr.append(th);
        for (const v of values) {
          const cell = node("td");
          cell.append(typeof v === "number" ? fmt(v) : v);
          tr.append(cell);
        }
      }
      area.append(t);
      if (note) area.append(node("p", note));
      grid.append(area);
      return body;
    }
    function stats(title, fields, note, allowed = combat) {
      if (!fields.length) return;
      const rows = fields.map(([key, get]) => [
        key, ...runs.map(r => allowed(r) ? get(r, r.metrics) : "—"),
      ]);
      const body = table(title, ["", ...(comparison ? letters : ["Total"])], rows, note);
      if (!comparison) body.parentElement.tHead.hidden = true;
      fields.forEach(([key, , help], i) => {
        if (help) body.rows[i].cells[0].replaceChildren(analyzerTip(key, help));
      });
      return body;
    }

    // Keep all opponents available as a filter, with a stable denominator for the bars.
    const monsterIds = new Map(Object.entries(replayCatalog.monsters).map(([id, name]) => [name, id]));
    let tableCount = 0;
    recordings.forEach((r, i) => {
      if (!r.metrics.enemies.size) return;
      const entries = [...r.metrics.enemies].sort((a, b) => b[1].damage - a[1].damage || b[1].taken - a[1].taken);
      const bar = (value, total, direction) => {
        const el = node("span", fmt(value), "opponent-bar " + direction);
        const share = total ? (value / total) * 100 : 0;
        el.style.setProperty("--share", share + "%");
        if (total) el.title = pct(share) + " of direct damage " + direction;
        return el;
      };
      const rows = entries.map(([name, m]) => [
        name, m.hits, bar(m.damage, r.hitSum, "dealt"), bar(m.taken, r.hurtSum, "taken"), m.kills,
      ]);
      const body = table(
        "Opponents" + (comparison ? " · " + letters[i] : ""),
        ["Name", "Hits", "Dealt", "Taken", "Kills*"], rows, "* Likely kills", !comparison,
      );
      const tableIndex = tableCount++;
      body.parentElement.classList.add("opponent-table");
      entries.forEach(([name], index) => {
        const row = body.rows[index];
        const label = opponentLabel(r, name);
        const button = node("button", label);
        const frame = replayCatalog.sprites?.monsters?.[monsterIds.get(name)]?.[0];
        if (frame != null && sprites.naturalWidth) button.prepend(spriteIcon(frame));
        button.setAttribute("aria-pressed", String(selection.has(name)));
        button.title = "Filter by " + label;
        row.cells[0].replaceChildren(button);
        row.onclick = () => {
          if (selection.has(name)) selection.delete(name);
          else selection.add(name);
          renderAnalysis();
          const target = box.querySelectorAll(".opponent-table")[tableIndex]?.tBodies[0]?.rows[index];
          target?.querySelector("button").focus({ preventScroll: true });
        };
      });
    });

    if (runs.some(r => r.metrics.landed || r.metrics.missed)) {
      stats("Offense", [
        ["Accuracy", (_, m) => pct(m.accuracy), "Landed attacks divided by attempts, including your misses."],
        ["Hits / attempts", (_, m) => fmt(m.landed) + " / " + fmt(m.landed + m.missed)],
        ["Average normal hit", (_, m) => rate(m.meanHit)],
        ["Average critical", (_, m) => rate(m.meanCrit)],
        ["Biggest hit", (_, m) => m.biggest?.value ?? "—"],
        ["Est. combat DPS", (_, m) => rate(m.combatDps), combatHint],
        ["Damage / combat time", (_, m) => m.activeMs ? fmt(m.activeDamage) + " / " + seconds(m.activeMs) : "—", combatHint],
        ["Likely kills", r => r.kills.length],
      ]);
    }
    const unpaired = runs.some(r => r.metrics.received !== r.metrics.matched);
    const hpValue = (r, value) => r.health.length ? fmt(value) : "—";
    if (runs.some(r => r.metrics.received || r.metrics.misses)) {
      stats("Defense", [
        ["Enemy miss rate", (_, m) => pct(m.missRate), "Enemy misses divided by incoming attempts."],
        ["Enemy misses / attempts", (_, m) => fmt(m.misses) + " / " + fmt(m.misses + m.received)],
        ["Hardest hit taken", (_, m) => m.hardest?.value ?? "—"],
        ["Direct damage", r => r.hurtSum, "Total incoming damage from direct attacks."],
        ["Shield absorbed", (r, m) => hpValue(r, m.absorbed), "Direct damage matched to shield loss."],
        ["HP lost", (r, m) => hpValue(r, m.hpDamage), "Direct damage matched to HP loss."],
        ...(unpaired ? [["Unmatched damage", (r, m) => r.hurtSum - m.absorbed - m.hpDamage,
          "Includes lethal hits when the next recorded HP already reflects the respawn."]] : []),
      ]);
    }
    const elements = new Set(runs.flatMap(r => [...r.metrics.elements.keys()]));
    if (elements.size) {
      const rows = [...elements].map(name => [
        name, ...runs.flatMap(r => {
          const m = r.metrics.elements.get(name);
          return m ? [m.dealt, m.taken] : ["—", "—"];
        }),
      ]);
      table("Direct damage by element", ["Element", ...(comparison ?
        ["A dealt", "A taken", "B dealt", "B taken"] : ["Dealt", "Taken"])], rows);
    }
    const effects = new Set(runs.flatMap(r => [...r.metrics.effects.keys()]));
    if (effects.size) {
      stats("Perks & effects", [...effects].map(name => [
        name, (_, m) => {
          const fx = m.effects.get(name);
          if (!fx) return "—";
          const unit = m.heals.has(name) ? " HP" : name === "Overshield" ? " shield" : " bonus";
          const amount = fx.percent ? fx.min + (fx.min === fx.max ? "" : "–" + fx.max) + "% reduction"
            : fmt(fx.amount) + unit;
          return amount + " · " + fmt(fx.count) + "×";
        },
      ]), [
        runs.some(r => r.metrics.heals.size) && "Logged healing can include overheal.",
        (effects.has("Parry") || effects.has("Juggernaut")) && "Reductions apply per activation.",
      ].filter(Boolean).join(" "));
    }
    const statuses = new Set(runs.flatMap(r => [...r.metrics.statuses.keys()]));
    if (statuses.size) {
      stats("Timed damage taken", [
        ...[...statuses].map(name => [name, (_, m) => {
          const s = m.statuses.get(name);
          return s ? fmt(s.amount) + " · " + fmt(s.count) + "×" : "—";
        }]),
        ["Shield absorbed", (r, m) => hpValue(r, m.tickShield)],
        ["HP lost", (r, m) => hpValue(r, m.tickHP)],
        ["Unmatched damage", (_, m) => m.tickDamage - m.tickHP - m.tickShield],
      ], "Included once in damage taken. The log does not name a source.", complete);
    }
    if (!scoped && runs.some(r => r.health.length || r.deaths.length)) {
      stats("Survival", [
        ["Lowest HP", low, "Lowest percentage of the maximum HP recorded at that moment."],
        ["Low point", r => r.low ? stamp(r.low.time) : "—"],
        ["HP recovered", (r, m) => m.recovered == null ? "—" : hpValue(r, m.recovered),
          "Observed HP increases excluding recorded respawns. Includes regeneration and items."],
        ["Final HP", r => r.deaths.at(-1)?.time === (r.to ?? r.duration) ? "Died" : r.health.at(-1)?.hp ?? "—"],
        ["Deaths", r => complete(r) ? r.deaths.length : "—"],
        ...(runs.some(r => r.deaths.length) ? [["First death", r => r.deaths.length ? stamp(r.deaths[0].time) : "—"]] : []),
      ], null, () => true);
    }
    if (runs.some(r => bag(r) && (r.gold || r.metrics.items))) {
      const loot = stats(scoped ? "Likely loot" : "Loot", [
        ["Gold collected", r => r.gold],
        ["Est. gold / hour", r => Math.round(r.metrics.goldRate), "Gold collected during the analyzed time, projected to an hour."],
        ...(scoped ? [] : [["Backpack slots used", r => r.bags.at(-1)?.rows.length ?? "—"]]),
        ["Item pickups", (_, m) => m.items],
      ], runs.some(r => r.gold && r.duration < 300000) ? "Short run. Hourly gold is a projection." : null, bag);
      addPickupDetails(loot.lastElementChild, runs);
    }
    if (scoped) return;
    const slots = new Set(runs.flatMap(r => r.gears.at(-1)?.rows.map(e => e.slot) || []));
    if (slots.size) {
      const equipment = node("details", null, "final-gear");
      const header = node("summary", windowed ? "Equipment at end of window" : "Final equipment");
      for (const [i, r] of runs.entries()) {
        const icons = node("span");
        if (comparison) icons.append(node("b", letters[i]));
        for (const item of r.gears.at(-1)?.rows || []) {
          if (!item.img) continue;
          const icon = node("img");
          icon.src = item.img;
          icon.alt = "";
          icon.title = [labels[item.slot], rarityNames[item.rarity], item.name].filter(Boolean).join(" · ");
          icons.append(icon);
        }
        header.append(icons);
      }
      const fields = [...slots].map(slot => [
        labels[slot] || "Slot " + slot,
        ...runs.map(r => {
          const item = r.gears.at(-1)?.rows.find(e => e.slot === slot);
          if (!item) return "—";
          const title = [rarityNames[item.rarity], item.name].filter(Boolean).join(" ");
          if (!item.rolls) return title;
          const button = node("button", title, "gear-name");
          attachItemTip(button, item);
          return button;
        }),
      ]);
      equipment.append(header);
      table(null, ["Slot", ...(comparison ? letters : ["Item"])], fields, null, true, equipment);
    }
  }

  function openView(analysis) {
    hideItemTip();
    pause();
    disposeDuel();
    $("deck").hidden = analysis;
    $("analysis").hidden = !analysis;
    $("watch").setAttribute("aria-pressed", String(!analysis));
    $("analyze").setAttribute("aria-pressed", String(analysis));
    if (analysis) renderAnalysis();
    else render(true);
  }

  function resetState() {
    chartObserver.disconnect();
    hideItemTip();
    pickupsOpen = false;
    selection.clear();
    disposeDuel();
    scene = {};
    duels = [];
    duelIndex = -1;
    playUntil = null;
    nearbyKey = null;
    lastHP = lastDeath = lastGear = lastBag = highlightedPickup = lastLog = clip = comparison = null;
    activeChapter = -1;
    $("hint").hidden = true;
    for (const id of [
      "analysisData",
      "opponentFilters",
      "appearance",
      "runNames",
      "duelOptions",
      "equipment",
      "backpack",
      "log",
      "chapters",
      "hotspots",
      "hint",
      "near",
      "filename",
      "stats",
      "totals",
      "place",
      "xy",
      "date",
      "health",
      "clock",
      "shield",
      "bagCount",
    ]) {
      $(id).replaceChildren();
    }
    delete $("date").dataset.second;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function displayRun(result, isSample) {
    resetState();
    clip = result;
    position = result.link?.at ?? (isSample ? 9010 : 0);
    $("filename").textContent = clip.filename;
    $("activeHeader").hidden = $("switcher").hidden = false;
    $("empty").hidden = true;
    $("seek").max = clip.duration;
    $("stats").textContent = clip.lines.length
      ? clip.lines.length +
        " log lines · " +
        clip.critN +
        " critical hit" +
        (clip.critN === 1 ? "" : "s") +
        " · You missed " + fmt(clip.metrics.missed) +
        " · Enemies missed " + fmt(clip.metrics.misses)
      : clip.count + " positions · " + clip.parts.filter((p) => p.linked).length + " matched portals";
    if (clip.shared) {
      const included = ["Map & HP", clip.shared.combat && "Combat", clip.shared.gear && "Gear", clip.shared.bag && "Backpack"];
      $("stats").textContent = included.filter(Boolean).join(" · ") + (clip.link.expires
        ? " · Expires " + new Date(clip.link.expires).toLocaleDateString() : " · Public");
    }
    preparePanels();
    openView(false);
    loadTerrain();
    if (!sprites.naturalWidth)
      sprites.src =
        "images/replay-sprites.png?v=" +
        encodeURIComponent(replayCatalog.spriteRevision || replayCatalog.clientRelease);
  }

  async function loadFile(file, compare = false, isSample = false, link = null) {
    if (!file && !isSample && !link) return;
    const id = ++pending;
    pause();
    $("status").textContent = "Reading replay…";
    try {
      if (!replayCatalog) {
        const catalog = await ReplayReader.loadCatalog();
        if (id !== pending) return;
        replayCatalog = catalog;
        monsterRoles = new Set(Object.values(catalog.monsters));
      }
      const result = link ? await ReplaySharing.read(link, replayCatalog)
        : isSample ? ReplayReader.sample() : await ReplayReader.parse(file);
      if (id !== pending) return;
      result.filename = link ? (result.link.title || (result.shared.clip ? "Unlisted clip" : "Unlisted replay"))
        : isSample ? "Sample · Garnea" : file.name;
      result.metrics = ReplayReader.summarize(result);
      $("status").textContent = "";
      if (compare && clip) {
        setComparison(result);
      } else {
        if (!link) ReplaySharing.clearTarget();
        displayRun(result, isSample);
      }
    } catch (e) {
      if (id === pending)
        $("status").textContent =
          link || e instanceof ReplayReader.ReplayError
            ? e.message
            : "Could not read this file. Try an original Project Rogue v2 recording.";
    }
  }

  $("close").onclick = () => {
    ReplaySharing.clearTarget();
    ++pending;
    pause();
    resetState();
    $("status").textContent = "";
    $("switcher").hidden = $("deck").hidden = $("analysis").hidden = $("activeHeader").hidden = true;
    $("empty").hidden = false;
    $("pick").focus();
  };
  $("demo").onclick = () => loadFile(null, false, true);
  $("shareReplay").onclick = () => {
    const duel = duels[duelIndex];
    shareRange($("analysis").hidden ? null : duel ? { from: duel.from, to: duel.to } : windows.get(clip));
  };
  $("myShares").onclick = () => { pause(); ReplaySharing.historyList(); };
  $("browseActive").onclick = $("browseReplays").onclick = () => { pause(); ReplaySharing.browse(); };
  function openSharedLink() {
    const link = ReplaySharing.target();
    if (link) {
      if ($("sharing").open) $("sharing").close();
      pause();
      resetState();
      $("switcher").hidden = $("deck").hidden = $("analysis").hidden = $("activeHeader").hidden = true;
      $("empty").hidden = false;
      loadFile(null, false, false, link);
    } else if (clip?.link) $("close").click();
  }
  window.addEventListener("hashchange", openSharedLink);
  ReplaySharing.reload = openSharedLink;
  openSharedLink();
  $("pick").onclick = $("replace").onclick = () => $("file").click();
  $("compare").onclick = () => $("second").click();
  $("watch").onclick = () => openView(false);
  $("analyze").onclick = () => openView(true);
  $("removeCompare").onclick = () => {
    ++pending;
    $("status").textContent = "";
    setComparison(null);
  };
  for (const id of ["file", "second"]) {
    $(id).onchange = (e) => {
      loadFile(e.target.files[0], id === "second");
      e.target.value = "";
    };
  }
  const surface = document.querySelector(".replay");
  window.addEventListener("dragover", (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    surface.classList.add("dragging");
  });
  window.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) surface.classList.remove("dragging");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    surface.classList.remove("dragging");
    if ($("sharing").open) return;
    loadFile(e.dataTransfer.files[0], !$("analysis").hidden);
  });
  $("play").onclick = toggle;
  $("seek").oninput = (e) => jump(Number(e.target.value));
  window.addEventListener("keydown", (e) => {
    if (
      !clip || $("sharing").open ||
      $("deck").hidden ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.closest("button,a,select,input:not(#seek),textarea,[contenteditable]")
    )
      return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
    if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
      e.preventDefault();
      jump(Math.max(0, Math.min(clip.duration, position + (e.code === "ArrowRight" ? 1000 : -1000))));
    }
  });
  new ResizeObserver(() => render(true)).observe(canvas);
  routeMap.onload = redrawScenes;
  sprites.onload = () => {
    if (duelPlayer) duelPlayer.redraw();
    else if (clip && !$("analysis").hidden) renderAnalysis(true);
    else render(true);
  };
  sprites.onerror = () => {
    if (clip) $("status").textContent = "Sprite images unavailable. Showing character markers.";
  };
  routeMap.onerror = () => {
    routeMap.removeAttribute("src");
    if (clip) $("status").textContent = "Simplified map unavailable. Replay markers still work.";
  };
})();
