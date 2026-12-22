/* App configuration. Plain script, loaded before app.js. */
window.APP_CONFIG = {
  title: 'Japan 2027 · Nic & Elly',

  /* Outbound flight (pre-trip countdown). */
  departure: { iso: '2027-01-08T12:45:00-08:00', label: 'the flight to Japan', when: 'Fri 8 Jan · 12:45 PM at LAX' },
  /* Trip is done after the return flight. */
  tripEnd: '2027-01-21T18:15:00+09:00',

  /* Weather (Open-Meteo, no key). Auto-fetch only from this many days before the trip; otherwise on tap. */
  weatherAutoDaysBefore: 14,

  /* Leave-by estimate (straight-line distance; deliberately conservative). */
  leaveBy: { walkKmh: 4.5, walkMaxKm: 1.2, transitKmh: 20, transitBufferMin: 10, extraBufferMin: 10 },
  notifyLeadMin: 30, /* default heads-up; each phone can change it in Trip alerts */

  /* LIVE TIME BUDGET (js/budget.js). Estimates, NOT planner text: draft defaults written 7 Dec 2026 for Nic to adjust.
     stay     — minutes at a stop, "day|exact stop name". Used before the planner's own time range or "About 2 hours".
                0 = a back-to-back alternative (the other dinner pick) or something that takes no time of its own.
     stayByType — fallback by the stop's type label / name (first match wins); stayDefault when nothing matches.
     travel   — minutes INTO a stop from the stop before it, door to door, from Google Maps (7 Dec 2026, same weekday in
                December, at the planned hour) with the mode picked in the transport report: [minutes, 'taxi'|'train'|'walk'].
     optional — optional stops: extra = minutes added vs skipping it (detour + visit); skipAfter = don't start it after this.
     Protected sit-down meals (data/overrides.json mealBlocks, Nic, 8 Dec 2026) bring their own minutes; those win over
     stay here. Travel marked "est." below is an app estimate (straight-line / planner walk), not a Google Maps figure. */
  budget: {
    bufferMin: 5,
    stayDefault: 30,
    stayByType: [['coffee|café|cafe|bakery|tea', 30], ['restaurant|dinner|lunch|ramen|tonkatsu|yakitori|okonomiyaki|taco', 60],
      ['museum|observation|deck|tower|shrine|temple|valley', 60], ['market', 60], ['workshop|salon|spa', 90], ['store|shop|dealer|boutique|mall', 30]],
    stay: {
      '10|uba COFFEE': 45, '10|JINS Shinjuku': 40, '10|ASICS FLAGSHIP SHINJUKU': 40, '10|Hiroki Kikuchi · bespoke workshop': 90,
      '10|Nakano Broadway': 80, '10|Daily Chiko': 15, '10|Animate Ikebukuro': 30, '10|Din Tai Fung Ikebukuro (Tobu 13F)': 90,
      '10|L.H.P Ikebukuro PARCO': 20, '10|かつ丼 吉兵衛 Yoshibei': 45, '10|Sunshine City restaurant floors': 0,
      '11|Daruma Jeans': 60, '11|BEAMS Harajuku': 45, '11|SNOOPY TOWN Solamachi': 30, '11|CAPPINESS Oshiage': 35,
      '12|ASSORT Tokyo': 150, '12|Head spa · ASSORT': 0, '12|Koffee Mameya': 20, '12|STRASBURGO Minami-Aoyama': 30,
      '12|HOUSEKIHIROBA': 30, '12|WATCHNIAN Shibuya': 20, '12|Tokyo Brand by ALAMODE': 30, '12|Shibuya PARCO 6F': 40,
      '12|Nepenthes Tokyo': 30, '12|LOOPWHEELER': 30, '12|Uniqlo Shinjuku West Exit': 30,
      '12|Brandy Melville': 45, '12|Kiddy Land · SNOOPY TOWN B1F': 45, '12|@cosme TOKYO': 60,
      '13|Gotokuji': 30, '13|Snoopy Museum Tokyo': 75, '13|Snoopy workshop · mascot tag': 30, '13|BROWN’S STORE': 20,
      '13|PEANUTS Cafe': 60, '13|Shibuya Sky': 60, '13|mipig cafe Harajuku': 30, '13|Daruma Jeans · collect': 10, '13|Tacos 3Hermanos': 60,
      '14|teamLab Borderless': 120, '14|Tsukiji Outer Market': 75, '14|Manicure or short spa': 60, '14|Tokyo Tower': 80, '14|Drinks with Tyler': 120, '14|Pack tonight': 0,
      '15|Yoshiike Ryokan': 15, '15|Dinner out, then rest': 0,
      '16|Owakudani': 45, '16|Bakery & Table Hakone': 60, '16|Hakone Shrine': 40,
      '17|Ippodo Tea · Kyoto Main Store': 30, '17|Teramachi & Shinkyogoku': 45, '17|2/8b Kyoto Sanjo': 20, '17|Pontocho': 90,
      '18|Fushimi Inari': 150, '18|Nishiki Market': 60, '18|SNOOPY Chaya · Kyoto Nishiki': 20, '18|glänta Ninenzaka': 120,
      '18|Kiyomizu-dera': 60, '18|Kiyomizu-yaki pottery': 20,
      '19|Arashiyama Bamboo Grove': 40, '19|Kimono Forest': 15, '19|% Arabica Arashiyama': 30, '19|SNOOPY Chocolat · Kyoto Arashiyama': 15,
      '19|Ekiben at Kyoto Station': 0, '19|GENERAL STORE RAILYARD Akihabara': 25, '19|KITTE Marunouchi': 45, '19|Hotel GrandBach Tokyo Ginza': 20, '19|88 Pachipachi · Yurakucho main shop': 75,
      '20|GINZA RASIN · Chuo-dori': 25, '20|GINZA RASIN · Main Store': 45, '20|Chiikawa Bakery': 30, '20|Uniqlo Ginza': 40,
      '20|HINOYA Honten · Ueno': 45, '20|Pack and weigh everything': 0,
      '21|Hekkelun': 45, '21|OZEKI · AKARI gallery': 30, '21|EDOYA': 20
    },
    travel: {
      '10|JINS Shinjuku': [13, 'train'], '10|Hiroki Kikuchi · bespoke workshop': [38, 'train'], '10|Nakano Broadway': [45, 'train'],
      '10|Din Tai Fung Ikebukuro (Tobu 13F)': [29, 'train'] /* est.: the Nakano → Ikebukuro figure, was Animate's (optional since 15 Dec) */,
      '11|Sit-down lunch · Solamachi restaurant floors': [55, 'train'] /* the 7 Dec Harajuku → Solamachi figure, was SNOOPY TOWN's */,
      '11|SNOOPY TOWN Solamachi': [3, 'walk'] /* est.: planner's 3 min walk, now from CAPPINESS */,
      '14|Elly’s pedicure · Hudson Studio': [20, 'walk'] /* est.: OSM foot route from Azabudai Hills, 1.5 km */,
      '12|Sit-down lunch · Aoyama (Elly + Madi)': [5, 'walk'] /* est.: a place near the salon */, '12|Brandy Melville': [10, 'walk'] /* est.: Aoyama → east Harajuku, ~0.5 km */,
      '12|HOUSEKIHIROBA': [11, 'train'], '12|LOOPWHEELER': [16, 'walk'], '12|Uniqlo Shinjuku West Exit': [17, 'train'],
      '13|Snoopy Museum Tokyo': [64, 'train'], '13|Shibuya Sky': [44, 'train'], '13|mipig cafe Harajuku': [9, 'train'],
      '14|Tsukiji Outer Market': [22, 'train'], '14|Pokémon Café': [22, 'train'], '14|Tokyo Tower': [21, 'taxi'],
      '16|Owakudani': [100, 'train'] /* est.: from Renoir at Hakone-Yumoto (breakfast, 8 Dec); planner 55–70 + 30–45 min with waits */,
      '17|Odawara → Kyoto': [10, 'walk'] /* est.: Starbucks → through the Shinkansen gates (planner: allow 10+ min) */,
      '17|Ippodo Tea · Kyoto Main Store': [22, 'train'], '17|Fufu Kyoto': [14, 'taxi'],
      '18|Nishiki Market': [27, 'train'], '18|glänta Ninenzaka': [110, 'taxi'] /* cab to Fufu, ~1 h 15 room break, cab on */, '18|Kaiseki at Fufu Kyoto': [18, 'taxi'],
      '19|GENERAL STORE RAILYARD Akihabara': [12, 'train'] /* est.: Shinkansen platform → JR, 2 stops (~4 min), Showa-dori exit */,
      '19|KITTE Marunouchi': [12, 'train'] /* est.: the same trip back, Marunouchi South exit */,
      '19|Hotel GrandBach Tokyo Ginza': [14, 'taxi'],
      '20|GINZA RASIN · Chuo-dori': [5, 'walk'] /* est.: from Café Tricolore, ~360 m */,
      '20|Chiikawa Bakery': [25, 'train'], '20|Uniqlo Ginza': [35, 'train'] /* est.: the Ginza Six figure + the planner's 2 min walk (Ginza Six optional since 15 Dec) */, '20|HINOYA Honten · Ueno': [20, 'train'],
      '20|Ramen Kamo to Negi · Okachimachi': [4, 'walk'] /* est.: ~200 m from HINOYA */,
      '21|OZEKI · AKARI gallery': [25, 'train']
    },
    optional: {
      '9|Metropolitan Gov’t Building': { extra: 45, skipAfter: '9:00 PM', note: 'last entry 9:30 PM' },
      '9|Omoide Yokocho': { extra: 45, skipAfter: '11:00 PM' }, '9|Toritetsu · Nishi-Shinjuku': { extra: 60, skipAfter: '11:00 PM' },
      '10|Quark LAB Nakano': { extra: 15, skipAfter: '4:45 PM' }, '10|Jack Road': { extra: 15, skipAfter: '4:45 PM' }, '10|かめ吉 Kame-Kichi': { extra: 15, skipAfter: '4:45 PM' },
      '10|Animate Ikebukuro': { extra: 20, skipAfter: '5:50 PM' }, '10|SNOOPY TOWN Ikebukuro': { extra: 10, skipAfter: '6:00 PM', note: 'leave Sunshine City by 6:10 PM' },
      '11|BEAMS PLUS Harajuku': { extra: 15, skipAfter: '1:30 PM' }, '11|BEAMS T Harajuku': { extra: 15, skipAfter: '1:30 PM' },
      '11|MIZUNO TOKYO': { extra: 46, skipAfter: '12:45 PM', note: 'CAPPINESS 3:45 PM is fixed' }, '11|Dill Pickle Club': { extra: 38, skipAfter: '1:30 PM' },
      '11|Curious George Kitchen': { extra: 60, skipAfter: '8:30 PM', note: 'last order 9:00 PM' },
      '12|NUBIAN · Shibuya PARCO 3F': { extra: 20, skipAfter: '5:30 PM' },
      '13|PHILOCOFFEA Omotesando': { extra: 48, skipAfter: '2:00 PM', note: 'Shibuya Sky meet 3:45 PM' },
      '13|#C-pla Takeshita': { extra: 15, skipAfter: '8:45 PM' }, '13|Takeshita Street crêpes': { extra: 15, skipAfter: '9:30 PM' },
      '14|FAMIMA PARK AZABUDAI': { extra: 64, skipAfter: '1:00 PM', note: 'Pokémon Café 5:10 PM is fixed' },
      '16|Amazake Chaya': { extra: 22, skipAfter: '4:15 PM', note: 'last order 5:00, last K bus 5:10 PM' },
      '17|JAPAN EDITION': { extra: 15, skipAfter: '7:30 PM' }, '17|KAPITAL K.K-POPPO': { extra: 15, skipAfter: '7:30 PM' },
      '17|IKEUCHI ORGANIC': { extra: 15, skipAfter: '6:45 PM' }, '17|LOFTMAN B.D KYOTO': { extra: 20, skipAfter: '7:30 PM', note: 'call first' },
      '17|THE REAL McCOY’S KYOTO': { extra: 20, skipAfter: '7:30 PM' }, '17|OAO HAUS KYOTO': { extra: 45, skipAfter: '6:30 PM' },
      '17|Katsukura Sanjo Honten': { extra: 10, skipAfter: '8:15 PM', note: 'last order 8:30 PM' },
      '18|Pokémon Center Kyoto': { extra: 20, skipAfter: '10:15 AM' },
      '20|Ginza Six': { extra: 20, skipAfter: '5:30 PM' }, '20|Mitsukoshi Ginza': { extra: 15, skipAfter: '6:00 PM' }, '20|Other 4-chome dealers': { extra: 45, skipAfter: '5:00 PM' },
      '20|Muji Ginza': { extra: 15, skipAfter: '6:15 PM' }, '20|Itoya': { extra: 20, skipAfter: '6:25 PM', note: 'leave for HINOYA by 6:45 PM' },
      '21|Tokyo Station Character Street': { extra: 44, skipAfter: '11:15 AM', note: 'replaces EDOYA; 1:10 PM train is fixed' }
    }
  },

  /* Where the itinerary comes from.
     'static'    — data/*.json on the site (public: anyone with the URL can read them).
     'firestore' — APP-SHELL MODE: the public site ships no itinerary; js/live.js loads it from Firestore
                   after this phone is linked (needs backend.loadTrip(); see NOTES.md). Build with
                   `python3 tools/build.py --shell` so dist/ has no data/trip.json. */
  dataSource: 'firestore',

  /* OPTIONAL PASSCODE GATE — OFF by default.
     ⚠ Client-side only. This is NOT security: anyone can read the data files
     directly or bypass this check in devtools. It only keeps casual visitors
     (someone who stumbles on the URL) from browsing the plan.
     To enable: set enabled:true and put the SHA-256 hex of your passcode in sha256
     (e.g. `printf %s 'mycode' | sha256sum`). */
  passcode: { enabled: false, sha256: '' }
};
