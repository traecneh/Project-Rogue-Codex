      (function () {
        const searchInput = document.getElementById("gear-search");
        if (searchInput) searchInput.disabled = true;
        const suggestionsEl = document.getElementById("gear-suggestions");
        const slotEls = new Map(
          Array.from(document.querySelectorAll(".slot-card")).map((card) => [card.dataset.slot, card])
        );

        let activeSuggestionIndex = -1;
        const getSuggestionItems = () =>
          suggestionsEl ? Array.from(suggestionsEl.querySelectorAll(".suggestion")) : [];

        const clearActiveSuggestion = () => {
          const items = getSuggestionItems();
          items.forEach((el) => {
            el.classList.remove("is-active");
            el.setAttribute("aria-selected", "false");
          });
          activeSuggestionIndex = -1;
        };

        const setActiveSuggestion = (nextIndex, { focus = true } = {}) => {
          const items = getSuggestionItems();
          if (!items.length) return;

          const index = Math.max(0, Math.min(nextIndex, items.length - 1));
          items.forEach((el, i) => {
            const isActive = i === index;
            el.classList.toggle("is-active", isActive);
            el.setAttribute("aria-selected", isActive ? "true" : "false");
          });
          activeSuggestionIndex = index;
          if (focus) items[index].focus();
        };

        const closeSuggestions = ({ keepContent = false } = {}) => {
          if (!suggestionsEl) return;
          clearActiveSuggestion();
          suggestionsEl.style.display = "none";
          if (!keepContent) suggestionsEl.innerHTML = "";
        };
        if (suggestionsEl) suggestionsEl.style.display = "none";
        // URL-safe compression for share links.
        var LZString=function(){function o(o,r){if(!t[o]){t[o]={};for(var n=0;n<o.length;n++)t[o][o.charAt(n)]=n}return t[o][r]}var r=String.fromCharCode,n="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=",e="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$",t={},i={compressToBase64:function(o){if(null==o)return"";var r=i._compress(o,6,function(o){return n.charAt(o)});switch(r.length%4){default:case 0:return r;case 1:return r+"===";case 2:return r+"==";case 3:return r+"="}},decompressFromBase64:function(r){return null==r?"":""==r?null:i._decompress(r.length,32,function(e){return o(n,r.charAt(e))})},compressToUTF16:function(o){return null==o?"":i._compress(o,15,function(o){return r(o+32)})+" "},decompressFromUTF16:function(o){return null==o?"":""==o?null:i._decompress(o.length,16384,function(r){return o.charCodeAt(r)-32})},compressToUint8Array:function(o){for(var r=i.compress(o),n=new Uint8Array(2*r.length),e=0,t=r.length;t>e;e++){var s=r.charCodeAt(e);n[2*e]=s>>>8,n[2*e+1]=s%256}return n},decompressFromUint8Array:function(o){if(null===o||void 0===o)return i.decompress(o);for(var n=new Array(o.length/2),e=0,t=n.length;t>e;e++)n[e]=256*o[2*e]+o[2*e+1];var s=[];return n.forEach(function(o){s.push(r(o))}),i.decompress(s.join(""))},compressToEncodedURIComponent:function(o){return null==o?"":i._compress(o,6,function(o){return e.charAt(o)})},decompressFromEncodedURIComponent:function(r){return null==r?"":""==r?null:(r=r.replace(/ /g,"+"),i._decompress(r.length,32,function(n){return o(e,r.charAt(n))}))},compress:function(o){return i._compress(o,16,function(o){return r(o)})},_compress:function(o,r,n){if(null==o)return"";var e,t,i,s={},p={},u="",c="",a="",l=2,f=3,h=2,d=[],m=0,v=0;for(i=0;i<o.length;i+=1)if(u=o.charAt(i),Object.prototype.hasOwnProperty.call(s,u)||(s[u]=f++,p[u]=!0),c=a+u,Object.prototype.hasOwnProperty.call(s,c))a=c;else{if(Object.prototype.hasOwnProperty.call(p,a)){if(a.charCodeAt(0)<256){for(e=0;h>e;e++)m<<=1,v==r-1?(v=0,d.push(n(m)),m=0):v++;for(t=a.charCodeAt(0),e=0;8>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1}else{for(t=1,e=0;h>e;e++)m=m<<1|t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t=0;for(t=a.charCodeAt(0),e=0;16>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1}l--,0==l&&(l=Math.pow(2,h),h++),delete p[a]}else for(t=s[a],e=0;h>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1;l--,0==l&&(l=Math.pow(2,h),h++),s[c]=f++,a=String(u)}if(""!==a){if(Object.prototype.hasOwnProperty.call(p,a)){if(a.charCodeAt(0)<256){for(e=0;h>e;e++)m<<=1,v==r-1?(v=0,d.push(n(m)),m=0):v++;for(t=a.charCodeAt(0),e=0;8>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1}else{for(t=1,e=0;h>e;e++)m=m<<1|t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t=0;for(t=a.charCodeAt(0),e=0;16>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1}l--,0==l&&(l=Math.pow(2,h),h++),delete p[a]}else for(t=s[a],e=0;h>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1;l--,0==l&&(l=Math.pow(2,h),h++)}for(t=2,e=0;h>e;e++)m=m<<1|1&t,v==r-1?(v=0,d.push(n(m)),m=0):v++,t>>=1;for(;;){if(m<<=1,v==r-1){d.push(n(m));break}v++}return d.join("")},decompress:function(o){return null==o?"":""==o?null:i._decompress(o.length,32768,function(r){return o.charCodeAt(r)})},_decompress:function(o,n,e){var t,i,s,p,u,c,a,l,f=[],h=4,d=4,m=3,v="",w=[],A={val:e(0),position:n,index:1};for(i=0;3>i;i+=1)f[i]=i;for(p=0,c=Math.pow(2,2),a=1;a!=c;)u=A.val&A.position,A.position>>=1,0==A.position&&(A.position=n,A.val=e(A.index++)),p|=(u>0?1:0)*a,a<<=1;switch(t=p){case 0:for(p=0,c=Math.pow(2,8),a=1;a!=c;)u=A.val&A.position,A.position>>=1,0==A.position&&(A.position=n,A.val=e(A.index++)),p|=(u>0?1:0)*a,a<<=1;l=r(p);break;case 1:for(p=0,c=Math.pow(2,16),a=1;a!=c;)u=A.val&A.position,A.position>>=1,0==A.position&&(A.position=n,A.val=e(A.index++)),p|=(u>0?1:0)*a,a<<=1;l=r(p);break;case 2:return""}for(f[3]=l,s=l,w.push(l);;){if(A.index>o)return"";for(p=0,c=Math.pow(2,m),a=1;a!=c;)u=A.val&A.position,A.position>>=1,0==A.position&&(A.position=n,A.val=e(A.index++)),p|=(u>0?1:0)*a,a<<=1;switch(l=p){case 0:for(p=0,c=Math.pow(2,8),a=1;a!=c;)u=A.val&A.position,A.position>>=1,0==A.position&&(A.position=n,A.val=e(A.index++)),p|=(u>0?1:0)*a,a<<=1;f[d++]=r(p),l=d-1,h--;break;case 1:for(p=0,c=Math.pow(2,16),a=1;a!=c;)u=A.val&A.position,A.position>>=1,0==A.position&&(A.position=n,A.val=e(A.index++)),p|=(u>0?1:0)*a,a<<=1;f[d++]=r(p),l=d-1,h--;break;case 2:return w.join("")}if(0==h&&(h=Math.pow(2,m),m++),f[l])v=f[l];else{if(l!==d)return null;v=s+s.charAt(0)}w.push(v),f[d++]=s+v.charAt(0),h--,s=v,0==h&&(h=Math.pow(2,m),m++)}}};return i}();"function"==typeof define&&define.amd?define(function(){return LZString}):"undefined"!=typeof module&&null!=module&&(module.exports=LZString);
        const RARITY_TIERS = [
          { label: "Common", statMin: 0, statMax: 0, bonusAC: 0 },
          { label: "Rare", statMin: 6, statMax: 10, bonusAC: 0 },
          { label: "Epic", statMin: 11, statMax: 15, bonusAC: 2 },
          { label: "Mythical", statMin: 21, statMax: 25, bonusAC: 4 },
          { label: "Ascendant", statMin: 26, statMax: 30, bonusAC: 5 },
        ];

        const rarityLabelIndex = RARITY_TIERS.reduce((acc, tier, idx) => {
          acc[tier.label.toLowerCase()] = idx;
          return acc;
        }, {});

        const RARITY_COLORS = {
          Common: "#ffffff",
          Rare: "#83b9ff",
          Epic: "#ed99e0",
          Mythical: "#6aa84f",
          Ascendant: "#ff8282",
        };

        const RESIST_COLORS = {
          fire: "#ff5a5a",
          electric: "#b86bff",
          poison: "#2f7a2f",
          cold: "#7cc9ff",
          acid: "#b38b00",
          disease: "#ff9c42",
          holy: "#f2d36b",
          dark: "#a88cff",
        };

        const RACES = [
          { value: "", label: "Select race", bonus: { str: 0, dex: 0, con: 0 }, perk: null },
          { value: "human", label: "Human", bonus: { str: 5, dex: 0, con: 5 }, perk: "Desperation" },
          { value: "tundrian", label: "Tundrian", bonus: { str: 10, dex: 0, con: 0 }, perk: "Frozen Heart" },
          { value: "brimlock", label: "Brimlock", bonus: { str: 0, dex: 0, con: 5 }, perk: "Demon Blood" },
          { value: "komodan", label: "Komodan", bonus: { str: 0, dex: 0, con: 5 }, perk: "Magic Shield" },
          { value: "elf", label: "Elf", bonus: { str: 0, dex: 10, con: 0 }, perk: "Parry" },
          { value: "orc", label: "Orc", bonus: { str: 0, dex: 0, con: 10 }, perk: "Hazmat" },
          { value: "gnoll", label: "Gnoll", bonus: { str: 0, dex: 0, con: 5 }, perk: "Rejuvenation" },
          { value: "dark-elf", label: "Dark Elf", bonus: { str: 0, dex: 5, con: 0 }, perk: "Alchemist" },
        ];
        const CORE_BUILD_SLOTS = ["Weapon", "Helmet", "Chest", "Leggings", "Gauntlets", "Shield"];

        const normalizeRarityLabel = (label) => {
          const lower = String(label || "").toLowerCase().trim();
          if (!lower) return null;
          if (lower === "normal" || lower === "regular" || lower === "common") return "Common";
          return RARITY_TIERS.find((t) => t.label.toLowerCase() === lower)?.label || null;
        };

        const rarityIndexFromLabel = (label) => {
          const normalized = normalizeRarityLabel(label);
          if (!normalized) return 0;
          return rarityLabelIndex[normalized.toLowerCase()] ?? 0;
        };

        const rarityLabelFromValue = (value) => {
          if (value === null || value === undefined || value === "") return null;
          if (typeof value === "number") {
            return RARITY_TIERS[value] ? RARITY_TIERS[value].label : null;
          }
          return normalizeRarityLabel(value);
        };

        const totals = {
          armor: document.getElementById("sum-armor"),
          weight: document.getElementById("sum-weight"),
          dps: document.getElementById("sum-dps"),
          element: document.getElementById("sum-element"),
          toHit: document.getElementById("sum-tohit"),
          str: document.getElementById("sum-str"),
          con: document.getElementById("sum-con"),
          dex: document.getElementById("sum-dex"),
          resists: document.getElementById("sum-resists"),
          perks: document.getElementById("sum-perks"),
        };

        const selectedBySlot = {};
        const mastery = window.BuildMastery;
        const includeMastery = document.getElementById("include-mastery");
        const maxMastery = document.getElementById("max-mastery");
        const resetMastery = document.getElementById("reset-mastery");
        const keystoneList = document.getElementById("sum-keystones");
        const quickSummaryEls = {
          armor: document.querySelector('[data-quick-stat="armor"]'),
          dps: document.querySelector('[data-quick-stat="dps"]'),
          weight: document.querySelector('[data-quick-stat="weight"]'),
          str: document.querySelector('[data-quick-stat="str"]'),
          con: document.querySelector('[data-quick-stat="con"]'),
          dex: document.querySelector('[data-quick-stat="dex"]'),
          health: document.querySelector('[data-quick-stat="health"]'),
          dr: document.querySelector('[data-quick-stat="dr"]'),
        };
        const buildIssueEls = {
          container: document.getElementById("build-issues"),
          list: document.querySelector("[data-build-issue-list]"),
          count: document.querySelector("[data-build-issue-count]"),
        };
        const tooltip = document.createElement("div");
        tooltip.id = "planner-tooltip";
        tooltip.className = "planner-tooltip";
        tooltip.setAttribute("role", "tooltip");
        tooltip.hidden = true;
        document.body.appendChild(tooltip);
        let tooltipTrigger = null;
        let tooltipAnchorRect = null;
        let tooltipTimer = null;
        let tooltipFocusFrame = null;
        const hideTooltip = () => {
          // A click or Escape can arrive before the focus event's deferred positioning.
          if (tooltipFocusFrame !== null) window.cancelAnimationFrame(tooltipFocusFrame);
          tooltipFocusFrame = null;
          window.clearTimeout(tooltipTimer);
          tooltip.hidden = true;
          tooltipTrigger?.removeAttribute("aria-describedby");
          tooltipTrigger = null;
          tooltipAnchorRect = null;
        };
        const showTooltip = (trigger) => {
          hideTooltip();
          const text = trigger.closest("[data-tooltip]")?.dataset.tooltip;
          if (!text) return;
          tooltipTrigger = trigger;
          tooltip.textContent = text;
          tooltip.hidden = false;
          trigger.setAttribute("aria-describedby", tooltip.id);
          const rect = trigger.getBoundingClientRect();
          tooltipAnchorRect = rect;
          const size = tooltip.getBoundingClientRect();
          tooltip.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - size.width - 12))}px`;
          tooltip.style.top = `${Math.max(12, rect.bottom + size.height + 20 < window.innerHeight ? rect.bottom + 8 : rect.top - size.height - 8)}px`;
        };
        const scheduleTooltipHide = () => {
          tooltipTimer = window.setTimeout(hideTooltip, 150);
        };
        const bindPlannerTooltip = (trigger) => {
          trigger.addEventListener("mouseenter", () => showTooltip(trigger));
          trigger.addEventListener("mouseleave", scheduleTooltipHide);
          trigger.addEventListener("focus", () => {
            tooltipFocusFrame = window.requestAnimationFrame(() => {
              tooltipFocusFrame = null;
              if (document.activeElement === trigger) showTooltip(trigger);
            });
          });
          trigger.addEventListener("blur", hideTooltip);
          trigger.addEventListener("click", () => showTooltip(trigger));
        };
        tooltip.addEventListener("mouseenter", () => window.clearTimeout(tooltipTimer));
        tooltip.addEventListener("mouseleave", scheduleTooltipHide);
        document.addEventListener("keydown", (event) => {
          if (event.key === "Escape") hideTooltip();
        });
        document.addEventListener("click", (event) => {
          if (!event.target.closest(".planner-tip-trigger, .planner-tooltip")) hideTooltip();
        });
        window.addEventListener("scroll", (event) => {
          if (!tooltipTrigger || (event.target instanceof Node && tooltip.contains(event.target))) return;
          const rect = tooltipTrigger.getBoundingClientRect();
          // Ignore queued scroll events when the tooltip already matches its anchor.
          if (!tooltipAnchorRect || Math.abs(rect.top - tooltipAnchorRect.top) > .5 || Math.abs(rect.left - tooltipAnchorRect.left) > .5) hideTooltip();
        }, true);
        window.addEventListener("resize", hideTooltip);

        const setElementTitle = (element, title = "") => {
          if (!element) return;
          const card = element.closest(".quick-summary-card, .summary-card");
          if (!card) return;
          card.dataset.tooltip = title;
          const label = card.querySelector(".quick-summary-label, .summary-label");
          if (!label || label.querySelector("button")) return;
          const trigger = document.createElement("button");
          trigger.type = "button";
          trigger.className = "planner-tip-trigger";
          trigger.textContent = label.textContent;
          trigger.setAttribute("aria-label", `${label.textContent} calculation details`);
          label.textContent = "";
          label.appendChild(trigger);
          bindPlannerTooltip(trigger);
        };
        const setElementTextAndTitle = (element, value, title = "") => {
          if (!element) return;
          element.textContent = value;
          setElementTitle(element, title);
        };
        const setQuickSummary = (key, value, title = "") =>
          setElementTextAndTitle(quickSummaryEls[key], value, title);
        const SHORT_STATE_PARAM = "b";
        const LEGACY_STATE_PARAM = "build";
        const BUILD_STATE_VERSION = 2;
        const LEGACY_RARITY_INDEX_MAP = [0, 1, 1, 2, 2, 3, 4];
        const migrateRarityIndex = (value, sourceVersion) => {
          const index = Math.max(0, Math.trunc(toNumber(value)));
          if (toNumber(sourceVersion) >= BUILD_STATE_VERSION) {
            return Math.min(index, RARITY_TIERS.length - 1);
          }
          return LEGACY_RARITY_INDEX_MAP[index] ?? RARITY_TIERS.length - 1;
        };
        const getBuildParamFromSearch = (search) => {
          const params = new URLSearchParams(search || "");
          return params.get(SHORT_STATE_PARAM) || params.get(LEGACY_STATE_PARAM) || "";
        };
        const hashBuildParam = (value) => {
          const str = String(value || "");
          let hash = 2166136261;
          for (let i = 0; i < str.length; i += 1) {
            hash ^= str.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
          }
          return ("00000000" + (hash >>> 0).toString(16)).slice(-8);
        };
        const trackBuildEvent = (eventName, buildParam) => {
          if (typeof window.gtag !== "function") return;
          const raw = String(buildParam || "");
          if (!raw) return;
          window.gtag("event", eventName, {
            build_id: hashBuildParam(raw),
            build_len: raw.length,
            build_version: BUILD_STATE_VERSION,
          });
        };
        const initialBuildParam = getBuildParamFromSearch(window.location.search);
        const BASE_STAT_MIN = 5;
        const BASE_STAT_MAX = 200;
        const BASE_STAT_IDS = new Set(["char-str", "char-dex", "char-con"]);
        const BASE_STAT_START = BASE_STAT_MIN * BASE_STAT_IDS.size;
        const { getBaseStatLimit } = window.RogueCodexUtils;
        const clampBaseStatValue = (value) => {
          const num = Number(value);
          if (!Number.isFinite(num)) return BASE_STAT_MIN;
          return Math.min(BASE_STAT_MAX, Math.max(BASE_STAT_MIN, Math.trunc(num)));
        };
        let perkOptions = [];
        let raceOptions = [];
        const raceSelect = document.getElementById("char-race");
        const populateRaceOptions = () => {
          if (!raceSelect) return;
          raceSelect.innerHTML = RACES.map(
            (r) => `<option value="${r.value}">${r.label}</option>`
          ).join("");
        };

        const getItemHref = (item) => {
          if (!item) return "";
          const name = String(item.name || "").trim();
          if (!name) return "";
          const itemKey = item.id !== null && item.id !== undefined ? item.id : name;
          if (item.kind === "weapon") return `pages/items/weapons.html?weapon=${encodeURIComponent(itemKey)}`;
          if (item.kind === "armor") return `pages/items/armors.html?armor=${encodeURIComponent(itemKey)}`;
          return "";
        };

        const gearImages = window.RogueCodexItemPageUtils.createImageLoader();

        const rarityRange = (item) => {
          const max = item.maxRarityLabel ?? item.max_rarity_label ?? item.max_rarity;
          const maxRarityIndex = rarityIndexFromLabel(rarityLabelFromValue(max));
          const minRarityIndex = Math.min(maxRarityIndex, Math.max(0, item.minRarity || 0));
          return { minRarityIndex, maxRarityIndex };
        };

        const setSlotImage = (slot, item, folder, options = {}) => {
          const restoreState = options && typeof options === "object" ? options.restoreState : null;
          const skipPersist = Boolean(options && typeof options === "object" && options.skipPersist);
          const card = slotEls.get(slot);
          if (!card) return;
          const img = card.querySelector(".slot-image");
          const placeholder = card.querySelector(".slot-placeholder");
          if (!img || !placeholder) return;
          card.classList.add("has-item");
          const titleEl = card.querySelector("[data-slot-item]");
          if (titleEl) {
            const itemName = String(item?.name || "").trim();
            titleEl.textContent = itemName || "Unknown";
            const href = getItemHref(item);
            if (href) {
              titleEl.setAttribute("href", href);
              titleEl.target = "_blank";
              titleEl.rel = "noopener noreferrer";
              titleEl.title = "Open item details in a new tab";
              titleEl.tabIndex = 0;
              titleEl.setAttribute("aria-label", `Open ${itemName} in a new tab`);
            } else {
              titleEl.removeAttribute("href");
              titleEl.tabIndex = -1;
              titleEl.removeAttribute("aria-label");
            }
          }
          const { minRarityIndex, maxRarityIndex } = rarityRange(item);
          const restoredRarityIndex = Math.trunc(Number(restoreState?.rarityIndex) || 0);
          const rarityIndex = Math.max(minRarityIndex, Math.min(maxRarityIndex, restoredRarityIndex));
          selectedBySlot[slot] = {
            ...item,
            rarityIndex,
            minRarityIndex,
            maxRarityIndex,
            ...mastery.normalize(restoreState?.mastery, restoreState?.keystone),
            offerMask: restoreState?.recorded && window.ReplayReader.keystones(restoreState.offerMask).length === 3
              ? restoreState.offerMask : 0,
            bonusStr: 0,
            bonusDex: 0,
            bonusCon: 0,
            bonusAC: 0,
            bonusResists: { fire: 0, cold: 0, electric: 0, acid: 0, poison: 0, disease: 0 },
          };

          if (restoreState) {
            const data = selectedBySlot[slot];
            data.recorded = restoreState.recorded === true;
            const restoredExtraPerkName = restoreState.extraPerkName || null;
            data.extraPerkName = restoredExtraPerkName === "Touriquet" ? "Tourniquet" : restoredExtraPerkName;
            data.extraPerkTier = restoreState.extraPerkTier || null;
            data.bonusStr = typeof restoreState.bonusStr === "number" ? restoreState.bonusStr : 0;
            data.bonusDex = typeof restoreState.bonusDex === "number" ? restoreState.bonusDex : 0;
            data.bonusCon = typeof restoreState.bonusCon === "number" ? restoreState.bonusCon : 0;

            const tier = getRarityTier(data.rarityIndex);
            data.bonusAC = tier.bonusAC;
            normalizeRarityBonuses(data);
          } else {
            rollRarityBonuses(slot);
          }

          updateSlotRarityUI(slot);
          updateSlotPerkUI(slot);
          updateMasteryUI(slot);
          updatePlannerStatus();
          if (!skipPersist) schedulePersistState();
          const selection = selectedBySlot[slot];
          gearImages.ensureImage(img, placeholder, item, folder, {
            isCurrent: () => selectedBySlot[slot] === selection,
          });
        };

        const clearSlot = (slot, { batch = false } = {}) => {
          const card = slotEls.get(slot);
          if (!card) return;
          const img = card.querySelector(".slot-image");
          const placeholder = card.querySelector(".slot-placeholder");
          const titleEl = card.querySelector("[data-slot-item]");
          if (img) {
            img.removeAttribute("src");
            img.style.display = "none";
          }
          if (placeholder) {
            placeholder.style.display = "flex";
          }
          if (titleEl) {
            titleEl.textContent = "";
            titleEl.removeAttribute("href");
            titleEl.tabIndex = -1;
            titleEl.removeAttribute("aria-label");
          }
          card.classList.remove("has-item");
          delete selectedBySlot[slot];
          updateMasteryUI(slot);
          updateSlotPerkUI(slot, true);
          updateSlotRarityUI(slot);
          updateStatAdjustUI(slot);
          if (batch) return;
          updateTotals();
          updatePlannerStatus();
          schedulePersistState();
        };

        const updatePlannerStatus = () => {
          const status = document.getElementById("planner-status");
          if (!status) return;
          const selectedCount = Object.keys(selectedBySlot).length;
          const level = getCharStat("char-level");
          const baseStatLimit = getBaseStatLimit(level);
          const baseStatSpent = Math.max(
            0,
            getCharStat("char-str") + getCharStat("char-dex") + getCharStat("char-con") - BASE_STAT_START
          );
          const remaining = baseStatLimit - baseStatSpent;
          const statText = remaining >= 0 ? `${remaining} stat pts open` : `${Math.abs(remaining)} stat pts over`;
          status.textContent = `${selectedCount} / ${slotEls.size} slots selected · ${statText}`;
        };

        const perkDescriptions = new Map();
        const describePerk = (label) => {
          const match = String(label).match(/\s*\((?:Tier\s*|T)([1-3])\)\s*$/i);
          const name = match ? String(label).slice(0, match.index).trim() : String(label).trim();
          const tier = match ? Number(match[1]) : null;
          const entry = perkDescriptions.get(name.toLowerCase());
          const lines = Array.isArray(entry?.details) ? entry.details : [];
          // Square brackets encode tiers; parentheses may encode weapon-speed values.
          const details = lines.map((line) => String(line).replace(/\[([^\]]+)\]/g, (original, values) => {
            const tiers = values.split("/").map((value) => value.trim());
            return tier && tiers.length === 3 ? tiers[tier - 1] : original;
          }));
          return [tier ? `${name} (Tier ${tier})` : name, ...(details.length ? details : ["Perk details unavailable."])].join("\n\n");
        };

        const dataset = {
          weapons: [],
          armors: [],
        };

        const trimTrailingDefaults = (values) => {
          if (!Array.isArray(values)) return [];
          let end = values.length;
          while (end > 0) {
            const value = values[end - 1];
            if (value === 0 || value === "" || value === null || value === undefined) {
              end -= 1;
            } else {
              break;
            }
          }
          return values.slice(0, end);
        };

        const packState = (state) => {
          if (!state) return null;
          const char = state.char || {};
          const slots = Array.isArray(state.slots) ? state.slots : [];
          return {
            v: BUILD_STATE_VERSION,
            // Optional fields extend v2 without changing its rarity numbering.
            ...(state.includeMastery === false ? { m: 0 } : {}),
            c: [
              toNumber(char.level),
              toNumber(char.str),
              toNumber(char.dex),
              toNumber(char.con),
              toNumber(char.skill),
              char.race || "",
            ],
            s: slots.map((entry) =>
              trimTrailingDefaults([
                entry.slot || "",
                entry.kind === "weapon" ? 1 : entry.kind === "armor" ? 2 : 0,
                entry.name || "",
                toNumber(entry.rarityIndex),
                entry.extraPerkName || "",
                toNumber(entry.extraPerkTier || 0),
                toNumber(entry.bonusStr),
                toNumber(entry.bonusDex),
                toNumber(entry.bonusCon),
                entry.id ?? "",
                entry.recorded ? 1 : 0,
                entry.mastery,
                entry.keystone,
                entry.offerMask,
              ])
            ),
          };
        };

        const unpackState = (packed) => {
          if (!packed || !Array.isArray(packed.c)) return null;
          const [level, str, dex, con, skill, race] = packed.c;
          const slots = Array.isArray(packed.s) ? packed.s : [];
          const decodedSlots = slots
            .map((entry) => {
              if (!Array.isArray(entry)) return null;
              const slot = entry[0] || "";
              const kindCode = entry[1] || 0;
              const name = entry[2] || "";
              if (!slot || !name) return null;
              return {
                slot,
                kind: kindCode === 1 ? "weapon" : kindCode === 2 ? "armor" : "",
                name,
                id: entry[9] ?? null,
                recorded: entry[10] === 1,
                mastery: entry[11],
                keystone: entry[12],
                offerMask: entry[13],
                rarityIndex: migrateRarityIndex(entry[3], packed.v),
                extraPerkName: entry[4] ? String(entry[4]) : null,
                extraPerkTier: entry[5] ? toNumber(entry[5]) : null,
                bonusStr: toNumber(entry[6]),
                bonusDex: toNumber(entry[7]),
                bonusCon: toNumber(entry[8]),
              };
            })
            .filter(Boolean);
          return {
            slots: decodedSlots,
            includeMastery: packed.m !== 0,
            char: {
              level: toNumber(level),
              str: toNumber(str),
              dex: toNumber(dex),
              con: toNumber(con),
              skill: toNumber(skill),
              race: race || "",
            },
          };
        };

        const encodeState = () => {
          const entries = Object.entries(selectedBySlot).map(([slot, item]) => ({
            slot,
            name: item.name,
            id: item.id,
            kind: item.kind,
            recorded: item.recorded,
            mastery: item.mastery,
            keystone: item.keystone,
            offerMask: item.offerMask,
            rarityIndex: item.rarityIndex,
            extraPerkName: item.extraPerkName || null,
            extraPerkTier: item.extraPerkTier || null,
            bonusStr: item.bonusStr ?? null,
            bonusDex: item.bonusDex ?? null,
            bonusCon: item.bonusCon ?? null,
          }));

          const char = {
            level: toNumber(document.getElementById("char-level")?.value),
            str: toNumber(document.getElementById("char-str")?.value),
            dex: toNumber(document.getElementById("char-dex")?.value),
            con: toNumber(document.getElementById("char-con")?.value),
            skill: toNumber(document.getElementById("char-skill")?.value),
            race: document.getElementById("char-race")?.value || "",
          };

          return { slots: entries, char, includeMastery: includeMastery.checked };
        };

        const encodeStateForUrl = (state) => {
          if (!state) return "";
          try {
            const packed = packState(state);
            if (!packed) return "";
            return LZString.compressToEncodedURIComponent(JSON.stringify(packed)) || "";
          } catch (error) {
            return "";
          }
        };

        const decodeStatePayload = (raw) => {
          if (!raw) return null;
          const trimmed = String(raw || "").trim();
          let parsed = null;
          try {
            const decompressed = LZString.decompressFromEncodedURIComponent(trimmed);
            if (decompressed) {
              parsed = JSON.parse(decompressed);
            }
          } catch (error) {
            parsed = null;
          }
          if (!parsed && (trimmed.startsWith("{") || trimmed.startsWith("["))) {
            try {
              parsed = JSON.parse(trimmed);
            } catch (error) {
              parsed = null;
            }
          }
          if (!parsed) return null;
          if (Array.isArray(parsed.c) && Array.isArray(parsed.s)) {
            return unpackState(parsed);
          }
          if (Array.isArray(parsed.slots)) {
            return {
              ...parsed,
              slots: parsed.slots.map((entry) => ({
                ...entry,
                rarityIndex: migrateRarityIndex(entry?.rarityIndex, parsed.v),
              })),
            };
          }
          return null;
        };

        const persistState = () => {
          try {
            const state = encodeState();
            const encoded = encodeStateForUrl(state);
            const url = new URL(window.location.href);
            if (encoded) {
              url.searchParams.set(SHORT_STATE_PARAM, encoded);
              url.searchParams.delete(LEGACY_STATE_PARAM);
            } else {
              url.searchParams.delete(SHORT_STATE_PARAM);
              url.searchParams.delete(LEGACY_STATE_PARAM);
            }
            window.history.replaceState({}, "", url.toString());
          } catch (error) {
            /* ignore */
          }
        };

        let persistTimer = null;
        const schedulePersistState = (delay = 200) => {
          if (persistTimer) window.clearTimeout(persistTimer);
          persistTimer = window.setTimeout(() => {
            persistTimer = null;
            persistState();
          }, delay);
        };
        const persistStateNow = () => {
          if (persistTimer) window.clearTimeout(persistTimer);
          persistTimer = null;
          persistState();
        };

        const decodeState = () => {
          try {
            const url = new URL(window.location.href);
            const raw = url.searchParams.get(SHORT_STATE_PARAM);
            const legacyRaw = url.searchParams.get(LEGACY_STATE_PARAM);
            const decoded = raw ? decodeStatePayload(raw) : null;
            if (decoded) return decoded;
            if (!legacyRaw) return null;
            return decodeStatePayload(legacyRaw);
          } catch (error) {
            return null;
          }
        };

        const findItem = (kind, name, id) => {
          const list = kind === "weapon" ? dataset.weapons : dataset.armors;
          // New links use IDs; older shared builds retain name-based lookup.
          if (id !== null && id !== undefined && id !== "") {
            return list.find((item) => String(item.id) === String(id));
          }
          const lower = String(name || "").toLowerCase();
          return list.find((item) => String(item.name || "").toLowerCase() === lower);
        };

        const applySavedState = () => {
          const state = decodeState();
          if (!state) return;
          includeMastery.checked = state.includeMastery !== false;
          state.slots.forEach((entry) => {
            const item = findItem(entry.kind, entry.name, entry.id);
            if (!item || item.slot !== entry.slot) return;
            const folder = entry.kind === "weapon" ? "weapons" : "armors";
            setSlotImage(entry.slot, item, folder, { restoreState: entry, skipPersist: true });
          });

          if (state.char) {
            const setVal = (id, val) => {
              const el = document.getElementById(id);
              if (!el) return;
              if (BASE_STAT_IDS.has(id)) {
                el.value = clampBaseStatValue(val);
                return;
              }
              el.value = val;
            };
            setVal("char-level", state.char.level);
            setVal("char-str", state.char.str);
            setVal("char-dex", state.char.dex);
            setVal("char-con", state.char.con);
            setVal("char-skill", state.char.skill);
            setVal("char-race", state.char.race || "");
          }

          updateTotals();
        };

        const wireCharacterSliders = () => {
          const sliders = [
            { id: "char-level", label: "val-level" },
            { id: "char-str", label: "val-str" },
            { id: "char-dex", label: "val-dex" },
            { id: "char-con", label: "val-con" },
            { id: "char-skill", label: "val-skill" },
          ];
          sliders.forEach(({ id, label }) => {
            const input = document.getElementById(id);
            const valueEl = document.getElementById(label);
            if (!input || !valueEl) return;
            const update = (shouldPersist = false) => {
              if (BASE_STAT_IDS.has(id)) {
                input.value = clampBaseStatValue(input.value);
              }
              valueEl.textContent = input.value;
              updateTotals();
              if (shouldPersist) schedulePersistState();
            };
            input.addEventListener("input", () => update(true));
            update(false);
          });
          if (raceSelect) {
            if (!raceSelect.options.length) populateRaceOptions();
            raceSelect.addEventListener("change", () => {
              updateTotals();
              schedulePersistState();
            });
          }
        };

        const toNumber = (value) => {
          const num = Number(value);
          return Number.isNaN(num) ? 0 : num;
        };

        const sumObjects = (list, key) => list.reduce((acc, obj) => acc + toNumber(obj?.[key]), 0);

        const getRarityTier = (rarityIndex) => RARITY_TIERS[rarityIndex] || RARITY_TIERS[0];

        const getRarityStatCap = (rarityIndex) => {
          const tier = getRarityTier(rarityIndex);
          const max = Number(tier?.statMax);
          return Number.isFinite(max) ? Math.min(30, Math.max(0, Math.trunc(max))) : 0;
        };

        const getBonusStatSum = (data) =>
          toNumber(data?.bonusStr) + toNumber(data?.bonusDex) + toNumber(data?.bonusCon);

        const normalizeRarityBonuses = (data) => {
          if (!data) return;
          data.bonusStr = Math.max(0, Math.trunc(toNumber(data.bonusStr)));
          data.bonusDex = Math.max(0, Math.trunc(toNumber(data.bonusDex)));
          data.bonusCon = Math.max(0, Math.trunc(toNumber(data.bonusCon)));

          const cap = getRarityStatCap(data.rarityIndex);
          let sum = getBonusStatSum(data);
          if (sum <= cap) return;

          let overflow = sum - cap;
          const keys = ["bonusStr", "bonusDex", "bonusCon"].sort((a, b) => toNumber(data[b]) - toNumber(data[a]));
          for (const key of keys) {
            if (overflow <= 0) break;
            const current = toNumber(data[key]);
            const reduce = Math.min(current, overflow);
            data[key] = current - reduce;
            overflow -= reduce;
          }
        };

        const allocateStats = (total) => {
          let remaining = Math.max(0, Math.round(total));
          const dist = { str: 0, dex: 0, con: 0 };
          const keys = ["str", "dex", "con"];
          while (remaining > 0) {
            const key = keys[Math.floor(Math.random() * keys.length)];
            dist[key] += 1;
            remaining -= 1;
          }
          return dist;
        };

        const getCharStat = (id) => {
          const el = document.getElementById(id);
          const value = el ? toNumber(el.value) : 0;
          if (BASE_STAT_IDS.has(id)) {
            return clampBaseStatValue(value);
          }
          return value;
        };

        const getRaceData = (value) => RACES.find((r) => r.value === value) || RACES[0];

        const getRaceTier = (level) => {
          if (level >= 100) return 3;
          if (level >= 71) return 2;
          return 1;
        };

        const isSlotZero = (slotValue) =>
          slotValue === 0 || (typeof slotValue === "string" && slotValue.trim() === "0");

        const toArmor = (raw) => {
          const fields = (raw && raw.fields) || {};
          const electric = fields.electric_resistance ?? fields.lightning_resistance;
          const slotRaw = fields.slot_label ?? fields.slot;
          if (isSlotZero(slotRaw)) return null;
          return {
            kind: "armor",
            id: raw.id ?? raw.ID ?? null,
            name: raw.name || raw.Name,
            codexHidden: Boolean(raw.codex_hidden === true || raw.codexHidden === true),
            slot: slotRaw || "",
            image: raw.image || raw.icon || raw.thumbnail || "",
            maxRarityLabel: fields.max_rarity_label || fields.max_rarity,
            minRarity: toNumber(fields.minimum_rarity),
            specialRequirement: utils.armorSpecialRequirement(fields),
            armor: toNumber(fields.armor),
            weight: toNumber(fields.weight),
            level: toNumber(fields.level),
            playerLevelRequirement: toNumber(fields.player_level_requirement),
            toHit: toNumber(fields.to_hit),
            strength: toNumber(fields.strength),
            constitution: toNumber(fields.constitution),
            dexterity: toNumber(fields.dexterity),
            resistances: {
              fire: toNumber(fields.fire_resistance),
              cold: toNumber(fields.cold_resistance),
              electric: toNumber(electric),
              acid: toNumber(fields.acid_resistance),
              poison: toNumber(fields.poison_resistance),
              disease: toNumber(fields.disease_resistance),
              holy: toNumber(fields.holy_resistance),
              dark: toNumber(fields.dark_resistance),
            },
            perk: fields.perk ? fields.perk_label || fields.perk : null,
            corruptedPerk: fields.corrupted_perk
              ? fields.corrupted_perk_label || fields.corrupted_perk
              : null,
          };
        };

        const computeDps = (minDamage, maxDamage, attackSpeed) => {
          const min = Number(minDamage);
          const max = Number(maxDamage);
          const speed = Number(attackSpeed);
          if (Number.isNaN(min) || Number.isNaN(max) || Number.isNaN(speed) || speed === 0) return 0;
          const avgDamage = (min + max) / 2;
          return Number((avgDamage * (1000 / speed)).toFixed(2));
        };

        const toWeapon = (raw) => {
          const fields = (raw && raw.fields) || {};
          const dps = computeDps(fields.min_damage, fields.max_damage, fields.attack_speed);
          return {
            kind: "weapon",
            id: raw.id ?? raw.ID ?? null,
            name: raw.name || raw.Name,
            codexHidden: Boolean(raw.codex_hidden === true || raw.codexHidden === true),
            slot: "Weapon",
            image: raw.image || raw.icon || raw.thumbnail || "",
            maxRarityLabel: fields.max_rarity_label || fields.max_rarity,
            minRarity: toNumber(fields.minimum_rarity),
            dps,
            weight: toNumber(fields.weight),
            levelRequirement: toNumber(fields.level_requirement),
            skillRequirement: toNumber(fields.skill_requirement),
            element: fields.element_label || (fields.element ? fields.element : "None"),
            toHit: toNumber(fields.to_hit),
            strength: toNumber(fields.strength),
            constitution: toNumber(fields.constitution),
            dexterity: toNumber(fields.dexterity),
            resistances: {
              fire: toNumber(fields.fire_resistance),
              cold: toNumber(fields.cold_resistance),
              electric: toNumber(fields.electric_resistance),
              acid: toNumber(fields.acid_resistance),
              poison: toNumber(fields.poison_resistance),
              disease: toNumber(fields.disease_resistance),
              holy: toNumber(fields.holy_resistance),
              dark: toNumber(fields.dark_resistance),
            },
            perk: fields.perk ? fields.perk_label || fields.perk : null,
            corruptedPerk: fields.corrupted_perk
              ? fields.corrupted_perk_label || fields.corrupted_perk
              : null,
          };
        };

        const formatResists = (res, options = {}) => {
          const includeZero = Boolean(options.includeZero);
          const entries = [];
          const labels = {
            fire: "Fire",
            cold: "Cold",
            electric: "Electric",
            acid: "Acid",
            poison: "Poison",
            disease: "Disease",
            holy: "Holy",
            dark: "Dark",
          };
          Object.entries(labels).forEach(([key, label]) => {
            const value = toNumber(res ? res[key] : 0);
            if (value !== 0 || includeZero) {
              entries.push({ label, value, color: RESIST_COLORS[key] });
            }
          });
          return entries;
        };

        const rollRarityBonuses = (slot) => {
          const data = selectedBySlot[slot];
          if (!data) return;
          const tier = RARITY_TIERS[data.rarityIndex] || RARITY_TIERS[0];
          const statTotal =
            tier.statMin === tier.statMax
              ? tier.statMin
              : Math.floor(Math.random() * (tier.statMax - tier.statMin + 1)) + tier.statMin;
          const stats = allocateStats(statTotal);
          data.bonusStr = stats.str;
          data.bonusDex = stats.dex;
          data.bonusCon = stats.con;
          data.bonusAC = tier.bonusAC;
          data.bonusResists = {
            fire: 0,
            cold: 0,
            electric: 0,
            acid: 0,
            poison: 0,
            disease: 0,
            holy: 0,
            dark: 0,
          };
        };

        const updateStatAdjustUI = (slot) => {
          const card = slotEls.get(slot);
          if (!card) return;
          const row = card.querySelector("[data-stat-row]");
          const data = selectedBySlot[slot];
          if (!row || !data || data.rarityIndex < 1) {
            if (row) {
              row.style.display = "none";
              row.querySelectorAll("[data-stat-value]").forEach((value) => (value.textContent = "0"));
            }
            return;
          }
          row.style.display = "flex";
          normalizeRarityBonuses(data);
          const cap = getRarityStatCap(data.rarityIndex);
          const sum = getBonusStatSum(data);
          const remaining = Math.max(0, cap - sum);
          row.title = `Rarity bonus stats: ${sum}/${cap} (remaining ${remaining})`;
          row.querySelectorAll(".stat-row").forEach((container) => {
            const stat = container.dataset.stat;
            const valEl = container.querySelector("[data-stat-value]");
            if (!valEl) return;
            const current =
              stat === "str" ? data.bonusStr : stat === "dex" ? data.bonusDex : stat === "con" ? data.bonusCon : 0;
            valEl.textContent = current;
            const decBtn = container.querySelector("[data-stat-dec]");
            const incBtn = container.querySelector("[data-stat-inc]");
            if (decBtn) decBtn.disabled = current <= 0;
            if (incBtn) incBtn.disabled = remaining <= 0;
          });
        };

        const updateSlotPerkUI = (slot, clearOnly = false) => {
          const card = slotEls.get(slot);
          if (!card) return;
          const row = card.querySelector("[data-perk-row]");
          const select = card.querySelector("[data-perk-select]");
          const tierSelect = card.querySelector("[data-perk-tier]");
          const data = selectedBySlot[slot];

          if (clearOnly || !data || data.rarityIndex < 2) {
            if (row) row.style.display = "none";
            if (select) select.value = "";
            if (tierSelect) tierSelect.value = "1";
            if (data) {
              data.extraPerkName = null;
              data.extraPerkTier = null;
            }
            return;
          }

          if (row) row.style.display = "flex";

          const ensureOptions = () => {
            if (!select) return;
            if (select.dataset.bound === "true") return;
            select.innerHTML = '<option value="">Select perk</option>';
            perkOptions.forEach((name) => {
              const opt = document.createElement("option");
              opt.value = name;
              opt.textContent = name;
              select.appendChild(opt);
            });
            select.dataset.bound = "true";
            select.addEventListener("change", () => {
              const current = selectedBySlot[slot];
              if (!current) return;
              current.extraPerkName = select.value || null;
              schedulePersistState();
              updateTotals();
            });
            if (tierSelect) {
              tierSelect.addEventListener("change", () => {
                const current = selectedBySlot[slot];
                if (!current) return;
                current.extraPerkTier = Number(tierSelect.value) || 1;
                schedulePersistState();
                updateTotals();
              });
            }
          };

          ensureOptions();

          if (select) select.value = data.extraPerkName || "";
          if (tierSelect) tierSelect.value = String(data.extraPerkTier || 1);
        };

        const masteryControls = new Map();
        const choiceHelp = "In game you choose one of three random offers permanently. The planner lets you try all 22. Identical keystones apply once.";

        const updateMasteryUI = (slot) => {
          const ui = masteryControls.get(slot);
          if (!ui) return;
          const item = selectedBySlot[slot];
          const level = item?.mastery || 0;
          const key = item?.keystone || "";
          ui.row.hidden = !item;
          ui.choice.hidden = level < 5;
          const offers = window.ReplayReader.keystones(item?.offerMask);
          if (ui.offerMask !== item?.offerMask) {
            ui.offerMask = item?.offerMask;
            ui.select.replaceChildren(new Option(offers.length ? "Choose from 3 offers" : "Choose keystone", ""));
            const groups = offers.length ? { "Offered in replay": offers } : {};
            for (const [label, group] of Object.entries(mastery.groups)) {
              groups[label] = Object.keys(group).filter(name => !offers.includes(name));
            }
            for (const [label, names] of Object.entries(groups)) {
              if (!names.length) continue;
              const list = document.createElement("optgroup");
              list.label = label;
              for (const name of names) {
                const option = new Option(name, name);
                option.title = mastery.effects.get(name);
                list.append(option);
              }
              ui.select.append(list);
            }
          }
          ui.select.value = key;
          if (!item) return;
          const weapon = item.kind === "weapon";
          const bonus = mastery.itemBonus(item);
          ui.dec.disabled = level === 0;
          ui.inc.disabled = level === 10;
          ui.level.textContent = "Mastery " + mastery.levels[level];
          ui.level.setAttribute("aria-label", slot + " " + ui.level.textContent + " details");
          const percent = weapon ? level / 2 : level;
          const extra = level < 10 ? "" : weapon ? " · +5 hit" : " · +3 AC";
          ui.bonus.textContent = level ? "+" + percent + (weapon ? "% dmg" : "% AC") + extra : "Keystone at V";
          const tip = weapon
            ? "+0.5% damage per level. X adds +5 to hit."
            : "+1% base armor per level. X adds +3 AC.";
          const estimate = weapon ? "+" + mastery.round(bonus.dps) + " DPS" : "+" + mastery.round(bonus.armor + bonus.flat) + " AC";
          ui.level.dataset.tooltip = [ui.level.textContent + (level ? " · " + estimate + " estimated" : ""),
            tip, level < 5 ? "Choose a keystone at V." : "Lowering this item below V clears its keystone.",
            includeMastery.checked ? "" : "Excluded from totals."].filter(Boolean).join("\n");
          ui.info.dataset.tooltip = [key && key + "\n" + mastery.effects.get(key),
            offers.length && "Offered in replay · " + offers.join(", "), choiceHelp].filter(Boolean).join("\n");
        };

        const changeMastery = (slots, levelFor, keyFor = item => item.keystone) => {
          for (const slot of slots) {
            const item = selectedBySlot[slot];
            if (!item) continue;
            Object.assign(item, mastery.normalize(levelFor(item), keyFor(item)));
            updateMasteryUI(slot);
          }
          updateTotals();
          persistStateNow();
        };

        const bindMastery = (card, slot) => {
          const controls = document.getElementById("mastery-controls").content.cloneNode(true);
          const ui = {
            row: controls.querySelector(".slot-mastery"),
            dec: controls.querySelector("[data-mastery-dec]"),
            inc: controls.querySelector("[data-mastery-inc]"),
            level: controls.querySelector("[data-mastery-level]"),
            bonus: controls.querySelector("[data-mastery-bonus]"),
            choice: controls.querySelector(".slot-keystone"),
            info: controls.querySelector("[data-keystone-info]"),
            select: controls.querySelector("[data-keystone]"),
          };
          masteryControls.set(slot, ui);
          card.querySelector(".slot-rarity").after(ui.row);
          card.append(ui.choice);
          ui.dec.setAttribute("aria-label", "Decrease " + slot + " Mastery");
          ui.inc.setAttribute("aria-label", "Increase " + slot + " Mastery");
          ui.info.setAttribute("aria-label", slot + " keystone details");
          ui.select.setAttribute("aria-label", slot + " keystone");
          bindPlannerTooltip(ui.level);
          bindPlannerTooltip(ui.info);
          ui.dec.addEventListener("click", () => changeMastery([slot], item => item.mastery - 1));
          ui.inc.addEventListener("click", () => changeMastery([slot], item => item.mastery + 1));
          ui.select.addEventListener("change", () => changeMastery([slot], item => item.mastery, () => ui.select.value));
          updateMasteryUI(slot);
        };

        maxMastery.addEventListener("click", () => changeMastery(slotEls.keys(), () => 10));
        resetMastery.addEventListener("click", () => changeMastery(slotEls.keys(), () => 0));
        includeMastery.addEventListener("change", () => {
          for (const slot of slotEls.keys()) updateMasteryUI(slot);
          updateTotals();
          persistStateNow();
        });

        const renderKeystones = (bonuses, status) => {
          const enabled = includeMastery.checked;
          const assigned = [...bonuses.sources];
          const card = keystoneList.closest(".summary-card");
          card.hidden = !assigned.length;
          card.classList.toggle("mastery-muted", !enabled);
          const signature = JSON.stringify([enabled, status, assigned.map(([key, items]) =>
            [key, items.map(item => [item.slot, item.name])])]);
          if (keystoneList.dataset.signature === signature) return;
          keystoneList.dataset.signature = signature;
          if (tooltipTrigger && card.contains(tooltipTrigger)) hideTooltip();
          keystoneList.replaceChildren();
          if (!assigned.length) return;
          setElementTitle(keystoneList, choiceHelp);
          if (!enabled) keystoneList.append("Excluded from totals");
          for (const [key, items] of assigned) {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "summary-chip planner-tip-trigger planner-perk-tip keystone-tip";
            const label = enabled ? status[key] || mastery.standalone[key] || "" : "";
            const copies = items.length > 1 ? items.length + " items" : "";
            chip.textContent = [key, label, copies].filter(Boolean).join(" · ");
            chip.dataset.tooltip = [
              key + " · " + mastery.effects.get(key),
              ...items.map(item => item.slot + " · " + item.name),
              items.length > 1 ? "Only one copy applies." : "",
              label.startsWith("Needs") ? label + " to apply." : "",
              label === "Situational" ? "Depends on the attack or target. Excluded from static totals." : "",
              enabled ? "" : "Mastery bonuses are off.",
            ].filter(Boolean).join("\n");
            if (label === "Situational" || label.startsWith("Needs")) chip.classList.add("is-conditional");
            bindPlannerTooltip(chip);
            keystoneList.append(chip);
          }
        };

        const updateSlotRarityUI = (slot) => {
          const card = slotEls.get(slot);
          if (!card) return;
          const labelEl = card.querySelector("[data-rarity-label]");
          const maxEl = card.querySelector("[data-rarity-max]");
          const incBtn = card.querySelector("[data-rarity-inc]");
          const decBtn = card.querySelector("[data-rarity-dec]");
          const data = selectedBySlot[slot];

          if (!data) {
            if (labelEl) labelEl.textContent = "-";
            if (maxEl) maxEl.textContent = "";
            if (incBtn) incBtn.disabled = true;
            if (decBtn) decBtn.disabled = true;
            if (labelEl) labelEl.style.color = "var(--text-main)";
            if (labelEl) labelEl.title = "";
            return;
          }

          const tier = RARITY_TIERS[data.rarityIndex] || RARITY_TIERS[0];
          const maxTier = RARITY_TIERS[data.maxRarityIndex] || RARITY_TIERS[RARITY_TIERS.length - 1];
          if (labelEl) labelEl.textContent = tier.label;
          if (labelEl) labelEl.style.color = RARITY_COLORS[tier.label] || "var(--text-main)";
          if (maxEl) maxEl.textContent = "";
          if (labelEl) labelEl.title = `Rarity range: ${RARITY_TIERS[data.minRarityIndex].label} – ${maxTier.label}`;
          if (incBtn) incBtn.disabled = data.rarityIndex >= data.maxRarityIndex;
          if (decBtn) decBtn.disabled = data.rarityIndex <= data.minRarityIndex;
          updateSlotPerkUI(slot);
          updateStatAdjustUI(slot);
        };

        const formatIssueNumber = (value) => {
          const rounded = Math.round(toNumber(value) * 100) / 100;
          return Number.isInteger(rounded) ? String(rounded) : String(rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, ""));
        };

        const createBuildIssue = (key, label, title, level = "warning") => ({
          key,
          label,
          title,
          level,
        });

        const getMissingSlotIssues = () => {
          const missingSlots = CORE_BUILD_SLOTS.filter((slot) => slotEls.has(slot) && !selectedBySlot[slot]);
          if (!missingSlots.length) return [];
          const slotText = missingSlots.length === 1 ? "core slot" : "core slots";
          return [
            createBuildIssue(
              "missing-slots",
              `Missing ${missingSlots.length} ${slotText}`,
              `Empty core slots:\n${missingSlots.join("\n")}`
            ),
          ];
        };

        const getRequirementIssues = ({ selected, charLevel, charSkill }) => {
          const unmet = [];
          const manual = [];
          selected.forEach((item) => {
            const name = item?.name || "Selected item";
            if (item.kind === "weapon") {
              const skillRequirement = toNumber(item.skillRequirement);
              const levelRequirement = toNumber(item.levelRequirement);
              if (skillRequirement > charSkill) {
                unmet.push(`${name}: Skill ${charSkill} / ${skillRequirement}`);
              }
              if (levelRequirement > charLevel) {
                unmet.push(`${name}: Level ${charLevel} / ${levelRequirement}`);
              }
            } else if (item.kind === "armor") {
              const playerLevelRequirement = toNumber(item.playerLevelRequirement);
              if (item.specialRequirement) {
                manual.push(`${name}: ${item.specialRequirement}`);
              } else if (playerLevelRequirement > charLevel) {
                unmet.push(`${name}: Level ${charLevel} / ${playerLevelRequirement}`);
              }
            }
          });
          const issues = [];
          const countText = unmet.length === 1 ? "1 unmet req" : `${unmet.length} unmet reqs`;
          if (unmet.length) issues.push(createBuildIssue("requirements", countText, `Unmet requirements:\n${unmet.join("\n")}`, "error"));
          if (manual.length) issues.push(createBuildIssue("special", "Check in game", manual.join("\n")));
          return issues;
        };

        const getWeightIssue = ({ totalWeight, maxWeight }) => {
          const excess = totalWeight - maxWeight;
          if (excess <= 0) return [];
          return [
            createBuildIssue(
              "overweight",
              `Overweight +${formatIssueNumber(excess)}`,
              `Equipped weight ${formatIssueNumber(totalWeight)} exceeds max weight ${formatIssueNumber(maxWeight)}.`,
              "error"
            ),
          ];
        };

        const getBaseStatCapIssue = ({ baseStatSpent, baseStatLimit }) => {
          const excess = baseStatSpent - baseStatLimit;
          if (excess <= 0) return [];
          return [
            createBuildIssue(
              "stat-cap",
              `Stats over +${formatIssueNumber(excess)}`,
              `Base stat points spent ${formatIssueNumber(baseStatSpent)} exceeds level cap ${formatIssueNumber(baseStatLimit)}.`,
              "error"
            ),
          ];
        };

        const collectBuildIssues = (context) => [
          ...getRequirementIssues(context),
          ...getWeightIssue(context),
          ...getBaseStatCapIssue(context),
          ...[...context.bonuses.sources].filter(([, items]) => items.length > 1).map(([name, items]) =>
            createBuildIssue("duplicate-keystone", "Duplicate keystone · " + name,
              items.map(item => item.slot).join(" + ") + ". Only one copy applies.")),
          ...getMissingSlotIssues(context),
        ];

        const renderBuildIssues = (issues) => {
          if (!buildIssueEls.list) return;
          const visibleIssues = Array.isArray(issues) ? issues.filter(Boolean) : [];
          const chips = visibleIssues.length
            ? visibleIssues
            : [
                createBuildIssue(
                  "ready",
                  "No build issues",
                  "All core slots are filled and equipped items meet current character limits.",
                  "ok"
                ),
              ];
          if (tooltipTrigger && buildIssueEls.list.contains(tooltipTrigger)) hideTooltip();
          buildIssueEls.list.innerHTML = "";
          chips.forEach((issue) => {
            const chip = document.createElement("span");
            chip.className = "build-issue-chip";
            chip.dataset.issueLevel = issue.level || "warning";
            chip.setAttribute("data-build-issue", issue.key || "build-issue");
            chip.textContent = issue.label || "Build issue";
            if (issue.key === "duplicate-keystone") {
              chip.tabIndex = 0;
              chip.classList.add("planner-tip-trigger");
              chip.dataset.tooltip = issue.title;
              bindPlannerTooltip(chip);
            } else {
              chip.title = issue.title || chip.textContent;
            }
            buildIssueEls.list.appendChild(chip);
          });
          if (buildIssueEls.count) {
            const count = visibleIssues.length;
            buildIssueEls.count.textContent = `${count} issue${count === 1 ? "" : "s"}`;
          }
          if (buildIssueEls.container) {
            const hasError = visibleIssues.some((issue) => issue.level === "error");
            const hasWarning = visibleIssues.some((issue) => issue.level === "warning");
            buildIssueEls.container.dataset.issueState = hasError ? "error" : hasWarning ? "warning" : "ok";
          }
        };

        const updateTotals = () => {
          const selected = Object.values(selectedBySlot || {});
          const armors = selected.filter((i) => i.kind === "armor");
          const weapons = selected.filter((i) => i.kind === "weapon");
          const weapon = weapons[0];

          const bonuses = mastery.summarize(selected, includeMastery.checked);
          maxMastery.disabled = selected.every(item => item.mastery === 10);
          resetMastery.disabled = !selected.some(item => item.mastery);
          document.querySelector(".planner-grid").classList.toggle("mastery-muted", !includeMastery.checked);
          const baseArmor = sumObjects(armors, "armor");
          const rarityArmor = selected.reduce((acc, a) => acc + toNumber(a.bonusAC), 0);
          const totalWeight = sumObjects(selected, "weight");
          const totalArmor = mastery.round(baseArmor + rarityArmor + bonuses.armor + bonuses.flat + bonuses.fortification);
          const baseHit = sumObjects(selected, "toHit");
          const totalToHit = baseHit + bonuses.toHit + bonuses.relentless;
          const baseStr = sumObjects(selected, "strength");
          const baseCon = sumObjects(selected, "constitution");
          const baseDex = sumObjects(selected, "dexterity");
          const bonusStr = sumObjects(selected, "bonusStr");
          const bonusCon = sumObjects(selected, "bonusCon");
          const bonusDex = sumObjects(selected, "bonusDex");
          const charStr = getCharStat("char-str");
          const charDex = getCharStat("char-dex");
          const charCon = getCharStat("char-con");
          const charLevel = getCharStat("char-level");
          const charSkill = getCharStat("char-skill");
          const race = getRaceData(raceSelect ? raceSelect.value : "");
          const raceBonusStr = race?.bonus?.str || 0;
          const raceBonusDex = race?.bonus?.dex || 0;
          const raceBonusCon = race?.bonus?.con || 0;
          // Character inputs are trained base attributes; race bonuses cost no points.
          const baseStrWithChar = baseStr + charStr + raceBonusStr;
          const baseDexWithChar = baseDex + charDex + raceBonusDex;
          const baseConWithChar = baseCon + charCon + raceBonusCon;
          const totalStr = baseStrWithChar + bonusStr;
          const totalCon = baseConWithChar + bonusCon;
          const totalDex = baseDexWithChar + bonusDex;
          const baseDps = toNumber(weapon?.dps);
          const totalDps = mastery.round(baseDps + bonuses.dps);
          const element = weapon && weapon.element ? weapon.element : "None";
          const baseStatTotal = charStr + charDex + charCon;
          const baseStatLimit = getBaseStatLimit(charLevel);
          const baseStatSpent = Math.max(0, baseStatTotal - BASE_STAT_START);

          const resistanceInfo = [];
          const resistTotals = ["fire", "cold", "electric", "acid", "poison", "disease", "holy", "dark"].reduce((acc, key) => {
            const base =
              selected.reduce((sum, item) => sum + toNumber(item.resistances?.[key]), 0) +
              selected.reduce((sum, item) => sum + toNumber(item.bonusResists?.[key]), 0);
            const { single, defense, raw, effective } = mastery.resistance(base, key, bonuses.has);
            acc[key] = effective;
            if (single || defense || raw > effective) {
              const label = key[0].toUpperCase() + key.slice(1);
              resistanceInfo.push(label + " " + base + (single ? " + " + single : "") +
                (defense ? " + " + defense : "") + " = " + raw + (raw > effective ? " (capped at 60)" : ""));
            }
            return acc;
          }, {});

          const perkSet = new Set(
            selected
              .map((i) => i.perk)
              .filter((p) => p && String(p).trim())
              .map((p) => String(p).trim())
          );
          selected.forEach((i) => {
            // Replays supply the actual second effect. Don't also count the catalog default.
            if (!i.recorded && i.corruptedPerk && String(i.corruptedPerk).trim()) {
              perkSet.add(String(i.corruptedPerk).trim());
            }
            if (i.extraPerkName) {
              const tier = i.extraPerkTier || 1;
              perkSet.add(`${i.extraPerkName} (T${tier})`);
            }
          });
          const raceTier = getRaceTier(charLevel);
          if (race && race.perk) {
            perkSet.add(`${race.perk} (T${raceTier})`);
          }

          setElementTextAndTitle(
            totals.element,
            element || "None",
            weapon ? `Selected weapon: ${weapon.name || "Weapon"}` : "No weapon selected."
          );
          setElementTextAndTitle(totals.toHit, totalToHit,
            `Equipment ${baseHit}\nWeapon Mastery X +${bonuses.toHit}\nRelentless +${bonuses.relentless}\nTotal ${totalToHit}`);

          const baseStatWarningEl = document.getElementById("base-stat-warning");
          const baseStatUnallocatedEl = document.getElementById("base-stat-unallocated");
          const baseStatRemaining = baseStatLimit - baseStatSpent;
          if (baseStatWarningEl) {
            if (baseStatRemaining < 0) {
              baseStatWarningEl.textContent = `Base stat points over cap (${baseStatSpent} / ${baseStatLimit}).`;
              baseStatWarningEl.style.display = "block";
            } else {
              baseStatWarningEl.textContent = "";
              baseStatWarningEl.style.display = "none";
            }
          }
          if (baseStatUnallocatedEl) {
            if (baseStatRemaining > 0) {
              baseStatUnallocatedEl.textContent = `Unallocated base stat points: ${baseStatRemaining}.`;
              baseStatUnallocatedEl.style.display = "block";
            } else {
              baseStatUnallocatedEl.textContent = "";
              baseStatUnallocatedEl.style.display = "none";
            }
          }

          if (totals.resists) {
            const list = formatResists(resistTotals, { includeZero: true });
            const hasAny = list.some((entry) => toNumber(entry.value) !== 0);
            const resistTitle = ["Equipment and rarity, then single resistance and Elemental Defense. Cap 60 per element.",
              ...resistanceInfo].join("\n");
            if (!hasAny) {
              setElementTextAndTitle(totals.resists, "None", resistTitle);
            } else {
              totals.resists.innerHTML = "";
              setElementTitle(totals.resists, resistTitle);
              list.forEach((item) => {
                const chip = document.createElement("span");
                chip.className = "summary-chip";
                chip.textContent = `${item.label} ${item.value}`;
                if (item.color) {
                  chip.style.color = item.color;
                  chip.style.borderColor = item.color;
                }
                if (toNumber(item.value) === 0) {
                  chip.setAttribute("data-muted", "true");
                }
                totals.resists.appendChild(chip);
              });
            }
          }

          // Preserve focused perk buttons when unrelated calculations/images update.
          const perksKey = JSON.stringify(Array.from(perkSet));
          if (totals.perks && totals.perks.dataset.perksKey !== perksKey) {
            totals.perks.dataset.perksKey = perksKey;
            if (tooltipTrigger && totals.perks.contains(tooltipTrigger)) hideTooltip();
            const perksTitle = selected.some((item) => item.recorded)
              ? "Imported gear uses its innate perk and recorded extra perk. Conditional bonuses are excluded from calculated stats."
              : "Perks from equipment, corruption, extra perks and race. Conditional bonuses are excluded from calculated stats.";
            if (!perkSet.size) {
              setElementTextAndTitle(totals.perks, "None", perksTitle);
            } else {
              const utils = window.RogueCodexUtils || {};
              const getPerkTierColor = utils.getPerkTierColor || (() => "");
              totals.perks.innerHTML = "";
              setElementTitle(totals.perks, perksTitle);
              Array.from(perkSet).forEach((perk) => {
                const chip = document.createElement("button");
                chip.type = "button";
                chip.className = "summary-chip planner-tip-trigger planner-perk-tip";
                chip.textContent = perk;
                chip.dataset.tooltip = describePerk(perk);
                chip.setAttribute("aria-label", `${perk} description`);
                bindPlannerTooltip(chip);
                const color = getPerkTierColor(perk);
                if (color) {
                  chip.style.color = color;
                  chip.style.borderColor = color;
                }
                totals.perks.appendChild(chip);
              });
            }
          }

          const baseHealth = 20 + charLevel * 15 + totalCon * 10 + totalStr * 2;
          const maxHealth = mastery.round(baseHealth * (1 + bonuses.vitality));
          const healthTitle = `20 + (Level ${charLevel} * 15) + (Con ${totalCon} * 10) + (Str ${totalStr} * 2) = ${baseHealth}\nVitality +${bonuses.vitality * 100}% · Total ${maxHealth}`;

          const regenPerTick = Math.floor(totalCon / 3) + bonuses.regen;
          const regenEl = document.getElementById("calc-regen");
          setElementTextAndTitle(
            regenEl,
            `${regenPerTick} HP`,
            `Total Constitution (base + race + items + rarity): ${totalCon} -> ${totalCon}/3 rounded down, every 2 seconds\nRegeneration +${bonuses.regen} HP per tick`
          );

          const meleeMult = 1 + charSkill / 50 + totalStr / 100 + totalDex / 200;
          const meleeEl = document.getElementById("calc-melee-mult");
          setElementTextAndTitle(
            meleeEl,
            `${meleeMult.toFixed(2)}x`,
            `1 + (Skill ${charSkill}/50) + (Str ${totalStr}/100) + (Dex ${totalDex}/200)\nEnter weapon skill including any racial bonus. Training caps at 110. Perks and Mastery apply afterward.`
          );

          const maxWeight = 150 + 3 * totalStr;
          const maxWeightEl = document.getElementById("calc-max-weight");
          setElementTextAndTitle(maxWeightEl, maxWeight, `150 + (3 * Strength ${totalStr})`);
          renderKeystones(bonuses, mastery.statusBonuses(weapon, perkSet, charStr >= 100));
          renderBuildIssues(collectBuildIssues({
            selected, bonuses,
            totalWeight,
            maxWeight,
            baseStatSpent,
            baseStatLimit,
            charLevel,
            charSkill,
          }));

          const bleedChance = totalStr * 0.1 + bonuses.bleed;
          const bleedEl = document.getElementById("calc-bleed");
          if (bleedEl) {
            const showBleed = charStr >= 100;
            if (!showBleed) {
              setElementTextAndTitle(bleedEl, "—", "Requires 100+ base Strength from Character Details.");
            } else {
              setElementTextAndTitle(
                bleedEl,
                `${bleedChance.toFixed(1)}%`,
                `0.1 * Strength ${totalStr} (base Strength from Character Details: ${charStr})\nHemorrhaging +${bonuses.bleed}%`
              );
            }
          }

          const dexForCrit = charDex; // Base input already excludes racial bonuses.
          const critChance = (dexForCrit / 2.5 + bonuses.precision).toFixed(1);
          const critDamage = (1.35 + bonuses.brutality).toFixed(2);
          setElementTextAndTitle(document.getElementById("calc-crit-damage"), critDamage + "×",
            "Base 1.35×" + (bonuses.brutality ? " + 0.10× Brutality (estimated)" : ""));
          const critEl = document.getElementById("calc-crit");
          setElementTextAndTitle(
            critEl,
            `${critChance}%`,
            `Base Dexterity ${dexForCrit} / 2.5 + ${bonuses.precision}% Precision. Race and perk bonuses are excluded.`
          );

          const drNumerator = totalDex * 0.00125;
          const dr = (drNumerator / (1 + drNumerator)) * 100;
          const drTitle = `[(Total Dex ${totalDex} * 0.00125) / (1 + (Total Dex ${totalDex} * 0.00125))] * 100`;

          setQuickSummary("armor", totalArmor, [
            "Base armor " + baseArmor, "Rarity bonus +" + rarityArmor,
            "Mastery +" + mastery.round(bonuses.armor), "Mastery X +" + bonuses.flat,
            "Fortification +" + bonuses.fortification, "Total " + totalArmor,
            "Monsters must beat a roll from 0 to your armor. Bows, crossbows and thrown weapons lose 10% damage per 60 armor, up to 50%.",
            bonuses.armor ? "Estimate uses base AC per piece before rarity and keeps fractional bonuses." : "",
          ].filter(Boolean).join("\n"));
          setQuickSummary(
            "dps",
            totalDps,
            weapon ? `${weapon.name} base DPS ${baseDps}\nMastery +${mastery.round(bonuses.dps)} · Total ${totalDps}\nEstimated before character multipliers and perk effects.` : "No weapon selected."
          );
          setQuickSummary(
            "weight",
            totalWeight,
            `Equipped weight: ${totalWeight}\nMax carry weight: ${maxWeight}\nRemaining: ${maxWeight - totalWeight}`
          );
          setQuickSummary("str", totalStr, `Items: ${baseStr}\nCharacter base: ${charStr}\nRace bonus: ${raceBonusStr}\nRarity bonus: ${bonusStr}`);
          setQuickSummary("con", totalCon, `Items: ${baseCon}\nCharacter base: ${charCon}\nRace bonus: ${raceBonusCon}\nRarity bonus: ${bonusCon}`);
          setQuickSummary("dex", totalDex, `Items: ${baseDex}\nCharacter base: ${charDex}\nRace bonus: ${raceBonusDex}\nRarity bonus: ${bonusDex}`);
          setQuickSummary("health", maxHealth, healthTitle);
          setQuickSummary("dr", `${dr.toFixed(2)}%`, drTitle);
          updatePlannerStatus();
        };

        const adjustRarity = (slot, delta) => {
          const data = selectedBySlot[slot];
          if (!data) return;
          const next = Math.min(Math.max(data.rarityIndex + delta, data.minRarityIndex), data.maxRarityIndex);
          if (next === data.rarityIndex) return;
          data.rarityIndex = next;
          rollRarityBonuses(slot);
          updateSlotRarityUI(slot);
          updateTotals();
          schedulePersistState();
        };

        const adjustStat = (slot, stat, delta) => {
          const data = selectedBySlot[slot];
          if (!data || data.rarityIndex < 1) return;
          normalizeRarityBonuses(data);
          const cap = getRarityStatCap(data.rarityIndex);
          const sum = getBonusStatSum(data);
          if (delta > 0 && sum >= cap) return;

          if (stat === "str") data.bonusStr = toNumber(data.bonusStr) + delta;
          if (stat === "dex") data.bonusDex = toNumber(data.bonusDex) + delta;
          if (stat === "con") data.bonusCon = toNumber(data.bonusCon) + delta;
          normalizeRarityBonuses(data);
          updateStatAdjustUI(slot);
          updateTotals();
          schedulePersistState();
        };

        slotEls.forEach((card, slot) => {
          bindMastery(card, slot);
          const inc = card.querySelector("[data-rarity-inc]");
          const dec = card.querySelector("[data-rarity-dec]");
          inc?.setAttribute("aria-label", `Increase ${slot} rarity`);
          dec?.setAttribute("aria-label", `Decrease ${slot} rarity`);
          if (inc) inc.addEventListener("click", () => adjustRarity(slot, 1));
          if (dec) dec.addEventListener("click", () => adjustRarity(slot, -1));
          const clearBtn = card.querySelector(".slot-clear");
          clearBtn?.setAttribute("aria-label", `Clear ${slot}`);
          if (clearBtn) clearBtn.addEventListener("click", () => clearSlot(slot));
          card.querySelectorAll(".stat-row").forEach((row) => {
            const stat = row.dataset.stat;
            const decBtn = row.querySelector("[data-stat-dec]");
            const incBtn = row.querySelector("[data-stat-inc]");
            decBtn?.setAttribute("aria-label", `Decrease ${slot} bonus ${stat}`);
            incBtn?.setAttribute("aria-label", `Increase ${slot} bonus ${stat}`);
            if (decBtn) decBtn.addEventListener("click", () => adjustStat(slot, stat, -1));
            if (incBtn) incBtn.addEventListener("click", () => adjustStat(slot, stat, 1));
          });
        });

        const COMPARE_STATS = [
          { key: "dps", label: "DPS", source: "dps" },
          { key: "armor", label: "Armor", source: "armor" },
          { key: "toHit", label: "Hit", source: "toHit" },
          { key: "weight", label: "Wgt", source: "weight", lowerIsBetter: true },
          { key: "strength", label: "STR", source: "strength", bonus: "bonusStr" },
          { key: "constitution", label: "CON", source: "constitution", bonus: "bonusCon" },
          { key: "dexterity", label: "DEX", source: "dexterity", bonus: "bonusDex" },
        ];

        const getCompareValue = (item, stat, { includeBonuses = false } = {}) => {
          let value = toNumber(item?.[stat.source]);
          if (includeBonuses && stat.key === "armor") value += toNumber(item?.bonusAC);
          if (includeBonuses && stat.bonus) value += toNumber(item?.[stat.bonus]);
          return value;
        };

        const formatDeltaValue = (value) => {
          const rounded = Math.round(value * 100) / 100;
          const text = Number.isInteger(rounded) ? String(rounded) : String(rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, ""));
          return rounded > 0 ? `+${text}` : text;
        };

        const getDeltaDirection = (entry) => {
          if (!entry || !entry.value) return "same";
          const effectiveValue = entry.lowerIsBetter ? -entry.value : entry.value;
          return effectiveValue > 0 ? "up" : "down";
        };

        // Suggestions start at zero Mastery. Compare the whole equipped set so a
        // duplicate keystone stays effective when only one copy is replaced.
        const buildSuggestionDeltas = (item) => {
          const current = selectedBySlot[item.slot];
          const selected = Object.values(selectedBySlot);
          const before = mastery.summarize(selected, includeMastery.checked);
          const after = mastery.summarize(selected.filter(other => other !== current), includeMastery.checked);
          const changes = {
            dps: after.dps - before.dps,
            armor: after.armor + after.flat + after.fortification - before.armor - before.flat - before.fortification,
            toHit: after.toHit + after.relentless - before.toHit - before.relentless,
          };
          const deltas = COMPARE_STATS.map((stat) => {
            const value = getCompareValue(item, stat) - getCompareValue(current, stat, { includeBonuses: true });
            return { ...stat, value: mastery.round(value + (changes[stat.key] || 0)) };
          }).filter(entry => entry.value !== 0);
          if (before.has(current?.keystone) && !after.has(current.keystone)) {
            deltas.push({ label: "Lose " + current.keystone, value: -1, effect: true });
          }
          return deltas;
        };

        const deltaText = entry => entry.effect ? entry.label : entry.label + " " + formatDeltaValue(entry.value);

        const buildSuggestionCompareTitle = (item, deltas) => {
          const targetSlot = item?.slot || "Weapon";
          const currentName = selectedBySlot[targetSlot]?.name || "empty slot";
          const lines = [`Compare vs ${currentName}`];
          if (includeMastery.checked && selectedBySlot[targetSlot]?.mastery) {
            lines.push("New gear starts at Mastery 0. Current bonuses included.");
          }
          if (!deltas.length) {
            lines.push("No tracked stat change");
          } else {
            deltas.forEach(entry => lines.push(deltaText(entry)));
          }
          return lines.join("\n");
        };

        const renderSuggestionDeltas = (deltas) => {
          if (!deltas.length) return null;
          const deltaRow = document.createElement("div");
          deltaRow.className = "suggestion-deltas";
          deltaRow.setAttribute("aria-label", "Compared with equipped slot");
          deltas.forEach((entry) => {
            const chip = document.createElement("span");
            chip.className = "suggestion-delta";
            chip.dataset.deltaDirection = getDeltaDirection(entry);
            chip.textContent = deltaText(entry);
            deltaRow.appendChild(chip);
          });
          return deltaRow;
        };

        const buildSuggestions = (query) => {
          if (!suggestionsEl) return;
          suggestionsEl.innerHTML = "";
          clearActiveSuggestion();
          const term = String(query || "").trim().toLowerCase();
          if (!term) {
            closeSuggestions();
            return;
          }
          const matches = [...dataset.weapons, ...dataset.armors]
            .filter((item) => (item.name || "").toLowerCase().includes(term))
            .slice(0, 12);
          if (!matches.length) {
            closeSuggestions();
            return;
          }

          matches.forEach((item, idx) => {
            const div = document.createElement("div");
            div.className = "suggestion";
            div.tabIndex = -1;
            div.setAttribute("role", "option");
            div.setAttribute("aria-selected", "false");

            const deltas = buildSuggestionDeltas(item);
            div.title = buildSuggestionCompareTitle(item, deltas);

            const title = document.createElement("a");
            title.className = "suggestion-title suggestion-link";
            title.textContent = item.name || "Unknown";
            title.href = getItemHref(item);
            title.target = "_blank";
            title.rel = "noopener noreferrer";
            title.title = "Open item details in a new tab";
            title.setAttribute("aria-label", `Open ${item.name || "item"} details in a new tab`);
            title.addEventListener("click", (event) => event.stopPropagation());

            const meta = document.createElement("div");
            meta.className = "suggestion-meta";
            meta.textContent = `${item.kind === "weapon" ? "Weapon" : "Armor"} \u2022 Slot: ${item.slot || "—"}`;

            div.appendChild(title);
            div.appendChild(meta);
            const deltaRow = renderSuggestionDeltas(deltas);
            if (deltaRow) div.appendChild(deltaRow);

            const handleSelect = () => {
              const targetSlot = item.slot || "Weapon";
              setSlotImage(targetSlot, item, item.kind === "weapon" ? "weapons" : "armors");
              closeSuggestions();
              searchInput.value = "";
              searchInput.focus();
              updateTotals();
            };

            div.addEventListener("click", handleSelect);
            div.addEventListener("mouseenter", () => setActiveSuggestion(idx, { focus: false }));
            div.addEventListener("focus", () => setActiveSuggestion(idx, { focus: false }));
            div.addEventListener("keydown", (e) => {
              if (e.target.closest("a")) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleSelect();
              }
            });

            suggestionsEl.appendChild(div);
          });

          suggestionsEl.style.display = "block";
        };

        const utils = window.RogueCodexUtils || {};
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
        let hiddenWeaponNames = new Set();
        let hiddenWeaponIds = new Set();
        let hiddenArmorNames = new Set();

        const applyAllowlists = (allowlists) => {
          hiddenWeaponNames = buildNameSet(allowlists?.weapons?.block);
          hiddenWeaponIds = new Set(
            (Array.isArray(allowlists?.weapons?.blockIds) ? allowlists.weapons.blockIds : []).map((id) =>
              String(id).trim()
            )
          );
          hiddenArmorNames = buildNameSet(allowlists?.armors?.block);
        };

        const loadData = () => {
          const fetchJsonCached =
            window.RogueCodexUtils?.fetchJsonCached ||
            ((targetUrl) =>
              fetch(targetUrl)
                .then((res) => (res.ok ? res.json() : []))
                .catch(() => []));
          return Promise.all([
            fetchJsonCached(new URL("../items/weapons_data05.json", window.location.href).toString()),
            fetchJsonCached(new URL("../items/armors_data06.json", window.location.href).toString()),
            fetchJsonCached(new URL("../systems/perks.json", window.location.href).toString()),
            loadAllowlists(),
          ])
            .then(([weapons, armors, perksIndex, allowlists]) => {
              applyAllowlists(allowlists);
              dataset.weapons = Array.isArray(weapons)
                ? weapons
                    .map((w) => toWeapon(w))
                    .filter(
                      (weapon) =>
                        weapon &&
                        !isRecordHidden(weapon, hiddenWeaponNames) &&
                        !hiddenWeaponIds.has(String(weapon.id).trim())
                    )
                : [];
              dataset.armors = Array.isArray(armors)
                ? armors
                    .map((a) => toArmor(a))
                    .filter((armor) => armor && !isRecordHidden(armor, hiddenArmorNames))
                : [];
              const perks = Array.isArray(perksIndex?.perks) ? perksIndex.perks : [];
              perkDescriptions.clear();
              perks.forEach((entry) => {
                if (typeof entry?.name === "string") perkDescriptions.set(entry.name.trim().toLowerCase(), entry);
              });
              const seen = new Set();
              perkOptions = perks
                .filter((entry) => entry && typeof entry.name === "string")
                .filter((entry) => entry.isUnique !== true)
                .filter((entry) => entry.selectable !== false)
                .map((entry) => entry.name.trim())
                .filter(Boolean)
                .filter((name) => {
                  const key = name.toLowerCase();
                  if (seen.has(key)) return false;
                  seen.add(key);
                  return true;
                });
            })
            .catch(() => {
              dataset.weapons = [];
              dataset.armors = [];
            });
        };

        // Validate the entire snapshot before touching any slot. A planner constraint
        // must never silently trim the player's recorded rolls or discard a perk.
        const resolveEquipment = (payload) => {
          const set = new Map();
          for (const entry of window.ReplayReader.plannerEquipment(payload)) {
            const item = findItem(entry.kind, entry.name, entry.id);
            if (!item || item.name !== entry.name || !slotEls.has(item.slot) || set.has(item.slot)) {
              throw new window.ReplayReader.ReplayError("Cannot match " + entry.name + " to a planner slot.");
            }
            const { minRarityIndex, maxRarityIndex } = rarityRange(item);
            if (entry.rarityIndex < minRarityIndex || entry.rarityIndex > maxRarityIndex ||
                getBonusStatSum(entry) > getRarityStatCap(entry.rarityIndex) ||
                (entry.extraPerkName && (entry.rarityIndex < 2 || !perkOptions.includes(entry.extraPerkName)))) {
              throw new window.ReplayReader.ReplayError("The planner cannot reproduce the recorded rolls on " + entry.name + ".");
            }
            set.set(item.slot, { item, entry });
          }
          return set;
        };

        const importEquipment = (set) => {
          for (const slot of slotEls.keys()) {
            const gear = set.get(slot);
            if (gear) {
              const folder = gear.item.kind === "weapon" ? "weapons" : "armors";
              setSlotImage(slot, gear.item, folder, { restoreState: gear.entry, skipPersist: true });
            } else if (selectedBySlot[slot]) {
              clearSlot(slot, { batch: true });
            }
          }
          searchInput.value = "";
          closeSuggestions();
          updateTotals();
          persistStateNow();
        };

        const wireReplayImport = () => {
          const reader = window.ReplayReader;
          const trigger = document.getElementById("import-replay");
          const fileInput = document.getElementById("replay-file");
          const dialog = document.getElementById("gear-import");
          const moment = document.getElementById("gear-moment");
          const preview = document.getElementById("gear-preview");
          const note = document.getElementById("gear-import-note");
          const apply = document.getElementById("apply-gear");
          const cancel = document.getElementById("cancel-gear");
          let choices = [];
          let pendingSet;
          let request = 0;

          const showError = (error) => {
            pendingSet = null;
            preview.replaceChildren();
            apply.hidden = true;
            cancel.textContent = moment.hidden ? "Close" : "Cancel";
            note.textContent = error instanceof reader.ReplayError
              ? error.message : "Could not read equipment. Try an original .rpl file.";
          };

          const showSet = () => {
            try {
              pendingSet = resolveEquipment(choices[moment.selectedIndex].payload);
              preview.replaceChildren();
              for (const slot of slotEls.keys()) {
                const gear = pendingSet.get(slot);
                const line = document.createElement("div");
                const label = document.createElement("span");
                const item = document.createElement("strong");
                label.textContent = slot;
                line.append(label, item);
                if (gear) {
                  const entry = gear.entry;
                  const rarity = getRarityTier(entry.rarityIndex).label;
                  item.textContent = rarity + " " + entry.name;
                  item.style.color = RARITY_COLORS[rarity];
                  const details = document.createElement("small");
                  const rolls = [entry.bonusStr + " STR", entry.bonusDex + " DEX", entry.bonusCon + " CON"];
                  if (entry.extraPerkName) rolls.push(entry.extraPerkName + " T" + entry.extraPerkTier);
                  if (!entry.rarityIndex) rolls.length = 0;
                  if (entry.mastery != null) rolls.push("Mastery " + mastery.levels[entry.mastery]);
                  if (entry.keystone) rolls.push(entry.keystone);
                  if (entry.offerMask) rolls.push("Offered · " + reader.keystones(entry.offerMask).join(", "));
                  details.textContent = rolls.join(" · ");
                  if (rolls.length) line.append(details);
                } else {
                  item.textContent = selectedBySlot[slot] ? "Will clear" : "Empty";
                }
                preview.append(line);
              }
              const missing = [...pendingSet.values()].some(({ entry }) => entry.mastery == null);
              note.textContent = "Replaces equipment only. Your character settings stay the same. " +
                (missing ? "Items without recorded Mastery start at 0." : "Unchosen keystones stay open.");
              apply.hidden = false;
            } catch (error) {
              showError(error);
            }
          };

          const open = async (file, fragment) => {
            const id = ++request;
            note.textContent = "Reading equipment…";
            cancel.textContent = "Cancel";
            apply.hidden = true;
            dialog.showModal();
            try {
              await reader.loadCatalog();
              if (id !== request) return;
              if (file) {
                const run = await reader.parse(file);
                if (id !== request) return;
                // The reader shares row arrays across identical combat refreshes.
                choices = run.gears.filter((g, i) => !i || g.rows !== run.gears[i - 1].rows)
                  .map((gear, i) => {
                    const change = run.changes[i - 1];
                    const label = change ? [change.name, change.item].filter(Boolean).join(" ") : "Starting equipment";
                    const seconds = Math.floor(gear.time / 1000);
                    const time = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
                    return { label: time + " · " + label, payload: reader.gearPayload(gear.rows) };
                  });
                if (!choices.length) throw new reader.ReplayError("No equipment data found in this replay.");
              } else {
                if (fragment.length > 1500) throw new reader.ReplayError("Invalid equipment link.");
                const payload = JSON.parse(decodeURIComponent(fragment));
                if (!initialBuildParam && !Object.keys(selectedBySlot).length) {
                  importEquipment(resolveEquipment(payload));
                  dialog.close();
                  return;
                }
                choices = [{ label: "Current equipment", payload }];
              }
              moment.replaceChildren(...choices.map(({ label }) => new Option(label)));
              moment.hidden = choices.length < 2;
              showSet();
              if (!moment.hidden) moment.focus();
            } catch (error) {
              showError(error);
            }
          };

          dialog.addEventListener("close", () => {
            request++;
            choices = [];
            pendingSet = null;
            preview.replaceChildren();
            moment.replaceChildren();
            moment.hidden = true;
          });
          moment.addEventListener("change", showSet);
          cancel.addEventListener("click", () => dialog.close());
          apply.addEventListener("click", () => {
            if (!pendingSet) return;
            importEquipment(pendingSet);
            dialog.close();
          });
          trigger.disabled = false;
          trigger.addEventListener("click", () => fileInput.click());
          fileInput.addEventListener("change", () => {
            const file = fileInput.files[0];
            fileInput.value = "";
            if (file) open(file);
          });
          if (location.hash.startsWith("#gear=")) {
            const fragment = location.hash.slice(6);
            history.replaceState(history.state, "", location.pathname + location.search);
            open(null, fragment);
          }
        };

        const copyShareLink = async () => {
          try {
            persistStateNow();
            trackBuildEvent("build_share", getBuildParamFromSearch(window.location.search));
            await navigator.clipboard.writeText(window.location.href);
            const btn = document.getElementById("share-build");
            if (btn) {
              const original = btn.textContent;
              btn.textContent = "Copied!";
              setTimeout(() => {
                btn.textContent = original || "Share Build";
              }, 1200);
            }
          } catch (error) {
            /* ignore clipboard errors */
          }
        };

        const resetBuild = () => {
          includeMastery.checked = true;
          for (const slot of slotEls.keys()) clearSlot(slot, { batch: true });
          [
            { id: "char-level", value: "1" },
            { id: "char-str", value: "5" },
            { id: "char-dex", value: "5" },
            { id: "char-con", value: "5" },
            { id: "char-skill", value: "0" },
          ].forEach(({ id, value }) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.value = value;
            el.dispatchEvent(new Event("input", { bubbles: true }));
          });
          if (raceSelect) raceSelect.value = "";
          updateTotals();
          persistStateNow();
        };

        if (searchInput) {
          searchInput.addEventListener("input", (e) => buildSuggestions(e.target.value));
          searchInput.addEventListener("focus", () => {
            if (searchInput.value && searchInput.value.trim()) {
              buildSuggestions(searchInput.value);
            }
          });
          searchInput.addEventListener("keydown", (e) => {
            if (!suggestionsEl) return;

            if (e.key === "Escape") {
              closeSuggestions();
              return;
            }

            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (suggestionsEl.style.display === "none" && searchInput.value.trim()) {
                buildSuggestions(searchInput.value);
              }
              const items = getSuggestionItems();
              if (!items.length) return;
              const next = activeSuggestionIndex < 0 ? 0 : Math.min(activeSuggestionIndex + 1, items.length - 1);
              setActiveSuggestion(next);
              return;
            }

            if (e.key === "ArrowUp") {
              e.preventDefault();
              if (suggestionsEl.style.display === "none" && searchInput.value.trim()) {
                buildSuggestions(searchInput.value);
              }
              const items = getSuggestionItems();
              if (!items.length) return;
              const next = activeSuggestionIndex < 0 ? items.length - 1 : Math.max(activeSuggestionIndex - 1, 0);
              setActiveSuggestion(next);
            }
          });

          if (suggestionsEl) {
            suggestionsEl.addEventListener("keydown", (e) => {
              const items = getSuggestionItems();
              if (!items.length) return;
              const currentIndex = items.indexOf(document.activeElement);
              if (currentIndex < 0) return;

              if (e.key === "Escape") {
                e.preventDefault();
                closeSuggestions();
                searchInput.focus();
                return;
              }

              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveSuggestion(Math.min(currentIndex + 1, items.length - 1));
                return;
              }

              if (e.key === "ArrowUp") {
                e.preventDefault();
                if (currentIndex <= 0) {
                  clearActiveSuggestion();
                  searchInput.focus();
                  return;
                }
                setActiveSuggestion(currentIndex - 1);
              }
            });
          }

          document.addEventListener("click", (e) => {
            if (!suggestionsEl.contains(e.target) && e.target !== searchInput) {
              closeSuggestions();
            }
          });
        }

        const shareBtn = document.getElementById("share-build");
        if (shareBtn) {
          shareBtn.addEventListener("click", copyShareLink);
        }
        const resetBtn = document.getElementById("reset-build");
        if (resetBtn) {
          resetBtn.addEventListener("click", resetBuild);
        }

        loadData().then(() => {
          populateRaceOptions();
          if (!dataset.weapons.length || !dataset.armors.length) {
            document.getElementById("planner-status").textContent = "Equipment could not load. Refresh to retry.";
            if (shareBtn) shareBtn.disabled = true;
            if (resetBtn) resetBtn.disabled = true;
            return; // Preserve an incoming build link if its data could not be loaded.
          }
          if (searchInput) searchInput.disabled = false;
          includeMastery.disabled = false;
          applySavedState();
          trackBuildEvent("build_view", initialBuildParam);
          persistStateNow();
          slotEls.forEach((_, slot) => updateSlotRarityUI(slot));
          updateTotals();
          wireCharacterSliders();
          wireReplayImport();
        });
      })();
