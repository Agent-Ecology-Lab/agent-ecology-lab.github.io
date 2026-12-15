/* Agent Ecology Lab — Dependency-free progressive enhancement.
   All primary content is pre-rendered in static HTML; this script enhances:
   1. Disclosure mobile navigation (< 1120px, aria-expanded, Escape closes & restores focus)
   2. Projects search + research-theme filtering + reset
   3. Publications type filtering + reset */
(function () {
  "use strict";

  var menuButton = document.querySelector(".menu-toggle");
  var primaryNav = document.getElementById("primary-navigation");
  var header = document.querySelector(".site-header");
  var desktop = window.matchMedia("(min-width: 1120px)");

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

  // Projects interactive filtering
  var projectGrid = document.getElementById("project-results");
  if (projectGrid) {
    var params = new URLSearchParams(window.location.search);
    var activeTheme = params.get("theme") || "";
    var activeQuery = "";
    var searchForm = document.getElementById("project-search-form");
    var searchInput = document.getElementById("project-search");
    var themeButtons = Array.prototype.slice.call(document.querySelectorAll("#project-filters button[data-theme]"));
    var resetBtn = document.getElementById("project-reset");
    var countNode = document.getElementById("project-count");
    var cards = Array.prototype.slice.call(projectGrid.querySelectorAll(".project-card"));
    var emptyDefault = document.getElementById("project-empty-default");
    var emptyNoMatch = document.getElementById("project-empty-nomatch");
    var countSuffix = projectGrid.getAttribute("data-count-suffix") || "public project records";

    if (!themeButtons.some(function (btn) { return btn.getAttribute("data-theme") === activeTheme; })) {
      activeTheme = "";
    }

    function applyProjectFilters() {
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
      if (countNode) {
        countNode.textContent = String(visibleCount) + " " + countSuffix;
      }
      var isFiltered = Boolean(activeTheme || q);
      if (cards.length === 0) {
        if (emptyDefault) emptyDefault.hidden = false;
        if (emptyNoMatch) emptyNoMatch.hidden = true;
      } else {
        if (emptyDefault) emptyDefault.hidden = true;
        if (emptyNoMatch) emptyNoMatch.hidden = visibleCount > 0 || !isFiltered;
      }
    }

    themeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTheme = btn.getAttribute("data-theme") || "";
        applyProjectFilters();
      });
    });
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        activeQuery = searchInput.value;
        applyProjectFilters();
      });
    }
    if (searchForm) {
      searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (searchInput) activeQuery = searchInput.value;
        applyProjectFilters();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        activeTheme = "";
        activeQuery = "";
        if (searchInput) searchInput.value = "";
        applyProjectFilters();
      });
    }
    applyProjectFilters();
  }

  // Publications interactive type filtering
  var pubContainer = document.getElementById("publication-results");
  if (pubContainer) {
    var activeType = "";
    var typeButtons = Array.prototype.slice.call(document.querySelectorAll("#publication-filters button[data-type]"));
    var pubReset = document.getElementById("publication-reset");
    var pubCount = document.getElementById("publication-count");
    var pubItems = Array.prototype.slice.call(pubContainer.querySelectorAll(".publication"));
    var pubGroups = Array.prototype.slice.call(pubContainer.querySelectorAll("[data-publication-group]"));
    var pubEmptyDefault = document.getElementById("publication-empty-default");
    var pubEmptyNoMatch = document.getElementById("publication-empty-nomatch");
    var pubSuffix = pubContainer.getAttribute("data-count-suffix") || "public publication records";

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
      if (pubCount) {
        pubCount.textContent = String(visible) + " " + pubSuffix;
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
})();
