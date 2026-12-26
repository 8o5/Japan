/* mine: what Nic or Elly set on this phone, never the shared plan. Stop marks (done / skipped), my notes, change
   requests to send to Claude, display settings, and a backup of every personal jp27.* key. No DOM.
   Interface: Mine.mark(day, name) · setMark(day, name, 'done'|'skip'|null) · note(day, name) · setNote(day, name, text)
   · asks() · addAsk(day, name, text) · dropAsk(id) · asksText() · pref(k) · setPref(k, v) · backup() · readBackup(json) · restore(json)
   · marks() · notes() · clearMarks(). Keys: jp27.marks, jp27.notes, jp27.asks, jp27.prefs (all new, all local). */
(function (T) {
  'use strict';
  var LS = T.LS, M = T.mine = {};
  var key = M.key = function (day, name) { return day + '|' + name; };

  /* ---------------- marks: {"day|stop": {s: 'done'|'skip', at: ms}} ---------------- */
  M.marks = function () { return LS.get('marks', {}); };
  M.mark = function (day, name) { var m = M.marks()[key(day, name)]; return m ? m.s : null; };
  M.setMark = function (day, name, s) {
    var all = M.marks(), k = key(day, name);
    if (s === 'done' || s === 'skip') all[k] = { s: s, at: T.now() }; else delete all[k];
    LS.set('marks', all);
  };
  M.clearMarks = function () { LS.set('marks', {}); };

  /* ---------------- my notes: {"day|stop": "text"} (plain text, always escaped when shown) ---------------- */
  M.notes = function () { return LS.get('notes', {}); };
  M.note = function (day, name) { return M.notes()[key(day, name)] || ''; };
  M.setNote = function (day, name, text) {
    var all = M.notes(), k = key(day, name), t = String(text || '').replace(/\s+$/, '');
    if (t) all[k] = t.slice(0, 2000); else delete all[k];
    LS.set('notes', all);
  };

  /* ---------------- change requests: the plan only changes through approved overrides (ADR 0001), so a wish
     made on the phone is saved here and copied out as one message for Claude ---------------- */
  M.asks = function () { return LS.get('asks', []); };
  M.addAsk = function (day, name, text) {
    var t = String(text || '').trim(); if (!t) return null;
    var list = M.asks(), a = { id: 'a' + T.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), day: day || null, stop: name || '', text: t.slice(0, 2000), at: T.now() };
    list.push(a); LS.set('asks', list); return a;
  };
  M.dropAsk = function (id) { LS.set('asks', M.asks().filter(function (a) { return a.id !== id; })); };
  M.asksText = function () {
    var P = T.plan, who = (function () { try { return (localStorage.getItem('jp27.who') || '').replace(/"/g, ''); } catch (e) { return ''; } })();
    var name = who === 'elly' ? 'Elly' : 'Nic', list = M.asks();
    if (!list.length) return '';
    return 'Japan planner change requests from ' + name + ' (' + list.length + '):\n' + list.map(function (a, i) {
      var d = a.day && P.day(a.day), where = d ? P.dayLabel(d) + (a.stop ? ' · ' + a.stop : '') : (a.stop || 'General');
      return (i + 1) + '. ' + where + ': ' + a.text;
    }).join('\n');
  };

  /* ---------------- display settings ---------------- */
  var PREF_DEF = { optView: 'fold', skipView: 'fold', hideUpd: false };
  M.pref = function (k) { var p = LS.get('prefs', {}); return p[k] === undefined ? PREF_DEF[k] : p[k]; };
  M.setPref = function (k, v) { var p = LS.get('prefs', {}); p[k] = v; LS.set('prefs', p); };

  /* ---------------- backup / restore of everything personal on this phone ----------------
     Not included on purpose: jp27.who / pendingJoin (phone linking is redone with a setup link), tripCache, geo, wx. */
  var PERSONAL = ['marks', 'notes', 'asks', 'prefs', 'party', 'theme', 'mapOpt', 'qc', 'bk', 'visits', 'foodRatings', 'foodRater'];
  M.backup = function () {
    var out = { app: 'jp27', v: 1, at: new Date(T.now()).toISOString(), keys: {} };
    PERSONAL.forEach(function (k) { var v = LS.get(k, undefined); if (v !== undefined) out.keys[k] = v; });
    return JSON.stringify(out);
  };
  /* What each key must look like. One wrong value (a null list, a mark with no state) can stop the app from opening. */
  function plain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function text(v) { return typeof v === 'string'; }
  function mapOf(ok) { return function (v) { return plain(v) && Object.keys(v).every(function (k) { return ok(v[k]); }); }; }
  function oneOf() { var l = Array.prototype.slice.call(arguments); return function (v) { return l.indexOf(v) >= 0; }; }
  var SHAPE = {
    marks: mapOf(function (m) { return plain(m) && (m.s === 'done' || m.s === 'skip'); }), notes: mapOf(text),
    asks: function (v) { return Array.isArray(v) && v.every(function (a) { return plain(a) && text(a.id) && text(a.text); }); },
    prefs: plain, qc: plain, bk: plain, visits: mapOf(plain), foodRatings: mapOf(plain),
    party: oneOf('all', 'elly', 'nic'), theme: oneOf('auto', 'light', 'dark'), mapOpt: oneOf(true, false), foodRater: oneOf('elly', 'nic')
  };
  /* the backup's keys, or null when it isn't a whole, sound backup */
  M.readBackup = function (json) {
    var o; try { o = JSON.parse(json); } catch (e) { return null; }
    if (!o || o.app !== 'jp27' || !plain(o.keys)) return null;
    return PERSONAL.every(function (k) { return !Object.prototype.hasOwnProperty.call(o.keys, k) || SHAPE[k](o.keys[k]); }) ? o.keys : null;
  };
  M.restore = function (json) {
    var keys = M.readBackup(json), n = 0; if (!keys) return -1;
    PERSONAL.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(keys, k)) { LS.set(k, keys[k]); n++; } });
    if (Object.prototype.hasOwnProperty.call(keys, 'foodRatings') && T.food && T.food.markRestored) T.food.markRestored(); // restored ratings go to the linked phones too
    return n;
  };
})(window.TripApp);
