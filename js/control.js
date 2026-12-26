/* control: the pages and sheets that let Nic (or Elly) steer the trip from the phone without touching the shared plan.
   · "My controls" (#mine): display settings, my marks and notes, change requests for Claude, backup / restore
   · "What changed" (#changes): every dated override, cut, move, add and meal block, sortable and by day
   · the stop sheet (••• on a stop): Done / Skip, my note, ask for a change
   · search (header magnifier, ⌘K's big sibling): every stop, my notes and booking refs
   HTML only; events live in js/app.js (ACTIONS). Planner words are shown verbatim and escaped; the rest is app text. */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, N = T.nowModel, V = T.views, M = T.mine, LS = T.LS;
  var esc = T.esc, ic = T.ic;
  var K = T.control = { chg: { sort: 'new', day: 'all' } };

  function seg(label, k, cur, opts) {
    return '<div class="ctl-row"><p class="ctl-k">' + esc(label) + '</p><div class="seg" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) {
      return '<button type="button" data-act="pref" data-k="' + esc(k) + '" data-v="' + esc(String(o[0])) + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div></div>';
  }
  function dayLabelOf(n) { var d = P.day(n); return d ? P.dayLabel(d) : ''; }
  function stopRef(day, name) { var s = (P.stops[day] || []).filter(function (x) { return x.stop.name === name; })[0]; return s ? s.uid : ''; }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00Z'); if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  /* ---------------- My controls (#mine) ---------------- */
  K.settingsHTML = function () {
    var theme = LS.get('theme', 'auto');
    return seg('Optional stops in the days', 'optView', M.pref('optView'), [['fold', 'Folded'], ['show', 'Shown'], ['hide', 'Hidden']]) +
      seg('Stops I skipped', 'skipView', M.pref('skipView'), [['fold', 'Folded'], ['hide', 'Hidden']]) +
      seg('Optional pins on the map', 'mapOpt', LS.get('mapOpt', false) ? 'on' : 'off', [['off', 'Hidden'], ['on', 'Shown']]) +
      
      seg('On split days, show', 'party', N.partyPick(), [['all', 'Both'], ['elly', 'Elly + Madi'], ['nic', 'Nic']]) +
      seg('Appearance', 'theme', theme, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]);
  };
  function marksHTML() {
    var all = M.marks(), notes = M.notes(), byDay = {};
    Object.keys(all).forEach(function (k) { var i = k.indexOf('|'), d = +k.slice(0, i); (byDay[d] = byDay[d] || []).push({ name: k.slice(i + 1), s: all[k].s }); });
    var days = Object.keys(byDay).map(Number).sort(function (a, b) { return a - b; });
    var h = '';
    if (!days.length) h += '<p class="ctl-empty">No stops marked.</p>';
    else h += days.map(function (d) {
      return '<div class="ctl-grp"><p class="ctl-gk">' + esc(dayLabelOf(d)) + '</p>' + byDay[d].map(function (x) {
        var uid = stopRef(d, x.name);
        return '<div class="ctl-item"><a class="ctl-a" href="#d' + d + '"' + (uid ? ' data-jump="' + esc(uid) + '"' : '') + '>' + V.markPill(x.s) + '<span>' + esc(x.name) + '</span></a>' +
          '<button type="button" class="ctl-x" data-act="unmark" data-day="' + d + '" data-name="' + esc(x.name) + '">Undo</button></div>';
      }).join('') + '</div>';
    }).join('') + '<button type="button" class="ctl-btn ctl-quiet" data-act="clearmarks">Clear all marks</button>';
    var nk = Object.keys(notes).sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });
    if (nk.length) h += '<h3 class="ctl-sub">' + ic('note') + 'My notes</h3>' + nk.map(function (k) {
      var i = k.indexOf('|'), d = +k.slice(0, i), name = k.slice(i + 1), uid = stopRef(d, name);
      return '<a class="ctl-note" href="#d' + d + '"' + (uid ? ' data-jump="' + esc(uid) + '"' : '') + '><span class="ctl-nk">' + esc(dayLabelOf(d)) + ' · ' + esc(name) + '</span><span class="ctl-nv">' + esc(notes[k]) + '</span></a>';
    }).join('');
    return h;
  }
  function asksHTML() {
    var list = M.asks();
    var h = list.length ? '<ol class="ctl-asks">' + list.map(function (a) {
      var where = a.day ? dayLabelOf(a.day) + (a.stop ? ' · ' + a.stop : '') : 'General';
      return '<li><div><p class="ctl-ak">' + esc(where) + '</p><p class="ctl-av">' + esc(a.text) + '</p></div><button type="button" class="ctl-x" data-act="dropask" data-id="' + esc(a.id) + '" aria-label="Delete request">Delete</button></li>';
    }).join('') + '</ol>' : '<p class="ctl-empty">No requests.</p>';
    h += '<label class="ctl-lab" for="ask-new">New request</label><textarea id="ask-new" class="ctl-ta" rows="2" placeholder="Move a stop to Tuesday evening"></textarea>' +
      '<div class="ctl-btns"><button type="button" class="ctl-btn" data-act="addask">Save request</button>' +
      (list.length ? '<button type="button" class="ctl-btn ctl-go" data-act="copyasks">Copy all for Claude</button>' : '') + '</div>';
    if (list.length) h += '<p class="ctl-fine">Paste it to Claude. Once a change is in the plan, delete the request here.</p>';
    return h;
  }
  K.mineHTML = function () {
    var nm = Object.keys(M.marks()).length, na = M.asks().length;
    return '<header class="p-hero"><h1 class="p-title">Settings</h1></header>' +
      '<section class="ctl-sec" id="ctl-set"><h2 class="ctl-h">Display</h2>' + K.settingsHTML() + '</section>' +
      '<section class="ctl-sec" id="ctl-asks"><h2 class="ctl-h">Change requests' + (na ? ' <span class="ctl-n">' + na + '</span>' : '') + '</h2>' + asksHTML() + '</section>' +
      '<section class="ctl-sec" id="ctl-marks"><h2 class="ctl-h">Done and skipped' + (nm ? ' <span class="ctl-n">' + nm + '</span>' : '') + '</h2>' +
      marksHTML() + '</section>' +
      '<section class="ctl-sec" id="ctl-legend"><h2 class="ctl-h">Legend</h2><ul class="legend">' + V.TYPES.map(function (t) {
        return '<li><span class="lg-sw lg-' + t[0] + '" aria-hidden="true">' + (t[0] === 'food' ? T.svgI('food') : '') + '</span><span class="lg-t"><b>' + esc(t[1]) + '</b><span>' + esc(t[2]) + '</span></span></li>';
      }).join('') + '</ul></section>' +
      '<section class="ctl-sec" id="ctl-bak"><h2 class="ctl-h">Backup</h2><p class="ctl-fine">Marks, notes, requests, settings, ticks and ratings on this phone.</p>' +
      '<div class="ctl-btns"><button type="button" class="ctl-btn" data-act="backup">Copy backup</button></div>' +
      '<label class="ctl-lab" for="bak-in">Restore from a backup</label><textarea id="bak-in" class="ctl-ta" rows="2" placeholder="Paste a backup here"></textarea>' +
      '<div class="ctl-btns"><button type="button" class="ctl-btn" data-act="restore">Restore</button></div></section>' +
      // What changed, Watch list and Sources live here now (docs/DESIGN-RULES.md rule 5), one row each
      '<section class="ctl-sec" id="ctl-plan"><h2 class="ctl-h">The plan</h2><nav class="more-l" aria-label="Plan pages">' +
      [['#changes', 'What changed'], ['#watch', 'Watch list'], ['#sources', 'Sources']].map(function (r) {
        return '<a class="row-link more-r" href="' + r[0] + '"><span class="more-t">' + r[1] + '</span><span class="chev" aria-hidden="true">›</span></a>'; }).join('') + '</nav></section>';
  };

  /* ---------------- What changed (#changes) ---------------- */
  var KIND = { fix: 'Fixed', add: 'Added', cut: 'Cut', move: 'Moved', opt: 'Optional', meal: 'Meal' };
  K.changes = function () {
    var uidOf = {}; // override id → the stop it tagged (first one)
    P.days.forEach(function (d) { (P.flat[d] || []).forEach(function (it) { (it._upd || []).forEach(function (u) { if (!it.moved && u.id && !uidOf[u.id]) uidOf[u.id] = { uid: it._uid, name: it.name || '' }; }); }); });
    var out = [], seen = {};
    function push(kind, x, title) {
      var day = x.day, k = kind + '|' + x.date + '|' + day + '|' + (title || (uidOf[x.id] || {}).uid || x.stop || ''); // one row per destination, date and change type
      var hit = uidOf[x.id] || null, panel = typeof day === 'string' ? P.panel(day) : null;
      if (seen[k]) { var o = seen[k]; o.n++; if (!o.uid && hit) { o.uid = hit.uid; if (!title && hit.name && !o.titled) o.title = hit.name; } return; }
      var e = { kind: kind, date: x.date || '', day: day, title: title || (hit && hit.name) || x.stop || (panel ? panel.title : ''), titled: !!(title || (hit && hit.name) || x.stop), reason: x.reason || '', uid: hit ? hit.uid : (typeof day === 'number' && x.stop ? stopRef(day, x.stop) : ''), n: 1 };
      seen[k] = e; out.push(e);
    }
    P.overrides.forEach(function (o) { push('fix', o); });
    P.addStops.forEach(function (a) { push('add', a, a.name); });
    P.dropStops.forEach(function (a) { push('cut', a, a.stop); });
    P.moveStops.forEach(function (a) { push('move', a, a.stop); });
    P.optionalStops.forEach(function (a) { push('opt', a, a.stop); });
    ((P.mealBlocks && P.mealBlocks.add) || []).forEach(function (a) { push('meal', a, a.name); });
    return out;
  };
  K.changesHTML = function () {
    var st = K.chg, all = K.changes(), dayKey = function (e) { return typeof e.day === 'number' ? e.day : 99; };
    var list = all.filter(function (e) { return st.day === 'all' || (st.day === 'panels' ? typeof e.day !== 'number' : e.day === +st.day); });
    list.sort(st.sort === 'day' ? function (a, b) { return dayKey(a) - dayKey(b) || (b.date < a.date ? -1 : b.date > a.date ? 1 : 0); }
      : st.sort === 'old' ? function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : dayKey(a) - dayKey(b); }
      : function (a, b) { return b.date < a.date ? -1 : b.date > a.date ? 1 : dayKey(a) - dayKey(b); });
    var dayOpts = '<button type="button" data-act="chgday" data-v="all" aria-pressed="' + (st.day === 'all') + '">All</button>' +
      P.days.map(function (d) { var n = all.filter(function (e) { return e.day === d; }).length; return n ? '<button type="button" data-act="chgday" data-v="' + d + '" aria-pressed="' + (String(st.day) === String(d)) + '">' + d + '</button>' : ''; }).join('') +
      '<button type="button" data-act="chgday" data-v="panels" aria-pressed="' + (st.day === 'panels') + '">Lists</button>';
    var h = '<header class="p-hero"><h1 class="p-title">What changed</h1></header>' +
      '<div class="ctl-bar"><div class="seg" role="group" aria-label="Sort">' +
      [['new', 'Newest'], ['old', 'Oldest'], ['day', 'By day']].map(function (o) { return '<button type="button" data-act="chgsort" data-v="' + o[0] + '" aria-pressed="' + (st.sort === o[0]) + '">' + o[1] + '</button>'; }).join('') +
      '</div><div class="chips" role="group" aria-label="Which day">' + dayOpts + '</div></div>';
    var lastHead = null;
    h += '<ul class="chg-l">' + list.map(function (e) {
      var head = st.sort === 'day' ? (typeof e.day === 'number' ? dayLabelOf(e.day) : 'Lists') : fmtDate(e.date), hh = '';
      if (head !== lastHead) { hh = '<li class="chg-h">' + esc(head) + '</li>'; lastHead = head; }
      var where = typeof e.day === 'number' ? dayLabelOf(e.day) : ((P.panel(e.day) || {}).title || e.day), href = typeof e.day === 'number' ? '#d' + e.day : '#' + e.day;
      var sub = st.sort === 'day' ? fmtDate(e.date) : where;
      return hh + '<li><a class="chg" href="' + esc(href) + '"' + (e.uid ? ' data-jump="' + esc(e.uid) + '"' : '') + '>' +
        '<span class="chg-top"><span class="chg-k chg-' + e.kind + '">' + KIND[e.kind] + '</span><span class="chg-w">' + esc(sub) + '</span>' + (e.n > 1 ? '<span class="chg-n">' + e.n + ' edits</span>' : '') + '</span>' +
        '<span class="chg-t">' + esc(e.title || (P.day(e.day) || {}).eyebrow || where) + '</span>' +
        '</a></li>';
    }).join('') + '</ul>' + (list.length ? '' : '<p class="ctl-empty">No changes for this day.</p>');
    return h;
  };

  /* ---------------- stop sheet (••• on a stop) ---------------- */
  K.stopSheetHTML = function (s) {
    var day = s._day, mk = M.mark(day, s.name), note = M.note(day, s.name);
    var asks = M.asks().filter(function (a) { return a.day === day && a.stop === s.name; });
    var btn = function (v, label) { return '<button type="button" data-act="mark" data-v="' + v + '" aria-pressed="' + ((mk || '') === v) + '">' + label + '</button>'; };
    return '<p class="ctl-where">' + esc(dayLabelOf(day)) + (s.time ? ' · ' + esc(s.time) : '') + (s.status ? ' · ' + esc([T.reading.status(s).word, T.reading.status(s).rest].filter(Boolean).join(' · ')) : '') + '</p>' +
      '<div class="seg seg-big" role="group" aria-label="Mark this stop">' + btn('', 'Planned') + btn('done', '✓ Done') + btn('skip', 'Skip') + '</div>' +
      (s.status && s.status.kind === 'booked' ? '<p class="ctl-fine">Skipping won’t cancel the booking.</p>' : '') +
      '<label class="ctl-lab" for="note-in">My note</label><textarea id="note-in" class="ctl-ta" rows="3" placeholder="Only on this phone">' + esc(note) + '</textarea>' +
      '<div class="ctl-btns"><button type="button" class="ctl-btn" data-act="savenote">Save note</button></div>' +
      '<label class="ctl-lab" for="ask-in">Ask Claude to change it</label><textarea id="ask-in" class="ctl-ta" rows="2" placeholder="e.g. Move it to the afternoon, or cut it"></textarea>' +
      '<div class="ctl-btns"><button type="button" class="ctl-btn" data-act="addask" data-day="' + day + '" data-name="' + esc(s.name) + '">Save request</button><a class="ctl-btn ctl-quiet" href="#mine" data-jump="ctl-asks">All requests</a></div>' +
      (asks.length ? '<ul class="ctl-mini">' + asks.map(function (a) { return '<li>' + esc(a.text) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="ctl-fine">Marks and notes stay on this phone. Requests go to Claude when you copy them from Settings.</p>';
  };

  /* ---------------- search ---------------- */
  var IDX = null;
  function plain(h) { return String(h || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim(); }
  K.reindex = function () { IDX = null; };
  /* Text as typed on a phone keyboard: lower case, no Latin accents, straight quotes. at[i] is where folded letter i
     stands in the original, so a highlight marks the right letters. Only U+0300–036F goes: か and が stay different. */
  function fold(text) {
    var s = '', at = [], i = 0;
    Array.from(text).forEach(function (c) {
      var f = c.toLowerCase();
      if (f > '\x7f') f = f.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
      for (var j = 0; j < f.length; j++) at.push(i);
      s += f; i += c.length;
    });
    return { text: text, s: s, at: at };
  }
  function index() {
    if (IDX) return IDX;
    IDX = [];
    P.days.forEach(function (d) {
      (P.stops[d] || []).forEach(function (x) {
        var s = x.stop, card = P.brief(s).name, refs = refText(R.refsOf(s).concat(R.cardRefs(s)));
        var body = [s.typeLabel, s.action, (s.meta || []).map(function (m) { return m.text; }).join(' '), (s.details || []).map(function (r) { return r.key + ' ' + plain(r.html); }).join(' '), s.getThere ? plain(s.getThere.html) : '', refs].join(' · ');
        IDX.push({ day: d, jump: x.uid, href: '#d' + d, key: M.key(d, s.name), name: s.name, names: [fold(s.name)].concat(card && card !== s.name ? fold(card) : []),
          k: dayLabelOf(d) + (s.time ? ' · ' + s.time : ''), what: s.typeLabel || '', body: fold(plain(body)) });
      });
    });
    // bookings no stop carries (flights, hotel rooms, the family's trains): the result opens Bookings
    var C = P.confs || {}, items = C.items || [], used = {};
    function booking(row, tickets) {
      IDX.push({ day: row.day || 99, jump: '', href: '#bookings', key: '', name: row.name, names: [fold(row.name)], k: 'Bookings' + (row.when ? ' · ' + row.when : ''), what: row.unverified ? 'Unverified' : '',
        body: fold(tickets.map(function (c) { return c.name + ' · ' + refText(c.refs || []); }).join(' · ')) });
    }
    (C.rows || []).forEach(function (row) {
      var ids = row.ids || []; ids.forEach(function (id) { used[id] = 1; });
      if (!row.stop || !stopRef(row.day, row.stop)) booking(row, items.filter(function (c) { return ids.indexOf(c.id) >= 0; }));
    });
    items.forEach(function (c) { if (!used[c.id]) booking({ name: c.name, when: c.dates }, [c]); });
    return IDX;
  }
  function refText(refs) { var seen = {}; return refs.filter(function (r) { return !seen[r.code] && (seen[r.code] = 1); }).map(function (r) { return r.label + ' ' + r.code; }).join(' '); }
  function snippet(f, q) {
    var n = f.s.indexOf(q); if (n < 0) return '';
    var text = f.text, i = f.at[n], e = n + q.length < f.at.length ? f.at[n + q.length] : text.length;
    var a = Math.max(0, i - 40), b = Math.min(text.length, e + 60);
    return (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, e)) + '</mark>' + esc(text.slice(e, b)) + (b < text.length ? '…' : '');
  }
  K.searchResults = function (raw) {
    var q = fold(String(raw || '').trim()).s;
    if (q.length < 2) return '<p class="ctl-fine">Enter at least two characters.</p>';
    var notes = M.notes(), hits = [];
    index().forEach(function (e) {
      var note = fold(notes[e.key] || ''), score = 0, where = '', name = e.names.filter(function (f) { return f.s.indexOf(q) >= 0; })[0];
      if (name) score = 3;
      else if (note.s.indexOf(q) >= 0) { score = 2; where = ic('note') + snippet(note, q); }
      else if (e.body.s.indexOf(q) >= 0) { score = 1; where = snippet(e.body, q); }
      if (score) hits.push({ e: e, score: score, where: where, name: name ? snippet(name, q) : esc(e.name) });
    });
    hits.sort(function (a, b) { return b.score - a.score || a.e.day - b.e.day; });
    if (!hits.length) return '<p class="ctl-empty">Nothing matches “' + esc(raw.trim()) + '”.</p>';
    return '<p class="ctl-fine">' + hits.length + (hits.length === 1 ? ' result' : ' results') + '</p><ul class="srch-l">' + hits.slice(0, 40).map(function (h) {
      var e = h.e;
      return '<li><a class="srch" href="' + e.href + '"' + (e.jump ? ' data-jump="' + esc(e.jump) + '"' : ' data-close') + '><span class="srch-k">' + esc(e.k) + '</span>' +
        '<span class="srch-n">' + h.name + '</span>' + (h.where ? '<span class="srch-s">' + h.where + '</span>' : (e.what ? '<span class="srch-s">' + esc(e.what) + '</span>' : '')) + '</a></li>';
    }).join('') + '</ul>';
  };
})(window.TripApp);
