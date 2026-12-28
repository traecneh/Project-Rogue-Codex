(() => {
  const DEFAULT_JSON_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
  const PROJECT_ROGUE_MAP_URL = "https://traecneh.github.io/Project-Rogue-Map/";
  const codexRoot = "https://traecneh.github.io/Project-Rogue-Codex/";
  const replayRoot = "https://pr-replays.traecneh.workers.dev/";
  const replayPath = "pages/General/replays.html";

  // Everyone counts down to the same instant. Only the label follows the viewer's time zone.
  const launch = Date.parse("2027-01-16T15:00:00Z");
  const day = 86400;
  const season = {
    launch,
    name: "", // Leave blank until the developers announce a title.
    when() {
      return new Intl.DateTimeFormat(undefined, {
        weekday: "short", month: "short", day: "numeric", year: "numeric",
        hour: "numeric", minute: "2-digit", timeZoneName: "short",
      }).format(launch);
    },
    state(now = Date.now()) {
      const left = Math.max(0, Math.ceil((launch - now) / 1000));
      const digits = [Math.floor(left / day), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60]
        .map(n => String(n).padStart(2, "0"));
      const phase = !left ? "open" : left <= 10 ? "final" : left <= 3600 ? "hour" :
        left <= day ? "day" : left <= 7 * day ? "week" : "waiting";
      return { left, digits, phase, offsetMs: now - launch, retired: now >= launch + 3 * day * 1000 };
    },
  };

  // The production viewer and its API share one origin. Keep links relative
  // on the local previews and when navigating within the same site.
  function pageHref(path) {
    if (window.location.href.startsWith(codexRoot) && path === replayPath) return replayRoot + path;
    if (window.location.href.startsWith(replayRoot) && path !== replayPath &&
        (path === "index.html" || path.startsWith("pages/"))) return codexRoot + path;
    return path;
  }

  // Only the live viewer shares through the Codex. Preview IDs belong to their local server.
  function replayShareBase() {
    return window.location.href.startsWith(replayRoot) ? codexRoot + replayPath : window.location.href;
  }

  const PERKS_INDEX_SCHEMA_VERSION = 4;
  const ALLOWLISTS_SCHEMA_VERSION = 5;
  const FORCE_JSON_REFRESH = false;
  const jsonMemoryCache = new Map();
  let perkIndexPromise = null;
  let perkIndexMap = null;
  let allowlistsPromise = null;
  let allowlistsCache = null;
  const DROP_SOURCES_SCHEMA_VERSION = 1;
  let dropSourcesPromise = null;
  let dropSourcesCache = null;

  function getAbsoluteUrl(url) {
    if (!url) return "";
    try {
      const base = typeof document !== "undefined" && document.baseURI ? document.baseURI : window.location.href;
      return new URL(url, base).toString();
    } catch (error) {
      return String(url);
    }
  }

  function buildProjectRogueMapUrl(coordinates, label = "") {
    if (
      !Array.isArray(coordinates) ||
      coordinates.length !== 2 ||
      coordinates.some((coordinate) => !Number.isFinite(Number(coordinate)))
    ) {
      return "";
    }
    const url = new URL(PROJECT_ROGUE_MAP_URL);
    url.searchParams.set("x", String(coordinates[0]));
    url.searchParams.set("y", String(coordinates[1]));
    if (label) url.searchParams.set("label", String(label).trim());
    return url.toString();
  }

  function getPerksIndexUrl() {
    try {
      const base = typeof document !== "undefined" && document.baseURI ? document.baseURI : window.location.href;
      const resolved = new URL("pages/systems/perks.json", base);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        resolved.searchParams.set("v", String(PERKS_INDEX_SCHEMA_VERSION));
      }
      return resolved.toString();
    } catch (error) {
      return "pages/systems/perks.json";
    }
  }

  function getAllowlistsUrl() {
    try {
      const base = typeof document !== "undefined" && document.baseURI ? document.baseURI : window.location.href;
      const resolved = new URL("data/allowlists.json", base);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        resolved.searchParams.set("v", String(ALLOWLISTS_SCHEMA_VERSION));
      }
      return resolved.toString();
    } catch (error) {
      return "data/allowlists.json";
    }
  }

  function getDropSourcesUrl() {
    try {
      const base = typeof document !== "undefined" && document.baseURI ? document.baseURI : window.location.href;
      const resolved = new URL("data/codex-overrides/drop_sources.json", base);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        resolved.searchParams.set("v", String(DROP_SOURCES_SCHEMA_VERSION));
      }
      return resolved.toString();
    } catch (error) {
      return "data/codex-overrides/drop_sources.json";
    }
  }

  function extractPerkBaseName(value) {
    const raw = (value || "").toString().trim();
    if (!raw || raw === "-" || raw.toLowerCase() === "none") return "";
    return raw
      .replace(/\s*\(\s*tier\s*\d+\s*\)\s*$/i, "")
      .replace(/\s*\(\s*t\s*\d+\s*\)\s*$/i, "")
      .replace(/\s*tier\s*\d+\s*$/i, "")
      .replace(/\s*t\s*\d+\s*$/i, "")
      .trim();
  }

  function safeReadSession(key) {
    if (!key) return null;
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function safeWriteSession(key, value) {
    if (!key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* noop: storage full/unavailable */
    }
  }

  // One small conditional request per document validates all stored game data.
  let releaseManifestPromise = null;
  function loadReleaseManifest() {
    if (releaseManifestPromise) return releaseManifestPromise;
    releaseManifestPromise = fetch(getAbsoluteUrl("data/browser-release.json"), {cache: "no-cache"})
      .then(response => { if (!response.ok) throw new Error("Release manifest unavailable"); return response.json(); })
      .then(data => {
        if (data?.schema !== 1 || !data.files || typeof data.files !== "object") throw new Error("Invalid release manifest");
        return data;
      })
      .catch(() => null);
    return releaseManifestPromise;
  }

  async function fetchJsonCached(url, options = {}) {
    const absoluteUrl = getAbsoluteUrl(url);
    if (!absoluteUrl) return null;
    const release = await loadReleaseManifest();
    const versions = release?.files;
    const resolved = new URL(absoluteUrl);
    const root = new URL(".", document.baseURI || window.location.href);
    const relative = resolved.origin === root.origin && resolved.pathname.startsWith(root.pathname)
      ? decodeURI(resolved.pathname.slice(root.pathname.length)) : "";
    const revision = versions?.[relative];
    if (revision) {
      resolved.searchParams.delete("v");
      resolved.searchParams.delete("_");
    }
    // Canonical URLs deduplicate callers that used different legacy schema tokens.
    const cacheKey = resolved.toString();
    const storageKey = `json-cache:v2:${cacheKey}`;
    const ttlMs = Number.isFinite(options.ttlMs) ? options.ttlMs : DEFAULT_JSON_TTL_MS;
    const now = Date.now();
    const canCache = Boolean(revision);
    if (canCache && !options.forceFresh) {
      const existing = jsonMemoryCache.get(cacheKey);
      if (existing?.revision === revision) {
        if (existing.promise) return existing.promise;
        if (!ttlMs || now < existing.expiresAt) return existing.data;
      }
      const stored = safeReadSession(storageKey);
      if (stored?.revision === revision && stored.value !== undefined && (!ttlMs || now - stored.timestamp < ttlMs)) {
        jsonMemoryCache.set(cacheKey, {data:stored.value,revision,expiresAt:stored.timestamp+ttlMs});
        return stored.value;
      }
    }
    if (revision) resolved.searchParams.set("v", revision);
    const entry = {revision, promise:null};
    const promise = fetch(resolved.toString(), {cache:canCache && !options.forceFresh ? "default" : "no-cache", priority:options.priority || "auto"})
      .then(response => { if (!response.ok) throw new Error(`Failed to fetch ${absoluteUrl}`); return response.json(); })
      .then(data => {
        if (canCache) {
          Object.assign(entry, {data,expiresAt:Date.now()+ttlMs});
          safeWriteSession(storageKey, {revision,timestamp:Date.now(),value:data});
        }
        return data;
      })
      .catch(error => {
        if (jsonMemoryCache.get(cacheKey) === entry) jsonMemoryCache.delete(cacheKey);
        console.warn(error.message || error);
        return null;
      })
      .finally(() => { entry.promise = null; });
    entry.promise = promise;
    if (canCache) jsonMemoryCache.set(cacheKey,entry);
    return promise;
  }

  function createDeferredData(load) {
    let state = "idle";
    let promise = null;
    const tokens = new WeakMap();
    const start = () => {
      if (!promise) {
        state = "loading";
        promise = Promise.resolve().then(load).then(
          () => { state = "ready"; },
          error => { state = "error"; throw error; }
        );
      }
      return promise;
    };
    const fill = (target, render, options = {}) => {
      if (!target) return;
      const token = {};
      tokens.set(target, token);
      if (state === "ready") { target.removeAttribute("aria-busy"); render(); return; }
      target.replaceChildren(options.placeholder || document.createTextNode("Loading…"));
      target.setAttribute("aria-busy", "true");
      start().then(() => {
        if (tokens.get(target) !== token || !target.isConnected) return;
        target.removeAttribute("aria-busy");
        render();
      }, () => {
        if (tokens.get(target) !== token || !target.isConnected) return;
        target.removeAttribute("aria-busy");
        target.textContent = options.errorText || "Details unavailable. Reload to retry.";
      });
    };
    return {
      load: start,
      fill,
      content(render, options) {
        const target = document.createElement("span");
        target.className = "deferred-content";
        fill(target, () => {
          target.replaceChildren();
          const result = render();
          if (result) target.appendChild(result);
        }, options);
        return target;
      },
      schedule() {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const run = () => start().catch(error => console.warn(error.message || error));
          if (typeof requestIdleCallback === "function") requestIdleCallback(run, {timeout:1500});
          else setTimeout(run, 0);
        }));
      },
    };
  }

  function markCatalogReady() {
    document.documentElement.dataset.catalogReady = "true";
    document.dispatchEvent(new Event("codex:catalog-ready"));
  }

  const prefetchedResources = new Map();
  const prefetchedPages = new Map();
  function warmResource(url) {
    if (prefetchedResources.has(url)) return prefetchedResources.get(url);
    const promise = fetch(url, {priority:"low"}).then(response => {
      if (!response.ok) throw new Error("Prefetch unavailable");
      return response.arrayBuffer();
    }).catch(() => { prefetchedResources.delete(url); });
    prefetchedResources.set(url,promise);
    return promise;
  }

  async function prefetchPage(href) {
    const root = new URL(".", document.baseURI || window.location.href);
    const target = new URL(href, document.baseURI || window.location.href);
    if (target.origin !== root.origin || !target.pathname.startsWith(root.pathname) || target.pathname === window.location.pathname) return false;
    const release = await loadReleaseManifest();
    const descriptor = release?.pages?.[decodeURI(target.pathname.slice(root.pathname.length))];
    if (!descriptor) return false;
    target.hash = "";
    const key = target.toString();
    if (prefetchedPages.has(key)) return prefetchedPages.get(key);
    const promise = (async () => {
      const documentUrl = new URL(target); documentUrl.search = "";
      const assets = [documentUrl.toString(), ...descriptor.assets.map(path => new URL(path,root).toString())];
      const dataPaths = [...new Set([...(descriptor.data || []), ...(target.search ? descriptor.details || [] : [])])];
      const data = new Map();
      const resources = assets.map(warmResource);
      resources.push(...dataPaths.map(async path => data.set(path,await fetchJsonCached(new URL(path,root).toString(),{priority:"low"}))));
      await Promise.all(resources);
      let images = target.search ? [] : descriptor.images || [];
      const query = target.searchParams.get(descriptor.queryKey);
      if (query && descriptor.dataset && descriptor.imageFolder) {
        const slug = value => String(value || "").toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"");
        const row = (data.get(descriptor.dataset) || []).find(row => String(row.id) === query || slug(row.name || row.Name) === slug(query));
        const manifest = data.get(`images/${descriptor.imageFolder}/manifest.json`) || [];
        if (row) {
          const name = String(row.name || row.Name).toLowerCase();
          const match = manifest.find(path => {
            const stem = path.split('/').pop().replace(/\.[^.]+$/,"").toLowerCase();
            return stem === `${name}-${row.id}` || stem === name;
          });
          if (match) images = [match];
        }
      }
      await Promise.all(images.map(path => warmResource(new URL(path,root).toString())));
      return true;
    })().catch(() => false);
    prefetchedPages.set(key,promise);
    return promise;
  }

  const imageObservers = new Map();
  const pendingImages = new WeakMap();
  function queueTableImage(img, load) {
    img.width = 32;
    img.height = 32;
    img.decoding = "async";
    const root = document.querySelector(".items-table-wrapper, .monsters-table-wrapper");
    if (!root || typeof IntersectionObserver !== "function") { load(); return; }
    let observer = imageObservers.get(root);
    if (!observer) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting || !entry.target.isConnected) {
            observer.unobserve(entry.target);
            const start = pendingImages.get(entry.target);
            pendingImages.delete(entry.target);
            if (entry.isIntersecting && start) start();
          }
        });
      }, {root, rootMargin:"160px 0px", threshold:0});
      imageObservers.set(root, observer);
    }
    pendingImages.set(img,load);
    observer.observe(img);
  }

  function normalizeNameList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .map((value) => (value === null || value === undefined ? "" : String(value)).trim())
      .filter(Boolean);
  }

  function buildNameSet(list) {
    return new Set(normalizeNameList(list).map((value) => value.toLowerCase()));
  }

  function loadAllowlists() {
    if (allowlistsCache) return Promise.resolve(allowlistsCache);
    if (allowlistsPromise) return allowlistsPromise;

    const url = getAllowlistsUrl();
    allowlistsPromise = fetchJsonCached(url, {
      cacheKey: `allowlists-v${ALLOWLISTS_SCHEMA_VERSION}`,
      ttlMs: DEFAULT_JSON_TTL_MS,
    })
      .then((data) => {
        const safe = data && typeof data === "object" ? data : {};
        allowlistsCache = {
          monsters: {
            allow: normalizeNameList(safe.monsters?.allow),
            block: normalizeNameList(safe.monsters?.block),
            blockIds: normalizeNameList(safe.monsters?.block_ids),
          },
          weapons: {
            block: normalizeNameList(safe.weapons?.block),
            blockIds: normalizeNameList(safe.weapons?.block_ids),
          },
          armors: {
            block: normalizeNameList(safe.armors?.block),
          },
        };
        return allowlistsCache;
      })
      .catch(() => {
        allowlistsCache = {
          monsters: { allow: [], block: [], blockIds: [] },
          weapons: { block: [], blockIds: [] },
          armors: { block: [] },
        };
        return allowlistsCache;
      })
      .finally(() => {
        allowlistsPromise = null;
      });

    return allowlistsPromise;
  }

  function loadPerkIndexMap() {
    if (perkIndexMap) return Promise.resolve(perkIndexMap);
    if (perkIndexPromise) return perkIndexPromise;

    const url = getPerksIndexUrl();
    perkIndexPromise = fetchJsonCached(url, {
      cacheKey: `perks-index-v${PERKS_INDEX_SCHEMA_VERSION}`,
      ttlMs: DEFAULT_JSON_TTL_MS,
    })
      .then((data) => {
        const entries = Array.isArray(data?.perks) ? data.perks : null;
        if (!entries || !entries.length) {
          throw new Error("Perks index unavailable");
        }
        const map = new Map();
        entries.forEach((entry) => {
          const name = entry && typeof entry.name === "string" ? entry.name.trim() : "";
          if (!name) return;
          map.set(name.toLowerCase(), entry);
        });
        if (!map.size) {
          throw new Error("Perks index empty");
        }
        perkIndexMap = map;
        return map;
      })
      .catch((error) => {
        console.warn(error?.message || error);
        return new Map();
      })
      .finally(() => {
        perkIndexPromise = null;
      });

    return perkIndexPromise;
  }

  function formatPerkTooltip(entry, fallbackName) {
    const name = (entry && typeof entry.name === "string" && entry.name.trim()) || fallbackName || "";
    const details = Array.isArray(entry?.details) ? entry.details : [];
    const cleanDetails = details.map((line) => (line || "").toString().trim()).filter(Boolean);
    if (!name) return cleanDetails.join("\n");
    if (!cleanDetails.length) return name;

    const [firstDetail, ...rest] = cleanDetails;
    const firstLine = `${name} — ${firstDetail}`.trim();
    if (!rest.length) return firstLine;
    return [firstLine, ...rest].join("\n");
  }

  const ELEMENT_COLORS = {
    fire: "#ff5a5a",
    electric: "#b86bff",
    poison: "#2f7a2f",
    cold: "#7cc9ff",
    acid: "#b38b00",
    disease: "#ff9c42",
    holy: "#f2d36b",
    dark: "#a88cff",
  };

  const RESIST_COLORS = { ...ELEMENT_COLORS };

  const PERK_TIER_COLORS = {
    1: "rgb(6, 177, 66)",
    2: "rgb(223, 0, 220)",
    3: "rgb(208, 103, 0)",
  };

  function normalizeFilterValue(value) {
    return (value || "").toString().trim().toLowerCase();
  }

  function toNumber(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }

  function getBaseStatLimit(level) {
    return 10 + 2 * (Number(level) - 1);
  }

  function titleCaseWords(text) {
    return String(text || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function getElementColor(value) {
    return ELEMENT_COLORS[normalizeFilterValue(value)] || "";
  }

  function getResistanceColor(key) {
    return RESIST_COLORS[normalizeFilterValue(key)] || "";
  }

  function getPerkTierColor(value) {
    if (!value) return "";
    const text = String(value);
    const match = text.match(/tier\s*([123])/i) || text.match(/\bT([123])\b/i);
    if (!match) return "";
    const tier = Number(match[1]);
    return PERK_TIER_COLORS[tier] || "";
  }

  function formatValue(value) {
    if (value === null || value === undefined || value === "") return "-";
    if (Array.isArray(value)) return value.join(", ");
    if (typeof value === "object") return JSON.stringify(value);
    return value;
  }

  function createPerkBadge(value) {
    const span = document.createElement("span");
    span.textContent = formatValue(value);
    const color = getPerkTierColor(value);
    if (color) span.style.color = color;

    const perkName = extractPerkBaseName(value);
    if (!perkName) return span;
    span.title = perkName;

    loadPerkIndexMap().then((map) => {
      const entry = map.get(perkName.toLowerCase());
      if (!entry) return;
      const tooltip = formatPerkTooltip(entry, perkName);
      if (tooltip) span.title = tooltip;
    });

    return span;
  }

  function createElementBadge(value) {
    const span = document.createElement("span");
    span.textContent = formatValue(value);
    const color = getElementColor(value);
    if (color) span.style.color = color;
    return span;
  }

  function normalizeDropName(value) {
    return (value === null || value === undefined ? "" : String(value)).trim();
  }

  function normalizeDropKey(value) {
    return normalizeDropName(value).toLowerCase();
  }

  function normalizeDropSlug(value) {
    return normalizeDropKey(value)
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function isCodexHidden(record) {
    if (!record || typeof record !== "object") return false;
    return record.codex_hidden === true || record.codexHidden === true;
  }

  function isRecordHidden(record, hiddenNames) {
    const name = record && typeof record === "object" ? record.name || record.Name : record;
    const hiddenByName =
      hiddenNames &&
      typeof hiddenNames.has === "function" &&
      hiddenNames.has(normalizeDropKey(name));
    return isCodexHidden(record) || Boolean(hiddenByName);
  }

  function buildMonsterDetailUrl(monster) {
    const raw = monster && typeof monster === "object" ? monster.name || monster.id : monster;
    const slug = normalizeDropSlug(raw);
    return slug ? `pages/enemies/monsters.html?monster=${encodeURIComponent(slug)}` : "pages/enemies/monsters.html";
  }

  function buildWeaponDetailUrl(item) {
    const raw = item && typeof item === "object" ? item.id ?? item.name : item;
    const name = normalizeDropName(raw);
    return name ? `pages/items/weapons.html?weapon=${encodeURIComponent(name)}` : "pages/items/weapons.html";
  }

  // The packed use_req_type lives in the legacy armor field unknown_18.
  // The amount alone is ambiguous: 2 and 6 are also ordinary levels.
  function armorSpecialRequirement(fields) {
    const type = Number(fields.use_req_type ?? fields.unknown_18);
    if (type === 7) return "Evil Reputation";
    if (type === 8) return "Holy Reputation";
    // The client distinguishes these from player level but supplies no type legend.
    if (type > 0 && type !== 5) return `${fields.player_level_requirement} (type unverified)`;
    return "";
  }

  function buildArmorDetailUrl(item) {
    const raw = item && typeof item === "object" ? item.id ?? item.name : item;
    const name = normalizeDropName(raw);
    return name ? `pages/items/armors.html?armor=${encodeURIComponent(name)}` : "pages/items/armors.html";
  }

  function createEmptyDropSources() {
    return {
      schemaVersion: DROP_SOURCES_SCHEMA_VERSION,
      armors: {},
      weapons: {},
      reverse: {
        armors: {},
        weapons: {},
      },
    };
  }

  function normalizeDropSourceData(data) {
    const source = data && typeof data === "object" ? data : {};
    const result = createEmptyDropSources();
    ["armors", "weapons"].forEach((kind) => {
      const entries = source[kind] && typeof source[kind] === "object" ? source[kind] : {};
      Object.entries(entries).forEach(([itemName, monsterNames]) => {
        const item = normalizeDropName(itemName);
        if (!item || !Array.isArray(monsterNames)) return;
        const monsters = monsterNames.map(normalizeDropName).filter(Boolean);
        if (!monsters.length) return;
        result[kind][normalizeDropKey(item)] = {
          name: item,
          monsters,
          monsterIds: monsters.map(normalizeDropSlug),
        };
        monsters.forEach((monsterName) => {
          const monsterId = normalizeDropSlug(monsterName);
          if (!monsterId) return;
          result.reverse[kind][monsterId] = result.reverse[kind][monsterId] || [];
          if (!result.reverse[kind][monsterId].includes(item)) {
            result.reverse[kind][monsterId].push(item);
          }
        });
      });
    });
    return result;
  }

  function loadDropSources() {
    if (dropSourcesCache) return Promise.resolve(dropSourcesCache);
    if (dropSourcesPromise) return dropSourcesPromise;
    dropSourcesPromise = fetchJsonCached(getDropSourcesUrl(), {
      cacheKey: `drop-sources-v${DROP_SOURCES_SCHEMA_VERSION}`,
      ttlMs: DEFAULT_JSON_TTL_MS,
    })
      .then((data) => {
        if (!data || typeof data.weapons !== "object" || typeof data.armors !== "object") return null;
        dropSourcesCache = normalizeDropSourceData(data);
        return dropSourcesCache;
      })
      .catch(() => null)
      .finally(() => {
        dropSourcesPromise = null;
      });
    return dropSourcesPromise;
  }

  // December 15, 2026, patch 2 lists specific tables but names no monsters.
  // Do not extrapolate from these trinkets' zero item levels.
  const specificTrinkets = new Set(["Lightforged Pendant", "Shadowforged Pendant", "Prismatic Relic"]);
  const hasSpecificTrinketDrops = (name) => specificTrinkets.has(name);

  function getDropSourceMonsterIdsByItem(dropSources, kind, itemName) {
    const safe = dropSources || createEmptyDropSources();
    const entry = safe[kind]?.[normalizeDropKey(itemName)];
    return Array.isArray(entry?.monsterIds) ? entry.monsterIds.slice() : [];
  }

  function getDropSourceItemNamesByMonster(dropSources, kind, monsterName) {
    const safe = dropSources || createEmptyDropSources();
    const monsterId = normalizeDropSlug(monsterName);
    const entries = safe.reverse?.[kind]?.[monsterId];
    return Array.isArray(entries) ? entries.slice() : [];
  }

  window.RogueCodexUtils = Object.assign(window.RogueCodexUtils || {}, {
    DEFAULT_JSON_TTL_MS,
    ALLOWLISTS_SCHEMA_VERSION,
    DROP_SOURCES_SCHEMA_VERSION,
    FORCE_JSON_REFRESH,
    pageHref,
    season,
    replayShareBase,
    getAbsoluteUrl,
    buildProjectRogueMapUrl,
    loadReleaseManifest,
    fetchJsonCached,
    queueTableImage,
    createDeferredData,
    markCatalogReady,
    prefetchPage,
    ELEMENT_COLORS,
    RESIST_COLORS,
    PERK_TIER_COLORS,
    normalizeFilterValue,
    normalizeNameList,
    createEmptyDropSources,
    buildNameSet,
    loadAllowlists,
    buildMonsterDetailUrl,
    buildWeaponDetailUrl,
    buildArmorDetailUrl,
    armorSpecialRequirement,
    hasSpecificTrinketDrops,
    getDropSourceItemNamesByMonster,
    getDropSourceMonsterIdsByItem,
    loadDropSources,
    normalizeDropSourceData,
    normalizeDropSlug,
    isCodexHidden,
    isRecordHidden,
    toNumber,
    getBaseStatLimit,
    titleCaseWords,
    getElementColor,
    getResistanceColor,
    getPerkTierColor,
    createPerkBadge,
    createElementBadge,
  });

  // Overlap release validation with the remaining deferred page scripts.
  void loadReleaseManifest();
})();
