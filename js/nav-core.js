const GA_MEASUREMENT_ID = "G-NJ0JVQZ64C";

function initializeGoogleAnalytics() {
  const id = String(GA_MEASUREMENT_ID || "").trim();
  if (!id || id === "G-XXXXXXXXXX") return;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
  }

  if (!document.querySelector(`script[data-gtag-id="${id}"]`)) {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.dataset.gtagId = id;
    document.head.appendChild(script);
  }

  window.gtag("js", new Date());
  window.gtag("config", id);
}

if (!document.body.hasAttribute("data-local-replay")) initializeGoogleAnalytics();

function setRandomLogo() {
  const logo = document.querySelector(".site-logo-image");
  if (!logo) return;
  let variant = 1;
  try {
    const saved = sessionStorage.getItem("codex-logo-variant");
    variant = saved === "1" || saved === "2" ? Number(saved) : Math.random() < 0.5 ? 1 : 2;
    sessionStorage.setItem("codex-logo-variant", String(variant));
  } catch (error) { /* Storage may be unavailable. */ }
  logo.srcset = `images/logo-${variant}-128.png 1x, images/logo-${variant}-256.png 2x`;
  logo.src = `images/logo-${variant}-128.png`;
}

async function showClientRelease() {
  const label = document.querySelector(".client-release span");
  if (!label) return;
  const manifest = await window.RogueCodexUtils?.loadReleaseManifest?.();
  const release = manifest?.clientRelease;
  if (typeof release !== "string" || !/^\d{4}-\d{2}-\d{2}_\d{6}$/.test(release)) return;
  label.querySelector("strong").textContent = release;
  label.hidden = false;
}

function showSeasonLink() {
  const link = document.querySelector(".season-nav");
  if (!link) return;
  const { season } = window.RogueCodexUtils;
  const label = link.querySelector("span");
  const timer = link.querySelector("strong");
  if (link.pathname === location.pathname) link.setAttribute("aria-current", "page");
  let timeout;
  function update() {
    clearTimeout(timeout);
    if (document.hidden) return;
    const now = Date.now();
    const { left, digits: [d, h, m, s], retired } = season.state(now);
    link.hidden = retired;
    if (retired) return;
    link.title = season.when();
    label.textContent = left ? "Season launch" : "New season";
    timer.textContent = !left ? "Details →" : +d ? Number(d) + "d " + h + "h" :
      +h ? h + "h " + m + "m" : m + "m " + s + "s";
    // On other Codex pages only wake when the visible unit changes.
    const unit = +d ? 3600 : +h ? 60 : 1;
    const delay = left ? ((left % unit) + 1) * 1000 - now % 1000 : 60000;
    timeout = setTimeout(update, delay + 10);
  }
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pageshow", update);
  update();
}

function initializeActiveNavLink() {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;

  const links = Array.from(sidebar.querySelectorAll("a.nav-link[href]"));
  if (!links.length) return;

  const normalizePath = (pathname) => {
    let normalized = String(pathname || "").toLowerCase().replace(/\\/g, "/");
    normalized = normalized.replace(/\/index\.html$/, "/");
    if (normalized.endsWith("/")) {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  };

  const currentPath = normalizePath(window.location.pathname);
  let activeLink = null;

  links.forEach((link) => {
    const resolvedHref = link.href || "";
    if (!resolvedHref) return;
    let url;
    try {
      url = new URL(resolvedHref);
    } catch (error) {
      return;
    }
    if (url.origin !== window.location.origin) return;
    const linkPath = normalizePath(url.pathname);
    if (linkPath === currentPath) {
      activeLink = link;
    }
  });

  if (!activeLink) return;
  links.forEach((link) => {
    link.classList.remove("active");
    link.removeAttribute("aria-current");
  });
  activeLink.classList.add("active");
  activeLink.setAttribute("aria-current", "page");
}

function getPreferredScrollBehavior() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  } catch (error) {
    return "smooth";
  }
}

