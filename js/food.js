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
    { id: 'tonkatsu', en: 'Tonkatsu', ja: 'とんかつ', tint: 's', d: 'Breaded, deep-fried pork cutlet with shredded cabbage and rice.', r: 1, note: 'Tonkatsu sauce is usually made with onion and garlic: have it without sauce.' },
    { id: 'katsudon', en: 'Katsudon', ja: 'カツ丼', tint: 's', d: 'Pork cutlet simmered with egg in a sweet soy broth over rice.', r: 2, note: 'The cutlet is simmered in beaten egg, usually with onion. Sauce katsudon (ソースカツ丼) has no egg: see that card.' },
    { id: 'karaage', en: 'Karaage', ja: '唐揚げ', tint: 's', d: 'Japanese fried chicken, juicy bite-size pieces.', r: 1, note: 'The marinade often has garlic and ginger. Ask.' },
    { id: 'chicken-nanban', en: 'Chicken nanban', ja: 'チキン南蛮', tint: 's', d: 'Fried chicken dipped in sweet vinegar, topped with tartar sauce.', r: 1, note: 'Tartar usually has onion/pickles; ask for it without tartar.' },
    { id: 'kushikatsu', en: 'Kushikatsu', ja: '串カツ', tint: 's', d: 'Breaded, deep-fried skewers of meat and veg with a dipping sauce.', r: 1, note: 'Sauce often has onion/garlic; pick meat/veg skewers, ask about sauce.' },
    { id: 'yakitori', en: 'Yakitori, salt (shio)', ja: '焼き鳥（塩）', tint: 's', d: 'Chicken skewers grilled over charcoal, seasoned with salt.', r: 1, note: 'Order shio, not tare. Check the chicken is cooked through; some places serve it pink.' },
    { id: 'gyudon', en: 'Gyudon', ja: '牛丼', tint: 's', d: 'Thin-sliced beef simmered in sweet soy over rice (Yoshinoya, Sukiya).', r: 2, note: 'Onion is cooked into the beef. Hard to avoid.' },
    { id: 'oyakodon', en: 'Oyakodon', ja: '親子丼', tint: 's', d: 'Chicken and egg simmered together over rice.', r: 2, note: 'Chicken bound in egg (often left soft), usually with onion.' },
    { id: 'okonomiyaki', en: 'Okonomiyaki', ja: 'お好み焼き', tint: 's', d: 'Savoury cabbage pancake cooked on a hot griddle.', r: 1, note: 'The sauce often has onion and garlic. Ask.' },
    { id: 'monjayaki', en: 'Monjayaki', ja: 'もんじゃ焼き', tint: 's', d: 'Runny Tokyo griddle dish, eaten off tiny spatulas.', r: 1, note: 'The sauce often has onion and garlic. Ask.' },
    { id: 'tempura', en: 'Tempura', ja: '天ぷら', tint: 'f', d: 'Light, crisp battered prawns, fish and vegetables.', r: 1, note: 'Prawn is fine for Elly; skip the fish pieces and the onion fritters (kakiage).' },
    { id: 'tendon', en: 'Tendon', ja: '天丼', tint: 's', d: 'Tempura piled on rice with a sweet soy sauce, an Asakusa classic.', r: 1, note: 'Prawn is fine for Elly; ask for it without the white fish and kakiage (onion).' },
    { id: 'ebi-fry', en: 'Ebi fry', ja: 'エビフライ', tint: 'f', d: 'Big panko-crumbed fried prawns, a yoshoku diner favourite.', r: 1, note: 'Cooked prawn is fine: shrimp is Elly’s one seafood besides salmon. Skip the tartar (onion).' },
    { id: 'udon', en: 'Udon', ja: 'うどん', tint: 'n', d: 'Thick, chewy wheat noodles in a hot broth.', r: 0 },
    { id: 'soba', en: 'Soba', ja: '蕎麦', tint: 'n', d: 'Buckwheat noodles, hot in broth or cold with a dipping sauce.', r: 0 },
    { id: 'ten-zaru', en: 'Ten-zaru soba', ja: '天ざるそば', tint: 'n', d: 'Cold soba on a bamboo tray with a side of crisp tempura.', r: 0 },
    { id: 'nishin-soba', en: 'Nishin soba (Kyoto)', ja: 'にしんそば', tint: 'n', d: 'Hot soba topped with sweet-simmered dried herring.', r: 2, note: 'Herring is not salmon.' },
    { id: 'ramen-shio', en: 'Ramen, light (shio / chicken)', ja: '塩ラーメン', tint: 'n', d: 'Clear, salty chicken-based ramen with thin noodles.', r: 1, note: 'Broths and flavour oils often use garlic or onion. Ask; chashu pork is cooked.' },
    { id: 'ramen-tonkotsu', en: 'Ramen, rich pork (tonkotsu)', ja: '豚骨ラーメン', tint: 'n', d: 'Creamy pork-bone ramen, the Ichiran / Ippudo style.', r: 1, note: 'Garlic is often in the bowl or on the table. Ask for none.' },
    { id: 'miso-ramen', en: 'Miso ramen', ja: '味噌ラーメン', tint: 'n', d: 'Sapporo-style rich miso broth with wok-fried veg and corn.', r: 2, note: 'Broth and stir-fry usually built on garlic and onion.' },
    { id: 'tori-paitan', en: 'Tori paitan ramen', ja: '鶏白湯ラーメン', tint: 'n', d: 'Creamy, milky chicken-bone broth ramen, lighter than tonkotsu.', r: 1, note: 'Tare or aroma oil may hide garlic or onion; ask.' },
    { id: 'tsukemen', en: 'Tsukemen', ja: 'つけ麺', tint: 'n', d: 'Thick cold noodles dipped into a strong, concentrated broth.', r: 1, note: 'The dip often has fish powder and garlic. Ask.' },
    { id: 'yakisoba', en: 'Yakisoba', ja: '焼きそば', tint: 'n', d: 'Stir-fried wheat noodles, pork and cabbage in a tangy brown sauce.', r: 2, note: 'Usually has onion in the stir-fry and onion/garlic in the sauce.' },
    { id: 'curry', en: 'Japanese curry rice', ja: 'カレーライス', tint: 's', d: 'Mild, thick, slightly sweet curry over rice (CoCo Ichibanya).', r: 1, note: 'Curry roux usually has onion and garlic. Ask.' },
    { id: 'kare-pan', en: 'Kare-pan', ja: 'カレーパン', tint: 's', d: 'Deep-fried bread bun stuffed with Japanese curry.', r: 2, note: 'Curry filling is built on onion and garlic.' },
    { id: 'omurice', en: 'Omurice', ja: 'オムライス', tint: 's', d: 'Soft omelette over fried rice, usually with ketchup.', r: 2, note: 'Ketchup rice and tomato sauce, and the rice often has onion. Ask for a plain version.' },
    { id: 'napolitan', en: 'Spaghetti Napolitan', ja: 'ナポリタン', tint: 'n', d: 'Kissaten spaghetti fried in ketchup with sausage and peppers.', r: 2, note: 'Tomato ketchup base plus onion.' },
    { id: 'hambagu', en: 'Hambagu', ja: 'ハンバーグ', tint: 's', d: 'Japanese hamburg steak with a rich sauce and rice.', r: 2, note: 'The patty is almost always made with onion. Check it is cooked through.' },
    { id: 'menchi-katsu', en: 'Menchi-katsu', ja: 'メンチカツ', tint: 's', d: 'Deep-fried minced beef-pork patty, sold hot at butcher shops.', r: 2, note: 'Mince is always mixed with onion.' },
    { id: 'korokke', en: 'Korokke', ja: 'コロッケ', tint: 's', d: 'Panko potato croquette, a butcher-shop street snack.', r: 2, note: 'Standard potato-mince filling has onion; cream/kabocha kinds vary.' },
    { id: 'nikujaga', en: 'Nikujaga', ja: '肉じゃが', tint: 's', d: 'Home-style beef or pork and potato simmered in sweet soy-dashi.', r: 2, note: 'Almost always cooked with sliced onion.' },
    { id: 'yakiniku', en: 'Yakiniku', ja: '焼肉', tint: 's', d: 'Grill-it-yourself beef and pork at the table.', r: 1, note: 'You cook Elly’s meat through yourselves. Marinades (tare) often have garlic; ask for salt.' },
    { id: 'shabu', en: 'Shabu-shabu', ja: 'しゃぶしゃぶ', tint: 's', d: 'Paper-thin meat swished through hot broth at the table.', r: 1, note: 'Cook Elly’s meat fully. Ponzu and sesame dips may have garlic or onion. Ask.' },
    { id: 'sukiyaki', en: 'Sukiyaki', ja: 'すき焼き', tint: 's', d: 'Beef simmered in sweet soy, traditionally dipped in raw egg.', r: 1, note: 'Skip the raw-egg dip. Often cooked with onion. Ask.' },
    { id: 'oden', en: 'Oden', ja: 'おでん', tint: 's', d: 'Winter hotpot: daikon, egg, konbu, tofu, fish cakes in light dashi.', r: 1, note: 'Skip the egg. Daikon and tofu are fine.' },
    { id: 'teppan', en: 'Teppanyaki steak', ja: '鉄板焼き', tint: 's', d: 'Wagyu steak cooked on a hot plate in front of you.', r: 1, note: 'Ask for well done, and no garlic chips, garlic butter or onion.' },
    { id: 'gyutan', en: 'Gyutan', ja: '牛タン', tint: 's', d: 'Thick-cut grilled beef tongue with barley rice and oxtail soup.', r: 1, note: 'Grilled through, salt-seasoned; some marinades use garlic, ask.' },
    { id: 'gyoza', en: 'Gyoza', ja: '餃子', tint: 's', d: 'Pan-fried pork dumplings with a crisp base.', r: 2, note: 'The filling nearly always has garlic and chive. Rarely an option.' },
    { id: 'onigiri', en: 'Onigiri', ja: 'おにぎり', tint: 's', d: 'Rice balls wrapped in seaweed, from any konbini.', r: 0 },
    { id: 'tamagoyaki', en: 'Tamagoyaki', ja: '卵焼き', tint: 's', d: 'Sweet rolled omelette, sold on sticks at markets.', r: 2, note: 'It is egg, and often made with dashi (fish stock). Elly eats only scrambled eggs.' },
    { id: 'kuro-tamago', en: 'Kuro-tamago (Hakone)', ja: '黒たまご', tint: 's', d: 'Eggs boiled black in volcanic springs.', r: 2, note: 'A whole boiled egg: Elly eats only scrambled eggs.' },
    { id: 'salmon-grill', en: 'Grilled salmon (shioyaki)', ja: '鮭の塩焼き', tint: 'f', d: 'Salted, grilled salmon, a set-meal and breakfast classic.', r: 0, note: 'Cooked salmon is Elly’s one fish. Still ask about the sides.' },
    { id: 'salmon-sushi', en: 'Salmon sushi', ja: 'サーモン寿司', tint: 'f', d: 'Raw salmon on vinegared rice.', r: 2, note: 'Raw fish: not for Elly. Seared (aburi) is only cooked on top.' },
    { id: 'unagi', en: 'Unagi', ja: 'うなぎ', tint: 'f', d: 'Grilled freshwater eel in a sweet glaze over rice.', r: 2, note: 'Eel is a fish other than salmon.' },
    { id: 'saba-zushi', en: 'Saba-zushi (Kyoto)', ja: '鯖寿司', tint: 'f', d: 'Kyoto pressed sushi of cured mackerel on vinegared rice.', r: 2, note: 'Cured mackerel is uncooked fish.' },
    { id: 'kaiseki', en: 'Kaiseki', ja: '懐石', tint: 'f', d: 'Many small, seasonal courses, Kyoto’s formal dinner.', r: 1, note: 'Only with the diet agreed with the kitchen ahead: many courses have raw fish or dashi.' },
    { id: 'yudofu', en: 'Yudofu', ja: '湯豆腐', tint: 's', d: 'Silken tofu simmered in kelp broth, a Kyoto speciality.', r: 0 },
    { id: 'yuba', en: 'Yuba (Kyoto)', ja: '湯葉', tint: 's', d: 'Delicate tofu skin, fresh with soy or in Kyoto set meals.', r: 0, note: 'Check dashi and toppings.' },
    { id: 'katsusando', en: 'Katsu sando', ja: 'カツサンド', tint: 's', d: 'Pork cutlet sandwich in soft white bread.', r: 1, note: 'The sauce usually has onion and garlic. Ask.' },
    { id: 'tamago-sando', en: 'Tamago sando', ja: 'たまごサンド', tint: 's', d: 'Creamy egg salad or thick omelette in crustless milk bread.', r: 2, note: 'Egg salad or omelette: Elly eats only scrambled eggs.' },
    { id: 'fruit-sando', en: 'Fruit sando', ja: 'フルーツサンド', tint: 'w', d: 'Soft milk bread with whipped cream and strawberries, kiwi, mango.', r: 0, note: '' },
    { id: 'mochi', en: 'Mochi & dango', ja: '餅・団子', tint: 'w', d: 'Chewy rice cakes and skewered dumplings, with sweet bean or soy glaze.', r: 1, note: 'Some are matcha flavoured.' },
    { id: 'warabi-mochi', en: 'Warabi mochi', ja: 'わらび餅', tint: 'w', d: 'Wobbly bracken-starch jelly in roasted soy flour with brown syrup.', r: 1, note: 'Avoid the matcha-dusted kind.' },
    { id: 'dorayaki', en: 'Dorayaki', ja: 'どら焼き', tint: 'w', d: 'Two honey pancakes sandwiching sweet red-bean paste.', r: 1, note: 'Skip matcha-cream versions.' },
    { id: 'taiyaki', en: 'Taiyaki', ja: 'たい焼き', tint: 'w', d: 'Fish-shaped waffle filled with red bean or custard (no fish).', r: 1, note: 'Check the batter for egg and skip custard.' },
    { id: 'melonpan', en: 'Melon pan', ja: 'メロンパン', tint: 'w', d: 'Sweet bun with a crisp cookie crust.', r: 0, note: '' },
    { id: 'yaki-imo', en: 'Yaki-imo', ja: '焼き芋', tint: 'w', d: 'Stone-roasted sweet potato from winter trucks and supermarkets.', r: 0, note: '' },
    { id: 'crepe', en: 'Harajuku crêpe', ja: 'クレープ', tint: 'w', d: 'Rolled street crêpe with cream, fruit or cake inside.', r: 1, note: 'Some fillings are matcha.' },
    { id: 'kakigori', en: 'Kakigori', ja: 'かき氷', tint: 'w', d: 'Fluffy shaved ice with syrup, often huge.', r: 1, note: 'Skip matcha flavours.' },
    { id: 'pudding', en: 'Purin (custard pudding)', ja: 'プリン', tint: 'w', d: 'Firm, silky custard with caramel; every konbini has one.', r: 0 },
    { id: 'cheesecake', en: 'Japanese cheesecake', ja: 'スフレチーズケーキ', tint: 'w', d: 'Light, jiggly soufflé cheesecake.', r: 0 },
    { id: 'souffle-pancakes', en: 'Soufflé pancakes', ja: 'スフレパンケーキ', tint: 'w', d: 'Tall, jiggly meringue pancakes with butter, cream and syrup.', r: 2, note: 'Whipped egg whites. Elly eats only scrambled eggs.' },
    { id: 'matcha', en: 'Matcha latte', ja: '抹茶ラテ', tint: 't', d: 'Whisked green tea with milk.', r: 2, note: 'Contains matcha.' },
    { id: 'hojicha', en: 'Hojicha latte', ja: 'ほうじ茶ラテ', tint: 't', d: 'Roasted green tea with milk: nutty and mellow, not matcha.', r: 0, note: '' },
    { id: 'amazake', en: 'Amazake', ja: '甘酒', tint: 't', d: 'Warm, sweet rice-koji drink sold at shrines and stalls in winter.', r: 1, note: 'Rice-koji (米麹) kind has no alcohol; sake-lees kind does. Ask.' },
    /* added 12 Dec 2026 (Nic: more foods): dishes seen on the plan's own menus in the 12 Dec menu check, plus everyday staples */
    { id: 'tsukune', en: 'Tsukune', ja: 'つくね', tint: 's', d: 'Grilled minced-chicken meatball skewers, often with a sweet glaze.', r: 1, note: 'The mince is often mixed with onion or egg, and some come with a raw yolk to dip. Ask.', cat: 'hot', pop: 4 },
    { id: 'dashimaki', en: 'Dashimaki tamago', ja: 'だし巻き玉子', tint: 's', d: 'Juicy rolled omelette made with dashi, an izakaya and Kyoto favourite.', r: 2, note: 'Egg, plus fish stock. Elly eats only scrambled eggs.', cat: 'washoku', pop: 3 },
    { id: 'sauce-katsudon', en: 'Sauce katsudon', ja: 'ソースカツ丼', tint: 's', d: 'Fried pork cutlet dipped in a sweet-savoury sauce on rice, no egg.', r: 1, note: 'No egg, but the sauce may have onion or garlic. Ask.', cat: 'rice', pop: 2 },
    { id: 'katsu-curry', en: 'Katsu curry', ja: 'カツカレー', tint: 's', d: 'Japanese curry rice topped with a crisp pork cutlet.', r: 1, note: 'Curry roux usually has onion and garlic. Ask.', cat: 'rice', pop: 5 },
    { id: 'gyukatsu', en: 'Gyukatsu', ja: '牛カツ', tint: 's', d: 'Breaded beef cutlet served rare, finished on a little hot stone at the table.', r: 1, note: 'Served rare: Elly cooks hers through on the stone. Dips can have garlic.', cat: 'meat', pop: 3 },
    { id: 'ham-katsu', en: 'Ham katsu', ja: 'ハムカツ', tint: 's', d: 'Thin ham, breaded and deep-fried, an izakaya and butcher snack.', r: 1, note: 'Breading usually uses egg; sauce may have onion.', cat: 'meat', pop: 2 },
    { id: 'tebasaki', en: 'Tebasaki (Nagoya wings)', ja: '手羽先', tint: 's', d: 'Crisp fried chicken wings in a peppery sweet-soy glaze.', r: 1, note: 'Glaze often has garlic. Ask.', cat: 'meat', pop: 3 },
    { id: 'negiyaki', en: 'Negiyaki', ja: 'ねぎ焼き', tint: 's', d: 'Thin griddle pancake packed with green onion, Osaka style.', r: 2, note: 'Green onion is fine. The batter contains egg.', cat: 'hot', pop: 2 },
    { id: 'modan-yaki', en: 'Modan-yaki', ja: 'モダン焼き', tint: 's', d: 'Okonomiyaki with a layer of fried noodles inside.', r: 2, note: 'The batter contains egg.', cat: 'hot', pop: 2 },
    { id: 'yaki-udon', en: 'Yaki udon', ja: '焼うどん', tint: 'n', d: 'Thick udon stir-fried with pork and cabbage in soy or sauce.', r: 1, note: 'Ask for soy, no onion or garlic.', cat: 'noodle', pop: 3 },
    { id: 'kitsune-udon', en: 'Kitsune udon', ja: 'きつねうどん', tint: 'n', d: 'Udon in hot broth with a sweet simmered fried-tofu pocket.', r: 0, cat: 'noodle', pop: 4 },
    { id: 'curry-udon', en: 'Curry udon', ja: 'カレーうどん', tint: 'n', d: 'Udon in a thick, dashi-based curry soup.', r: 2, note: 'Curry built on onion and garlic, in fish dashi.', cat: 'noodle', pop: 3 },
    { id: 'kamo-ramen', en: 'Duck ramen', ja: '鴨らーめん', tint: 'n', d: 'Clear duck broth with duck slices and green onion.', r: 1, note: 'Ask what else is in the broth and oil; skip the egg.', cat: 'noodle', pop: 2 },
    { id: 'gyokai', en: 'Ramen, fish dashi (gyokai)', ja: '魚介系ラーメン', tint: 'n', d: 'Ramen on a bonito, niboshi or seafood broth.', r: 0, cat: 'noodle', pop: 3 },
    { id: 'tantanmen', en: 'Tantanmen', ja: '担々麺', tint: 'n', d: 'Spicy sesame-chilli ramen with minced pork.', r: 2, note: 'The pork and chilli oil are usually cooked with garlic and onion.', cat: 'noodle', pop: 3 },
    { id: 'chahan', en: 'Chahan (fried rice)', ja: 'チャーハン', tint: 's', d: 'Ramen-shop fried rice with pork, egg and green onion.', r: 2, note: 'Almost always has egg, and often onion or garlic.', cat: 'rice', pop: 4 },
    { id: 'ekiben', en: 'Ekiben (station bento)', ja: '駅弁', tint: 's', d: 'Boxed lunch bought at the station to eat on the Shinkansen.', r: 1, note: 'Read the box: many have rolled egg, fish or onion. Meat-only boxes exist.', cat: 'rice', pop: 4 },
    { id: 'inari', en: 'Inari sushi', ja: 'いなり寿司', tint: 's', d: 'Sweet fried-tofu pouches stuffed with vinegared rice; no fish.', r: 0, note: 'The tofu is simmered in dashi.', cat: 'rice', pop: 4 },
    { id: 'ochazuke', en: 'Salmon ochazuke', ja: '鮭茶漬け', tint: 'f', d: 'Rice with flaked grilled salmon, flooded with hot tea or dashi.', r: 0, cat: 'rice', pop: 2 },
    { id: 'ebi-skewer', en: 'Grilled shrimp skewer', ja: 'えび串', tint: 'f', d: 'Whole shrimp grilled on a stick, a market snack.', r: 0, note: 'Shrimp is fine; check it is cooked through.', cat: 'fish', pop: 2 },
    { id: 'ebi-mayo', en: 'Ebi mayo', ja: 'エビマヨ', tint: 'f', d: 'Fried prawns in a sweet mayonnaise sauce.', r: 2, note: 'The mayonnaise contains egg. Cooked shrimp is fine.', cat: 'fish', pop: 3 },
    { id: 'grilled-scallop', en: 'Grilled scallop', ja: '焼きホタテ', tint: 'f', d: 'Scallop grilled in its shell with butter and soy, a Tsukiji favourite.', r: 2, note: 'Shellfish other than shrimp.', cat: 'fish', pop: 2 },
    { id: 'tacos', en: 'Tacos (Tokyo taquería)', ja: 'タコス', tint: 's', d: 'Mexican tacos: carnitas, suadero or steak on corn tortillas.', r: 1, note: 'Usually topped with raw onion and salsa: ask for neither, and ask about garlic in the meat.', cat: 'meat', pop: 2 },
    { id: 'nikuman', en: 'Nikuman', ja: '肉まん', tint: 's', d: 'Steamed pork bun, sold hot by every konbini in winter.', r: 2, note: 'The pork filling is mixed with onion.', cat: 'street', pop: 5 },
    { id: 'famichiki', en: 'Konbini fried chicken', ja: 'ファミチキ', tint: 's', d: 'Hot, juicy fried chicken from the konbini counter.', r: 1, note: 'Seasonings vary and may include garlic or onion.', cat: 'street', pop: 5 },
    { id: 'senbei', en: 'Senbei', ja: '煎餅', tint: 'w', d: 'Crunchy rice crackers, grilled with soy; nure-senbei are soft and chewy.', r: 0, note: '', cat: 'street', pop: 4 },
    { id: 'ningyo-yaki', en: 'Ningyo-yaki', ja: '人形焼', tint: 'w', d: 'Little shaped sponge cakes filled with red bean, an Asakusa classic.', r: 0, cat: 'sweet', pop: 2 },
    { id: 'ichigo-daifuku', en: 'Ichigo daifuku', ja: 'いちご大福', tint: 'w', d: 'A whole strawberry and sweet bean wrapped in soft mochi; in season in January.', r: 0, note: '', cat: 'sweet', pop: 3 },
    { id: 'anmitsu', en: 'Anmitsu', ja: 'あんみつ', tint: 'w', d: 'Agar jelly cubes, fruit, red bean and black-sugar syrup in a bowl.', r: 1, note: 'Some versions add matcha ice cream.', cat: 'sweet', pop: 2 },
    { id: 'oshiruko', en: 'Oshiruko / zenzai', ja: 'おしるこ', tint: 'w', d: 'Hot sweet red-bean soup with toasted mochi, a winter warmer.', r: 0, note: '', cat: 'sweet', pop: 3 },
    { id: 'soft-serve', en: 'Soft-serve ice cream', ja: 'ソフトクリーム', tint: 'w', d: 'Rich Hokkaido-milk soft cream, sold everywhere, even in winter.', r: 1, note: 'Skip matcha flavours.', cat: 'sweet', pop: 5 },
    { id: 'parfait', en: 'Parfait', ja: 'パフェ', tint: 'w', d: 'Tall glass of cream, ice cream, fruit and cake, a café and character-café staple.', r: 1, note: 'Matcha versions are common; custard layers have egg.', cat: 'sweet', pop: 4 },
    { id: 'shortcake', en: 'Strawberry shortcake', ja: 'いちごのショートケーキ', tint: 'w', d: 'Light sponge with whipped cream and fresh strawberries.', r: 0, cat: 'sweet', pop: 4 },
    { id: 'cheese-tart', en: 'Cheese tart', ja: 'チーズタルト', tint: 'w', d: 'Warm, gooey baked cheese tart (BAKE, PABLO).', r: 0, cat: 'sweet', pop: 3 },
    { id: 'castella', en: 'Castella', ja: 'カステラ', tint: 'w', d: 'Dense, honeyed sponge cake from Nagasaki.', r: 0, cat: 'sweet', pop: 2 },
    { id: 'apple-pie', en: 'Kissaten apple pie', ja: 'アップルパイ', tint: 'w', d: 'Old-style coffee-house apple pie, often warmed, with cream.', r: 0, cat: 'sweet', pop: 2 },
    { id: 'brioche-donut', en: 'Brioche donut', ja: '生ドーナツ', tint: 'w', d: 'Soft, airy “raw” donuts filled with cream (I’m donut? style).', r: 1, note: 'Brioche dough and cream fillings usually have egg.', cat: 'bread', pop: 2 },
    { id: 'cream-pan', en: 'Cream pan', ja: 'クリームパン', tint: 'w', d: 'Soft bun filled with custard cream.', r: 1, note: 'Custard has egg.', cat: 'bread', pop: 4 },
    { id: 'anpan', en: 'Anpan', ja: 'あんパン', tint: 'w', d: 'Soft bun filled with sweet red-bean paste.', r: 0, cat: 'bread', pop: 4 },
    { id: 'ogura-toast', en: 'Ogura toast', ja: '小倉トースト', tint: 'w', d: 'Thick buttered toast spread with sweet red bean, a kissaten breakfast.', r: 1, note: 'Morning sets often come with a boiled egg: ask for none.', cat: 'bread', pop: 2 },
    { id: 'shokupan', en: 'Shokupan (milk bread)', ja: '食パン', tint: 'w', d: 'Pillowy, thick-sliced Japanese white bread, toasted with butter.', r: 0, note: '', cat: 'bread', pop: 4 },
    { id: 'kyarapan', en: 'Character bread', ja: 'キャラパン', tint: 'w', d: 'Buns shaped like characters, filled with cream, chocolate or bean.', r: 1, note: 'Fillings vary: some are custard (egg) or savoury.', cat: 'bread', pop: 2 },
    { id: 'kissaten-coffee', en: 'Kissaten coffee', ja: '喫茶店のコーヒー', tint: 't', d: 'Slow hand-drip coffee in an old-school coffee house.', r: 0, note: '', cat: 'drink', pop: 4 },
    { id: 'royal-milk-tea', en: 'Royal milk tea', ja: 'ロイヤルミルクティー', tint: 't', d: 'Black tea simmered in milk, sweet and creamy.', r: 0, note: '', cat: 'drink', pop: 4 },
    { id: 'cream-soda', en: 'Melon cream soda', ja: 'クリームソーダ', tint: 't', d: 'Bright green melon soda topped with vanilla ice cream.', r: 0, note: '', cat: 'drink', pop: 3 },
    { id: 'ramune', en: 'Ramune', ja: 'ラムネ', tint: 't', d: 'Fizzy lemonade in a marble-stoppered bottle.', r: 0, note: '', cat: 'drink', pop: 3 }
  ];
  /* type and how common it is (pop 1–5: 5 = on nearly every street / konbini, 1 = one region or one shop) for the original
     65 foods; the 12 Dec additions carry cat/pop inline. App judgement, used only to sort and group the Rate list. */
  F.CATS = [['meat', 'Meat & fried'], ['noodle', 'Noodles'], ['rice', 'Rice & bowls'], ['hot', 'Grill & griddle & hotpot'], ['fish', 'Fish & seafood'],
    ['washoku', 'Kyoto & traditional'], ['street', 'Street food & konbini'], ['bread', 'Bread & sandwiches'], ['sweet', 'Sweets'], ['drink', 'Drinks']];
  var META = {
    tonkatsu: 'meat 5', katsudon: 'rice 5', karaage: 'meat 5', 'chicken-nanban': 'meat 3', kushikatsu: 'meat 3', yakitori: 'hot 5', gyudon: 'rice 5',
    oyakodon: 'rice 4', okonomiyaki: 'hot 4', monjayaki: 'hot 2', tempura: 'fish 5', tendon: 'rice 4', 'ebi-fry': 'fish 3', udon: 'noodle 5', soba: 'noodle 5',
    'ten-zaru': 'noodle 3', 'nishin-soba': 'noodle 1', 'ramen-shio': 'noodle 4', 'ramen-tonkotsu': 'noodle 5', 'miso-ramen': 'noodle 4', 'tori-paitan': 'noodle 3',
    tsukemen: 'noodle 4', yakisoba: 'noodle 4', curry: 'rice 5', 'kare-pan': 'bread 3', omurice: 'rice 4', napolitan: 'noodle 3', hambagu: 'meat 4',
    'menchi-katsu': 'street 3', korokke: 'street 4', nikujaga: 'washoku 2', yakiniku: 'hot 4', shabu: 'hot 4', sukiyaki: 'hot 3', oden: 'street 3', teppan: 'hot 2',
    gyutan: 'hot 3', gyoza: 'meat 5', onigiri: 'rice 5', tamagoyaki: 'street 3', 'kuro-tamago': 'street 1', 'salmon-grill': 'fish 3', 'salmon-sushi': 'fish 5',
    unagi: 'fish 3', 'saba-zushi': 'washoku 1', kaiseki: 'washoku 2', yudofu: 'washoku 1', yuba: 'washoku 1', katsusando: 'bread 3', 'tamago-sando': 'bread 4',
    'fruit-sando': 'bread 3', mochi: 'sweet 4', 'warabi-mochi': 'sweet 2', dorayaki: 'sweet 3', taiyaki: 'street 4', melonpan: 'bread 4', 'yaki-imo': 'street 3',
    crepe: 'street 4', kakigori: 'sweet 2', pudding: 'sweet 4', cheesecake: 'sweet 3', 'souffle-pancakes': 'sweet 3', matcha: 'drink 5', hojicha: 'drink 4', amazake: 'drink 2'
  };
  F.CATALOG.forEach(function (f) { var m = META[f.id]; if (m) { m = m.split(' '); f.cat = m[0]; f.pop = +m[1]; } });
  var BY_ID = {}; F.CATALOG.forEach(function (f) { BY_ID[f.id] = f; });
  F.food = function (id) { return BY_ID[id]; };

  /* photos: Wikimedia Commons, loaded from upload.wikimedia.org (500 px thumbs) with the SVG tile as the fallback.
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

  /* Trip-specific matches and suggestions reload with the plan. */
  function stopFoods(s) { return (P.picks.stops || {})[s.name]; }
  F.hasMenu = function (s) { return !!stopFoods(s); };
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
    var nv = v === null ? null : a[who][id], d = dirtyAll(); d[who][id] = nv; LS.set('foodDirty', d);
    if (F.onLocal) try { F.onLocal(who, id, nv); } catch (e) {}
  };
  /* jp27.foodDirty = {nic: {id: 0-3|null}, elly: {…}}: this phone's edits the linked phones haven't confirmed yet
     (null = cleared). It survives a reload or a killed app, so an edit made offline, before sync starts, or in the
     700 ms before a send is uploaded on the next launch instead of being overwritten by the server copy. */
  function dirtyAll() { var d = LS.get('foodDirty', null); d = d && typeof d === 'object' ? d : {}; d.nic = d.nic || {}; d.elly = d.elly || {}; return d; }
  F.dirty = function (who) { var m = dirtyAll()[who] || {}, o = {}; Object.keys(m).forEach(function (k) { if (BY_ID[k] && (m[k] === null || typeof m[k] === 'number')) o[k] = m[k]; }); return o; };
  F.clean = function (who, sent) {
    var d = dirtyAll(), m = d[who]; if (!m) return;
    Object.keys(sent || {}).forEach(function (k) { if (k in m && m[k] === sent[k]) delete m[k]; });
    LS.set('foodDirty', d);
  };
  /* after a backup restore: the restored ratings win, so all of them are queued for upload (and sent now if sync runs) */
  F.markRestored = function () {
    var a = all(), d = dirtyAll();
    ['nic', 'elly'].forEach(function (w) { Object.keys(a[w]).forEach(function (k) { if (BY_ID[k] && typeof a[w][k] === 'number') d[w][k] = a[w][k]; }); });
    LS.set('foodDirty', d);
    if (F.onLocal) ['nic', 'elly'].forEach(function (w) { var m = F.dirty(w); Object.keys(m).forEach(function (k) { try { F.onLocal(w, k, m[k]); } catch (e) {} }); });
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
    p.verdict = p.ellyNever ? 'Elly said never' : !p.rated ? '' : s >= 4 ? 'Great match' : s >= 2 ? 'Good match' : s > 0 ? 'Could work' : 'Probably skip';
    p.tone = p.ellyNever || (p.rated && s <= 0) ? 'no' : s >= 4 ? 'great' : s >= 2 ? 'good' : 'meh';
    return p;
  }
  /* The indexed plan excludes moved stops. */
  F.picks = function () {
    var out = [], covered = P.picks.covered || {};
    P.days.forEach(function (d) {
      (P.stops[d] || []).forEach(function (s) {
        var foods = stopFoods(s.stop), menu = T.menus.id(s.stop);
        if (!foods && !menu) return;
        if (!menu && covered[d] && covered[d].meal === 'dinner' && /dinner/i.test(s.stop.time || '')) return;
        var pick = { kind: 'plan', day: d, uid: s.uid, stop: s.stop, name: s.stop.name, foods: foods || [] };
        // A menu without a catalog match has no rating or inferred verdict.
        out.push(foods ? scorePick(pick) : Object.assign(pick, { tone: 'meh', score: 0 }));
      });
    });
    (P.picks.ideas || []).forEach(function (x) {
      (x.days.length ? x.days : [null]).forEach(function (d) {
        if (d !== null && P.days.indexOf(d) < 0) return;
        if (d !== null && covered[d] && ideaMeal(x, d) === covered[d].meal) return;
        out.push(scorePick({ kind: 'idea', day: d, idea: x, name: x.name, foods: x.foods }));
      });
    });
    return out;
  };

  /* ---------------- HTML ---------------- */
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
  function photoHTML(f) {
    var p = F.photo(f.id), icon = T.svgI(f.tint === 't' ? 'cup' : 'food');
    if (!p) return '<div class="fd-pic t-' + f.tint + '" aria-hidden="true">' + icon + '</div>';
    return '<button type="button" class="menu-thumb fd-ph" data-act="dish" aria-expanded="false" aria-label="Photo of ' + esc(f.en) + '">' + icon +
      '<img src="' + esc(p.src) + '" alt="' + esc(f.en) + '" loading="lazy" decoding="async" width="500" height="333" onerror="this.parentNode.disabled=true;this.remove()"></button>';
  }
  /* the licence asks for a credit: one link inside Details, to the file page that names the author and licence */
  function creditHTML(f) {
    var p = F.photo(f.id); if (!p) return '';
    return '<a class="fd-lk" href="' + esc(p.page) + '" target="_blank" rel="noopener">Photo' + (p.lic ? (p.by ? ' · ' + esc(p.by) : '') + ' · ' + esc(p.lic) : ' credit') + '</a>';
  }
  /* one small warning that opens Elly's diet card; the food's own caution sits in Details */
  function usesHTML(u) {
    if (!u || !u.length) return '';
    var seen = {}, list = u.filter(function (x) { var k = x.name; if (seen[k]) return false; seen[k] = 1; return true; });
    return list.map(function (x) { return '<a class="fd-lk" href="#d' + x.day + '" data-jump="' + x.uid + '">' + esc(x.name) + ' <span class="muted">Jan ' + x.day + '</span></a>'; }).join('');
  }
  function cardMoreHTML(f, uses) {
    var h = (f.note ? '<p class="fd-risk r' + f.r + (f.r === 2 ? ' vt-warning" data-risk="diet' : '') + '">' + esc(f.note) + '</p>' : '') + usesHTML(uses) + creditHTML(f);
    return h ? '<details class="fd-more"><summary>Details</summary><div class="fd-more-b">' + h + '</div></details>' : '';
  }
  function cardHTML(f, who, uses) {
    var v = F.get(who, f.id);
    return '<article class="fd-card' + (v === null ? '' : ' is-rated') + '" id="food-' + f.id + '">' +
      '<div class="fd-top">' + photoHTML(f) +
      '<div class="fd-txt"><h3 class="fd-n">' + esc(f.en) + ' <span class="fd-ja" lang="ja">' + esc(f.ja) + '</span></h3><p class="fd-d">' + esc(f.d) + '</p>' + V.ellyMark(f.r === 2 ? 'no' : f.r === 1 ? 'ask' : '', f.en, f.note) + '</div></div>' +
      '<div class="fd-state"><span class="fd-v">' + (v === null ? 'Not rated' : F.STOPS[v]) + '</span><button type="button" class="fd-clear" data-act="foodclear" data-food="' + f.id + '"' + (v === null ? ' hidden' : '') + '>Clear</button></div>' +
      sliderHTML(f, who, v) + cardMoreHTML(f, uses) + '</article>';
  }
  F.progressText = function (who) { return F.count(who) + '/' + F.CATALOG.length + ' rated'; };
  /* ---------------- Rate list controls: sort, show, type, search (jp27.foodView = {sort, show, cat, psort, pshow}) ---------------- */
  F.SORTS = [['common', 'Most common'], ['az', 'A–Z'], ['type', 'By type'], ['plan', 'On our plan'], ['elly', 'Easiest for Elly']];
  F.SHOWS = [['all', 'All foods'], ['unrated', 'Not rated yet'], ['rated', 'Rated'], ['liked', 'Liked (would try or love)'], ['plan', 'On our plan'], ['ellyok', 'Fewer concerns · still ask']];
  F.PSORTS = [['day', 'By day'], ['best', 'Best match first']];
  F.PSHOWS = [['all', 'Everything'], ['plan', 'Plan stops only'], ['idea', 'Ideas only'], ['good', 'Hide skips']];
  function pick(list, v, d) { return list.some(function (o) { return o[0] === v; }) ? v : d; }
  F.view = function () {
    var v = LS.get('foodView', null); v = v && typeof v === 'object' ? v : {};
    var cat = F.CATS.some(function (c) { return c[0] === v.cat; }) ? v.cat : '';
    return { sort: pick(F.SORTS, v.sort, 'common'), show: pick(F.SHOWS, v.show, 'all'), cat: cat, psort: pick(F.PSORTS, v.psort, 'day'), pshow: pick(F.PSHOWS, v.pshow, 'all') };
  };
  F.setView = function (k, val) { var v = F.view(); v[k] = val; LS.set('foodView', v); };
  F.q = ''; // search text: this visit only, never saved
  /* foodId → the plan's stops that serve it (moved-away copies skipped), for the card's "On the plan" line */
  function planUses() {
    var m = {};
    P.days.forEach(function (d) {
      (P.stops[d] || []).forEach(function (s) {
        var foods = stopFoods(s.stop); if (!foods || /moved/i.test((s.stop.status || {}).text || '')) return;
        foods.forEach(function (id) { (m[id] = m[id] || []).push({ day: d, uid: s.uid, name: s.stop.name }); });
      });
    });
    return m;
  }
  function fold(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''); }
  function matches(f, q) { return !q || fold(f.en + ' ' + f.ja + ' ' + f.d + ' ' + f.id + (/prawn|shrimp|ebi/i.test(f.en + f.d + f.id) ? ' shrimp prawn ebi' : '')).indexOf(q) >= 0; }
  /* the catalog as the controls ask for it: [{cat|null, foods: […]}] */
  F.listed = function (who) {
    var v = F.view(), uses = planUses(), q = fold(F.q.trim());
    var list = F.CATALOG.filter(function (f) {
      if (v.cat && f.cat !== v.cat) return false;
      if (!matches(f, q)) return false;
      var r = F.get(who, f.id);
      switch (v.show) {
        case 'unrated': return r === null;
        case 'rated': return r !== null;
        case 'liked': return r !== null && r >= 2;
        case 'plan': return !!uses[f.id];
        case 'ellyok': return f.r === 0;
      }
      return true;
    });
    var az = function (a, b) { return a.en.localeCompare(b.en); };
    var common = function (a, b) { return b.pop - a.pop || az(a, b); };
    var cmp = { az: az, common: common, type: common,
      plan: function (a, b) { return (uses[b.id] ? uses[b.id].length : 0) - (uses[a.id] ? uses[a.id].length : 0) || common(a, b); },
      elly: function (a, b) { var ea = F.get('elly', a.id), eb = F.get('elly', b.id); return a.r - b.r || (eb === null ? -1 : eb) - (ea === null ? -1 : ea) || common(a, b); } }[v.sort];
    list.sort(cmp);
    if (v.sort !== 'type') return { groups: [{ cat: null, foods: list }], uses: uses, n: list.length };
    return { groups: F.CATS.map(function (c) { return { cat: c, foods: list.filter(function (f) { return f.cat === c[0]; }) }; }).filter(function (g) { return g.foods.length; }), uses: uses, n: list.length };
  };
  function selectHTML(key, label, opts, val) {
    return '<label class="fd-sel"><span>' + label + '</span><select data-foodpref="' + key + '" aria-label="' + esc(label) + '">' + opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select></label>';
  }
  function toolsHTML() {
    var v = F.view(), counts = {};
    F.CATALOG.forEach(function (f) { counts[f.cat] = (counts[f.cat] || 0) + 1; });
    return '<div class="fd-tools">' +
      '<label class="fd-q"><span class="sr">Search foods</span><input type="search" data-foodq enterkeyhint="search" autocomplete="off" placeholder="Search in English or 日本語" value="' + esc(F.q) + '"></label>' +
      '<div class="fd-sels">' + selectHTML('sort', 'Sort', F.SORTS, v.sort) + selectHTML('show', 'Show', F.SHOWS, v.show) + '</div>' +
      '<div class="fd-cats" role="group" aria-label="Type of food"><button type="button" data-act="foodcat" data-cat="" aria-pressed="' + !v.cat + '">All</button>' +
      F.CATS.map(function (c) { return '<button type="button" data-act="foodcat" data-cat="' + c[0] + '" aria-pressed="' + (v.cat === c[0]) + '">' + esc(c[1]) + ' <span class="muted">' + counts[c[0]] + '</span></button>'; }).join('') +
      '</div></div>';
  }
  /* the cards only: app.js redraws just this on each keystroke, so the search box keeps focus */
  F.listHTML = function () {
    var who = F.rater(), L = F.listed(who), v = F.view();
    var filtered = L.n !== F.CATALOG.length;
    var h = filtered ? '<p class="fd-count fine" aria-live="polite">' + L.n + ' of ' + F.CATALOG.length +
      ' foods · <button type="button" class="linkish" data-act="foodreset">Show all</button></p>' : '';
    if (!L.n) return h + '<p class="fd-empty">' + (v.show === 'unrated' && !F.q && !v.cat ? 'All foods rated.' : 'No foods match.') + '</p>';
    L.groups.forEach(function (g) {
      if (g.cat) h += '<h2 class="p-h fd-gh">' + esc(g.cat[1]) + ' <span class="muted">' + g.foods.length + '</span></h2>';
      h += '<div class="fd-list">' + g.foods.map(function (f) { return cardHTML(f, who, L.uses[f.id]); }).join('') + '</div>';
    });
    return h;
  };
  function rateHTML(who) {
    var n = F.count(who);
    return '<div class="fd-prog" aria-live="polite"><span class="fd-prog-t">' + F.progressText(who) + '</span><span class="fd-bar" aria-hidden="true"><span style="width:' + Math.round(100 * n / F.CATALOG.length) + '%"></span></span></div>' +
      toolsHTML() + '<h2 class="sr">Foods to rate</h2><div id="fd-results">' + F.listHTML() + '</div>';
  }
  function chipsHTML(foods) {
    return '<ul class="fd-chips">' + foods.map(function (id) {
      var f = BY_ID[id], e = F.get('elly', id), n = F.get('nic', id);
      return '<li><span class="fd-cn">' + esc(f.en) + '</span><span class="fd-cr"><span class="who-e">E</span> ' + (e === null ? '–' : F.STOPS[e]) + ' · <span class="who-n">N</span> ' + (n === null ? '–' : F.STOPS[n]) + '</span></li>';
    }).join('') + '</ul>';
  }
  /* compact rating of a pick's main food: E♥ N✓ (the words are in the aria-label and in Details) */
  var GLYPH = ['✕', '?', '✓', '♥'];
  function rateLine(id) {
    var f = BY_ID[id], e = F.get('elly', id), n = F.get('nic', id);
    var lab = 'Elly: ' + (e === null ? 'not rated' : F.STOPS[e]) + ' · Nic: ' + (n === null ? 'not rated' : F.STOPS[n]);
    if (e === null && n === null) return '<p class="fd-rl"><span class="fd-rf">' + esc(f.en) + '</span></p>';
    return '<p class="fd-rl"><span class="fd-rf">' + esc(f.en) + '</span><span class="fd-rg" role="img" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' +
      '<span class="who-e">E</span><b class="g' + (e === null ? 'x' : e) + '">' + (e === null ? '–' : GLYPH[e]) + '</b>' +
      '<span class="who-n">N</span><b class="g' + (n === null ? 'x' : n) + '">' + (n === null ? '–' : GLYPH[n]) + '</b></span></p>';
  }
  /* one warning on the face (opens the diet card); the idea's ask and each food's caution are in Details */
  function cautionLine(p) {
    if (p.stop) return V.dietChip(p.stop);
    return p.idea.elly ? V.ellyMark(p.idea.elly, p.name, p.idea.ask) : '';
  }
  function moreHTML(p) {
    var h = '', x = p.idea;
    if (p.kind === 'plan') h += (p.stop.typeLabel || p.stop.action ? '<p class="fd-pk-s">' + esc(p.stop.typeLabel || '') + (p.stop.action ? ' · ' + esc(p.stop.action) : '') + '</p>' : '');
    else {
      h += '<p class="fd-pk-s">' + esc(x.d) + '</p>';
      if (x.ask) h += '<p class="fd-risk r1">' + esc(x.ask) + '</p>';
      if (x.hours) h += '<p class="fd-kv"><b>Hours</b> ' + esc(x.hours) + '</p>';
      if (x.book) h += '<p class="fd-kv"><b>Booking</b> ' + (x.bookUrl ? '<a href="' + esc(x.bookUrl) + '" target="_blank" rel="noopener">' + esc(x.book) + '</a>' : esc(x.book)) + '</p>';
      if (x.url) h += '<p class="fd-kv"><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.urlLabel || 'Michelin Guide page') + '</a></p>';
      if (x.checked) h += '<p class="fd-kv"><b>Menu checked</b> ' + esc(x.checked) + '</p>';
    }
    h += chipsHTML(p.foods);
    var risky = p.foods.map(function (id) { return BY_ID[id]; }).filter(function (f) { return f.r && f.note; });
    if (risky.length) h += '<ul class="fd-notes">' + risky.map(function (f) { return '<li><b>' + esc(f.en) + ':</b> ' + esc(f.note) + '</li>'; }).join('') + '</ul>';
    if (p.kind === 'plan' && R.hasOwnDiet(p.stop)) h += '<p class="fd-risk">' + esc(R.dietText(p.stop)) + '</p>';
    return '<details class="fd-more"><summary>Details</summary><div class="fd-more-b">' + h + '</div></details>';
  }
  function pickHTML(p, withDay) {
    var x = p.idea, sub, name;
    if (p.kind === 'plan') {
      name = '<a class="fd-pk-n" href="#d' + p.day + '" data-jump="' + p.uid + '">' + esc(p.name) + '</a>';
      sub = (p.stop.time || '').replace(/^\s*[—–-]\s*$/, '') || p.stop.typeLabel || '';
    } else {
      name = '<p class="fd-pk-n">' + esc(p.name) + '</p>';
      var meal = p.day === null ? '' : ideaMeal(x, p.day);
      sub = x.where + (meal ? ' · ' + meal : '');
    }
    if (withDay) sub = (p.day ? P.dayLabel(P.day(p.day)) : 'Any day') + (sub ? ' · ' + sub : '');
    var badges = p.kind === 'idea' ? '<span class="fd-badges"><span class="fd-idea">Not in plan</span>' + (x.bib ? '<span class="fd-bib">Bib Gourmand</span>' : '') + '</span>' : '';
    return '<div class="fd-pk tone-' + p.tone + '"><div class="fd-pk-h"><div class="fd-pk-m">' + badges + name + (sub ? '<p class="fd-pk-s">' + esc(sub) + '</p>' : '') + '</div>' +
      (p.verdict ? '<span class="fd-verdict">' + esc(p.verdict) + '</span>' : '') + '</div>' +
      (p.foods.length ? rateLine(p.foods[0]) + cautionLine(p) : V.dietChip(p.stop)) +
      T.menus.button(p.stop) + moreHTML(p) + '</div>';
  }
  /* the booking that covers a day's meal, as one row linking to the stop */
  function coveredHTML(d) {
    var c = (P.picks.covered || {})[d]; if (!c) return '';
    var s = (P.stops[d] || []).filter(function (x) { return x.stop.name === c.stop; })[0]; if (!s) return '';
    return '<a class="fd-cov" href="#d' + d + '" data-jump="' + s.uid + '"><span>' + (c.meal === 'dinner' ? 'Dinner' : 'Lunch') + ': ' +
      esc(s.stop.name) + (s.stop.time ? ' · ' + esc(s.stop.time) : '') + '</span><span aria-hidden="true">›</span></a>';
  }
  function picksHTML() {
    var v = F.view(), all = F.picks(), rated = F.count('elly') + F.count('nic');
    var ps = all.filter(function (p) { return v.pshow === 'plan' ? p.kind === 'plan' : v.pshow === 'idea' ? p.kind === 'idea' : v.pshow === 'good' ? p.tone !== 'no' : true; });
    var h = '<div class="fd-tools"><div class="fd-sels">' + selectHTML('psort', 'Order', F.PSORTS, v.psort) + selectHTML('pshow', 'Show', F.PSHOWS, v.pshow) + '</div></div>';
    h += rated ? '<p class="fine fd-legend">♥ love · ✓ would try · ? maybe · ✕ never' + (ps.length !== all.length ? ' · showing ' + ps.length + ' of ' + all.length : '') + '</p>' : '';
    var byScore = function (a, b) { return b.score - a.score; };
    if (v.psort === 'best') {
      if (!ps.length) return h + '<p class="fd-empty">No matching picks.</p>';
      return h + '<section class="fd-day">' + ps.slice().sort(byScore).map(function (p) { return pickHTML(p, true); }).join('') + '</section>';
    }
    var best = ps.filter(function (p) { return p.rated && p.score > 0; }).sort(byScore).slice(0, 4);
    if (best.length) h += '<section class="fd-best"><h2 class="p-h">Best bets</h2><ol>' + best.map(function (p) {
      var where = p.day ? P.dayLabel(P.day(p.day)) : 'Any day';
      return '<li>' + (p.kind === 'plan' ? '<a href="#d' + p.day + '" data-jump="' + p.uid + '">' + esc(p.name) + '</a>' : esc(p.name) + ' <span class="fd-idea">idea</span>') + ' <span class="muted">· ' + esc(where) + '</span></li>';
    }).join('') + '</ol></section>';
    var days = P.days.concat([null]);
    days.forEach(function (d) {
      var list = ps.filter(function (p) { return p.day === d; }).sort(byScore);
      var notes = P.picks.notes || {};
      var extra = (d !== null && notes[d] ? '<p class="fine fd-dn">' + esc(notes[d]) + '</p>' : '') + (d !== null ? coveredHTML(d) : '');
      if (!list.length && !extra) return;
      h += '<section class="fd-day"><h2 class="p-h">' + (d === null ? 'Any day' : '<a href="#d' + d + '">' + esc(P.dayLabel(P.day(d))) + '</a> <span class="muted">' + esc(P.day(d).title) + '</span>') + '</h2>' + extra + list.map(function (p) { return pickHTML(p); }).join('') + '</section>';
    });
    return h;
  }
  F.html = function () {
    var who = F.rater(), tab = F.tab === 'picks' ? 'picks' : 'rate';
    return '<header class="p-hero"><h1 class="p-title">Food</h1></header>' +
      '<div class="fd-ctl"><div class="party-f fd-tabs" role="group" aria-label="Show"><button type="button" data-act="foodtab" data-tab="rate" aria-pressed="' + (tab === 'rate') + '">Rate</button><button type="button" data-act="foodtab" data-tab="picks" aria-pressed="' + (tab === 'picks') + '">Picks</button></div>' +
      (tab === 'rate' ? '<div class="fd-as"><span class="fd-as-l">Rating as</span>' + personSwitch(who) + '</div>' : '') + '</div>' +
      (tab === 'rate' && P.display.foodNotes ? '<details class="fd-more"><summary>Elly’s food preferences</summary><ul>' +
        P.display.foodNotes.map(function (note) { return '<li>' + esc(note) + '</li>'; }).join('') + '</ul></details>' : '') +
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
