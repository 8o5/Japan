/* plan: the loaded plan. Planner text (data/trip.json, verbatim) + dated overrides + places, indexed by day.
   Interface: Plan.set(trip, overrides, places) · Plan.day(n) · Plan.panel(id) · Plan.dayLabel(d)
   and the read-only fields trip, days, stops, flat, places, cities, info, confs. No DOM. */
(function (T) {
  'use strict';
  var P = T.plan = {
    trip: null, days: [], stops: {}, flat: {}, // stops[day] = [{uid, stop, party, ob, day, t(ms|null)}]; flat[day] = stops + routes in planner order
    places: {}, cities: {}, info: {}, panelRefs: {}, overrides: [], confs: null, optionalStops: [], moveStops: [], dropStops: [], mealBlocks: {}, addStops: [], splitDays: [], planB: []
  };

  /* Accepts the whole overrides.json / places.json objects (static files or backend.loadTrip()), {} or a legacy
     overrides array. A places payload without .places keeps the previous cities. */
  P.set = function (trip, overrides, places) {
    P.trip = T.clone(trip);
    P.overrides = Array.isArray(overrides) ? overrides : ((overrides && overrides.overrides) || []);
    P.confs = (overrides && !Array.isArray(overrides) && overrides.confirmations) || null;
    P.optionalStops = (overrides && !Array.isArray(overrides) && overrides.optionalStops && overrides.optionalStops.items) || [];
    P.moveStops = (overrides && !Array.isArray(overrides) && overrides.moveStops && overrides.moveStops.items) || [];
    P.dropStops = (overrides && !Array.isArray(overrides) && overrides.dropStops && overrides.dropStops.items) || [];
    P.mealBlocks = (overrides && !Array.isArray(overrides) && overrides.mealBlocks) || {};
    P.addStops = (overrides && !Array.isArray(overrides) && overrides.addStops && overrides.addStops.items) || [];
    P.splitDays = (overrides && !Array.isArray(overrides) && overrides.splitDays && overrides.splitDays.items) || [];
    P.planB = (overrides && !Array.isArray(overrides) && overrides.planB && overrides.planB.items) || [];
    if (places && places.places) { P.places = places.places; P.cities = places.cities || P.cities || {}; P.info = places.info || {}; P.panelRefs = places.panelRefs || {}; }
    else { P.places = places || P.places || {}; }
    var settings = (overrides && overrides.planner) || {};
    P.picks = settings.picks || {};
    T.CFG.budget = settings.budget || {};
    T.CFG.departure = settings.departure || { iso: '', label: '', when: '' };
    T.CFG.tripEnd = settings.tripEnd || '';
    T.CFG.title = settings.title;
    P.display = (overrides && overrides.display) || {};
    P.byUid = Object.create(null);
    P.stops = {}; P.flat = {};
    applyOverrides(); index();
    indexDisplay();
    // Place data is shared with the loader's copy. Clone only the changed links.
    var fixes = (overrides && overrides.placeLinks) || [];
    var tips = (overrides && overrides.placeTips) || [];
    if (fixes.length || tips.length) P.info = Object.assign({}, P.info);
    tips.forEach(function (o) {
      var info = P.info[o.name];
      if (!info || info.tip !== o.find) console.warn('Unmatched place tip', o.id);
      else P.info[o.name] = Object.assign({}, info, { tip: o.replace });
    });
    fixes.forEach(function (o) {
      var info = P.info[o.name];
      if (!info || !info.links) return;
      P.info[o.name] = Object.assign({}, info, { links: info.links.map(function (pair) {
        return pair[1] === o.find ? [o.label || pair[0], o.replace] : pair;
      }) });
    });
  };
  P.day = function (n) { return P.trip.days.filter(function (d) { return d.day === n; })[0]; };
  P.panel = function (id) { return P.trip.panels.filter(function (p) { return p.id === id; })[0]; };
  /* "Thu 14 Jan" — the first part of the planner's day eyebrow */
  P.dayLabel = function (d) { return d.eyebrow.split(' · ')[0]; };

  /* ---------------- overrides (verbatim find → replace, applied at load) ---------------- */
  var HTML_KEYS = { html: 1, more: 1, paras: 1, items: 1, notes: 1, start2: 1, title: 1, spec: 1, meta: 1, glance: 1, note: 1 };
  var OWNER_KINDS = { stop: 1, notice: 1, route: 1, nearby: 1, booking: 1, group: 1, confirmed: 1 };
  /* Wrap the changed words of a replacement in <mark class="upd-t"> (whole words; never across a tag). */
  function markDiff(find, rep) {
    var i = 0; while (i < find.length && i < rep.length && find[i] === rep[i]) i++;
    while (i > 0 && !/[\s(]/.test(rep[i - 1])) i--;
    var j = 0; while (j < find.length - i && j < rep.length - i && find[find.length - 1 - j] === rep[rep.length - 1 - j]) j++;
    while (j > 0 && !/\s/.test(rep[rep.length - j - 1])) j--;
    while (j < rep.length - i && /\s/.test(rep[rep.length - j - 1])) j++;
    var mid = rep.slice(i, rep.length - j);
    if (!mid || /[<>]/.test(mid)) return rep;
    return rep.slice(0, i) + '<mark class="upd-t">' + mid + '</mark>' + rep.slice(rep.length - j);
  }
  function applyOverrides() {
    var TRIP = P.trip, applied = [];
    // Reuse document order across edits. Read the current string from its
    // parent each time so overlapping overrides and occurrence counts agree.
    var fields = new WeakMap();
    function inventory(root) {
      if (fields.has(root)) return fields.get(root);
      var list = [], stops = [];
      function walk(o, owner, row, isHtml) {
        if (o.kind === 'stop') stops.push(o);
        var array = Array.isArray(o);
        Object.keys(o).forEach(function (k) {
          if (k[0] === '_') return;
          var v = o[k], html = array ? isHtml : !!HTML_KEYS[k];
          if (typeof v === 'string') {
            list.push({ o: o, key: k, html: html && k !== 'title', owner: owner, row: row });
          } else if (v && typeof v === 'object') {
            walk(v, OWNER_KINDS[v.kind] ? v : owner, v.key !== undefined && v.html !== undefined ? v : row, html);
          }
        });
      }
      walk(root, root, null, false);
      var result = { strings: list, stops: stops };
      fields.set(root, result);
      return result;
    }
    P.overrides.forEach(function (ov) {
      var roots = typeof ov.day === 'number' ? TRIP.days.filter(function (d) { return d.day === ov.day; })
        : TRIP.panels.filter(function (p) { return p.id === ov.day; });
      if (ov.stop) {
        var found = [];
        // Match the current name, since an earlier edit may have renamed a stop.
        roots.forEach(function (root) {
          inventory(root).stops.forEach(function (s) { if (s.name === ov.stop) found.push(s); });
        });
        roots = found;
      }
      var hits = 0, seen = 0, info = { id: ov.id, date: ov.date, reason: ov.reason };
      var repHtml = markDiff(ov.find, String(ov.replace).replace(/&(?![a-z#0-9]+;)/gi, '&amp;'));
      function tag(o) {
        if (!o._upd) Object.defineProperty(o, '_upd', { value: [], enumerable: false, writable: true });
        if (o._upd.indexOf(info) < 0) o._upd.push(info);
      }
      roots.forEach(function (r) {
        // A status token like "target" can also occur in a time or an HTML attribute.
        if (ov.field === 'status.kind') {
          if (ov.stop && r.status && r.status.kind === ov.find) {
            r.status.kind = ov.replace; tag(r); hits++;
          }
        } else if (!ov.field) {
          inventory(r).strings.forEach(function (slot) {
            var o = slot.o, k = slot.key, v = o[k];
            if (v.indexOf(ov.find) < 0 || (ov.occurrence && ++seen !== ov.occurrence)) return;
            o[k] = v.split(ov.find).join(slot.html ? repHtml : ov.replace);
            if (ov.rail && k === 'html' && Array.isArray(o.rail)) {
              o.rail = ov.rail;
              fields = new WeakMap(); // changing the subtree invalidates parent indexes too
            }
            hits++; tag(slot.owner); if (slot.row) tag(slot.row);
          });
        }
      });
      applied.push({ id: ov.id, hits: hits });
    });
    TRIP._overrideReport = applied;
    if (applied.some(function (a) { return !a.hits; })) console.warn('Overrides not applied:', applied.filter(function (a) { return !a.hits; }));
    applyDrops();
    applyOptional();
    applyMoves();
    applyMeals();
    applyAdds();
    applySplits();
  }

  /* Stops Nic cut (overrides.json "dropStops": [{day, stop}]): the stop, the walk line right before it and, if that
     empties a block, the block itself are removed from the effective plan. trip.json stays verbatim. Matches by day +
     exact name, exactly one stop, never a booked one; anything else is left alone and reported. */
  function applyDrops() {
    var TRIP = P.trip, report = [];
    P.dropStops.forEach(function (m) {
      var day = TRIP.days.filter(function (d) { return d.day === m.day; })[0], hits = [];
      function scan(b, items) {
        items.forEach(function (it, i) {
          if (!it) return;
          if (it.kind === 'party' && it.items) scan(b, it.items);
          else if (it.kind === 'stop' && it.name === m.stop) hits.push({ b: b, arr: items, i: i, it: it });
        });
      }
      if (day) day.blocks.forEach(function (b) { scan(b, b.items); });
      var ok = hits.length === 1 && !(hits[0].it.status && hits[0].it.status.kind === 'booked');
      if (ok) {
        var h = hits[0], at = h.i, n = 1;
        if (at > 0 && h.arr[at - 1].kind === 'walk') { at--; n = 2; }
        h.arr.splice(at, n);
        // keepBlock: the block's other items (e.g. an if-it-goes-wrong note) stay, under the block's heading
        if (!m.keepBlock && !h.b.items.some(function (x) { return x.kind === 'stop' || (x.kind === 'party' && x.items && x.items.length); })) day.blocks.splice(day.blocks.indexOf(h.b), 1);
      }
      report.push({ id: m.id, dropped: ok, found: hits.length });
    });
    TRIP._dropReport = report;
    if (report.some(function (r) { return !r.dropped; })) console.warn('Stop drops not applied:', report.filter(function (r) { return !r.dropped; }));
  }

  /* Stops Nic marked optional (overrides.json "optionalStops": [{day, stop}]): the stop object gets optional = true,
     exactly as if the planner had tagged it, so the Now model, the day view and the route map all treat it as optional.
     Booked stops are never touched. Matches by day + exact stop name; anything that doesn't match is reported. */
  function applyOptional() {
    var TRIP = P.trip, report = [];
    P.optionalStops.forEach(function (o) {
      var hits = 0, skipped = 0;
      TRIP.days.filter(function (d) { return d.day === o.day; }).forEach(function (d) {
        (function rec(x) {
          if (Array.isArray(x)) x.forEach(rec);
          else if (x && typeof x === 'object') {
            if (x.kind === 'stop' && x.name === o.stop) {
              if (x.status && x.status.kind === 'booked') skipped++;
              else { x.optional = true; Object.defineProperty(x, '_optBy', { value: { id: o.id, date: o.date, reason: o.reason }, enumerable: false, writable: true, configurable: true }); hits++; }
            }
            for (var k in x) if (k[0] !== '_') rec(x[k]);
          }
        })(d.blocks);
      });
      report.push({ id: o.id, hits: hits, skippedBooked: skipped });
    });
    TRIP._optionalReport = report;
    if (report.some(function (r) { return !r.hits; })) console.warn('Optional marks not applied:', report.filter(function (r) { return !r.hits; }));
  }

  /* Structural moves (overrides.json "moveStops": [{day, stop, after | before, walk, time, carry, dropRoute, beforeRoute}]):
     lift the stop, and the walk line right before it, out of its place in the planner's order and put it straight
     after the `after` stop (or in front of the `before` stop; beforeRoute: also in front of that stop's route card),
     with a walk line in front. carry: N following non-stop items (nearby note, route out) move with it; dropRoute:
     the route card in front of its old place goes (Nic, Dec 10 2026: Tsukiji as breakfast before teamLab).
     Matches by day + exact name, exactly one of each; otherwise nothing moves and it is reported. */
  function applyMoves() {
    var TRIP = P.trip, report = [];
    P.moveStops.forEach(function (m) {
      var day = TRIP.days.filter(function (d) { return d.day === m.day; })[0], lists = [], src = [], dst = [];
      function collect(items) { lists.push(items); items.forEach(function (it) { if (it && it.kind === 'party' && it.items) collect(it.items); }); }
      if (day) day.blocks.forEach(function (b) { collect(b.items); });
      lists.forEach(function (arr) {
        arr.forEach(function (it, i) {
          if (!it || it.kind !== 'stop') return;
          if (it.name === m.stop) src.push({ arr: arr, i: i });
          if (it.name === (m.after || m.before)) dst.push({ arr: arr, i: i });
        });
      });
      var ok = src.length === 1 && dst.length === 1 && !(src[0].arr[src[0].i].status && src[0].arr[src[0].i].status.kind === 'booked');
      if (ok) {
        // carry: N non-stop items after the stop travel with it (its nearby note and the route out of it);
        // dropRoute: the route card in front of the stop's old place is removed (it led there and nowhere else now)
        var stop = src[0].arr[src[0].i], from = src[0].arr, at = src[0].i, n = 1, extra = [];
        for (var c = 1; c <= (m.carry || 0) && from[at + c] && from[at + c].kind !== 'stop'; c++) { extra.push(from[at + c]); n++; }
        if (at > 0 && (from[at - 1].kind === 'walk' || (m.dropRoute && from[at - 1].kind === 'route'))) { at--; n++; }
        from.splice(at, n);
        var to = dst[0].arr, anchor = to.filter(function (x) { return x.kind === 'stop' && x.name === (m.after || m.before); })[0], ai = to.indexOf(anchor);
        var ins = (m.walk ? [{ kind: 'walk', time: '', text: m.walk }, stop] : [stop]).concat(extra);
        if (m.before) { if (m.beforeRoute && ai > 0 && to[ai - 1].kind === 'route') ai--; to.splice.apply(to, [ai, 0].concat(ins)); }
        else to.splice.apply(to, [ai + 1, 0].concat(ins));
        if (m.time) stop.time = m.time;
        if (!stop._upd) Object.defineProperty(stop, '_upd', { value: [], enumerable: false, writable: true });
        stop._upd.push({ id: m.id, date: m.date, reason: m.reason });
      }
      report.push({ id: m.id, moved: ok, found: [src.length, dst.length] });
    });
    TRIP._moveReport = report;
    if (report.some(function (r) { return !r.moved; })) console.warn('Stop moves not applied:', report.filter(function (r) { return !r.moved; }));
  }

  /* Protected sit-down meals (overrides.json "mealBlocks", Nic, Dec 8 2026). After drops, optional marks and moves.
     protect: [{day, stop, minutes}] marks an existing stop (exactly one by day + exact name): a 'Meal' flag, the
       "updated" tag and stop._meal = {minutes}, which js/budget.js uses as the stay (no minutes = the stop's own range).
     add: [{id, day, after | before, time, name, typeLabel, minutes, snack?, …}] inserts a new stop straight after `after`
       (or before `before` and the walk line in front of it; beforeRoute: true also steps in front of a route card there,
       so the route's legs start at the new stop), in the same list, so it joins that stop's party lane.
       Its text is app text, escaped here; lat/lng go into P.places under the new name (places.json is never overwritten).
     Anything that doesn't match exactly one stop is left alone and reported. */
  function mealDur(m) { var h = Math.floor(m / 60), q = m % 60, f = { 0: '', 15: '¼', 30: '½', 45: '¾' }[q]; return f == null ? m + ' min' : h ? h + f + ' h' : m + ' min'; }
  function mealFlag(text) { return { kind: 'ok', key: 'Meal', html: T.esc(text) }; }
  function mealMark(stop, m, added) {
    Object.defineProperty(stop, '_meal', { value: { minutes: m.minutes || null, id: m.id, added: !!added }, enumerable: false, writable: true, configurable: true });
    if (!stop._upd) Object.defineProperty(stop, '_upd', { value: [], enumerable: false, writable: true });
    stop._upd.push({ id: m.id, date: m.date || P.mealBlocks.date, reason: m.reason || 'Protected sit-down meal (Nic, Dec 8 2026)' });
  }
  function applyMeals() {
    var TRIP = P.trip, M = P.mealBlocks || {}, report = [], esc = T.esc;
    function find(dayN, name) {
      var day = TRIP.days.filter(function (d) { return d.day === dayN; })[0], hits = [];
      function scan(items) { items.forEach(function (it, i) { if (!it) return; if (it.kind === 'party' && it.items) scan(it.items); else if (it.kind === 'stop' && it.name === name) hits.push({ arr: items, i: i, it: it }); }); }
      if (day) day.blocks.forEach(function (b) { scan(b.items); });
      return hits;
    }
    (M.protect || []).forEach(function (m) {
      var h = find(m.day, m.stop), ok = h.length === 1;
      if (ok) {
        var s = h[0].it;
        s.flags = (s.flags || []).concat([mealFlag((m.label || 'Protected sit-down meal') + ' · ' + (m.minutes ? 'about ' + mealDur(m.minutes) : s.time))]);
        mealMark(s, { id: m.id, minutes: m.minutes, date: m.date || '2026-12-08', reason: m.reason });
      }
      report.push({ id: m.id, protect: ok, found: h.length });
    });
    var places = null;
    (M.add || []).forEach(function (a) {
      var anchor = a.after || a.before, h = find(a.day, anchor), ok = h.length === 1 && !find(a.day, a.name).length;
      if (ok) {
        // snack: true (Nic, Dec 10 2026) = a quick food stop he asked for, not a protected sit-down meal
        var st = { kind: 'stop', variant: 'card', time: a.time || '', optional: false, moved: false, name: a.name, typeLabel: a.typeLabel || (a.snack ? 'Quick food stop' : 'Protected sit-down meal'),
          status: { text: a.snack ? 'Quick stop' : 'Meal block', kind: 'plan' }, action: a.action || '',
          flags: [a.snack ? { kind: 'ok', key: 'Snack', html: esc('Quick stop · about ' + mealDur(a.minutes || 15)) } : mealFlag('Protected sit-down meal · about ' + mealDur(a.minutes || 60))],
          meta: [], links: [], id: a.id, details: [] };
        if (a.who) st.meta.push({ text: a.who, who: a.whoKey || '' });
        (a.meta || []).forEach(function (t) { st.meta.push({ text: t }); });
        if (a.getThere) st.getThere = { label: 'Getting there', html: esc(a.getThere) };
        if (a.address) st.links.push({ label: 'Map', href: 'https://maps.apple.com/?daddr=' + encodeURIComponent(a.address) + '&dirflg=r', primary: false });
        (a.links || []).forEach(function (l, i) { st.links.push({ label: l[0], href: l[1], primary: i === 0 }); });
        if (a.about) st.details.push({ key: 'About', html: esc(a.about), why: false });
        if (a.notes) st.details.push({ key: 'Notes', html: esc(a.notes), why: false });
        if (a.reason) st.details.push({ key: 'Why', html: esc(a.reason), why: true });
        mealMark(st, a, true);
        var arr = h[0].arr, at = h[0].i + 1;
        if (!a.after) { at = h[0].i; if (at > 0 && (arr[at - 1].kind === 'walk' || (a.beforeRoute && arr[at - 1].kind === 'route'))) at--; }
        arr.splice.apply(arr, [at, 0].concat(a.after && a.walk ? [{ kind: 'walk', time: '', text: a.walk }, st] : [st]));
        if (a.lat != null && a.lng != null && !P.places[a.name]) {
          if (!places) { places = {}; for (var k in P.places) places[k] = P.places[k]; }
          places[a.name] = [a.lat, a.lng, a.placeLabel || a.name, (a.placeLabel || a.name) + (a.address ? ', ' + a.address : ''), a.placeSource || 'mealBlocks'];
        }
      }
      report.push({ id: a.id, added: ok, found: h.length });
    });
    if (places) P.places = places;
    TRIP._mealReport = report;
    if (report.some(function (r) { return !(r.added || r.protect); })) console.warn('Meal blocks not applied:', report.filter(function (r) { return !(r.added || r.protect); }));
  }

  /* Stops Nic asked for that the planner doesn't have (overrides.json "addStops", Nic, Dec 10 2026). After meals.
     items: [{id, day, after | before, walk?, time, name, typeLabel, action, who?, whoKey?, meta?, getThere?, address?, links?,
       about?, hours?, notes?, lat?, lng?, placeLabel?, placeSource?, status?, optional?, reason, date}] inserts a walk-in stop
       (`optional: true` = an optional one, e.g. a backup: Optional pill, out of Now/Next, hollow map pin) straight after
       `after`, or in front of `before` and the walk line in front of it (exactly one stop by exact name on that day;
       `walk` becomes the walk line in front of the new stop), in the same list,
       so it joins that stop's party lane, with the "updated" tag. Its text is app text, escaped here; lat/lng go into
       P.places under the new name (places.json is never overwritten). Anything else is left alone and reported. */
  function addedStop(a, status) {
    var esc = T.esc, st = { kind: 'stop', variant: 'card', time: a.time || '', optional: !!a.optional, moved: false, name: a.name, typeLabel: a.typeLabel || '',
      status: status || { text: 'Walk-in', kind: 'walkin' }, action: a.action || '', flags: [], meta: [], links: [], id: a.id, details: [] };
    if (a.who) st.meta.push({ text: a.who, who: a.whoKey || '' });
    (a.meta || []).forEach(function (t) { st.meta.push({ text: t }); });
    if (a.getThere) st.getThere = { label: 'Getting there', html: esc(a.getThere) };
    if (a.address) st.links.push({ label: 'Map', href: 'https://maps.apple.com/?daddr=' + encodeURIComponent(a.address) + '&dirflg=r', primary: false });
    (a.links || []).forEach(function (l) { st.links.push({ label: l[0], href: l[1], primary: false }); });
    if (a.about) st.details.push({ key: 'About', html: esc(a.about), why: false });
    if (a.whatToGet) st.details.push({ key: 'What to get', html: esc(a.whatToGet), why: false });
    if (a.hours) st.details.push({ key: 'Hours', html: esc(a.hours), why: false });
    if (a.notes) st.details.push({ key: 'Notes', html: esc(a.notes), why: false });
    if (a.reason) st.details.push({ key: 'Why', html: esc(a.reason), why: true });
    Object.defineProperty(st, '_upd', { value: [{ id: a.id, date: a.date, reason: a.reason || 'Added at Nic’s request' }], enumerable: false, writable: true });
    return st;
  }
  function applyAdds() {
    var TRIP = P.trip, report = [], esc = T.esc, places = null;
    function find(dayN, name) {
      var day = TRIP.days.filter(function (d) { return d.day === dayN; })[0], hits = [];
      function scan(items) { items.forEach(function (it, i) { if (!it) return; if (it.kind === 'party' && it.items) scan(it.items); else if (it.kind === 'stop' && it.name === name) hits.push({ arr: items, i: i, it: it }); }); }
      if (day) day.blocks.forEach(function (b) { scan(b.items); });
      return hits;
    }
    P.addStops.forEach(function (a) {
      var h = find(a.day, a.after || a.before), ok = !!a.after !== !!a.before && h.length === 1 && !find(a.day, a.name).length;
      if (ok) {
        var st = addedStop(a, a.status); // status?: {text, kind} for a stop that isn't a walk-in (e.g. requested, not confirmed)
        var arr = h[0].arr, at = h[0].i + 1;
        if (!a.after) { at = h[0].i; if (at > 0 && arr[at - 1].kind === 'walk') at--; } // before: in front of the anchor and its walk line
        arr.splice.apply(arr, [at, 0].concat(a.walk ? [{ kind: 'walk', time: '', text: a.walk, own: true }, st] : [st])); // own: this line leads to the new stop only (maproute)
        if (a.lat != null && a.lng != null && !P.places[a.name]) {
          if (!places) { places = {}; for (var k in P.places) places[k] = P.places[k]; }
          places[a.name] = [a.lat, a.lng, a.placeLabel || a.name, (a.placeLabel || a.name) + (a.address ? ', ' + a.address : ''), a.placeSource || 'addStops'];
        }
      }
      report.push({ id: a.id, added: ok, found: h.length });
    });
    if (places) P.places = places;
    TRIP._addReport = report;
    if (report.some(function (r) { return !r.added; })) console.warn('Added stops not applied:', report.filter(function (r) { return !r.added; }));
  }

  /* Split days Nic approved (overrides.json "splitDays", Nic + Elly, Dec 12 2026: Jan 17 afternoon). After adds.
     items: [{id, day, after, partyFilter, lanes: [{party, who, heading, stops?: [names], add?: [addStops-style stop,
       with status?]}], reason, date}]. Each lane's `stops` leave their place (each with the walk line or route card in
       front of it; a block left with no stops goes) and join a party block in that order; `add` stops are built like
       addStops. The lanes go straight after the `after` stop, in its list, and the day gets the Both/Nic/Elly filter.
       Every name must match exactly one stop on that day, never a booked one; otherwise nothing changes and it is reported. */
  function applySplits() {
    var TRIP = P.trip, report = [], places = null;
    P.splitDays.forEach(function (m) {
      var day = TRIP.days.filter(function (d) { return d.day === m.day; })[0], ok = !!day;
      function find(name) {
        var hits = [];
        if (day) day.blocks.forEach(function (b) { b.items.forEach(function (it, i) { if (it && it.kind === 'stop' && it.name === name) hits.push({ b: b, arr: b.items, i: i, it: it }); }); });
        return hits;
      }
      var anchor = find(m.after), names = [];
      (m.lanes || []).forEach(function (l) { (l.stops || []).forEach(function (n) { names.push(n); }); (l.add || []).forEach(function (a) { if (find(a.name).length) ok = false; }); });
      ok = ok && anchor.length === 1 && names.indexOf(m.after) < 0 && names.every(function (n) { var h = find(n); return h.length === 1 && !(h[0].it.status && h[0].it.status.kind === 'booked'); });
      if (ok) {
        var lanes = m.lanes.map(function (l) {
          var items = [];
          (l.stops || []).forEach(function (n) {
            var h = find(n)[0], at = h.i, cnt = 1;
            if (at > 0 && (h.arr[at - 1].kind === 'walk' || h.arr[at - 1].kind === 'route')) { at--; cnt++; }
            items = items.concat(h.arr.splice(at, cnt));
            if (!h.b.items.some(function (x) { return x.kind === 'stop' || x.kind === 'party'; }) && day.blocks.indexOf(h.b) >= 0) day.blocks.splice(day.blocks.indexOf(h.b), 1);
          });
          (l.add || []).forEach(function (a) {
            if (a.walk) items.push({ kind: 'walk', time: '', text: a.walk });
            items.push(addedStop(a, a.status));
            if (a.lat != null && a.lng != null && !P.places[a.name]) {
              if (!places) { places = {}; for (var k in P.places) places[k] = P.places[k]; }
              places[a.name] = [a.lat, a.lng, a.placeLabel || a.name, (a.placeLabel || a.name) + (a.address ? ', ' + a.address : ''), a.placeSource || 'splitDays'];
            }
          });
          return { kind: 'party', party: l.party, who: l.who, heading: l.heading, items: items };
        });
        var at = find(m.after)[0];
        at.arr.splice.apply(at.arr, [at.i + 1, 0].concat(lanes));
        if (m.partyFilter) day.partyFilter = m.partyFilter;
      }
      report.push({ id: m.id, split: ok });
    });
    if (places) P.places = places;
    TRIP._splitReport = report;
    if (report.some(function (r) { return !r.split; })) console.warn('Split days not applied:', report.filter(function (r) { return !r.split; }));
  }

  /* A stop inside one person's party block that the planner tags for both ("Nic + Elly") is shared:
     every lane shows it, and the day view lifts it out of the block. */
  P.shared = function (stop) { return (stop.meta || []).some(function (m) { return m.who && /\bNic\b/.test(m.text) && /\bElly\b/.test(m.text); }); };

  // A condensed face never changes timing, navigation, personal keys or the original details.
  function indexDisplay() {
    var refs = Object.create(null);
    ((P.confs && P.confs.items) || []).forEach(function (c) { refs[c.id] = c; });
    P.briefs = Object.create(null);
    P.children = Object.create(null);
    P.parent = Object.create(null);
    P.foldedRoutes = Object.create(null);
    P.fallbackRoutes = Object.create(null);
    P.ticketSheets = Object.create(null);
    P.transitBackups = Object.create(null);
    (P.display.items || []).forEach(function (item) {
      function lookup(name) {
        var matches = (P.stops[item.day] || []).filter(function (x) { return x.stop.name === name; });
        return matches.length === 1 && matches[0].stop;
      }
      var stop = lookup(item.stop), main = item.under && lookup(item.under);
      if (!stop || (item.under && !main)) return; // show the full stop if the plan changes
      P.briefs[stop._uid] = Object.assign({}, item);
      if (main) {
        (P.children[main._uid] || (P.children[main._uid] = [])).push(stop);
        P.parent[stop._uid] = main;
        if (item.routeAfter) {
          var list = P.flat[item.day], route = list[list.indexOf(stop) + 1];
          if (route && route.kind === 'route') {
            P.foldedRoutes[route._uid] = true;
            P.fallbackRoutes[main._uid] = route;
          }
        }
      }
    });
    ((P.confs && P.confs.rows) || []).forEach(function (row) {
      var tickets = (row.ids || []).map(function (id) { return refs[id]; }).filter(Boolean);
      if (!row.stop) {
        // A party travelling separately can have a ticket without a timed stop.
        if (row.transit && tickets.length) P.ticketSheets[row.ids[0]] = { row: row, tickets: tickets };
        return;
      }
      var stop = (P.stops[row.day] || []).find(function (x) { return x.stop.name === row.stop; });
      if (!stop) return;
      var b = P.briefs[stop.uid] || (P.briefs[stop.uid] = {});
      b.tickets = tickets;
      b.booking = { row: row, tickets: tickets, s: stop };
      b.labels = row.labels || [];
      b.seat = b.seat || row.seat;
    });
    // Anchor metro alternatives to the route before the named stop, even
    // on split days. A folded stop shares its parent's single fallback list.
    P.planB = P.planB.filter(function (x) {
      if (!x.ifMissed) return true;
      var list = P.flat[x.day] || [];
      var stop = list.find(function (it) { return it.kind === 'stop' && it.name === (x.before || x['for']); });
      var owner = x.before ? list[list.indexOf(stop) - 1] : stop && (P.parent[stop._uid] || stop);
      if (!owner || !(x.before ? owner.kind === 'route' : P.brief(owner).transit)) {
        console.warn('Unmatched transit alternative', x.id);
        return true;
      }
      (P.transitBackups[owner._uid] || (P.transitBackups[owner._uid] = [])).push(x);
      return false;
    });
  }
  P.brief = function (s) { return P.briefs[s._uid] || {}; };
  P.title = function (d) { return (P.display.titles || {})[d.day] || d.title; };

  /* ---------------- index stops & times ---------------- */
  function index() {
    var TRIP = P.trip;
    P.days = TRIP.days.map(function (d) { return d.day; });
    TRIP.days.forEach(function (d) {
      var list = [], n = 0, flat = [];
      function rec(items, party, ob) {
        items.forEach(function (it) {
          if (it.kind === 'party') return rec(it.items, it.party, ob);
          if (it.kind !== 'stop' && it.kind !== 'route') return;
          it._uid = 's' + d.day + '-' + (n++); flat.push(it);
          if (!it._day) Object.defineProperty(it, '_day', { value: d.day, enumerable: false, writable: true });
          // Preserve the original UID sequence without indexing stale cards.
          if (it.kind !== 'stop' || it.moved) return;
          P.byUid[it._uid] = it;
          var mins = T.parseClock(it.time);
          list.push({ uid: it._uid, stop: it, party: (party && !P.shared(it)) ? party : '', ob: !!ob, day: d.day, t: (mins == null || it.optional || it.moved || ob) ? null : T.jstAt(d.day, mins) });
        });
      }
      d.blocks.forEach(function (b) { rec(b.items, '', b.optional); });
      P.stops[d.day] = list; P.flat[d.day] = flat;
    });
  }
})(window.TripApp);
