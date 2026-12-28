/* 東京跨年 2026/27 — v3.0 interactive itinerary map (Leaflet 1.9.4 + OpenStreetMap); four-day stay (12/29–1/1).
   Base: Airbnb Asakusabashi (台東区浅草橋3丁目, approx. 300m / 4–6 min walk from Asakusabashi Station).
   - "全部路線" shows all four days' rail routes (slight parallel offsets so overlapping corridors stay readable) + hub markers.
   - Day 1–4 filters show that day's rail + approximate walking paths + numbered place markers and fly-zoom to the day bounds.
   - Rail lines: JR Yamanote (green), JR Sobu local (amber), Tokyo Monorail (red), Toei Asakusa Line (rose). No Keikyu / through train.
   - Tile layer needs network; route lines & markers remain available offline once Leaflet assets are cached.
*/
(function () {
  "use strict";

  var DATA = window.TOKYO_TRIP_MAP;
  var root = document.getElementById("tripMap");
  if (!DATA || !root) return;

  var LINE_NAMES = {
    yamanote: "JR山手線",
    sobu: "JR総武線（各駅停車）",
    monorail: "東京モノレール",
    toei_asakusa: "都営浅草線"
  };

  var STATUS = {
    all: "全部路線：四日三夜鐵路全覽（四色＝Day 1–4，重疊走廊略作並行偏移），撳 Day 1–4 自動 zoom 到當日行程；亦可點擊樞紐標記。基地＝Airbnb 淺草橋（JR總武線／都營淺草線）。",
    "1": "Day 1・12/29｜羽田 T3 → 浜松町 → 秋葉原 → 淺草橋：東京單軌＋JR 山手線＋JR 總武線，鐵路約 20.2km；步行約 300m 到 Airbnb。已 zoom 到當日範圍；虛線＝徒歩示意。",
    "2": "Day 2・12/30｜淺草晨光 ↔ 秋葉原：都營淺草線＋JR 總武線，鐵路約 7.2km（＋區內步行、回血 45 分）。已 zoom 到當日範圍；虛線＝徒歩示意。",
    "3": "Day 3・12/31｜淺草橋 → 秋葉原 → 原宿 → 澀谷 → 有樂町／東京 → 秋葉原 → 淺草橋：JR 總武線＋JR 山手線，鐵路約 36.0km＋丸之內步行 1.2km。已 zoom 到當日範圍；虛線＝徒歩示意。",
    "4": "Day 4・1/1｜淺草橋 → 秋葉原 → 浜松町 → 羽田 T3（回程）：JR 總武線＋JR 山手線＋東京單軌，鐵路約 20.2km；約 13:00 到 T3，CX549 16:00 起飛 → HKG 20:15。已 zoom 到當日範圍；虛線＝徒歩示意。"
  };

  var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-trip-day]"));
  var statusEl = document.getElementById("tripMapStatus");
  var tileNote = document.getElementById("tripMapTileNote");
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var selected = "all";
  var map = null;
  var tileLayer = null;
  var layers = null;
  var tileErrors = 0;
  var tileLoaded = 0;
  var currentMarkerColor = "#0f766e";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function updateButtons() {
    buttons.forEach(function (btn) {
      var on = btn.getAttribute("data-trip-day") === selected;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function updateStatus() {
    if (statusEl) statusEl.textContent = STATUS[selected] || STATUS.all;
  }

  function ensureMap() {
    if (map) return true;
    if (!window.L) {
      root.classList.add("is-fallback");
      root.innerHTML = '<div class="trip-map-fallback"><strong>互動地圖未能載入</strong><p>Leaflet 地圖程式未能載入；下面仍有完整靜態路線圖、每日路線板及逐程距離／車程表。</p></div>';
      return false;
    }
    map = L.map(root, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true,
      keyboard: true,
      minZoom: 9,
      maxZoom: 18,
      zoomSnap: 0.5,
      worldCopyJump: false
    });
    L.control.scale({ position: "bottomleft", imperial: false, maxWidth: 130 }).addTo(map);
    tileLayer = L.tileLayer(DATA.tileUrl, {
      maxZoom: 19,
      minZoom: 9,
      crossOrigin: false,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    });
    tileLayer.on("tileload", function () {
      tileLoaded += 1;
      if (tileNote) tileNote.hidden = true;
    });
    tileLayer.on("tileerror", function () {
      tileErrors += 1;
      if (tileNote && tileLoaded === 0) tileNote.hidden = false;
    });
    tileLayer.addTo(map);
    var markerLayer;
    if (window.L && typeof L.markerClusterGroup === "function") {
      markerLayer = L.markerClusterGroup({
        maxClusterRadius: 42,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
        spiderfyOnMaxZoom: true,
        removeOutsideVisibleBounds: true,
        spiderfyDistanceMultiplier: 1.25,
        disableClusteringAtZoom: 17,
        iconCreateFunction: function (cluster) {
          var count = cluster.getChildCount();
          return L.divIcon({
            className: "trip-cluster-icon",
            html: '<span class="trip-cluster__dot" style="--mc:' + currentMarkerColor + '"><strong>' + count + "</strong><small>個</small></span>",
            iconSize: [44, 44],
            iconAnchor: [22, 22]
          });
        }
      });
    } else {
      markerLayer = L.layerGroup();
    }
    layers = {
      rails: L.layerGroup().addTo(map),
      walks: L.layerGroup().addTo(map),
      markers: markerLayer.addTo(map),
      hubs: L.layerGroup().addTo(map)
    };
    return true;
  }

  function addRail(day, leg, points, isAll) {
    var base = { lineCap: "round", lineJoin: "round" };
    L.polyline(points, Object.assign({}, base, {
      color: "#fffdf8",
      weight: isAll ? 6.8 : 10.2,
      opacity: isAll ? 0.86 : 0.94,
      interactive: false,
      className: "trip-rail-casing"
    })).addTo(layers.rails);
    var line = L.polyline(points, Object.assign({}, base, {
      color: day.color,
      weight: isAll ? 4.3 : 6.4,
      opacity: isAll ? 0.96 : 0.97,
      className: "trip-rail"
    }));
    var tip = "<strong>" + esc(LINE_NAMES[leg.line] || leg.line) + "</strong>　" + esc(leg.label) + "<br>" + esc(leg.distance) + "・" + esc(leg.time);
    line.bindTooltip(tip, { sticky: true, direction: "top", className: "trip-tooltip", opacity: 1 });
    line.addTo(layers.rails);
  }

  function addWalk(day, walk) {
    L.polyline(walk.pts, {
      color: "#fffdf8", weight: 5.6, opacity: 0.82, dashArray: "2 9", lineCap: "round",
      interactive: false, className: "trip-walk-casing"
    }).addTo(layers.walks);
    var line = L.polyline(walk.pts, {
      color: day.color, weight: 3.4, opacity: 0.92, dashArray: "2 9", lineCap: "round",
      className: "trip-walk"
    });
    line.bindTooltip("<strong>徒歩ルート</strong><br>" + esc(walk.label) + "<br>" + esc(walk.time), {
      sticky: true, direction: "top", className: "trip-tooltip", opacity: 1
    });
    line.addTo(layers.walks);
  }

  function addDayMarker(day, m) {
    var icon = L.divIcon({
      className: "trip-marker-icon",
      html: '<span class="trip-marker__dot" style="--mc:' + day.color + '">' + esc(String(m.n)) + "</span>",
      iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -17], tooltipAnchor: [0, -18]
    });
    var marker = L.marker([m.lat, m.lng], { icon: icon, title: m.ja + "（" + m.zh + "）", keyboard: true, riseOnHover: true, zIndexOffset: 120 });
    var html = '<div class="trip-pop" style="--mc:' + day.color + '">' +
      '<p class="trip-pop__eyebrow">' + esc(day.label) + " · " + esc(day.date) + " · #" + m.n + "</p>" +
      '<h3 lang="ja">' + esc(m.ja) + "</h3>" +
      '<p class="trip-pop__zh">' + esc(m.zh) + "</p>" +
      (m.time && m.time !== "—" ? '<span class="trip-pop__time">' + esc(m.time) + "</span>" : "") +
      '<p class="trip-pop__note">' + esc(m.note) + "</p></div>";
    marker.bindPopup(html, { maxWidth: 276, minWidth: 208, autoPanPadding: [28, 28], className: "trip-popup" });
    marker.bindTooltip(m.n + ". " + m.ja, { direction: "top", offset: [0, -16], className: "trip-tooltip", opacity: 1 });
    marker.addTo(layers.markers);
  }

  function addHub(h) {
    var icon = L.divIcon({
      className: "trip-hub-icon",
      html: '<span class="trip-hub__dot">' + esc(h.glyph) + "</span>",
      iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -19], tooltipAnchor: [0, -20]
    });
    var marker = L.marker([h.lat, h.lng], { icon: icon, title: h.ja + "（" + h.zh + "）", keyboard: true, riseOnHover: true, zIndexOffset: 220 });
    var hint = h.id === "asakusabashi"
      ? "基地：Airbnb 淺草橋（台東區淺草橋3丁目，位置約數）；步行約 4–6 分（約 300m）到淺草橋站。撳上面 Day 1–4 睇每日路線。"
      : "撳上面 Day 1–4 睇呢日逐站標記同路線；四日三夜基地＝Airbnb 淺草橋（JR總武線／都營淺草線）。";
    var html = '<div class="trip-pop trip-pop--hub">' +
      '<p class="trip-pop__eyebrow">樞紐 · Day ' + esc(h.days) + "</p>" +
      '<h3 lang="ja">' + esc(h.ja) + "</h3>" +
      '<p class="trip-pop__zh">' + esc(h.zh) + "</p>" +
      '<p class="trip-pop__note">' + esc(h.note) + "</p>" +
      '<p class="trip-pop__hint">' + esc(hint) + "</p></div>";
    marker.bindPopup(html, { maxWidth: 276, minWidth: 208, autoPanPadding: [28, 28], className: "trip-popup" });
    marker.bindTooltip(h.ja + "｜" + h.zh, { direction: "top", offset: [0, -18], className: "trip-tooltip", opacity: 1 });
    marker.addTo(layers.hubs);
  }

  function boundsOptions() {
    var small = window.innerWidth <= 600;
    var pad = small ? 22 : 38;
    return { paddingTopLeft: [pad, pad], paddingBottomRight: [pad, pad], maxZoom: 15.2 };
  }

  function render(animate) {
    if (!map || !layers) return;
    layers.rails.clearLayers();
    layers.walks.clearLayers();
    layers.markers.clearLayers();
    layers.hubs.clearLayers();
    var bounds = L.latLngBounds([]);
    if (selected === "all") {
      Object.keys(DATA.days).forEach(function (key) {
        var day = DATA.days[key];
        var off = day.offset || [0, 0];
        day.rails.forEach(function (leg) {
          var pts = leg.pts.map(function (p) { return [p[0] + off[0], p[1] + off[1]]; });
          addRail(day, leg, pts, true);
          pts.forEach(function (p) { bounds.extend(p); });
        });
      });
      DATA.hubs.forEach(function (h) {
        addHub(h);
        bounds.extend([h.lat, h.lng]);
      });
      // Give the all-routes overview a little breathing room so every single-day filter is a visible zoom-in
      // (including Day 1 / Day 4, whose airport corridor otherwise has the same extent as the all-routes view).
      bounds = bounds.pad(0.16);
    } else {
      var day = DATA.days[String(selected)];
      if (!day) return;
      currentMarkerColor = day.color;
      day.rails.forEach(function (leg) {
        addRail(day, leg, leg.pts, false);
        leg.pts.forEach(function (p) { bounds.extend(p); });
      });
      day.walks.forEach(function (walk) {
        addWalk(day, walk);
        walk.pts.forEach(function (p) { bounds.extend(p); });
      });
      day.markers.forEach(function (m) {
        addDayMarker(day, m);
        bounds.extend([m.lat, m.lng]);
      });
    }
    if (!bounds.isValid()) return;
    var opts = boundsOptions();
    if (animate && !reduceMotion) {
      opts.duration = 0.7;
      map.flyToBounds(bounds, opts);
    } else {
      opts.animate = false;
      map.fitBounds(bounds, opts);
    }
  }

  function setDay(day, opts) {
    opts = opts || {};
    day = String(day);
    if (day !== "all" && !DATA.days[day]) day = "all";
    selected = day;
    updateButtons();
    updateStatus();
    if (!ensureMap()) return;
    map.invalidateSize({ animate: false, pan: false });
    render(!opts.instant);
  }

  function onRoute(route) {
    if (route !== "maps") return;
    if (!ensureMap()) return;
    map.invalidateSize({ animate: false, pan: false });
    window.setTimeout(function () {
      if (!map) return;
      map.invalidateSize({ animate: false, pan: false });
      render(false);
    }, 80);
  }

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var day = btn.getAttribute("data-trip-day");
      setDay(day);
      if (day !== "all" && window.__tokyoApp && typeof window.__tokyoApp.selectMapDay === "function") {
        window.__tokyoApp.selectMapDay(day);
      }
    });
  });

  window.addEventListener("tokyo:trip-day", function (ev) {
    var day = ev && ev.detail && ev.detail.day != null ? String(ev.detail.day) : "all";
    setDay(day, { instant: true });
  });

  window.addEventListener("tokyo:route", function (ev) {
    if (ev && ev.detail && ev.detail.route === "maps") onRoute("maps");
  });

  window.addEventListener("resize", function () {
    if (map) map.invalidateSize({ animate: false, pan: false });
  });

  updateButtons();
  updateStatus();

  window.__tripMap = {
    version: DATA.version,
    setDay: setDay,
    getState: function () {
      if (!map) return { day: selected, initialized: false };
      var c = map.getCenter();
      return {
        day: selected,
        initialized: true,
        zoom: map.getZoom(),
        center: [c.lat, c.lng],
        rails: root.querySelectorAll("path.trip-rail").length,
        walks: root.querySelectorAll("path.trip-walk").length,
        markers: selected === "all" ? 0 : DATA.days[String(selected)].markers.length,
        markerIcons: root.querySelectorAll(".trip-marker-icon").length,
        clusters: root.querySelectorAll(".trip-cluster-icon").length,
        hubs: root.querySelectorAll(".trip-hub-icon").length,
        tilesLoaded: root.querySelectorAll("img.leaflet-tile-loaded").length,
        status: statusEl ? statusEl.textContent : ""
      };
    }
  };

  // If the page opened directly at #/maps, app.js' initial route event already fired before this script ran.
  var activeView = document.querySelector(".view.is-active");
  if (activeView && activeView.id === "view-maps") onRoute("maps");
})();