function runOptionalInitializer(name) {
  const initializer = window[name];
  if (typeof initializer === "function") {
    initializer();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  function routePageLinks(root) {
    for (const link of root.querySelectorAll('a[href^="pages/"], a[href="index.html"]')) {
      const path = link.getAttribute("href");
      const href = window.RogueCodexUtils.pageHref(path);
      if (href !== path) link.href = href;
    }
  }
  routePageLinks(document);
  const sidebarRoot = document.getElementById("sidebar-root");
  const navPromise = fetch("nav.html")
    .then((response) => {
      if (!response.ok) throw new Error("Failed to load navigation");
      return response.text();
    })
    .then((html) => {
      if (sidebarRoot) {
        sidebarRoot.outerHTML = html;
        routePageLinks(document.querySelector(".sidebar"));
        setRandomLogo();
        void showClientRelease();
        showSeasonLink();
        initializeSidebar();
        initializeSiteSearch();
        initializeActiveNavLink();
      }
    })
    .catch((error) => console.error(error));

  navPromise.finally(() => {
    runOptionalInitializer("initializeWeightSlider");
    runOptionalInitializer("initializeMultiplierWidget");
    runOptionalInitializer("initializeHealthWidget");
    runOptionalInitializer("initializeRegenWidget");
    runOptionalInitializer("initializeBleedWidget");
    runOptionalInitializer("initializeDexCritWidget");
    runOptionalInitializer("initializeDexDrWidget");
    runOptionalInitializer("initializeWeaponSpecialtyReferences");
    runOptionalInitializer("initializeKeywordLinks");
    runOptionalInitializer("initializePerkAnchors");
    runOptionalInitializer("initializePerkEmbeds");
    runOptionalInitializer("initializeCursorToggle");
    runOptionalInitializer("initializeRarityRoller");
  });
});

