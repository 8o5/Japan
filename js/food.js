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
    { id: 'chicken-nanban', en: 'Chicken nanban', ja: 'チキン南蛮', pic: '🍗', tint: 's', d: 'Fried chicken dipped in sweet vinegar, topped with tartar sauce.', r: 1, note: 'Tartar usually has onion/pickles; ask for it without tartar.' },
    { id: 'kushikatsu', en: 'Kushikatsu', ja: '串カツ', pic: '🍢', tint: 's', d: 'Breaded, deep-fried skewers of meat and veg with a dipping sauce.', r: 1, note: 'Sauce often has onion/garlic; pick meat/veg skewers, ask about sauce.' },
    { id: 'yakitori', en: 'Yakitori, salt (shio)', ja: '焼き鳥（塩）', pic: '🍢', tint: 's', d: 'Chicken skewers grilled over charcoal, seasoned with salt.', r: 1, note: 'Order shio, not tare. Check the chicken is cooked through; some places serve it pink.' },
    { id: 'gyudon', en: 'Gyudon', ja: '牛丼', pic: '🐮', tint: 's', d: 'Thin-sliced beef simmered in sweet soy over rice (Yoshinoya, Sukiya).', r: 2, note: 'Onion is cooked into the beef. Hard to avoid.' },
    { id: 'oyakodon', en: 'Oyakodon', ja: '親子丼', pic: '🥚', tint: 's', d: 'Chicken and egg simmered together over rice.', r: 1, note: 'Usually has onion, and the egg is often left soft. Ask.' },
    { id: 'okonomiyaki', en: 'Okonomiyaki', ja: 'お好み焼き', pic: '🥞', tint: 's', d: 'Savoury cabbage pancake cooked on a hot griddle.', r: 1, note: 'Skip the sauce and the mayo. Some batters have seafood. Ask.' },
    { id: 'monjayaki', en: 'Monjayaki', ja: 'もんじゃ焼き', pic: '🍳', tint: 's', d: 'Runny Tokyo griddle dish, eaten off tiny spatulas.', r: 1, note: 'The batter is seasoned with sauce and often has seafood. Ask.' },
    { id: 'tempura', en: 'Tempura', ja: '天ぷら', pic: '🍤', tint: 'f', d: 'Light, crisp battered prawns, fish and vegetables.', r: 1, note: 'Prawn is fine for Elly; skip the fish pieces and the onion fritters (kakiage).' },
    { id: 'tendon', en: 'Tendon', ja: '天丼', pic: '🍤', tint: 's', d: 'Tempura piled on rice with a sweet soy sauce, an Asakusa classic.', r: 1, note: 'Prawn is fine for Elly; ask for it without the white fish and kakiage (onion).' },
    { id: 'ebi-fry', en: 'Ebi fry', ja: 'エビフライ', pic: '🍤', tint: 'f', d: 'Big panko-crumbed fried prawns, a yoshoku diner favourite.', r: 1, note: 'Cooked prawn is fine: shrimp is Elly’s one seafood besides salmon. Skip the tartar (onion).' },
    { id: 'udon', en: 'Udon', ja: 'うどん', pic: '🍜', tint: 'n', d: 'Thick, chewy wheat noodles in a hot broth.', r: 1, note: 'The broth is usually bonito (fish) stock. Green onion on top is OK.' },
    { id: 'soba', en: 'Soba', ja: '蕎麦', pic: '🥢', tint: 'n', d: 'Buckwheat noodles, hot in broth or cold with a dipping sauce.', r: 1, note: 'Broth and dipping sauce are usually bonito (fish) stock.' },
    { id: 'ten-zaru', en: 'Ten-zaru soba', ja: '天ざるそば', pic: '🥢', tint: 'n', d: 'Cold soba on a bamboo tray with a side of crisp tempura.', r: 1, note: 'Dip is fish-based; tempura often prawn/fish.' },
    { id: 'nishin-soba', en: 'Nishin soba (Kyoto)', ja: 'にしんそば', pic: '🐟', tint: 'n', d: 'Hot soba topped with sweet-simmered dried herring.', r: 2, note: 'Herring is not salmon.' },
    { id: 'ramen-shio', en: 'Ramen, light (shio / chicken)', ja: '塩ラーメン', pic: '🍜', tint: 'n', d: 'Clear, salty chicken-based ramen with thin noodles.', r: 1, note: 'Broths and flavour oils often use garlic or onion. Ask; chashu pork is cooked.' },
    { id: 'ramen-tonkotsu', en: 'Ramen, rich pork (tonkotsu)', ja: '豚骨ラーメン', pic: '🍥', tint: 'n', d: 'Creamy pork-bone ramen, the Ichiran / Ippudo style.', r: 1, note: 'Garlic is often in the bowl or on the table. Ask for none.' },
    { id: 'miso-ramen', en: 'Miso ramen', ja: '味噌ラーメン', pic: '🍜', tint: 'n', d: 'Sapporo-style rich miso broth with wok-fried veg and corn.', r: 2, note: 'Broth and stir-fry usually built on garlic and onion.' },
    { id: 'tori-paitan', en: 'Tori paitan ramen', ja: '鶏白湯ラーメン', pic: '🍜', tint: 'n', d: 'Creamy, milky chicken-bone broth ramen, lighter than tonkotsu.', r: 1, note: 'Tare or aroma oil may hide garlic or onion; ask.' },
    { id: 'tsukemen', en: 'Tsukemen', ja: 'つけ麺', pic: '🥢', tint: 'n', d: 'Thick cold noodles dipped into a strong, concentrated broth.', r: 1, note: 'The dip often has fish powder and garlic. Ask.' },
    { id: 'yakisoba', en: 'Yakisoba', ja: '焼きそば', pic: '🍝', tint: 'n', d: 'Stir-fried wheat noodles, pork and cabbage in a tangy brown sauce.', r: 2, note: 'Usually has onion in the stir-fry and onion/garlic in the sauce.' },
    { id: 'curry', en: 'Japanese curry rice', ja: 'カレーライス', pic: '🍛', tint: 's', d: 'Mild, thick, slightly sweet curry over rice (CoCo Ichibanya).', r: 1, note: 'Curry roux usually has onion and garlic. Ask.' },
    { id: 'kare-pan', en: 'Kare-pan', ja: 'カレーパン', pic: '🥟', tint: 's', d: 'Deep-fried bread bun stuffed with Japanese curry.', r: 2, note: 'Curry filling is built on onion and garlic.' },
    { id: 'omurice', en: 'Omurice', ja: 'オムライス', pic: '🍳', tint: 's', d: 'Soft omelette over fried rice, usually with ketchup.', r: 2, note: 'Ketchup rice and tomato sauce, and the rice often has onion. Ask for a plain version.' },
    { id: 'napolitan', en: 'Spaghetti Napolitan', ja: 'ナポリタン', pic: '🍝', tint: 'n', d: 'Kissaten spaghetti fried in ketchup with sausage and peppers.', r: 2, note: 'Tomato ketchup base plus onion.' },
    { id: 'hambagu', en: 'Hambagu', ja: 'ハンバーグ', pic: '🍖', tint: 's', d: 'Japanese hamburg steak with a rich sauce and rice.', r: 2, note: 'The patty is almost always made with onion. Check it is cooked through.' },
    { id: 'menchi-katsu', en: 'Menchi-katsu', ja: 'メンチカツ', pic: '🍖', tint: 's', d: 'Deep-fried minced beef-pork patty, sold hot at butcher shops.', r: 2, note: 'Mince is always mixed with onion.' },
    { id: 'korokke', en: 'Korokke', ja: 'コロッケ', pic: '🥔', tint: 's', d: 'Panko potato croquette, a butcher-shop street snack.', r: 2, note: 'Standard potato-mince filling has onion; cream/kabocha kinds vary.' },
    { id: 'nikujaga', en: 'Nikujaga', ja: '肉じゃが', pic: '🥔', tint: 's', d: 'Home-style beef or pork and potato simmered in sweet soy-dashi.', r: 2, note: 'Almost always cooked with sliced onion.' },
    { id: 'yakiniku', en: 'Yakiniku', ja: '焼肉', pic: '🔥', tint: 's', d: 'Grill-it-yourself beef and pork at the table.', r: 1, note: 'You cook Elly’s meat through yourselves. Marinades (tare) often have garlic; ask for salt.' },
    { id: 'shabu', en: 'Shabu-shabu', ja: 'しゃぶしゃぶ', pic: '🍲', tint: 's', d: 'Paper-thin meat swished through hot broth at the table.', r: 1, note: 'Cook Elly’s meat fully. Ponzu and sesame dips may have garlic or onion. Ask.' },
    { id: 'sukiyaki', en: 'Sukiyaki', ja: 'すき焼き', pic: '🥘', tint: 's', d: 'Beef simmered in sweet soy, traditionally dipped in raw egg.', r: 1, note: 'Skip the raw-egg dip. Often cooked with onion. Ask.' },
    { id: 'oden', en: 'Oden', ja: 'おでん', pic: '🍢', tint: 's', d: 'Winter hotpot: daikon, egg, konbu, tofu, fish cakes in light dashi.', r: 1, note: 'Daikon and tofu are fine; fish cakes are white fish, skip them; broth is dashi.' },
    { id: 'teppan', en: 'Teppanyaki steak', ja: '鉄板焼き', pic: '🥩', tint: 's', d: 'Wagyu steak cooked on a hot plate in front of you.', r: 1, note: 'Ask for well done, and no garlic chips, garlic butter or onion.' },
    { id: 'gyutan', en: 'Gyutan', ja: '牛タン', pic: '🥩', tint: 's', d: 'Thick-cut grilled beef tongue with barley rice and oxtail soup.', r: 1, note: 'Grilled through, salt-seasoned; some marinades use garlic, ask.' },
    { id: 'gyoza', en: 'Gyoza', ja: '餃子', pic: '🥟', tint: 's', d: 'Pan-fried pork dumplings with a crisp base.', r: 2, note: 'The filling nearly always has garlic and chive. Rarely an option.' },
    { id: 'onigiri', en: 'Onigiri', ja: 'おにぎり', pic: '🍙', tint: 's', d: 'Rice balls wrapped in seaweed, from any konbini.', r: 1, note: 'Many fillings are fish (tuna, roe). Grilled salmon (鮭) is a common one.' },
    { id: 'tamagoyaki', en: 'Tamagoyaki', ja: '卵焼き', pic: '🍳', tint: 's', d: 'Sweet rolled omelette, sold on sticks at markets.', r: 1, note: 'Often made with dashi (fish stock). Ask.' },
    { id: 'kuro-tamago', en: 'Kuro-tamago (Hakone)', ja: '黒たまご', pic: '🥚', tint: 's', d: 'Owakudani eggs boiled black in volcanic springs.', r: 0, note: 'Plain hard-boiled egg.' },
    { id: 'salmon-grill', en: 'Grilled salmon (shioyaki)', ja: '鮭の塩焼き', pic: '🐟', tint: 'f', d: 'Salted, grilled salmon, a set-meal and breakfast classic.', r: 0, note: 'Cooked salmon is Elly’s one fish. Still ask about the sides.' },
    { id: 'salmon-sushi', en: 'Salmon sushi', ja: 'サーモン寿司', pic: '🍣', tint: 'f', d: 'Raw salmon on vinegared rice.', r: 2, note: 'Raw fish: not for Elly. Seared (aburi) is only cooked on top.' },
    { id: 'unagi', en: 'Unagi', ja: 'うなぎ', pic: '🐟', tint: 'f', d: 'Grilled freshwater eel in a sweet glaze over rice.', r: 2, note: 'A fish that isn’t salmon: not for Elly.' },
    { id: 'saba-zushi', en: 'Saba-zushi (Kyoto)', ja: '鯖寿司', pic: '🍣', tint: 'f', d: 'Kyoto pressed sushi of cured mackerel on vinegared rice.', r: 2, note: 'Cured, not cooked, and not salmon.' },
    { id: 'kaiseki', en: 'Kaiseki', ja: '懐石', pic: '🍱', tint: 'f', d: 'Many small, seasonal courses, Kyoto’s formal dinner.', r: 1, note: 'Only with the diet agreed with the kitchen ahead: many courses have raw fish or dashi.' },
    { id: 'yudofu', en: 'Yudofu', ja: '湯豆腐', pic: '🫕', tint: 's', d: 'Silken tofu simmered in kelp broth, a Kyoto speciality.', r: 1, note: 'The dip is usually bonito-based, with green onion (OK). Ask.' },
    { id: 'yuba', en: 'Yuba (Kyoto)', ja: '湯葉', pic: '🫘', tint: 's', d: 'Delicate tofu skin, fresh with soy or in Kyoto set meals.', r: 0, note: 'Check dashi and toppings.' },
    { id: 'katsusando', en: 'Katsu sando', ja: 'カツサンド', pic: '🥪', tint: 's', d: 'Pork cutlet sandwich in soft white bread.', r: 1, note: 'The sauce usually has onion and garlic. Ask.' },
    { id: 'tamago-sando', en: 'Tamago sando', ja: 'たまごサンド', pic: '🥪', tint: 's', d: 'Creamy egg salad or thick omelette in crustless milk bread.', r: 0, note: 'A few add onion to the egg salad.' },
    { id: 'fruit-sando', en: 'Fruit sando', ja: 'フルーツサンド', pic: '🍓', tint: 'w', d: 'Soft milk bread with whipped cream and strawberries, kiwi, mango.', r: 0, note: '' },
    { id: 'mochi', en: 'Mochi & dango', ja: '餅・団子', pic: '🍡', tint: 'w', d: 'Chewy rice cakes and skewered dumplings, with sweet bean or soy glaze.', r: 0, note: 'Some are matcha flavoured.' },
    { id: 'warabi-mochi', en: 'Warabi mochi', ja: 'わらび餅', pic: '🍡', tint: 'w', d: 'Wobbly bracken-starch jelly in roasted soy flour with brown syrup.', r: 0, note: 'Avoid the matcha-dusted kind.' },
    { id: 'dorayaki', en: 'Dorayaki', ja: 'どら焼き', pic: '🥞', tint: 'w', d: 'Two honey pancakes sandwiching sweet red-bean paste.', r: 0, note: 'Skip matcha-cream versions.' },
    { id: 'taiyaki', en: 'Taiyaki', ja: 'たい焼き', pic: '🐠', tint: 'w', d: 'Fish-shaped waffle filled with red bean or custard (no fish).', r: 0, note: '' },
    { id: 'melonpan', en: 'Melon pan', ja: 'メロンパン', pic: '🍈', tint: 'w', d: 'Sweet bun with a crisp cookie crust.', r: 0, note: '' },
    { id: 'yaki-imo', en: 'Yaki-imo', ja: '焼き芋', pic: '🍠', tint: 'w', d: 'Stone-roasted sweet potato from winter trucks and supermarkets.', r: 0, note: '' },
    { id: 'crepe', en: 'Harajuku crêpe', ja: 'クレープ', pic: '🌯', tint: 'w', d: 'Rolled street crêpe with cream, fruit or cake inside.', r: 0, note: 'Some fillings are matcha.' },
    { id: 'kakigori', en: 'Kakigori', ja: 'かき氷', pic: '🍧', tint: 'w', d: 'Fluffy shaved ice with syrup, often huge.', r: 0, note: 'Matcha is a common flavour.' },
    { id: 'pudding', en: 'Purin (custard pudding)', ja: 'プリン', pic: '🍮', tint: 'w', d: 'Firm, silky custard with caramel; every konbini has one.', r: 0, note: '' },
    { id: 'cheesecake', en: 'Japanese cheesecake', ja: 'スフレチーズケーキ', pic: '🍰', tint: 'w', d: 'Light, jiggly soufflé cheesecake.', r: 0, note: '' },
    { id: 'souffle-pancakes', en: 'Soufflé pancakes', ja: 'スフレパンケーキ', pic: '🥞', tint: 'w', d: 'Tall, jiggly meringue pancakes with butter, cream and syrup.', r: 0, note: 'Egg-heavy; ask for them cooked through.' },
    { id: 'matcha', en: 'Matcha latte', ja: '抹茶ラテ', pic: '🍵', tint: 't', d: 'Whisked green tea with milk.', r: 1, note: 'Elly prefers no matcha.' },
    { id: 'hojicha', en: 'Hojicha latte', ja: 'ほうじ茶ラテ', pic: '☕', tint: 't', d: 'Roasted green tea with milk: nutty and mellow, not matcha.', r: 0, note: '' },
    { id: 'amazake', en: 'Amazake', ja: '甘酒', pic: '🍵', tint: 't', d: 'Warm, sweet rice-koji drink sold at shrines and stalls in winter.', r: 1, note: 'Rice-koji (米麹) kind has no alcohol; sake-lees kind does. Ask.' }
  ];
  var BY_ID = {}; F.CATALOG.forEach(function (f) { BY_ID[f.id] = f; });
  F.food = function (id) { return BY_ID[id]; };

  /* photos: Wikimedia Commons, loaded from upload.wikimedia.org (500 px thumbs) with the emoji tile as the fallback.
     id: [path under commons/ ('h/hh/File.jpg', URL-encoded), licence, author]. Licence '' = not checked yet: the credit
     then reads "Photo: Wikimedia Commons" and links to the file page, which carries the licence and author. */
  var PHOTO = {
    'tonkatsu': ['9/98/Tonkatsu_003.jpg', 'CC0', 'Ocdp'],
    'katsudon': ['a/ad/Katsudon_001.jpg', 'CC0', 'Ocdp'],
    'karaage': ['e/e6/Chicken_karaage_003.jpg', 'CC0', 'Ocdp'],
    'chicken-nanban': ['8/8b/Chicken_Nanban_Kiyotake_Tonchan.JPG', '', ''],
    'kushikatsu': ['f/f4/KushikatsuDaruma01.jpg', 'CC BY-SA 3.0', 'Aiko99ann'],
    'yakitori': ['1/19/Yakitori_001.jpg', 'CC0', 'Ocdp'],
    'gyudon': ['4/45/Gyuu-don_001.jpg', 'CC0', 'Ocdp'],
    'oyakodon': ['2/29/Oyakodon_003.jpg', 'CC0', 'Ocdp'],
    'okonomiyaki': ['5/59/Okonomiyaki_001.jpg', 'CC BY 2.0', 'ume-y'],
    'monjayaki': ['0/03/Monjayaki_001.JPG', 'CC0', 'Ocdp'],
    'tempura': ['a/af/Tempura_003.jpg', 'CC0', 'Ocdp'],
    'tendon': ['f/f4/Japan.Tendon.001.jpg', 'CC BY-SA 4.0', 'Keyaki'],
    'ebi-fry': ['a/a8/One_Ebi-fry_%2832680923654%29.jpg', '', ''],
    'udon': ['d/d5/Kake_udon_by_Joe_Jones_in_Tokyo.jpg', 'CC BY 2.0', 'Joe Jones'],
    'soba': ['6/69/Zaru_soba_by_spinachdip.jpg', 'CC BY-SA 2.0', 'spinachdip'],
    'ten-zaru': ['9/9f/Shinshu_soba%2C_ten_zaru_by_hirotomo_in_Suwa%2C_Nagano.jpg', '', ''],
    'nishin-soba': ['6/6f/Nishin_soba_by_macglee_in_Kyoto.jpg', '', ''],
    'ramen-shio': ['a/a4/Bowl_of_shio_ramen_with_pork.jpg', 'CC0', 'GiveMeMollusks'],
    'ramen-tonkotsu': ['2/28/Tonkotsu_ramen_in_Tokyo.jpg', 'CC0', 'Syced'],
    'miso-ramen': ['b/b4/Miso_ramen%2C_in_Aichi%2C_Japan_%282014-10-17%29.JPG', '', ''],
    'tori-paitan': ['6/60/Tori_Paitan_Ramen.jpg', '', ''],
    'tsukemen': ['5/56/Tsukemen_at_a_Tokyo_restaurant.jpg', 'CC BY 2.0', 'City Foodsters'],
    'yakisoba': ['f/fa/Yakisoba_of_Japan.jpg', '', ''],
    'curry': ['3/3b/Beef_curry_rice_003.jpg', 'CC0', 'Ocdp'],
    'kare-pan': ['3/37/Curry-bun%2Ccurry-pan%2Ckatori-city%2Cjapan.JPG', '', ''],
    'omurice': ['7/70/Omurice_with_Demi-glace_Sause_in_Osaka%2C_Japan.jpg', 'CC0', '高砂の浦'],
    'napolitan': ['e/e4/Spaghetti_Naporitan_001.jpg', 'CC0', 'Ocdp'],
    'hambagu': ['c/c0/Hamburg_steak_of_Gusto_restaurant.jpg', 'CC BY-SA 4.0', 'Kyu3a'],
    'menchi-katsu': ['9/96/Minced_beef_cutlet_%288219005748%29.jpg', 'CC BY-SA 2.0', 'pelican'],
    'korokke': ['0/04/Korokke_a1.jpg', '', ''],
    'yakiniku': ['b/b7/Yakiniku_002.jpg', 'CC BY-SA 2.0', 'Jonathan Lin'],
    'shabu': ['b/b0/Shabu-shabu_Sapporo.jpg', 'CC0', '漱石の猫'],
    'sukiyaki': ['d/de/Sukiyaki_in_Yuzawa.jpg', 'CC0', 'Syced'],
    'oden': ['5/52/Oden_by_Mori_Chan.jpg', '', ''],
    'teppan': ['8/88/Kobe_steak_preparation%2C_in_kobe%2C_01.jpg', 'CC BY-SA 3.0', 'sailko'],
    'gyutan': ['6/64/Gyutan_teishoku.JPG', '', ''],
    'gyoza': ['f/f3/Gyoza_no_Antei_-_3.jpg', 'CC BY-SA 4.0', 'Enming Yan'],
    'onigiri': ['c/c2/Onigiri_001.jpg', 'CC0', 'Ocdp'],
    'tamagoyaki': ['3/31/Tamago_yaki.JPG', 'CC BY-SA 3.0', 'Adriano (it.wikipedia)'],
    'kuro-tamago': ['7/71/Kuro-Tamago.JPG', '', ''],
    'salmon-grill': ['a/ac/Breakfast_of_grilled_salmon%2C_miso_soup_and_rice_by_jetalone.jpg', 'CC BY 2.0', 'jetalone'],
    'salmon-sushi': ['b/b2/Salmon_nigiri_sushi.jpg', 'CC BY-SA 2.0', 'Alpha'],
    'unagi': ['e/e7/Tokyo_Chikuyotei_Unadon01s2100.jpg', 'CC BY 2.5', '663highland'],
    'saba-zushi': ['d/da/Sabazushi_Izuju.jpg', '', ''],
    'kaiseki': ['4/4c/Kaiseki_001.jpg', 'CC BY 2.0', 'Yuya Tamai'],
    'yudofu': ['f/fc/Yud%C5%8Dfu_001.jpg', 'CC BY 2.0', 'hiro kobashi'],
    'yuba': ['8/8c/Kumiage_yuba_and_sashimi_yuba%2C_at_Washoku_Sato_%282015-05-01%29.JPG', '', ''],
    'katsusando': ['5/5c/Katsu_sando_%2837686169334%29.jpg', 'CC BY-SA 2.0', 'Kent Wang'],
    'tamago-sando': ['2/29/Japanese_egg_sandwich_in_a_sandwich_case.jpg', '', ''],
    'fruit-sando': ['0/09/Yaoiso_Fruits_sand.jpg', '', ''],
    'mochi': ['0/06/Mitarashi_dango_001.jpg', 'CC0', 'Ocdp'],
    'warabi-mochi': ['4/46/Warabi-mochi_001.jpg', '', ''],
    'dorayaki': ['9/9c/Dorayaki_001_%283%29.jpg', '', ''],
    'taiyaki': ['9/94/Taiyaki_005.jpg', 'CC0', 'Ocdp'],
    'melonpan': ['0/05/Melon-pan_001.jpg', 'CC0', 'Ocdp'],
    'yaki-imo': ['7/70/Ishi_yaki_imo_by_Kanko.jpg', '', ''],
    'crepe': ['2/26/Crepe_with_blueberries_and_fresh_cream_in_it_-_2.jpg', 'CC BY-SA 4.0', 'KKPCW'],
    'kakigori': ['2/21/%E3%83%96%E3%83%AB%E3%83%BC%E3%83%99%E3%83%AA%E3%83%BC%E3%83%A8%E3%83%BC%E3%82%B0%E3%83%AB%E3%83%88%E3%81%AE%E3%81%8B%E3%81%8D%E6%B0%B7%EF%BC%88%E6%97%A5%E5%85%89%E8%8C%B6%E5%B1%8B%EF%BC%8920230717-P1028540.jpg', 'CC BY 4.0', 'くろふね'],
    'pudding': ['0/02/Putchin_Pudding_001.jpg', 'CC0', 'Ocdp'],
    'cheesecake': ['5/59/Souffl%C3%A9-style_cheesecake_001.jpg', 'CC0', 'Ocdp'],
    'souffle-pancakes': ['b/b6/Souffle_Pan_Cake_in_Japan.jpg', '', ''],
    'matcha': ['6/6a/Matcha_green_tea_latte_art.jpg', 'CC BY-SA 2.0', 'Jeff Nelson'],
    'hojicha': ['e/e8/Hojicha_Latte_-_Rawlab_Juice_%26_Tea_2025-03-07.jpg', 'CC0', 'Andy Li'],
    'amazake': ['8/85/Amazake.jpg', 'CC BY-SA 3.0', '']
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
    'かつ丼 吉兵衛 Yoshibei': ['katsudon'],
    'Doroyama Shinjuku': ['yakitori'], // TableCheck: binchotan yakitori; its shabu-shabu is Aichi duck, so no shabu chip
    'Tsukiji Outer Market': ['tamagoyaki'], // Marutake / Yamacho tamagoyaki stalls (GO TOKYO)
    'Steakhouse Yoshiike': ['teppan'],
    'Yamamoto Mambo': ['okonomiyaki'],
    'Pontocho': ['kaiseki', 'yakitori'],
    'Katsukura Sanjo Honten': ['tonkatsu'],
    'Nishiki Market': ['tamagoyaki', 'mochi'],
    'Kaiseki at Fufu Kyoto': ['kaiseki'],
    'Ekiben at Kyoto Station': ['onigiri'], // 京 俵むすび弁当 (Walkerplus); no katsu sando or grilled-salmon bento confirmed
    '88 Pachipachi · Yurakucho main shop': ['okonomiyaki'],
    'Ginza Six': ['pudding', 'cheesecake'], // Marlow B2F: beaker purin + basque cheesecake; no katsu sando shop confirmed
    'Ramen Kamo to Negi · Okachimachi': ['ramen-shio'], // official site: broth is only duck, green onion and water; closest catalog food is light ramen
    // Morning coffee stops (Nic, Dec 8 2026) have no pick: none of their menus (checked 10 Dec 2026) shows a dish in the
    // catalog, so a melon-pan or cheesecake photo would promise food they don't sell.
    // The 11 and 12 Jan sit-down lunch blocks have no place yet: they point at these picks, so they aren't picks themselves.
  };
  /* Not in the plan: ideas only, always labelled so, never stops. ask = the one short line for Elly on the pick's face;
     meal = 'lunch' | 'dinner' | 'treat' or {day: meal}; bib = Michelin Bib Gourmand (2026 Tokyo / Kyoto guide; the 2027 list comes
     out 16 Feb 2027, after the trip). hours / book / url / bookUrl sit behind the pick's Details. */
  var MICHELIN = 'https://guide.michelin.com/';
  var IDEAS = [
    { name: 'Zen Punk Matcha / Cloud Club Matcha', where: 'Higashi-Ginza', days: [20, 21], foods: ['hojicha', 'matcha'], d: 'Zen Punk: hojicha lattes and matcha (8:00–18:30). Cloud Club: matcha lattes; hojicha not confirmed.', ask: 'Elly: hojicha, not matcha. Ask what goes in the sweets.' },
    { name: 'Shibuya Yokocho', where: 'Miyashita Park', days: [13], foods: ['yakitori'], d: 'Food alley of small counters; 焼鳥 布袋 does yakitori (salt not stated on the listing).', ask: 'Ask for shio (salt), not tare, and check the chicken is cooked through.' },
    { name: 'Ayagawa', where: 'Ebisu', days: [], foods: ['ramen-shio'], d: 'Old-hen (chicken) broth ramen.', ask: 'Ask about garlic and onion in the broth and oil.' },
    { name: 'Shigetsu 篩月', bib: true, where: 'Arashiyama, inside Tenryu-ji', days: [19], meal: 'lunch', foods: ['yudofu', 'yuba'],
      d: 'Zen temple vegetarian (shojin) courses: sesame tofu, simmered vegetables. 3 min from Keifuku Arashiyama.',
      hours: '11:00–14:00 · closed Thu', book: 'Courses ¥3,800 / ¥6,500 / ¥9,000 + ¥500 garden. Book ¥5,000+ courses 3+ days ahead.',
      url: MICHELIN + 'en/kyoto-region/kyoto/restaurant/shigetsu', ask: 'No meat or fish. Ask: kombu/shiitake dashi, no garlic, onion or matcha.' },
    { name: 'Katsuyoshi', bib: true, where: 'Ningyocho, ~20 min from Takashimaya', days: [14], meal: 'lunch', foods: ['tonkatsu'],
      d: 'Tonkatsu served with salt and wasabi, so no sauce needed. 3-4-11 Nihonbashi-Ningyocho.',
      hours: 'Mon–Sat 11:30–14:00, 17:30–20:30 · closed Sun', book: 'Phone +81 3-6231-0641 · ¥',
      url: MICHELIN + 'us/en/tokyo-region/tokyo/restaurant/katsuyoshi', ask: 'Ask: well done, no sauce.' },
    { name: 'Ginza Katsukami II 銀座かつかみ弐', bib: true, where: 'Ginza, 3 min from Ginza Stn', days: [19, 20], meal: { 19: 'dinner', 20: 'lunch' }, foods: ['tonkatsu'],
      d: 'Tonkatsu, prix fixe only. 4F 6-8-7 Ginza.',
      hours: 'Daily 11:30–14:00, 18:00–21:30', book: 'TableCheck · ¥¥', bookUrl: 'https://www.tablecheck.com/shops/katsukami2',
      url: MICHELIN + 'us/en/tokyo-region/tokyo/restaurant/ginza-katsukami-ii', ask: 'Book it fully cooked (rare cuts can come pink); salt, not sauce.' },
    { name: 'Tonkatsu Sugita とんかつ すぎ田', bib: true, where: 'Kotobuki, Taito (Tawaramachi)', days: [20], meal: 'dinner', foods: ['tonkatsu'],
      d: 'Classic tonkatsu, one Ginza-line stop from Ueno: an alternative to Kamo to Negi. 3-8-3 Kotobuki.',
      hours: 'Lunch 11:30–13:45, dinner 17:00–20:15 · closed Thu', book: 'Phone +81 3-3844-5529 · ¥',
      url: MICHELIN + 'us/en/tokyo-region/tokyo/restaurant/sugita', ask: 'Ask: well done, no sauce.' },
    { name: 'Torishige 鳥茂', bib: true, where: 'Yoyogi, one stop from Harajuku', days: [12, 13], meal: 'dinner', foods: ['yakitori'],
      d: 'Pork skewers (Michelin lists it as pork), plus stuffed peppers and beef. 2-6-5 Yoyogi.',
      hours: 'Mon–Sat 17:00–1:00, last order 24:00 · closed Sun', book: 'Phone +81 3-3379-5188 · ¥¥',
      url: MICHELIN + 'en/tokyo-region/tokyo/restaurant/torishige', ask: 'Tare and stuffed peppers may have garlic or onion: salt, well done.' },
    { name: 'Shutei Tanaka', bib: true, where: 'Sumida, a few Tobu stops from Skytree', days: [11], meal: 'dinner', foods: ['yakitori', 'oyakodon'],
      d: 'Salted-chicken skewer course; the last dish is your choice, oyakodon is one option. 3-25-7 Sumida.',
      hours: '17:30–21:30 (opening on a holiday Monday not checked)', book: 'omakase.in or phone +81 3-3617-6615 · ¥¥',
      url: MICHELIN + 'en/tokyo-region/tokyo/restaurant/shutei-tanaka', ask: 'Ask: everything fully cooked. The oyakodon is egg, so pick another closer.' },
    { name: 'Gombei', bib: true, where: 'Gion, 3 min from Gion-Shijo', days: [17, 18], meal: { 17: 'dinner', 18: 'lunch' }, foods: ['udon'],
      d: 'Udon: kitsune or tanuki. The famous keiran is egg and ginger, so it is not for Elly. Cash only. 254 Gion-machi Kitagawa.',
      hours: 'Sat–Sun 11:30–19:40 · Mon 11:30–14:40, 17:00–19:40 · closed Thu', book: '¥',
      url: MICHELIN + 'en/kyoto-region/kyoto/restaurant/gombe', ask: 'The broth is fish dashi. Ask.' },
    /* Ramen (Nic, Dec 10 2026: Elly loves ramen, esp. seared pork belly; not every lunch). Dishes from each shop's menu, 10 Dec 2026. */
    { name: 'AFURI Harajuku', where: 'Harajuku, 3 min from JR Harajuku', days: [11, 13], meal: 'lunch', foods: ['ramen-shio'],
      d: 'Yuzu shio ramen: chicken and dashi broth, charcoal-seared chashu, half egg, mizuna, menma, nori. Extra seared chashu slices sold. 3-63-1 Sendagaya.',
      hours: '10:00–23:00 (Tabelog)', book: 'No reservations', url: 'https://afuri.com/menu/', urlLabel: 'AFURI menu', checked: 'afuri.com/menu, 10 Dec 2026',
      ask: 'Skip the egg. The broth uses aromatic vegetables: ask about garlic and onion. The kakuni chashu has garlic.' },
    { name: 'Ichiran Shinjuku', where: 'Shinjuku, late-night backup', days: [9, 12], meal: 'dinner', foods: ['ramen-tonkotsu'],
      d: 'Tonkotsu (100% pork-bone broth) with pork-belly chashu; you tick an order sheet. Garlic is an add-on. The noodles contain egg and milk.',
      url: 'https://en.ichiran.com/ramen/allergie.html', urlLabel: 'Ichiran allergy chart', checked: 'Ichiran FAQ + allergy chart, 10 Dec 2026',
      ask: 'Tick garlic: none. The chart doesn\'t cover garlic or onion in the base, so ask.' },
    { name: 'Menya Inoichi 麺屋猪一', bib: true, where: 'Kawaramachi, near Pontocho', days: [17], meal: 'dinner', foods: ['ramen-shio'],
      d: 'Dashi soba with white or dark soy, and a Wagyu soba. Moved: now 542 Ebisunocho, Shimogyo-ku.',
      hours: '11:00–14:30, 17:30–21:00 · irregular closures', url: MICHELIN + 'en/kyoto-region/kyoto/restaurant/menya-inoichi', checked: 'Michelin + gltjp, 10 Dec 2026',
      ask: 'Ask what the dashi is made from, and about garlic and onion.' },
    { name: 'Mugi to Olive', where: 'Ginza, 5 min from Higashi-Ginza A1', days: [21], meal: 'lunch', foods: ['ramen-shio'],
      d: 'Chicken, niboshi and clam soba. A chicken soba shows in photos, but whether it is clam-free isn\'t confirmed. 6-12-12 Ginza.',
      hours: '11:00–21:30 · closed Wed', book: 'No reservations', checked: 'Tabelog, 10 Dec 2026',
      ask: 'Most bowls use clam broth: ask for one with no shellfish, and skip the egg.' },
    /* Treats Nic asked for (Dec 10 2026): melon pan for Elly, cheesecake for both. */
    { name: 'Walder ワルダー', where: 'Fuyacho-Rokkaku, 3 min from Nishiki', days: [17, 18], meal: 'treat', foods: ['melonpan'],
      d: 'Kyoto bakery; its melon pan (¥237 in Aug 2024) is one of its three best-known breads. 452 Sakaicho, Fuyacho-dori.',
      hours: '9:00–19:00 · closed Thu', checked: 'Retty (Jun 2026) + Yomuno (Aug 2024), 10 Dec 2026',
      ask: 'Elly: ask if the crust has egg in it.' },
    { name: 'Mr. CHEESECAKE', where: 'Ginza Six B2F', days: [20], meal: 'treat', foods: ['cheesecake'],
      d: 'Cheesecake slices with coffee at a 6-seat counter, or to go. On weekdays the café runs 12:30–20:30.',
      hours: 'Shop 10:30–20:30 · café 12:30–20:30 weekdays', book: 'Walk-in on weekdays (the reserved dessert course is weekends only)',
      url: 'https://www.timeout.com/tokyo/restaurants/mr-cheesecake', urlLabel: 'Time Out page', checked: 'Ginza Six shop page + Time Out, 10 Dec 2026',
      ask: 'Plain cheesecake; ask what is in the flavoured ones.' },
    { name: 'Tonkatsu Hinata', bib: true, where: 'Takadanobaba, 2 stops from Shinjuku', days: [9, 12], foods: ['tonkatsu'],
      d: 'Tonkatsu. 2-13-9 Takadanobaba.',
      hours: 'Tue–Sat 11:00–14:30, 17:00–20:00 · closed Sun, Mon', book: 'Phone +81 3-6380-2424 · ¥',
      url: MICHELIN + 'en/tokyo-region/tokyo/restaurant/tonkatsu-hinata', ask: 'Ask: well done, salt.' }
  ];
  /* A meal already covered by a booking (Nic, Dec 8 2026): that day's other dinner stops and dinner ideas leave Picks,
     and a one-line row points at the booking. The plan and the day view are untouched. */
  var COVERED = { 10: { meal: 'dinner', stop: 'Chiikawa Restaurant' } };
  /* a short note under one day's heading in Picks */
  var DAY_NOTE = { 15: 'Michelin lists no Hakone restaurants (hotels only).' };
  function ideaMeal(x, d) { return x.meal && typeof x.meal === 'object' ? x.meal[d] || '' : x.meal || ''; }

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
        if (COVERED[d] && COVERED[d].meal === 'dinner' && /dinner/i.test(s.stop.time || '')) return;
        out.push(scorePick({ kind: 'plan', day: d, uid: s.uid, stop: s.stop, name: s.stop.name, foods: foods }));
      });
    });
    IDEAS.forEach(function (x) {
      (x.days.length ? x.days : [null]).forEach(function (d) {
        if (d !== null && P.days.indexOf(d) < 0) return;
        if (d !== null && COVERED[d] && ideaMeal(x, d) === COVERED[d].meal) return;
        out.push(scorePick({ kind: 'idea', day: d, idea: x, name: x.name, foods: x.foods }));
      });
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
      '<figcaption><a href="' + esc(p.page) + '" target="_blank" rel="noopener">' + (p.lic ? 'Photo' + (p.by ? ': ' + esc(p.by) : '') + ' · ' + esc(p.lic) : 'Photo: Wikimedia Commons') + '</a></figcaption></figure>';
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
  /* compact rating of a pick's main food: E♥ N✓ (the words are in the aria-label and in Details) */
  var GLYPH = ['✕', '?', '✓', '♥'];
  function rateLine(id) {
    var f = BY_ID[id], e = F.get('elly', id), n = F.get('nic', id);
    var lab = 'Elly: ' + (e === null ? 'not rated' : F.STOPS[e]) + ' · Nic: ' + (n === null ? 'not rated' : F.STOPS[n]);
    return '<p class="fd-rl"><span class="fd-rf">' + f.pic + ' ' + esc(f.en) + '</span><span class="fd-rg" role="img" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' +
      '<span class="who-e">E</span><b class="g' + (e === null ? 'x' : e) + '">' + (e === null ? '–' : GLYPH[e]) + '</b>' +
      '<span class="who-n">N</span><b class="g' + (n === null ? 'x' : n) + '">' + (n === null ? '–' : GLYPH[n]) + '</b></span></p>';
  }
  function firstSentence(t) { var m = /^.*?[.!?](?=\s|$)/.exec(t || ''); return m ? m[0] : t || ''; }
  /* at most one short caution line on the face: the idea's ask, else the first sentence of the riskiest food's note */
  function cautionLine(p) {
    var t, r = 1;
    if (p.kind === 'idea') t = p.idea.ask;
    else {
      var risky = p.foods.map(function (id) { return BY_ID[id]; }).filter(function (f) { return f.r && f.note; }).sort(function (a, b) { return b.r - a.r; });
      if (risky.length) { t = firstSentence(risky[0].note); r = risky[0].r; }
    }
    return t ? '<p class="fd-ask r' + r + '">' + esc(t) + '</p>' : '';
  }
  function moreHTML(p) {
    var h = '', x = p.idea;
    if (p.kind === 'plan') h += (p.stop.typeLabel || p.stop.action ? '<p class="fd-pk-s">' + esc(p.stop.typeLabel || '') + (p.stop.action ? ' · ' + esc(p.stop.action) : '') + '</p>' : '');
    else {
      h += '<p class="fd-pk-s">' + esc(x.d) + '</p>';
      if (x.hours) h += '<p class="fd-kv"><b>Hours</b> ' + esc(x.hours) + '</p>';
      if (x.book) h += '<p class="fd-kv"><b>Booking</b> ' + (x.bookUrl ? '<a href="' + esc(x.bookUrl) + '" target="_blank" rel="noopener">' + esc(x.book) + '</a>' : esc(x.book)) + '</p>';
      if (x.url) h += '<p class="fd-kv"><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.urlLabel || 'Michelin Guide page') + '</a></p>';
      if (x.checked) h += '<p class="fd-kv"><b>Menu checked</b> ' + esc(x.checked) + '</p>';
    }
    h += chipsHTML(p.foods);
    var risky = p.foods.map(function (id) { return BY_ID[id]; }).filter(function (f) { return f.r && f.note; });
    if (risky.length) h += '<ul class="fd-notes">' + risky.map(function (f) { return '<li><b>' + esc(f.en) + ':</b> ' + esc(f.note) + '</li>'; }).join('') + '</ul>';
    if (p.kind === 'plan') h += V.dietChip(p.stop, true);
    return '<details class="fd-more"><summary>Details</summary><div class="fd-more-b">' + h + '</div></details>';
  }
  function pickHTML(p) {
    var x = p.idea, sub, name;
    if (p.kind === 'plan') {
      name = '<a class="fd-pk-n" href="#d' + p.day + '" data-jump="' + p.uid + '">' + esc(p.name) + '</a>';
      sub = (p.stop.time || '').replace(/^\s*[—–-]\s*$/, '') || p.stop.typeLabel || '';
    } else {
      name = '<p class="fd-pk-n">' + esc(p.name) + '</p>';
      var meal = p.day === null ? '' : ideaMeal(x, p.day);
      sub = x.where + (meal ? ' · ' + meal : '');
    }
    var badges = p.kind === 'idea' ? '<span class="fd-badges"><span class="fd-idea">Idea, not in plan</span>' + (x.bib ? '<span class="fd-bib">Bib Gourmand</span>' : '') + '</span>' : '';
    return '<div class="fd-pk tone-' + p.tone + '"><div class="fd-pk-h"><div class="fd-pk-m">' + badges + name + (sub ? '<p class="fd-pk-s">' + esc(sub) + '</p>' : '') + '</div><span class="fd-verdict">' + esc(p.verdict) + '</span></div>' +
      rateLine(p.foods[0]) + cautionLine(p) + moreHTML(p) + '</div>';
  }
  /* the booking that covers a day's meal, as one row linking to the stop */
  function coveredHTML(d) {
    var c = COVERED[d]; if (!c) return '';
    var s = (P.stops[d] || []).filter(function (x) { return x.stop.name === c.stop; })[0]; if (!s) return '';
    return '<p class="fd-cov">' + (c.meal === 'dinner' ? 'Dinner' : 'Lunch') + ': <a href="#d' + d + '" data-jump="' + s.uid + '">' + esc(s.stop.name) + '</a>' + (s.stop.time ? ' <span class="muted">· ' + esc(s.stop.time) + '</span>' : '') + '</p>';
  }
  function picksHTML() {
    var ps = F.picks(), rated = F.count('elly') + F.count('nic');
    var h = rated ? '<p class="fine fd-legend">♥ love · ✓ would try · ? maybe · ✕ never</p>' : '<p class="fine warn">Rate a few foods and the picks sort themselves.</p>';
    var best = ps.filter(function (p) { return p.rated && p.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 4);
    if (best.length) h += '<section class="fd-best"><h2 class="p-h">Best bets</h2><ol>' + best.map(function (p) {
      var where = p.day ? P.dayLabel(P.day(p.day)) : 'Any day';
      return '<li>' + (p.kind === 'plan' ? '<a href="#d' + p.day + '" data-jump="' + p.uid + '">' + esc(p.name) + '</a>' : esc(p.name) + ' <span class="fd-idea">idea</span>') + ' <span class="muted">· ' + esc(where) + '</span></li>';
    }).join('') + '</ol></section>';
    var days = P.days.concat([null]);
    days.forEach(function (d) {
      var list = ps.filter(function (p) { return p.day === d; }).sort(function (a, b) { return b.score - a.score; });
      var extra = (d !== null && DAY_NOTE[d] ? '<p class="fine fd-dn">' + esc(DAY_NOTE[d]) + '</p>' : '') + (d !== null ? coveredHTML(d) : '');
      if (!list.length && !extra) return;
      h += '<section class="fd-day"><h2 class="p-h">' + (d === null ? 'Any day' : '<a href="#d' + d + '">' + esc(P.dayLabel(P.day(d))) + '</a> <span class="muted">' + esc(P.day(d).title) + '</span>') + '</h2>' + extra + list.map(pickHTML).join('') + '</section>';
    });
    return h;
  }
  F.html = function () {
    var who = F.rater(), tab = F.tab === 'picks' ? 'picks' : 'rate';
    return '<header class="p-hero"><h1 class="p-title">Food</h1><p class="p-lead">' + (tab === 'rate' ? 'Rate common Japanese foods, then see which of the plan’s food stops suit you both.' : 'The plan’s food stops and a few ideas, ranked for you both.') + '</p></header>' +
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
