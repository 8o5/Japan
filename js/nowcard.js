/* nowcard: the Now / Next card (desktop side column + phone top slot), the phone "Next · Go" bar, the timeline's
   now/next/past marks, page-open trip alerts, and renderLive() — the 30-second tick that redraws all of them. */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, N = T.nowModel, V = T.views, W = T.weather, LS = T.LS, CFG = T.CFG;
  var $ = T.$, $$ = T.$$, esc = T.esc, ic = T.ic, svgI = T.svgI, now = T.now, until = T.until, fmtJST = T.fmtJST;
  var C = T.nowcard = {};

  /* ---------------- page-open notifications (fallback when closed-app push is off) ---------------- */
  var notified = LS.get('notified', {});
  function notify(key, title, body) {
    if (!LS.get('notify', false) || LS.get('pushOn', false) || !('Notification' in window) || Notification.permission !== 'granted' || notified[key]) return;
    notified[key] = 1; LS.set('notified', notified);
    var opts = { body: body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: key };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(function (r) { r.showNotification(title, opts); });
    else try { new Notification(title, opts); } catch (e) {}
  }
  /* "My location" button: one fix on tap (jp27.geo), denial remembered (jp27.geoDenied) */
  C.askLocation = function (btn) {
    var lbl = btn.querySelector('span') || btn;
    if (!navigator.geolocation) { lbl.textContent = 'Unavailable'; return; }
    lbl.textContent = 'Locating…'; btn.classList.add('busy');
    navigator.geolocation.getCurrentPosition(function (p) {
      N.geo = { lat: p.coords.latitude, lng: p.coords.longitude, at: now() }; LS.set('geo', N.geo); LS.set('geoDenied', false); C.renderLive();
    }, function (err) {
      if (err && err.code === 1) { LS.set('geoDenied', true); N.geo = null; LS.set('geo', null); C.renderLive(); }
      else { lbl.textContent = 'Try again'; btn.classList.remove('busy'); T.toast('Couldn’t get your location'); }
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  };

  /* ---------------- Now card pieces ---------------- */
  function clockHead(st) {
    return '<div class="nc-top"><p class="nc-clock"><span class="live" aria-hidden="true"></span>' + esc(fmtJST(st.t)) +
      '<span class="nc-tz">' + esc(T.fmtDayJST(st.t)) + ' · Japan</span></p>' + (navigator.onLine ? '' : '<span class="nc-net">Offline · saved plan</span>') + '<div class="wx-inline"></div></div>';
  }
  // Keep the shared clock (and the widget) intact. Only a reserved departure
  // can displace a stop in Today’s Next row, live announcement or bottom bar.
  function todayState() {
    var st = N.state();
    if (!st.next || V.nextEligible(st.next)) return st;
    var day = st.nextDay;
    function eligible(x) { return x.t > st.t && V.nextEligible(x) && N.markOf(x) !== 'done'; }
    var next = N.timed(day).find(eligible);
    if (!next && day === st.day) {
      day = P.days[P.days.indexOf(day) + 1];
      if (day) next = N.timed(day).find(eligible);
    }
    return Object.assign({}, st, { next: next || null, nextDay: day || st.day,
      home: !next && st.day === P.days[P.days.length - 1] ? Date.parse(CFG.tripEnd) : null });
  }
  function partyName(p) { return p === 'nic' ? 'Nic' : 'Elly'; }
  function partyTag(s) { return s.party && !N.partyMe() ? '<span class="who w-' + esc(s.party) + '">' + partyName(s.party) + '</span> ' : ''; }
  function ncRow(kind, s, day, st) {
    var other = day !== st.day, when = other ? T.dayWord(s.t) : '';
    var badge = kind === 'Next' ? (other ? '<span class="nc-badge nc-badge-q">' + esc(when) + '</span>' : '<span class="nc-badge">' + esc(until(s.t)) + '</span>') : '';
    var f = V.face(s.stop);
    return '<a class="nc-row nc-' + kind.toLowerCase() + ' ' + f.cls + '" href="#d' + day + '" data-jump="' + s.uid + '">' +
      '<span class="nc-k">' + kind + '</span>' + badge +
      '<span class="nc-n">' + V.foodIcon(f) + partyTag(s) + esc(P.brief(s.stop).name || s.stop.name) + '</span>' +
      '<span class="nc-m">' + esc(P.brief(s.stop).time || s.stop.time) + (f.booked ? ' <span class="s-booked">Booked</span>' : '') + '</span></a>';
  }
  /* untimed stops still ahead today (max 2 shown), without the bag move (it has its own row) */
  function laterHTML(st) {
    var bi = st.phase === 'trip' ? N.bagInfo(st.day) : null;
    if (st.later) st = Object.assign({}, st, { later: st.later.filter(function (x) { return !P.parent[x.uid] && (!bi || x.uid !== bi.s.uid); }) });
    if (!st.later || !st.later.length) return '';
    var head = N.nextToday(st) ? 'Before that' : 'Later today', more = st.later.length - 2;
    // collapsed by default: one line of names, tap for times and what to do (less to read on the move)
    var names = st.later.slice(0, 2).map(function (s) { return esc(R.shortName(s.stop.name)); }).join(', ') + (more > 0 ? ' +' + more : '');
    return '<details class="nc-later"' + (C.laterOpen ? ' open' : '') + '><summary data-act="later"><span class="nc-k">' + head + '</span><span class="nc-ls">' + names + '</span></summary><ul>' + st.later.slice(0, 2).map(function (s) {
      return '<li><a href="#d' + st.day + '" data-jump="' + s.uid + '"><span class="nc-lt">' + esc(s.stop.time) + '</span><span class="nc-ln">' + partyTag(s) + esc(s.stop.name) +
        (s.stop.action ? '<span class="nc-la">' + esc(R.cardAction(s.stop)) + '</span>' : '') + '</span></a></li>'; }).join('') + '</ul>' +
      (more > 0 ? '<a class="nc-more" href="#d' + st.day + '" data-jump="' + st.later[2].uid + '">+' + more + ' more today</a>' : '') + '</details>';
  }
  /* The label names the stop only when it is not the Next row right above it (one fact, one home). */
  function navBtn(stop, st) {
    var t = stop && N.navTarget(stop); if (!t) return '';
    var shown = !!(st && st.next && st.next.stop === stop);
    return '<a class="btn btn-p btn-nav" href="' + esc(N.dirURL(t)) + '" target="_blank" rel="noopener" aria-label="Navigate to ' + esc(R.navName(stop)) + '">' + svgI('nav') + '<span class="bn-t">Navigate' + (shown ? '' : ' to ' + esc(R.navName(stop))) + '</span></a>';
  }
  /* Planner directions next to Navigate — readable with no signal (Maps can't route offline). */
  function wayHTML(s) {
    var w = R.wayLines(s); if (!w.length) return '';
    return '<div class="nc-way"><p class="nc-k">' + (R.isTrain(s.stop) ? 'Boarding' : 'Getting there') + ' · ' + esc(R.shortName(s.stop.name)) + '</p><ul>' +
      w.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + (navigator.onLine ? '' : '<p class="nc-off">Offline · Maps unavailable</p>') + '</div>';
  }
  /* today's bag move, unless it is over, past its cutoff, marked done, already the Now/Next row, or the Now stop already says it */
  function bagHTML(st) {
    var b = N.bagInfo(st.day); if (!b) return '';
    if (b.s.t != null && N.over(b.s, now())) return '';
    if (st.cur && /\bbags?\b|luggage/i.test(st.cur.stop.action || '')) return '';
    var by = /\bby (\d{1,2}:\d{2} [AP]M)/.exec(b.action); // the counter's cutoff: "by 2:00 PM"
    if (N.markOf(b.s) === 'done' || (by && now() >= T.jstAt(st.day, T.parseClock(by[1])))) return '';
    if ((st.cur && st.cur.uid === b.s.uid) || (st.next && st.next.uid === b.s.uid)) return '';
    return '<a class="nc-bags" href="#d' + st.day + '" data-jump="' + b.s.uid + '"><span class="nc-bi" aria-hidden="true">' + T.svgI('bag') + '</span><span><b>' + esc(b.action) + '</b>' + (b.key ? '<span class="nc-bk">' + esc(b.key) + '</span>' : '') + '</span></a>';
  }
  /* Split day: in one person's lane, the other's current/next solo stop as a quiet line. */
  function otherLaneHTML(st) {
    var me = N.partyMe(); if (!me) return '';
    var other = me === 'nic' ? 'elly' : 'nic', theirs = (P.stops[st.day] || []).filter(function (x) { return x.party === other && V.nextEligible(x); });
    if (!theirs.length) return '';
    var cn = N.curNext(N.sortTimed(theirs), st.t);
    var x = cn.cur || cn.next || (cn.last ? null : theirs[0]), nm = partyName(other); if (!x) return ''; // their day is over
    return '<a class="nc-other" href="#d' + st.day + '" data-jump="' + x.uid + '"><span class="who w-' + other + '">' + nm + '</span> ' + (cn.cur ? 'now' : 'next') + ' · ' + esc(x.stop.name) + ' <span class="nc-ot">' + esc(x.stop.time) + '</span></a>';
  }
  /* js/live.js (Firebase add-on) fills this: link status, Nic/Elly locations, trip alerts. */
  C.liveSlot = function () { var L = window.JP27_LIVE; try { return '<div class="live-slot">' + (L && L.html ? L.html() : '') + '</div>'; } catch (e) { return ''; } };
  /* One quiet line in the Now card pointing to the You sheet when something needs doing. */
  function liveNudge() {
    var L = window.JP27_LIVE, s = null; try { s = L && L.summary ? L.summary() : null; } catch (e) {}
    if (!s) return '';
    var msg = !s.who ? (s.revoked ? 'Re-link this phone' : 'Link this phone for alerts') : !s.alertsOn ? 'Trip alerts are off' : s.warn ? s.warn : '';
    if (!msg) return '';
    return '<button type="button" class="nc-nudge" data-act="me">' + svgI(!s.who ? 'link' : 'bell') + '<span>' + esc(msg) + '</span><span class="chev" aria-hidden="true">›</span></button>';
  }

  /* ---------------- Now card by phase ---------------- */
  function preHTML() {
    var dep = Date.parse(CFG.departure.iso);
    var h = '<div class="nc-top"><p class="nc-clock"><span class="live" aria-hidden="true"></span>Countdown</p><div class="wx-inline"></div></div>' +
      '<p class="now-big">' + esc(until(dep).replace(/^in /, '')) + '</p>' +
      '<p class="now-sub">' + esc(CFG.departure.label) + ' · ' + esc(CFG.departure.when) + '</p>';
    var dl = N.deadlines(3);
    if (dl.length) h += '<details class="now-dl"><summary>Coming up · ' + esc(dl[0].b.what) + '</summary><ul class="dl-list">' + dl.map(V.dlItemHTML).join('') + '</ul></details>';
    return h + liveNudge();
  }
  function postHTML() {
    return '<div class="nc-top"><p class="nc-clock">Trip complete</p></div><p class="now-big">9–21 Jan 2027</p>';
  }
  /* Live time budget (js/budget.js): time left at this stop, time in hand, the next optional stop, and the Here/Leaving taps. */
  function hm(m) { m = Math.abs(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) : ''); }
  function budgetHTML(b, st) {
    var r = b && b.here; if (!r || r.riding) return '';
    var nm = function (s) { return esc(R.shortName(s.stop.name)); }, ml = r.minLeft, h, meal = !!r.stop.stop._meal;
    if (r.anchor) {
      var ih = r.inHand, late = ml < 0 || ih < 0;
      h = '<div class="leave bud' + (late ? ' go vt-warning" data-risk="late' : ml < 10 ? ' soon' : '') + '">' +
        (ml < 0 ? ic('walk') + 'Leave now · ' + hm(ml) + ' late' : ic('clock') + 'Leave by ' + esc(fmtJST(r.leaveBy)) + ' · ' + hm(ml) + ' left') +
        '<small>' + (st && st.next && st.next.uid === r.anchor.uid ? '' : nm(r.anchor) + ' ' + esc(fmtJST(r.anchor.t)) + ' · ') + (ih >= 5 ? '<b>+' + hm(ih) + ' spare</b>' : ih < 0 ? '<b>' + hm(ih) + ' behind</b>' : 'on time') +
        (r.nextTravel && r.nextTravel.min && r.nextTravel.mode ? ' · next leg ' + (r.nextTravel.src === 'est' ? '~' + r.nextTravel.min + ' min' : r.nextTravel.min + ' min ' + esc(r.nextTravel.mode === 'transit' ? 'train' : r.nextTravel.mode)) : '') +
        (meal ? ' · protected meal ~' + hm(r.dwellMin) : '') + '</small></div>';
    } else {
      h = '<div class="leave bud' + (ml < 10 && ml >= 0 ? ' soon' : '') + '">' + ic('clock') + (ml >= 0 ? hm(ml) + ' left of ~' + hm(r.dwellMin) : hm(ml) + ' over ~' + hm(r.dwellMin)) + ' here' + (meal ? '<small>Protected sit-down meal</small>' : '') + '</div>';
    }
    var o = r.optional;
    if (o) {
      h += '<a class="nc-bud nc-opt o-' + o.verdict + '" href="#d' + b.day + '" data-jump="' + o.s.uid + '"><span class="ob">Optional</span> ' +
        (o.verdict === 'skip' ? '<b>Skip ' + nm(o.s) + '</b> · ' + esc(o.why)
          : '<b>' + nm(o.s) + (o.verdict === 'go' ? ' fits' : ' is tight') + '</b> · +' + hm(o.extra) + (o.cutoff != null ? ' · go by ' + esc(fmtJST(o.cutoff)) : '')) + '</a>';
    }
    return h;
  }
  function budgetBtn(b) {
    if (!b) return '';
    var s = b.here && b.here.tapped ? b.here.stop : b.cand, leaving = !!(b.here && b.here.tapped);
    if (!s) return '';
    return '<button class="btn btn-ic" data-act="' + (leaving ? 'bleave' : 'bhere') + '" data-day="' + b.day + '" data-k="' + esc(s.stop.name) + '" aria-label="' +
      (leaving ? 'Leaving ' : 'I’m at ') + esc(R.shortName(s.stop.name)) + '">' + svgI(leaving ? 'out' : 'pin') + '<span>' + (leaving ? 'Leaving' : 'I’m here') + '</span></button>';
  }
  function leaveHTML(lb) {
    return '<div class="leave' + (lb.go ? ' go vt-warning" data-risk="late' : lb.soon ? ' soon' : '') + '">' + (lb.go ? ic('walk') + 'Time to head out' : ic('clock') + 'Leave by ~' + esc(fmtJST(lb.leaveAt))) +
      '<small>~' + lb.est + ' min ' + (lb.walk ? 'walk' : 'by transit') + ' · ' + lb.km.toFixed(1) + ' km from ' + esc(lb.from) + '</small></div>';
  }
  /* "My location" follows the leave-by window: shown while leave-by shows, or (no known origin yet) once the next stop
     is within 90 min — the 60-min window plus a conservative trip. */
  function geoBtn() {
    var denied = N.geoDenied();
    return '<button class="btn btn-ic" data-act="geo" aria-label="' + (denied ? 'Location is off — try again' : 'Use my location for the leave-by time') + '">' + svgI('loc') + '<span>' + (denied ? 'Location off' : N.geoFresh() ? 'Update' : 'My location') + '</span></button>';
  }
  /* Navigate follows the budget: the next stop in this phone's chain (optional stops skipped) when it comes
     before the timed stop N.navPick would choose, or that timed stop itself once it is time to set off for it.
     A ride with no reservation is never the Next row, but Navigate may open its station.
     Falls back to N.navPick (N.state() itself is unchanged). */
  function navPickB(st, bud) {
    var pick = N.navPick(st);
    if (pick && !V.nextEligible(pick.s)) pick = null;
    if (!bud || st.flying) return pick;
    var h = bud.here, s = h ? h.next : bud.cand;
    if (bud.due) s = bud.due;
    if (!s || !(V.nextEligible(s) || (s.t > now() && V.face(s.stop).type !== 'optional')) || (h && s === h.stop) || !N.navTarget(s.stop)) return pick;
    if (pick && pick.s === s) return pick;
    var mine = N.mine(bud.day), si = mine.indexOf(s), pi = pick ? mine.indexOf(pick.s) : -1;
    if (si < 0) return pick;
    if (pick && pick.k !== 'Now' && pi >= 0 && pi < si) return pick;
    return { s: s, k: s.t != null && s.t > now() ? 'Next · ' + T.until(s.t) : h && s === h.next && h.nextTravel && !h.riding ? 'Next · ~' + h.nextTravel.min + ' min' : 'Next stop' };
  }
  function tripHTML(st, bud) {
    var budLeave = !!(bud && bud.here && bud.here.anchor);
    var lb = N.leaveBy(st), pick = navPickB(st, bud), tgt = pick ? pick.s.stop : null, today = N.nextToday(st), tomorrow = st.next && !today;
    var h = clockHead(st);
    if (st.flying) h += '<div class="nc-row nc-now"><span class="nc-k">Now</span><span class="nc-n">' + ic('plane') + 'In the air</span><span class="nc-m">' + esc(CFG.departure.label) + '</span></div>';
    if (st.cur) h += ncRow('Now', st.cur, st.day, st);
    h += bagHTML(st) + otherLaneHTML(st);
    if (tomorrow) h += laterHTML(st);
    if (st.next) h += ncRow('Next', st.next, st.nextDay, st);
    else if (st.home) h += '<div class="nc-row nc-next"><span class="nc-k">Next</span><span class="nc-badge">' + esc(until(st.home)) + '</span><span class="nc-n">' + ic('plane') + 'Flight home</span><span class="nc-m">' + esc(fmtJST(st.home)) + '</span></div>';
    if (!st.cur && !st.next && !st.home && !st.flying) h += '<p class="now-sub">Nothing timed left today.</p>';
    if (!tomorrow) h += laterHTML(st);
    h += budgetHTML(bud, st);
    if (lb) {
      if (!budLeave) h += leaveHTML(lb); // the budget's leave-by replaces the straight-line one
      if (lb.go && st.next) notify('lb-' + st.next.uid, 'Start heading out', st.next.stop.name + ' at ' + st.next.stop.time);
    }
    if (today && st.next.t - now() <= LS.get('leadMin', CFG.notifyLeadMin || 30) * 60000 && st.next.t > now()) notify('nx-' + st.next.uid, 'Next: ' + st.next.stop.name, st.next.stop.time + ' · ' + until(st.next.t));
    var showGeo = lb || (today && N.placeOf(st.next.stop) && st.next.t - now() <= 90 * 60000);
    var acts = (st.flying ? '' : navBtn(tgt, st)) + (tgt && !st.flying ? V.infoBtn(tgt) : '') + budgetBtn(bud) + (showGeo ? geoBtn() : '');
    if (pick && !navigator.onLine) h += wayHTML(pick.s);
    if (acts) h += '<div class="w-act nc-act">' + acts + '</div>';
    if (N.geoDenied() && showGeo) h += '<p class="fine">Location off · using the current stop.</p>';
    return h + liveNudge();
  }
  function nowHTML(st, bud) {
    var h = st.phase === 'pre' ? preHTML() : st.phase === 'post' ? postHTML() : tripHTML(st, bud);
    return '<section class="w nowcard" aria-label="Now and next">' + h + '</section>';
  }
  /* phone, on a day other than today: a one-line "back to today" pill so the day itself comes first */
  function compactNowHTML(st) {
    var n = N.nextToday(st) ? st.next : null;
    return '<section class="w nowcard compact" aria-label="Now and next"><a class="nc-mini" href="#d' + st.day + '" data-jump="' + esc((st.cur || st.next || {}).uid || '') + '">' +
      '<span class="nc-clock"><span class="live" aria-hidden="true"></span>' + esc(fmtJST(st.t)) + '</span>' +
      '<span class="nc-mini-t">' + (st.cur ? '<span class="nc-k">Now</span> ' + esc(st.cur.stop.name) : n ? '<span class="nc-k">Next</span> ' + esc(n.stop.name) + ' · ' + esc(until(n.t)) : 'Back to today') + '</span>' +
      '<span class="nc-go">Today ›</span></a></section>';
  }

  /* ---------------- the tick ---------------- */
  var lastAnnounce = '', lastToday = null;
  C.renderLive = function () {
    var st = todayState(), route = T.router.route;
    var bud = st.phase === 'trip' && T.budget ? T.budget.live(st) : null;
    var html = nowHTML(st, bud);
    // 1. Now card: desktop side column, phone top slot (compact pill on other days, split-day filter on today)
    T.paintSlot($('#now-d'), html);
    var pfTop = st.phase === 'trip' && route.view === 'day' && route.day === st.day ? V.partyFilterHTML(P.day(st.day)) : '';
    T.paintSlot($('#now-m'), (route.view !== 'day') ? '' : (st.phase === 'trip' && route.day !== st.day) ? compactNowHTML(st) : (pfTop ? '<div class="pf-top">' + pfTop + '</div>' : '') + html);
    // 2. side column: booking windows, You & alerts; the open You sheet
    T.paintSlot($('#dl-d'), st.phase === 'pre' ? V.deadlinesHTML(6) : (st.phase === 'trip' ? V.deadlinesHTML(3, 'Still to do') : ''));
    var ld = $('#live-d'); if (ld) T.paintSlot(ld, '<section class="w" aria-label="Together and alerts"><h2 class="w-h">You &amp; alerts</h2>' + C.liveSlot() + '</section>');
    var mb = $('#me-b'); if (mb && $('#mesheet').open && T.sheet.open === 'me') T.paintSlot(mb, C.liveSlot() + V.meLinks());
    // 3. weather chips, timeline marks, next bar
    W.render();
    C.highlightNow(st);
    C.nextBar(st, bud);
    // 4. screen readers: announce only when the next stop changes, not every 30 s tick
    var say = st.phase === 'trip' && st.next ? 'Next: ' + st.next.stop.name + ', ' + st.next.stop.time + (st.nextDay !== st.day ? ', ' + T.dayWord(st.next.t) : '') : '';
    if (say !== lastAnnounce) { lastAnnounce = say; var sr = $('#sr-live'); if (sr && T.router.rendered) sr.textContent = say; }
    // 5. left open across midnight (or resumed next morning): follow the new day if we were on "today"
    var td = st.phase === 'trip' ? st.day : null;
    if (lastToday !== null && td !== lastToday) {
      T.app.buildNav();
      // the Map tab opens lastDay, so it moves on too, whichever view was left open; a day picked on purpose stays
      if (td && T.router.lastDay === lastToday) T.router.lastDay = td;
      if ((route.view === 'day' || route.view === 'map') && route.day === lastToday && td) {
        lastToday = td; T.router.lastDay = td; location.hash = (route.view === 'map' ? '#map-' : '#d') + td; return;
      }
    }
    lastToday = td;
  };
  /* Phone: once the Now card scrolls away, a slim "Next · Navigate" bar docks above the tab bar. */
  C.nextBar = function (st, bud) {
    var bar = $('#nextbar'); if (!bar) return;
    st = st || todayState();
    var route = T.router.route, pick = st.phase === 'trip' && route.view === 'day' && route.day === st.day ? navPickB(st, bud) : null;
    document.body.classList.toggle('has-next', !!pick);
    if (!pick) { T.paintSlot(bar, ''); bar.classList.remove('show'); bar.inert = true; return; }
    var t = N.navTarget(pick.s.stop), nm = R.navName(pick.s.stop);
    T.paintSlot(bar, '<a class="nb-i" href="#d' + st.day + '" data-jump="' + pick.s.uid + '"><span class="nb-k">' + esc(pick.k) + '</span><span class="nb-n">' + esc(nm) + '</span></a>' +
      '<a class="nb-go" href="' + esc(N.dirURL(t)) + '" target="_blank" rel="noopener" aria-label="Navigate to ' + esc(nm) + '">' + svgI('nav') + '<span class="nb-gt">Go</span></a>');
    // On first load measure after the weather chip and the rest of the view
    // have been inserted. Otherwise the browser lays out the whole day twice.
    if (window.JP27.ready) C.nextBarVis();
    else requestAnimationFrame(C.nextBarVis);
  };
  C.nextBarVis = function () {
    var bar = $('#nextbar'), card = $('#now-m .nowcard'); if (!bar) return;
    var show = !!bar.innerHTML && !!card && !card.classList.contains('compact') && card.getBoundingClientRect().bottom < 60;
    bar.classList.toggle('show', show); bar.inert = !show;
  };
  /* timeline: today's current stop (is-now), started ones (is-past), the next stop (is-next, may be on the next day) */
  C.highlightNow = function (st) {
    $$('#view :is(.it,.transit-leg):is(.is-now,.is-next,.is-past)').forEach(function (e) { e.classList.remove('is-now', 'is-next', 'is-past'); });
    var route = T.router.route; if (st.phase !== 'trip' || route.view !== 'day') return;
    if (route.day === st.day) {
      N.timed(st.day).forEach(function (s) {
        var el = document.getElementById(s.uid); if (!el) return;
        if (st.cur && s.uid === st.cur.uid) el.classList.add('is-now');
        else if (s.t < st.t) el.classList.add('is-past');
      });
    }
    if (st.next && st.nextDay === route.day) { var n = document.getElementById(st.next.uid); if (n) n.classList.add('is-next'); }
  };
})(window.TripApp);
