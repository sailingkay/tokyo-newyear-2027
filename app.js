/* 東京跨年 2026 / 27 — SPA behaviour
   - hash router with view caching (content-visibility), View Transitions API, focus + title management
   - persistent checklist (localStorage), synced overview tasks & progress
   - Akihabara filters + route-to-shop navigation + envelope calculator
   - return-flight departure calculator
   - budget scenario switch
   - native <dialog> mobile drawer
   - live Tokyo clock + trip countdown
*/
(function () {
  "use strict";

  var docEl = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var DEFAULT_TITLE = "東京跨年 4 日 3 夜｜一家四口家庭行程｜2026.12.29–2027.01.01";

  /* ------------------------------------------------------------------ */
  /* Shared helpers                                                      */
  /* ------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad2(n) { return String(n).padStart(2, "0"); }

  /* ------------------------------------------------------------------ */
  /* Mobile drawer (<dialog>)                                            */
  /* ------------------------------------------------------------------ */
  var drawer = $("#navDrawer");
  var menuBtn = $("#menuBtn");
  var drawerClose = $("#drawerClose");

  function closeDrawer() {
    if (drawer && drawer.open) drawer.close();
  }
  function openDrawer() {
    if (!drawer || drawer.open) return;
    if (typeof drawer.showModal === "function") drawer.showModal();
    else drawer.setAttribute("open", "");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "true");
  }
  if (drawer && menuBtn) {
    menuBtn.addEventListener("click", openDrawer);
    if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
    drawer.addEventListener("click", function (ev) {
      if (ev.target === drawer) { closeDrawer(); return; }
      var link = ev.target.closest && ev.target.closest("a[href]");
      if (link) closeDrawer();
    });
    drawer.addEventListener("close", function () {
      menuBtn.setAttribute("aria-expanded", "false");
    });
    drawer.addEventListener("cancel", function () {
      menuBtn.setAttribute("aria-expanded", "false");
    });
  }

  /* ------------------------------------------------------------------ */
  /* Hash router                                                         */
  /* ------------------------------------------------------------------ */
  var views = $$(".view[data-route]");
  var byRoute = {};
  views.forEach(function (v) { byRoute[v.getAttribute("data-route")] = v; });

  var ROUTE_META = {
    overview: { nav: "總覽", title: DEFAULT_TITLE },
    "plan-b": { nav: "Plan B", title: "Plan B：只保留秋葉原＋澀谷｜住宿與食店推介｜東京跨年 4 日 3 夜" },
    akiba: { nav: "秋葉原", title: "秋葉原深度攻略｜東京跨年 4 日 3 夜" },
    shibuya: { nav: "澀谷", title: "澀谷必去：SHIBUYA SKY 11:40 已確認・PARCO・宮下公園｜東京跨年 4 日 3 夜" },
    story: { nav: "旅程繪本", title: "旅途繪本：十架的愛，在其中｜東京跨年 4 日 3 夜" },
    weather: { nav: "天氣衣著", title: "最新天氣預測與衣著安排｜東京跨年 4 日 3 夜" },
    tickets: { nav: "門票與退稅", title: "門票與退稅｜東京跨年 4 日 3 夜" },
    maps: { nav: "交通地圖", title: "交通地圖：Leaflet 互動地圖・四日路線・距離車程・轉乘出口｜東京跨年 4 日 3 夜" },
    stay: { nav: "交通住宿", title: "交通與住宿｜東京跨年 4 日 3 夜" },
    hotels: { nav: "住宿推介", title: "住宿推介：一家四口住上野定澀谷？｜東京跨年 4 日 3 夜" },
    budget: { nav: "預算", title: "預算｜東京跨年 4 日 3 夜" },
    checklist: { nav: "出發清單", title: "預訂時間線與出發清單｜東京跨年 4 日 3 夜" },
    emergency: { nav: "緊急應變", title: "緊急聯絡、應變與 Plan B｜東京跨年 4 日 3 夜" },
    sources: { nav: "資料來源", title: "資料來源與版本｜東京跨年 4 日 3 夜" }
  };
  $$(".view--day").forEach(function (v) {
    var route = v.getAttribute("data-route");
    var n = route.split("/")[1];
    var titleEl = $(".day-head__title", v);
    var plain = titleEl ? titleEl.textContent.replace(/\s+/g, " ").trim() : "Day " + n;
    ROUTE_META[route] = { nav: "Day " + n + " · " + plain, title: plain + "｜Day " + n + "｜東京跨年 4 日 3 夜" };
  });

  var routeLinks = $$(".topnav a[data-route]");
  var topnavScroll = $("#topNavScroll");
  var topbarCurrent = $("[data-current-title]");
  var announcer = $("#routeAnnouncer");
  var currentRoute = null;
  var firstRoute = true;

  function normalizeRoute(raw) {
    if (!raw) return "overview";
    var r = String(raw).replace(/^#\/?/, "").replace(/\/+$/, "").trim();
    try { r = decodeURIComponent(r); } catch (e) { /* keep raw */ }
    var legacy = { day1: "day/1", day2: "day/2", day3: "day/3", day4: "day/4", day5: "day/5" };
    if (legacy[r]) r = legacy[r];
    if (r === "" || r === "/") r = "overview";
    return byRoute[r] ? r : null;
  }

  function activate(route, opts) {
    opts = opts || {};
    var target = byRoute[route];
    if (!target) return;
    views.forEach(function (v) {
      var active = v === target;
      v.classList.toggle("is-active", active);
      if (active) {
        v.removeAttribute("inert");
        v.removeAttribute("aria-hidden");
      } else {
        v.setAttribute("inert", "");
        v.setAttribute("aria-hidden", "true");
      }
    });
    routeLinks.forEach(function (a) {
      if (a.getAttribute("data-route") === route) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    // Keep the active top-menu item visible inside the horizontally scrollable bar.
    if (topnavScroll) {
      var activeLink = topnavScroll.querySelector('[aria-current="page"]');
      if (activeLink) {
        var targetLeft = activeLink.offsetLeft - (topnavScroll.clientWidth - activeLink.offsetWidth) / 2;
        var maxLeft = Math.max(0, topnavScroll.scrollWidth - topnavScroll.clientWidth);
        try {
          topnavScroll.scrollTo({ left: Math.max(0, Math.min(maxLeft, targetLeft)), behavior: (opts.initial || reduceMotion.matches) ? "auto" : "smooth" });
        } catch (e) { topnavScroll.scrollLeft = Math.max(0, targetLeft); }
      }
    }
    var meta = ROUTE_META[route] || ROUTE_META.overview;
    document.title = meta.title;
    if (topbarCurrent) topbarCurrent.textContent = meta.nav;
    var prev = currentRoute;
    currentRoute = route;
    if (prev !== route || !opts.initial) window.scrollTo(0, 0);
    if (opts.focus) {
      var heading = target.querySelector(".view-title, .day-head__title, .hero__title");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
      }
    }
    if (announcer && !opts.initial) {
      announcer.textContent = "";
      window.setTimeout(function () { announcer.textContent = "已開啟：" + meta.nav; }, 80);
    }
    if (prev !== route && drawer && drawer.open) closeDrawer();
    try { window.dispatchEvent(new CustomEvent("tokyo:route", { detail: { route: route } })); } catch (e) {}
  }

  function routeFromLocation() {
    var raw = window.location.hash || "";
    var route = normalizeRoute(raw);
    if (!route) {
      route = "overview";
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/overview"); } catch (e) {}
    } else if (raw !== "#/" + route) {
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/" + route); } catch (e) {}
    }
    return route;
  }

  function navigate(route, opts) {
    opts = opts || {};
    var run = function () { activate(route, opts); };
    var canVT = typeof document.startViewTransition === "function" && docEl.classList.contains("vt") && !reduceMotion.matches && !opts.initial && !opts.skipVT;
    if (canVT) {
      try {
        var transition = document.startViewTransition(run);
        if (transition && transition.finished && typeof transition.finished.catch === "function") transition.finished.catch(function () {});
        return;
      } catch (e) { /* fall through to instant update */ }
    }
    run();
  }

  // Intercept same-route link clicks so that the page still scrolls to top.
  document.addEventListener("click", function (ev) {
    var link = ev.target.closest && ev.target.closest('a[href^="#/"]');
    if (!link) return;
    var dest = link.getAttribute("href");
    if (dest === window.location.hash) {
      ev.preventDefault();
      closeDrawer();
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
  });

  window.addEventListener("hashchange", function () {
    var route = routeFromLocation();
    if (route === currentRoute) return;
    navigate(route, { focus: true });
  });

  // Initial route
  var initialRoute = routeFromLocation();
  if (initialRoute !== "overview" && !firstRoute) { /* noop */ }
  navigate(initialRoute, { focus: false, initial: true });
  firstRoute = false;

  /* ------------------------------------------------------------------ */
  /* Live Tokyo clock + trip countdown                                   */
  /* ------------------------------------------------------------------ */
  var TRIP_START = "2026-12-29";
  var TRIP_END = "2027-01-01";
  var HK_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit" });
  var TOKYO_TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  var tokyoClock = $("#tokyoClock");

  function dateStringInHK(d) { return HK_DATE.format(d); }
  function daysBetween(a, b) {
    var pa = a.split("-").map(Number), pb = b.split("-").map(Number);
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  }
  function updateClock() {
    if (tokyoClock) tokyoClock.textContent = TOKYO_TIME.format(new Date());
  }
  function updateCountdown() {
    var today = dateStringInHK(new Date());
    var toStart = daysBetween(today, TRIP_START);
    var toEnd = daysBetween(today, TRIP_END);
    var label, value, unit, note, inline;
    if (toStart > 0) {
      label = "出發倒數"; value = String(toStart); unit = "日";
      note = "2026.12.29（二）出發"; inline = "距離出發 " + toStart + " 日";
    } else if (toStart === 0) {
      label = "今日出發"; value = "0"; unit = "日";
      note = "2026.12.29（二）出發"; inline = "今日出發 · 東京見！";
    } else if (toEnd >= 0) {
      var dayN = daysBetween(TRIP_START, today) + 1;
      label = "旅程進行中"; value = "Day " + dayN; unit = "/ 4";
      note = today + " · 東京時間"; inline = "旅程進行中 · Day " + dayN;
    } else {
      label = "旅程已圓滿"; value = "4"; unit = "日 3 夜";
      note = "2027.01.01 回程 · 多謝東京"; inline = "旅程已圓滿完成";
    }
    var elLabel = $("[data-countdown-label]"), elValue = $("[data-countdown-value]"), elUnit = $("[data-countdown-unit]"), elNote = $("[data-countdown-note]"), elInline = $("[data-countdown-inline]");
    if (elLabel) elLabel.textContent = label;
    if (elValue) elValue.textContent = value;
    if (elUnit) elUnit.textContent = unit;
    if (elNote) elNote.textContent = note;
    if (elInline) elInline.textContent = inline;
    $$(".day-card[data-trip-date]").forEach(function (card) {
      var isToday = card.getAttribute("data-trip-date") === today;
      card.classList.toggle("is-today", isToday);
      var badge = $("[data-today-badge]", card);
      if (badge) badge.hidden = !isToday;
    });
  }
  updateClock();
  updateCountdown();
  window.setInterval(updateClock, 20000);
  window.setInterval(updateCountdown, 30000);

  /* ------------------------------------------------------------------ */
  /* Checklist: localStorage + sync across overview and checklist        */
  /* ------------------------------------------------------------------ */
  var STORE_KEY = "tokyo-ny-2027-checklist-v1";
var URGENT_KEYS = ["book-sumida", "book-skytree", "book-hotel", "book-flights", "insurance-vjw"];
  var checkInputs = $$(".check-input[data-check]");
  var checkState = {};

  function loadChecks() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) { return {}; }
  }
  function saveChecks(state) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable: still works this visit */ }
  }
  function renderChecks() {
    checkInputs.forEach(function (input) {
      input.checked = !!checkState[input.getAttribute("data-check")];
    });
    var keys = [];
    checkInputs.forEach(function (input) { var k = input.getAttribute("data-check"); if (keys.indexOf(k) === -1) keys.push(k); });
    var done = keys.filter(function (k) { return !!checkState[k]; }).length;
    var pct = keys.length ? Math.round(done / keys.length * 100) : 0;
    var text = $("#checkProgressText"), pctEl = $("#checkProgressPct"), bar = $("#checkProgressBar");
    if (text) text.textContent = "已辦 " + done + " / " + keys.length + (done === keys.length && keys.length ? "・全部搞掂！" : "");
    if (pctEl) pctEl.textContent = pct + "%";
    if (bar) {
      bar.style.width = pct + "%";
      bar.setAttribute("aria-valuenow", String(pct));
    }
    var urgentDone = URGENT_KEYS.filter(function (k) { return !!checkState[k]; }).length;
    $$("[data-progress-mini]").forEach(function (el) {
      el.textContent = urgentDone === URGENT_KEYS.length ? "5 / 5 已辦妥" : "已辦 " + urgentDone + " / " + URGENT_KEYS.length;
    });
  }
  if (checkInputs.length) {
    checkState = loadChecks();
    renderChecks();
    checkInputs.forEach(function (input) {
      input.addEventListener("change", function () {
        var key = input.getAttribute("data-check");
        if (input.checked) checkState[key] = true; else delete checkState[key];
        saveChecks(checkState);
        renderChecks();
      });
    });
    var resetBtn = $("#resetChecks");
    if (resetBtn) resetBtn.addEventListener("click", function () {
      checkState = {};
      saveChecks(checkState);
      renderChecks();
    });
  }
  var printBtn = $("#printBtn");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

  /* ------------------------------------------------------------------ */
  /* Akihabara: filters, route stops, envelope calculator                */
  /* ------------------------------------------------------------------ */
  var filterBtns = $$("[data-filter]");
  var shopCards = $$(".shop-card[data-shop]");
  var shopCount = $("#shopCount");

  function applyFilter(filter) {
    var shown = 0;
    var selectedLabel = "全部";
    filterBtns.forEach(function (btn) {
      var on = btn.getAttribute("data-filter") === filter;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) selectedLabel = btn.textContent.trim();
    });
    shopCards.forEach(function (card) {
      var cats = (card.getAttribute("data-cats") || "").split(" ");
      var visible = filter === "all" || cats.indexOf(filter) !== -1;
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    if (shopCount) {
      shopCount.textContent = filter === "all" ? "顯示全部 " + shopCards.length + " 間店舖" : "「" + selectedLabel + "」：顯示 " + shown + " / " + shopCards.length + " 間店舖";
    }
  }
  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () { applyFilter(btn.getAttribute("data-filter")); });
  });

  var flashTimer = null;
  $$(".route-stop[data-shop-target]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-shop-target");
      var card = document.getElementById("shop-" + id);
      if (!card) return;
      if (card.hidden) applyFilter("all");
      card.classList.add("is-target");
      if (flashTimer) window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(function () { card.classList.remove("is-target"); }, 1900);
      if (!card.hasAttribute("tabindex")) card.setAttribute("tabindex", "-1");
      try { card.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" }); } catch (e) { card.scrollIntoView(); }
      try { card.focus({ preventScroll: true }); } catch (e) {}
    });
  });

  var RATE_JPY_HKD = 0.0484;
  var akibaInputs = {};
  $$("[data-budget-input]").forEach(function (input) { akibaInputs[input.getAttribute("data-budget-input")] = input; });
  var akibaOut = {};
  $$("#akibaBudget [data-out]").forEach(function (el) { akibaOut[el.getAttribute("data-out")] = el; });
  var yenFormat = new Intl.NumberFormat("en-US");

  function updateAkibaBudget() {
    if (!akibaInputs.anime) return;
    var anime = Number(akibaInputs.anime.value) || 0;
    var game = Number(akibaInputs.game.value) || 0;
    var family = Number(akibaInputs.family.value) || 0;
    var animeTotal = anime * 2, gameTotal = game * 2, grand = animeTotal + gameTotal + family;
    if (akibaOut.anime) akibaOut.anime.textContent = "¥" + yenFormat.format(anime);
    if (akibaOut.game) akibaOut.game.textContent = "¥" + yenFormat.format(game);
    if (akibaOut.family) akibaOut.family.textContent = "¥" + yenFormat.format(family);
    if (akibaOut.animeTotal) akibaOut.animeTotal.textContent = "¥" + yenFormat.format(animeTotal);
    if (akibaOut.gameTotal) akibaOut.gameTotal.textContent = "¥" + yenFormat.format(gameTotal);
    if (akibaOut.familyTotal) akibaOut.familyTotal.textContent = "¥" + yenFormat.format(family);
    if (akibaOut.grandTotal) akibaOut.grandTotal.textContent = "¥" + yenFormat.format(grand);
    if (akibaOut.grandHkd) akibaOut.grandHkd.textContent = "≈ HK$" + yenFormat.format(Math.round(grand * RATE_JPY_HKD));
  }
  Object.keys(akibaInputs).forEach(function (k) {
    akibaInputs[k].addEventListener("input", updateAkibaBudget);
    akibaInputs[k].addEventListener("change", updateAkibaBudget);
  });
  updateAkibaBudget();

  /* ------------------------------------------------------------------ */
  /* Stay: return-flight departure calculator                            */
  /* ------------------------------------------------------------------ */
  var flightInput = $("#flightTime");
  var calcAirport = $("#calcAirport"), calcLeave = $("#calcLeave"), calcNote = $("#calcNote");
  var calcPresets = $$(".calc-preset[data-flight]");

  function parseTime(value) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
    if (!m) return null;
    var h = Number(m[1]), mi = Number(m[2]);
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }
  function fmtTime(mins) {
    var m = ((mins % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ":" + pad2(m % 60);
  }
  function updateFlightCalc() {
    if (!flightInput) return;
    var raw = flightInput.value;
    var mins = parseTime(raw);
    calcPresets.forEach(function (btn) { btn.classList.toggle("is-active", btn.getAttribute("data-flight") === raw); });
    if (mins === null) {
      if (calcAirport) calcAirport.textContent = "--:--";
      if (calcLeave) calcLeave.textContent = "--:--";
      if (calcNote) calcNote.textContent = "請輸入起飛時間（24 小時制，例如 16:00）。";
      return;
    }
    var airport = mins - 180;
    var leave = mins - 245;
    if (calcAirport) calcAirport.textContent = fmtTime(airport);
    if (calcLeave) calcLeave.textContent = fmtTime(leave);
    var note = raw + " 起飛：建議 " + fmtTime(leave) + " 離開淺草橋，" + fmtTime(airport) + " 前到 T3。";
    if (mins < 600) note += " 清晨／早機請預約的士或包車，並同航空公司確認最早報到時間。";
    else note += " Day 4 手冊以 CX549 16:00 起飛、11:55 出發、約 13:00 到 T3 為例；如航空公司要求更早，跟航空公司。";
    if (calcNote) calcNote.textContent = note;
  }
  if (flightInput) {
    calcPresets.forEach(function (btn) {
      btn.addEventListener("click", function () {
        flightInput.value = btn.getAttribute("data-flight");
        updateFlightCalc();
      });
    });
    flightInput.addEventListener("input", updateFlightCalc);
    flightInput.addEventListener("change", updateFlightCalc);
    updateFlightCalc();
  }

  /* ------------------------------------------------------------------ */
  /* Budget: scenario switch                                             */
  /* ------------------------------------------------------------------ */
  var budgetBtns = $$("[data-budget-btn]");
  var budgetPanels = $$("[data-budget-panel]");
  function setBudget(key) {
    var found = false;
    budgetPanels.forEach(function (p) { if (p.getAttribute("data-budget-panel") === key) found = true; });
    if (!found) return;
    budgetBtns.forEach(function (btn) {
      var on = btn.getAttribute("data-budget-btn") === key;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    budgetPanels.forEach(function (p) { p.hidden = p.getAttribute("data-budget-panel") !== key; });
  }
  budgetBtns.forEach(function (btn) {
    btn.addEventListener("click", function () { setBudget(btn.getAttribute("data-budget-btn")); });
  });

  /* ------------------------------------------------------------------ */
  /* Skip link: keep hash routing intact while moving focus to <main>    */
  /* ------------------------------------------------------------------ */
  var skipLink = $(".skip-link");
  var mainEl = $("#main");
  if (skipLink && mainEl) {
    skipLink.addEventListener("click", function (ev) {
      ev.preventDefault();
      try { mainEl.focus({ preventScroll: true }); } catch (e) { mainEl.focus(); }
      try { mainEl.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" }); } catch (e) {}
    });
  }

  /* ------------------------------------------------------------------ */
  /* Storybook gallery filter                                            */
  /* ------------------------------------------------------------------ */
  var galleryBtns = $$("[data-gallery-filter]");
  var artGroups = $$(".art-group[data-group]");
  var galleryCount = $("#galleryCount");
  if (galleryBtns.length && artGroups.length) {
    var galleryTotal = artGroups.reduce(function (n, g) { return n + g.querySelectorAll(".art-card").length; }, 0);
    var applyGalleryFilter = function (filter) {
      var shownGroups = 0;
      var shownCards = 0;
      var label = "全部";
      galleryBtns.forEach(function (btn) {
        var on = btn.getAttribute("data-gallery-filter") === filter;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        if (on) {
          var l = btn.querySelector(".gallery-filter__label");
          label = l ? l.textContent.trim() : "全部";
        }
      });
      artGroups.forEach(function (g) {
        var match = filter === "all" || g.getAttribute("data-group") === filter;
        g.hidden = !match;
        if (match) {
          shownGroups += 1;
          shownCards += g.querySelectorAll(".art-card").length;
        }
      });
      if (galleryCount) {
        galleryCount.textContent = filter === "all" ? "顯示全部 " + galleryTotal + " 幅 AI 插畫" : "「" + label + "」· " + shownCards + " 幅插畫";
      }
    };
    galleryBtns.forEach(function (btn) {
      btn.addEventListener("click", function () { applyGalleryFilter(btn.getAttribute("data-gallery-filter")); });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Media lightbox (native dialog; AI storybook and real photos are two   */
  /* separate deduped collections: 30 artworks / 22 Commons photos)       */
  /* ------------------------------------------------------------------ */
  function collectMedia(selector) {
    var triggers = $$(selector);
    var items = [];
    var indexByFull = {};
    triggers.forEach(function (t) {
      var full = t.getAttribute("data-full");
      if (!full || Object.prototype.hasOwnProperty.call(indexByFull, full)) return;
      indexByFull[full] = items.length;
      items.push({
        full: full,
        title: t.getAttribute("data-title") || "",
        caption: t.getAttribute("data-caption") || "",
        group: t.getAttribute("data-group") || "",
        alt: t.getAttribute("data-alt") || "",
        credit: t.getAttribute("data-credit") || "",
        source: t.getAttribute("data-source") || ""
      });
    });
    return { triggers: triggers, items: items, indexByFull: indexByFull };
  }
  var artSet = collectMedia("[data-art-trigger]");
  var photoSet = collectMedia("[data-photo-trigger]");
  var currentSet = artSet;
  var currentIndex = 0;
  var lightbox = $("#artLightbox");
  var lbImg = $("#lightboxImg"), lbTitle = $("#lightboxTitle"), lbCaption = $("#lightboxCaption"), lbGroup = $("#lightboxGroup"), lbCount = $("#lightboxCount");
  var lbCredit = $("#lightboxCredit");
  var lbClose = $("#lightboxClose"), lbPrev = $("#lightboxPrev"), lbNext = $("#lightboxNext");
  function renderMedia() {
    var item = currentSet.items[currentIndex];
    if (!item || !lbImg) return;
    lbImg.src = item.full;
    lbImg.alt = item.alt;
    if (lbTitle) lbTitle.textContent = item.title;
    if (lbCaption) lbCaption.textContent = item.caption;
    if (lbGroup) lbGroup.textContent = item.group;
    if (lbCount) lbCount.textContent = (currentIndex + 1) + " / " + currentSet.items.length;
    if (lbCredit) {
      if (item.credit) {
        lbCredit.textContent = item.credit + " · 原始檔案 ↗";
        lbCredit.href = item.source || "#";
        lbCredit.hidden = false;
      } else {
        lbCredit.textContent = "";
        lbCredit.removeAttribute("href");
        lbCredit.hidden = true;
      }
    }
  }
  function stepMedia(delta) {
    if (!currentSet.items.length) return;
    currentIndex = (currentIndex + delta + currentSet.items.length) % currentSet.items.length;
    renderMedia();
  }
  function openMedia(set, full) {
    if (!lightbox) return;
    var i = set.indexByFull[full];
    if (typeof i !== "number") return;
    currentSet = set;
    currentIndex = i;
    renderMedia();
    if (typeof lightbox.showModal === "function") {
      if (!lightbox.open) lightbox.showModal();
    } else {
      lightbox.setAttribute("open", "");
    }
  }
  function closeMedia() {
    if (!lightbox) return;
    if (typeof lightbox.close === "function") { if (lightbox.open) lightbox.close(); }
    else lightbox.removeAttribute("open");
  }
  [artSet, photoSet].forEach(function (set) {
    set.triggers.forEach(function (t) {
      t.addEventListener("click", function () { openMedia(set, t.getAttribute("data-full")); });
    });
  });
  if (lightbox && lbImg) {
    if (lbClose) lbClose.addEventListener("click", closeMedia);
    if (lbPrev) lbPrev.addEventListener("click", function () { stepMedia(-1); });
    if (lbNext) lbNext.addEventListener("click", function () { stepMedia(1); });
    lightbox.addEventListener("click", function (ev) { if (ev.target === lightbox) closeMedia(); });
    lightbox.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowLeft") { ev.preventDefault(); stepMedia(-1); }
      else if (ev.key === "ArrowRight") { ev.preventDefault(); stepMedia(1); }
    });
    lightbox.addEventListener("close", function () {
      lbImg.removeAttribute("src");
      if (lbCredit) { lbCredit.hidden = true; lbCredit.removeAttribute("href"); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Transit atlas: Day 1–5 route tabs + jump from each day page          */
  /* ------------------------------------------------------------------ */
  var mapTabs = $$("[data-map-day]");
  var mapPanels = $$("[data-map-panel]");
  function selectMapDay(day) {
    day = String(day);
    mapTabs.forEach(function (btn) {
      var on = btn.getAttribute("data-map-day") === day;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.setAttribute("tabindex", on ? "0" : "-1");
    });
    mapPanels.forEach(function (panel) {
      if (panel.getAttribute("data-map-panel") === day) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
  }
  mapTabs.forEach(function (btn, idx) {
    btn.addEventListener("click", function () { selectMapDay(btn.getAttribute("data-map-day")); });
    btn.addEventListener("keydown", function (ev) {
      var next = null;
      if (ev.key === "ArrowRight") next = mapTabs[(idx + 1) % mapTabs.length];
      else if (ev.key === "ArrowLeft") next = mapTabs[(idx - 1 + mapTabs.length) % mapTabs.length];
      else if (ev.key === "Home") next = mapTabs[0];
      else if (ev.key === "End") next = mapTabs[mapTabs.length - 1];
      if (!next) return;
      ev.preventDefault();
      next.focus();
      selectMapDay(next.getAttribute("data-map-day"));
    });
  });
  $$("[data-map-jump]").forEach(function (link) {
    link.addEventListener("click", function () {
      var day = link.getAttribute("data-map-jump");
      selectMapDay(day);
      try { window.dispatchEvent(new CustomEvent("tokyo:trip-day", { detail: { day: day } })); } catch (e) {}
    });
  });

  /* ------------------------------------------------------------------ */
  /* Service worker: offline cache for travel use                        */
  /* ------------------------------------------------------------------ */
  // Registered on the HTTPS GitHub Pages deployment; local previews stay cache-free while editing.
  if ("serviceWorker" in navigator && window.location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () { /* offline enhancement only */ });
    });
  }

  // small public hook for debugging / automated checks
  window.__tokyoApp = { currentRoute: function () { return currentRoute; }, selectMapDay: selectMapDay };
})();