function initializeSidebar() {
  const NAV_STATE_STORAGE_KEY = "nav-expanded-state";
  const NAV_COLLAPSED_STORAGE_KEY = "nav-collapsed-state";
  const NAV_SCROLL_STORAGE_KEY = "nav-scroll-top";
  const MOBILE_BREAKPOINT_PX = 800;

  const sidebarRoot = document.querySelector(".sidebar");
  const collapseToggle = document.querySelector("[data-collapse-toggle]");
  const layoutRoot = document.querySelector(".layout");
  const mobileMediaQuery =
    typeof window.matchMedia === "function" ? window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`) : null;
  const isMobileViewport = () => {
    if (mobileMediaQuery) return mobileMediaQuery.matches;
    return window.innerWidth <= MOBILE_BREAKPOINT_PX;
  };

  const loadNavState = () => {
    try {
      const raw = localStorage.getItem(NAV_STATE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      return {};
    }
  };

  const saveNavState = (state) => {
    try {
      localStorage.setItem(NAV_STATE_STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* noop: storage may be unavailable */
    }
  };

  const loadCollapsedState = () => {
    try {
      return localStorage.getItem(NAV_COLLAPSED_STORAGE_KEY) === "true";
    } catch (error) {
      return false;
    }
  };

  const saveCollapsedState = (value) => {
    try {
      localStorage.setItem(NAV_COLLAPSED_STORAGE_KEY, String(Boolean(value)));
    } catch (error) {
      /* noop: storage may be unavailable */
    }
  };

  const applyCollapsedState = (collapsed) => {
    if (sidebarRoot) {
      sidebarRoot.classList.toggle("collapsed", collapsed);
    }
    if (layoutRoot) {
      layoutRoot.classList.toggle("nav-collapsed", collapsed);
    }
    if (collapseToggle) {
      collapseToggle.textContent = collapsed ? "\u00BB" : "\u00AB";
      collapseToggle.setAttribute("aria-label", collapsed ? "Expand navigation" : "Collapse navigation");
      collapseToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
      collapseToggle.setAttribute("aria-pressed", collapsed ? "true" : "false");
    }
  };

  const applyResponsiveCollapsedState = () => {
    applyCollapsedState(isMobileViewport() ? true : loadCollapsedState());
  };

  applyResponsiveCollapsedState();

  if (mobileMediaQuery) {
    if (typeof mobileMediaQuery.addEventListener === "function") {
      mobileMediaQuery.addEventListener("change", applyResponsiveCollapsedState);
    } else if (typeof mobileMediaQuery.addListener === "function") {
      mobileMediaQuery.addListener(applyResponsiveCollapsedState);
    }
  }

  if (sidebarRoot) {
    try {
      const savedScrollTop = Number(sessionStorage.getItem(NAV_SCROLL_STORAGE_KEY) || 0);
      if (Number.isFinite(savedScrollTop) && savedScrollTop > 0) {
        sidebarRoot.scrollTop = savedScrollTop;
      }
    } catch (error) {
      /* noop */
    }

    let pendingScrollSave = null;
    sidebarRoot.addEventListener(
      "scroll",
      () => {
        if (pendingScrollSave) return;
        pendingScrollSave = window.requestAnimationFrame(() => {
          pendingScrollSave = null;
          try {
            sessionStorage.setItem(NAV_SCROLL_STORAGE_KEY, String(sidebarRoot.scrollTop || 0));
          } catch (error) {
            /* noop */
          }
        });
      },
      { passive: true }
    );

    sidebarRoot.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target.closest("a.nav-link, a.nav-search-result") : null;
      if (!target) return;
      if (target.getAttribute("target") === "_blank") return;
      if (window.innerWidth <= MOBILE_BREAKPOINT_PX) {
        applyCollapsedState(true);
        saveCollapsedState(true);
      }
    });
  }

  if (collapseToggle) {
    collapseToggle.addEventListener("click", () => {
      const nextCollapsed = sidebarRoot ? !sidebarRoot.classList.contains("collapsed") : false;
      applyCollapsedState(nextCollapsed);
      saveCollapsedState(nextCollapsed);
    });
  }

  const sections = document.querySelectorAll("[data-section]");
  const navState = loadNavState();

  const updateIcon = (headerBtn, expanded) => {
    const icon = headerBtn.querySelector(".nav-header-icon");
    if (!icon) return;
    icon.textContent = expanded ? "-" : "+";
  };

  sections.forEach((section) => {
    const headerBtn = section.querySelector(".nav-header");
    if (!headerBtn) return;

    const controlId = headerBtn.getAttribute("aria-controls") || section.id || "";
    const defaultExpanded = headerBtn.getAttribute("aria-expanded") === "true";
    const savedExpanded =
      controlId && Object.prototype.hasOwnProperty.call(navState, controlId) ? navState[controlId] : undefined;
    const initiallyExpanded = typeof savedExpanded === "boolean" ? savedExpanded : defaultExpanded;

    headerBtn.setAttribute("aria-expanded", String(initiallyExpanded));
    section.classList.toggle("collapsed", !initiallyExpanded);
    updateIcon(headerBtn, initiallyExpanded);

    headerBtn.addEventListener("click", () => {
      const isExpanded = headerBtn.getAttribute("aria-expanded") === "true";
      const nextExpanded = !isExpanded;
      headerBtn.setAttribute("aria-expanded", String(nextExpanded));
      section.classList.toggle("collapsed", !nextExpanded);
      updateIcon(headerBtn, nextExpanded);

      if (controlId) {
        navState[controlId] = nextExpanded;
        saveNavState(navState);
      }
    });
  });

  document.querySelectorAll('a[href^="#"]:not(.history-permalink)').forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href").slice(1);
      const target = document.getElementById(targetId);
      if (!target) return;

      event.preventDefault();
      const behavior = getPreferredScrollBehavior();
      target.scrollIntoView({
        behavior,
        block: "start",
      });
    });
  });
}
