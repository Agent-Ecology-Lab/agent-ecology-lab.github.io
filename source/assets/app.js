/* Agent Ecology Lab — Dependency-free progressive enhancement.
   All primary content is pre-rendered in static HTML; this script enhances:
   1. Disclosure mobile navigation (< 1120px, aria-expanded, Escape closes & restores focus)
   2. Projects collapsible search + research-theme filtering + URL state + reset
   3. Publications type filtering + disclosure symbol sync
   4. Project detail desktop/mobile TOC disclosure
   5. Contact ?project=<slug> banner resolution & language-switch parameter/anchor preservation */
(function () {
  "use strict";

  var menuButton = document.querySelector(".menu-toggle");
  var primaryNav = document.getElementById("primary-navigation");
  var header = document.querySelector(".site-header");
  var desktop = window.matchMedia("(min-width: 1120px)");
  var tabletUp = window.matchMedia("(min-width: 768px)");

  function closeMenu(returnFocus) {
    if (!menuButton || !primaryNav) return;
    menuButton.setAttribute("aria-expanded", "false");
    var symbol = menuButton.querySelector(".menu-symbol");
    if (symbol) symbol.textContent = "+";
    if (!desktop.matches) primaryNav.hidden = true;
    if (returnFocus && !menuButton.hidden) menuButton.focus();
  }

  function syncMenu() {
    if (!menuButton || !primaryNav) return;
    menuButton.hidden = desktop.matches;
    primaryNav.hidden = !desktop.matches;
    menuButton.setAttribute("aria-expanded", "false");
    var symbol = menuButton.querySelector(".menu-symbol");
    if (symbol) symbol.textContent = "+";
  }

  if (menuButton && primaryNav) {
    syncMenu();
    menuButton.addEventListener("click", function () {
      var open = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!open));
      primaryNav.hidden = open;
      var symbol = menuButton.querySelector(".menu-symbol");
      if (symbol) symbol.textContent = open ? "+" : "−";
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
        event.preventDefault();
        closeMenu(true);
      }
    });
    document.addEventListener("click", function (event) {
      if (menuButton.getAttribute("aria-expanded") === "true" && header && !header.contains(event.target)) {
        closeMenu(false);
      }
    });
    primaryNav.addEventListener("click", function (event) {
      if (event.target.closest("a") && !desktop.matches) closeMenu(false);
    });
    if (desktop.addEventListener) desktop.addEventListener("change", syncMenu);
    else if (desktop.addListener) desktop.addListener(syncMenu);
  }

  // Sync +/- symbols on native <details> disclosures
  Array.prototype.slice.call(document.querySelectorAll("details")).forEach(function (det) {
    var sym = det.querySelector("summary .disclosure-symbol");
    if (!sym) return;
    function updateSym() {
      sym.textContent = det.open ? "−" : "+";
    }
    det.addEventListener("toggle", updateSym);
    updateSym();
  });

  // Project Detail TOC: open on >= 768px right rail, collapsed on mobile
  var detailToc = document.querySelector("details.detail-toc[data-desktop-open]");
  if (detailToc) {
    var syncToc = function () {
      detailToc.open = tabletUp.matches;
    };
    syncToc();
    if (tabletUp.addEventListener) tabletUp.addEventListener("change", syncToc);
    else if (tabletUp.addListener) tabletUp.addListener(syncToc);
  }

  // Preserve valid URL query params (?theme=, ?project=) and valid in-page anchors (#id) across language switcher
  function syncLanguageLinks() {
    var langLinks = Array.prototype.slice.call(document.querySelectorAll("a.nav-lang, .footer-nav a[hreflang]"));
    if (!langLinks.length) return;
    var currentParams = new URLSearchParams(window.location.search);
    var forwarded = new URLSearchParams();
    ["theme", "project", "q"].forEach(function (key) {
      var val = currentParams.get(key);
      if (val && /^[a-z0-9][a-z0-9 -]{0,63}$/i.test(val)) {
        forwarded.set(key, val);
      }
    });
    var hash = window.location.hash;
    var validHash = "";
    if (hash && hash.length > 1) {
      var targetId = decodeURIComponent(hash.slice(1));
      if (document.getElementById(targetId)) {
        validHash = "#" + encodeURIComponent(targetId);
      }
    }
    var qs = forwarded.toString();
    langLinks.forEach(function (link) {
      var baseHref = link.getAttribute("data-base-href") || link.getAttribute("href") || "";
      if (!link.getAttribute("data-base-href")) {
        baseHref = baseHref.split("?")[0].split("#")[0];
        link.setAttribute("data-base-href", baseHref);
      }
      link.setAttribute("href", baseHref + (qs ? "?" + qs : "") + validHash);
    });
  }
  window.addEventListener("hashchange", syncLanguageLinks);

  // Contact page ?project=<slug> safe resolution
  var projectBanner = document.getElementById("contact-project-context");
  if (projectBanner) {
    try {
      var projectMap = JSON.parse(projectBanner.getAttribute("data-projects") || "{}");
      var requestedSlug = new URLSearchParams(window.location.search).get("project") || "";
      if (requestedSlug && Object.prototype.hasOwnProperty.call(projectMap, requestedSlug)) {
        var prefix = projectBanner.getAttribute("data-prefix") || "Project: ";
        projectBanner.textContent = prefix + projectMap[requestedSlug];
        projectBanner.hidden = false;
      } else if (requestedSlug) {
        // Strip unknown project param from language links
        var cleanUrl = window.location.pathname + window.location.hash;
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", cleanUrl);
        }
      }
    } catch (err) {
      projectBanner.hidden = true;
    }
  }

  // Projects interactive filtering & collapsible search
  var projectGrid = document.getElementById("project-results");
  if (projectGrid) {
    var params = new URLSearchParams(window.location.search);
    var activeTheme = params.get("theme") || "";
    var activeQuery = params.get("q") || "";
    var searchToggle = document.getElementById("project-search-toggle");
    var searchPanel = document.getElementById("project-search-panel");
    var searchForm = document.getElementById("project-search-form");
    var searchInput = document.getElementById("project-search");
    var themeButtons = Array.prototype.slice.call(document.querySelectorAll("#project-filters button[data-theme]"));
    var resetBtn = document.getElementById("project-reset");
    var countNode = document.getElementById("project-count");
    var cards = Array.prototype.slice.call(projectGrid.querySelectorAll(".project-card"));
    var emptyDefault = document.getElementById("project-empty-default");
    var emptyNoMatch = document.getElementById("project-empty-nomatch");
    var countSuffix = projectGrid.getAttribute("data-count-suffix") || "projects";
    var countSingular = projectGrid.getAttribute("data-count-singular") || countSuffix;

    if (!themeButtons.some(function (btn) { return btn.getAttribute("data-theme") === activeTheme; })) {
      activeTheme = "";
    }

    function setSearchOpen(open, focusInput) {
      if (!searchPanel || !searchToggle) return;
      searchPanel.hidden = !open;
      searchToggle.setAttribute("aria-expanded", String(open));
      var sym = searchToggle.querySelector(".disclosure-symbol");
      if (sym) sym.textContent = open ? "−" : "+";
      if (open && focusInput && searchInput) searchInput.focus();
    }

    if (searchToggle && searchPanel) {
      if (activeQuery && searchInput) {
        searchInput.value = activeQuery;
        setSearchOpen(true, false);
      }
      searchToggle.addEventListener("click", function () {
        var isOpen = searchToggle.getAttribute("aria-expanded") === "true";
        setSearchOpen(!isOpen, !isOpen);
      });
    }

    function syncProjectUrl() {
      if (!window.history || !window.history.replaceState) return;
      var next = new URLSearchParams();
      if (activeTheme) next.set("theme", activeTheme);
      if (activeQuery.trim()) next.set("q", activeQuery.trim());
      var qs = next.toString();
      window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
      syncLanguageLinks();
    }

    function applyProjectFilters(updateHistory) {
      var q = activeQuery.toLocaleLowerCase().trim();
      var visibleCount = 0;
      cards.forEach(function (card) {
        var cardThemes = (card.getAttribute("data-themes") || "").split(",").filter(Boolean);
        var cardSearch = (card.getAttribute("data-search") || card.textContent || "").toLocaleLowerCase();
        var themeOk = !activeTheme || cardThemes.indexOf(activeTheme) !== -1;
        var queryOk = !q || cardSearch.indexOf(q) !== -1;
        var show = themeOk && queryOk;
        card.hidden = !show;
        if (show) visibleCount += 1;
      });
      themeButtons.forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-theme") === activeTheme));
      });
      var isFiltered = Boolean(activeTheme || q);
      if (resetBtn) {
        resetBtn.hidden = !isFiltered;
      }
      if (countNode) {
        var word = visibleCount === 1 ? countSingular : countSuffix;
        countNode.textContent = String(visibleCount) + " " + word;
      }
      if (cards.length === 0) {
        if (emptyDefault) emptyDefault.hidden = false;
        if (emptyNoMatch) emptyNoMatch.hidden = true;
      } else {
        if (emptyDefault) emptyDefault.hidden = true;
        if (emptyNoMatch) emptyNoMatch.hidden = visibleCount > 0 || !isFiltered;
      }
      if (updateHistory) syncProjectUrl();
    }

    themeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTheme = btn.getAttribute("data-theme") || "";
        applyProjectFilters(true);
      });
    });
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        activeQuery = searchInput.value;
        applyProjectFilters(true);
      });
    }
    if (searchForm) {
      searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (searchInput) activeQuery = searchInput.value;
        applyProjectFilters(true);
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        activeTheme = "";
        activeQuery = "";
        if (searchInput) searchInput.value = "";
        applyProjectFilters(true);
      });
    }
    window.addEventListener("popstate", function () {
      var p = new URLSearchParams(window.location.search);
      var t = p.get("theme") || "";
      activeTheme = themeButtons.some(function (b) { return b.getAttribute("data-theme") === t; }) ? t : "";
      activeQuery = p.get("q") || "";
      if (searchInput) searchInput.value = activeQuery;
      applyProjectFilters(false);
    });
    applyProjectFilters(false);
  }

  // Publications interactive type filtering (safe when strip is hidden for single-type collections)
  var pubContainer = document.getElementById("publication-results");
  var pubStrip = document.getElementById("publication-filter-strip");
  if (pubContainer && pubStrip && !pubStrip.hidden) {
    var activeType = "";
    var typeButtons = Array.prototype.slice.call(document.querySelectorAll("#publication-filters button[data-type]"));
    var pubReset = document.getElementById("publication-reset");
    var pubCount = document.getElementById("publication-count");
    var pubItems = Array.prototype.slice.call(pubContainer.querySelectorAll(".publication"));
    var pubGroups = Array.prototype.slice.call(pubContainer.querySelectorAll("[data-publication-group]"));
    var pubEmptyDefault = document.getElementById("publication-empty-default");
    var pubEmptyNoMatch = document.getElementById("publication-empty-nomatch");
    var pubSuffix = pubContainer.getAttribute("data-count-suffix") || "publications";
    var pubSingular = pubContainer.getAttribute("data-count-singular") || pubSuffix;

    function applyPublicationFilters() {
      var visible = 0;
      pubItems.forEach(function (item) {
        var t = item.getAttribute("data-type") || "";
        var show = !activeType || t === activeType;
        item.hidden = !show;
        if (show) visible += 1;
      });
      pubGroups.forEach(function (group) {
        var anyVisible = Array.prototype.some.call(group.querySelectorAll(".publication"), function (row) {
          return !row.hidden;
        });
        group.hidden = !anyVisible;
      });
      typeButtons.forEach(function (btn) {
        btn.setAttribute("aria-pressed", String((btn.getAttribute("data-type") || "") === activeType));
      });
      if (pubReset) pubReset.hidden = !activeType;
      if (pubCount) {
        var word = visible === 1 ? pubSingular : pubSuffix;
        pubCount.textContent = String(visible) + " " + word;
      }
      if (pubItems.length === 0) {
        if (pubEmptyDefault) pubEmptyDefault.hidden = false;
        if (pubEmptyNoMatch) pubEmptyNoMatch.hidden = true;
      } else {
        if (pubEmptyDefault) pubEmptyDefault.hidden = true;
        if (pubEmptyNoMatch) pubEmptyNoMatch.hidden = visible > 0 || !activeType;
      }
    }

    typeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeType = btn.getAttribute("data-type") || "";
        applyPublicationFilters();
      });
    });
    if (pubReset) {
      pubReset.addEventListener("click", function () {
        activeType = "";
        applyPublicationFilters();
      });
    }
    applyPublicationFilters();
  }

  syncLanguageLinks();
})();
