/* views: HTML for the day view, the planning panels (bookings / watch / prep / sources), the trip overview (#trip),
   the diet sheet and the deadlines box. Planner HTML is inserted as extracted (verbatim); app text is escaped. */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, N = T.nowModel, LS = T.LS, esc = T.esc, ic = T.ic, svgI = T.svgI;
  var V = T.views = {};
  var FLAG_IC = { access: 'ticket', ok: 'check', diet: 'food', act: 'cal', deadline: 'clock', time: 'clock', info: 'info', alert: 'info' };

  /* ---------------- shared atoms ---------------- */
  /* small "updated Nov 10" tag on anything an override touched */
  var updLabels = {}; // date → label: formatting a date is slow, and a day view asks for hundreds
  var updTag = function (o) {
    if (!o || !o._upd || !o._upd.length) return '';
    var u = o._upd[0];
    var lbl = updLabels[u.date] || (updLabels[u.date] = 'updated ' + new Date(u.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }));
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
  // One presentation per source item. Booking and diet marks are independent:
  // a ticket never turns a train into a card or hides a meal.
  var faces = new WeakMap();
  var labels = { stop: 'Stop', booked: 'Booked', food: 'Food', optional: 'Optional',
    loose: 'Free time', anchor: 'Bookend', transit: 'Transit', note: 'Note', todo: 'To do' };
  /* The legend in Settings (docs/DESIGN-RULES.md 4b). One row per type: [type, name, what it means]. */
  V.TYPES = [['stop', 'Stop', 'A place you go'], ['transit', 'Train, bus, taxi, walk', 'The line between two stops'],
    ['booked', 'Booked', 'A ticket or reservation at a fixed time'], ['food', 'Food', 'A meal or snack. Marks flag known risks'],
    ['optional', 'Optional', 'A backup or a maybe. Not the plan'], ['loose', 'Free time', 'No fixed time or place'],
    ['anchor', 'Bookend', 'Hotel, bags, start and end of the day'], ['lane', 'Apart', 'Nic, Elly or the family on their own'],
    ['warning', 'Warning', 'Not for Elly, a hard cutoff, or running late']];
  var modes = { jr: 'Train', rail: 'Train', shinkansen: 'Train', bus: 'Bus', walk: 'Walk', taxi: 'Taxi', nav: 'Directions' };
  function face(type, mode, party) {
    return { type: type, label: modes[mode] || labels[type], mode: mode,
      cls: 'vt-' + type + (mode ? ' mode-' + mode : '') + (party ? ' lane-' + party : '') };
  }
  V.face = function (s) { return faces.get(s) || face('stop'); };
  V.makeFace = face;
  function indexFaces() {
    faces = new WeakMap();
    function match(group, day, name) {
      return (group && group.items || []).find(function (x) { return x.day === day && x.stop === name; });
    }
    P.days.forEach(function (day) {
      P.stops[day].forEach(function (x) {
        var s = x.stop, flag = match(P.display.visual, day, s.name) || {};
        var diet = match(P.display.diet, day, s.name);
        var booked = flag.type === 'booked' || !!(s.status && s.status.kind === 'booked');
        var food = !!(diet || s._meal || flag.meal || flag.type === 'food' || R.hasOwnDiet(s) || T.food.hasMenu(s) || T.menus.id(s));
        var alt = s.optional || x.ob || (P.parent[x.uid] && !flag.type);
        var leg = legs.get(s), mode = leg && leg[0].mode;
        var type = alt ? 'optional' : mode ? 'transit' : booked && food ? 'booked' : flag.type || (booked ? 'booked' : food ? 'food' : 'stop');
        var f = face(type, type === 'transit' ? mode : '', x.party);
        f.food = food;
        if (food && type === 'booked') f.cls += ' has-food';
        f.diet = diet;
        f.cutoff = match(P.display.cutoffs, day, s.name);
        f.booked = booked;
        faces.set(s, f);
      });
    });
    Object.values(P.ticketSheets).forEach(function (s) { faces.set(s, face('transit', 'jr', 'family')); });
    Object.values(directions).forEach(function (d) { faces.set(d, face('transit', d.mode)); });
  }
  V.label = function (s, action) {
    return esc([V.face(s).label, action, P.brief(s).name || s.name].filter(Boolean).join(', '));
  };
  V.ellyMark = function (level, name, reason) {
    if ((level !== 'ask' && level !== 'no') || !reason || !reason.trim()) return '';
    var risk = level === 'no', text = risk ? 'Not for Elly' : 'Ask first';
    return '<button type="button" class="elly-mark' + (risk ? ' vt-warning' : '') + '" data-act="diet"' +
      (risk ? ' data-risk="diet"' : '') + ' data-reason="' + esc(reason) + '" aria-haspopup="dialog" aria-label="' +
      esc(text + ', ' + name + '. ' + reason + ' Open Elly’s diet card') + '">' +
      svgI(risk ? 'warn' : 'food') + '<span>' + text + '</span></button>';
  };
  V.dietChip = function (s) {
    var d = V.face(s).diet;
    return d ? V.ellyMark(d.elly, s.name, d.reason) : '';
  };
  V.timeHTML = function (when, f) {
    return (when ? '<span class="when">' + esc(when) + '</span>' : '') + (f.booked ? '<span class="s-booked">Booked</span>' : '');
  };
  V.sheetTitle = function (el, s) {
    var f = V.face(s);
    el.className = 'item-title ' + f.cls;
    el.textContent = s.row ? s.row.name : P.brief(s).name || s.name;
    el.setAttribute('aria-label', f.label + ', ' + el.textContent);
  };
  /* Navigate link on a stop card */
  function navHTML(stop, label, walking) {
    var t = N.navTarget(stop); if (!t) return '';
    return '<a class="lk lk-b lk-nav" href="' + esc(N.dirURL(t, walking)) + '" target="_blank" rel="noopener" data-nav="' + (t.lat != null ? 'll' : 'q') + '"' +
      ' aria-label="Navigate to ' + esc(t.label || stop.name) + '">' + svgI('nav') + '<span>' + esc(label || 'Navigate') + '</span>' + '</a>';
  }
  /* planner paragraphs as short lines (R.splitLines: same words, same order); the planner's own lists stay as written */
  function linesOf(inner) { var l = R.splitLines(inner); return l.length ? '<ul class="steps">' + l.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : ''; }
  function linesHTML(html) {
    // no highlighted text inside a card (design rule 4): the section title already carries the "updated" tag
    html = String(html || '').replace(/<\/?mark[^>]*>/gi, '');
    if (!/<(p|ul|ol|div)[\s>]/i.test(html)) return linesOf(html);
    // a planner list item keeps its bullet: its first line leads, the rest sit under it
    return html.replace(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi, function (_, inner) { return linesOf(inner); })
      .replace(/<li>((?:(?!<\/?(?:ul|ol|li)[\s>])[\s\S])*?)<\/li>/gi, function (_, inner) {
        var l = R.splitLines(inner, 62); // a nested line is narrower
        return '<li>' + (l[0] || '') + (l.length > 1 ? '<ul class="steps">' + l.slice(1).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '</li>';
      });
  }
  function moreHTML(m) { return '<details class="more"><summary>Details</summary><div class="more-b"><div class="prose">' + m + '</div></div></details>'; }

  /* ---------------- Plan B (overrides.json "planB", Dec 2026 audit): what to do if a stop is shut, a train stops
     or the menu doesn't work for Elly. App text, escaped; every item carries its own sources. ---------------- */
  var PB_KIND = { meal: ['food', 'If the food doesn’t work'], closure: ['door', 'If it’s shut, sold out or the line is too long'], transit: ['train', 'If the train or bus is disrupted'], weather: ['rain', 'If it rains hard'] };
  function pbItemHTML(x, inSheet) {
    if (x.ifMissed) return '<li class="pb-i vt-optional">' + esc(x['for']) + missedHTML([x]) + backupLinks([x]) + '</li>';
    var destinations = x.destinations || (x.address ? [[x.name, x.address]] : []);
    var go = destinations.map(function (pair) {
      var q = [pair[0], pair[1]].filter(Boolean).join(', ');
      var label = destinations.length > 1 ? pair[0] : 'Walking directions';
      return '<a class="lk lk-b lk-nav" href="' + esc(N.dirURL({ q: q }, true)) + '" target="_blank" rel="noopener" aria-label="' + esc(label + (destinations.length > 1 ? ' · Walking directions' : ' to ' + pair[0])) + '">' + svgI('nav') + esc(label) + '</a>';
    }).join('');
    var src = (x.sources || []).map(function (s) { var u = Array.isArray(s) ? s[1] : s, l = Array.isArray(s) ? s[0] : hostOf(u); return '<a class="lk" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l) + ' ↗</a>'; }).join('');
    return '<li class="pb-i vt-optional"><p class="pb-if"><b>' + esc(x['if']) + '</b>' + (!inSheet && x['for'] ? ' <span class="pb-for">· ' + esc(x['for']) + '</span>' : '') + '</p>' +
      '<p class="pb-do">' + esc(x['do']) + '</p>' +
      (x.hours ? '<p class="pb-m">' + ic('clock') + esc(x.hours) + '</p>' : '') +
      (x.elly ? '<p class="pb-m">' + esc(x.elly) + '</p>' : '') +
      ((go || src) ? '<p class="pb-lk">' + go + src + '</p>' : '') + '</li>';
  }
  V.planBFor = function (day, name) { return (P.planB || []).filter(function (x) { return x.day === day && (!name || x['for'] === name); }); };
  V.planBHTML = function (day) {
    var items = V.planBFor(day); if (!items.length) return '';
    var h = '<details class="dnotes planb" id="planb-' + day + '"><summary>' + ic('help') + 'Plan B <span class="pb-n">' + items.length + '</span></summary><div class="more-b">';
    ['transit', 'closure', 'meal', 'weather'].forEach(function (k) {
      var l = items.filter(function (x) { return x.kind === k; }); if (!l.length) return;
      h += '<h3 class="inf-s">' + ic(PB_KIND[k][0]) + esc(PB_KIND[k][1]) + '</h3><ul class="pb-l">' + l.map(function (x) { return pbItemHTML(x, false); }).join('') + '</ul>';
    });
    return h + '</div></details>';
  };

  /* ---------------- booking windows ---------------- */
  function deadlineAttrs(x) {
    return ((P.display.cutoffs || {}).tasks || []).indexOf(x.key) >= 0 ?
      ' vt-warning" data-risk="deadline"' : '"';
  }
  var dlItemHTML = V.dlItemHTML = function (x) {
    return '<li class="' + (x.b.urgent || x.open ? 'urgent' : '') + '"><a href="#bookings" data-jump="bk-' + esc(x.b.key) + '"><span class="dl-w' + deadlineAttrs(x.b) + '>' + ic('clock') + (x.open ? '<b class="dl-open">' + (/open/i.test(x.b.when || '') ? 'Open now' : 'Due now') + '</b> · ' : '') + esc(x.b.when) + '</span><span class="dl-t">' + esc(x.b.what) + '</span></a></li>';
  };
  V.deadlinesHTML = function (n, title) {
    var list = N.deadlines(n);
    if (!list.length) return '';
    return '<section class="w" aria-label="Upcoming deadlines"><h2 class="w-h">' + esc(title || 'Coming up · booking windows') + '</h2><ul class="dl-list">' +
      list.map(dlItemHTML).join('') + '</ul><div class="w-act"><a class="btn" href="#bookings">All bookings</a></div><p class="fine">Pacific time unless marked JST.</p></section>';
  };

  /* ---------------- day view ---------------- */
  function flagsHTML(fl, deadline) {
    return (fl || []).map(function (f) {
      var cutoff = deadline && deadline.flag === f.key;
      return '<p class="fl fl-' + esc(f.kind) + (cutoff ? ' vt-warning" data-risk="deadline' : ' vt-note') + '"><span class="fl-k">' + (FLAG_IC[f.kind] ? ic(FLAG_IC[f.kind]) : '') + esc(f.key) + '</span><span class="fl-t">' + f.html + '</span></p>'; }).join('');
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
  function seatOf(b) {
    if (b.seat) return b.seat;
    for (var c of b.tickets || []) {
      var row = (c.refs || []).find(function (r) { return /seats/i.test(r.label); });
      if (row) return row.code;
    }
    return '';
  }
  /* Travel is stored in three shapes. Index the display fields once at plan intake,
     keeping the original stops, IDs, map, widget and booking sheets intact. */
  var legs = new WeakMap(), directions = Object.create(null);
  function departure(s) {
    var type = s.typeLabel || '';
    if (/^taxi\b/i.test(type)) return 'taxi';
    if (/\bbus\b/i.test(type)) return 'bus';
    if (/shinkansen|\bJR\b/i.test(type) && /→/.test(s.name)) return 'jr';
    if (/limited express|airport (train|express)/i.test(type) || (R.isTrain(s) && /→/.test(s.name))) return 'rail';
    return '';
  }
  function ticketLeg(s, mode) {
    var separate = !!s.row, b = separate ? s : P.brief(s);
    var row = (separate ? s : b.booking || {}).row || {};
    var name = separate ? row.name.split(' · ')[0] : b.name || s.name;
    var train = ((b.tickets || [])[0] || {}).refs || [];
    var service = train.find(function (r) { return /^train$/i.test(r.label); });
    if (service && !name.includes(service.code)) name = name.split(' ').pop() + ' ' + service.code.replace(/ \(.+\)$/, '');
    var when = b.time || s.time, times = /(\d+:\d\d)( AM| PM)? → (\d+:\d\d)( AM| PM)?/.exec(row.when || '');
    if (times) when = times[1] + ' → ' + times[3] + (times[2] === ' PM' ? ' PM' : '');
    var platform = /^((?:T\d+ )?(?:Platform|Stop) \w+)/i.exec(row.seat || b.action || '');
    var seat = seatOf(b).replace(/^(\w+) · (\d+[A-Z])$/, '$1 $2');
    // The chip shows the travelling pair. Full party assignments stay in Details.
    seat = seat.replace(/^(Car \d+)(?: · \w+ |: )(\d+-)([A-Z]), (?:\w+ )?\2([A-Z])(?: · .*)?$/, '$1 · $2$3/$4')
      .replace(/^Car (\d+): /, 'Car $1 · ');
    return { key: separate ? row.ids[0] : s._uid, mode: mode, name: name, when: when, seat: seat,
      platform: platform ? platform[1].replace('Platform', 'Plat') : '',
      booked: separate || s.status && s.status.kind === 'booked' };
  }

  // Older walk and route records have only a direction string. Prefer structured
  // rail segments, keeping durations and endpoints separate from the full steps.
  function directionLeg(key, text, rails) {
    var lines = (rails || []).map(function (r) { return r.line.replace(/ Line$/i, ''); });
    var first = text.split(' · ')[0], path = first.includes('→') ? first.split(/[:,]/)[0] : '';
    var mode = 'nav', name = path || 'Directions', when = '', color = '';
    var duration = /(?:about |~)?\d+(?:[–-]\d+)? min\b/i.exec(text);
    var walk = /(?:about |~)?\d+(?:[–-]\d+)? min (?:walk|(?:uphill )?on foot)/i.exec(text);
    var road = /\b(bus|taxi)\b/i.exec(text.split(/[,·] (?:or|then) /)[0]);
    var line = /\b((?:JR )?[A-Z][\w-]+(?: New)? (?:[Ll]ine|Railway|train))\b/.exec(text);
    var station = /\b([A-Z][\w-]+) [A-Z]\d\d\b/.exec(text);
    if (lines.length) {
      mode = /^JR /.test(lines[0]) ? 'jr' : 'rail';
      name = lines.join(' → ');
      color = rails[0].color;
      if (duration && !duration.index) when = duration[0];
    } else if (road && (!walk || road.index < walk.index) && (!line || !/train/.test(line[0]))) {
      mode = road[1].toLowerCase();
      var dest = path.split(' → ').pop();
      name = mode === 'bus' ? 'Bus' : 'Taxi';
      if (dest) name += ' → ' + dest;
      var ride = /\bout (about )?(\d+:\d\d) (AM|PM), aim for about (\d+:\d\d) (AM|PM)/.exec(text);
      if (ride) when = (ride[1] ? '~' : '') + ride[2] + ' → ~' + ride[4] + ' ' + ride[5];
      else if (duration) when = duration[0];
    } else if (line || station || /\b(?:train|transit|local|JR)\b/i.test(text)) {
      mode = /\bJR\b/.test(text) ? 'jr' : 'rail';
      name = line ? line[1] : station ? station[1] : path || (mode === 'jr' ? 'JR' : 'Transit');
      var rideTime = /(?:about |~)?\d+(?:[–-]\d+)? min by transit/.exec(text);
      if (rideTime) when = rideTime[0].replace(' by transit', '');
      var total = /(?:about |~)?\d+(?:[–-]\d+)? min door to door/.exec(text);
      var leave = /\bleave (~?\d+:\d\d [AP]M)/.exec(text);
      if (leave) when = leave[1];
      else if (total) when = total[0].replace(' door to door', '');
      else if (duration && (!duration.index || /(?:train|Railway),? (?:about |~)?\d+ min/.test(text))) when = duration[0];
    } else if (/\b(?:ropeway|cable car|ship)\b/i.test(text)) {
      name = (text.split(' · ')[1] || first).split(',')[0];
      if (duration) when = duration[0];
    } else if (walk || /\b(?:walk|on foot)\b/i.test(text)) {
      mode = 'walk';
      name = walk ? walk[0].replace(/ (?:uphill )?on foot/i, ' walk') : 'Walk';
      if (/min on foot from .+ exit/i.test(text) && path) { mode = 'nav'; name = path; }
    } else if (!path && text.length < 35) name = text;
    when = when.replace(/^about /i, '~');
    var platform = /\bplatform (\d+)\b/i.exec(text.split(/[,·] (?:or|if) /)[0]);
    return { key: key, name: name, mode: mode, when: when, color: color,
      platform: platform ? 'Plat ' + platform[1] : '' };
  }
  /* Where a route's own Navigate goes: the stop after it. display.routeTargets names another one when the route skips
     that stop (no match: no button, never a wrong one). A transit backup sends you to the leg it backs up. */
  function routeTarget(day, next) {
    if (!next || next.kind !== 'stop') return null;
    var fix = ((P.display.routeTargets || {}).items || []).find(function (x) { return x.day === day && x.before === next.name; });
    if (fix) {
      var found = P.flat[day].filter(function (it) { return it.kind === 'stop' && it.name === fix.target; });
      return found.length === 1 ? found[0] : null;
    }
    var parent = P.parent[next._uid];
    return parent && P.brief(parent).transit ? parent : next;
  }
  V.prepareLegs = function () {
    legs = new WeakMap();
    directions = Object.create(null);
    var colors = Object.create(null);
    P.days.forEach(function (day) {
      P.flat[day].forEach(function (it) {
        (it.legs || []).forEach(function (part) {
          (part.rail || []).forEach(function (r) { colors[r.line.replace(/ Line$/i, '')] = r.color; });
        });
      });
    });
    Object.keys(P.ticketSheets).forEach(function (id) {
      var ticket = P.ticketSheets[id];
      legs.set(ticket, [ticketLeg(ticket, 'jr')]);
    });
    P.trip.days.forEach(function (day) {
      var walk = 0;
      function collect(it, i, items) {
        if (it.kind === 'party') return it.items.forEach(collect);
        if (it.kind === 'stop') {
          var mode = departure(it);
          if (mode) legs.set(it, [ticketLeg(it, mode)]);
        } else if (it.kind === 'route' || it.kind === 'walk') {
          var key = it._uid || 'walk-' + day.day + '-' + walk++, next = items[i + 1];
          var parts = it.legs || [{ html: esc(it.text) }];
          var rows = parts.map(function (part) {
            var text = it.kind === 'walk' ? it.text : R.plain(part.html);
            var l = directionLeg(key, text, part.rail);
            if (!l.color && l.mode === 'rail') l.color = colors[l.name.replace(/ Line$/i, '')];
            return l;
          });
          directions[key] = { kind: 'directions', mode: rows[0].mode, name: it.head || (rows[0].mode === 'walk' ? 'Walk' : rows[0].name),
            parts: parts, walking: rows.length === 1 && rows[0].mode === 'walk',
            backups: P.transitBackups[key] || [],
            target: routeTarget(day.day, next) };
          legs.set(it, rows);
        }
      }
      day.blocks.forEach(function (block) { block.items.forEach(collect); });
    });
    indexFaces();
  };
  V.nextEligible = function (s) {
    if (V.face(s.stop).type === 'optional') return false;
    var rows = legs.get(s.stop);
    return !rows || (rows[0].booked && s.t != null && rows[0].mode !== 'taxi');
  };
  function legHTML(it) {
    var mark = it.kind === 'stop' && myMark(it);
    return legs.get(it).map(function (l, i) {
      var mode = modes[l.mode];
      var icon = mode === 'Train' ? 'train' : l.mode;
      var title = l.when ? l.when + ' · ' + l.name : l.name;
      var spoken = l.booked ? [l.name, (l.when || '').replace(' → ', ' to '), 'booked'] : [title];
      var label = [mode].concat(title === mode ? ['Details'] : spoken, l.platform, l.seat, MARK_TXT[mark]).filter(Boolean);
      var color = /^#[\da-f]{6}$/i.test(l.color) ? ' style="--track:' + l.color + '"' : '';
      var sub = [l.platform, l.seat].filter(Boolean).join(' · ');
      return '<button type="button" class="transit-leg vt-transit mode-' + l.mode + (mark ? ' is-' + mark : '') + '"' + color +
        ' id="' + esc(l.key + (i ? '-' + i : '')) + '" data-act="info" data-k="' + esc(l.key) + '" aria-haspopup="dialog" aria-label="' + esc(label.join(', ')) + '">' +
        '<span class="leg-track">' + svgI(icon) + '</span><span class="leg-copy"><span class="leg-main">' +
        (l.when ? '<b>' + esc(l.when) + '</b> · ' : '') + esc(l.name) + '</span>' +
        (sub || l.booked || mark ? '<span class="leg-sub">' + (sub ? '<span class="s-seat">' + esc(sub) + '</span>' : '') +
          (mark ? markPill(mark) : l.booked ? '<span class="s-booked">Booked</span>' : '') + '</span>' : '') +
        '</span><span class="leg-arrow" aria-hidden="true"></span></button>';
    }).join('');
  }

  V.foodIcon = function (face) {
    return face.type === 'food' || (face.type === 'booked' && face.food) ? '<span class="food-icon">' + svgI('food') + '</span>' : '';
  };
  function stopHTML(s) {
    var b = P.brief(s), mk = myMark(s), booked = s.status && s.status.kind === 'booked';
    var face = V.face(s);
    var cls = (face.type === 'optional' ? 'alternative' : 'stop') + (mk ? ' is-' + mk : '');
    var action = R.cardAction(s), seat = seatOf(b), refs = booked ? R.cardRefs(s) : [];
    var nav = navHTML(s);
    var h = '<article class="' + cls + '" aria-label="' + V.label(s) + '"><div class="s-top"><h3 class="s-name">' +
      V.foodIcon(face) + esc(b.name || s.name) + '</h3>' + ctlBtn(s) + '</div>';
    if (action) h += '<p class="s-act">' + esc(action) + '</p>';
    /* one chip row: the seat, and the first ref when both fit on one line. Other refs, the entry method and long
       seat lists are in Details (V.infoHTML) */
    var ref = refs.filter(function (r) { return /Nic|Group/.test(r.label); })[0] || refs[0], both = ref && (!seat || (!b.seatFirst && (seat.length + ref.code.length) <= 22));
    if (seat || ref) h += '<div class="s-refs s-chips">' + (seat ? '<span class="s-seat">' + esc(seat) + '</span>' : '') + (both ? copyRefHTML(ref) : '') +
      (!seat && refs.length > (both ? 1 : 0) ? '<span class="s-refn">+' + (refs.length - (both ? 1 : 0)) + ' ref' + (refs.length - (both ? 1 : 0) > 1 ? 's' : '') + '</span>' : '') + '</div>';
    var menu = T.menus.button(s);
    h += '<div class="s-links' + (menu ? ' has-menu' : '') + '">' + nav + V.infoBtn(s) + menu + V.dietChip(s);
    if (mk) h += markPill(mk);
    if (s._day && T.mine.note(s._day, s.name)) h += '<span class="s-note-dot" aria-label="Has note">Note</span>';
    h += '</div>';
    if (s.details && s.details.length) h += '<div class="more-b s-print">' + rowsHTML(s.details) + '</div>';
    return h + '</article>';
  }
  /* Free time and bookends are rows, never cards: time and name on one line, the action under it. The row opens
     Details. A bookend keeps Navigate as an icon, because the hotel is where the day starts and ends. */
  var ANCHOR_IC = [[/luggage|bags?\b/i, 'bag'], [/./, 'bed']];
  function rowHTML(s, f) {
    var b = P.brief(s), mk = myMark(s), action = R.cardAction(s), time = b.time || s.time, t = N.navTarget(s);
    var icon = f.type === 'anchor' ? ANCHOR_IC.filter(function (x) { return x[0].test(s.typeLabel + ' ' + s.name); })[0][1] : '';
    return '<div class="type-row' + (mk ? ' is-' + mk : '') + '">' + (icon ? '<span class="row-ic" aria-hidden="true">' + svgI(icon) + '</span>' : '') +
      '<button type="button" class="row-main" data-act="info" data-k="' + esc(s._uid) + '" aria-haspopup="dialog" aria-label="' + V.label(s, 'Details') + '">' +
      '<span class="row-n">' + (time ? '<span class="when">' + esc(time) + '</span>' : '') + '<span class="row-name">' + esc(b.name || s.name) + '</span>' +
      (mk ? markPill(mk) : f.booked ? '<span class="s-booked">Booked</span>' : '') + '</span>' +
      (action ? '<span class="row-a">' + esc(action) + '</span>' : '') + CHEV + '</button>' +
      (icon && t ? '<a class="row-nav" href="' + esc(N.dirURL(t)) + '" target="_blank" rel="noopener" aria-label="Navigate to ' + esc(t.label || s.name) + '">' + svgI('nav') + '</a>' : '') +
      V.dietChip(s) + ctlBtn(s) + '</div>';
  }
  /* ---------------- this phone's own marks (js/mine.js): done / skipped, my note, the ••• button ---------------- */
  function myMark(s) { return s._day && T.mine ? T.mine.mark(s._day, s.name) : null; }
  var MARK_TXT = { done: 'Done', skip: 'Skipped' };
  function markPill(mk) { return '<span class="mk-pill mk-' + mk + '">' + (mk === 'done' ? '✓ ' : '') + MARK_TXT[mk] + '</span>'; }
  V.markPill = markPill;
  function ctlBtn(s) {
    if (!s._uid || !s._day) return '';
    return '<button type="button" class="s-ctl" data-act="stopctl" data-k="' + esc(s._uid) + '" aria-haspopup="dialog" aria-label="' + V.label(s, 'Done, skip or note') + '">' +
      '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none"/></svg></button>';
  }
  /* A stop skipped on this phone folds like an optional one (or is hidden, in Settings); an optional stop folds,
     shows in full, or is hidden, per Settings. A hidden stop takes the walk line in front of it along. */
  function stopHidden(it) {
    if (!it || it.kind !== 'stop') return false;
    if (it.moved) return true;
    if (!T.mine) return false;
    if (it._uid === T.router.pendingJump) return false; // a deliberate jump (search, Food, What changed) reveals a folded backup
    if (P.parent[it._uid]) return true;
    var mk = myMark(it);
    if (mk === 'skip') return T.mine.pref('skipView') === 'hide';
    return V.face(it).type === 'optional' && !mk && T.mine.pref('optView') === 'hide';
  }
  function visible(items) { return items.filter(function (x, i) { return !stopHidden(x) && !(x.kind === 'walk' && stopHidden(items[i + 1])); }); }
  function skipFoldHTML(s) {
    var ti = R.typeIcon(s.typeLabel);
    return '<details class="opt-fold skip-fold"><summary class="opt-row" aria-label="Skipped: ' + esc(s.name) + '. Show the stop">' +
      '<span class="opt-row-t"><span class="opt-row-n">' + esc(s.name) + '</span>' + (s.typeLabel ? '<span class="opt-row-w">' + (ti ? ic(ti) : '') + esc(s.typeLabel) + '</span>' : '') + '</span>' +
      '<span class="opt-row-h">Skipped</span>' +
      '<span class="opt-row-k" aria-hidden="true"></span></summary>' + stopHTML(s) + '</details>';
  }
  // The compact row opens the same sheet as Details, even on another day.
  /* Optional visibility follows the phone preference. */
  function optFoldHTML(s) {
    var name = P.brief(s).name || s.name;
    return '<div class="opt-row"><button type="button" class="opt-row-t" aria-label="' + V.label(s, 'Details') + '" data-act="info" data-k="' + esc(s._uid) + '" aria-haspopup="dialog">' +
      '<span class="opt-row-n">' + esc(name) + '</span><span class="opt-row-w">Optional</span>' + CHEV + '</button>' + V.dietChip(s) + ctlBtn(s) + '</div>';
  }
  V.openOptFold = function (el) {
    if (!el) return;
    var outer = el.closest('details'), fold = el.querySelector('details.opt-fold');
    if (outer) outer.open = true;
    if (fold) fold.open = true;
  };
  function linkHTML(l) { return '<a class="lk' + (l.primary ? ' lk-t' : '') + '" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>'; }
  function cardLinks(s, nav) { return (s.links || []).filter(function (l) { return l.primary || (!nav && N.isPlannerMapLink(l)); }); }
  function sheetLinks(s) { return (s.links || []).filter(function (l) { return !l.primary && !N.isPlannerMapLink(l); }); }

  /* ---------------- "?" sheet: about the place (places.json "info", tools/info.py — not planner text) + the
     planner's own details rows and secondary links for this stop (verbatim, moved off the card) ---------------- */

  V.infoBtn = function (s) {
    if (!V.hasInfo(s)) return '';
    return '<button type="button" class="s-q" data-act="info" data-k="' + esc(s._uid) + '" aria-haspopup="dialog" aria-label="' + V.label(s, 'Details') + '">Details</button>';
  };
  V.hasInfo = function (s) { return !!(s && s._uid && P.byUid[s._uid]); };
  V.stopByKey = function (k) { return P.byUid[k] || directions[k] || null; };
  /* Google Maps search by the verified name + address (places.json). Its place page carries the photos and reviews;
     we link there rather than copy Google's photos into the app. */
  function gmapsURL(name, inf) {
    if (inf && inf.maps === false) return '';
    var raw = P.places[name], q = (raw && raw[3]) || '';
    return q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : '';
  }
  function hostOf(u) { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return u; } }
  function askHTML(asks) {
    return !asks || !asks.length ? '' : '<h3 class="inf-s">' + ic('chat') + 'Ask</h3><ul class="inf-ask">' + asks.map(function (a) {
      return '<li><button type="button" class="ask" data-act="askbig" aria-pressed="false"><span class="ask-en">' + esc(a[0]) + '</span>' + (a[1] ? '<span class="ask-ja" lang="ja">' + esc(a[1]) + '</span>' : '') + '</button></li>'; }).join('') + '</ul>';
  }
  function missedHTML(backups) {
    if (!backups.length) return '';
    return '<section class="s-fallback vt-optional"><b>If missed:</b><ul class="steps">' +
      backups.map(function (x) {
        return x.ifMissed.map(function (line) { return '<li>' + esc(line) + '</li>'; }).join('');
      }).join('') + '</ul></section>';
  }
  function backupLinks(backups) {
    var urls = new Map();
    backups.forEach(function (x) {
      (x.sources || []).forEach(function (l) {
        if (Array.isArray(l)) urls.set(l[1], l[0]);
        else urls.set(l, hostOf(l));
      });
    });
    return Array.from(urls, function (pair) { return linkHTML({ href: pair[0], label: pair[1] + ' ↗' }); }).join('');
  }
  // The dated transit brief replaces the overlapping flag, checklist,
  // booking and alternate prose. Refs and seats still come from tickets.
  function transitHTML(t, item, s) {
    var b = s ? P.brief(s) : {}, backups = s && P.transitBackups[s._uid] || [];
    var when = item ? item.row.when : [[t.when, s.time].filter(Boolean).join(' '), t.connection].filter(Boolean).join(' · ');
    var route = t.showRoute ? s.name : t.route;
    var ticket = item && ticketFacts(item, true);
    var action = t.action || (item && item.tickets[0] && item.tickets[0].entry) || b.action;
    var seat = s ? seatOf(b) : ticket.seats;
    var h = '<div class="inf transit">' + (s ? ctlBtn(s) : '') + '<p class="inf-meta">' +
      (item ? '<span class="st st-booked">Booked</span>' : '') + esc(when) + (route ? '<span>' + esc(route) + '</span>' : '') + '</p>';
    h += '<p class="inf-act">' + esc(action) + '</p>';
    if (t.seats || seat) h += '<p class="s-seat">' + esc([t.seats, seat].filter(Boolean).join(' · ')) + '</p>';
    if (ticket && ticket.codes) h += '<div class="' + (ticket.refs.length > 2 ? 'ticket-codes' : 's-refs') + '">' + ticket.codes + '</div>';
    h += missedHTML(backups);
    var stops = s ? [s].concat(P.children[s._uid] || []) : [];
    var links = new Map(), asks = [];
    stops.forEach(function (stop) {
      var info = P.info[stop.name], note = T.mine.note(stop._day, stop.name);
      if (note) h += '<p class="s-mynote">' + esc(note) + '</p>';
      if (info && info.ask) asks = asks.concat(info.ask);
      var nav = navHTML(stop, stop === s ? 'Navigate' : stop.name);
      if (nav) h += '<div class="inf-go">' + nav + '</div>';
      cardLinks(stop, nav).concat(sheetLinks(stop)).forEach(function (l) { links.set(l.href, l); });
      (stop.details || []).forEach(function (d) { (d.links || []).forEach(function (l) { links.set(l.href, l); }); });
      ((info && info.links) || []).forEach(function (l) {
        if (!links.has(l[1])) links.set(l[1], { label: l[0] + ' ↗', href: l[1] });
      });
    });
    h += '<ul class="steps">' + t.details.map(function (line) { return '<li>' + esc(line) + '</li>'; }).join('') + '</ul>';
    if (t.passId) {
      var pass = bookingRows().find(function (x) { return (x.row.ids || []).includes(t.passId); });
      if (pass) h += '<div class="s-refs">' + ticketFacts(pass).codes + '</div>';
    }
    h += askHTML(asks);
    var footer = Array.from(links.values(), linkHTML).join('') + backupLinks(backups);
    return h + (footer ? '<div class="inf-l">' + footer + '</div>' : '') + '</div>';
  }
  V.ticketHTML = function (item) { return transitHTML(item.row.transit, item); };
  V.infoHTML = function (s) {
    if (!s) return '';
    if (s.kind === 'directions') {
      var go = s.target && navHTML(s.target, 'Navigate', s.walking);
      return '<div class="inf">' + (go ? '<div class="inf-go">' + go + '</div>' : '') +
        s.parts.map(function (l) { return stepsHTML(l.html, 'leg') + (l.rail ? railHTML(l.rail) : ''); }).join('') +
        missedHTML(s.backups) + backupLinks(s.backups) + '</div>';
    }
    var parent = P.parent[s._uid];
    if (parent && P.brief(parent).transit) s = parent;
    var brief = P.brief(s);
    if (brief.transit) return transitHTML(brief.transit, brief.booking, s);
    var inf = (P.info || {})[s.name] || null, g = gmapsURL(s.name, inf), h = '<div class="inf">';
    // Apple Maps place card: one big primary action first, then the glanceable facts, then the rest
    var nav = navHTML(s), prim = T.menus.button(s) + cardLinks(s, nav).map(linkHTML).join('');
    if (nav || prim) h += '<div class="inf-go">' + nav + prim + '</div>';
    if (legs.has(s)) h += ctlBtn(s);
    var b = P.brief(s), note = T.mine.note(s._day, s.name);
    if (note) h += '<p class="s-mynote">' + esc(note) + '</p>';
    var stt = R.status(s), meta = [stt.rest, s.time, s.typeLabel].filter(function (v) { return v && !/^\s*[-–—]\s*$/.test(v); }).map(esc).join(' · ');
    if (meta || stt.word) h += '<p class="inf-meta">' + (stt.word ? '<span class="st st-' + stt.kind + '">' + stt.word + '</span>' : '') + meta + '</p>';
    if (s.action) h += '<p class="inf-act">' + esc(s.action) + '</p>';
    if (b.entry) h += '<p class="inf-act">' + esc(b.entry) + '</p>';
    var seat = seatOf(b);
    if (seat) h += '<p class="s-seat">' + esc(seat) + '</p>';
    if (b.fallback) h += '<p class="s-fallback vt-optional"><b>If missed:</b> ' + esc(b.fallback) + '</p>';
    (b.tickets || []).forEach(function (c) {
      if (c.entry) h += '<p class="inf-act">' + esc(c.entry) + '</p>';
    });
    if (s.getThere) h += '<p class="s-get"><b>' + esc(s.getThere.label) + '</b> ' + s.getThere.html + '</p>';
    if (s.meta && s.meta.length) h += '<p class="s-meta">' + s.meta.map(function (m) { return '<span>' + esc(m.text) + '</span>'; }).join('') + '</p>';
    var face = V.face(s);
    if (face.cutoff && face.cutoff.text) h += '<p class="fl vt-warning" data-risk="deadline">' + esc(face.cutoff.text) + '</p>';
    h += V.dietChip(s);
    var fallbackRoute = P.fallbackRoutes[s._uid];
    if (fallbackRoute) h += fallbackRoute.legs.map(function (l) { return '<p class="inf-meta">' + l.html + '</p>'; }).join('');
    var alternatives = P.parent[s._uid] ? [] : P.children[s._uid] || [];
    var pbs = s._day ? V.planBFor(s._day, s.name) : [];
    if (pbs.length) h += '<h3 class="inf-s">' + ic('help') + 'Plan B</h3><ul class="pb-l">' + pbs.map(function (x) { return pbItemHTML(x, true); }).join('') + '</ul>';
    var refs = R.cardRefs(s), pf = s.flags || [],
      plan = (pf.length ? '<div class="fls">' + flagsHTML(pf, face.cutoff) + '</div>' : '') + (refs.length ? '<p class="s-refs">' + refs.map(copyRefHTML).join('') + '</p>' : '');
    if (inf) {
      if (inf.do && inf.do.length) h += '<h3 class="inf-s">' + ic('spark') + 'Do here</h3><ul class="inf-do">' + inf.do.map(function (x) { return '<li>' + esc(face.diet && face.diet.replaceTip === x ? face.diet.tip : x) + '</li>'; }).join('') + '</ul>';
      h += askHTML(inf.ask);
      if (inf.tip) h += '<p class="inf-tip">' + ic('info') + '<span>' + esc(inf.tip) + '</span></p>';
    }
    if (plan) h += '<h3 class="inf-s">Plan notes</h3>' + plan;
    if (inf) {
      h += '<h3 class="inf-s">' + ic('pin') + 'About</h3><p class="inf-w">' + esc(inf.what) + '</p>';
      if (inf.known) h += '<p class="inf-k">' + esc(inf.known) + '</p>';
    }
    // the planner's own booking / desk notes for this stop (Bookings and Prep items, verbatim)
    // Bookings rows are flat and open this sheet, so the booking's own notes live here (Nic, Dec 19 2026)
    var pr = ((P.panelRefs || {})[s.name] || []).slice(), ticket = bookingFor(s), bk = '';
    if (ticket) {
      bk += ticketNotesHTML(ticket, true);
      (ticket.row.checklist || []).forEach(function (key) {
        if (!pr.some(function (r) { return r[0] === 'bookings' && r[1] === key; })) pr.push(['bookings', key]);
      });
    }
    pr.forEach(function (r) {
      var x = (P.panel(r[0]) || { parts: [] }).parts.filter(function (p) { return p.key === r[1] || (p.title || '').replace(/<[^>]+>/g, '') === r[1]; })[0];
      if (!x) return;
      if (x.kind === 'booking') bk += '<div class="inf-bk' + (x.urgent ? ' urgent' : '') + '"><p class="bk-when' + deadlineAttrs(x) + '>' + esc(x.when) + '</p><p class="bk-what">' + esc(x.what) + '</p>' +
        x.notes.map(function (n) { return '<p class="bk-n">' + n + '</p>'; }).join('') + '<div class="prose">' + x.more.join('') + '</div></div>';
      else bk += '<div class="inf-bk"><p class="bk-what">' + x.title + '</p><div class="prose">' + x.html + '</div></div>';
    });
    if (bk) h += '<h3 class="inf-s">Booking &amp; notes</h3>' + bk;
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
    if (s.details && s.details.length) h += '<h3 class="inf-h">From the plan</h3><div class="more-b inf-d">' + rowsHTML(s.details) + '</div>';
    // Keep alternate routes and place facts reachable without opening another sheet.
    alternatives.forEach(function (x) {
      h += '<section class="sub-item ' + V.face(x).cls + '"><h3 class="inf-h">' +
        esc(P.brief(x).name || x.name.replace(/^Backup · /, '')) + '</h3>' + V.infoHTML(x) + '</section>';
    });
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
  var NOTICE_IC = { warn: 'info', plan: 'swap', info: 'info' };
  function itemHTML(it) {
    if (legs.has(it)) return legHTML(it);
    switch (it.kind) {
      case 'stop':
        var mk = myMark(it), f = V.face(it), opt = f.type === 'optional';
        var folded = opt && !mk && T.mine.pref('optView') !== 'show';
        var time = P.brief(it).time || it.time, row = !opt && (f.type === 'loose' || f.type === 'anchor');
        if (row) return '<div class="it rv ' + f.cls + (mk ? ' is-' + mk : '') + '" id="' + it._uid + '" role="group" aria-label="' + V.label(it) + '">' + rowHTML(it, f) + '</div>';
        return '<div class="it rv ' + f.cls + (opt ? ' is-opt' : '') + (mk ? ' is-' + mk : '') +
          '" id="' + it._uid + '" role="group" aria-label="' + V.label(it) + '">' +
          '<p class="it-t">' + (folded ? '' : V.timeHTML(time, f)) + '</p><div class="it-c">' +
          (mk === 'skip' ? skipFoldHTML(it) : folded ? optFoldHTML(it) : stopHTML(it)) + '</div></div>';
      case 'notice':
        var nic = NOTICE_IC[it.tone] || '';
        return '<div class="it full rv vt-note"><div class="nt nt-' + esc(it.tone === 'warn' ? 'info' : it.tone) + '">' + (it.key ? '<p class="nt-k">' + (nic ? ic(nic) : '') + esc(it.key) + (it._upd ? ' ' + updTag(it) : '') + '</p>' : (it._upd ? '<div class="s-tags" style="margin:0 0 6px">' + updTag(it) + '</div>' : '')) +
          stepsHTML(it.html, 'nt', it.key ? '' : nic) + (it.more ? '<div class="more-b"><p class="nt-t">' + it.more + '</p></div>' : '') + '</div></div>';
      case 'nearby':
        return '<div class="it full vt-loose"><p class="nearby"><b>' + esc(it.label) + '</b> ' + it.html + '</p></div>';
      case 'party':
        // shared stops ("Nic + Elly") leave the lane for a block no filter hides; the walk chip that led into one is dropped (it was one person's walk)
        var own = [], both = [];
        it.items.forEach(function (x, i) {
          var nx = it.items[i + 1];
          if (x.kind === 'stop' && P.shared(x)) both.push(x);
          else if (!(x.kind === 'walk' && nx && nx.kind === 'stop' && P.shared(nx))) own.push(x);
        });
        return '<div class="party vt-lane p-' + esc(it.party) + '" data-party="' + esc(it.party) + '">' + (it.heading.length > 44 ? '<details class="clamp"><summary class="party-h"><span class="who w-' + esc(it.party) + '">' + esc(it.who) + '</span><span class="clamp-t">' + esc(it.heading) + '</span></summary></details>' :
          '<p class="party-h"><span class="who w-' + esc(it.party) + '">' + esc(it.who) + '</span> ' + esc(it.heading) + '</p>') +
          timeline(own) + '</div>' +
          (both.length ? '<div class="party vt-lane p-both"><p class="party-h"><span class="who">Nic + Elly</span> Together</p>' + both.map(itemHTML).join('') + '</div>' : ''); // GEN: "Together" label
      default:
        return '<div class="it full prose vt-note">' + (it.html || '') + '</div>';
    }
  }
  /* glance facts → chips (short) and quiet lines (the long cost caveat), same words */
  function glanceHTML(glance) {
    var chips = [], longs = [], money = false;
    R.splitDots(glance).forEach(function (g) {
      var t = g.replace(/<[^>]+>/g, '');
      if (t.length > 48) { longs.push(g); return; }
      var e = /^[~≈]?[¥$]/.test(t) ? (money ? '' : (money = true, 'yen')) : /\d(\.\d)?\s?(mi|km)$/.test(t) ? 'pin' : /^(easy|moderate|hard|steady|light|busy)/i.test(t) ? 'walk' : /loose|free\b/i.test(t) ? 'clock' : '';
      // the same cost in dollars right after the yen chip joins that chip instead of getting its own (same words)
      if (/^[~≈]?\$/.test(t) && chips.length && chips[chips.length - 1].indexOf('data-ic="yen"') >= 0 && /[¥]/.test(chips[chips.length - 1])) { chips[chips.length - 1] = chips[chips.length - 1].replace(/<\/li>$/, ' · ' + g + '</li>'); return; }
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
  function timeline(items) {
    return visible(items).map(function (it) {
      if (it.kind === 'notice' || it.kind === 'nearby') {
        return '<details class="trip-leg"><summary>' + esc(it.key || it.label || 'Notes') + '</summary>' + itemHTML(it) + '</details>';
      }
      return itemHTML(it);
    }).join('');
  }
  V.dayHTML = function (d) {
    var i = P.days.indexOf(d.day), prev = P.days[i - 1], next = P.days[i + 1];
    var pf = V.partyFilterHTML(d), stT = N.state();
    if (pf && stT.phase === 'trip' && stT.day === d.day) pf = pf.replace('class="party-f"', 'class="party-f pf-hero-today"');
    /* The day's first bookend: the planner's wake and leave phrases on the row, the rest of that sentence in Day details. */
    var startAll = R.splitDots(String(d.start.html).replace(/<\/?mark[^>]*>/gi, ''));
    var startRow = startAll.filter(function (x) { return /^\s*(?:up|out)\b/i.test(R.plain(x)); });
    if (!startRow.length) startRow = startAll.slice(0, 1);
    var startRest = startAll.filter(function (x) { return startRow.indexOf(x) < 0; });
    var h = '<header class="d-hero"><p class="d-eyebrow">' + esc(d.eyebrow) + '</p><h1 class="d-title">' + esc(P.title(d)) + '</h1>' + pf +
      '<p class="d-start vt-anchor"><span class="k">' + esc(d.start.label) + '</span>' +
      '<span class="d-start-t">' + startRow.join(' · ') + '</span></p>' +
      '<details class="day-brief"><summary>Day details</summary>' +
      startRest.map(function (s) { return '<p class="d-start2">' + s + '</p>'; }).join('') +
      d.start2.map(function (s) { return '<p class="d-start2">' + s + '</p>'; }).join('');
    if (d.glance) h += glanceHTML(d.glance);
    h += '<p class="d-start2">' + esc(d.title) + '</p>';
    if (d.first) h += '<section class="first rv"><h2>' + esc(d.first.heading) + '</h2><ul>' + d.first.items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      (d.first.more ? '<div class="more-b">' + d.first.more + '</div>' : '') + '</section>';
    var notes = [], blocks = '';
    d.blocks.forEach(function (b) {
      var items = b.items.filter(function (it) {
        if (it.kind === 'notice' || it.kind === 'nearby') {
          notes.push(itemHTML(it));
          return false;
        }
        return !P.foldedRoutes[it._uid];
      });
      var content = timeline(items);
      if (!content) return;
      var heading = b.heading.split(/ · | — /)[0];
      var inner = '<div class="tl">' + content + '</div>';
      blocks += '<section class="blk' + (allOptional(b) ? ' blk-allopt' : '') + '"><h2 class="blk-h vt-section">' + esc(heading) + '</h2>' + inner + '</section>';
      if (heading !== b.heading) notes.push('<p class="d-start2">' + esc(b.heading) + '</p>');
    });
    h += notes.join('') + '</details></header>';
    var separate = Object.values(P.ticketSheets).filter(function (x) { return x.row.day === d.day; });
    if (separate.length) h += '<section class="blk party vt-lane p-family"><h2 class="party-h"><span class="who w-family">' +
      esc(separate[0].row.transit.party || 'Travelling separately') + '</span></h2><div class="tl">' +
      separate.map(legHTML).join('') + '</div></section>';
    h += blocks;
    h += V.planBHTML(d.day);
    if (d.notes) {
      h += '<details class="dnotes"><summary>' + esc(d.notes.summary) + (d._upd ? ' ' + updTag(d) : '') + '</summary><div class="more-b">' + rowsHTML(d.notes.rows) +
        (d.notes.figure ? '<figure class="fig" role="group" aria-label="' + esc(d.notes.figure.label) + '" style="margin:0">' + d.notes.figure.svg + (d.notes.figure.caption ? '<figcaption>' + esc(d.notes.figure.caption) + '</figcaption>' : '') + '</figure>' : '') +
        '</div></details>';
    }
    if (stT.day === d.day || (!stT.day && d.day === P.days[0])) h += '<a class="row-link" href="#picks">' + ic('food') + 'Food picks' + CHEV + '</a>';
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
  V.tripHTML = function () {
    var st = N.state(), today = st.phase === 'trip' && st.day;
    var h = '<header class="p-hero"><p class="d-eyebrow">January 2027</p><h1 class="p-title">Days</h1></header>';
    return h + P.trip.nav.map(function (g) {
      var first = P.day(+g.days[0].id.slice(1));
      var hotel = first.eyebrow.split(' · ').slice(1).join(' · ').replace(/^→\s*/, '');
      return '<section class="stay"><h2>' + esc(g.city) + '</h2><p>' + esc(hotel) + '</p><ol class="ov-days">' +
        g.days.map(function (entry) {
          var n = +entry.id.slice(1), d = P.day(n);
          var here = today === n;
          return '<li' + (here ? ' class="is-today"' : '') + '><a href="#d' + n + '">' +
            '<span class="ov-dd"><b>' + n + '</b>' + esc(d.eyebrow.split(' ')[0]) + '</span>' +
            '<span class="ov-db"><span class="ov-dt">' + esc(P.title(d)) + '</span>' +
            (here ? '<span class="ov-now">Today</span>' : '') + '</span><span class="chev" aria-hidden="true">›</span></a></li>';
        }).join('') + '</ol></section>';
    }).join('') + confirmedHTML();
  };
  /* the planner's "Confirmed" summary (flights, beds, people, day by day): one fold on Days, two taps from Today */
  function confirmedHTML() {
    var bk = P.panel('bookings');
    return bk ? bk.parts.filter(function (x) { return x.kind === 'confirmed'; }).map(function (x) { return partHTML(x, {}); }).join('') : '';
  }
  V.meLinks = function () {
    // Days and Food are tabs: the sheet lists only what has no tab of its own
    return '<div class="me-links"><a class="row-link" href="#changes" data-close>' + ic('swap') + 'What changed' + CHEV + '</a>' +
      '<a class="row-link" href="#watch" data-close>' + ic('clock') + 'Watch list' + CHEV + '</a>' +
      '<a class="row-link" href="#sources" data-close>' + ic('book') + 'Sources<span class="chev" aria-hidden="true">›</span></a></div>';
  };

  /* ---------------- planning panels ---------------- */
  /* Bookings: confirmations (overrides.confirmations, tap to copy) + references the plan itself holds */
  // A row groups confirmations for the same visit. Keep unmatched records visible
  // on older saved plans, or when a new reservation arrives before row metadata.
  function bookingRows() {
    var confs = P.confs || {}, items = confs.items || [], used = new Set(), linked = new Set();
    var byId = new Map(items.map(function (c) { return [c.id, c]; }));
    var rows = (confs.rows || []).map(function (row) {
      var s = (P.stops[row.day] || []).find(function (x) { return x.stop.name === row.stop; });
      if (s) linked.add(s.uid);
      var tickets = (row.ids || []).map(function (id) { return byId.get(id); }).filter(Boolean);
      tickets.forEach(function (c) { used.add(c); });
      return { row: row, s: s, tickets: tickets };
    });
    items.forEach(function (c) {
      if (used.has(c)) return;
      var when = (c.dates || '').replace(/\s+(?:20\d\d|JST)\b/g, '');
      rows.push({ row: { name: c.name, when: when }, tickets: [c] });
    });
    R.allRefs().forEach(function (x) {
      if (!linked.has(x.s.uid)) rows.push({ row: { day: x.day, name: x.s.stop.name }, s: x.s, tickets: [] });
    });
    return rows;
  }

  /* the Bookings row of a stop, if it has one */
  function bookingFor(s) { return bookingRows().filter(function (x) { return x.s && x.s.uid === s._uid; })[0] || null; }
  /* What a booking row holds beyond name, time, seat and its main refs: the ticket line (who, dates, provider), the
     row's note, the train, who it is booked under, the entry method and the operator's own order numbers. Shown in
     the stop's Details; a booking with no stop shows it on its row. `inSheet`: Details already prints refs and entry. */
  function ticketNotesHTML(item, inSheet) {
    var row = item.row, h = '', seen = new Set();
    function key(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
    function within(a, b) { a = key(a); b = key(b); return !!a && b.indexOf(a) !== -1; }
    item.tickets.forEach(function (c) {
      // only what the row does not already say: its "when" line carries the dates, its name often the provider
      var name = !within(c.name, row.name) && !within(row.name.split(' · ')[0], c.name) ? c.name : c.name !== row.name && inSheet ? c.name : '';
      var line = [name, (inSheet || !row.when) && c.dates, !within(c.provider, row.name) && c.provider].filter(Boolean).join(' · ');
      if (line && !seen.has(line)) { seen.add(line); h += '<p class="tk-n">' + esc(line) + '</p>'; }
      (c.refs || []).forEach(function (r) {
        if (!r.code || seen.has(r.label + r.code)) return;
        seen.add(r.label + r.code);
        if (/^(Train|Booked under)$/i.test(r.label)) { if (inSheet || !within(r.code, row.name)) h += '<p class="tk-n">' + esc(r.label) + ' · ' + esc(r.code) + '</p>'; }
        else if (/operator order/i.test(r.label)) h += copyRefHTML(r);
      });
      if (c.entry && !inSheet) h += '<p class="tk-n">' + esc(c.entry) + '</p>';
    });
    if (row.note) h += linesHTML(esc(row.note));
    return h;
  }
  /* the stops whose Details list a to-do's or a Prep group's notes (places.json panelRefs) */
  function stopsForTask(key, panel) {
    var names = Object.keys(P.panelRefs || {}).filter(function (n) { return P.panelRefs[n].some(function (r) { return r[0] === (panel || 'bookings') && r[1] === key; }); });
    var out = [];
    P.days.forEach(function (n) { (P.stops[n] || []).forEach(function (x) { if (names.indexOf(x.stop.name) !== -1) out.push(x); }); });
    return out;
  }
  var CHEV = '<span class="chev" aria-hidden="true">›</span>';
  /* A to-do: my tick box, what, when. Its notes live in the Details of the stops that own it (one stop: the row opens
     it); a to-do no stop owns, or several share, shows its notes right here. */
  function checklistHTML(x, done) {
    var on = !!done[x.key], owners = stopsForTask(x.key), s = owners.length === 1 ? owners[0] : null;
    var h = '<div id="bk-' + esc(x.key) + '" class="bk vt-todo' + (x.urgent ? ' urgent' : '') + (on ? ' is-done' : '') + '">' +
      '<label class="bk-c"><input type="checkbox" data-bk="' + esc(x.key) + '"' + (on ? ' checked' : '') + ' aria-label="My checklist: ' + esc(x.what) + '"></label>';
    var head = '<span class="bk-what">' + esc(x.what) + '</span>';
    var due = deadlineAttrs(x);
    if (s) return h + '<button type="button" class="bk-main" data-act="info" data-k="' + esc(s.uid) + '" aria-haspopup="dialog">' + head +
      '<span class="bk-when' + due + '>' + esc(R.splitDots(x.when)[0]) + '</span>' + CHEV + '</button></div>';
    return h + '<div class="bk-main">' + head + R.splitLines(esc(x.when)).map(function (l) { return '<span class="bk-when' + due + '>' + l + '</span>'; }).join('') + '</div>' +
      '<div class="bk-notes">' + x.notes.map(linesHTML).join('') + x.more.map(linesHTML).join('') + '</div></div>';
  }

  /* One flat row per booking (Nic, Dec 19 2026): name, when, seat and the refs. Nothing folds. A row with a stop opens
     that stop's Details, which holds the booking's notes. */
  function ticketFacts(item, inSheet) {
    var row = item.row, s = item.s, refs = [], seen = new Set(), seats = row.seat || '';
    var when = row.when || (row.day + ' Jan' + (s && s.stop.time ? ' · ' + s.stop.time : ''));
    function add(r, secondary) {
      if (!r.code || seen.has(r.code) || r.code === 'EMot') return;
      seen.add(r.code);
      if (/seats/i.test(r.label)) seats = seats || r.code;
      else if (!secondary && !/^(Train|Booked under)$/i.test(r.label)) refs.push(r);
    }
    item.tickets.forEach(function (c) {
      (c.refs || []).forEach(function (r) {
        add(r, s && c.refs.length > 1 && /amex trip|itinerary/i.test(r.label));
      });
    });
    if (s) R.refsOf(s.stop).forEach(function (r) { add(r, refs.length && /itinerary/i.test(r.label)); });
    var compact = refs.length === 1 && when.length < 32 &&
      (refs[0].code.length <= 10 || (refs[0].code.length <= 13 && row.name.length < 16));
    var codes = refs.map(function (r, i) {
      var label = (row.bookingLabels || row.labels || [])[i] || (refs.length > 1 || inSheet ? r.label : row.name);
      return copyRefHTML({ label: label, code: r.code });
    }).join('');
    return { refs: refs, seats: seats, when: when, codes: codes, compact: compact };
  }
  function bookingHTML(item, tasks) {
    var row = item.row, s = item.s, facts = ticketFacts(item);
    var refs = facts.refs, seats = facts.seats, when = facts.when, codes = facts.codes, compact = facts.compact;
    var sheetKey = s ? s.uid : row.transit && row.ids[0];
    var id = '';
    (row.checklist || []).forEach(function (key) {
      // A standalone train ticket already includes the completed task's notes.
      if (!tasks.has(key) || (!sheetKey && !row.note)) return;
      if (!id) id = ' id="bk-' + esc(key) + '"';
      tasks.delete(key);
    });
    var head = '<span class="ticket-name">' + esc(row.name) + '</span><span class="ticket-date">' + esc(when) + '</span>' +
      (seats ? '<span class="ticket-seat">' + esc(seats) + '</span>' : '');
    /* A Bookings row is the reservation itself, so every row is the Booked type: day block on the left. */
    var d = row.day && P.day(row.day), kind = row.unverified ? 'Unverified' : 'Booked';
    return '<li class="ticket vt-booked' + (compact ? ' ticket-short' : '') + '"' + id + ' aria-label="' + esc(kind + ', ' + row.name) + '">' +
      '<span class="ticket-day" aria-hidden="true"' + (d ? ' data-d="' + row.day + '" data-w="' + esc(d.eyebrow.split(' ')[0]) + '">' : '>' + svgI('ticket')) + '</span>' +
      (sheetKey ? '<button type="button" class="ticket-main" data-act="info" data-k="' + esc(sheetKey) + '" aria-haspopup="dialog">' + head + CHEV + '</button>'
        : '<div class="ticket-main">' + head + '</div>') +
      (codes ? '<div class="ticket-codes' + (refs.length === 1 ? ' one' : '') + '">' + codes + '</div>' : '') +
      (sheetKey ? '' : '<div class="ticket-body">' + ticketNotesHTML(item, false) + '</div>') + '</li>';
  }

  function refsBoxHTML(p) {
    var tasks = new Map(), done = LS.get('bk', {});
    p.parts.forEach(function (x) { if (x.kind === 'booking') tasks.set(x.key, x); });
    var rows = '', pending = '';
    bookingRows().forEach(function (item) {
      if (item.row.unverified) pending += bookingHTML(item, tasks);
      else rows += bookingHTML(item, tasks);
    });
    var h = rows ? '<ul class="tickets" aria-label="Booking references">' + rows + '</ul>' : '';
    if (pending) h += '<h2 class="p-h vt-section">Unverified</h2><ul class="tickets">' + pending + '</ul>';
    ((P.confs && P.confs.missing) || []).forEach(function (x) {
      h += '<p class="fine">' + esc(x.name) + ' · ' + esc(x.dates) + ' · ' + esc(x.where) + '</p>';
    });
    if (tasks.size) h += '<h2 class="p-h vt-section">To do</h2><div class="bk-tasks">' + Array.from(tasks.values()).map(function (x) {
      return checklistHTML(x, done);
    }).join('') + '</div>';
    // The planner's "Confirmed" summary is on Days (V.tripHTML). Its intro paragraph only explains the tick boxes
    // (design rule 3), so it is not shown.
    return h;
  }
  function partHTML(x, done) {
    switch (x.kind) {
      case 'heading': return '<h2 class="p-h vt-section">' + esc(x.text) + '</h2>';
      case 'para': return '<p class="p-para' + (x.muted ? ' muted' : '') + '">' + x.html + '</p>';
      case 'confirmed':
        return '<details class="dnotes cf-fold"><summary>' + esc(x.heading) + '</summary><div class="more-b">' + x.facts.filter(function (f) { return f.paras.some(Boolean); }).map(function (f) { // a fact an override emptied was cancelled
          return '<div class="cf"><span class="cf-k">' + esc(f.key) + '</span><div class="cf-m">' + f.paras.map(linesHTML).join('') + f.more.map(linesHTML).join('') + '</div></div>';
        }).join('') + '</div></details>';
      case 'booking': return checklistHTML(x, done);
      case 'group':
        // flat: the title and its lines, nothing to open (Prep is two taps from Today, so its facts cannot fold)
        return '<section class="grp rv vt-note"><h3 class="grp-h"><span>' + x.title + '</span>' + updTag(x) + '</h3><div class="grp-b prose">' + linesHTML(x.html) +
          (x.shoes || []).filter(function (s) { return s.name; }).map(function (s) { // a row whose name an override emptied was cut
            return '<div class="shoe"><a class="shoe-n" href="' + esc(s.href) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a><div class="shoe-s">' + s.spec.concat(s.meta).map(function (z) { return R.splitLines(z).map(function (l) { return '<span>' + l + '</span>'; }).join(''); }).join('') + '</div>' + linesHTML(s.html) + '</div>';
          }).join('') + (x.qc || []).map(qcHTML).join('') + '</div></section>';
      default: return '<div class="prose">' + (x.html || '') + '</div>';
    }
  }
  V.panelHTML = function (p) {
    var bookings = p.id === 'bookings';
    var h = '<header class="p-hero"><h1 class="p-title">' + esc(p.title) + '</h1></header>';
    if (bookings) return h + refsBoxHTML(p);
    var done = LS.get('bk', {}), prep = p.id === 'prep';
    return h + p.parts.map(function (x) {
      // Elly's allergy card has one home, the diet card: Prep links to it instead of printing it again
      if (prep && x.kind === 'group' && /allergy card/i.test(x.title)) return '<button type="button" class="row-link grp-link" data-act="diet" aria-haspopup="dialog">' + svgI('food') + 'Elly’s diet card<span class="chev" aria-hidden="true">›</span></button>';
      // a note one stop owns (a hotel's desk notes) has one home, that stop's Details: Prep links to it
      var owners = prep && x.kind === 'group' ? stopsForTask(String(x.title).replace(/<[^>]+>/g, ''), 'prep') : [];
      if (owners.length === 1) return '<button type="button" class="row-link grp-link" data-act="info" data-k="' + esc(owners[0].uid) + '" aria-haspopup="dialog"><span>' + x.title + '</span>' + CHEV + '</button>';
      return partHTML(x, done);
    }).join('') + (prep && V.planBFor(0).length ? '<section class="grp more-help">' + V.helpHTML() + '</section>' : '');
  };

  /* ---------------- More (#more): the planning pages, one short row each (tab bar has room for five) ---------------- */
  V.moreHTML = function () {
    function row(href, icon, t, sub, act) {
      var inner = ic(icon) + '<span class="more-t">' + esc(t) + (sub ? '<span class="more-s">' + esc(sub) + '</span>' : '') + '</span><span class="chev" aria-hidden="true">›</span>';
      return act ? '<button type="button" class="row-link more-r" data-act="' + act + '" aria-haspopup="dialog">' + inner + '</button>' : '<a class="row-link more-r" href="' + href + '">' + inner + '</a>';
    }
    return '<header class="p-hero"><h1 class="p-title">More</h1></header><nav class="more-l" aria-label="More pages">' +
      row('#bookings', 'ticket', 'Bookings') +
      row('#trip', 'cal', 'Trip at a glance') +
      row('', 'food', 'Elly’s diet card', '', 'diet') +
      row('#prep', 'bag', 'Prep') +
      row('#mine', 'gear', 'Settings') +
      '</nav>';
  };
  /* trip-wide help (overrides.json planB items with day 0): emergency numbers, train status pages, today's Plan B */
  V.helpHTML = function () {
    var items = V.planBFor(0); if (!items.length) return '';
    var st = N.state(), today = st && st.phase === 'trip' ? st.day : null, pbN = today ? V.planBFor(today).length : 0;
    return '<section class="help" aria-labelledby="help-h"><h2 id="help-h" class="inf-s">' + ic('help') + 'If something goes wrong</h2>' +
      (pbN ? '<p><a class="lk lk-b" href="#d' + today + '" data-planb="' + today + '">Today’s Plan B (' + pbN + ')</a></p>' : '') +
      '<ul class="pb-l">' + items.map(function (x) {
        var tel = x.tel ? '<a class="lk lk-b" href="tel:' + esc(x.tel.replace(/[^0-9+]/g, '')) + '">Call ' + esc(x.tel) + '</a>' : '';
        var src = (x.sources || []).map(function (s) { var u = Array.isArray(s) ? s[1] : s, l = Array.isArray(s) ? s[0] : hostOf(u); return '<a class="lk" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l) + ' ↗</a>'; }).join('');
        return '<li class="pb-i"><p class="pb-if"><b>' + esc(x.name) + '</b></p>' + linesOf(esc(x['do'])) + ((tel || src) ? '<p class="pb-lk">' + tel + src + '</p>' : '') + '</li>';
      }).join('') + '</ul></section>';
  };

  /* The entire sheet is shown to restaurant staff. Keep personal notes in Food and stop Details. */
  V.dietHTML = function () {
    var prep = P.panel('prep');
    var card = prep && prep.parts.find(function (x) { return x.kind === 'group' && /allergy card/i.test(x.title); });
    return card ? '<div class="diet-card">' + card.html + '</div>' : '';
  };
})(window.TripApp);
