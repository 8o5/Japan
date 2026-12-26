/* app: router + View Transitions, sheets, gestures, events, ⌘K, passcode gate, plan intake (static files or
   js/live.js in app-shell mode), stale-while-revalidate, boot. Owns the public window.JP27 interface used by js/live.js:
   { renderLive, now, ls, state, ready, provideData(d, opts), _pending } + the 'jp27:ready' event. */
(function (T) {
  'use strict';
  var P = T.plan, N = T.nowModel, V = T.views, R = T.reading, M = T.mine, K = T.control, C = T.nowcard, W = T.weather, LS = T.LS, CFG = T.CFG, RT = T.router;
  var $ = T.$, $$ = T.$$, esc = T.esc, now = T.now, reduceMotion = T.reduceMotion;
  var A = T.app = {};

  /* ---------------- chrome: day strip (phone/tablet), rail (desktop) ---------------- */
  A.buildNav = function () {
    var td = N.tripDayAt(now()), strip = '', rail = '';
    P.trip.nav.forEach(function (g, gi) {
      if (gi) strip += '<span class="s-sep" aria-hidden="true"></span>';
      rail += '<h3>' + esc(g.city) + '</h3>';
      g.days.forEach(function (x) {
        var n = +x.id.slice(1), d = P.day(n), parts = x.label.split(' ');
        strip += '<a href="#' + x.id + '" data-day="' + n + '" class="' + (n === td ? 'is-today' : '') + '" title="' + esc(x.label + ' · ' + g.city) + '"><span class="s-w">' + esc(parts[0]) + '</span><span class="s-d">' + esc(parts[1]) + '</span><span class="s-c">' + esc(g.city.split(' · ')[0]) + '</span></a>';
        rail += '<a href="#' + x.id + '" data-day="' + n + '" class="' + (n === td ? 'is-today' : '') + '"><span class="r-d">' + n + '</span><span class="r-l" title="' + esc(d.title) + '">' + esc(parts[0] + ' · ' + d.title) + '</span>' + (n === td ? '<span class="r-today">Today</span>' : '') + '</a>';
      });
    });
    rail += '<h3>Planning</h3><a href="#map" data-view="map"><span class="r-l">Route map</span></a><a href="#food" data-view="food"><span class="r-l">Food</span></a><a href="#trip" data-view="trip"><span class="r-l">The trip at a glance</span></a>' + P.trip.panels.map(function (p) { return '<a href="#' + p.id + '" data-view="' + p.id + '"><span class="r-l">' + esc(p.title) + '</span></a>'; }).join('');
    $('#strip').innerHTML = strip; $('#rail').innerHTML = rail;
  };

  /* ---------------- routing: #d9…#d21 · #map · #map-14 · #today · #trip · #food · #bookings · #watch · #prep · #sources ---------------- */
  function defaultDay() { var st = N.state(); return st.phase === 'trip' ? st.day : (st.phase === 'post' ? P.days[P.days.length - 1] : P.days[0]); }
  function parseHash() {
    var h = location.hash.replace(/^#/, ''), m = /^d(\d{1,2})$/.exec(h);
    if (m && P.days.indexOf(+m[1]) >= 0) return { view: 'day', day: +m[1] };
    var mm = /^map(?:-(\d{1,2}))?$/.exec(h);
    if (mm) {
      var md = mm[1] ? +mm[1] : (RT.lastDay || defaultDay());
      if (P.days.indexOf(md) < 0) md = defaultDay();
      return { view: 'map', day: md };
    }
    if (/^(bookings|watch|prep|sources|trip|food|more|mine|changes)$/.test(h)) return { view: h };
    if (h === 'picks') return { view: 'food', picks: true };
    if (h === 'today') return { view: 'day', day: defaultDay(), today: true };
    return { view: 'day', day: RT.lastDay || defaultDay() };
  }
  var curVT = null, swipeHold = false;
  /* View Transitions (tab / day changes): chrome stays, content cross-slides. Falls back to the .enter classes when
     the API is missing; nothing at all with reduced motion. A new navigation skips the running one (interruptible). */
  var hasVT = typeof document.startViewTransition === 'function';
  function slideDir(prev, next) { return (prev.view === 'day' && next.view === 'day' && prev.day !== next.day) ? (next.day > prev.day ? 'r' : 'l') : ''; }
  function render() {
    var prev = RT.route; RT.route = parseHash(); noteStale = false;
    var animate = !reduceMotion && RT.rendered && !RT.quiet && prev.view !== 'map' && RT.route.view !== 'map';
    if (curVT) { try { curVT.skipTransition(); } catch (e) {} curVT = null; }
    /* Only use a View Transition when the page is at the top and nothing will scroll during it. iOS WebKit
       leaves the fixed tab bar / next bar stranded mid-screen when the page scrolls inside a transition
       (paint() scrolls to the top, a jump scrolls to a stop). Otherwise the .enter fallback slides #view. */
    var vtSafe = window.scrollY < 2 && !RT.pendingJump;
    if (animate && hasVT && vtSafe) {
      document.documentElement.setAttribute('data-vt', slideDir(prev, RT.route) || 'fade');
      var vt = curVT = document.startViewTransition(function () { paint(prev, false); });
      vt.finished.then(function () { if (curVT === vt) { curVT = null; document.documentElement.removeAttribute('data-vt'); } refixChrome(); }, refixChrome);
      return;
    }
    paint(prev, animate);
  }
  A.render = render;
  /* Belt and braces for the same WebKit bug: re-create the fixed bars' layers so they re-pin to the viewport. */
  function refixChrome() {
    ['tabbar', 'nextbar'].forEach(function (id) {
      var el = document.getElementById(id); if (!el || el.style.display) return;
      el.style.display = 'none'; void el.offsetHeight; el.style.display = '';
    });
  }
  /* The route map's own code (js/mapview.js) loads when the Map tab first opens, like MapLibre itself.
     Both are in the service-worker shell, so the map still opens offline after one visit. */
  var mapP = null;
  function mapReady() {
    if (T.mapview) return Promise.resolve();
    if (!mapP) mapP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'js/mapview.js';
      s.onload = function () { res(); };
      s.onerror = function () { mapP = null; s.remove(); rej(new Error('map')); };
      document.head.appendChild(s);
    });
    return mapP;
  }
  function showMap(day) {
    var v = $('#view');
    if (!v.querySelector('[data-rmap]')) v.innerHTML = T.mapview.shell();
    T.mapview.show(day);
  }
  function paint(prev, animate) {
    var v = $('#view'), ROUTE = RT.route, title = CFG.title || 'Japan 2027';
    if (swipeHold) { swipeHold = false; v.style.transition = 'none'; v.style.transform = ''; void v.offsetWidth; v.style.transition = ''; }
    document.body.classList.toggle('v-panel', ROUTE.view !== 'day' && ROUTE.view !== 'map');
    document.body.classList.toggle('v-map', ROUTE.view === 'map');
    if (ROUTE.view !== 'map' && T.mapview) T.mapview.hide();
    if (ROUTE.view === 'day') {
      RT.lastDay = ROUTE.day;
      var d = P.day(ROUTE.day);
      v.innerHTML = V.dayHTML(d);
      document.title = P.dayLabel(d) + ' · ' + title;
      V.applyParty();
    } else if (ROUTE.view === 'map') {
      RT.lastDay = ROUTE.day;
      document.title = 'Map · ' + P.dayLabel(P.day(ROUTE.day)) + ' · ' + title;
      if (T.mapview) showMap(ROUTE.day);
      else {
        v.innerHTML = '<div class="sk sk-map" role="status" aria-label="Loading the map"></div>';
        mapReady().then(function () { if (RT.route.view === 'map') showMap(RT.route.day); },
          function () { if (RT.route.view === 'map') $('#view').innerHTML = '<p class="empty" role="alert">Map unavailable. Try again online.</p>'; });
      }
    } else if (ROUTE.view === 'trip') {
      v.innerHTML = V.tripHTML();
      document.title = 'The trip · ' + title;
    } else if (ROUTE.view === 'food') {
      T.food.tab = ROUTE.picks ? 'picks' : 'rate';
      v.innerHTML = T.food.html();
      document.title = 'Food · ' + title;
    } else if (ROUTE.view === 'more') {
      v.innerHTML = V.moreHTML();
      document.title = 'More · ' + title;
    } else if (ROUTE.view === 'mine') {
      // a plan update can land while a request is being typed: keep the text, the focus and the caret
      var ta = document.activeElement, from = ta && ta.selectionStart, to = ta && ta.selectionEnd, typing = ta && ta.tagName === 'TEXTAREA' && v.contains(ta);
      v.innerHTML = K.mineHTML(); fillDrafts();
      if (typing && (ta = document.getElementById(ta.id))) { ta.focus({ preventScroll: true }); ta.setSelectionRange(from, to); }
      document.title = 'My controls · ' + title;
    } else if (ROUTE.view === 'changes') {
      v.innerHTML = K.changesHTML();
      document.title = 'What changed · ' + title;
    } else {
      var p = P.panel(ROUTE.view);
      v.innerHTML = V.panelHTML(p);
      document.title = p.title + ' · ' + title;
    }
    if (ROUTE.today) { history.replaceState(null, '', location.pathname + location.search + '#d' + ROUTE.day); }
    markCurrent();
    // motion (fallback when View Transitions aren't available)
    if (animate) {
      v.classList.remove('enter', 'enter-l', 'enter-r'); void v.offsetWidth;
      var dir = slideDir(prev, ROUTE);
      v.classList.add(dir ? 'enter-' + dir : 'enter');
    }
    RT.rendered = true;
    C.renderLive();
    reveal();
    if (RT.pendingJump) {
      var el = document.getElementById(RT.pendingJump); RT.pendingJump = null;
      if (el && el.closest('.party[hidden]')) { LS.set('party', 'all'); V.applyParty(); C.renderLive(); }
      V.openOptFold(el);
      if (el) { setTimeout(function () { el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }); }, 60); return; }
    }
    if (JP27.ready && !RT.quiet && (prev.view !== ROUTE.view || prev.day !== ROUTE.day)) window.scrollTo(0, 0);
  }
  /* nav state: Today = today's day view; Days = the trip overview or any other day; strip/rail = the day on screen */
  function markCurrent() {
    var ROUTE = RT.route, isToday = ROUTE.view === 'day' && ROUTE.day === defaultDay();
    function cur(a, on) { if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    $$('[data-view]').forEach(function (a) {
      var k = a.getAttribute('data-view');
      cur(a, k === 'today' ? isToday : k === 'trip' ? (ROUTE.view === 'trip' || (ROUTE.view === 'day' && !isToday))
        : k === 'more' ? /^(more|bookings|watch|prep|sources|mine|changes)$/.test(ROUTE.view) : k === ROUTE.view);
    });
    $$('#strip a, #rail a[data-day]').forEach(function (a) {
      var n = a.getAttribute('data-day');
      a.setAttribute('href', ROUTE.view === 'map' ? '#map-' + n : '#d' + n);
      cur(a, (ROUTE.view === 'day' || ROUTE.view === 'map') && +n === ROUTE.day);
    });
    var sc = $('#strip a[aria-current]');
    if (sc) requestAnimationFrame(function () {
      if (!sc.isConnected || !sc.hasAttribute('aria-current')) return;
      var s = $('#strip');
      s.scrollTo({ left: sc.offsetLeft - s.clientWidth / 2 + sc.clientWidth / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }
  function go(delta) {
    var view = RT.route.view;
    if (view !== 'day' && view !== 'map') return;
    var i = P.days.indexOf(RT.route.day) + delta;
    if (i >= 0 && i < P.days.length) location.hash = (view === 'map' ? '#map-' : '#d') + P.days[i];
  }
  /* brand / Today tab / ⌘K "Today": today's view, scrolled to the current or next stop */
  function goToday() {
    RT.lastDay = null; var st = N.state(), h = '#d' + defaultDay();
    if (st.phase === 'trip') RT.pendingJump = (st.cur || st.next || {}).uid || null;
    if (location.hash === h) { render(); if (!RT.pendingJump) window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); } else location.hash = h;
  }

  /* ---------------- reveal on scroll (cheap) ---------------- */
  var io = null;
  function reveal() {
    var els = $$('.rv');
    if (!JP27.ready || reduceMotion || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    // Measure together so adding the animation class can't force a layout per stop.
    var vh = innerHeight, visible = els.map(function (e) { return e.getBoundingClientRect().top < vh; });
    els.forEach(function (e, i) { if (visible[i]) e.classList.add('in'); else io.observe(e); });
  }

  /* ---------------- sheets (diet, You & alerts, weather): bottom sheets on phone, centred on desktop ---------------- */
  function showSheet(d) {
    $$('dialog.sheet[open]').forEach(function (other) {
      if (other === d) return;
      if (other.id === 'mesheet') T.sheet.open = null;
      other.close();
    });
    clearTimeout(d.closeTimer);
    d.classList.remove('closing');
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  }
  function closeSheet(d) {
    if (!d || !d.open || d.classList.contains('closing')) return;
    if (d.id === 'mesheet') T.sheet.open = null;
    if (reduceMotion) { d.close(); return; }
    // The close animation has no first frame, so it starts from these inline values: where the sheet is now, even mid-open or mid-drag.
    var cs = getComputedStyle(d), at = cs.transform, op = cs.opacity;
    d.style.transition = 'none'; d.style.transform = at; d.style.opacity = op;
    d.classList.add('closing');
    d.style.animation = '';
    d.closeTimer = setTimeout(function () { if (d.open) d.close(); }, 240);
  }
  /* #mesheet shows either "You & alerts" (kind 'me') or the weather list (kind 'wx') */
  function openInfo(kind) {
    var d = $('#mesheet'), WX = W.get(); T.sheet.open = kind;
    $('#me-h').textContent = kind === 'wx' ? 'Weather' + (WX.city ? ' · ' + WX.city : '') : 'You & alerts';
    d.classList.toggle('is-wx', kind === 'wx');
    T.paintSlot($('#me-b'), kind === 'wx' ? W.html(false) : C.liveSlot() + V.meLinks());
    if (kind === 'wx' && !WX.data && !WX.loading) W.load(true);
    showSheet(d);
  }
  /* "?" on a stop: what the place is, plus links (the stop name is the key into places.json "info") */
  function openStopInfo(k) {
    var d = $('#infosheet'), s = V.stopByKey(k), ticket = P.ticketSheets[k];
    if (!d || (!s && !ticket)) return;
    if (s && P.parent[k] && P.brief(P.parent[k]).transit) s = P.parent[k];
    V.sheetTitle($('#info-h'), ticket || s);
    $('#info-b').innerHTML = ticket ? V.ticketHTML(ticket) : V.infoHTML(s);
    d.querySelector('.sheet-in').scrollTop = 0;
    d.classList.add('is-mid'); // opens at the medium detent; scroll or pull up for the full card
    showSheet(d);
  }
  function openDiet(reason) {
    $('#diet-b').innerHTML = (reason ? '<p class="inf-act">' + esc(reason) + '</p>' : '') + V.dietHTML(); showSheet($('#dietsheet'));
  }
  /* Swipe-to-dismiss: from the handle / header any time, or from the content when it is scrolled to the top and the
     first move is downward (an upward first move scrolls as usual). Grabbing a sheet mid-animation takes it from where
     it is (interruptible). Release: > 90 px or a quick flick closes; otherwise it eases back. */
  function sheetDrag() {
    var y0 = 0, x0 = 0, dy = 0, base = 0, d = null, engaged = false, fromHead = false, lastY = 0, lastT = 0, vel = 0;
    function engage(y) {
      var m = getComputedStyle(d).transform, ty = 0;
      if (m && m !== 'none') { var p = m.match(/matrix(3d)?\(([^)]+)\)/); if (p) { var n = p[2].split(','); ty = parseFloat(n[p[1] ? 13 : 5]) || 0; } }
      base = Math.max(0, ty); d.style.animation = 'none'; d.style.transition = 'none'; d.style.transform = 'translateY(' + base + 'px)';
      engaged = true; y0 = y; lastY = y; lastT = Date.now(); vel = 0;
    }
    document.addEventListener('touchstart', function (e) {
      d = null; engaged = false;
      var dlg = e.target.closest && e.target.closest('dialog.sheet');
      if (!dlg || e.touches.length !== 1 || dlg.classList.contains('closing') || e.target.closest('input,textarea,select,.fig,.wx-d')) return;
      fromHead = !!e.target.closest('.grab, .sheet-h') && !e.target.closest('button');
      var sc = dlg.querySelector('.sheet-in');
      if (!fromHead && sc && sc.scrollTop > 0) return; // content is scrolled: let it scroll
      d = dlg; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dy = 0;
      if (fromHead) engage(y0);
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!d) return;
      var t = e.touches[0];
      if (!engaged) {
        var mx = t.clientX - x0, my = t.clientY - y0;
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        if (my > 0 && Math.abs(my) > Math.abs(mx)) engage(t.clientY); else { d = null; return; }
      }
      e.preventDefault(); // the sheet moves, not the content behind/inside it
      if (d.classList.contains('is-mid') && t.clientY - y0 < -24) { d.classList.remove('is-mid'); d.style.transform = ''; dy = 0; engaged = false; d = null; return; } // pull up: medium -> full
      dy = Math.max(0, base + t.clientY - y0);
      var now_ = Date.now(); if (now_ > lastT) { vel = (t.clientY - lastY) / (now_ - lastT); lastY = t.clientY; lastT = now_; }
      d.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    function end() {
      if (!d) return; var dd = d; d = null;
      if (!engaged) return; engaged = false;
      dd.style.transition = '';
      if (dy > 90 || (dy > 24 && vel > 0.5)) closeSheet(dd); else dd.style.transform = '';
    }
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
    // whichever way a sheet closes, the next open starts clean
    document.addEventListener('close', function (e) { var t = e.target; if (t && t.matches && t.matches('dialog.sheet')) { t.style.animation = ''; t.style.transition = ''; t.style.transform = ''; t.style.opacity = ''; t.classList.remove('closing', 'is-mid'); } }, true);
    // medium detent -> full as soon as the card's content is scrolled (Apple Maps)
    $$('dialog.sheet .sheet-in').forEach(function (sc) { sc.addEventListener('scroll', function () { var dl = sc.closest('dialog'); if (sc.scrollTop > 4 && dl.classList.contains('is-mid')) dl.classList.remove('is-mid'); }, { passive: true }); });
  }

  /* ---------------- swipe between days (phone): the page follows the finger a little, then springs to the next day ---------------- */
  function daySwipe() {
    var sx = 0, sy = 0, st = 0, ok = false, horiz = null, Vw = $('#view');
    Vw.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; ok = RT.route.view === 'day' && e.touches.length === 1 && !e.target.closest('.fig,.strip,.rail-d,input,label,.glance,select,textarea');
      sx = t.clientX; sy = t.clientY; st = Date.now(); horiz = null;
    }, { passive: true });
    Vw.addEventListener('touchmove', function (e) {
      if (!ok || reduceMotion) return; var t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (horiz === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) horiz = Math.abs(dx) > Math.abs(dy) * 1.4;
      if (!horiz) return;
      var i = P.days.indexOf(RT.route.day), edge = (dx > 0 && i === 0) || (dx < 0 && i === P.days.length - 1);
      Vw.style.transition = 'none'; Vw.style.transform = 'translate3d(' + (dx * (edge ? 0.12 : 0.3)) + 'px,0,0)';
    }, { passive: true });
    Vw.addEventListener('touchend', function (e) {
      if (!ok) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      var i = P.days.indexOf(RT.route.day) + (dx < 0 ? 1 : -1);
      var nav = Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - st < 800 && i >= 0 && i < P.days.length;
      // with View Transitions the page stays where the finger left it; the transition takes it from there
      if (nav && hasVT && !reduceMotion && horiz) { swipeHold = true; go(dx < 0 ? 1 : -1); return; }
      Vw.style.transition = ''; Vw.style.transform = '';
      if (nav) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    Vw.addEventListener('touchcancel', function () { Vw.style.transition = ''; Vw.style.transform = ''; }, { passive: true });
  }

  /* ---------------- tap-to-copy (booking references) ---------------- */
  /* Copy success: the chip itself turns green with a check and says "Copied", then reverts (tip 20). */
  function copiedMorph(b) {
    var k = b.querySelector('.ref-k'), lbl = b.getAttribute('data-label') || (k && k.textContent) || '';
    clearTimeout(b._cpT);
    if (!b.classList.contains('is-copied')) b.style.minWidth = b.offsetWidth + 'px'; // the chip never shrinks mid-morph
    b.classList.add('is-copied'); if (k) k.textContent = 'Copied';
    var sr = $('#sr-copy'); if (!sr) { sr = document.createElement('p'); sr.id = 'sr-copy'; sr.className = 'sr'; sr.setAttribute('aria-live', 'polite'); document.body.appendChild(sr); }
    sr.textContent = ''; setTimeout(function () { sr.textContent = 'Copied ' + lbl; }, 30);
    b._cpT = setTimeout(function () { b.classList.remove('is-copied'); if (k) k.textContent = lbl; b.style.minWidth = ''; }, 1400);
  }
  /* old iOS / no Clipboard API: a hidden textarea + execCommand; if even that fails, show the code in a toast */
  function legacyCopy(v, done) {
    try {
      var ta = document.createElement('textarea'); ta.value = v; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove();
      if (ok) done(); else T.toast(v);
    } catch (x) { T.toast(v); }
  }
  function onCopyClick(e) {
    var b = e.target.closest && e.target.closest('[data-copy]'); if (!b) return;
    e.preventDefault(); var v = b.getAttribute('data-copy'); // always the raw code from the data, never the chunked display
    var done = function () { copiedMorph(b); }, fail = function () { legacyCopy(v, done); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, fail); else fail();
  }

  /* ---------------- events ---------------- */
  var ACTIONS = { // data-act="…" buttons rendered by the views
    me: function () { openInfo('me'); },
    diet: function (a, e) { e.preventDefault(); openDiet(a.dataset.reason); },
    menu: function (a) {
      var stop = V.stopByKey(a.dataset.k), sheet = $('#menusheet'), body = $('#menu-b');
      if (!T.menus.id(stop)) return;
      $('#menu-h').textContent = stop.name;
      body.innerHTML = '<div role="status" aria-label="Loading menu">' +
        '<div class="sk-dish"><span class="sk sk-thumb"></span><span class="menu-item"><span class="sk"></span><span class="sk"></span></span></div>'.repeat(4) + '</div>';
      showSheet(sheet);
      sheet.querySelector('.sheet-in').scrollTop = 0;
      T.menus.load().then(function () {
        var menu = T.menus.get(stop);
        if (!menu) { body.textContent = 'Menu unavailable'; return; }
        $('#menu-h').textContent = menu.name;
        body.innerHTML = T.menus.html(menu);
      }, function () { body.textContent = 'Menu unavailable'; });
    },
    dish: function (a) {
      var expanded = a.getAttribute('aria-expanded') !== 'true';
      a.setAttribute('aria-expanded', expanded);
      a.closest('.menu-row,.fd-top').classList.toggle('expanded', expanded);
    },
    wxsheet: function () { openInfo('wx'); },
    info: function (a, e) { e.preventDefault(); e.stopPropagation(); openStopInfo(a.getAttribute('data-k')); },
    askbig: function (a) { var on = a.getAttribute('aria-pressed') !== 'true'; $$('.ask[aria-pressed="true"]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); a.setAttribute('aria-pressed', on ? 'true' : 'false'); if (on) { var d = a.closest('dialog'); if (d) d.classList.remove('is-mid'); } },
    geo: function (a) { C.askLocation(a); },
    later: function (a) { C.laterOpen = !a.parentNode.open; }, // keeps "Before that" open across the 30 s redraw
    bhere: function (a) { T.budget.checkIn(+a.getAttribute('data-day'), a.getAttribute('data-k'), 'arrive'); C.renderLive(); T.toast('Checked in · ' + T.reading.shortName(a.getAttribute('data-k'))); },
    bleave: function (a) { T.budget.checkIn(+a.getAttribute('data-day'), a.getAttribute('data-k'), 'leave'); C.renderLive(); T.toast('Left · ' + T.reading.shortName(a.getAttribute('data-k'))); },
    wx: function () { W.load(true); },
    mapfit: function () { if (T.mapview) T.mapview.fit(); },
    mapzin: function () { if (T.mapview && T.mapview.zoom) T.mapview.zoom(1); },
    mapzout: function () { if (T.mapview && T.mapview.zoom) T.mapview.zoom(-1); },
    foodtab: function (a) { location.hash = a.getAttribute('data-tab') === 'picks' ? 'picks' : 'food'; },
    foodwho: function (a) { T.food.setRater(a.getAttribute('data-who')); repaintFood(); },
    foodset: function (a) { rateFood(a.getAttribute('data-food'), +a.getAttribute('data-v')); },
    /* My controls (js/mine.js + js/control.js): marks, notes, requests, settings, backup. All on this phone only. */
    search: function () { openSearch(); },
    stopctl: function (a, e) { e.preventDefault(); e.stopPropagation(); openStopCtl(a.getAttribute('data-k')); },
    mark: function (a) {
      var s = ctlStop; if (!s) return;
      var v = a.getAttribute('data-v') || null;
      M.setMark(s._day, s.name, v); closeSheet($('#ctlsheet')); repaintInPlace();
      T.toast((v === 'done' ? 'Done' : v === 'skip' ? 'Skipped on this phone' : 'Back to planned') + ' · ' + R.shortName(s.name));
    },
    unmark: function (a) { M.setMark(+a.getAttribute('data-day'), a.getAttribute('data-name'), null); repaintInPlace(); },
    clearmarks: function (a) {
      if (a.getAttribute('data-armed') !== '1') { a.setAttribute('data-armed', '1'); a.textContent = 'Tap again to clear every mark'; return; }
      M.clearMarks(); repaintInPlace(); T.toast('Marks cleared');
    },
    savenote: function () {
      var s = ctlStop, t = $('#note-in'); if (!s || !t) return;
      M.setNote(s._day, s.name, t.value); closeSheet($('#ctlsheet')); repaintInPlace();
      T.toast(t.value.trim() ? 'Note saved on this phone' : 'Note removed');
    },
    addask: function (a) {
      var inSheet = !!a.closest('#ctlsheet'), t = $(inSheet ? '#ask-in' : '#ask-new'); if (!t || !t.value.trim()) { if (t) t.focus(); return; }
      var day = a.hasAttribute('data-day') ? +a.getAttribute('data-day') : null;
      M.addAsk(day, a.getAttribute('data-name') || '', t.value); delete drafts[draftKey(t)]; t.value = '';
      T.toast('Request saved · ' + M.asks().length + ' to send');
      if (inSheet) { if (ctlStop) $('#ctl-b').innerHTML = K.stopSheetHTML(ctlStop); } else repaintInPlace();
    },
    dropask: function (a) { M.dropAsk(a.getAttribute('data-id')); repaintInPlace(); },
    copyasks: function (a) { copyText(M.asksText(), a, 'Copied. Paste it to Claude'); },
    backup: function (a) { copyText(M.backup(), a, 'Backup copied. Keep it in Notes'); },
    restore: function (a) {
      var t = $('#bak-in'); if (!t || !t.value.trim()) return;
      if (!M.readBackup(t.value)) { T.toast('That isn’t a planner backup'); return; }
      if (a.getAttribute('data-armed') !== '1') { a.setAttribute('data-armed', '1'); a.textContent = 'Tap again to replace current data'; return; }
      var n = M.restore(t.value); delete drafts[draftKey(t)];
      applyPrefs(); A.setTheme(LS.get('theme', 'auto')); K.reindex(); repaintInPlace(); T.toast('Restored ' + n + (n === 1 ? ' item' : ' items'));
    },
    pref: function (a) {
      var k = a.getAttribute('data-k'), v = a.getAttribute('data-v');
      if (k === 'optView' || k === 'skipView') M.setPref(k, v);
      else if (k === 'hideUpd') { M.setPref('hideUpd', v === 'hide'); applyPrefs(); }
      else if (k === 'mapOpt') LS.set('mapOpt', v === 'on');
      else if (k === 'party') { LS.set('party', v); C.renderLive(); }
      else if (k === 'theme') { LS.set('theme', v); A.setTheme(v); }
      repaintInPlace();
    },
    chgsort: function (a) { K.chg.sort = a.getAttribute('data-v'); repaintInPlace(); },
    chgday: function (a) { K.chg.day = a.getAttribute('data-v'); repaintInPlace(); },
    foodcat: function (a) { T.food.setView('cat', a.getAttribute('data-cat')); repaintFood(); },
    foodreset: function () { T.food.setView('cat', ''); T.food.setView('show', 'all'); T.food.q = ''; repaintFood(); },
    foodclear: function (a) { rateFood(a.getAttribute('data-food'), null); var t = $('#food-' + a.getAttribute('data-food') + ' .fr-track'); if (t) t.focus(); }
  };
  /* Re-draw the view on screen after a change on this phone. Same route: the scroll position, the open Details and
     the place of the stop whose ••• sheet was used all stay. A Details is known by its nearest id and its order there. */
  function eachDetails(fn) {
    var n = {};
    $$('#view details').forEach(function (d) { var id = d.closest('[id]').id; n[id] = (n[id] || 0) + 1; fn(d, id + '|' + n[id]); });
  }
  function ctlTop() { // offsets, not a rect: the reveal animation's transform doesn't count
    var el = ctlStop && document.getElementById(ctlStop._uid), y = 0; if (!el || !el.offsetParent) return null;
    for (; el; el = el.offsetParent) y += el.offsetTop;
    return y;
  }
  function repaintInPlace() {
    var y = window.scrollY, top = ctlTop(), open = {}, after;
    eachDetails(function (d, k) { if (d.open) open[k] = 1; });
    RT.quiet = true; render(); RT.quiet = false;
    eachDetails(function (d, k) { if (open[k]) d.open = true; });
    after = ctlTop();
    window.scrollTo(0, top !== null && after !== null ? y + after - top : y);
  }
  function applyPrefs() { document.documentElement.classList.toggle('hide-upd', !!M.pref('hideUpd')); }
  var ctlStop = null; // the stop the ••• sheet is open on
  /* Typed text survives a redraw or a closed sheet. My note is saved as it is typed; a request or a pasted backup
     waits here, under its own box and stop, until its button is tapped. */
  var drafts = {}, noteStale = false; // noteStale: the page behind the sheet doesn't show the typed note yet
  function draftKey(t) { return t.id === 'ask-in' ? (ctlStop ? 'ask-in|' + M.key(ctlStop._day, ctlStop.name) : '') : t.id === 'ask-new' || t.id === 'bak-in' ? t.id : ''; }
  function keepTyped(e) {
    var t = e.target, k = draftKey(t);
    if (k) drafts[k] = t.value;
    if (t.id === 'note-in' && ctlStop) { M.setNote(ctlStop._day, ctlStop.name, t.value); noteStale = true; }
  }
  function fillDrafts() {
    ['ask-in', 'ask-new', 'bak-in'].forEach(function (id) { var t = document.getElementById(id), v = t && drafts[draftKey(t)]; if (v && t.value !== v) t.value = v; });
  }
  function openStopCtl(k) {
    var d = $('#ctlsheet'), s = V.stopByKey(k); if (!d || !s) return;
    ctlStop = s; d.classList.remove('is-srch');
    V.sheetTitle($('#ctl-h'), s);
    $('#ctl-b').innerHTML = K.stopSheetHTML(s); fillDrafts();
    d.querySelector('.sheet-in').scrollTop = 0;
    showSheet(d);
  }
  function openSearch() {
    var d = $('#ctlsheet'); if (!d) return;
    ctlStop = null; d.classList.add('is-srch');
    $('#ctl-h').textContent = 'Search';
    $('#ctl-b').innerHTML = '<input type="search" id="srch-in" class="ctl-in" placeholder="Stop, place, note or booking ref" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Search the plan" aria-controls="srch-r"><div id="srch-r" aria-live="polite">' + K.searchResults('') + '</div>';
    var inp = $('#srch-in');
    inp.addEventListener('input', function () { $('#srch-r').innerHTML = K.searchResults(inp.value); });
    showSheet(d);
    setTimeout(function () { inp.focus(); }, 60);
  }
  A.openSearch = openSearch;
  function copyText(v, btn, msg) {
    if (!v) return;
    var done = function () { T.toast(msg); }, fail = function () { legacyCopy(v, done); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, fail); else fail();
  }
  /* ---------------- Food view (#food): re-draw in place (keeps the scroll), rate, drag the sliders ---------------- */
  function repaintFood() { if (RT.route.view === 'food') { $('#view').innerHTML = T.food.html(); reveal(); } }
  /* Sort / Show selects redraw the view; typing in the search box redraws only the cards, so the box keeps focus */
  function foodPref(t) { T.food.setView(t.getAttribute('data-foodpref'), t.value); repaintFood(); }
  function foodSearch(e) {
    var t = e.target; if (!t.hasAttribute || !t.hasAttribute('data-foodq')) return;
    T.food.q = t.value; var r = $('#fd-results'); if (r) r.innerHTML = T.food.listHTML();
  }
  function rateFood(id, v) { T.food.set(T.food.rater(), id, v); T.food.paintCard(id); }
  /* Slider: a tap jumps to the nearest stop; a sideways drag follows the finger. A vertical move is left to the
     page (touch-action: pan-y), so scrolling past a card never rates it. Arrow keys / Home / End for keyboards. */
  function foodSliders() {
    var tr = null, id = null, x0 = 0, y0 = 0, dragging = false;
    function stopAt(x) { var r = tr.getBoundingClientRect(), pad = 22, f = (x - r.left - pad) / Math.max(1, r.width - 2 * pad); return Math.max(0, Math.min(3, Math.round(f * 3))); }
    function setFrom(x) { var v = stopAt(x); if (T.food.get(T.food.rater(), id) !== v) rateFood(id, v); }
    document.addEventListener('pointerdown', function (e) {
      var t = e.target.closest && e.target.closest('.fr-track'); if (!t || (e.pointerType === 'mouse' && e.button !== 0)) return;
      tr = t; id = t.getAttribute('data-food'); x0 = e.clientX; y0 = e.clientY; dragging = false;
      if (e.pointerType === 'mouse') { dragging = true; t.classList.add('is-drag'); setFrom(e.clientX); }
      try { t.setPointerCapture(e.pointerId); } catch (x) {}
    });
    document.addEventListener('pointermove', function (e) {
      if (!tr) return;
      if (!dragging) { var dx = e.clientX - x0, dy = e.clientY - y0; if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { dragging = true; tr.classList.add('is-drag'); } else return; }
      setFrom(e.clientX);
    });
    function end(e, cancel) {
      if (!tr) return;
      if (!cancel && !dragging && Math.abs(e.clientX - x0) < 10 && Math.abs(e.clientY - y0) < 10) setFrom(e.clientX); // tap
      tr.classList.remove('is-drag'); tr = null; dragging = false;
    }
    document.addEventListener('pointerup', function (e) { end(e, false); });
    document.addEventListener('pointercancel', function (e) { end(e, true); });
    document.addEventListener('keydown', function (e) {
      var t = e.target.closest && e.target.closest('.fr-track'); if (!t) return;
      var fid = t.getAttribute('data-food'), v = T.food.get(T.food.rater(), fid), k = e.key;
      var nv = k === 'ArrowLeft' || k === 'ArrowDown' ? (v === null ? 0 : Math.max(0, v - 1)) : k === 'ArrowRight' || k === 'ArrowUp' ? (v === null ? 0 : Math.min(3, v + 1)) : k === 'Home' ? 0 : k === 'End' ? 3 : k === 'Delete' || k === 'Backspace' ? null : undefined;
      if (nv === undefined) return;
      e.preventDefault(); e.stopPropagation(); rateFood(fid, nv);
    }, true);
  }
  function onClick(e) {
    var a = e.target.closest('[data-act],[data-jump],[data-show],[data-close]');
    if (!a) return;
    if (a.hasAttribute('data-jump') && a.getAttribute('data-jump')) { // links to a stop: scroll to it after the route renders
      RT.pendingJump = a.getAttribute('data-jump');
      var inSheet = a.closest('dialog.sheet'); if (inSheet) closeSheet(inSheet); // search results, the stop sheet's links
      if (location.hash === a.getAttribute('href')) { e.preventDefault(); render(); }
      return;
    }
    if (a.hasAttribute('data-show')) { LS.set('party', a.getAttribute('data-show')); V.applyParty(); C.renderLive(); if (RT.route.view === 'map' && T.mapview) T.mapview.show(RT.route.day); return; }
    if (a.hasAttribute('data-close')) { closeSheet(a.closest('dialog')); return; }
    var f = ACTIONS[a.getAttribute('data-act')]; if (f) f(a, e);
  }
  /* my own checklists: quick checks (jp27.qc) and bookings (jp27.bk) */
  function toggleKey(store, key, on) { var m = LS.get(store, {}); if (on) m[key] = 1; else delete m[key]; LS.set(store, m); }
  function onChange(e) {
    var t = e.target;
    if (t.hasAttribute('data-qc')) toggleKey('qc', t.getAttribute('data-qc'), t.checked);
    if (t.hasAttribute('data-foodpref')) foodPref(t);
    if (t.hasAttribute('data-bk')) { toggleKey('bk', t.getAttribute('data-bk'), t.checked); t.closest('.bk').classList.toggle('is-done', t.checked); C.renderLive(); }
  }
  function onKey(e) {
    if ($('dialog[open]:not(#cmdk)')) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K') && cmdOK()) { e.preventDefault(); var c = $('#cmdk'); if (c && c.open) c.close(); else openCmd(); return; }
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1);
  }
  /* theme: auto → light → dark (jp27.theme; index.html applies it before first paint) */
  function themeButton() {
    var tb = $('#themebtn'), modes = ['auto', 'light', 'dark'];
    var setTheme = A.setTheme = function (m) {
      if (m === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', m);
      tb.setAttribute('aria-label', 'Appearance: ' + m + '. Tap to change'); tb.title = 'Appearance: ' + m; tb.setAttribute('data-mode', m);
      $$('meta[name="theme-color"]').forEach(function (x) {
        var dark = m === 'auto' ? /dark/.test(x.getAttribute('media') || '') : m === 'dark';
        x.setAttribute('content', dark ? '#15110E' : '#FBF7F1');
      });
    };
    setTheme(LS.get('theme', 'auto'));
    tb.addEventListener('click', function () { var m = modes[(modes.indexOf(LS.get('theme', 'auto')) + 1) % 3]; LS.set('theme', m); setTheme(m); T.toast('Appearance: ' + { auto: 'Automatic', light: 'Light', dark: 'Dark' }[m]); });
  }
  function bind() {
    window.addEventListener('hashchange', render);
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', foodSearch);
    document.addEventListener('input', keepTyped);
    // closed without Save note: show the typed note on its card (a jump to another stop is about to draw the page anyway)
    $('#ctlsheet').addEventListener('close', function () { if (noteStale && !RT.pendingJump) repaintInPlace(); });
    document.addEventListener('keydown', onKey);
    daySwipe();
    foodSliders();
    $('#dietbtn').addEventListener('click', function () { openDiet(); });
    $('#mebtn').addEventListener('click', function () { openInfo('me'); });
    $('#srchbtn').addEventListener('click', openSearch);
    applyPrefs();
    document.addEventListener('click', onCopyClick);
    document.addEventListener('click', function (e) { if (e.target.matches && e.target.matches('dialog.sheet')) closeSheet(e.target); }); // backdrop tap
    document.addEventListener('cancel', function (e) { if (e.target.matches && e.target.matches('dialog.sheet')) { e.preventDefault(); closeSheet(e.target); } }, true);
    sheetDrag();
    themeButton();
    // "#main" is not a route: move the focus, leave the page and its address alone
    $('.skip').addEventListener('click', function (e) { e.preventDefault(); $('#main').focus(); });
    $('#brand').addEventListener('click', function (e) { e.preventDefault(); goToday(); });
    // tab bar: tapping "Today" again while on a day jumps back to today (like re-tapping an iOS tab)
    $$('[data-view="today"]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); goToday(); }); });
    window.addEventListener('hashchange', function () { $$('dialog.sheet[open]').forEach(function (d) { closeSheet(d); }); });
    // "Today's Plan B" (More → If something goes wrong): open the day's Plan B section once the day has rendered
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-planb]'); if (!a) return;
      var n = a.getAttribute('data-planb'), tries = 0;
      (function open() { var el = document.getElementById('planb-' + n); if (el) { el.open = true; el.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }); } else if (++tries < 20) setTimeout(open, 100); })();
    });
    var nbRaf = 0;
    window.addEventListener('scroll', function () { if (!nbRaf) nbRaf = requestAnimationFrame(function () { nbRaf = 0; C.nextBarVis(); }); }, { passive: true });
    // network status: one quiet pill, never a blocking banner
    function net() { $('#net').hidden = navigator.onLine; document.documentElement.classList.toggle('is-offline', !navigator.onLine); }
    window.addEventListener('offline', net); window.addEventListener('online', net); net();
    window.addEventListener('online', function () { if (W.get().city) W.load(); });
  }

  /* ---------------- command menu (desktop, Cmd/Ctrl+K): jump to a view or a day; no search beyond this list ---------------- */
  function cmdItems() {
    var out = [['', 'Today', '#today'], ['', 'Days · the trip at a glance', '#trip'], ['', 'Route map', '#map'], ['', 'Food · rate and picks', '#food']];
    P.trip.panels.forEach(function (p) { out.push(['', p.title, '#' + p.id]); });
    P.days.forEach(function (n) { var d = P.day(n); out.push([P.dayLabel(d), d.title, '#d' + n]); });
    return out;
  }
  function cmdOK() { return matchMedia('(min-width: 760px) and (hover: hover) and (pointer: fine)').matches; }
  function openCmd() {
    if (!P.trip || !cmdOK() || $('dialog[open]')) return;
    var dlg = $('#cmdk');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'cmdk'; dlg.className = 'cmdk'; dlg.setAttribute('aria-label', 'Jump to');
      dlg.innerHTML = '<input type="text" id="cmdk-i" placeholder="Jump to a day or view…" autocomplete="off" spellcheck="false" aria-controls="cmdk-l" aria-label="Jump to"><ul id="cmdk-l" role="listbox"></ul>';
      document.body.appendChild(dlg);
      var inp = $('#cmdk-i', dlg), list = $('#cmdk-l', dlg), sel = 0;
      var draw = function () {
        var q = inp.value.trim().toLowerCase(), items = cmdItems().filter(function (x) { return !q || (x[0] + ' ' + x[1]).toLowerCase().indexOf(q) >= 0; });
        sel = Math.min(sel, Math.max(0, items.length - 1));
        list.innerHTML = items.length ? items.map(function (x, i) { return '<li><a href="' + x[2] + '" role="option" aria-selected="' + (i === sel) + '">' + (x[0] ? '<span class="cm-k">' + esc(x[0]) + '</span>' : '') + '<span>' + esc(x[1]) + '</span></a></li>'; }).join('') : '<li class="cm-none">No match</li>';
        var on = $('[aria-selected="true"]', list); if (on) on.scrollIntoView({ block: 'nearest' });
      };
      dlg._draw = function () { sel = 0; draw(); };
      inp.addEventListener('input', function () { sel = 0; draw(); });
      inp.addEventListener('keydown', function (e) {
        var n = $$('a', list).length;
        if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(n - 1, sel + 1); draw(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
        else if (e.key === 'Enter') { e.preventDefault(); var a = $('[aria-selected="true"]', list); if (a) a.click(); }
      });
      list.addEventListener('click', function (e) {
        var a = e.target.closest('a'); if (!a) return;
        e.preventDefault(); dlg.close();
        if (a.getAttribute('href') === '#today') goToday(); else location.hash = a.getAttribute('href');
      });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    }
    $('#cmdk-i').value = ''; dlg._draw();
    if (!dlg.open) dlg.showModal();
    $('#cmdk-i').focus();
  }

  /* ---------------- passcode gate (client-side only — NOT security) ---------------- */
  function sha256(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    });
  }
  function gate() {
    var pc = CFG.passcode || {};
    if (!pc.enabled || !pc.sha256) return Promise.resolve();
    if (LS.get('gate', '') === pc.sha256) return Promise.resolve();
    return new Promise(function (res) {
      var g = $('#gate'); g.hidden = false; $('#gate-i').focus();
      $('#gate-f').addEventListener('submit', function (e) {
        e.preventDefault();
        sha256($('#gate-i').value).then(function (h) {
          if (h === pc.sha256) { LS.set('gate', h); g.hidden = true; res(); } else $('#gate-e').textContent = 'That’s not it.';
        });
      });
    });
  }

  /* printing: folded optional stops print as full cards */
  window.addEventListener('beforeprint', function () { $$('#view details.opt-fold').forEach(function (d) { d.open = true; }); });

  /* QA (?qa=1): report horizontal overflow + override hits into <pre id="qa"> for headless checks */
  function qaReport() {
    var Wd = document.documentElement.clientWidth, bad = [];
    $('#view').classList.remove('enter', 'enter-l', 'enter-r');
    $$('#view details').forEach(function (d) { d.open = true; });
    $$('.party').forEach(function (p) { p.hidden = false; });
    $$('body *').forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width && (r.right > Wd + 1 || r.left < -1) && !e.closest('.strip,.fig,dialog,.skip,.rail,.side')) bad.push(e.tagName + '.' + e.className + ' ' + Math.round(r.left) + '/' + Math.round(r.right));
    });
    var pre = document.createElement('pre'); pre.id = 'qa'; pre.hidden = true;
    pre.textContent = JSON.stringify({ width: Wd, scrollWidth: document.documentElement.scrollWidth, overflow: bad.slice(0, 20), overrides: P.trip._overrideReport, state: N.state().phase, sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller) });
    document.body.appendChild(pre);
    if (window.parent !== window) window.parent.postMessage(pre.textContent, '*');
  }

  /* ---------------- plan intake ----------------
     Two adapters feed the same Plan.set(): static data/*.json (fetched here, refreshed by the service worker's
     stale-while-revalidate) and app-shell mode, where js/live.js hands over the Firestore copy via JP27.provideData(). */
  function read(url) {
    var link = document.querySelector('link[rel=preload][href="' + url + '"]');
    var pending = link && link.initialJSON;
    if (!pending) return T.getJSON(url);
    delete link.initialJSON; // future SW updates must read the new response
    return pending;
  }
  function loadStatic() {
    return Promise.all([read('data/trip.json'), read('data/overrides.json').catch(function () { return { overrides: [] }; }), read('data/places.json').catch(function () { return {}; })]);
  }
  function fromPayload(d) { return [d.trip, d.overrides || [], d.places || {}]; }
  function exposeTrip() { window.__trip = { trip: P.trip, state: N.state, overrides: function () { return P.trip._overrideReport; } }; }
  /* a new plan while the app is running: re-render quietly, keep an open diet sheet current, toast if it changed */
  function ingest(r, opts) {
    opts = opts || {};
    P.set(r[0], r[1], r[2]);
    V.prepareLegs();
    K.reindex();
    if (!window.JP27.ready) return;
    // the open ••• sheet stays on its stop: uids are positions, so find the stop again by day and name
    if (ctlStop) ctlStop = ((P.stops[ctlStop._day] || []).filter(function (x) { return x.stop.name === ctlStop.name; })[0] || { stop: ctlStop }).stop;
    RT.quiet = true; A.buildNav(); render(); RT.quiet = false;
    var srch = $('#srch-in');
    if (srch && $('#ctlsheet').open) $('#srch-r').innerHTML = K.searchResults(srch.value);
    var sheet = $('#dietsheet');
    if (sheet && (sheet.open || sheet.hasAttribute('open'))) $('#diet-b').innerHTML = V.dietHTML();
    if (opts.updated) T.toast('Plan updated');
    exposeTrip();
  }

  /* ---------------- stale-while-revalidate (static data mode) ----------------
     sw.js serves data/*.json from cache at once and refreshes it in the background; when a newer body lands it posts
     {type:'jp27-data'}. Re-read the three files (now fresh in the cache) and re-render only if the plan really changed. */
  var DATA_FP = null, swrBusy = false;
  function dataFp(r) { try { return JSON.stringify(r); } catch (e) { return null; } }
  function revalidateData() {
    if (CFG.dataSource === 'firestore' || !window.JP27.ready || swrBusy) return;
    swrBusy = true;
    loadStatic().then(function (r) {
      var fp = dataFp(r);
      if (fp && DATA_FP && fp !== DATA_FP) { DATA_FP = fp; ingest(r, { updated: true }); }
    }).catch(function () {}).then(function () { swrBusy = false; });
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'jp27-data') { clearTimeout(revalidateData._t); revalidateData._t = setTimeout(revalidateData, 400); }
  });

  /* ---------------- public interface for js/live.js ----------------
     provideData(d, opts): d = {trip, overrides, places, …}. Before boot: parked in _pending. App-shell boot waiting for
     a plan: also hands it to the waiter. After boot: ingested (re-render, "Plan updated" toast when opts.updated). */
  var JP27 = window.JP27 = { renderLive: function () { if (P.trip) C.renderLive(); }, now: now, ls: LS, state: function () { return P.trip ? N.state() : null }, ready: false };
  /* Food ratings sync (js/live.js): live.js sets JP27.food.onLocal to hear edits and calls applyRemote(who, map)
     with the linked phones' copy; the Food view repaints only the cards that changed. */
  JP27.food = {
    ratings: function (who) { return T.food.ratings(who); },
    dirty: function (who) { return T.food.dirty(who); },
    clean: function (who, sent) { T.food.clean(who, sent); },
    set onLocal(cb) { T.food.onLocal = cb; },
    synced: function () { repaintFood(); },
    applyRemote: function (who, map) {
      var changed = T.food.replace(who, map);
      if (changed.length && RT.route.view === 'food') {
        if (T.food.tab === 'picks') repaintFood();
        else if (T.food.rater() === who) changed.forEach(function (id) { T.food.paintCard(id); });
      }
      return changed.length;
    }
  };
  var waiter = null;
  /* What's on screen, as a key-order-independent fingerprint of [trip, overrides, places]. A re-delivery of the
     same plan (the saved copy again, or the server answering with what we already have) is not re-rendered. */
  var SHOWN = null, SHOWN_FP = null; // SHOWN: the payload on screen; its fingerprint is taken lazily (not on the boot path)
  function planFp(r) {
    try { return JSON.stringify(r, function (k, v) { if (!v || typeof v !== 'object' || Array.isArray(v)) return v; var o = {}; Object.keys(v).sort().forEach(function (x) { o[x] = v[x]; }); return o; }); }
    catch (e) { return null; }
  }
  function take(d, opts) {
    var r = fromPayload(d), fp = planFp(r);
    if (SHOWN && SHOWN_FP === null) SHOWN_FP = planFp(SHOWN);
    if (!opts.updated && fp && fp === SHOWN_FP) return;
    SHOWN = r; SHOWN_FP = fp; ingest(r, opts);
  }
  JP27.provideData = function (d, opts) {
    JP27._pending = { d: d, opts: opts || {} };
    if (JP27.ready) take(d, opts || {});
    else if (waiter) waiter(fromPayload(d));
  };
  /* The plan this phone saved last time (js/live.js keeps it in jp27.tripCache and hands the same copy over
     once it starts). Reading it here lets a cold launch go skeleton → plan without the waiting screen. */
  function savedPlan() {
    var c = LS.get('tripCache', null);
    return c && c.trip && Array.isArray(c.trip.days) ? fromPayload(c) : null;
  }
  /* App-shell mode (CFG.dataSource === 'firestore'): the public site carries no itinerary; js/live.js
     fetches it from Firestore after this phone is linked and hands it over via JP27.provideData(). */
  function shellPlan() {
    if (JP27._pending) return Promise.resolve(fromPayload(JP27._pending.d));
    var saved = savedPlan();
    if (saved) return Promise.resolve(saved);
    $('#view').innerHTML = '<div class="shell-wait" hidden><span class="sun big" aria-hidden="true"></span><h1>Japan 2027</h1><p class="shell-sub">Nic &amp; Elly · 9–21 January</p><div class="live-slot" id="shell-slot"></div></div>';
    document.body.classList.add('v-shell');
    return new Promise(function (res) {
      waiter = res;
      if (window.JP27_LIVE && window.JP27_LIVE.refresh) window.JP27_LIVE.refresh();
    });
  }
  function mockBar() { $('#mockbar').textContent = 'Mock clock · ' + T.fmtDayJST(now()) + ' · ' + T.fmtJST(now()) + ' JST'; }

  /* ---------------- boot ---------------- */
  function endLoading() {
    // The skeleton fills the whole column, including the future Now slot. Remove it
    // before adding either screen so it never moves below a newly rendered card.
    var el = $('#loading-plan');
    if (el) el.remove();
  }
  function start(r) {
    document.body.classList.remove('v-shell');
    if (CFG.dataSource !== 'firestore') DATA_FP = dataFp(r);
    SHOWN = r; SHOWN_FP = null;
    P.set(r[0], r[1], r[2]);
    V.prepareLegs();
    endLoading();
    $('#dietbtn').style.visibility = ''; // reserve the header space through first paint
    document.body.classList.add('has-plan');
    A.buildNav(); bind(); render();
    if (W.wanted()) W.load(); else W.render();
    function tick() {
      if (document.hidden) return;
      if (T.MOCK) mockBar();
      C.renderLive();
      W.refresh();
    }
    setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    if (/[?&]qa=1/.test(location.search)) setTimeout(qaReport, 1200);
    JP27.ready = true; waiter = null;
    if (JP27._pending) take(JP27._pending.d, JP27._pending.opts || {});
    document.dispatchEvent(new Event('jp27:ready'));
    exposeTrip();
  }
  function failed(e) {
    endLoading();
    $('#view').innerHTML = '<div class="empty"><span class="sun big" aria-hidden="true"></span><h2>Couldn’t load the plan</h2><p>' + (navigator.onLine ? 'Something went wrong — try again.' : 'You’re offline and this device hasn’t saved the plan yet. Open it once with internet.') + '</p><button class="btn btn-p" onclick="location.reload()">Try again</button><p class="fine">' + esc(e.message) + '</p></div>';
  }
  function serviceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        // a Home Screen app can stay "open" for days: look for a new version whenever it comes back
        document.addEventListener('visibilitychange', function () { if (!document.hidden && navigator.onLine) reg.update().catch(function () {}); });
      }).catch(function () {});
    });
    // A new version took over. Reload only when it can't interrupt anything: right after launch, or the next
    // time the app comes back to the foreground. The first install has nothing stale (and reloading then
    // used to drop a tapped setup link).
    var swOnce = false, hadController = !!navigator.serviceWorker.controller, t0 = Date.now();
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (swOnce || !hadController) return; swOnce = true;
      var busy = function () { return document.querySelector('dialog[open]') || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)); };
      if (Date.now() - t0 < 8000 && !busy()) { location.reload(); return; }
      document.addEventListener('visibilitychange', function () { if (!document.hidden && !busy()) location.reload(); });
    });
  }
  function boot() {
    if (T.IS_IOS) document.documentElement.classList.add('ios');
    if (T.MOCK) { $('#mockbar').hidden = false; mockBar(); }
    gate().then(function () {
      return CFG.dataSource === 'firestore' ? shellPlan() : loadStatic();
    }).then(start).catch(failed);
    serviceWorker();
  }
  boot();
})(window.TripApp);
