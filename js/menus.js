/* Branch menus are public. Only the private plan knows which stop goes where. */
(function (T) {
  'use strict';
  var M = T.menus = { catalog: {} }, esc = T.esc;
  // Exact stop mappings are in the plan. Load the cached catalog on demand
  // so a slow or unavailable menu can never hold up the itinerary.
  var pending;
  M.load = function () {
    if (!pending) pending = T.getJSON('data/menus.json').then(function (data) {
      M.catalog = data;
    }).catch(function (error) { pending = null; throw error; });
    return pending;
  };
  M.id = function (s) {
    var ids = (T.plan.display.menus || {}).menuIds;
    return s && ids && ids[s.name];
  };
  M.get = function (s) {
    var menu = M.catalog[M.id(s)];
    return menu && menu.items && menu.items.length ? menu : null;
  };
  M.button = function (s) {
    return M.id(s) ? '<button type="button" class="s-q menu-btn" data-act="menu" data-k="' + esc(s._uid) +
      '" aria-haspopup="dialog" aria-label="Show menu for ' + esc(s.name) + '">Menu</button>' : '';
  };
  // A site's error page is cached like a photo (cross-site, so sw.js can't tell). Drop it: the next open asks again.
  M.badPhoto = function (img) {
    img.parentNode.disabled = true; img.remove();
    if (window.caches) caches.open('jp27-menu-photos').then(function (c) { return c.delete(img.src); }).catch(function () {});
  };
  M.html = function (menu) {
    var section, h = menu.note ? '<div class="fine">' + esc(menu.note) + '</div>' : '';
    menu.items.forEach(function (item) {
      if (item.section !== section) {
        if (section) h += '</ul>';
        section = item.section;
        h += '<h3 class="p-h">' + esc(section) + '</h3><ul class="menu-list">';
      }
      var name = esc(item.en);
      h += '<li class="menu-row">';
      if (item.photo) {
        h += '<button type="button" class="menu-thumb" data-act="dish" aria-expanded="false" aria-label="Photo of ' + name +
          '">' + T.svgI('food') + '<img width="76" height="76" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(item.photo) +
          '" alt="' + name + '" onerror="TripApp.menus.badPhoto(this)"></button>';
      }
      h += '<div class="menu-item"><strong>' + name + '</strong><div lang="ja">' + esc(item.ja) + '</div>' +
        '<div class="menu-order"><b>¥' + item.price_yen.toLocaleString('en-US') + '</b>' +
        T.views.ellyMark(item.elly, item.en, item.ellyReason) + '</div></div></li>';
    });
    return h + '</ul><a class="fd-lk" target="_blank" rel="noopener noreferrer" href="' + esc(menu.source) +
      '">Source · checked ' + esc(menu.checked) + '</a>';
  };
})(window.TripApp);
