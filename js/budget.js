/* budget: the live time budget for today. How long you have at the stop you're at, when to leave for the next
   fixed time, how much time is in hand (or how far behind), and whether the next optional stop still fits.
   Interface: Budget.live(st) · Budget.visits() · Budget.checkIn(day, name, 'arrive'|'leave') · Budget.dwell(day, stop)
   · Budget.travel(day, a, b) · Budget.leaveDirect(day, a, b).
   Reads the plan (stops, times, optional flags) and CFG.budget (Nic's estimates, not planner text). No DOM.
   "Actual" comes only from Here / Leaving taps (jp27.visits); without taps it assumes you are on plan. */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, N = T.nowModel, LS = T.LS, now = T.now;
  var B = T.budget = {};
  function CFGB() { return (T.CFG && T.CFG.budget) || {}; }
  var key = B.key = function (day, name) { return day + '|' + name; };

  /* ---------------- taps: jp27.visits = { "day|stop": {a: ms, l: ms} } ---------------- */
  B.visits = function () { return LS.get('visits', {}); };
  B.checkIn = function (day, name, what) {
    var v = B.visits(), k = key(day, name), t = now();
    if (what === 'arrive') {
      // arriving somewhere closes any visit still open that day (a forgotten "Leaving")
      Object.keys(v).forEach(function (x) { if (x.indexOf(day + '|') === 0 && v[x].a && !v[x].l && x !== k) v[x].l = t; });
      v[k] = { a: t };
    } else if (what === 'leave') {
      v[k] = v[k] || { a: t }; v[k].l = t;
    }
    LS.set('visits', v);
  };

  /* ---------------- how long a stop takes (minutes) ----------------
     0. a protected sit-down meal's minutes (overrides.json mealBlocks, set on stop._meal by js/plan.js)
     1. CFG.budget.stay["day|name"] (Nic's number)  2. a planner time range ("5:10–6:40 PM")
     3. a duration in the planner's action ("About 2 hours inside", "35 min")  4. CFG.budget.stayByType  5. default */
  function rangeMin(time) {
    var m = /(\d{1,2}):(\d{2})\s*(AM|PM)?\s*[–-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/.exec(time || '');
    if (!m) return null;
    var ap1 = m[3] || m[6], a = (+m[1]) % 12 + (ap1 === 'PM' ? 12 : 0), b = (+m[4]) % 12 + (m[6] === 'PM' ? 12 : 0);
    var d = (b * 60 + (+m[5])) - (a * 60 + (+m[2]));
    return d > 0 && d < 600 ? d : null;
  }
  function actionMin(text) {
    var t = String(text || ''), h = /\b(\d+(?:\.\d+)?|one|two|three)\s*(?:hours?|hrs?)\b/i.exec(t);
    if (h) return Math.round(({ one: 1, two: 2, three: 3 }[h[1].toLowerCase()] || +h[1]) * 60);
    var m = /\b(\d{2,3})\s*-?\s*min\b/i.exec(t);
    return m ? +m[1] : null;
  }
  B.dwell = function (day, stop) {
    var C = CFGB(), k = key(day, stop.name);
    if (stop._meal && stop._meal.minutes) return { min: stop._meal.minutes, src: 'meal' };
    if (C.stay && C.stay[k] != null) return { min: C.stay[k], src: 'est' };
    var r = rangeMin(stop.time); if (r != null) return { min: r, src: 'plan' };
    var a = actionMin(stop.action); if (a != null) return { min: a, src: 'plan' };
    var types = C.stayByType || [], txt = (stop.typeLabel || '') + ' ' + stop.name;
    for (var i = 0; i < types.length; i++) if (new RegExp(types[i][0], 'i').test(txt)) return { min: types[i][1], src: 'est' };
    return { min: C.stayDefault || 30, src: 'est' };
  };

  /* ---------------- travel between two stops (minutes) ----------------
     1. CFG.budget.travel["day|to"] (Google Maps door to door, chosen mode)  2. the planner's own minutes on the route map
     3. the straight-line leave-by guess. */
  function km(a, b) {
    var r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * 6371 * Math.asin(Math.sqrt(x));
  }
  var mapCache = {};
  function mapLegs(day) {
    if (mapCache._trip !== P.trip) mapCache = { _trip: P.trip }; // a plan update rebuilds the legs
    var k = day + '|' + N.partyPick();
    if (!(k in mapCache)) { var m = null; try { m = T.maproute && T.maproute.build(day, N.partyMe() || 'all'); } catch (e) {} mapCache[k] = m ? m.legs : []; }
    return mapCache[k];
  }
  B.travel = function (day, a, b) {
    var C = CFGB(), tk = key(day, b.stop.name);
    if (C.travel && C.travel[tk]) return { min: C.travel[tk][0], mode: C.travel[tk][1], src: 'maps' };
    var leg = mapLegs(day).filter(function (l) { return l.from === a.uid && l.to === b.uid && l.minutes; })[0];
    if (leg) return { min: leg.minutes, mode: leg.mode, src: 'plan' };
    var pa = N.placeOf(a.stop), pb = N.placeOf(b.stop);
    if (!pa || !pb) return { min: 0, mode: '', src: 'none' };
    var L = T.CFG.leaveBy, d = km(pa, pb);
    if (d < 0.05) return { min: 0, mode: 'walk', src: 'est' };
    return d < L.walkMaxKm ? { min: Math.ceil(d / L.walkKmh * 60), mode: 'walk', src: 'est' }
      : { min: Math.ceil(d / L.transitKmh * 60 + L.transitBufferMin), mode: 'transit', src: 'est' };
  };
  function bufMs() { var b = CFGB().bufferMin; return (b == null ? 5 : b) * 60000; }
  /* On a timed ride (train, bus) you are not at its place: the boarding station says nothing about how far the next stop is. */
  function riding(s) { return !!s && s.t != null && R.isTrain(s.stop); }
  /* The last moment to set off straight from a to the timed stop b, whatever is planned in between:
     the planned departure or start − travel − buffer, whichever is earlier (null = can't tell; no a = you could be anywhere, so only the plan's word counts). */
  B.leaveDirect = function (day, a, b) {
    var plan = N.leavePlan(b), est = a && !riding(a) ? b.t - B.travel(day, a, b).min * 60000 - bufMs() : null;
    return plan == null ? est : est == null ? plan : Math.min(plan, est);
  };

  /* ---------------- today's chain ----------------
     This phone's stops in planner order, without optional, moved, other-block or bag stops. Back-to-back
     alternatives (two "Dinner" picks in a row) count once: CFG.budget.stay sets the second one to 0. */
  B.chain = function (day) {
    return N.mine(day).filter(function (s) { return !s.stop.optional && !s.stop.moved && !s.ob && !R.isBag(s.stop); });
  };
  function notDone(s) { return N.markOf(s) !== 'done'; }
  /* optional stops you could still add: not a backup folded under its main stop, not one marked done */
  function optionalAhead(day, fromUid) {
    var all = N.mine(day), i = 0, out = [];
    for (; i < all.length; i++) if (all[i].uid === fromUid) break;
    for (i++; i < all.length; i++) if (all[i].stop.optional && !all[i].stop.moved && !all[i].ob && !P.parent[all[i].uid] && notDone(all[i])) out.push(all[i]);
    return out;
  }

  /* ---------------- the live numbers ----------------
     here = the stop you tapped Here at (or, without taps, the current timed stop) · anchor = the next stop with a clock time.
     leaveBy = anchor time − travel and planned stays in between − buffer, or the planned departure if that is earlier
     · inHand = leaveBy − planned leave from here · riding = on a timed train or bus, so the times mean nothing
     · due = the next timed stop once it is time to set off straight to it (only one Navigate can open). A stop marked done is never cand, next or anchor. */
  B.live = function (st) {
    if (!st || st.phase !== 'trip' || st.flying) return null;
    var day = st.day, dd = P.day(day);
    if (dd && dd.partyFilter && dd.partyFilter.length && !N.partyMe()) return null; // split day, lane unknown
    var chain = B.chain(day); if (!chain.length) return null;
    var V = B.visits(), t = now(), C = CFGB();
    var hi = -1, tapped = false, lastLeft = -1;
    chain.forEach(function (s, i) {
      var v = V[key(day, s.stop.name)];
      if (v && v.a) { if (!v.l && notDone(s)) { hi = i; tapped = true; } else lastLeft = i; }
    });
    // a forgotten "Leaving": the stay is over and a later timed stop started 30+ min ago, so follow the clock again
    if (tapped && t > V[key(day, chain[hi].stop.name)].a + B.dwell(day, chain[hi].stop).min * 60000 &&
      chain.some(function (s, i) { return i > hi && s.t != null && t - s.t > 30 * 60000; })) {
      lastLeft = Math.max(lastLeft, hi); hi = -1; tapped = false;
    }
    if (hi < 0 && st.cur) { var ci = chain.indexOf(st.cur); if (ci > lastLeft) hi = ci; }
    // where you are in the chain: here, else the last stop left or, if later, the last one the clock has started
    var from = hi >= 0 ? hi : lastLeft;
    if (hi < 0) chain.forEach(function (s, i) { if (s.t != null && s.t <= t) from = Math.max(from, i); });
    var ahead = chain.slice(from + 1).filter(notDone);
    // the stop a "Here" tap would check in at: the current one, else right after the last one left, else the next timed stop
    var cand = null;
    if (!tapped) {
      if (hi >= 0) cand = chain[hi];
      else if (lastLeft >= 0) cand = ahead[0] || null;
      else if (N.nextToday(st) && chain.indexOf(st.next) >= 0 && st.next.t - t < 45 * 60000) cand = st.next;
      else cand = (st.later || []).filter(function (s) { return chain.indexOf(s) >= 0; })[0] || null; // an untimed stop you may be at
    }
    var out = { day: day, here: null, cand: cand, tapped: tapped, due: null };
    var anchor = ahead.filter(function (s) { return s.t != null && (hi >= 0 || s.t > t); })[0]; // the next stop with a clock time
    if (anchor && N.navTarget(anchor.stop)) { var go = B.leaveDirect(day, hi >= 0 || from === lastLeft ? chain[from] : null, anchor); if (go != null && t >= go) out.due = anchor; }
    if (hi < 0) return out;
    var here = chain[hi], v0 = V[key(day, here.stop.name)] || {};
    var arrived = v0.a || here.t; if (arrived == null) return out;
    var dw = B.dwell(day, here.stop), plannedLeave = arrived + dw.min * 60000;
    var res = { stop: here, arrivedAt: arrived, tapped: tapped, dwellMin: dw.min, dwellSrc: dw.src, plannedLeave: plannedLeave, minIn: Math.round((t - arrived) / 60000), riding: riding(here), next: ahead[0] || null };
    if (anchor) {
      var need = 0, first = null, prev = here;
      for (var k = 0; ; k++) {
        var tr = B.travel(day, prev, ahead[k]); need += tr.min; first = first || tr;
        if (ahead[k] === anchor) break;
        prev = ahead[k]; need += B.dwell(day, prev.stop).min;
      }
      var leaveBy = anchor.t - need * 60000 - bufMs(), plan = N.leavePlan(anchor);
      if (plan != null) leaveBy = Math.min(leaveBy, plan);
      res.anchor = anchor; res.leaveBy = leaveBy; res.nextTravel = out.due ? B.travel(day, here, anchor) : first; // the leg Navigate opens
      res.minLeft = Math.round((leaveBy - t) / 60000);
      res.inHand = Math.round((leaveBy - Math.max(plannedLeave, t)) / 60000);
      res.hard = !!(anchor.stop.status && anchor.stop.status.kind === 'booked');
    } else {
      res.minLeft = Math.round((plannedLeave - t) / 60000);
      if (res.next) res.nextTravel = B.travel(day, here, res.next);
    }
    // the nearest optional stop ahead: go / tight / skip
    // only optional stops before the next fixed time count; one whose cutoff has passed just drops out
    var segEnd = res.anchor ? N.mine(day).indexOf(res.anchor) : Infinity;
    var o = optionalAhead(day, here.uid).filter(function (x) {
      if (N.mine(day).indexOf(x) > segEnd) return false;
      var c = (C.optional || {})[key(day, x.stop.name)] || {};
      return !c.skipAfter || Math.max(plannedLeave, t) <= T.jstAt(day, T.parseClock(c.skipAfter));
    })[0];
    if (o) {
      var oc = (C.optional || {})[key(day, o.stop.name)] || {}, extra = oc.extra || (B.dwell(day, o.stop).min + 10);
      var cut = oc.skipAfter ? T.jstAt(day, T.parseClock(oc.skipAfter)) : null, spare = res.inHand;
      var startAt = Math.max(plannedLeave, t), verdict;
      if (cut != null && startAt > cut) verdict = 'skip';
      else if (spare == null) verdict = cut != null ? 'go' : 'tight';
      else verdict = spare >= extra ? 'go' : spare >= extra - 10 ? 'tight' : 'skip';
      res.optional = { s: o, extra: extra, cutoff: cut, verdict: verdict, why: spare != null && spare < extra ? 'needs +' + extra + ' min, ' + Math.max(spare, 0) + ' spare' : '', note: oc.note || '' };
    }
    out.here = res;
    return out;
  };
})(window.TripApp);
