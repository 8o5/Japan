/* maproute: one day's stops and travel legs for the route map.
   Reads the loaded trip (planner text verbatim) and places (coordinates only). No DOM.
   Maproute.build(day, party) → { day, label, title, eyebrow, city, split, party, stops, legs, unplaced, center }. */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, N = T.nowModel;
  var MR = T.maproute = {};

  function km(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return Infinity;
    var R_ = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R_ * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function durPhrases(text) {
    var t = String(text || ''), out = [], m;
    var re = /about\s+\d+\s*h\s*\d{1,2}|about\s+\d+h\d{1,2}|\d+\s*h\s*\d{1,2}\s*min|~?\d+(?:\s*[–\-]\s*\d+)?\s*min(?:utes)?(?:\s+on\s+(?:foot|the\s+[\w'-]+|a\s+\w+))?/ig;
    while ((m = re.exec(t))) {
      var p = m[0].replace(/\s+/g, ' ');
      if (out.indexOf(p) < 0) out.push(p);
    }
    return out;
  }
  function sumMinutes(text) {
    var t = String(text || '');
    var hm = /(\d+)\s*h(?:ours?)?\s*(\d{1,2})(?!\d)/i.exec(t);
    if (hm) return (+hm[1]) * 60 + (+hm[2] || 0);
    var re = /~?\s*(\d+)(?:\s*[–\-]\s*(\d+))?\s*min/ig, m, sum = 0, n = 0;
    while ((m = re.exec(t))) { sum += m[2] ? Math.round((+m[1] + +m[2]) / 2) : +m[1]; n++; }
    return n ? sum : null;
  }
  function leavePhrase(text) {
    var m = /(?:\bout|\bleave)\s+(~?\s*\d{1,2}:\d{2}\s*(?:AM|PM))/i.exec(String(text || ''));
    return m ? m[1].replace(/\s+/g, ' ').replace(/~\s+/, '~') : '';
  }
  var LINE_RX = /marunouchi|hibiya|ginza|oedo|yamanote|fukutoshin|chuo|keio|odakyu|toei|namboku|tozai|asakusa|shinjuku line|sagano|romancecar|tozan|\bline\b|\btrain\b|\bmetro\b|\bsubway\b|\bjr\b|\b[A-Z]{1,2}\d{2}\b/i;
  function clauseMode(clause) {
    var t = clause || '';
    if (/shinkansen|\bhikari\b|\bnozomi\b|\bkodama\b/i.test(t)) return 'shinkansen';
    if (LINE_RX.test(t) || /\b(express|railway)\b/i.test(t)) return 'rail';
    if (/\bbus\b|limousine|\btaxi\b/i.test(t)) return 'bus';
    if (/on foot|\bwalk\b/i.test(t)) return 'walk';
    return '';
  }
  function vehicleIn(text) {
    if (/shinkansen|\bhikari\b|\bnozomi\b|\bkodama\b/i.test(text)) return 'shinkansen';
    if (LINE_RX.test(text)) return 'rail';
    if (/\bbus\b|limousine|\btaxi\b/i.test(text)) return 'bus';
    if (/on foot|\bwalk\b/i.test(text)) return 'walk';
    return '';
  }
  /* Score each clause. A bare duration ("25–30 min") inherits the vehicle named elsewhere.
     A backup clause doesn't get to define the leg. Walk wins only when it's clearly the long part. */
  function classify(texts, rails) {
    var list = (texts || []).filter(Boolean);
    var text = list.join(' · ');
    var inherited = vehicleIn(text.replace(/backup:[^·]*/gi, ''));
    var best = '', bestMin = -1, bestRank = 0, walkMin = -1, rideMin = -1;
    var rank = { shinkansen: 4, rail: 3, bus: 2, walk: 1, transit: 0 };
    text.split(' · ').forEach(function (p) {
      if (/backup/i.test(p)) return;
      var mode = clauseMode(p);
      var mins = sumMinutes(p);
      if (!mode && mins != null) mode = inherited;
      if (!mode) return;
      var score = mins == null ? 0 : mins;
      if (mode === 'walk') walkMin = Math.max(walkMin, score);
      else if (rank[mode] >= 2) rideMin = Math.max(rideMin, score);
      var r = rank[mode] || 0;
      if (!best || score > bestMin || (score === bestMin && r > bestRank)) { best = mode; bestMin = score; bestRank = r; }
    });
    if (best === 'walk' && (inherited === 'rail' || inherited === 'shinkansen') && walkMin < rideMin + 12) best = inherited;
    if ((rails && rails.length) && bestRank < 3 && best !== 'shinkansen') best = 'rail';
    if (!best && rails && rails.length) best = 'rail';
    var phrases = [];
    list.forEach(function (t) { if (/backup/i.test(t)) return; durPhrases(t).forEach(function (p) { if (phrases.indexOf(p) < 0) phrases.push(p); }); });
    return {
      mode: best || 'transit', phrase: phrases.slice(0, 2).join(' · '), minutes: sumMinutes(text),
      line: (rails && rails[0] && rails[0].line) || '', color: (rails && rails[0] && rails[0].color) || '',
      text: text, rails: rails || []
    };
  }
  /* A "backup only" walk is not the day's line. A walk that can't cover the distance is still drawn, as transit, with the planner's words. */
  function prepare(info, a, b) {
    if (!info) return null;
    var d = km(a, b);
    if (!isFinite(d) || d < 0.04) return null;
    if (/^backup\b|backup only/i.test(info.text || '') && d > 2.5 && info.mode !== 'shinkansen') return null;
    if (info.mode === 'walk' && d > 4.2) return { mode: 'transit', phrase: info.phrase, minutes: info.minutes, line: info.line || '', color: info.color || '', text: info.text, rails: info.rails || [] };
    return info;
  }
  function timeKey(time) {
    if (T.parseClock(time) != null) return '';
    return String(time || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]+/g, ' ').trim();
  }
  function blank() { return { texts: [], rails: [] }; }
  function hasTravel(b) { return !!(b && (b.texts.length || b.rails.length)); }
  function absorb(bucket, item) {
    if (!item) return;
    if (item.kind === 'walk') { if (item.text) { bucket.texts.push(String(item.text)); bucket.own = !!item.own; } return; }
    if (item.kind === 'route') (item.legs || []).forEach(function (l) {
      var tx = R.plain(l.html);
      if (tx) bucket.texts.push(tx);
      (l.rail || []).forEach(function (r) { bucket.rails.push(r); });
    });
  }
  function placeOf(stop) {
    var p = N.placeOf(stop);
    if (p && p.lat != null) return p;
    var t = N.navTarget(stop);
    return (t && t.lat != null) ? t : null;
  }
  function notesOf(stop) {
    var out = [];
    (stop.flags || []).forEach(function (f) {
      var tx = R.plain(f.html);
      if (tx) out.push({ key: f.key || '', text: tx });
    });
    (stop.meta || []).forEach(function (m) {
      if (m && m.text) out.push({ key: '', text: m.text });
    });
    (stop.details || []).forEach(function (row) {
      if (!/about|note|book|diet|hour|time|cash|cost|getting|why|what/i.test(row.key || '')) return;
      var tx = R.plain(row.html);
      if (tx) out.push({ key: row.key || '', text: tx });
    });
    if (stop.getThere && stop.getThere.html) {
      var g = R.plain(stop.getThere.html);
      if (g) out.push({ key: stop.getThere.label || 'Getting there', text: g });
    }
    return out;
  }
  function sleptToken(dayNum) {
    var prev = P.day(dayNum - 1);
    if (!prev) return '';
    var token = String(prev.eyebrow || '').split(' · ').slice(1).join(' · ').split(' · ')[0].replace(/^→\s*/, '').trim();
    if (!token || /^narita$/i.test(token)) return '';
    return token;
  }
  function placeByToken(token) {
    if (!token) return null;
    var n = token.toLowerCase(), keys = Object.keys(P.places || {}), i, k, label, hit = '';
    for (i = 0; i < keys.length; i++) {
      k = keys[i]; label = String((P.places[k] || [])[2] || '');
      if (label.toLowerCase() === n || k.toLowerCase() === n) { hit = k; break; }
    }
    if (!hit) for (i = 0; i < keys.length; i++) {
      k = keys[i]; label = String((P.places[k] || [])[2] || '');
      if (label.toLowerCase().indexOf(n) >= 0 || k.toLowerCase().indexOf(n) >= 0) { hit = k; break; }
    }
    if (!hit) return null;
    var raw = P.places[hit], lat = +raw[0], lng = +raw[1];
    if (!(lat > 20 && lat < 46 && lng > 122 && lng < 154)) return null;
    return { name: token, lat: lat, lng: lng, label: raw[2] || token, q: raw[3] || raw[2] || token };
  }
  function headingInfo(heading) {
    var h = String(heading || '');
    if (!/→|\d+\s*min|\d+\s*h|\bbus\b|\btrain\b|walk|foot|taxi/i.test(h)) return null;
    var info = classify([h], []);
    info.text = h;
    return info;
  }

  MR.fmtMin = function (mins) {
    if (mins == null || !isFinite(mins)) return '';
    mins = Math.round(mins);
    if (mins <= 0) return '';
    if (mins < 60) return mins + ' min';
    var h = Math.floor(mins / 60), m = mins % 60;
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  };

  MR.build = function (dayNum, partyFilter) {
    var day = P.day(dayNum);
    if (!day) return null;
    var filter = partyFilter || 'all';
    var split = !!(day.partyFilter && day.partyFilter.length);
    var pending = {}, last = {}, laneStops = {}, nodes = [], byId = {}, legs = [];
    var seq = 0, blockHeading = '';

    function lanes(party) {
      if (!split) return ['main'];
      if (party) return (filter === 'all' || filter === party) ? [party] : [];
      if (filter === 'nic' || filter === 'elly') return [filter];
      return ['nic', 'elly'];
    }
    function bucket(id) { return pending[id] || (pending[id] = blank()); }
    function addNode(stop, party, optBlock) {
      if (byId[stop._uid]) return byId[stop._uid];
      var pl = placeOf(stop);
      var node = {
        id: stop._uid, n: 0, name: stop.name, short: R.shortName(stop.name),
        time: stop.time || '', typeLabel: stop.typeLabel || '', action: stop.action || '',
        status: T.reading.status(stop).word, statusKind: (stop.status && stop.status.kind) || '',
        party: party || '', optional: !!(stop.optional || optBlock), optBlock: !!optBlock, stay: false,
        area: (pl && pl.label) || day.city || '', lat: pl ? pl.lat : null, lng: pl ? pl.lng : null,
        q: pl ? (pl.q || pl.label || stop.name) : stop.name, label: pl ? (pl.label || stop.name) : stop.name,
        notes: notesOf(stop), refs: R.refsOf(stop), arrive: '', extra: '',
        inLeg: null, outLeg: null, outLegs: [], block: blockHeading, day: dayNum
      };
      byId[stop._uid] = node; nodes.push(node); return node;
    }
    function makeLeg(from, to, info, lane, explicit) {
      return {
        id: 'L' + (seq++), lane: lane, from: from.id, to: to.id,
        fromName: from.short || from.name, toName: to.short || to.name,
        mode: info.mode, phrase: info.phrase || '', minutes: info.minutes, line: info.line || '',
        color: info.color || '', text: info.text || '', rails: info.rails || [],
        explicit: !!explicit, a: { lat: from.lat, lng: from.lng }, b: { lat: to.lat, lng: to.lng }
      };
    }
    function trainBeside(node) {
      if (!node) return null;
      if (/→/.test(node.name || '') || /shinkansen|romancecar/i.test(node.typeLabel || '')) return node;
      var near = null;
      nodes.forEach(function (s) {
        if (!s || s === node || s.lat == null) return;
        if (!/→/.test(s.name || '') && !/shinkansen|romancecar/i.test(s.typeLabel || '')) return;
        if (km(s, node) < 2.2) near = s;
      });
      return near;
    }
    function attach(from, to, info, lane, explicit) {
      if (!from || !to || from.lat == null || to.lat == null) return null;
      info = prepare(info, from, to);
      if (!info) return null;
      var gap = km(from, to);
      if (gap > 40 && (info.minutes == null || info.minutes < 45)) {
        var train = trainBeside(from) || trainBeside(to);
        if (train) {
          var blob = [train.time, train.name, train.typeLabel].filter(Boolean).join(' · ');
          var kept = info.text && info.text !== blob ? info.text : '';
          info = {
            mode: /shinkansen|\bhikari\b|\bnozomi\b/i.test(blob) ? 'shinkansen' : 'rail',
            phrase: durPhrases(blob).slice(0, 2).join(' · '), minutes: sumMinutes(blob),
            line: train.typeLabel || '', color: '', text: blob, rails: []
          };
          if (kept && to) to.extra = (to.extra ? to.extra + ' · ' : '') + kept;
        }
      }
      var leg = makeLeg(from, to, info, lane, explicit);
      legs.push(leg);
      if (!from.outLeg) from.outLeg = leg;
      from.outLegs.push(leg);
      if (!to.inLeg) to.inLeg = leg;
      return leg;
    }

    function onStop(stop, party, optBlock) {
      if (stop.moved) return;
      var ids = lanes(party);
      if (!ids.length) return;
      var node = addNode(stop, party, optBlock);
      var prevSame = null;
      ids.forEach(function (lane) {
        var pend = pending[lane] || blank();
        var prev = last[lane];
        if (prev && timeKey(prev.time) && timeKey(prev.time) === timeKey(node.time) && !hasTravel(pend)) {
          prevSame = prev;
        }
        if (optBlock) {
          if (prev && hasTravel(pend)) {
            var info = classify(pend.texts, pend.rails);
            if (!attach(prev, node, info, lane, true)) node.extra = (node.extra ? node.extra + ' · ' : '') + info.text;
          } else if (!prev && hasTravel(pend)) node.arrive = classify(pend.texts, pend.rails).text;
          pending[lane] = blank();
          return;
        }
        if (node.lat == null) {
          /* No pin: don't swallow the travel that belongs to the next place, only the line that is this stop's own. */
          if (pend.own) { pend.texts.pop(); pend.own = false; }
          (laneStops[lane] = laneStops[lane] || []).push(node);
          return;
        }
        var anchor = (prev && prev.lat != null) ? prev : null;
        if (!anchor) {
          var prior = laneStops[lane] || [];
          for (var pi = prior.length - 1; pi >= 0; pi--) if (prior[pi].lat != null) { anchor = prior[pi]; break; }
        }
        if (hasTravel(pend)) {
          var info2 = classify(pend.texts, pend.rails);
          if (anchor) {
            if (!attach(anchor, node, info2, lane, true)) anchor.extra = (anchor.extra ? anchor.extra + ' · ' : '') + info2.text;
          } else node.arrive = info2.text;
        }
        pending[lane] = blank();
        last[lane] = node;
        (laneStops[lane] = laneStops[lane] || []).push(node);
      });
      if (prevSame && /loose|option|dinner|nearby|or\b/i.test((node.block || '') + ' ' + (prevSame.block || ''))) {
        node.alt = prevSame.alt = true;
      }
    }
    function onTravel(item, party) {
      lanes(party).forEach(function (id) { absorb(bucket(id), item); });
    }
    function walk(items, party, optBlock) {
      (items || []).forEach(function (it) {
        if (it.kind === 'party') walk(it.items, it.party || party, optBlock);
        else if (it.kind === 'stop') onStop(it, party, optBlock);
        else if (it.kind === 'route' || it.kind === 'walk') onTravel(it, party);
      });
    }
    (day.blocks || []).forEach(function (b) { blockHeading = b.heading || ''; walk(b.items, '', !!b.optional); });

    /* Where the morning starts: the previous day's lodging, when it isn't already the first pin. */
    var slept = placeByToken(sleptToken(dayNum));
    if (slept) {
      var origin = null;
      Object.keys(laneStops).forEach(function (lane) {
        var list = laneStops[lane];
        var first = null, fi;
        for (fi = 0; list && fi < list.length; fi++) if (list[fi].lat != null) { first = list[fi]; break; }
        if (!first || km(slept, first) < 0.25) return;
        if (!origin) {
          origin = {
            id: 'stay-' + dayNum, n: 0, name: slept.name, short: slept.name, time: '', typeLabel: '',
            action: '', status: '', statusKind: '', party: '', optional: false, optBlock: false, stay: true,
            area: slept.label || '', lat: slept.lat, lng: slept.lng, q: slept.q, label: slept.label || slept.name,
            notes: [], refs: [], arrive: '', extra: '', inLeg: null, outLeg: null, outLegs: [],
            block: '', day: dayNum
          };
          nodes.unshift(origin);
        }
        var text = first.arrive || '';
        var hop = km(origin, first);
        var info = text ? classify([text], []) : ((hop > 2 && (headingInfo(first.block) || headingInfo(day.blocks[0] && day.blocks[0].heading))) || { mode: hop < 1.6 ? 'walk' : 'transit', phrase: '', minutes: null, line: '', color: '', text: '', rails: [] });
        if (text && attach(origin, first, info, lane, true)) first.arrive = '';
        else attach(origin, first, (hop > 2 && headingInfo(first.block)) || { mode: hop < 1.6 ? 'walk' : 'transit', phrase: '', minutes: null, line: '', color: '', text: '', rails: [] }, lane, false);
        if (origin.outLegs.some(function (l) { return l.to === first.id; })) {
          var at = list.indexOf(first);
          if (at >= 0) list.splice(at, 0, origin);
        }
      });
    }

    /* Gaps the planner doesn't give a route card for: keep the day one connected line. */
    Object.keys(laneStops).forEach(function (lane) {
      var list = (laneStops[lane] || []).filter(function (s) { return s.lat != null; }), i;
      for (i = 1; i < list.length; i++) {
        var a = list[i - 1], b = list[i], d = km(a, b);
        if (legs.some(function (l) { return l.from === a.id && l.to === b.id; })) continue;
        if (a.alt && b.alt) continue;
        if (d < 0.06) continue;
        var info;
        if (d < 1.3) info = { mode: 'walk', phrase: '', minutes: null, line: '', color: '', text: '', rails: [] };
        else info = headingInfo(a.block) || headingInfo(b.block) || { mode: 'transit', phrase: '', minutes: null, line: '', color: '', text: '', rails: [] };
        if (d > 20 && !info.phrase) {
          var train = null, look = [a, b, list[i - 2]];
          for (var ti = 0; ti < look.length && !train; ti++) {
            var cand = look[ti];
            if (cand && (/→/.test(cand.name || '') || /shinkansen|romancecar|train/i.test(cand.typeLabel || ''))) train = cand;
          }
          if (train) {
            var blob = [train.time, train.name, train.typeLabel, train.action].filter(Boolean).join(' · ');
            info = classify([blob], []);
            info.text = blob;
            if (!info.mode || info.mode === 'transit') info.mode = /shinkansen|\bhikari\b|\bnozomi\b/i.test(blob) ? 'shinkansen' : 'rail';
          }
        }
        if (info.mode === 'walk' && d > 4) info = { mode: 'transit', phrase: info.phrase, minutes: info.minutes, line: '', color: '', text: info.text, rails: info.rails || [] };
        attach(a, b, info, lane, false);
      }
    });

    var seen = {}, num = 0;
    nodes.forEach(function (s) {
      if (s.lat == null) return;
      if (!s.stay) s.n = ++num;
      var k = s.lat.toFixed(5) + ',' + s.lng.toFixed(5);
      var c = seen[k] || 0; seen[k] = c + 1;
      s.plotLat = s.lat; s.plotLng = s.lng;
      if (c) {
        var ang = c * 1.2;
        s.plotLat = s.lat + Math.sin(ang) * 0.00012 * c;
        s.plotLng = s.lng + Math.cos(ang) * 0.00015 * c;
        s.stacked = true;
      }
      var start = T.parseClock(s.time), out = s.outLeg;
      if (start == null || !out) return;
      var leave = leavePhrase(out.text), leaveM = leave ? T.parseClock(leave.replace(/^~\s*/, '')) : null;
      if (leave && leaveM != null && leaveM > start) {
        s.stayMin = leaveM - start; s.until = leave; s.stayAbout = false; return;
      }
      var nxt = byId[out.to];
      var end = nxt && T.parseClock(nxt.time);
      if (end == null || end <= start) return;
      var gap = end - start, travel = out.minutes;
      if (travel != null && travel > 0 && travel < gap) { s.stayMin = gap - travel; s.stayAbout = true; }
      else { s.stayMin = gap; s.stayAbout = true; }
      s.until = nxt.time;
    });

    var placed = nodes.filter(function (s) { return s.lat != null; });
    var unplaced = nodes.filter(function (s) { return s.lat == null && !s.stay; }).map(function (s) { return s.short || s.name; });
    var cityName = (day.city || 'Tokyo').split(' · ')[0];
    var cc = (P.cities && P.cities[cityName]) || (P.cities && P.cities.Tokyo) || [35.68, 139.76];
    return {
      day: dayNum, label: P.dayLabel(day), title: day.title || '', eyebrow: day.eyebrow || '',
      city: day.city || '', split: split, party: filter, partyFilter: day.partyFilter || [],
      stops: nodes, placed: placed, legs: legs, unplaced: unplaced,
      center: { lat: cc[0], lng: cc[1] }
    };
  };
})(window.TripApp);
