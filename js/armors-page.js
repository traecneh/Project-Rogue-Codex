(() => {
  const PAGE = {
    title: "Armors",
    dataFile: "armors_data06.json",
  };

  const dataUrl = new URL(PAGE.dataFile, window.location.href);
  const searchInput = document.getElementById("item-search");
  const slotFilter = document.getElementById("filter-slot");
  const resistFilter = document.getElementById("filter-resist");
  const itemUtils = window.RogueCodexItemPageUtils || {};
  const urlParams = new URLSearchParams(window.location.search);
  const normalizeArmorId = itemUtils.normalizeItemId;
  const initialArmorQuery = (urlParams.get("armor") || urlParams.get("armorName") || "").trim();
  const initialArmorId = normalizeArmorId(initialArmorQuery);
  const initialArmorSearchTerm = /^\d+$/.test(initialArmorQuery) ? "" : initialArmorQuery.replace(/-/g, " ").trim();
  let pendingArmorId = initialArmorId;
  let pendingArmorName = initialArmorQuery.toLowerCase();
  const tableHeadRow = document.getElementById("items-head-row");
  const tableBody = document.getElementById("items-body");
  const countLabel = document.getElementById("item-count");
  const details = document.getElementById("item-details");
  const closeBtn = document.getElementById("details-close");

  const detailFields = {
    name: document.getElementById("details-name"),
    image: document.getElementById("details-image"),
    imageFallback: document.getElementById("details-image-fallback"),
    properties: document.getElementById("details-properties"),
  };

  const utils = window.RogueCodexUtils || {};
  const fetchJsonCached =
    utils.fetchJsonCached ||
    ((targetUrl) =>
      fetch(targetUrl)
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null));
  const normalizeFilterValue =
    utils.normalizeFilterValue || ((value) => (value || "").toString().trim().toLowerCase());
  const RESIST_COLORS = utils.RESIST_COLORS || {};
  const createPerkBadge =
    utils.createPerkBadge ||
    ((value) => {
      const span = document.createElement("span");
      span.textContent = formatValue(value);
      return span;
    });
  const getPerkTierColor = utils.getPerkTierColor || (() => "");

  const RARITY_MULTIPLIERS = [
    { key: "normal", label: "Common", multiplier: 1 },
    { key: "rare", label: "Rare", multiplier: 4 },
    { key: "epic", label: "Epic", multiplier: 6 },
    { key: "mythical", label: "Mythical", multiplier: 10 },
    { key: "ascendant", label: "Ascendant", multiplier: 12 },
  ];
  const RARITY_KEY_INDEX = new Map(
    RARITY_MULTIPLIERS.map((rarity, index) => [rarity.key, index])
  );

  const getMaxRarityIndex = (maxRarity) => {
    if (maxRarity === null || maxRarity === undefined || maxRarity === "") return null;
    const numeric = Number(maxRarity);
    if (Number.isFinite(numeric)) {
      if (numeric < 0) return null;
      return Math.min(Math.floor(numeric), RARITY_MULTIPLIERS.length - 1);
    }
    let label = normalizeFilterValue(maxRarity);
    if (!label) return null;
    if (label.includes("regular")) {
      const parts = label.split("-").map((part) => part.trim());
      label = parts.length > 1 ? parts[1] : label.replace("regular", "").trim();
    }
    const labelNumber = Number(label);
    if (Number.isFinite(labelNumber)) {
      if (labelNumber < 0) return null;
      return Math.min(Math.floor(labelNumber), RARITY_MULTIPLIERS.length - 1);
    }
    if (label === "common") label = "normal";
    return RARITY_KEY_INDEX.has(label) ? RARITY_KEY_INDEX.get(label) : null;
  };

  const formatRarityLabel = (value) => {
    if (value === null || value === undefined || value === "") return "-";
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      const rarity = RARITY_MULTIPLIERS[Math.min(Math.max(Math.floor(numeric), 0), RARITY_MULTIPLIERS.length - 1)];
      return rarity?.label || formatValue(value);
    }
    const normalized = normalizeFilterValue(value);
    if (["normal", "regular", "common"].includes(normalized)) return "Common";
    return formatValue(value);
  };

  const resolveSellValue = (fields, buyValue) => {
    const explicitSellValue = Number(fields.sale_value);
    if (Number.isFinite(explicitSellValue) && explicitSellValue > 0) {
      return explicitSellValue;
    }
    return buyValue !== null ? buyValue / 2 : null;
  };

  const PERKS_SCHEMA_VERSION = 3;
  let perkIndexByName = new Map();
  const perksUrl = (() => {
    try {
      const resolved = new URL("../systems/perks.json", window.location.href);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        resolved.searchParams.set("v", String(PERKS_SCHEMA_VERSION));
      }
      return resolved.toString();
    } catch (error) {
      return "../systems/perks.json";
    }
  })();

  const MONSTERS_SCHEMA_VERSION = 3;
  const monstersUrl = (() => {
    try {
      const resolved = new URL("../enemies/monsters_data03.json", window.location.href);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        resolved.searchParams.set("v", String(MONSTERS_SCHEMA_VERSION));
      }
      return resolved.toString();
    } catch (error) {
      return "../enemies/monsters_data03.json";
    }
  })();

  const COLUMNS = [
    { key: "image", label: "Image", sortable: false },
    { key: "name", label: "Name" },
    { key: "level", label: "Level" },
    { key: "armor", label: "Armor" },
    { key: "fireResist", label: "Fire", format: (v) => formatNumber(v) },
    { key: "poisonResist", label: "Poison", format: (v) => formatNumber(v) },
    { key: "coldResist", label: "Cold", format: (v) => formatNumber(v) },
    { key: "diseaseResist", label: "Disease", format: (v) => formatNumber(v) },
    { key: "acidResist", label: "Acid", format: (v) => formatNumber(v) },
    { key: "electricResist", label: "Electric", format: (v) => formatNumber(v) },
    { key: "holyResist", label: "Holy", format: (v) => formatNumber(v) },
    { key: "darkResist", label: "Dark", format: (v) => formatNumber(v) },
    { key: "perk", label: "Innate", className: "armor-perk-column" },
    { key: "corruptedPerk", label: "Corrupted", className: "armor-perk-column" },
  ];

  let items = [];
  let monsters = [];
  let sortKey = "level";
  let sortDir = "desc";
  let searchTerm = "";
  let selectedSlots = new Set();
  let selectedResists = new Set();
  const buildNameSet =
    utils.buildNameSet ||
    ((list) =>
      new Set(
        (Array.isArray(list) ? list : [])
          .map((value) => (value === null || value === undefined ? "" : String(value)).trim().toLowerCase())
          .filter(Boolean)
      ));
  const loadAllowlists =
    typeof utils.loadAllowlists === "function" ? () => utils.loadAllowlists() : () => Promise.resolve(null);
  const isRecordHidden =
    typeof utils.isRecordHidden === "function"
      ? (record, hiddenNames) => utils.isRecordHidden(record, hiddenNames)
      : (record, hiddenNames) =>
          Boolean(record && (record.codex_hidden === true || record.codexHidden === true)) ||
          Boolean(hiddenNames?.has((record?.name || record?.Name || "").toLowerCase()));
  const loadDropSources =
    typeof utils.loadDropSources === "function" ? () => utils.loadDropSources() : () => Promise.resolve(null);
  const buildMonsterDetailUrl =
    typeof utils.buildMonsterDetailUrl === "function"
      ? (monster) => utils.buildMonsterDetailUrl(monster)
      : (monster) => {
          const slug = normalizeMonsterId(monster);
          return slug
            ? `pages/enemies/monsters.html?monster=${encodeURIComponent(slug)}`
            : "pages/enemies/monsters.html";
        };
  let dropSources =
    typeof utils.createEmptyDropSources === "function"
      ? utils.createEmptyDropSources()
      : { armors: {}, weapons: {}, reverse: { armors: {}, weapons: {} } };
  let hiddenArmorNames = new Set();
  let allowedMonsterNames = new Set();
  let blockedMonsterIds = new Set();

  const applyAllowlists = (allowlists) => {
    hiddenArmorNames = buildNameSet(allowlists?.armors?.block);
    allowedMonsterNames = buildNameSet(allowlists?.monsters?.allow);
    blockedMonsterIds = new Set(
      (Array.isArray(allowlists?.monsters?.blockIds) ? allowlists.monsters.blockIds : []).map((id) =>
        String(id).trim()
      )
    );
  };

  const isMonsterAllowed = (monster) => {
    if (blockedMonsterIds.has(String(monster?.id ?? "").trim())) return false;
    if (!allowedMonsterNames.size) return true;
    return allowedMonsterNames.has((monster.name || "").toLowerCase());
  };

  const titleCase = (text) =>
    text
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const formatMonsterTypeLabel = (value) => {
    if (!value) return "-";
    return titleCase(String(value));
  };

  const normalizeMonsterId = itemUtils.normalizeItemId;

  const renderEmpty = (message) => {
    if (!tableHeadRow.children.length) {
      buildHead();
    }
    tableBody.innerHTML = `<tr><td class="table-empty" colspan="${COLUMNS.length || 1}">${message}</td></tr>`;
    if (countLabel) {
      countLabel.textContent = "0 results";
    }
  };

  const normalizeSortValue = itemUtils.normalizeSortValue;
  const formatValue = itemUtils.formatValue;
  const formatNumber = itemUtils.formatNumber;
  const toNumber = itemUtils.toNumber;
  const setOptions = itemUtils.setOptions;
  const enableToggleSelect = itemUtils.enableToggleSelect;

  const getArmorId = (item) => normalizeArmorId(item && (item.id ?? item.name));
  const armorRouteHelpers = itemUtils.createRouteHelpers({
    fallbackPath: "pages/items/armors.html",
    getItemId: getArmorId,
    getItemName: (item) => (item && item.name ? item.name : ""),
    normalizeId: normalizeArmorId,
    queryKeys: ["armor", "armorName"],
    stateKey: "armorId",
  });
  const updateArmorDetailUrl = armorRouteHelpers.updateDetailUrl;
  const updateArmorListUrl = armorRouteHelpers.updateListUrl;
  const buildArmorDetailUrl = armorRouteHelpers.buildDetailStateUrl;
  const getArmorRouteFromLocation = armorRouteHelpers.getRouteFromLocation;
  const findArmorByRoute = armorRouteHelpers.findByRoute;
  const getSelectedArmorFromLocation = (list = items) => armorRouteHelpers.getSelectedFromLocation(list);

  const selectArmor = (item, options = {}) => {
    if (!item) return;
    if (options.updateUrl) updateArmorDetailUrl(item, { replace: options.replaceUrl });
    setDetails(item, { scroll: options.scroll });
    details.dispatchEvent(new CustomEvent('codex:select-detail', { detail: { id: item.id, scroll: options.scroll !== false } }));
  };

  const createCell = itemUtils.createCell;
  const addDivider = itemUtils.addDivider;
  const addRow = itemUtils.addRow;

  const updateSortIndicators = () => {
    document.querySelectorAll(".items-table th[data-sort-key]").forEach((th) => {
      const key = th.getAttribute("data-sort-key");
      const indicator = th.querySelector(".sort-indicator");
      const isActive = key === sortKey;
      const ariaSort = isActive ? (sortDir === "asc" ? "ascending" : "descending") : "none";
      th.setAttribute("aria-sort", ariaSort);
      if (indicator) {
        indicator.textContent = isActive ? (sortDir === "asc" ? "\u25B2" : "\u25BC") : "\u2195";
      }
    });
  };

  const isSlotZero = (slotValue) =>
    slotValue === 0 || (typeof slotValue === "string" && slotValue.trim() === "0");

  const normalizeArmor = (raw) => {
    const fields = (raw && raw.fields) || {};
    const valueNum = toNumber(fields.value);
    return {
      id: raw && raw.id ? raw.id : (raw.name || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
      name: raw.name || "Unknown",
      codexHidden: Boolean(raw && (raw.codex_hidden === true || raw.codexHidden === true)),
      slot: fields.slot_label || fields.slot,
      level: fields.level,
      armor: fields.armor,
      weight: fields.weight,
      minRarity: fields.minimum_rarity ?? 0,
      maxRarity: fields.max_rarity_label || fields.max_rarity,
      perk: fields.perk_label || (fields.perk ? fields.perk : "None"),
      corruptedPerk:
        fields.corrupted_perk_label || (fields.corrupted_perk ? fields.corrupted_perk : "None"),
      value: valueNum,
      sellValue: resolveSellValue(fields, valueNum),
      explicitSale: Number(fields.sale_value) > 0,
      recipe: itemUtils.equipmentRecipe(fields),
      emitsLight: Number(fields.emits_light) === 1,
      promotion: fields.promotion,
      deconstruction: fields.deconstruction,
      toHit: fields.to_hit,
      playerLevelRequirement: toNumber(fields.player_level_requirement),
      specialRequirement: utils.armorSpecialRequirement(fields),
      resistances: {
        fire: fields.fire_resistance,
        cold: fields.cold_resistance,
        lightning: fields.lightning_resistance,
        acid: fields.acid_resistance,
        poison: fields.poison_resistance,
        disease: fields.disease_resistance,
        holy: fields.holy_resistance,
        dark: fields.dark_resistance,
      },
      fireResist: fields.fire_resistance,
      poisonResist: fields.poison_resistance,
      coldResist: fields.cold_resistance,
      diseaseResist: fields.disease_resistance,
      acidResist: fields.acid_resistance,
      electricResist: fields.lightning_resistance,
      holyResist: fields.holy_resistance,
      darkResist: fields.dark_resistance,
      stats: {
        strength: fields.strength,
        constitution: fields.constitution,
        dexterity: fields.dexterity,
      },
    };
  };

  const normalizeMonster = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const fields = (raw && typeof raw.fields === "object" && raw.fields) || {};
    const nameRaw = raw.name || raw.Name || fields.name_label || "Unknown Monster";
    const monsterTypeRaw = fields.type_label || raw.monsterType || raw.type || raw.type_label || "";
    const level = Number(fields.level ?? raw.level ?? raw.Level);
    const idRaw = raw.id ?? raw.monsterId ?? raw.name ?? raw.Name ?? fields.name_label ?? "";
    const id = normalizeMonsterId(idRaw || nameRaw);
    return {
      id,
      name: nameRaw ? String(nameRaw) : "Unknown Monster",
      monsterType: monsterTypeRaw === null || monsterTypeRaw === undefined ? "" : String(monsterTypeRaw),
      level: Number.isFinite(level) ? level : null,
    };
  };

  const normalizeMonsters = (list) => {
    if (!Array.isArray(list)) return [];
    return list
      .map((entry) => normalizeMonster(entry))
      .filter(Boolean)
      .filter((monster) => isMonsterAllowed(monster));
  };

  const populateFilters = (data) => {
    const slotOptions = new Map();
    const resistOptions = new Set();

    data.forEach((item) => {
      const slotValue = normalizeFilterValue(item.slot);
      if (slotValue) {
        if (!slotOptions.has(slotValue)) slotOptions.set(slotValue, item.slot);
      }
      const res = item.resistances || {};
      [
        ["fire", res.fire],
        ["poison", res.poison],
        ["cold", res.cold],
        ["disease", res.disease],
        ["acid", res.acid],
        ["electric", res.electric || res.lightning],
        ["holy", res.holy],
        ["dark", res.dark],
      ].forEach(([key, val]) => {
        if (val !== null && val !== undefined && Number(val) !== 0) {
          resistOptions.add(key);
        }
      });
    });

    const slotList = Array.from(slotOptions.entries())
      .sort((a, b) => String(a[1] ?? "").localeCompare(String(b[1] ?? "")))
      .map(([value, label]) => ({ value, label }));
    const resistLabels = {
      fire: "Fire",
      poison: "Poison",
      cold: "Cold",
      disease: "Disease",
      acid: "Acid",
      electric: "Electric",
      holy: "Holy",
      dark: "Dark",
    };
    const resistList = Array.from(resistOptions)
      .sort((a, b) => resistLabels[a].localeCompare(resistLabels[b]))
      .map((value) => ({ value, label: resistLabels[value] || value }));

    setOptions(slotFilter, slotList);
    setOptions(resistFilter, resistList);
    if (resistFilter) {
      Array.from(resistFilter.options).forEach((opt) => {
        const color = RESIST_COLORS[opt.value];
        if (color) {
          opt.style.color = color;
        }
      });
    }
  };

  const armorImageLoader = itemUtils.createImageLoader("armors", ["armors", "weapons"]);
  const ensureImage = armorImageLoader.ensureImage || itemUtils.ensureImage;

  const buildHead = () => {
    tableHeadRow.innerHTML = "";
    COLUMNS.forEach((col) => {
      const th = document.createElement("th");
      if (col.className) th.className = col.className;
      th.setAttribute("scope", "col");

      const labelSpan = document.createElement("span");
      labelSpan.textContent = col.label;
      const resistKey = col.key.replace(/Resist$/, "").toLowerCase();
      const resistColor = RESIST_COLORS[resistKey];
      if (resistColor) {
        labelSpan.style.color = resistColor;
      }
      th.appendChild(labelSpan);

      if (col.sortable !== false) {
        th.dataset.sortKey = col.key;
        const indicator = document.createElement("span");
        indicator.className = "sort-indicator";
        indicator.setAttribute("aria-hidden", "true");
        indicator.textContent = "\u2195";
        th.appendChild(indicator);

        th.addEventListener("click", () => {
          if (sortKey === col.key) {
            sortDir = sortDir === "asc" ? "desc" : "asc";
          } else {
            sortKey = col.key;
            sortDir = "asc";
          }
          applyFilterAndSort();
        });
      } else {
        th.style.cursor = "default";
      }
      tableHeadRow.appendChild(th);
    });
    updateSortIndicators();
  };

  const formatRequirement = (item) =>
    item.specialRequirement || (item.playerLevelRequirement > 0 ? `Player Level ${formatNumber(item.playerLevelRequirement)}` : "None");

  const extractPerkBaseName = (value) => {
    const raw = (value || "").toString().trim();
    if (!raw || raw === "-" || raw.toLowerCase() === "none" || /^\d+$/.test(raw)) return "";
    return raw
      .replace(/\s*\(\s*tier\s*\d+\s*\)\s*$/i, "")
      .replace(/\s*\(\s*t\s*\d+\s*\)\s*$/i, "")
      .replace(/\s*tier\s*\d+\s*$/i, "")
      .replace(/\s*t\s*\d+\s*$/i, "")
      .trim();
  };

  const isPerkValueSet = (value) => {
    const text = (value ?? "").toString().trim();
    if (!text || text === "-" || text.toLowerCase() === "none") return false;
    return true;
  };

  const createPerkDetailPill = (value) => {
    const labelText = formatValue(value);
    const baseName = extractPerkBaseName(value);
    if (!labelText || labelText === "-" || !baseName) {
      return createPerkBadge(value);
    }

    const pill = document.createElement("span");
    pill.className = "detail-pill";
    pill.tabIndex = 0;
    pill.setAttribute("aria-label", `${labelText} perk details`);

    const labelSpan = document.createElement("span");
    labelSpan.textContent = labelText;
    const color = getPerkTierColor(value);
    if (color) labelSpan.style.color = color;
    pill.appendChild(labelSpan);

    const tooltip = document.createElement("span");
    tooltip.className = "detail-tooltip perk-tooltip";
    tooltip.role = "tooltip";

    const entry = perkIndexByName.get(baseName.toLowerCase());
    const detailsLines = Array.isArray(entry?.details)
      ? entry.details.map((line) => String(line || "").trim()).filter(Boolean)
      : [];

    const title = document.createElement("div");
    title.className = "perk-tooltip-title";
    title.textContent = labelText;
    tooltip.appendChild(title);

    if (detailsLines.length) {
      const divider = document.createElement("div");
      divider.className = "detail-tooltip-divider";
      tooltip.appendChild(divider);

      detailsLines.forEach((line) => {
        const div = document.createElement("div");
        div.className = "perk-tooltip-line";
        div.textContent = line;
        tooltip.appendChild(div);
      });
    } else {
      const line = document.createElement("div");
      line.className = "perk-tooltip-line";
      line.textContent = "Perk info unavailable.";
      tooltip.appendChild(line);
    }

      pill.appendChild(tooltip);
      return pill;
    };

  const createRarityValuePill = (baseValue, labelText, maxRarity, minRarity) => {
    const numericBase = Number(baseValue);
    const formattedBase = formatNumber(baseValue);
    if (formattedBase === "-" || !Number.isFinite(numericBase)) {
      return formattedBase;
    }

    const pill = document.createElement("span");
    pill.className = "detail-pill";
    pill.tabIndex = 0;
    pill.setAttribute("aria-label", `${labelText} values by rarity`);

    const labelSpan = document.createElement("span");
    labelSpan.textContent = formattedBase;
    pill.appendChild(labelSpan);

    const tooltip = document.createElement("span");
    tooltip.className = "detail-tooltip";
    tooltip.role = "tooltip";

    const headerRow = document.createElement("div");
    headerRow.className = "detail-tooltip-row";
    const headerLeft = document.createElement("span");
    headerLeft.className = "detail-tooltip-label";
    headerLeft.textContent = "Rarity";
    const headerRight = document.createElement("span");
    headerRight.className = "detail-tooltip-label";
    headerRight.textContent = labelText;
    headerRow.appendChild(headerLeft);
    headerRow.appendChild(headerRight);
    tooltip.appendChild(headerRow);

    const divider = document.createElement("div");
    divider.className = "detail-tooltip-divider";
    tooltip.appendChild(divider);

    const maxIndex = getMaxRarityIndex(maxRarity);
    const list =
      RARITY_MULTIPLIERS.slice(minRarity, maxIndex === null ? undefined : maxIndex + 1);
    list.forEach((rarity) => {
      const row = document.createElement("div");
      row.className = "detail-tooltip-row";
      const raritySpan = document.createElement("span");
      raritySpan.textContent = rarity.label;
      const valueSpan = document.createElement("span");
      valueSpan.textContent = formatNumber(numericBase * rarity.multiplier);
      row.appendChild(raritySpan);
      row.appendChild(valueSpan);
      tooltip.appendChild(row);
    });

    pill.appendChild(tooltip);
    return pill;
  };

  const createDropsFromPill = (item) =>
    itemUtils.createDropsFromPill({
      buildMonsterDetailUrl,
      dropSources,
      formatMonsterTypeLabel,
      item,
      itemKind: "armors",
      monsters,
      normalizeFilterValue,
      normalizeMonsterId,
      utils,
    });

  const getArmorDropSourceNames = (item) => {
    const uniqueMonsterIds =
      typeof utils.getDropSourceMonsterIdsByItem === "function"
        ? utils.getDropSourceMonsterIdsByItem(dropSources, "armors", item.name)
        : [];
    if (!Array.isArray(uniqueMonsterIds) || !uniqueMonsterIds.length) return [];
    const uniqueSet = new Set(uniqueMonsterIds.map((id) => normalizeMonsterId(id)));
    return monsters
      .filter(
        (monster) =>
          uniqueSet.has(normalizeMonsterId(monster.id)) ||
          uniqueSet.has(normalizeMonsterId(monster.name))
      )
      .map((monster) => monster.name || monster.id)
      .filter(Boolean);
  };

  const createDetailBadge = (label, modifier) => {
    const badge = document.createElement("span");
    badge.className = `detail-pill item-flag-pill${modifier ? ` ${modifier}` : ""}`;
    badge.textContent = label;
    return badge;
  };

  const createTraitBadges = (item) => {
    const badges = [];
    if (item.emitsLight) badges.push(createDetailBadge("Emits Light", "emits-light"));
    if (!badges.length) return null;
    const wrapper = document.createElement("span");
    wrapper.className = "detail-badge-list";
    badges.forEach((badge) => wrapper.appendChild(badge));
    return wrapper;
  };

  const getArmorSearchText = (item) => {
    const res = item.resistances || {};
    const stats = item.stats || {};
    return [
      ...COLUMNS.map((col) => formatValue(item[col.key])),
      formatValue(item.slot),
      formatRequirement(item),
      formatRarityLabel(item.minRarity),
      formatValue(item.maxRarity),
      item.recipe ? `Craftable ${item.recipe.name} ${item.recipe.amount}` : "",
      item.emitsLight ? "Emits Light" : "",
      formatValue(item.perk),
      formatValue(item.corruptedPerk),
      formatNumber(item.weight),
      formatNumber(item.toHit),
      formatNumber(item.deconstruction),
      formatNumber(item.promotion),
      formatNumber(item.sellValue, { maximumFractionDigits: 2 }),
      formatNumber(item.value),
      formatNumber(stats.strength ?? 0),
      formatNumber(stats.constitution ?? 0),
      formatNumber(stats.dexterity ?? 0),
      formatNumber(res.fire ?? 0),
      formatNumber(res.poison ?? 0),
      formatNumber(res.cold ?? 0),
      formatNumber(res.disease ?? 0),
      formatNumber(res.acid ?? 0),
      formatNumber(res.lightning ?? res.electric ?? 0),
      formatNumber(res.holy ?? 0),
      formatNumber(res.dark ?? 0),
      ...getArmorDropSourceNames(item),
    ]
      .join(" ")
      .toLowerCase();
  };

  const tooltipPinning = itemUtils.createTooltipPinningController();
  const attachTooltipPinning = tooltipPinning.attachTooltipPinning;
  const unpinPinnedTooltip = tooltipPinning.unpinPinnedTooltip;

  const setDetails = (item, options = {}) => {
    if (!item) return;
    detailFields.name.textContent = item.name || "Unknown";
    ensureImage(detailFields.image, detailFields.imageFallback, item, "armors");
    unpinPinnedTooltip();

    const container = detailFields.properties;
    container.innerHTML = "";

    addRow(
      container,
      [
        ["Slot", formatValue(item.slot)],
        ["Level", formatNumber(item.level)],
        ["Armor", formatNumber(item.armor)],
        ["Weight", formatNumber(item.weight)],
        ["To Hit", formatNumber(item.toHit)],
      ],
      5
    );
    const traitBadges = createTraitBadges(item);
    if (traitBadges) {
      addRow(container, [["Traits", traitBadges]], 1);
    }

    addDivider(container);

    addRow(
      container,
      [
        ["Strength", formatNumber((item.stats && item.stats.strength) ?? 0)],
        ["Constitution", formatNumber((item.stats && item.stats.constitution) ?? 0)],
        ["Dexterity", formatNumber((item.stats && item.stats.dexterity) ?? 0)],
      ],
      3
    );

    addDivider(container);

    const res = item.resistances || {};
    const makeResistEntry = (key, labelText, rawValue) => {
      const color = RESIST_COLORS[key];
      const labelSpan = document.createElement("span");
      labelSpan.textContent = labelText;
      if (color) labelSpan.style.color = color;
      const valueSpan = document.createElement("span");
      valueSpan.textContent = formatNumber(rawValue ?? 0);
      if (color) valueSpan.style.color = color;
      return [labelSpan, valueSpan];
    };
    addRow(
      container,
      [
        makeResistEntry("fire", "Fire", res.fire),
        makeResistEntry("poison", "Poison", res.poison),
        makeResistEntry("cold", "Cold", res.cold),
        makeResistEntry("holy", "Holy", res.holy),
      ],
      4
    );
    addRow(
      container,
      [
        makeResistEntry("disease", "Disease", res.disease),
        makeResistEntry("acid", "Acid", res.acid),
        makeResistEntry("electric", "Electric", res.lightning ?? res.electric),
        makeResistEntry("dark", "Dark", res.dark),
      ],
      4
    );

    addDivider(container);

    if (isPerkValueSet(item.corruptedPerk)) {
      addRow(
        container,
        [
          ["Innate Perk", createPerkDetailPill(item.perk)],
          ["Corrupted Perk", createPerkDetailPill(item.corruptedPerk)],
        ],
        2
      );
    } else {
      addRow(container, [["Innate Perk", createPerkDetailPill(item.perk)]], 1);
    }

    addDivider(container);

    addRow(
      container,
      [
        ["Min Rarity", formatRarityLabel(item.minRarity)],
        ["Max Rarity", formatValue(item.maxRarity)],
        [
          "Deconstruction",
          createRarityValuePill(item.deconstruction, "Deconstruction", item.maxRarity, item.minRarity),
        ],
        ["Base Promotion", itemUtils.promotionLink(item.promotion)],
      ],
      4
    );

    addDivider(container);

    const requirements = itemUtils.equipmentRequirements(formatRequirement(item), item.recipe);
    addRow(container, requirements, requirements.length);

    addDivider(container);

    if (item.name === "Shadowforged Pendant" && String(item.perk).startsWith("Sanctified Guard")) {
      addRow(container, [["Perk discrepancy · Dec 15, 2026", "Patch 2 names Shadowstrike. The Codex maps client code 54 to Sanctified Guard. Check the item in game."]], 1);
    }
    const dropContent = sourceData.content(() => {
      if (utils.hasSpecificTrinketDrops(item.name) && !getArmorDropSourceNames(item).length) {
        const note = document.createElement("span");
        note.className = "patch-note";
        note.textContent = "Specific drop tables · Monsters unnamed in the December 15, 2026 patch.";
        return note;
      }
      const pill = createDropsFromPill(item);
      queueMicrotask(() => attachTooltipPinning(details));
      return pill;
    }, {errorText: "Sources unavailable. Reload to retry."});
    addRow(container, [["Drops From", dropContent]], 1);

    addDivider(container);

    addRow(
      container,
      [
        [item.explicitSale ? "Sell Value · client data" : "Sell Value", formatNumber(item.sellValue, { maximumFractionDigits: 2 })],
        ["Buy Value", formatNumber(item.value)],
      ],
      2
    );

    attachTooltipPinning(details);
    details.classList.add("show");
    if (options.scroll !== false && !details.classList.contains("refresh-detail")) {
      details.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const clearDetails = (options = {}) => {
    details.classList.remove("show");
    unpinPinnedTooltip();
    if (options.updateUrl) updateArmorListUrl({ replace: options.replaceUrl });
  };

  window.addEventListener("popstate", () => {
    const route = getArmorRouteFromLocation();
    pendingArmorId = route.id;
    pendingArmorName = route.name;
    if (!pendingArmorId && !pendingArmorName) {
      clearDetails({ updateUrl: false });
      return;
    }
    if (!items.length) return;
    const selected = getSelectedArmorFromLocation(items);
    pendingArmorId = "";
    pendingArmorName = "";
    if (selected) {
      selectArmor(selected, { updateUrl: false, scroll: false });
    } else {
      clearDetails({ updateUrl: false });
    }
  });

  const renderTable = (rows) => {
    if (!rows.length) {
      renderEmpty("No armors match your filters.");
      return;
    }

    const fragment = document.createDocumentFragment();

    rows.forEach((item) => {
      const tr = document.createElement("tr");
      tr.dataset.id = item.id || "";

      COLUMNS.forEach((col) => {
        const td = document.createElement("td");
        if (col.className) td.className = col.className;
        const value = item[col.key];
        if (col.key === "image") {
          const img = document.createElement("img");
          img.className = "item-thumb";
          img.alt = `${item.name || "Item"} image`;
          const fallback = document.createElement("span");
          fallback.className = "no-image";
          fallback.textContent = "No Image";
          ensureImage(img, fallback, item, "armors", {lazy:true});
          td.appendChild(img);
          td.appendChild(fallback);
        } else if (col.key === "name") {
          const nameLink = document.createElement("a");
          nameLink.href = buildArmorDetailUrl(item);
          nameLink.className = "armor-link";
          nameLink.textContent = formatValue(value);
          nameLink.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            selectArmor(item, { updateUrl: true });
          });
          td.appendChild(nameLink);
        } else if (col.key === "perk" || col.key === "corruptedPerk") {
          const badge = createPerkBadge(value);
          const baseName = extractPerkBaseName(value);
          if (baseName) {
            const link = document.createElement("a");
            link.className = "perk-table-link";
            link.href = `pages/systems/perks.html?perk=${encodeURIComponent(baseName)}`;
            link.setAttribute("aria-label", `View ${baseName} perk details`);
            link.addEventListener("click", event => event.stopPropagation());
            link.append(badge); td.append(link);
          } else td.append(badge);
        } else if (col.format) {
          td.textContent = col.format(value);
        } else {
          td.textContent = formatValue(value);
        }
        const resistKey = col.key.replace(/Resist$/, "").toLowerCase();
        const resistColor = RESIST_COLORS[resistKey];
        if (resistColor) {
          td.style.color = resistColor;
        }
        tr.appendChild(td);
      });

      tr.addEventListener("click", () => {
        selectArmor(item, { updateUrl: true });
      });
      fragment.appendChild(tr);
    });

    tableBody.innerHTML = "";
    tableBody.appendChild(fragment);
    maybeSelectPendingArmor(rows);
  };

  const maybeSelectPendingArmor = (list) => {
    if (!pendingArmorId && !pendingArmorName) return;
    const match =
      findArmorByRoute(list || items, pendingArmorId, pendingArmorName) ||
      findArmorByRoute(items, pendingArmorId, pendingArmorName);
    if (!match) return;
    pendingArmorId = "";
    pendingArmorName = "";
    selectArmor(match, { updateUrl: false });
  };

  const applyFilterAndSort = () => {
    if (!Array.isArray(items) || !items.length) {
      renderEmpty("No armors found in armors_data06.json.");
      return;
    }

    const filtered = items.filter((item) => {
      const matchesSlot = selectedSlots.size === 0 || selectedSlots.has(normalizeFilterValue(item.slot));
      if (!matchesSlot) return false;

      if (selectedResists.size) {
        const res = item.resistances || {};
        const resMap = {
          fire: res.fire,
          poison: res.poison,
          cold: res.cold,
          disease: res.disease,
          acid: res.acid,
          electric: res.electric || res.lightning,
          holy: res.holy,
          dark: res.dark,
        };
        const hasAll = Array.from(selectedResists).every(
          (key) => resMap[key] !== null && resMap[key] !== undefined && Number(resMap[key]) !== 0
        );
        if (!hasAll) return false;
      }

      if (!searchTerm) return true;
      return getArmorSearchText(item).includes(searchTerm.toLowerCase());
    });

    const sorted = filtered.sort((a, b) => {
      const av = normalizeSortValue(a[sortKey]);
      const bv = normalizeSortValue(b[sortKey]);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    updateSortIndicators();

    if (countLabel) {
      const count = sorted.length;
      countLabel.textContent = `${count} result${count === 1 ? "" : "s"}`;
    }

    renderTable(sorted);
  };

  const sourceData = utils.createDeferredData(async () => {
    const [monsterData, loadedDropSources] = await Promise.all([fetchJsonCached(monstersUrl), loadDropSources()]);
    if (!Array.isArray(monsterData) || !loadedDropSources) throw new Error("Drop sources unavailable");
    monsters = normalizeMonsters(monsterData);
    dropSources = loadedDropSources;
    if (searchTerm) applyFilterAndSort();
  });

  const init = () => {
    Promise.all([
      fetchJsonCached(dataUrl.toString()),
      fetchJsonCached(perksUrl),
      loadAllowlists(),
    ])
      .then(([data, perksData, allowlists]) => {
        const perks = Array.isArray(perksData?.perks) ? perksData.perks : [];
        perkIndexByName = new Map();
        perks.forEach((entry) => {
          const name = entry && typeof entry.name === "string" ? entry.name.trim() : "";
          if (!name) return;
          perkIndexByName.set(name.toLowerCase(), entry);
        });
        applyAllowlists(allowlists);
        items = (Array.isArray(data) ? data : [])
          .map((row) => normalizeArmor(row))
          .filter(
            (row) => row && !isRecordHidden(row, hiddenArmorNames) && !isSlotZero(row.slot)
          );
        if (!items.length) {
          renderEmpty("Add armors_data06.json beside this page to see armors.");
          return;
        }
        sortKey = "level";
        sortDir = "desc";
        buildHead();
        populateFilters(items);
        applyFilterAndSort();
        utils.markCatalogReady();
        sourceData.schedule();
      })
      .catch(() => {
        renderEmpty("Unable to load armors. Add armors_data06.json beside this page.");
      });
  };

  if (searchInput) {
    searchInput.addEventListener("input", (event) => {
      searchTerm = event.target.value || "";
      applyFilterAndSort();
    });
  }

  if (slotFilter) {
    enableToggleSelect(slotFilter);
    slotFilter.addEventListener("change", () => {
      selectedSlots = new Set(Array.from(slotFilter.selectedOptions).map((o) => o.value));
      applyFilterAndSort();
    });
  }

  if (resistFilter) {
    enableToggleSelect(resistFilter);
    resistFilter.addEventListener("change", () => {
      selectedResists = new Set(Array.from(resistFilter.selectedOptions).map((o) => o.value));
      applyFilterAndSort();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      clearDetails({ updateUrl: true });
    });
  }

  init();
})();
