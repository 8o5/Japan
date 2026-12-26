/* weather: Open-Meteo forecast (no key) for the current day's city, cached an hour in jp27.wx.<city>.
   Interface: Weather.load(force) · Weather.render() · Weather.html(compact) · Weather.wanted() · Weather.city() · Weather.get(). */
(function (T) {
  'use strict';
  var P = T.plan, N = T.nowModel, LS = T.LS, esc = T.esc, $ = T.$, $$ = T.$$;
  var W = T.weather = {};
  var WMO = { 0: ['sun', 'Clear'], 1: ['cloudsun', 'Mostly clear'], 2: ['cloudsun', 'Partly cloudy'], 3: ['cloud', 'Overcast'], 45: ['fog', 'Fog'], 48: ['fog', 'Fog'],
    51: ['rain', 'Drizzle'], 53: ['rain', 'Drizzle'], 55: ['rain', 'Drizzle'], 61: ['rain', 'Light rain'], 63: ['rain', 'Rain'], 65: ['rain', 'Heavy rain'],
    66: ['rain', 'Freezing rain'], 67: ['rain', 'Freezing rain'], 71: ['snow', 'Light snow'], 73: ['snow', 'Snow'], 75: ['snow', 'Heavy snow'], 77: ['snow', 'Snow grains'],
    80: ['rain', 'Showers'], 81: ['rain', 'Showers'], 82: ['storm', 'Heavy showers'], 85: ['snow', 'Snow showers'], 86: ['snow', 'Snow showers'], 95: ['storm', 'Thunderstorm'], 96: ['storm', 'Thunderstorm'], 99: ['storm', 'Thunderstorm'] };
  var WX = { city: null, data: null, err: null, loading: false };
  W.get = function () { return WX; };
  /* auto-fetch only from CFG.weatherAutoDaysBefore days before the trip until it ends; otherwise on tap */
  W.wanted = function () {
    var t = T.now(), start = T.jstAt(P.days[0], 0), end = Date.parse(T.CFG.tripEnd);
    return t >= start - (T.CFG.weatherAutoDaysBefore || 14) * 864e5 && t <= end;
  };
  /* today's city during the trip, else the city of the day on screen, else the first day's */
  W.city = function () {
    var st = N.state(), route = T.router.route, d = st.phase === 'trip' ? P.day(st.day) : (route.view === 'day' ? P.day(route.day) : P.day(P.days[0]));
    return N.cityOf(d);
  };
  var requestedAt = 0, request = 0, HOUR = 3600000;
  /* A failed or offline try is due again in 2 minutes, not an hour (the tick calls refresh). */
  function retrySoon() { requestedAt = Date.now() - HOUR + 120000; }
  /* A reading saved over 3 hours ago is not "now". */
  function old() { return !!WX.at && Date.now() - WX.at > 3 * HOUR; }
  W.refresh = function () {
    if (W.wanted() && (WX.city !== W.city() || Date.now() - requestedAt >= HOUR)) W.load();
  };
  W.load = function (force) {
    var city = W.city(), c = P.cities[city]; if (!c) return;
    var sequence = ++request;
    requestedAt = Date.now();
    var key = 'wx.' + city, cached = LS.get(key, null);
    if (cached && Date.now() - cached.at < 60 * 60e3 && !force) { requestedAt = cached.at; WX = { city: city, data: cached.data, at: cached.at }; W.render(); return; }
    if (!navigator.onLine) { retrySoon(); WX = { city: city, data: cached && cached.data, at: cached && cached.at, err: 'Offline' + (cached ? ' — showing last forecast' : ''), stale: !!cached }; W.render(); return; }
    WX = { city: city, loading: true, data: cached && cached.data, at: cached && cached.at, stale: !!cached }; W.render();
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + c[0] + '&longitude=' + c[1] +
      '&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=7';
    T.getJSON(url).then(function (j) {
      if (sequence !== request) return;
      LS.set(key, { at: Date.now(), data: j }); WX = { city: city, data: j, at: Date.now() }; W.render();
    }).catch(function () { if (sequence !== request) return; retrySoon(); WX = { city: city, data: cached && cached.data, at: cached && cached.at, err: 'Weather unavailable right now', stale: !!cached }; W.render(); });
  };
  /* compact = the chip in the Now card; full = the side card / weather sheet */
  W.html = function (compact) {
    if (!WX.city) {
      return compact ? '' : '<section class="w" aria-label="Weather"><h2 class="w-h">Weather</h2><p class="now-sub">Forecasts load automatically from two weeks before the trip.</p><div class="w-act"><button class="btn" data-act="wx">Check ' + esc(W.city()) + ' now</button></div><p class="fine">Open-Meteo · no tracking.</p></section>';
    }
    if (WX.loading && !WX.data) { // skeleton in the card's own shape (no "Loading…" text)
      if (compact) return '<span class="wx-chip sk" aria-hidden="true"></span>';
      return '<section class="w wx-sk" aria-busy="true" aria-label="Weather · ' + esc(WX.city) + ', loading"><h2 class="w-h">Weather · ' + esc(WX.city) + '</h2><div class="wx-row"><span class="sk sk-ic"></span><div><span class="sk sk-t"></span><span class="sk sk-s"></span></div></div>' +
        '<div class="wx-d" aria-hidden="true">' + new Array(8).join('<span class="sk"></span>') + '</div></section>';
    }
    var d = WX.data;
    if (!d) return compact ? '' : '<section class="w"><h2 class="w-h">Weather · ' + esc(WX.city) + '</h2><p class="now-sub">' + esc(WX.err || 'No forecast yet') + '</p><div class="w-act"><button class="btn" data-act="wx">Try again</button></div></section>';
    var cur = d.current || {}, w = WMO[cur.weather_code] || ['temp', ''];
    // an old reading: no number, but the chip stays, as it is the phone's only way to the saved forecast
    if (compact && old()) return '<button type="button" class="wx-chip" data-act="wxsheet" aria-label="Weather in ' + esc(WX.city) + ', last saved forecast. Show forecast"><span class="wx-ci" aria-hidden="true">' + T.svgI('temp') + '</span><span class="wx-city">' + esc(WX.city) + '</span></button>';
    if (compact) return '<button type="button" class="wx-chip" data-act="wxsheet" aria-label="Weather in ' + esc(WX.city) + ': ' + Math.round(cur.temperature_2m) + ' degrees, ' + esc(w[1]) + (WX.stale ? ', last saved forecast' : '') + '. Show forecast"><span class="wx-ci" aria-hidden="true">' + T.svgI(w[0]) + '</span>' + Math.round(cur.temperature_2m) + '°<span class="wx-city">' + esc(WX.city) + '</span></button>';
    var days = (d.daily && d.daily.time || []).slice(0, 7).map(function (t, i) {
      var c = WMO[d.daily.weather_code[i]] || ['', ''], dt = new Date(t + 'T00:00:00Z');
      return '<div title="' + esc(c[1]) + '"><b>' + dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }) + ' ' + dt.getUTCDate() + '</b><span class="wd-i" role="img" aria-label="' + esc(c[1]) + '">' + (c[0] ? T.svgI(c[0]) : '') + '</span>' +
        '<span class="wd-t">' + Math.round(d.daily.temperature_2m_max[i]) + '° / ' + Math.round(d.daily.temperature_2m_min[i]) + '°</span>' +
        (d.daily.precipitation_probability_max ? '<span class="wd-p">' + (d.daily.precipitation_probability_max[i] || 0) + '% rain</span>' : '') + '</div>';
    }).join('');
    return '<section class="w" aria-label="Weather"><h2 class="w-h">Weather · ' + esc(WX.city) + '</h2><div class="wx-row"><span class="wx-ic" aria-hidden="true">' + T.svgI(w[0]) + '</span><div><div class="wx-t">' +
      Math.round(cur.temperature_2m) + '°C</div><div class="now-sub">' + esc(w[1]) + (old() ? ' · ' + esc(T.fmtDayJST(WX.at) + ' ' + T.fmtJST(WX.at)) : ' now') + '</div></div></div><div class="wx-d">' + days + '</div>' +
      '<p class="fine">' + (WX.err ? esc(WX.err) + ' · ' : '') + 'Open-Meteo · Japan time · not from the planner.</p></section>';
  };
  /* every place weather shows: side card, Now-card chips, the open weather sheet */
  W.render = function () {
    T.paintSlot($('#wx-d'), W.html(false));
    $$('.wx-inline').forEach(function (e) { T.paintSlot(e, W.html(true)); });
    if (T.sheet.open === 'wx') T.paintSlot($('#me-b'), W.html(false));
  };
})(window.TripApp);
