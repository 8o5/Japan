/* views: HTML for the day view, the planning panels (bookings / watch / prep / sources), the trip overview (#trip),
   the diet sheet and the deadlines box. Planner HTML is inserted as extracted (verbatim); app text is escaped. */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, N = T.nowModel, LS = T.LS, esc = T.esc, ic = T.ic, svgI = T.svgI;
  var V = T.views = {};
  var FLAG_IC = { access: '🎟️', ok: '✅', diet: '⚠️', act: '📅', deadline: '⏰', time: '⏰', info: '💡', alert: '⚠️' };
  var STATUS_IC = { booked: '✅', walkin: '🚶', target: '🎯', plan: '📌', moved: '↪️' };

  /* ---------------- shared atoms ---------------- */
  /* small "updated Nov 10" tag on anything an override touched */
  var updTag = function (o) {
    if (!o || !o._upd || !o._upd.length) return '';
    var u = o._upd[0], d = new Date(u.date + 'T12:00:00Z');
    var lbl = 'updated ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return '<span class="upd" title="' + esc(o._upd.map(function (x) { return x.reason; }).join(' · ')) + '">' + esc(lbl) + '</span>';
  };
  /* "Optional" pill: dashed outline, readable in light and dark. Used on stop cards, block headings, the day summary and the map card. */
  var OPT_PILL = '<span class="opt-pill" title="Optional: skip it freely, nothing is booked around it">Optional</span>';
  V.optPill = OPT_PILL;
  var codeHTML = function (code) { return '<span class="ref-c">' + R.chunkCode(code).map(function (c) { return '<span class="cc">' + esc(c) + '</span>'; }).join('') + '</span>'; };
  var COPY_I = '<svg class="ref-ic" aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>' +
    '<svg class="ref-ok-i" aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  /* tap-to-copy chip: shows the chunked code, copies the raw one (data-copy) */
  function copyRefHTML(r) { return '<button type="button" class="ref ref-copy" data-copy="' + esc(r.code) + '" data-label="' + esc(r.label) + '" aria-label="Copy ' + esc(r.label) + ' ' + esc(r.code) + '"><span class="ref-k">' + esc(r.label) + '</span>' + codeHTML(r.code) + COPY_I + '</button>'; }
  /* Elly's diet chip on food stops (force: also when the stop's own diet line is on the card) */
  V.dietChip = function (stop, force) {
    if (!R.isFood(stop)) return '';
    if (R.hasOwnDiet(stop) && !force) return ''; // the stop's own diet line is already on the card face
    return '<button type="button" class="diet-chip" data-act="diet" aria-label="Elly’s diet: ' + esc(R.dietText(stop)) + '. Open the diet card"><span class="dc-i" aria-hidden="true">⚠️</span><span class="dc-t">' + esc(R.dietText(stop)) + '</span></button>';
  };
  /* Navigate link on a stop card */
  function navHTML(stop) {
    var t = N.navTarget(stop); if (!t) return '';
    return '<a class="lk lk-b lk-nav" href="' + esc(N.dirURL(t)) + '" target="_blank" rel="noopener" data-nav="' + (t.lat != null ? 'll' : 'q') + '"' +
      ' aria-label="Navigate to ' + esc(t.label || stop.name) + '">' + svgI('nav') + 'Navigate</a>';
  }
  function moreHTML(m) { return '<details class="more"><summary>Details</summary><div class="more-b"><div class="prose">' + m + '</div></div></details>'; }

  /* ---------------- Plan B (overrides.json "planB", Dec 2026 audit): what to do if a stop is shut, a train stops
     or the menu doesn't work for Elly. App text, escaped; every item carries its own sources. ---------------- */
  var PB_KIND = { meal: ['🍽️', 'If the food doesn’t work'], closure: ['🚪', 'If it’s shut, sold out or the line is too long'], transit: ['🚆', 'If the train or bus is disrupted'], weather: ['☔', 'If it rains hard'] };
  function pbItemHTML(x, inSheet) {
    var q = (x.name || '') + (x.address ? ', ' + x.address : '');
    var go = x.address ? '<a class="lk lk-b lk-nav" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + esc(encodeURIComponent(q)) + '&amp;travelmode=walking" target="_blank" rel="noopener" aria-label="Navigate to ' + esc(x.name) + '">' + svgI('nav') + 'Navigate</a>' : '';
    var src = (x.sources || []).map(function (s) { var u = Array.isArray(s) ? s[1] : s, l = Array.isArray(s) ? s[0] : hostOf(u); return '<a class="lk" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l) + ' ↗</a>'; }).join('');
    return '<li class="pb-i"><p class="pb-if"><b>' + esc(x['if']) + '</b>' + (!inSheet && x['for'] ? ' <span class="pb-for">· ' + esc(x['for']) + '</span>' : '') + '</p>' +
      '<p class="pb-do">' + esc(x['do']) + '</p>' +
      (x.hours ? '<p class="pb-m">' + ic('🕘') + esc(x.hours) + '</p>' : '') +
      (x.elly ? '<p class="pb-m pb-elly">' + ic('⚠️') + 'Elly: ' + esc(x.elly) + '</p>' : '') +
      ((go || src) ? '<p class="pb-lk">' + go + src + '</p>' : '') + '</li>';
  }
  V.planBFor = function (day, name) { return (P.planB || []).filter(function (x) { return x.day === day && (!name || x['for'] === name); }); };
  V.planBHTML = function (day) {
    var items = V.planBFor(day); if (!items.length) return '';
    var h = '<details class="dnotes planb" id="planb-' + day + '"><summary>' + ic('🛟') + 'Plan B · if something goes wrong <span class="pb-n">' + items.length + '</span></summary><div class="more-b">';
    ['transit', 'closure', 'meal', 'weather'].forEach(function (k) {
      var l = items.filter(function (x) { return x.kind === k; }); if (!l.length) return;
      h += '<h3 class="inf-s">' + ic(PB_KIND[k][0]) + esc(PB_KIND[k][1]) + '</h3><ul class="pb-l">' + l.map(function (x) { return pbItemHTML(x, false); }).join('') + '</ul>';
    });
    return h + '</div></details>';
  };

  /* ---------------- booking windows ---------------- */
  var dlItemHTML = V.dlItemHTML = function (x) {
    return '<li class="' + (x.b.urgent || x.open ? 'urgent' : '') + '"><span class="dl-w">' + ic('⏰') + (x.open ? '<b class="dl-open">' + (/open/i.test(x.b.when || '') ? 'Open now' : 'Due now') + '</b> · ' : '') + esc(x.b.when) + '</span><span class="dl-t">' + esc(x.b.what) + '</span></li>';
  };
  V.deadlinesHTML = function (n, title) {
    var list = N.deadlines(n);
    if (!list.length) return '';
    return '<section class="w" aria-label="Upcoming deadlines"><h2 class="w-h">' + esc(title || 'Coming up · booking windows') + '</h2><ul class="dl-list">' +
      list.map(dlItemHTML).join('') + '</ul><div class="w-act"><a class="btn" href="#bookings">All bookings</a></div><p class="fine">Times as written in the planner (Pacific unless marked JST).</p></section>';
  };

  /* ---------------- day view ---------------- */
  function flagsHTML(fl) {
    return (fl || []).map(function (f) {
      return '<p class="fl fl-' + esc(f.kind) + '"><span class="fl-k">' + (FLAG_IC[f.kind] ? ic(FLAG_IC[f.kind]) : '') + esc(f.key) + '</span><span class="fl-t">' + f.html + '</span></p>'; }).join('');
  }
  /* quick checks (QC): verdict + rows + my own checklist (jp27.qc) */
  function qcHTML(q) {
    var done = LS.get('qc', {});
    return '<div class="qc">' + (q.who ? '<p class="qc-who">' + esc(q.who) + '</p>' : '') + q.items.map(function (it) {
      return '<div class="qc-i"><div class="qc-h"><span>' + esc(it.title) + '</span>' + (it.verdict ? '<span class="qc-v ' + esc(it.verdictKind) + '">' + esc(it.verdict) + '</span>' : '') + '</div>' +
        it.rows.map(function (r) { return '<p>' + (r.key ? '<span class="qc-k">' + esc(r.key) + '</span>' : '') + r.html + '</p>'; }).join('') +
        (it.checks.length ? '<ul class="qc-l">' + it.checks.map(function (c) {
          return '<li><label class="chk"><input type="checkbox" data-qc="' + esc(c.id) + '"' + (done[c.id] ? ' checked' : '') + '><span>' + esc(c.text) + '</span></label></li>'; }).join('') + '</ul>' : '') + '</div>';
    }).join('') + (q.notes || []).map(function (n) { return '<p class="qc-who">' + n + '</p>'; }).join('') + '</div>';
  }
  function rowsHTML(rows) {
    return rows.map(function (r) {
      return '<div class="dr' + (r.why ? ' why' : '') + '"><span class="dr-k">' + esc(r.key) + updTag(r) + '</span><div class="dr-v">' + r.html + (r.qc ? r.qc.map(qcHTML).join('') : '') + '</div></div>';
    }).join('');
  }
  function stopHTML(s) {
    var mk = myMark(s), cls = 'stop ' + s.variant + (s.optional ? ' opt' : '') + (s.moved ? ' moved' : '') + (mk ? ' is-' + mk : '');
    var st = s.status ? '<span class="st st-' + esc(s.status.kind) + '">' + (STATUS_IC[s.status.kind] ? ic(STATUS_IC[s.status.kind]) : '') + esc(s.status.text) + '</span>' : '';
    if (s.optional || mk) st = '<span class="s-pills">' + st + (s.optional ? OPT_PILL : '') + (mk ? markPill(mk) : '') + '</span>';
    if (s._uid) BY_UID[s._uid] = s;
    var ti = R.typeIcon(s.typeLabel), mb = ctlBtn(s);
    var h = '<article class="' + cls + '"><div class="s-top"><div><h3 class="s-name">' + V.nameBtn(s) + '</h3>' +
      (s.typeLabel || s._upd ? '<p class="s-what">' + (ti ? ic(ti) : '') + esc(s.typeLabel || '') + (s._upd ? ' ' + updTag(s) : '') + '</p>' : '') + '</div>' + (mb ? '<span class="s-right">' + st + mb + '</span>' : st) + '</div>';
    if (s.action) h += '<p class="s-act">' + esc(s.action) + '</p>';
    var myNote = s._day && T.mine ? T.mine.note(s._day, s.name) : '';
    if (myNote) h += '<p class="s-mynote"><span class="s-mynote-k">' + ic('📝') + 'My note</span>' + esc(myNote) + '</p>';
    if (s.flags && s.flags.length) h += '<div class="fls">' + flagsHTML(s.flags) + '</div>';
    if (s.getThere) h += '<p class="s-get">' + ic('📍') + '<b>' + esc(s.getThere.label) + '</b> ' + s.getThere.html + '</p>';
    // boarding lines not already printed by the day's start note or the route card right before
    var board = s._day ? R.transitLines({ stop: s, day: s._day }).filter(function (c) { return !(P.day(s._day).start2 || []).some(function (h) { return R.plain(h).indexOf(c) >= 0; }) && !R.routeHas(s, c); }) : [];
    if (board.length) h += '<div class="s-board"><span class="sb-k">' + ic('🚉') + 'Boarding</span><ul>' + board.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>';
    var ft = R.flagText(s), refs = R.refsOf(s).filter(function (r) { return ft.indexOf(r.code) < 0; });
    if (refs.length) h += '<p class="s-refs">' + refs.map(copyRefHTML).join('') + '</p>';
    h += V.dietChip(s);
    if (s.meta && s.meta.length) h += '<p class="s-meta">' + s.meta.map(function (m) {
      return '<span' + (m.who ? ' class="who w-' + esc(m.who) + '"' : '') + '>' + (/^Open\b|^Always open/.test(m.text) ? ic('🕘') : '') + esc(m.text) + '</span>'; }).join('') + '</p>';
    var nav = navHTML(s);
    // Navigate replaces the planner's address-only "Map" link (same destination, but by verified coordinates).
    // The card keeps what you act on: Navigate and the primary (booking/ticket) link. Other planner links and the
    // Details rows live in the "?" sheet (V.infoHTML), with a print-only copy of the rows.
    var links = cardLinks(s, nav);
    var qb = V.infoBtn(s);
    if (nav || links.length || qb) h += '<div class="s-links">' + nav + qb + links.map(linkHTML).join('') + '</div>';
    if (s.details && s.details.length) h += '<div class="more-b s-print">' + rowsHTML(s.details) + '</div>';
    return h + '</article>';
  }
  /* ---------------- this phone's own marks (js/mine.js): done / skipped, my note, the ••• button ---------------- */
  function myMark(s) { return s._day && T.mine ? T.mine.mark(s._day, s.name) : null; }
  var MARK_TXT = { done: 'Done', skip: 'Skipped' };
  function markPill(mk) { return '<span class="mk-pill mk-' + mk + '">' + (mk === 'done' ? '✓ ' : '') + MARK_TXT[mk] + '</span>'; }
  V.markPill = markPill;
  function ctlBtn(s) {
    if (!s._uid || !s._day) return '';
    return '<button type="button" class="s-ctl" data-act="stopctl" data-k="' + esc(s._uid) + '" aria-haspopup="dialog" aria-label="Done, skip or note: ' + esc(s.name) + '">' +
      '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none"/></svg></button>';
  }
  /* A stop skipped on this phone folds like an optional one (or is hidden, in Settings); an optional stop folds,
     shows in full, or is hidden, per Settings. A hidden stop takes the walk line in front of it along. */
  function stopHidden(it) {
    if (!it || it.kind !== 'stop' || !T.mine) return false;
    var mk = myMark(it);
    if (mk === 'skip') return T.mine.pref('skipView') === 'hide';
    return !!it.optional && !foldOff && !mk && T.mine.pref('optView') === 'hide';
  }
  function visible(items) { return items.filter(function (x, i) { return !stopHidden(x) && !(x.kind === 'walk' && stopHidden(items[i + 1])); }); }
  function skipFoldHTML(s) {
    var ti = R.typeIcon(s.typeLabel);
    return '<details class="opt-fold skip-fold"><summary class="opt-row" aria-label="Skipped: ' + esc(s.name) + '. Show the stop">' +
      '<span class="opt-row-t"><span class="opt-row-n">' + esc(s.name) + '</span>' + (s.typeLabel ? '<span class="opt-row-w">' + (ti ? ic(ti) : '') + esc(s.typeLabel) + '</span>' : '') + '</span>' +
      '<span class="opt-row-h">Skipped</span>' +
      '<span class="opt-row-k" aria-hidden="true"></span></summary>' + stopHTML(s) + '</details>';
  }
  /* An optional stop folds to one quiet line (name + what it is); tap it to open the full card. Same words as the card. */
  var foldOff = false; /* inside an optional block (already a fold of its own) stops show as full cards */
  function optFoldHTML(s) {
    var ti = R.typeIcon(s.typeLabel);
    return '<details class="opt-fold"><summary class="opt-row" aria-label="Optional: ' + esc(s.name) + '. Show the stop">' +
      '<span class="opt-row-t"><span class="opt-row-n">' + esc(s.name) + '</span>' + (s.typeLabel ? '<span class="opt-row-w">' + (ti ? ic(ti) : '') + esc(s.typeLabel) + '</span>' : '') + '</span>' +
      '<span class="opt-row-h">Optional · fold away</span>' +
      '<span class="opt-row-k" aria-hidden="true"></span></summary>' + stopHTML(s) + '</details>';
  }
  V.openOptFold = function (el) { var f = el && el.querySelector && el.querySelector('details.opt-fold'); if (f) f.open = true; };
  function linkHTML(l) { return '<a class="lk' + (l.primary ? ' lk-t' : '') + '" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>'; }
  function cardLinks(s, nav) { return (s.links || []).filter(function (l) { return l.primary || (!nav && N.isPlannerMapLink(l)); }); }
  function sheetLinks(s) { return (s.links || []).filter(function (l) { return !l.primary && !N.isPlannerMapLink(l); }); }

  /* ---------------- "?" sheet: about the place (places.json "info", tools/info.py — not planner text) + the
     planner's own details rows and secondary links for this stop (verbatim, moved off the card) ---------------- */
  var BY_UID = {};
  V.infoBtn = function (s) {
    var inf = P.info && P.info[s.name];
    if (!V.hasInfo(s)) return '';
    if (s._uid) BY_UID[s._uid] = s;
    return '<button type="button" class="s-q" data-act="info" data-k="' + esc(s._uid || s.name) + '" aria-haspopup="dialog" aria-label="Tips and info: ' + esc(s.name) + '"><span class="s-q-i" aria-hidden="true">?</span>Tips</button>';
  };
  /* the stop name opens the same place card (Apple Maps: tap the place, get its card) */
  V.nameBtn = function (s) {
    if (!V.hasInfo(s)) return esc(s.name);
    return '<button type="button" class="s-nb" data-act="info" data-k="' + esc(s._uid || s.name) + '" aria-haspopup="dialog">' + esc(s.name) + '<span class="s-nb-c" aria-hidden="true">›</span></button>';
  };
  V.hasInfo = function (s) { return !!((P.info && P.info[s.name]) || (s.details && s.details.length) || sheetLinks(s).length || (P.panelRefs && P.panelRefs[s.name]) || (s._day && V.planBFor(s._day, s.name).length)); };
  V.stopByKey = function (k) { return BY_UID[k] || null; };
  /* Google Maps search by the verified name + address (places.json). Its place page carries the photos and reviews;
     we link there rather than copy Google's photos into the app. */
  function gmapsURL(name, inf) {
    if (inf && inf.maps === false) return '';
    var raw = P.places[name], q = (raw && raw[3]) || '';
    return q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : '';
  }
  function hostOf(u) { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return u; } }
  V.infoHTML = function (s) {
    if (!s) return '';
    var inf = (P.info || {})[s.name] || null, g = gmapsURL(s.name, inf), h = '<div class="inf">';
    // Apple Maps place card: one big primary action first, then the glanceable facts, then the rest
    var nav = navHTML(s), prim = cardLinks(s, nav).map(linkHTML).join('');
    if (nav || prim) h += '<div class="inf-go">' + nav + prim + '</div>';
    var meta = [s.time, s.typeLabel].filter(Boolean).map(esc).join(' · ');
    if (meta || s.status) h += '<p class="inf-meta">' + (s.status ? '<span class="st st-' + esc(s.status.kind) + '">' + esc(s.status.text) + '</span>' : '') + meta + '</p>';
    if (s.action) h += '<p class="inf-act">' + esc(s.action) + '</p>';
    h += V.dietChip(s, true);
    var pbs = s._day ? V.planBFor(s._day, s.name) : [];
    if (pbs.length) h += '<h3 class="inf-s">' + ic('🛟') + 'Plan B</h3><ul class="pb-l">' + pbs.map(function (x) { return pbItemHTML(x, true); }).join('') + '</ul>';
    var refs = R.refsOf(s), pf = (s.flags || []).filter(function (f) { return !(f.kind === 'diet' && R.isFood(s)); }), // the diet line is the chip above
      plan = (pf.length ? '<div class="fls">' + flagsHTML(pf) + '</div>' : '') + (refs.length ? '<p class="s-refs">' + refs.map(copyRefHTML).join('') + '</p>' : '');
    if (inf) {
      if (inf.do && inf.do.length) h += '<h3 class="inf-s">' + ic('✨') + 'Do here</h3><ul class="inf-do">' + inf.do.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      if (inf.ask && inf.ask.length) h += '<h3 class="inf-s">' + ic('💬') + 'Ask</h3><p class="inf-hint">Tap one to show it big to staff.</p><ul class="inf-ask">' + inf.ask.map(function (a) {
        return '<li><button type="button" class="ask" data-act="askbig" aria-pressed="false"><span class="ask-en">' + esc(a[0]) + '</span>' + (a[1] ? '<span class="ask-ja" lang="ja">' + esc(a[1]) + '</span>' : '') + '</button></li>'; }).join('') + '</ul>';
      if (inf.tip) h += '<p class="inf-tip">' + ic('💡') + '<span>' + esc(inf.tip) + '</span></p>';
    }
    if (plan) h += '<h3 class="inf-s">' + ic('📌') + 'Plan notes</h3>' + plan;
    if (inf) {
      h += '<h3 class="inf-s">' + ic('📍') + 'About</h3><p class="inf-w">' + esc(inf.what) + '</p>';
      if (inf.known) h += '<p class="inf-k">' + esc(inf.known) + '</p>';
    }
    // the planner's own booking / desk notes for this stop (Bookings and Prep items, verbatim)
    var pr = (P.panelRefs || {})[s.name] || [];
    if (pr.length) {
      h += '<h3 class="inf-s">' + ic('🎫') + 'Booking &amp; notes</h3>';
      pr.forEach(function (r) {
        var x = (P.panel(r[0]) || { parts: [] }).parts.filter(function (p) { return p.key === r[1] || (p.title || '').replace(/<[^>]+>/g, '') === r[1]; })[0];
        if (!x) return;
        if (x.kind === 'booking') h += '<div class="inf-bk' + (x.urgent ? ' urgent' : '') + '"><p class="bk-when">' + ic(x.urgent ? '⚠️' : '⏰') + esc(x.when) + '</p><p class="bk-what">' + esc(x.what) + '</p>' +
          x.notes.map(function (n) { return '<p class="bk-n">' + n + '</p>'; }).join('') + '<div class="prose">' + x.more.join('') + '</div></div>';
        else h += '<div class="inf-bk"><p class="bk-what">' + x.title + '</p><div class="prose">' + x.html + '</div></div>';
      });
    }
    // links: the planner's own first, then researched ones on a host not already linked, then Google Maps
    var seen = {}, ls = [];
    (s.links || []).forEach(function (l) { if (l.primary) seen[hostOf(l.href)] = 1; }); // already on the card
    sheetLinks(s).forEach(function (l) { seen[hostOf(l.href)] = 1; ls.push(linkHTML(l)); });
    ((inf && inf.links) || []).forEach(function (l) { var hs = hostOf(l[1]); if (seen[hs]) return; seen[hs] = 1; ls.push('<a class="lk" href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + ' ↗</a>'); });
    if (g) ls.unshift('<a class="lk lk-t" href="' + esc(g) + '" target="_blank" rel="noopener">Photos &amp; reviews · Google Maps ↗</a>');
    if (ls.length) {
      h += '<div class="inf-l">' + ls.join('') + '</div>';
      if (navigator.onLine === false) h += '<p class="inf-off">You’re offline: the text here is saved on the phone, the links need a connection.</p>';
    }
    if (inf) h += '<p class="inf-n">About, Do here, Ask and the tip: from the place’s own site and travel guides, checked Dec 2026. Not planner text.</p>';
    if (s.details && s.details.length) h += '<h3 class="inf-h">From the plan</h3><div class="more-b inf-d">' + rowsHTML(s.details) + '</div>';
    return h + '</div>';
  };
  function railHTML(r) {
    return '<div class="rail-d">' + r.map(function (l, i) {
      var c = '--c:' + esc(l.color || '#888');
      return (i ? '<div class="rl-x" aria-hidden="true">›</div>' : '') + '<div class="rl" style="' + c + '"><span class="rl-b"></span><span class="rl-n">' + esc(l.line) + '</span><span class="rl-s">' +
        l.stations.map(function (s, k) { return (k ? '<span class="arr" aria-hidden="true">→</span><span class="sr"> to </span>' : '') + '<span>' + (s.code ? '<span class="code">' + esc(s.code) + '</span> ' : '') + esc(s.name) + '</span>'; }).join('') + '</span></div>';
    }).join('') + '</div>';
  }
  /* A " · "-joined planner sentence → a lead line plus one step per line (same words, same order). */
  function stepsHTML(html, cls, lead) {
    var p = R.splitDots(html), L = lead ? ic(lead) : '';
    if (p.length < 2) return '<p class="' + cls + '-t">' + L + html + '</p>';
    return '<p class="' + cls + '-t ' + cls + '-h">' + L + p[0] + '</p><ul class="steps">' + p.slice(1).map(function (x) {
      return '<li' + (/^(or|backup)\b/i.test(x.replace(/<[^>]+>/g, '')) ? ' class="alt"' : '') + '>' + x + '</li>'; }).join('') + '</ul>';
  }
  var NOTICE_IC = { warn: '⚠️', plan: '🔁', info: '💡' };
  function itemHTML(it) {
    switch (it.kind) {
      case 'stop':
        var mk = myMark(it), optFold = it.optional && !foldOff && !mk && !(T.mine && T.mine.pref('optView') === 'show');
        return '<div class="it rv' + (it.optional ? ' is-opt' : '') + (mk ? ' is-' + mk : '') + '" id="' + it._uid + '"><p class="it-t">' + esc(it.time) + '</p><div class="it-c">' + (mk === 'skip' ? skipFoldHTML(it) : optFold ? optFoldHTML(it) : stopHTML(it)) + '</div></div>';
      case 'route':
        return '<div class="it route-it rv" id="' + it._uid + '"><p class="it-t">' + ic('🚆') + esc(it.time) + '</p><div class="it-c route">' + (it.head ? '<p class="route-h">' + esc(it.head) + '</p>' : '') +
          it.legs.map(function (l) { return '<div class="leg">' + stepsHTML(l.html, 'leg') + (l.rail ? railHTML(l.rail) : '') + '</div>'; }).join('') + '</div></div>';
      case 'walk':
        return '<div class="it"><span></span><p class="walk">' + ic('🚶') + esc(it.text) + '</p></div>';
      case 'notice':
        var nic = NOTICE_IC[it.tone] || '';
        return '<div class="it full rv"><div class="nt nt-' + esc(it.tone) + '">' + (it.key ? '<p class="nt-k">' + (nic ? ic(nic) : '') + esc(it.key) + (it._upd ? ' ' + updTag(it) : '') + '</p>' : (it._upd ? '<div class="s-tags" style="margin:0 0 6px">' + updTag(it) + '</div>' : '')) +
          stepsHTML(it.html, 'nt', it.key ? '' : nic) + (it.more ? '<details class="more"><summary>More</summary><div class="more-b"><p class="nt-t">' + it.more + '</p></div></details>' : '') + '</div></div>';
      case 'nearby':
        return '<div class="it full"><p class="nearby"><b>' + esc(it.label) + '</b> ' + it.html + '</p></div>';
      case 'party':
        // shared stops ("Nic + Elly") leave the lane for a block no filter hides; the walk chip that led into one is dropped (it was one person's walk)
        var own = [], both = [];
        it.items.forEach(function (x, i) {
          var nx = it.items[i + 1];
          if (x.kind === 'stop' && P.shared(x)) both.push(x);
          else if (!(x.kind === 'walk' && nx && nx.kind === 'stop' && P.shared(nx))) own.push(x);
        });
        return '<div class="party p-' + esc(it.party) + '" data-party="' + esc(it.party) + '"><p class="party-h"><span class="who w-' + esc(it.party) + '">' + esc(it.who) + '</span> ' + esc(it.heading) + '</p>' +
          visible(own).map(itemHTML).join('') + '</div>' +
          (both.length ? '<div class="party p-both"><p class="party-h"><span class="who">Nic + Elly</span> Together</p>' + both.map(itemHTML).join('') + '</div>' : ''); // GEN: "Together" label
      default:
        return '<div class="it full prose">' + (it.html || '') + '</div>';
    }
  }
  /* glance facts → chips (short) and quiet lines (the long cost caveat), same words */
  function glanceHTML(glance) {
    var chips = [], longs = [], money = false;
    R.splitDots(glance).forEach(function (g) {
      var t = g.replace(/<[^>]+>/g, '');
      if (t.length > 48) { longs.push(g); return; }
      var e = /^[~≈]?[¥$]/.test(t) ? (money ? '' : (money = true, '💴')) : /\d(\.\d)?\s?(mi|km)$/.test(t) ? '📍' : /^(easy|moderate|hard|steady|light|busy)/i.test(t) ? '🚶' : /loose|free\b/i.test(t) ? '⏳' : '';
      // the same cost in dollars right after the yen chip joins that chip instead of getting its own (same words)
      if (/^[~≈]?\$/.test(t) && chips.length && chips[chips.length - 1].indexOf('💴') >= 0 && /[¥]/.test(chips[chips.length - 1])) { chips[chips.length - 1] = chips[chips.length - 1].replace(/<\/li>$/, ' · ' + g + '</li>'); return; }
      chips.push('<li>' + (e ? ic(e) : '') + g + '</li>');
    });
    return '<ul class="glance" aria-label="At a glance">' + chips.join('') + '</ul>' + longs.map(function (g) { return '<p class="glance-n">' + g + '</p>'; }).join('');
  }
  /* stops of a block, party groups flattened */
  function blockStops(b) {
    var out = [];
    (function rec(items) { (items || []).forEach(function (it) { if (it.kind === 'party') rec(it.items); else if (it.kind === 'stop') out.push(it); }); })(b.items);
    return out;
  }
  function allOptional(b) { var l = blockStops(b); return l.length > 0 && l.every(function (x) { return x.optional; }); }
  /* The day's optional stops, named once under the summary line. Optional stops are not committed time. */
  function optSummaryHTML(d) {
    var names = [];
    d.blocks.forEach(function (b) { if (!b.optional) blockStops(b).forEach(function (x) { var n = R.shortName(x.name); if (x.optional && !x.moved && names.indexOf(n) < 0) names.push(n); }); });
    if (!names.length) return '';
    return '<p class="d-opt">' + OPT_PILL + '<span>' + (names.length === 1 ? '1 stop' : names.length + ' stops') + ' you can skip: ' + names.map(esc).join(', ') + '</span></p>';
  }
  V.dayHTML = function (d) {
    var i = P.days.indexOf(d.day), prev = P.days[i - 1], next = P.days[i + 1];
    var pf = V.partyFilterHTML(d), stT = N.state();
    if (pf && stT.phase === 'trip' && stT.day === d.day) pf = pf.replace('class="party-f"', 'class="party-f pf-hero-today"');
    var h = '<header class="d-hero"><p class="d-eyebrow">' + esc(d.eyebrow) + '</p><h1 class="d-title">' + esc(d.title) + '</h1>' + pf +
      '<p class="d-start"><span class="k">' + esc(d.start.label) + '</span> ' + d.start.html + ' <span class="tz">' + esc(d.start.tz) + '</span></p>' +
      d.start2.map(function (s) { return '<p class="d-start2">' + s + '</p>'; }).join('');
    if (d.glance) h += glanceHTML(d.glance);
    h += optSummaryHTML(d) + '</header>';
    if (d.first) h += '<section class="first rv"><h2>' + esc(d.first.heading) + '</h2><ul>' + d.first.items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      (d.first.more ? '<details class="more"><summary>Details</summary><div class="more-b">' + d.first.more + '</div></details>' : '') + '</section>';
    d.blocks.forEach(function (b) {
      foldOff = !!b.optional;
      var inner = '<div class="tl">' + visible(b.items).map(itemHTML).join('') + '</div>';
      foldOff = false;
      if (b.optional) h += '<details class="blk opt"><summary><span class="ok">' + esc(b.optKey) + '</span><span>' + esc(b.heading) + '</span></summary>' + inner + '</details>';
      else h += '<section class="blk' + (allOptional(b) ? ' blk-allopt' : '') + '"><h2 class="blk-h">' + esc(b.heading) + (allOptional(b) ? ' ' + OPT_PILL : '') + '</h2>' + inner + '</section>';
    });
    h += V.planBHTML(d.day);
    if (d.notes) {
      h += '<details class="dnotes"><summary>' + esc(d.notes.summary) + (d._upd ? ' ' + updTag(d) : '') + '</summary><div class="more-b">' + rowsHTML(d.notes.rows) +
        (d.notes.figure ? '<figure class="fig" role="group" aria-label="' + esc(d.notes.figure.label) + '" style="margin:0">' + d.notes.figure.svg + (d.notes.figure.caption ? '<figcaption>' + esc(d.notes.figure.caption) + '</figcaption>' : '') + '</figure>' : '') +
        '</div></details>';
    }
    h += '<nav class="d-nav" aria-label="Day navigation">' + (prev ? '<a href="#d' + prev + '" class="pv"><span>‹ Previous</span>' + esc(P.dayLabel(P.day(prev))) + '</a>' : '<span></span>') +
      (next ? '<a href="#d' + next + '" class="nx"><span>Next ›</span>' + esc(P.dayLabel(P.day(next))) + '</a>' : '<span></span>') + '</nav>';
    return h;
  };
  /* split day: Both / Nic / Elly buttons (choice kept in jp27.party) */
  V.partyFilterHTML = function (d) {
    if (!d || !d.partyFilter || !d.partyFilter.length) return '';
    var curP = N.partyPick();
    return '<div class="party-f" role="group" aria-label="Show whose plan">' + d.partyFilter.map(function (b) {
      return '<button type="button" data-show="' + esc(b.show) + '" aria-pressed="' + (curP === b.show) + '">' + esc(b.label) + '</button>'; }).join('') + '</div>';
  };
  V.applyParty = function () {
    var cur = N.partyPick();
    T.$$('.party[data-party]').forEach(function (p) { p.hidden = !(cur === 'all' || p.getAttribute('data-party') === cur); });
    T.$$('.party-f button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-show') === cur)); });
  };

  /* ---------------- the trip at a glance (#trip) ----------------
     Everything here is planner text (day titles, hotels from the day headers, the confirmed facts, stop names and their
     type labels) except the few app labels marked GEN, which Nic should review (see CLAUDE-REPORT). */
  function confirmedFacts() {
    var bk = P.panel('bookings'), c = bk && bk.parts.filter(function (x) { return x.kind === 'confirmed'; })[0];
    return c ? c.facts : [];
  }
  var GLOSSARY = [ // GEN: app's own explanations of words the planner uses
    ['JST', 'Japan time'], ['N’EX', 'Narita Express — the airport train'], ['Shinkansen', 'bullet train'], ['Hikari · Nozomi', 'bullet-train services'],
    ['Romancecar', 'Odakyu’s express train to Hakone'], ['Ryokan', 'traditional Japanese inn'], ['Konbini', 'convenience store'],
    ['Suica', 'tap-on transit card'], ['Kaiseki', 'multi-course Japanese dinner'], ['Ekiben', 'boxed lunch for the train'], ['Optional', 'a dashed card with an Optional tag: skip it freely, nothing is booked around it']];
  function navDays(g) { return g.days.map(function (x) { return +x.id.slice(1); }); } // nav group "d14" ids → day numbers
  function moveIc(m) { return /shinkansen/i.test(m.sub) ? '🚄' : /\bbus\b/i.test(m.t + ' ' + m.sub) ? '🚌' : '🚆'; } // GEN: icon only
  V.tripHTML = function () {
    var DAYS = P.days, first = P.day(DAYS[0]), last = P.day(DAYS[DAYS.length - 1]), facts = confirmedFacts(), st = N.state(), today = st.phase === 'trip' ? st.day : null;
    var factOf = function (re) { return facts.filter(function (f) { return re.test(f.key); })[0]; };
    // stays: city, nights (every day but the last has a night), hotel (= the day header after the date), how we get there
    var stays = P.trip.nav.map(function (g) {
      var ds = navDays(g), d0 = P.day(ds[0]), mv = [];
      ds.forEach(function (n) { R.moves(P.day(n)).forEach(function (m) { mv.push(m); }); });
      return { g: g, ds: ds, nights: ds.filter(function (n) { return n !== DAYS[DAYS.length - 1]; }).length, hotel: d0.eyebrow.split(' · ').slice(1).join(' · ').replace(/^→\s*/, ''), mv: mv };
    });
    var nights = stays.reduce(function (t, x) { return t + x.nights; }, 0);
    var h = '<header class="p-hero"><p class="d-eyebrow">' + esc(P.dayLabel(first)) + ' – ' + esc(P.dayLabel(last)) + '</p><h1 class="p-title">The trip</h1>' +
      '<p class="ov-sum"><span>' + ic('🗓️') + DAYS.length + ' days</span><span>' + ic('🌙') + nights + ' nights</span><span>' + ic('🏨') + stays.length + ' hotels</span></p>' +
      '<p class="ov-chain" aria-label="City order">' + stays.map(function (x, i) { return '<span>' + (i ? '<span class="ov-arr" aria-hidden="true">→ </span>' : '') + esc(x.g.city.split(' · ').pop()) + ' <b>' + x.nights + '</b></span>'; }).join('') + '</p></header>';
    // route: one card per stay
    h += '<section class="ov-route" aria-label="Where we sleep"><ol>' + stays.map(function (x) {
      var ds = x.ds;
      return '<li><a href="#d' + ds[0] + '"><span class="ov-c">' + esc(x.g.city) + '<span class="ov-n">' + x.nights + (x.nights === 1 ? ' night' : ' nights') + '</span></span><span class="ov-dates">' + esc(x.g.days[0].label) + (ds.length > 1 ? ' – ' + esc(x.g.days[ds.length - 1].label) : '') + '</span>' +
        '<span class="ov-h">' + ic('🏨') + esc(x.hotel) + '</span>' +
        x.mv.map(function (m) { return '<span class="ov-mv">' + ic(moveIc(m)) + esc(m.t) + '</span>'; }).join('') + '</a></li>';
    }).join('') + '</ol></section>';
    // day by day: one line per day
    h += '<div class="ov-dh"><h2 class="p-h">Day by day</h2><p class="ov-key">' + ic('🚆') + 'travel ' + ic('✅') + 'booked</p></div><ol class="ov-days">' + DAYS.map(function (n) {
      var d = P.day(n), booked = (P.stops[n] || []).filter(function (x) { return x.stop.status && x.stop.status.kind === 'booked'; }).length, travel = R.moves(d).length;
      return '<li class="' + (n === today ? 'is-today' : '') + '"><a href="#d' + n + '"><span class="ov-dd"><b>' + n + '</b>' + esc(d.eyebrow.split(' ')[0]) + '</span><span class="ov-db"><span class="ov-dt">' + esc(d.title) + (n === today ? ' <span class="ov-now">Today</span>' : '') + '</span>' +
        '<span class="ov-tags"><span>' + esc(N.cityOf(d)) + '</span>' + (travel ? '<span title="Travel day">' + ic('🚆') + '<span class="vh">travel day</span></span>' : '') + (booked ? '<span class="ok" title="Booked">' + ic('✅') + booked + '<span class="vh"> booked</span></span>' : '') + '</span></span><span class="chev" aria-hidden="true">›</span></a></li>';
    }).join('') + '</ol>';
    // highlights: the stops each day's title names
    var hl = [];
    DAYS.forEach(function (n) { R.titleStops(P.day(n)).forEach(function (x) { hl.push(x); }); });
    if (hl.length) h += '<section class="ov-box"><h2 class="ov-k">Highlights</h2><ul class="ov-hls">' + hl.map(function (x) {
      return '<li><a href="#d' + x.s.day + '" data-jump="' + x.s.uid + '"><span class="ov-hd">' + x.s.day + '</span>' + ic(R.typeIcon(x.s.stop.typeLabel) || '⭐') + esc(x.name) + '</a></li>'; }).join('') + '</ul></section>';
    // what's booked: flights, hotels, then the confirmed stops
    var fl = factOf(/flight/i), beds = factOf(/bed/i), conf = facts.filter(function (f) { return !/people|flight|bed/i.test(f.key); });
    var row = function (i, f) { return '<li>' + ic(i) + '<span><b>' + esc(f.key) + '</b> ' + f.paras[0] + '</span></li>'; };
    h += '<section class="ov-box"><h2 class="ov-k">What’s booked</h2><ul class="ov-conf">' + (fl ? row('✈️', fl) : '') + (beds ? row('🏨', beds) : '') + conf.map(function (f) { return row('✅', f); }).join('') + '</ul>' +
      '<p class="ov-legend"><span class="st st-booked">' + ic('✅') + 'Booked</span><span class="st st-target">' + ic('🎯') + 'Target</span><span class="st st-walkin">' + ic('🚶') + 'Walk-in</span><span class="st">' + ic('📌') + 'Plan</span></p>' +
      '<p class="fine">Not booked = flexible. ~ = about.</p><div class="w-act"><a class="btn" href="#bookings">All bookings</a></div></section>';
    h += '<details class="grp ov-gl"><summary><span>Words you’ll see</span></summary><dl class="gl">' + GLOSSARY.map(function (g) { return '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>'; }).join('') + '</dl></details>';
    h += '<p class="ov-foot"><a href="#sources">Sources</a> · <a href="#prep">Prep</a> · <a href="#watch">Watch list</a><span class="kbd-hint"> · ' + (/Mac|iP(hone|ad)/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl+K') + ' to jump</span></p>';
    return h;
  };
  V.meLinks = function () {
    return '<div class="me-links"><a class="row-link" href="#trip">' + ic('🗺️') + 'The trip at a glance<span class="chev" aria-hidden="true">›</span></a>' +
      '<a class="row-link" href="#food" data-close>' + ic('🍜') + 'Food: rate and picks<span class="chev" aria-hidden="true">›</span></a>' +
      '<a class="row-link" href="#sources">' + ic('📚') + 'Sources<span class="chev" aria-hidden="true">›</span></a></div>';
  };

  /* ---------------- planning panels ---------------- */
  /* Bookings: confirmations (overrides.confirmations, tap to copy) + references the plan itself holds */
  function refsBoxHTML() {
    var refs = R.allRefs(), CI = (P.confs && P.confs.items) || [], CM = (P.confs && P.confs.missing) || [];
    if (!refs.length && !CI.length) return '';
    var fine = !CI.length ? '<p class="fine">Only these are written in the plan. Other confirmations are in your email.</p>'
      : CM.length ? '<p class="fine">Not in email yet: ' + CM.map(function (m) { return esc(m.name) + ' (' + esc(m.dates) + ') · see the ' + esc(m.where); }).join('; ') + '. Tap a number to copy it.</p>'
      : '<p class="fine">Tap a number to copy it.</p>';
    return '<section class="refs-box" aria-label="Booking references"><h2>' + ic('🎫') + 'Booking references</h2>' +
      CI.map(function (c) { return '<div class="refs-i"><span class="refs-n">' + esc(c.name) + '<span class="refs-d">' + esc(c.dates) + (c.provider ? ' · ' + esc(c.provider) : '') + '</span></span>' + (c.refs || []).map(copyRefHTML).join('') + '</div>'; }).join('') +
      refs.map(function (x) {
        return '<a class="refs-i" href="#d' + x.day + '" data-jump="' + x.s.uid + '"><span class="refs-n">' + esc(x.s.stop.name) + '<span class="refs-d">' + esc(P.dayLabel(P.day(x.day))) + ' · ' + esc(x.s.stop.time) + '</span></span>' +
          x.refs.map(function (r) { return '<span class="ref"><span class="ref-k">' + esc(r.label) + '</span> ' + codeHTML(r.code) + '</span>'; }).join('') + '</a>';
      }).join('') + fine + '</section>';
  }
  function factIcon(key) { return /flight/i.test(key) ? '✈️' : /bed|hotel/i.test(key) ? '🏨' : /people/i.test(key) ? '👥' : '🎟️'; }
  /* one part of a panel; consecutive bookings share a .bk-list wrapper (opened/closed by panelHTML) */
  function partHTML(x, done) {
    switch (x.kind) {
      case 'heading': return '<h2 class="p-h">' + esc(x.text) + '</h2>';
      case 'para': return '<p class="p-para' + (x.muted ? ' muted' : '') + '">' + x.html + '</p>';
      case 'confirmed':
        return '<section class="cf-box"><h2>' + esc(x.heading) + '</h2><p class="muted small">' + x.note + '</p>' + x.facts.map(function (f) {
          return '<div class="cf"><span class="cf-k">' + ic(factIcon(f.key)) + esc(f.key) + '</span><div class="cf-m">' + f.paras.map(function (q) { return '<p>' + q + '</p>'; }).join('') + '</div>' +
            f.more.map(moreHTML).join('') + '</div>';
        }).join('') + '</section>';
      case 'booking':
        var on = !!done[x.key];
        return '<div class="bk' + (x.urgent ? ' urgent' : '') + (on ? ' is-done' : '') + ' rv"><label class="bk-c"><input type="checkbox" data-bk="' + esc(x.key) + '"' + (on ? ' checked' : '') + ' aria-label="My checklist: ' + esc(x.what) + '"></label>' +
          '<div><p class="bk-when">' + ic(x.urgent ? '⚠️' : '⏰') + esc(x.when) + '</p><p class="bk-what">' + esc(x.what) + ' ' + updTag(x) + '</p>' + x.notes.map(function (n) { return '<p class="bk-n">' + n + '</p>'; }).join('') + '</div>' +
          x.more.map(moreHTML).join('') + '</div>';
      case 'group':
        return '<details class="grp rv"' + (x.open ? ' open' : '') + '><summary><span>' + x.title + '</span>' + updTag(x) + '</summary><div class="grp-b prose">' + x.html +
          (x.shoes || []).map(function (s) {
            return '<div class="shoe"><a class="shoe-n" href="' + esc(s.href) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a><div class="shoe-s">' + s.spec.concat(s.meta).map(function (z) { return '<span>' + z + '</span>'; }).join('') + '</div>' + s.html + '</div>';
          }).join('') + (x.qc || []).map(qcHTML).join('') + '</div></details>';
      default: return '<div class="prose">' + (x.html || '') + '</div>';
    }
  }
  V.panelHTML = function (p) {
    var h = '<header class="p-hero"><h1 class="p-title">' + esc(p.title) + '</h1>' + (p.lead ? '<p class="p-lead">' + esc(p.lead) + '</p>' : '') + '</header>';
    if (p.id === 'bookings') h += refsBoxHTML();
    var done = LS.get('bk', {}), inList = false;
    p.parts.forEach(function (x) {
      var isBk = x.kind === 'booking';
      if (isBk !== inList) { h += isBk ? '<div class="bk-list">' : '</div>'; inList = isBk; }
      h += partHTML(x, done);
    });
    if (inList) h += '</div>';
    return h;
  };

  /* ---------------- More (#more): the planning pages, one short row each (tab bar has room for five) ---------------- */
  V.moreHTML = function () {
    function row(href, icon, t, sub, act) {
      var inner = ic(icon) + '<span class="more-t">' + esc(t) + (sub ? '<span class="more-s">' + esc(sub) + '</span>' : '') + '</span><span class="chev" aria-hidden="true">›</span>';
      return act ? '<button type="button" class="row-link more-r" data-act="' + act + '" aria-haspopup="dialog">' + inner + '</button>' : '<a class="row-link more-r" href="' + href + '">' + inner + '</a>';
    }
    var nAsk = T.mine ? T.mine.asks().length : 0, nChg = T.control ? T.control.changes().length : 0;
    return '<header class="p-hero"><h1 class="p-title">More</h1></header><nav class="more-l" aria-label="More pages">' +
      row('#mine', '🎛️', 'My controls', nAsk ? nAsk + ' change request' + (nAsk === 1 ? '' : 's') + ' to send · settings, marks, backup' : 'Settings, done and skipped, notes, requests, backup') +
      row('#changes', '🕘', 'What changed', nChg + ' changes to the plan, newest first') +
      row('', '🔎', 'Search', 'Every stop, your notes, booking refs', 'search') +
      row('#bookings', '🎫', 'Bookings', 'Booking refs, windows, to-dos') +
      row('#trip', '🗓️', 'The trip at a glance', 'Hotels, cities, every day') +
      row('#prep', '🧳', 'Prep', 'Bags, tax-free, allergy card') +
      row('#watch', '👀', 'Watch list', 'Open questions, optional stops') +
      row('#sources', '📚', 'Sources', 'Where the facts come from') +
      row('', '⚠️', 'Elly’s diet card', 'Show it at restaurants', 'diet') +
      row('', '🔔', 'You & alerts', 'Link this phone, location', 'me') +
      '</nav>' + V.helpHTML() + '<p class="fine">Booking notes, desk questions and phone calls also sit on each stop: tap a stop’s name or Tips.</p>';
  };
  /* trip-wide help (overrides.json planB items with day 0): emergency numbers, train status pages, today's Plan B */
  V.helpHTML = function () {
    var items = V.planBFor(0); if (!items.length) return '';
    var st = N.state(), today = st && st.phase === 'trip' ? st.day : null, pbN = today ? V.planBFor(today).length : 0;
    return '<section class="help" aria-labelledby="help-h"><h2 id="help-h" class="inf-s">' + ic('🛟') + 'If something goes wrong</h2>' +
      (pbN ? '<p><a class="lk lk-b" href="#d' + today + '" data-planb="' + today + '">Today’s Plan B (' + pbN + ')</a></p>' : '') +
      '<ul class="pb-l">' + items.map(function (x) {
        var tel = x.tel ? '<a class="lk lk-b" href="tel:' + esc(x.tel.replace(/[^0-9+]/g, '')) + '">Call ' + esc(x.tel) + '</a>' : '';
        var src = (x.sources || []).map(function (s) { var u = Array.isArray(s) ? s[1] : s, l = Array.isArray(s) ? s[0] : hostOf(u); return '<a class="lk" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l) + ' ↗</a>'; }).join('');
        return '<li class="pb-i"><p class="pb-if"><b>' + esc(x.name) + '</b></p><p class="pb-do">' + esc(x['do']) + '</p>' + ((tel || src) ? '<p class="pb-lk">' + tel + src + '</p>' : '') + '</li>';
      }).join('') + '</ul></section>';
  };

  /* ---------------- diet sheet: the planner's allergy card + the diet flags of the day on screen ---------------- */
  V.dietHTML = function () {
    var prep = P.panel('prep');
    var card = prep && prep.parts.filter(function (x) { return x.kind === 'group' && /allergy card/i.test(x.title); })[0];
    var h = card ? '<div class="diet-card">' + card.html + '</div>' : '';
    var route = T.router.route, day = route.view === 'day' ? route.day : (N.state().day || P.days[0]), d = P.day(day), rows = [];
    (P.stops[day] || []).forEach(function (s) { (s.stop.flags || []).forEach(function (f) { if (f.kind === 'diet') rows.push('<li><b>' + esc(s.stop.name) + '</b> — ' + f.html + '</li>'); }); });
    h += '<div class="diet-today"><h3>Diet notes · ' + esc(P.dayLabel(d)) + '</h3>' + (rows.length ? '<ul>' + rows.join('') + '</ul>' : '<p class="muted">No diet flags on this day’s stops.</p>') + '</div>';
    h += '<div class="me-links"><a class="row-link" href="#food" data-close>' + ic('🍜') + 'Food: rate and picks<span class="chev" aria-hidden="true">›</span></a></div>';
    return h;
  };
})(window.TripApp);
