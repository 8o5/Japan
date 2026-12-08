/* food: the Food view (#food). A catalog of common Japanese foods that Nic and Elly each rate on a 4-stop scale
   (Never · Maybe · Would try · Already love), and picks: the plan's own food stops (plus a few labelled ideas that are
   not in the plan) ranked by both people's ratings. Ratings live in jp27.foodRatings = {elly: {id: 0-3}, nic: {…}};
   who is rating lives in jp27.foodRater. Catalog, notes and ideas are app text, never planner text: planner wording
   appears only through the stop's own name/action and the diet chip (V.dietChip). No events here (js/app.js wires them). */
(function (T) {
  'use strict';
  var P = T.plan, R = T.reading, V = T.views, LS = T.LS, esc = T.esc;
  var F = T.food = { tab: 'rate' };

  F.STOPS = ['Never', 'Maybe', 'Would try', 'Already love'];
  /* r: 2 = not for Elly as usually served · 1 = ask first · 0 = nothing obvious (still not a promise it's safe).
     tint: tile colour family (s savoury · n noodles · f fish · w sweet · t tea) */
  F.CATALOG = [
    { id: 'tonkatsu', en: 'Tonkatsu', ja: 'とんかつ', pic: '🐖', tint: 's', d: 'Breaded, deep-fried pork cutlet with shredded cabbage and rice.', r: 1, note: 'Tonkatsu sauce is usually made with onion and garlic: have it without sauce.' },
    { id: 'katsudon', en: 'Katsudon', ja: 'カツ丼', pic: '🍚', tint: 's', d: 'Pork cutlet simmered with egg in a sweet soy broth over rice.', r: 1, note: 'Normally simmered with sliced onion. Ask for no onion (玉ねぎ抜き) or skip.' },
    { id: 'karaage', en: 'Karaage', ja: '唐揚げ', pic: '🍗', tint: 's', d: 'Japanese fried chicken, juicy bite-size pieces.', r: 1, note: 'The marinade often has garlic and ginger. Ask.' },
    { id: 'yakitori', en: 'Yakitori, salt (shio)', ja: '焼き鳥（塩）', pic: '🍢', tint: 's', d: 'Chicken skewers grilled over charcoal, seasoned with salt.', r: 1, note: 'Order shio, not tare. Check the chicken is cooked through; some places serve it pink.' },
    { id: 'gyudon', en: 'Gyudon', ja: '牛丼', pic: '🐮', tint: 's', d: 'Thin-sliced beef simmered in sweet soy over rice (Yoshinoya, Sukiya).', r: 2, note: 'Onion is cooked into the beef. Hard to avoid.' },
    { id: 'oyakodon', en: 'Oyakodon', ja: '親子丼', pic: '🥚', tint: 's', d: 'Chicken and egg simmered together over rice.', r: 1, note: 'Usually has onion, and the egg is often left soft. Ask.' },
    { id: 'okonomiyaki', en: 'Okonomiyaki', ja: 'お好み焼き', pic: '🥞', tint: 's', d: 'Savoury cabbage pancake cooked on a hot griddle.', r: 1, note: 'Skip the sauce and the mayo. Some batters have seafood. Ask.' },
    { id: 'monjayaki', en: 'Monjayaki', ja: 'もんじゃ焼き', pic: '🍳', tint: 's', d: 'Runny Tokyo griddle dish, eaten off tiny spatulas.', r: 1, note: 'The batter is seasoned with sauce and often has seafood. Ask.' },
    { id: 'tempura', en: 'Tempura', ja: '天ぷら', pic: '🍤', tint: 'f', d: 'Light, crisp battered prawns, fish and vegetables.', r: 1, note: 'Mostly prawn and fish. Pick vegetable or chicken pieces; onion fritters (kakiage) are common.' },
    { id: 'udon', en: 'Udon', ja: 'うどん', pic: '🍜', tint: 'n', d: 'Thick, chewy wheat noodles in a hot broth.', r: 1, note: 'The broth is usually bonito (fish) stock. Green onion on top is OK.' },
    { id: 'soba', en: 'Soba', ja: '蕎麦', pic: '🥢', tint: 'n', d: 'Buckwheat noodles, hot in broth or cold with a dipping sauce.', r: 1, note: 'Broth and dipping sauce are usually bonito (fish) stock.' },
    { id: 'ramen-shio', en: 'Ramen, light (shio / chicken)', ja: '塩ラーメン', pic: '🍜', tint: 'n', d: 'Clear, salty chicken-based ramen with thin noodles.', r: 1, note: 'Broths and flavour oils often use garlic or onion. Ask; chashu pork is cooked.' },
    { id: 'ramen-tonkotsu', en: 'Ramen, rich pork (tonkotsu)', ja: '豚骨ラーメン', pic: '🍥', tint: 'n', d: 'Creamy pork-bone ramen, the Ichiran / Ippudo style.', r: 1, note: 'Garlic is often in the bowl or on the table. Ask for none.' },
    { id: 'tsukemen', en: 'Tsukemen', ja: 'つけ麺', pic: '🥢', tint: 'n', d: 'Thick cold noodles dipped into a strong, concentrated broth.', r: 1, note: 'The dip often has fish powder and garlic. Ask.' },
    { id: 'curry', en: 'Japanese curry rice', ja: 'カレーライス', pic: '🍛', tint: 's', d: 'Mild, thick, slightly sweet curry over rice (CoCo Ichibanya).', r: 1, note: 'Curry roux usually has onion and garlic. Ask.' },
    { id: 'omurice', en: 'Omurice', ja: 'オムライス', pic: '🍳', tint: 's', d: 'Soft omelette over fried rice, usually with ketchup.', r: 2, note: 'Ketchup rice and tomato sauce, and the rice often has onion. Ask for a plain version.' },
    { id: 'hambagu', en: 'Hambagu', ja: 'ハンバーグ', pic: '🍖', tint: 's', d: 'Japanese hamburg steak with a rich sauce and rice.', r: 2, note: 'The patty is almost always made with onion. Check it is cooked through.' },
    { id: 'yakiniku', en: 'Yakiniku', ja: '焼肉', pic: '🔥', tint: 's', d: 'Grill-it-yourself beef and pork at the table.', r: 1, note: 'You cook Elly’s meat through yourselves. Marinades (tare) often have garlic; ask for salt.' },
    { id: 'shabu', en: 'Shabu-shabu', ja: 'しゃぶしゃぶ', pic: '🍲', tint: 's', d: 'Paper-thin meat swished through hot broth at the table.', r: 1, note: 'Cook Elly’s meat fully. Ponzu and sesame dips may have garlic or onion. Ask.' },
    { id: 'sukiyaki', en: 'Sukiyaki', ja: 'すき焼き', pic: '🥘', tint: 's', d: 'Beef simmered in sweet soy, traditionally dipped in raw egg.', r: 1, note: 'Skip the raw-egg dip. Often cooked with onion. Ask.' },
    { id: 'teppan', en: 'Teppanyaki steak', ja: '鉄板焼き', pic: '🥩', tint: 's', d: 'Wagyu steak cooked on a hot plate in front of you.', r: 1, note: 'Ask for well done, and no garlic chips, garlic butter or onion.' },
    { id: 'gyoza', en: 'Gyoza', ja: '餃子', pic: '🥟', tint: 's', d: 'Pan-fried pork dumplings with a crisp base.', r: 2, note: 'The filling nearly always has garlic and chive. Rarely an option.' },
    { id: 'onigiri', en: 'Onigiri', ja: 'おにぎり', pic: '🍙', tint: 's', d: 'Rice balls wrapped in seaweed, from any konbini.', r: 1, note: 'Many fillings are fish (tuna, roe). Grilled salmon (鮭) is a common one.' },
    { id: 'tamagoyaki', en: 'Tamagoyaki', ja: '卵焼き', pic: '🍳', tint: 's', d: 'Sweet rolled omelette, sold on sticks at markets.', r: 1, note: 'Often made with dashi (fish stock). Ask.' },
    { id: 'salmon-grill', en: 'Grilled salmon (shioyaki)', ja: '鮭の塩焼き', pic: '🐟', tint: 'f', d: 'Salted, grilled salmon, a set-meal and breakfast classic.', r: 0, note: 'Cooked salmon is Elly’s one fish. Still ask about the sides.' },
    { id: 'salmon-sushi', en: 'Salmon sushi', ja: 'サーモン寿司', pic: '🍣', tint: 'f', d: 'Raw salmon on vinegared rice.', r: 2, note: 'Raw fish: not for Elly. Seared (aburi) is only cooked on top.' },
    { id: 'unagi', en: 'Unagi', ja: 'うなぎ', pic: '🐟', tint: 'f', d: 'Grilled freshwater eel in a sweet glaze over rice.', r: 2, note: 'A fish that isn’t salmon: not for Elly.' },
    { id: 'kaiseki', en: 'Kaiseki', ja: '懐石', pic: '🍱', tint: 'f', d: 'Many small, seasonal courses, Kyoto’s formal dinner.', r: 1, note: 'Only with the diet agreed with the kitchen ahead: many courses have raw fish or dashi.' },
    { id: 'yudofu', en: 'Yudofu', ja: '湯豆腐', pic: '🫕', tint: 's', d: 'Silken tofu simmered in kelp broth, a Kyoto speciality.', r: 1, note: 'The dip is usually bonito-based, with green onion (OK). Ask.' },
    { id: 'katsusando', en: 'Katsu sando', ja: 'カツサンド', pic: '🥪', tint: 's', d: 'Pork cutlet sandwich in soft white bread.', r: 1, note: 'The sauce usually has onion and garlic. Ask.' },
    { id: 'mochi', en: 'Mochi & dango', ja: '餅・団子', pic: '🍡', tint: 'w', d: 'Chewy rice cakes and skewered dumplings, with sweet bean or soy glaze.', r: 0, note: 'Some are matcha flavoured.' },
    { id: 'taiyaki', en: 'Taiyaki', ja: 'たい焼き', pic: '🐠', tint: 'w', d: 'Fish-shaped waffle filled with red bean or custard (no fish).', r: 0, note: '' },
    { id: 'melonpan', en: 'Melon pan', ja: 'メロンパン', pic: '🍈', tint: 'w', d: 'Sweet bun with a crisp cookie crust.', r: 0, note: '' },
    { id: 'crepe', en: 'Harajuku crêpe', ja: 'クレープ', pic: '🌯', tint: 'w', d: 'Rolled street crêpe with cream, fruit or cake inside.', r: 0, note: 'Some fillings are matcha.' },
    { id: 'kakigori', en: 'Kakigori', ja: 'かき氷', pic: '🍧', tint: 'w', d: 'Fluffy shaved ice with syrup, often huge.', r: 0, note: 'Matcha is a common flavour.' },
    { id: 'pudding', en: 'Purin (custard pudding)', ja: 'プリン', pic: '🍮', tint: 'w', d: 'Firm, silky custard with caramel; every konbini has one.', r: 0, note: '' },
    { id: 'cheesecake', en: 'Japanese cheesecake', ja: 'スフレチーズケーキ', pic: '🍰', tint: 'w', d: 'Light, jiggly soufflé cheesecake.', r: 0, note: '' },
    { id: 'matcha', en: 'Matcha latte', ja: '抹茶ラテ', pic: '🍵', tint: 't', d: 'Whisked green tea with milk.', r: 1, note: 'Elly prefers no matcha.' },
    { id: 'hojicha', en: 'Hojicha latte', ja: 'ほうじ茶ラテ', pic: '☕', tint: 't', d: 'Roasted green tea with milk: nutty and mellow, not matcha.', r: 0, note: '' }
  ];
  var BY_ID = {}; F.CATALOG.forEach(function (f) { BY_ID[f.id] = f; });
  F.food = function (id) { return BY_ID[id]; };

  /* photos: Wikimedia Commons, loaded from upload.wikimedia.org (500 px thumbs) with the emoji tile as the fallback.
     id: [path under commons/ ('h/hh/File.jpg', URL-encoded), licence, author] */
  var PHOTO = {
    'tonkatsu': ['9/98/Tonkatsu_003.jpg', 'CC0', 'Ocdp'],
    'katsudon': ['a/ad/Katsudon_001.jpg', 'CC0', 'Ocdp'],
    'karaage': ['e/e6/Chicken_karaage_003.jpg', 'CC0', 'Ocdp'],
    'yakitori': ['1/19/Yakitori_001.jpg', 'CC0', 'Ocdp'],
    'gyudon': ['4/45/Gyuu-don_001.jpg', 'CC0', 'Ocdp'],
    'oyakodon': ['2/29/Oyakodon_003.jpg', 'CC0', 'Ocdp'],
    'okonomiyaki': ['5/59/Okonomiyaki_001.jpg', 'CC BY 2.0', 'ume-y'],
    'monjayaki': ['0/03/Monjayaki_001.JPG', 'CC0', 'Ocdp'],
    'tempura': ['a/af/Tempura_003.jpg', 'CC0', 'Ocdp'],
    'udon': ['d/d5/Kake_udon_by_Joe_Jones_in_Tokyo.jpg', 'CC BY 2.0', 'Joe Jones'],
    'soba': ['6/69/Zaru_soba_by_spinachdip.jpg', 'CC BY-SA 2.0', 'spinachdip'],
    'ramen-shio': ['a/a4/Bowl_of_shio_ramen_with_pork.jpg', 'CC0', 'GiveMeMollusks'],
    'ramen-tonkotsu': ['2/28/Tonkotsu_ramen_in_Tokyo.jpg', 'CC0', 'Syced'],
    'tsukemen': ['5/56/Tsukemen_at_a_Tokyo_restaurant.jpg', 'CC BY 2.0', 'City Foodsters'],
    'curry': ['3/3b/Beef_curry_rice_003.jpg', 'CC0', 'Ocdp'],
    'omurice': ['7/70/Omurice_with_Demi-glace_Sause_in_Osaka%2C_Japan.jpg', 'CC0', '高砂の浦'],
    'hambagu': ['c/c0/Hamburg_steak_of_Gusto_restaurant.jpg', 'CC BY-SA 4.0', 'Kyu3a'],
    'yakiniku': ['b/b7/Yakiniku_002.jpg', 'CC BY-SA 2.0', 'Jonathan Lin'],
    'shabu': ['b/b0/Shabu-shabu_Sapporo.jpg', 'CC0', '漱石の猫'],
    'sukiyaki': ['d/de/Sukiyaki_in_Yuzawa.jpg', 'CC0', 'Syced'],
    'teppan': ['a/ae/Teppanyaki-Steak.jpg', 'CC BY-SA 3.0', 'Pilzland'],
    'gyoza': ['f/f3/Gyoza_no_Antei_-_3.jpg', 'CC BY-SA 4.0', 'Enming Yan'],
    'onigiri': ['c/c2/Onigiri_001.jpg', 'CC0', 'Ocdp'],
    'tamagoyaki': ['3/31/Tamago_yaki.JPG', 'CC BY-SA 3.0', 'Adriano (it.wikipedia)'],
    'salmon-grill': ['c/cb/Salt_grilled_salmon_teishoku_-_August_2014.jpg', 'CC BY 3.0', 'nesnad'],
    'salmon-sushi': ['b/b2/Salmon_nigiri_sushi.jpg', 'CC BY-SA 2.0', 'Alpha'],
    'unagi': ['e/e7/Tokyo_Chikuyotei_Unadon01s2100.jpg', 'CC BY 2.5', '663highland'],
    'kaiseki': ['4/4c/Kaiseki_001.jpg', 'CC BY 2.0', 'Yuya Tamai'],
    'yudofu': ['f/fc/Yud%C5%8Dfu_001.jpg', 'CC BY 2.0', 'hiro kobashi'],
    'katsusando': ['5/5c/Katsu_sando_%2837686169334%29.jpg', 'CC BY-SA 2.0', 'Kent Wang'],
    'mochi': ['0/06/Mitarashi_dango_001.jpg', 'CC0', 'Ocdp'],
    'taiyaki': ['9/94/Taiyaki_005.jpg', 'CC0', 'Ocdp'],
    'melonpan': ['0/05/Melon-pan_001.jpg', 'CC0', 'Ocdp'],
    'crepe': ['4/40/Marion_Cr%C3%AApes_in_Harajuku_Takeshita.jpg', 'CC0', 'Syced'],
    'kakigori': ['2/21/%E3%83%96%E3%83%AB%E3%83%BC%E3%83%99%E3%83%AA%E3%83%BC%E3%83%A8%E3%83%BC%E3%82%B0%E3%83%AB%E3%83%88%E3%81%AE%E3%81%8B%E3%81%8D%E6%B0%B7%EF%BC%88%E6%97%A5%E5%85%89%E8%8C%B6%E5%B1%8B%EF%BC%8920230717-P1028540.jpg', 'CC BY 4.0', 'くろふね'],
    'pudding': ['1/14/Purin_L_003.jpg', 'Public domain', ''],
    'cheesecake': ['5/59/Souffl%C3%A9-style_cheesecake_001.jpg', 'CC0', 'Ocdp'],
    'matcha': ['6/6a/Matcha_green_tea_latte_art.jpg', 'CC BY-SA 2.0', 'Jeff Nelson'],
    'hojicha': ['e/e8/Hojicha_Latte_-_Rawlab_Juice_%26_Tea_2025-03-07.jpg', 'CC0', 'Andy Li']
  };
  var COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';
  F.photo = function (id) {
    var p = PHOTO[id]; if (!p) return null;
    var file = p[0].split('/').pop();
    return { src: COMMONS + 'thumb/' + p[0] + '/500px-' + file, page: 'https://commons.wikimedia.org/wiki/File:' + file, lic: p[1], by: p[2] };
  };

  /* The plan's food stops → catalog foods (by exact stop name; first = the main food). App mapping, not planner text. */
  var STOP_FOODS = {
    'Toritetsu · Nishi-Shinjuku': ['yakitori', 'karaage'],
    'Omoide Yokocho': ['yakitori'],
    'Menya Sho Honten': ['ramen-shio'],
    'Fuunji': ['tsukemen'],
    'Isetan Shinjuku': ['katsusando', 'onigiri', 'cheesecake', 'pudding'],
    'かつ丼 吉兵衛 Yoshibei': ['katsudon'],
    'Sunshine City restaurant floors': ['tonkatsu', 'tempura', 'shabu'],
    'Doroyama Shinjuku': ['yakitori', 'shabu'],
    'Tsukiji Outer Market': ['tamagoyaki', 'salmon-grill', 'onigiri'],
    'Steakhouse Yoshiike': ['teppan'],
    'Yamamoto Mambo': ['okonomiyaki'],
    'Pontocho': ['kaiseki', 'yakitori'],
    'Katsukura Sanjo Honten': ['tonkatsu'],
    'Nishiki Market': ['tamagoyaki', 'mochi'],
    'Kaiseki at Fufu Kyoto': ['kaiseki'],
    'Ekiben at Kyoto Station': ['onigiri', 'katsusando', 'salmon-grill'],
    '88 Pachipachi · Yurakucho main shop': ['okonomiyaki'],
    'Ginza Six': ['katsusando', 'cheesecake', 'pudding'],
    'Ramen Kamo to Negi · Okachimachi': ['ramen-shio'] // duck-and-green-onion broth: closest catalog food is light (shio / chicken) ramen
    // The 11 and 12 Jan sit-down lunch blocks have no place yet: they point at these picks, so they aren't picks themselves.
  };
  /* Not in the plan: ideas only, always labelled so. */
  var IDEAS = [
    { name: 'Zen Punk Matcha / Cloud Club Matcha', where: 'Higashi-Ginza', days: [20, 21], foods: ['hojicha', 'matcha'], d: 'Tea bars: hojicha for Elly, matcha for Nic.', diet: 'Elly: hojicha, not matcha. Ask what goes in the sweets.' },
    { name: 'Shibuya Yokocho', where: 'Miyashita Park', days: [13], foods: ['yakitori'], d: 'Food alley of small counters; shio yakitori.', diet: 'Order shio, not tare, and check the chicken is cooked through.' },
    { name: 'Ayagawa', where: 'Ebisu', days: [], foods: ['ramen-shio'], d: 'Old-hen (chicken) broth ramen.', diet: 'Ask about garlic and onion in the broth and oil.' }
  ];

  /* ---------------- ratings (jp27.foodRatings, jp27.foodRater) ---------------- */
  function whoAmI() { var w = null; try { w = (localStorage.getItem('jp27.who') || '').replace(/"/g, ''); } catch (e) {} return w === 'nic' || w === 'elly' ? w : null; }
  F.rater = function () { var r = LS.get('foodRater', null); return r === 'nic' || r === 'elly' ? r : (whoAmI() || 'elly'); };
  F.setRater = function (who) { if (who === 'nic' || who === 'elly') LS.set('foodRater', who); };
  function all() { var a = LS.get('foodRatings', null); a = a && typeof a === 'object' ? a : {}; a.elly = a.elly || {}; a.nic = a.nic || {}; return a; }
  F.get = function (who, id) { var v = all()[who][id]; return typeof v === 'number' && v >= 0 && v <= 3 ? v : null; };
  F.set = function (who, id, v) {
    if (!BY_ID[id] || (who !== 'nic' && who !== 'elly')) return;
    var a = all(); if (v === null) delete a[who][id]; else a[who][id] = Math.max(0, Math.min(3, Math.round(v)));
    LS.set('foodRatings', a);
    if (F.onLocal) try { F.onLocal(who, id, v === null ? null : a[who][id]); } catch (e) {}
  };
  /* sync (js/live.js through JP27.food): onLocal(who, id, v|null) hears this phone's edits; ratings(who) is a copy of
     one person's map; replace(who, map) takes the linked phones' copy and returns the ids that changed. */
  F.onLocal = null;
  F.ratings = function (who) { var m = all()[who] || {}, o = {}; Object.keys(m).forEach(function (k) { if (BY_ID[k] && typeof m[k] === 'number') o[k] = m[k]; }); return o; };
  F.replace = function (who, map) {
    if (who !== 'nic' && who !== 'elly') return [];
    var a = all(), before = a[who], next = {}, changed = [];
    Object.keys(map || {}).forEach(function (k) { var v = map[k]; if (BY_ID[k] && typeof v === 'number' && v >= 0 && v <= 3) next[k] = Math.round(v); });
    F.CATALOG.forEach(function (f) { if (before[f.id] !== next[f.id]) changed.push(f.id); });
    if (changed.length) { a[who] = next; LS.set('foodRatings', a); }
    return changed;
  };
  F.count = function (who) { var m = all()[who]; return F.CATALOG.filter(function (f) { return typeof m[f.id] === 'number'; }).length; };

  /* ---------------- picks ---------------- */
  var W = [-6, 0.5, 2, 3]; // Never · Maybe · Would try · Already love
  function foodScore(id) { var s = 0; ['elly', 'nic'].forEach(function (w) { var v = F.get(w, id); if (v !== null) s += W[v]; }); return s; }
  function scorePick(p) {
    var main = p.foods[0], s = foodScore(main), rest = p.foods.slice(1).map(foodScore);
    if (rest.length) s += 0.5 * Math.max(0, Math.max.apply(null, rest));
    p.ellyNever = F.get('elly', main) === 0;
    if (p.ellyNever) s -= 10;
    p.rated = p.foods.some(function (id) { return F.get('elly', id) !== null || F.get('nic', id) !== null; });
    p.score = s;
    p.verdict = p.ellyNever ? 'Elly said never' : !p.rated ? 'Not rated yet' : s >= 4 ? 'Great match' : s >= 2 ? 'Good match' : s > 0 ? 'Could work' : 'Probably skip';
    p.tone = p.ellyNever || (p.rated && s <= 0) ? 'no' : s >= 4 ? 'great' : s >= 2 ? 'good' : 'meh';
    return p;
  }
  /* every pick: the plan's own food stops (a stop moved away is skipped when it also sits on its new day) + ideas */
  F.picks = function () {
    var out = [], seen = {};
    P.days.forEach(function (d) { (P.stops[d] || []).forEach(function (s) { if (STOP_FOODS[s.stop.name] && !/moved/i.test((s.stop.status || {}).text || '')) seen[s.stop.name] = 1; }); });
    P.days.forEach(function (d) {
      (P.stops[d] || []).forEach(function (s) {
        var foods = STOP_FOODS[s.stop.name]; if (!foods) return;
        if (/moved/i.test((s.stop.status || {}).text || '') && seen[s.stop.name]) return;
        out.push(scorePick({ kind: 'plan', day: d, uid: s.uid, stop: s.stop, name: s.stop.name, foods: foods }));
      });
    });
    IDEAS.forEach(function (x) {
      (x.days.length ? x.days : [null]).forEach(function (d) { if (d === null || P.days.indexOf(d) >= 0) out.push(scorePick({ kind: 'idea', day: d, idea: x, name: x.name, foods: x.foods })); });
    });
    return out;
  };

  /* ---------------- HTML ---------------- */
  var RT = ['', 'Ask first', 'Not for Elly as usually served'];
  function personSwitch(who) {
    return '<div class="party-f fd-who" role="group" aria-label="Rating as">' + [['elly', 'Elly'], ['nic', 'Nic']].map(function (p) {
      return '<button type="button" data-act="foodwho" data-who="' + p[0] + '" aria-pressed="' + (who === p[0]) + '">' + p[1] + '</button>';
    }).join('') + '</div>';
  }
  function sliderHTML(f, who, v) {
    var name = (who === 'nic' ? 'Nic' : 'Elly') + ': ' + f.en;
    return '<div class="fr" data-v="' + (v === null ? -1 : v) + '" style="--p:' + (v === null ? 0 : v) + '">' +
      '<div class="fr-track" role="slider" tabindex="0" data-food="' + f.id + '" aria-label="' + esc(name) + '" aria-valuemin="0" aria-valuemax="3"' +
      (v === null ? ' aria-valuetext="Not rated"' : ' aria-valuenow="' + v + '" aria-valuetext="' + F.STOPS[v] + '"') + '>' +
      '<span class="fr-rail" aria-hidden="true"></span><span class="fr-fill" aria-hidden="true"></span>' +
      '<span class="fr-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="fr-thumb" aria-hidden="true"></span></div>' +
      '<div class="fr-lbls">' + F.STOPS.map(function (l, i) { return '<button type="button" tabindex="-1" data-act="foodset" data-food="' + f.id + '" data-v="' + i + '"' + (v === i ? ' class="on"' : '') + '>' + l + '</button>'; }).join('') + '</div></div>';
  }
  /* the photo sits over the emoji tile: if it can't load (offline, blocked), the img is removed and the card keeps its small tile */
  function photoHTML(f) {
    var p = F.photo(f.id); if (!p) return '';
    return '<figure class="fd-ph"><img src="' + esc(p.src) + '" alt="' + esc(f.en) + '" loading="lazy" decoding="async" width="500" height="333" onerror="this.parentNode.remove()">' +
      '<figcaption><a href="' + esc(p.page) + '" target="_blank" rel="noopener">Photo' + (p.by ? ': ' + esc(p.by) : '') + ' · ' + esc(p.lic) + '</a></figcaption></figure>';
  }
  function cardHTML(f, who) {
    var v = F.get(who, f.id);
    return '<article class="fd-card' + (v === null ? '' : ' is-rated') + '" id="food-' + f.id + '">' +
      photoHTML(f) +
      '<div class="fd-top"><div class="fd-pic t-' + f.tint + '" aria-hidden="true">' + f.pic + '</div>' +
      '<div class="fd-txt"><h3 class="fd-n">' + esc(f.en) + ' <span class="fd-ja" lang="ja">' + esc(f.ja) + '</span></h3><p class="fd-d">' + esc(f.d) + '</p>' +
      (f.note ? '<p class="fd-risk r' + f.r + '">' + (f.r ? '<b>' + RT[f.r] + ':</b> ' : '') + esc(f.note) + '</p>' : '') + '</div></div>' +
      '<div class="fd-state"><span class="fd-v">' + (v === null ? 'Not rated' : F.STOPS[v]) + '</span><button type="button" class="fd-clear" data-act="foodclear" data-food="' + f.id + '"' + (v === null ? ' hidden' : '') + '>Clear</button></div>' +
      sliderHTML(f, who, v) + '</article>';
  }
  F.progressText = function (who) { return F.count(who) + '/' + F.CATALOG.length + ' rated'; };
  function rateHTML(who) {
    var n = F.count(who);
    return '<div class="fd-prog" aria-live="polite"><span class="fd-prog-t">' + F.progressText(who) + '</span><span class="fd-bar" aria-hidden="true"><span style="width:' + Math.round(100 * n / F.CATALOG.length) + '%"></span></span></div>' +
      '<p class="fine">' + (LS.get('foodSync', null) ? 'Ratings sync between your linked phones. ' : 'Ratings are saved on this phone; link it (You & alerts) to share them with the other phone. ') + 'Drag the slider or tap a word. Photos from Wikimedia Commons (they need a connection; the emoji tile stands in offline). Notes are general guidance, not checks of any restaurant.</p>' +
      '<div class="fd-list">' + F.CATALOG.map(function (f) { return cardHTML(f, who); }).join('') + '</div>';
  }
  function chipsHTML(foods) {
    return '<ul class="fd-chips">' + foods.map(function (id) {
      var f = BY_ID[id], e = F.get('elly', id), n = F.get('nic', id);
      return '<li><span class="fd-cn">' + f.pic + ' ' + esc(f.en) + '</span><span class="fd-cr"><span class="who-e">E</span> ' + (e === null ? '–' : F.STOPS[e]) + ' · <span class="who-n">N</span> ' + (n === null ? '–' : F.STOPS[n]) + '</span></li>';
    }).join('') + '</ul>';
  }
  function cautionHTML(p) {
    var risky = p.foods.map(function (id) { return BY_ID[id]; }).filter(function (f) { return f.r && f.note; });
    var h = p.kind === 'plan' ? V.dietChip(p.stop, true)
      : '<button type="button" class="diet-chip" data-act="diet" aria-label="Elly’s diet: ' + esc(p.idea.diet) + '. Open the diet card"><span class="dc-i" aria-hidden="true">⚠️</span><span class="dc-t">' + esc(p.idea.diet) + '</span></button>';
    return h + (risky.length ? '<ul class="fd-notes">' + risky.map(function (f) { return '<li><b>' + esc(f.en) + ':</b> ' + esc(f.note) + '</li>'; }).join('') + '</ul>' : '');
  }
  function pickHTML(p) {
    var head = p.kind === 'plan'
      ? '<a class="fd-pk-n" href="#d' + p.day + '" data-jump="' + p.uid + '">' + esc(p.name) + '</a><p class="fd-pk-s">' + esc(p.stop.typeLabel || '') + (p.stop.action ? ' · ' + esc(p.stop.action) : '') + '</p>'
      : '<span class="fd-idea">Not in the plan — idea</span><p class="fd-pk-n">' + esc(p.name) + '</p><p class="fd-pk-s">' + esc(p.idea.where) + ' · ' + esc(p.idea.d) + (p.idea.days.length > 1 ? ' · days ' + p.idea.days[0] + '–' + p.idea.days[p.idea.days.length - 1] : '') + '</p>';
    return '<div class="fd-pk tone-' + p.tone + '"><div class="fd-pk-h"><div class="fd-pk-m">' + head + '</div><span class="fd-verdict">' + esc(p.verdict) + '</span></div>' + chipsHTML(p.foods) + cautionHTML(p) + '</div>';
  }
  function picksHTML() {
    var ps = F.picks(), rated = F.count('elly') + F.count('nic');
    var h = rated ? '' : '<p class="fine warn">Nothing rated yet. Rate a few foods (Elly and Nic) and the picks sort themselves.</p>';
    var best = ps.filter(function (p) { return p.rated && p.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 4);
    if (best.length) h += '<section class="fd-best"><h2 class="p-h">Best bets</h2><ol>' + best.map(function (p) {
      var where = p.day ? P.dayLabel(P.day(p.day)) : 'Any day';
      return '<li>' + (p.kind === 'plan' ? '<a href="#d' + p.day + '" data-jump="' + p.uid + '">' + esc(p.name) + '</a>' : esc(p.name) + ' <span class="fd-idea">idea</span>') + ' <span class="muted">· ' + esc(where) + ' · ' + esc(p.verdict) + '</span></li>';
    }).join('') + '</ol></section>';
    var days = P.days.concat([null]);
    days.forEach(function (d) {
      var list = ps.filter(function (p) { return p.day === d; }).sort(function (a, b) { return b.score - a.score; });
      if (!list.length) return;
      h += '<section class="fd-day"><h2 class="p-h">' + (d === null ? 'Any day' : '<a href="#d' + d + '">' + esc(P.dayLabel(P.day(d))) + '</a> <span class="muted">' + esc(P.day(d).title) + '</span>') + '</h2>' + list.map(pickHTML).join('') + '</section>';
    });
    return h;
  }
  F.html = function () {
    var who = F.rater(), tab = F.tab === 'picks' ? 'picks' : 'rate';
    return '<header class="p-hero"><h1 class="p-title">Food</h1><p class="p-lead">Rate common Japanese foods, then see which of the plan’s food stops suit you both.</p></header>' +
      '<div class="fd-ctl"><div class="party-f fd-tabs" role="group" aria-label="Show"><button type="button" data-act="foodtab" data-tab="rate" aria-pressed="' + (tab === 'rate') + '">Rate</button><button type="button" data-act="foodtab" data-tab="picks" aria-pressed="' + (tab === 'picks') + '">Picks</button></div>' +
      (tab === 'rate' ? '<div class="fd-as"><span class="fd-as-l">Rating as</span>' + personSwitch(who) + '</div>' : '') + '</div>' +
      V.dietChip({ typeLabel: 'food', flags: [] }, true) +
      (tab === 'rate' ? rateHTML(who) : picksHTML());
  };

  /* update one card + the progress line in place after a rating change (no re-render while dragging) */
  F.paintCard = function (id) {
    var who = F.rater(), card = document.getElementById('food-' + id); if (!card) return;
    var v = F.get(who, id), fr = card.querySelector('.fr'), tr = card.querySelector('.fr-track');
    card.classList.toggle('is-rated', v !== null);
    fr.setAttribute('data-v', v === null ? -1 : v); fr.style.setProperty('--p', v === null ? 0 : v);
    if (v === null) { tr.removeAttribute('aria-valuenow'); tr.setAttribute('aria-valuetext', 'Not rated'); }
    else { tr.setAttribute('aria-valuenow', v); tr.setAttribute('aria-valuetext', F.STOPS[v]); }
    card.querySelector('.fd-v').textContent = v === null ? 'Not rated' : F.STOPS[v];
    card.querySelector('.fd-clear').hidden = v === null;
    T.$$('.fr-lbls button', card).forEach(function (b, i) { b.classList.toggle('on', v === i); });
    var pt = document.querySelector('.fd-prog-t'), bar = document.querySelector('.fd-bar span');
    if (pt) pt.textContent = F.progressText(who);
    if (bar) bar.style.width = Math.round(100 * F.count(who) / F.CATALOG.length) + '%';
  };
})(window.TripApp);
