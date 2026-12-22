/* Japan 2027 · Nic & Elly — static trip app. No framework, no build step.
   Classic scripts sharing one namespace (window.TripApp), loaded with `defer` in this order:
   core → plan → mine → reading → now → weather → views → nowcard → maproute → budget → mapview → food → control → app (see CLAUDE.md, docs/adr/0004).
   core: DOM + storage helpers, the Japan-time clock, icons, toast. */
(function (T) {
  'use strict';
  T.CFG = window.APP_CONFIG || {};
  T.$ = function (s, r) { return (r || document).querySelector(s); };
  T.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  /* Keep controls, focus and disclosure state intact on an unchanged clock tick.
     Remember the source, since the browser normalizes markup and the weather slots fill later. */
  var slotHTML = new WeakMap();
  T.paintSlot = function (el, html) {
    if (!el || slotHTML.get(el) === html) return;
    var focused = el.contains(document.activeElement) ? document.activeElement : null;
    el.innerHTML = html;
    slotHTML.set(el, html);
    if (focused) {
      var match = T.$$('a, button, summary', el).find(function (n) {
        return n.isEqualNode(focused);
      });
      if (match) match.focus({ preventScroll: true });
    }
  };
  /* The only storage seam: every key is "jp27." + k, JSON-encoded. */
  T.LS = {
    get: function (k, d) { try { var v = localStorage.getItem('jp27.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('jp27.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  T.reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  T.IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || touchMac;
  T.IS_APPLE = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || touchMac; // Apple Maps vs Google Maps
  /* Router state shared by the renderers (owned by js/app.js). */
  T.router = { route: { view: 'day', day: 9 }, lastDay: null, rendered: false, quiet: false, pendingJump: null };
  T.sheet = { open: null }; // which content the shared #mesheet shows: 'me' | 'wx' | null

  /* ---------------- time (always Asia/Tokyo; Japan has no DST → fixed +09:00) ---------------- */
  var MOCK = null;
  (function () {
    var q = new URLSearchParams(location.search).get('now');
    if (q) { var t = Date.parse(q.replace(' ', '+')); if (!isNaN(t)) MOCK = { base: t, at: Date.now() }; }
  })();
  T.MOCK = MOCK;
  var now = T.now = function () { return MOCK ? MOCK.base + (Date.now() - MOCK.at) : Date.now(); };
  var JST = 9 * 3600e3;
  var jst = T.jst = function (ms) { var d = new Date(ms + JST); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
  T.jstAt = function (day, mins) { return Date.UTC(2027, 0, day, 0, mins) - JST; };
  T.fmtJST = function (ms) {
    var j = jst(ms), h = j.h % 12 || 12;
    return h + ':' + String(j.mi).padStart(2, '0') + ' ' + (j.h < 12 ? 'AM' : 'PM');
  };
  T.parseClock = function (s) {
    if (!s || /^(by|until)\b/i.test(s)) return null; // "By 7:00 PM" / "Until 7:45 PM" are limits, not start times
    var m = /(\d{1,2}):(\d{2})\s*(?:[–-]\s*\d{1,2}:\d{2}\s*)?(AM|PM)/.exec(s);
    if (!m) return null;
    var h = (+m[1]) % 12 + (m[3] === 'PM' ? 12 : 0);
    return h * 60 + (+m[2]);
  };
  T.until = function (ms) {
    var min = Math.round((ms - now()) / 60000);
    if (min <= 0) return 'now';
    if (min < 60) return 'in ' + min + ' min';
    var h = Math.floor(min / 60), mm = min % 60;
    if (h < 24) return 'in ' + h + ' h' + (mm && h < 5 ? ' ' + mm + ' min' : '');
    var d = Math.floor(h / 24), hh = h % 24;
    return 'in ' + d + (d === 1 ? ' day' : ' days') + (d < 3 && hh ? ' ' + hh + ' h' : '');
  };
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var fmtDayJST = T.fmtDayJST = function (ms) { var j = jst(ms), wd = new Date(Date.UTC(j.y, j.m - 1, j.d)).getUTCDay(); return WD[wd] + ' ' + j.d + ' ' + MON[j.m - 1]; };
  /* "Today" / "Tomorrow" / "Sat 16 Jan", always by the Japan calendar */
  T.dayWord = function (ms) {
    var a = jst(now()), b = jst(ms), da = Date.UTC(a.y, a.m - 1, a.d), db = Date.UTC(b.y, b.m - 1, b.d), n = Math.round((db - da) / 864e5);
    return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : fmtDayJST(ms);
  };

  /* ---------------- markup atoms ---------------- */
  T.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* The one icon set (design rule 4: no emoji as UI icons). Tiny stroke icons, own drawings, currentColor. */
  var CLOUD = 'a4.5 4.5 0 0 1 .6-8.9 5.5 5.5 0 0 1 10.6 1.6 3.7 3.7 0 0 1-.7 7.3z', DOT = '" r=".9" fill="currentColor" stroke="none"/>';
  var SVG = {
    bus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 7h14M5 13h14M7 18v3m10-3v3M3 8v3m18-3v3"/><circle cx="8" cy="15.5' + DOT + '<circle cx="16" cy="15.5' + DOT,
    taxi: '<path d="M4 11l2-5h12l2 5v7H4zM4 11h16M6 18v2m12-2v2M10 6V3h4v3M7 14.5h1m8 0h1"/>',
    walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M13 8.5l-3.2 3.3 1.2 4.2-2.2 5M13 8.5l2.8 3.2 3.2.8M11 16l3.2 2 .8 3.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="8' + DOT,
    help: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M6 6l3.5 3.5M14.5 14.5L18 18M18 6l-3.5 3.5M9.5 14.5L6 18"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l3 3 5-6"/>',
    yen: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 7.5l3.5 5 3.5-5M12 12.5V17M9 12.5h6M9 15h6"/>',
    food: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 4v3M12 3v4M15 4v3"/>',
    ticket: '<path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h14a1.5 1.5 0 0 1 1.5 1.5v1.8a1.8 1.8 0 0 0 0 3.4v1.8A1.5 1.5 0 0 1 19 17H5a1.5 1.5 0 0 1-1.5-1.5v-1.8a1.8 1.8 0 0 0 0-3.4z"/><path d="M14 7.5v9" stroke-dasharray="1.5 2.5"/>',
    cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12' + DOT,
    swap: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
    door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M3.5 21h17"/><circle cx="14.5" cy="12.5' + DOT,
    train: '<rect x="5.5" y="3.5" width="13" height="13.5" rx="3"/><path d="M5.5 11h13M8.5 20.5L10 17M15.5 20.5L14 17"/><circle cx="9" cy="14' + DOT + '<circle cx="15" cy="14' + DOT,
    chat: '<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11L6.5 20v-3.5a2 2 0 0 1-2-2z"/>',
    map: '<path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
    book: '<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H18"/>',
    bag: '<rect x="5" y="7.5" width="14" height="12" rx="2"/><path d="M9.5 7.5V5A1.5 1.5 0 0 1 11 3.5h2A1.5 1.5 0 0 1 14.5 5v2.5M9 11v5M15 11v5"/>',
    gear: '<circle cx="12" cy="12" r="2.8"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    plane: '<path d="M12 3c.9 0 1.5 1 1.5 2.5V9l7 4.5v2l-7-2.2V18l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4.7l-7 2.2v-2l7-4.5V5.5C10.5 4 11.1 3 12 3z"/>',
    bed: '<path d="M3.5 18.5V6M3.5 14.5h17v4M20.5 14.5V12A2.5 2.5 0 0 0 18 9.5h-7v5"/><circle cx="7.2" cy="11" r="1.7"/>',
    sight: '<path d="M4 20.5h16M5.5 17.5h13M7 17.5v-7M12 17.5v-7M17 17.5v-7M4.5 10.5h15L12 4z"/>',
    spark: '<path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9-1.9 5.6-1.9-5.6L4.5 11l5.6-1.9z"/>',
    cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5V6M12 3.5V6"/>',
    shop: '<path d="M5.5 8h13l1 12.5h-15z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    note: '<path d="M5 4.5h10l4 4v11H5z"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    cloud: '<path d="M7 18' + CLOUD + '"/>',
    cloudsun: '<circle cx="8" cy="7.5" r="2.6"/><path d="M8 2.3v1.4M2.8 7.5h1.4M4.3 3.8l1 1M11.7 3.8l-1 1"/><path d="M9 20a3.8 3.8 0 0 1 .5-7.5 4.7 4.7 0 0 1 9 1.4A3.1 3.1 0 0 1 18 20z"/>',
    fog: '<path d="M7 13' + CLOUD + '"/><path d="M5 16.5h14M7 20h10"/>',
    rain: '<path d="M7 15' + CLOUD + '"/><path d="M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/>',
    snow: '<path d="M7 14.5' + CLOUD + '"/><circle cx="8.5" cy="18.5' + DOT + '<circle cx="12.5" cy="20.5' + DOT + '<circle cx="16.5" cy="18.5' + DOT,
    storm: '<path d="M7 14' + CLOUD + '"/><path d="M12.5 15.5l-2 3.5h3l-2 3"/>',
    temp: '<path d="M12 3.5a2 2 0 0 1 2 2v8.3a4 4 0 1 1-4 0V5.5a2 2 0 0 1 2-2z"/><path d="M12 9v7"/>',
    nav: '<path d="M20.5 3.5 3.8 10.6c-.8.4-.7 1.5.1 1.7l6.6 1.2 1.2 6.6c.2.9 1.3 1 1.7.1z" fill="currentColor" stroke="none"/>',
    loc: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1.3 1.3"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    out: '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    bell: '<path d="M18 9.5a6 6 0 0 0-12 0c0 6.5-2.5 8-2.5 8h17S18 16 18 9.5"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
    warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>'
  };
  T.svgI = function (k) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (SVG[k] || '') + '</svg>'; };
  /* an icon in front of a label: T.ic('walk'). An unknown name draws nothing. */
  T.ic = function (k) { return SVG[k] ? '<span class="ic" data-ic="' + k + '" aria-hidden="true">' + T.svgI(k) + '</span>' : ''; };

  /* ---------------- small shared utilities ---------------- */
  T.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  T.getJSON = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); };
  T.toast = function toast(msg) {
    var t = document.getElementById('plan-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'plan-toast'; t.className = 'plan-toast'; t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () { t.classList.remove('show'); }, 3200);
  };
})(window.TripApp = {});
