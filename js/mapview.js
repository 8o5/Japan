/* mapview: the Route map tab. One live map for the whole day — every stop, every leg —
   on MapLibre (OpenFreeMap tiles). Reads Maproute, which reads the loaded trip. */
(function (T) {
  'use strict';
  var P = T.plan, N = T.nowModel, V = T.views, MR = T.maproute;
  var $ = T.$, esc = T.esc;
  var M = T.mapview = {};
  var LIGHT = 'https://tiles.openfreemap.org/styles/liberty';
  var DARK = 'https://tiles.openfreemap.org/styles/dark';
  var map = null, markers = [], model = null, GEOM = null, geomP = null, libP = null;
  var wired = false, booting = false, styled = '';

  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function styleUrl() { return isDark() ? DARK : LIGHT; }
  function root() { return document.querySelector('[data-rmap]'); }

  M.shell = function () {
    var today = N.tripDayAt(T.now());
    var chips = P.days.map(function (n) {
      var parts = P.dayLabel(P.day(n)).split(' ');
      return '<a href="#map-' + n + '" data-mapday="' + n + '"' + (n === today ? ' class="is-today"' : '') + '><span class="s-w">' + esc(parts[0]) + '</span><span class="s-d">' + esc(parts[1] || n) + '</span></a>';
    }).join('');
    return '<div class="rmap" data-rmap>' +
      '<div class="rmap-canvas" data-canvas role="region" aria-label="Route map"></div>' +
      '<div class="rmap-top">' +
        '<nav class="rmap-days glass" aria-label="Days on the map">' + chips + '</nav>' +
        '<div class="rmap-sub glass"><h1 data-title></h1><p data-meta></p><div data-party></div></div>' +
      '</div>' +
      '<div class="rmap-controls">' +
        '<div class="rmap-zoom glass"><button type="button" data-act="mapzin" aria-label="Zoom in">+</button><button type="button" data-act="mapzout" aria-label="Zoom out">−</button></div>' +
        '<button type="button" class="rmap-fit glass" data-act="mapfit">Fit day</button>' +
      '</div>' +
      '<p class="rmap-off glass" data-off hidden>You’re offline. Streets load when you’re back online.</p>' +
      '<p class="rmap-fail glass" data-fail hidden></p>' +
      '<p class="rmap-miss glass" data-miss></p>' +
      '<div class="rmap-card glass" data-card hidden></div>' +
    '</div>';
  };

  function place() {
    var el = root(), topEl = document.getElementById('top');
    if (!el || !topEl) return;
    el.style.top = '0px';
    el.style.bottom = '0px';
    var tab = document.getElementById('tabbar'), tabH = 0;
    if (tab) {
      var cs = getComputedStyle(tab);
      if (cs.display !== 'none' && cs.visibility !== 'hidden') tabH = Math.max(0, window.innerHeight - tab.getBoundingClientRect().top);
    }
    el.style.setProperty('--chrome', Math.max(0, topEl.getBoundingClientRect().bottom) + 'px');
    el.style.setProperty('--tab', tabH + 'px');
  }
  function onResize() {
    if (!map) return;
    place();
    map.resize();
  }
  function listen() {
    if (listen.on) return;
    listen.on = true;
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
    window.addEventListener('online', function () { net(); if (map) applyStyle(true); });
    window.addEventListener('offline', net);
    var mo = new MutationObserver(function () { applyStyle(false); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    var mq = window.matchMedia && matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) mq.addEventListener('change', function () { applyStyle(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !map || document.querySelector('dialog[open]')) return;
      var card = document.querySelector('[data-card]');
      if (card && !card.hidden) { e.preventDefault(); closeCard(); }
    });
  }
  function net() {
    var b = document.querySelector('[data-off]');
    if (b) b.hidden = navigator.onLine;
  }
  function fail(msg) {
    var el = document.querySelector('[data-fail]');
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || '';
  }
  function libReady() {
    if (window.maplibregl) return Promise.resolve();
    if (libP) return libP;
    libP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'js/maplibre-gl.js';
      s.onload = function () { res(); };
      s.onerror = function () { libP = null; rej(new Error('map')); };
      document.head.appendChild(s);
    });
    return libP;
  }
  function geomReady() {
    if (GEOM) return Promise.resolve(GEOM);
    if (geomP) return geomP;
    geomP = fetch('js/routegeom.json').then(function (r) { if (!r.ok) throw new Error('geom'); return r.json(); }).then(function (j) { GEOM = j || {}; return GEOM; }).catch(function () { GEOM = {}; return GEOM; });
    return geomP;
  }
  function boot() {
    if (map || booting) return;
    booting = true;
    fail('');
    place();
    listen();
    libReady().then(function () { return geomReady(); }).then(function () {
      booting = false;
      var canvas = document.querySelector('[data-canvas]');
      if (!canvas || map || !window.maplibregl || !window.maplibregl.Map) return;
      styled = styleUrl();
      try {
      map = new window.maplibregl.Map({
        container: canvas, style: styled, attributionControl: false,
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
        maxZoom: 20, minZoom: 3, fadeDuration: 0, refreshExpiredTiles: false
      });
      map.addControl(new window.maplibregl.AttributionControl({ compact: true }), 'bottom-right');
      map.touchZoomRotate.disableRotation();
      map.on('style.load', function () { tuneStyle(); ensureLayers(); draw(M._day); });
      map.on('click', onMapClick);
      map.on('moveend', layoutBadges);
      map.on('error', function () {});
      requestAnimationFrame(function () { if (map) map.resize(); });
      net();
      } catch (err) { fail('This browser can’t show the live map.'); return; }
    }).catch(function () {
      booting = false;
      fail('The map couldn’t load. Check your connection and open this tab again.');
    });
  }
  function applyStyle(force) {
    if (!map) return;
    var u = styleUrl();
    if (!force && u === styled) return;
    styled = u;
    map.setStyle(u);
  }
  function tuneStyle() {
    if (!map || !map.isStyleLoaded()) return;
    ['poi_r1', 'poi_r7', 'poi_r20'].forEach(function (id) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
    });
    if (map.getLayer('building-3d')) {
      map.setPaintProperty('building-3d', 'fill-extrusion-opacity', 0.55);
      map.setPaintProperty('building-3d', 'fill-extrusion-color', isDark() ? '#3a3a3e' : '#e7e0d6');
    } else if (map.getSource('openmaptiles') && !map.getLayer('jp-buildings')) {
      map.addLayer({
        id: 'jp-buildings', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 15,
        paint: {
          'fill-extrusion-color': isDark() ? '#2c2c30' : '#e7e0d6',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 10],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.6
        }
      });
    }
  }
  function emptyFC() { return { type: 'FeatureCollection', features: [] }; }
  function ensureLayers() {
    if (!map.getSource('route')) map.addSource('route', { type: 'geojson', data: emptyFC() });
    var casing = isDark() ? '#16120e' : '#ffffff';
    if (!map.getLayer('route-casing')) map.addLayer({
      id: 'route-casing', type: 'line', source: 'route',
      paint: { 'line-color': casing, 'line-width': ['+', ['get', 'w'], 3.5], 'line-opacity': 0.92 },
      layout: { 'line-cap': 'round', 'line-join': 'round' }
    });
    else map.setPaintProperty('route-casing', 'line-color', casing);
    if (!map.getLayer('route-solid')) map.addLayer({
      id: 'route-solid', type: 'line', source: 'route',
      filter: ['!=', ['get', 'mode'], 'walk'],
      paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'w'] },
      layout: { 'line-cap': 'round', 'line-join': 'round' }
    });
    if (!map.getLayer('route-dash')) map.addLayer({
      id: 'route-dash', type: 'line', source: 'route',
      filter: ['==', ['get', 'mode'], 'walk'],
      paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'w'], 'line-dasharray': [0.15, 1.55] },
      layout: { 'line-cap': 'round', 'line-join': 'round' }
    });
    if (!map.getLayer('route-hit')) map.addLayer({
      id: 'route-hit', type: 'line', source: 'route',
      paint: { 'line-color': '#000', 'line-width': 18, 'line-opacity': 0 },
      layout: { 'line-cap': 'round', 'line-join': 'round' }
    });
    if (!map._jpCur) {
      map._jpCur = true;
      map.on('mouseenter', 'route-hit', function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'route-hit', function () { map.getCanvas().style.cursor = ''; });
    }
  }

  function gkey(mode, a, b) {
    return mode + ':' + Number(a.lng).toFixed(6) + ',' + Number(a.lat).toFixed(6) + ';' + Number(b.lng).toFixed(6) + ',' + Number(b.lat).toFixed(6);
  }
  function lineFor(leg) {
    var a = leg.a, b = leg.b;
    if (!a || a.lat == null || !b || b.lat == null) return null;
    var straight = [[a.lng, a.lat], [b.lng, b.lat]];
    var order = leg.mode === 'walk' ? ['foot'] : (leg.mode === 'bus' ? ['car', 'foot'] : ['rail', 'foot', 'car']);
    var coords = null, used = '';
    if (GEOM) {
      for (var i = 0; i < order.length && !coords; i++) {
        var fwd = GEOM[gkey(order[i], a, b)], rev = GEOM[gkey(order[i], b, a)];
        if (fwd && fwd.length > 1) { coords = fwd; used = order[i]; }
        else if (rev && rev.length > 1) { coords = rev.slice().reverse(); used = order[i]; }
      }
    }
    if (coords) { leg._path = used === 'rail' ? 'tracks' : (used === 'foot' ? 'streets' : 'roads'); return coords; }
    leg._path = 'direct';
    return nudge(straight, leg);
  }
  function nudge(coords, leg) {
    if (coords.length < 2) return coords;
    var a = coords[0], b = coords[coords.length - 1];
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
    var dir = (dx + dy) >= 0 ? 1 : -1;
    var lane = leg.lane === 'elly' ? -1 : (leg.lane === 'nic' ? 1 : 0);
    var sign = dir + lane * 0.65;
    if (!sign) return coords;
    var m = 0.000045 * sign, ox = -dy / len * m, oy = dx / len * m;
    return coords.map(function (p) { return [p[0] + ox, p[1] + oy]; });
  }
  function along(coords) {
    var total = 0, seg = [], i;
    for (i = 1; i < coords.length; i++) {
      var dx = coords[i][0] - coords[i - 1][0], dy = coords[i][1] - coords[i - 1][1];
      var d = Math.sqrt(dx * dx + dy * dy); seg.push(d); total += d;
    }
    var half = total / 2, acc = 0;
    for (i = 0; i < seg.length; i++) {
      if (acc + seg[i] >= half) {
        var t = seg[i] ? (half - acc) / seg[i] : 0, a = coords[i], b = coords[i + 1];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      }
      acc += seg[i];
    }
    return coords[0];
  }
  function legColor(leg) {
    if (leg.mode === 'walk') return isDark() ? '#64D2FF' : '#0A84FF';
    if (leg.color && leg.mode !== 'bus') return leg.color;
    if (leg.mode === 'shinkansen') return '#0077C8';
    if (leg.mode === 'bus') return '#5AC8FA';
    return isDark() ? '#8E8E93' : '#3A3A3C';
  }
  function legWidth(leg) {
    return leg.mode === 'shinkansen' ? 6 : (leg.mode === 'walk' ? 4.5 : 5.5);
  }
  function badgeText(leg) {
    var p = leg.phrase || '';
    if (p.length > 34) p = p.split(' · ')[0];
    if (p) return p;
    if (leg.line) return leg.line;
    return { walk: 'Walk', bus: 'Bus', rail: 'Train', shinkansen: 'Shinkansen', transit: 'Transit' }[leg.mode] || 'Leg';
  }
  function modeWord(leg) {
    if (leg.line && (leg.mode === 'rail' || leg.mode === 'shinkansen')) return leg.line;
    return { walk: 'Walk', bus: 'Bus or taxi', rail: 'Train', shinkansen: 'Shinkansen', transit: 'Travel' }[leg.mode] || 'Travel';
  }
  function pathNote(leg) {
    if (leg._path === 'tracks') return 'Along the tracks';
    if (leg._path === 'streets') return 'Along the streets';
    if (leg._path === 'roads') return 'Along the roads';
    return 'Direct line';
  }

  function clearMarkers() { markers.forEach(function (m) { m.remove(); }); markers = []; }
  function addMarker(el, lng, lat, anchor) {
    var mk = new window.maplibregl.Marker({ element: el, anchor: anchor || 'center' }).setLngLat([lng, lat]).addTo(map);
    markers.push(mk);
    return mk;
  }
  function draw(day) {
    if (!map || !map.getSource('route') || day == null) return;
    model = MR.build(day, N.partyPick());
    if (!model) return;
    paintChrome();
    clearMarkers();
    closeCard(true);
    var feats = [], taken = [];
    model.legs.forEach(function (leg) {
      var coords = lineFor(leg);
      if (!coords) return;
      leg._coords = coords;
      feats.push({
        type: 'Feature',
        properties: { id: leg.id, mode: leg.mode, color: legColor(leg), w: legWidth(leg) },
        geometry: { type: 'LineString', coordinates: coords }
      });
      if (kmOf(leg.a, leg.b) < 0.05 && !leg.phrase) return;
      var mid = along(coords);
      var pt = map.project(mid), n = 0;
      while (taken.some(function (q) { return Math.abs(q.x - pt.x) < 86 && Math.abs(q.y - pt.y) < 26; }) && n < 6) {
        n++; pt = { x: pt.x, y: pt.y - 22 };
      }
      taken.push(pt);
      if (n) mid = map.unproject([pt.x, pt.y]).toArray();
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rmap-badge is-' + leg.mode;
      b.setAttribute('data-km', String(Math.round(kmOf(leg.a, leg.b) * 10) / 10));
      b.style.setProperty('--c', legColor(leg));
      b.innerHTML = '<i></i><span>' + esc(badgeText(leg)) + '</span>';
      b.setAttribute('aria-label', modeWord(leg) + (leg.phrase ? ', ' + leg.phrase : '') + ', ' + leg.fromName + ' to ' + leg.toName);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openLeg(leg.id); });
      addMarker(b, mid[0], mid[1], 'center');
    });
    map.getSource('route').setData({ type: 'FeatureCollection', features: feats });
    model.placed.forEach(function (s) { addMarker(pinEl(s), s.plotLng, s.plotLat, 'center'); });
    map.resize();
    fit(false);
    requestAnimationFrame(layoutBadges);
    var c = map.getCanvas();
    if (c) c.setAttribute('aria-label', 'Map of ' + model.label + ', ' + model.title);
  }
  function layoutBadges() {
    if (!map) return;
    var z = map.getZoom(), shown = [];
    T.$$('.rmap-badge').forEach(function (el) {
      var km = +el.getAttribute('data-km') || 0;
      var on = z >= 13.2 || (z >= 11.3 && km >= 1.2) || km >= 6;
      el.style.visibility = on ? 'visible' : 'hidden';
      el.style.pointerEvents = on ? 'auto' : 'none';
      if (on) shown.push({ el: el, km: km });
    });
    shown.sort(function (a, b) { return b.km - a.km; });
    var kept = [];
    shown.forEach(function (item) {
      var r = item.el.getBoundingClientRect();
      var clash = kept.some(function (k) {
        var q = k.getBoundingClientRect();
        return Math.abs((r.left + r.right) / 2 - (q.left + q.right) / 2) < (r.width + q.width) * 0.45 && Math.abs((r.top + r.bottom) / 2 - (q.top + q.bottom) / 2) < 28;
      });
      if (clash) { item.el.style.visibility = 'hidden'; item.el.style.pointerEvents = 'none'; }
      else kept.push(item.el);
    });
  }
  function kmOf(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return 0;
    var R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function pinEl(s) {
    var b = document.createElement('button');
    b.type = 'button';
    var kind = s.stay ? 'stay' : (s.statusKind || 'stop');
    b.className = 'rmap-pin is-' + kind + (s.optional ? ' is-opt' : '') + (s.party ? ' is-' + s.party : '') + (s.stacked ? ' is-stack' : '');
    b.innerHTML = '<i>' + (s.stay ? 'H' : (s.n ? String(s.n) : '·')) + '</i>';
    var label = (s.n ? s.n + '. ' : '') + (s.short || s.name) + (s.time ? ', ' + s.time : '');
    b.setAttribute('aria-label', label);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openStop(s.id); });
    return b;
  }
  function paintChrome() {
    var el = root(); if (!el || !model) return;
    var title = el.querySelector('[data-title]');
    if (title) title.textContent = model.title;
    var party = el.querySelector('[data-party]');
    if (party) party.innerHTML = model.split ? (V.partyFilterHTML(P.day(model.day)) || '') : '';
    var meta = el.querySelector('[data-meta]');
    if (meta) meta.textContent = model.label + (model.city ? ' · ' + model.city.split(' · ')[0] : '');
    var miss = el.querySelector('[data-miss]');
    if (miss) miss.textContent = model.unplaced.length ? 'Not on the map: ' + model.unplaced.join(', ') : '';
    T.$$('[data-mapday]', el).forEach(function (a) {
      if (+a.getAttribute('data-mapday') === model.day) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
      if (model.day) { var sc = el.querySelector('.rmap-days'); var on = el.querySelector('[data-mapday="' + model.day + '"]'); if (sc && on) sc.scrollLeft = on.offsetLeft - sc.clientWidth / 2 + on.clientWidth / 2; }
    });
  }

  function byId(id) {
    var i, list = (model && model.stops) || [];
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function legById(id) {
    var i, list = (model && model.legs) || [];
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function closeCard(silent) {
    var card = document.querySelector('[data-card]');
    if (card) { card.hidden = true; card.innerHTML = ''; }
    T.$$('.rmap-pin.is-on, .rmap-badge.is-on').forEach(function (el) { el.classList.remove('is-on'); });
    if (!silent) { /* selection cleared */ }
  }
  function showCard(html) {
    var card = document.querySelector('[data-card]');
    if (!card) return;
    card.innerHTML = html;
    card.hidden = false;
    card.scrollTop = 0;
  }
  function focusOn(lng, lat) {
    if (!map || lng == null || T.reduceMotion) return;
    var narrow = window.innerWidth < 760;
    var z = map.getZoom();
    map.easeTo({
      center: [lng, lat],
      zoom: Math.min(16.5, Math.max(z, narrow ? 14 : 13.4)),
      padding: narrow ? { top: 150, bottom: 320, left: 28, right: 28 } : { top: 90, bottom: 48, left: 420, right: 70 },
      duration: 520,
      essential: true
    });
  }
  function orderedStops() {
    return (model.placed || []).filter(function (s) { return !s.stay && s.n; });
  }
  function appleURL(s) {
    if (s.lat != null) return 'https://maps.apple.com/?ll=' + s.lat.toFixed(5) + ',' + s.lng.toFixed(5) + '&q=' + encodeURIComponent(s.label || s.short || s.name);
    return 'https://maps.apple.com/?q=' + encodeURIComponent(s.q || s.name);
  }
  function googleURL(s) {
    if (s.lat != null) return 'https://www.google.com/maps/search/?api=1&query=' + s.lat.toFixed(5) + ',' + s.lng.toFixed(5);
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.q || s.name);
  }
  function legBits(leg, dir) {
    if (!leg) return '';
    var who = dir === 'in' ? leg.fromName : leg.toName;
    var phrase = leg.phrase || badgeText(leg);
    return '<p class="rm-leg"><span>' + (dir === 'in' ? 'From' : 'To') + '</span> ' + esc(who) + (phrase ? ' · ' + esc(phrase) : '') + '</p>';
  }
  function notesHTML(list) {
    return (list || []).map(function (n) {
      return '<p class="rm-note">' + (n.key ? '<b>' + esc(n.key) + '</b> ' : '') + esc(n.text) + '</p>';
    }).join('');
  }
  function openStop(id) {
    var s = byId(id); if (!s) return;
    T.$$('.rmap-pin.is-on, .rmap-badge.is-on').forEach(function (el) { el.classList.remove('is-on'); });
    T.$$('.rmap-pin').forEach(function (el) { if (el.getAttribute('aria-label').indexOf((s.n ? s.n + '. ' : '') + (s.short || s.name)) === 0) el.classList.add('is-on'); });
    var stay = '';
    if (!s.stay && s.stayMin) {
      var bits = MR.fmtMin(s.stayMin);
      if (bits) stay = '<p class="rm-stay">' + (s.stayAbout ? 'About ' : '') + esc(bits) + ' here' + (s.until ? ' · until ' + esc(s.until) : '') + '</p>';
    }
    var refs = (s.refs || []).map(function (r) {
      return '<button type="button" class="ref ref-copy" data-copy="' + esc(r.code) + '" data-label="' + esc(r.label) + '"><span class="ref-k">' + esc(r.label) + '</span> ' + esc(r.code) + '</button>';
    }).join('');
    var outs = s.outLegs && s.outLegs.length > 1 ? s.outLegs.map(function (l) { return legBits(l, 'out'); }).join('') : legBits(s.outLeg, 'out');
    var dayLink = s.stay ? '' : '<a class="rm-day" href="#d' + s.day + '" data-jump="' + esc(s.id) + '">In the day</a>';
    var seq = orderedStops(), ix = -1, i;
    for (i = 0; i < seq.length; i++) if (seq[i].id === s.id) ix = i;
    var prev = ix > 0 ? seq[ix - 1] : null, next = ix >= 0 && ix < seq.length - 1 ? seq[ix + 1] : null;
    var notes = (s.notes || []).slice(0, 4);
    showCard(
      '<div class="rm-h"><p class="rm-k">' + (s.stay ? 'Start' : (s.n ? 'Stop ' + s.n : 'Stop')) + (s.optional ? ' · optional' : '') + '</p>' +
      '<button type="button" class="rm-step" data-sid="' + (prev ? esc(prev.id) : '') + '" aria-label="Previous stop"' + (prev ? '' : ' disabled') + '>‹</button>' +
      '<button type="button" class="rm-step" data-sid="' + (next ? esc(next.id) : '') + '" aria-label="Next stop"' + (next ? '' : ' disabled') + '>›</button>' +
      '<button type="button" class="rm-x" data-cardx aria-label="Close">×</button></div>' +
      '<h2>' + esc(s.short || s.name) + '</h2>' +
      (s.name && s.short && s.name !== s.short ? '<p class="rm-sub">' + esc(s.name) + '</p>' : '') +
      (s.area ? '<p class="rm-area">' + esc(s.area) + '</p>' : '') +
      (s.typeLabel ? '<p class="rm-what">' + esc(s.typeLabel) + '</p>' : '') +
      (s.action ? '<p class="rm-act">' + esc(s.action) + '</p>' : '') +
      (s.status ? '<p class="rm-st s-' + esc(s.statusKind || 'stop') + '">' + esc(s.status) + '</p>' : '') +
      (s.time ? '<p class="rm-time">' + esc(s.time) + '</p>' : '') +
      stay +
      (s.arrive ? '<p class="rm-note"><b>Getting there</b> ' + esc(s.arrive) + '</p>' : '') +
      legBits(s.inLeg, 'in') + outs +
      (s.extra ? '<p class="rm-note">' + esc(s.extra) + '</p>' : '') +
      notesHTML(notes) +
      (refs ? '<p class="rm-refs">' + refs + '</p>' : '') +
      '<p class="rm-links"><a class="rm-go" href="' + esc(appleURL(s)) + '" target="_blank" rel="noopener">Apple Maps</a>' +
      '<a class="rm-alt" href="' + esc(googleURL(s)) + '" target="_blank" rel="noopener">Google Maps</a>' + dayLink + '</p>'
    );
    if (s.lng != null) focusOn(s.plotLng || s.lng, s.plotLat || s.lat);
  }
  function openLeg(id) {
    var leg = legById(id); if (!leg) return;
    T.$$('.rmap-badge.is-on, .rmap-pin.is-on').forEach(function (el) { el.classList.remove('is-on'); });
    var rails = (leg.rails || []).map(function (r) {
      var stations = (r.stations || []).map(function (s) { return (s.code ? s.code + ' ' : '') + s.name; }).join(' → ');
      return '<p class="rm-rail"><b>' + esc(r.line || '') + '</b>' + (stations ? ' ' + esc(stations) : '') + '</p>';
    }).join('');
    showCard(
      '<div class="rm-h"><p class="rm-k">' + esc(modeWord(leg)) + '</p><button type="button" class="rm-x" data-cardx aria-label="Close">×</button></div>' +
      '<h2>' + esc(leg.fromName) + ' → ' + esc(leg.toName) + '</h2>' +
      (leg.phrase ? '<p class="rm-stay">' + esc(leg.phrase) + '</p>' : (leg.minutes ? '<p class="rm-stay">About ' + esc(MR.fmtMin(leg.minutes)) + '</p>' : '')) +
      (leg.text ? '<p class="rm-act">' + esc(leg.text) + '</p>' : '') +
      rails +
      '<p class="rm-path">' + esc(pathNote(leg)) + '</p>'
    );
    if (leg._coords && leg._coords.length) {
      var mid = along(leg._coords);
      focusOn(mid[0], mid[1]);
    }
  }
  function onMapClick(e) {
    if (!map.getLayer('route-hit')) { closeCard(); return; }
    var hits = map.queryRenderedFeatures(e.point, { layers: ['route-hit'] });
    if (hits && hits.length) { openLeg(hits[0].properties.id); return; }
    closeCard();
  }
  function pad() {
    var card = document.querySelector('[data-card]');
    var open = card && !card.hidden;
    var narrow = window.innerWidth < 760;
    if (open && narrow) return { top: 64, bottom: 230, left: 28, right: 36 };
    if (open) return { top: 56, bottom: 40, left: 390, right: 56 };
    return { top: 52, bottom: 40, left: 32, right: 52 };
  }
  function fit(animated) {
    if (!map || !model) return;
    var b = new window.maplibregl.LngLatBounds(), any = false;
    model.placed.forEach(function (s) { if (s.lng != null) { b.extend([s.lng, s.lat]); any = true; } });
    model.legs.forEach(function (leg) { (leg._coords || []).forEach(function (c) { b.extend(c); any = true; }); });
    var dur = animated && !T.reduceMotion ? 650 : 0;
    if (!map.getContainer() || map.getContainer().clientHeight < 30) return;
    if (!any) { map.jumpTo({ center: [model.center.lng, model.center.lat], zoom: 12 }); return; }
    map.fitBounds(b, { padding: pad(), maxZoom: 15, duration: dur });
  }

  M.show = function (day) {
    M._day = day;
    if (!root()) return;
    place();
    listen();
    net();
    model = MR.build(day, N.partyPick());
    paintChrome();
    if (!map) { boot(); return; }
    if (map.isStyleLoaded() && map.getSource('route')) draw(day);
  };
  M.fit = function () { fit(true); };
  M.zoom = function (d) { if (map) map.easeTo({ zoom: map.getZoom() + d, duration: T.reduceMotion ? 0 : 220 }); };
  M.hide = function () {
    closeCard(true);
    clearMarkers();
    if (map) { map.remove(); map = null; }
    booting = false;
    model = null;
  };
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-cardx],[data-sid]');
    if (!t) return;
    if (t.hasAttribute('data-cardx')) { e.preventDefault(); closeCard(); return; }
    var id = t.getAttribute('data-sid');
    if (id) { e.preventDefault(); openStop(id); }
  });
})(window.TripApp);
