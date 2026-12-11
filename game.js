/* Dino-Grabung: Ebene für Ebene tiefer graben, Knochen säubern, Dinos zusammensetzen, im Park Münzen verdienen. */
(function () {
  'use strict';

  // ---------- Daten ----------
  var PROFILE_KEY = 'dino-grabung-profile', PROFILES = 3, PROFILE = 0;
  try { PROFILE = Math.max(0, Math.min(PROFILES - 1, +localStorage.getItem(PROFILE_KEY) || 0)); } catch (e) { /* privat */ }
  function profileKey(n) { return n ? 'dino-grabung-v1-p' + n : 'dino-grabung-v1'; }
  var SAVE_KEY = profileKey(PROFILE);
  var COLLECTION_URL = 'https://bzjrdt2rzb-maker.github.io/Nr5-spielesammlung/';
  var COLS = 6, ROWS = 6;
  var PEN_CAP_SECONDS = 600;     // so lange sammelt ein Gehege höchstens
  var PARK_MAX = 10;            // so viele Tiere passen höchstens in den Park eines Fundorts
  var METERS_PER_LAYER = 2;

  // ---------- Dino-Arten: 6 Fundorte x 6 Arten, drei Seltenheitsstufen ----------
  var RARITY = [{ name: 'Häufig', w: 20, mult: 1, col: '#cbd5e1' }, { name: 'Selten', w: 15, mult: 4, col: '#60a5fa' }, { name: 'Legendär', w: 10, mult: 15, col: '#fbbf24' }];
  var TPL_BASE = { raptor: 1, stego: 3, trice: 6, trex: 15, brachio: 30 };
  var INCOME_SCALE = 0.6; // Park-Einkommen insgesamt etwas gedrosselt
  var SITE_MULT = { sand: 1, canyon: 4, jungle: 15, volcano: 50, ice: 150, crystal: 500 };
  var SITE_HUE = { sand: [36, 42], canyon: [14, 48], jungle: [95, 30], volcano: [12, 12], ice: [205, 24], crystal: [275, 24] };
  var DINO_LIST = {
    sand:    [['Oviraptor', 'raptor', 0], ['Wuerhosaurus', 'stego', 0], ['Protoceratops', 'trice', 0], ['Tarbosaurus', 'trex', 1], ['Mamenchisaurus', 'brachio', 1], ['Utahraptor', 'raptor', 2]],
    canyon:  [['Coelophysis', 'raptor', 0], ['Hesperosaurus', 'stego', 0], ['Styracosaurus', 'trice', 0], ['Allosaurus', 'trex', 1], ['Diplodocus', 'brachio', 1], ['Stegosaurus', 'stego', 2]],
    jungle:  [['Microraptor', 'raptor', 0], ['Huayangosaurus', 'stego', 0], ['Centrosaurus', 'trice', 0], ['Spinosaurus', 'trex', 1], ['Apatosaurus', 'brachio', 1], ['Triceratops', 'trice', 2]],
    volcano: [['Dilophosaurus', 'raptor', 0], ['Tuojiangosaurus', 'stego', 0], ['Chasmosaurus', 'trice', 0], ['Carnotaurus', 'trex', 1], ['Camarasaurus', 'brachio', 1], ['Tyrannosaurus', 'trex', 2]],
    ice:     [['Troodon', 'raptor', 0], ['Miragaia', 'stego', 0], ['Pachyrhinosaurus', 'trice', 0], ['Cryolophosaurus', 'trex', 1], ['Giraffatitan', 'brachio', 1], ['Argentinosaurus', 'brachio', 2]],
    crystal: [['Compsognathus', 'raptor', 0], ['Kentrosaurus', 'stego', 0], ['Kosmoceratops', 'trice', 0], ['Giganotosaurus', 'trex', 1], ['Brachiosaurus', 'brachio', 1], ['Velociraptor', 'raptor', 2]]
  };
  var SPECIES = {}, ORDER = [];
  (function () {
    var hsl = function (h, sat, l) { return 'hsl(' + Math.round(((h % 360) + 360) % 360) + ', ' + Math.max(0, Math.min(100, sat)) + '%, ' + l + '%)'; };
    Object.keys(DINO_LIST).forEach(function (site, si) {
      DINO_LIST[site].forEach(function (d, i) {
        var id = site + (i + 1), h = (si * 61 + i * 53 + 18) % 360, nh = SITE_HUE[site][0] + (i - 2.5) * 7, ns = SITE_HUE[site][1];
        SPECIES[id] = {
          id: id, name: d[0], short: d[0], tpl: d[1], rarity: d[2], site: site,
          income: Math.round(TPL_BASE[d[1]] * SITE_MULT[site] * RARITY[d[2]].mult * 10) / 10,
          c: RARITY[d[2]].col, a: [hsl(h, 95, 80), hsl(h, 88, 58), hsl(h, 75, 32)], belly: hsl(h, 100, 94), acc: hsl(h + 150, 85, 55), spot: hsl(h + 180, 85, 58),
          frill: hsl(h + 60, 95, 66), hair: [hsl(h + 200, 90, 66), hsl(h + 240, 80, 46)],
          n: { a: [hsl(nh, ns, 64), hsl(nh, ns, 44), hsl(nh, ns + 5, 22)], belly: hsl(nh, ns - 10, 84), acc: d[2] === 2 ? '#c8961e' : hsl(nh + 20, ns, 30), spot: hsl(nh - 10, ns, 34), frill: hsl(nh + 12, ns + 5, 54) }
        };
        ORDER.push(id);
      });
    });
  })();
  // Sonderfarben: ganzes Skelett in dieser Farbe = Geld-Multiplikator
  var VARS = { n: { name: 'Normal', mult: 1 }, s: { name: 'Silber', mult: 1.5 }, g: { name: 'Gold', mult: 3 }, r: { name: 'Regenbogen', mult: 5 } };
  var VAR_KEYS = ['n', 's', 'g', 'r'];
  function bkey(sp, v) { return v && v !== 'n' ? sp + '|' + v : sp; }
  function bsp(k) { return String(k).split('|')[0]; }
  function bvar(k) { return String(k).split('|')[1] || 'n'; }
  function spec(k) { return SPECIES[bsp(k)]; }
  function skel(k) { return SKEL[spec(k).tpl]; }
  function dinoName(k) { var v = bvar(k); return (v !== 'n' ? VARS[v].name + '-' : '') + spec(k).name; }
  function setDone(site) { return ORDER.every(function (id) { return SPECIES[id].site !== site || VAR_KEYS.some(function (v) { return state.album[bkey(id, v)]; }); }); }
  var SET_BONUS = 1.5;
  function dinoIncome(k) { return spec(k).income * INCOME_SCALE * VARS[bvar(k)].mult * (state && setDone(spec(k).site) ? SET_BONUS : 1); }
  function rollVar() { var m = (1 + 0.5 * ((state && state.up.luck) || 0)) * (state ? luckEvent() : 1), r = Math.random(); return r < 0.02 * m ? 'r' : r < 0.07 * m ? 'g' : r < 0.19 * m ? 's' : 'n'; }
  var OLD_SPECIES = { raptor: 'sand1', stego: 'sand2', trice: 'canyon3', trex: 'volcano4', brachio: 'volcano5' };

  // ---------- Echte Skelettteile ----------
  // Grundformen (Koordinaten wie die Dino-Zeichnung): S = Fläche, H = Loch, B = Röhrenknochen, V = Wirbelkette, R = Rippe/Bogen
  function ribs(x0, x1, step, top, bot) {
    var d = '';
    for (var x = x0; x <= x1; x += step) { var t = typeof top === 'function' ? top(x) : top; d += 'M' + x + ' ' + t + 'q' + 5 + ' ' + ((bot - t) * 0.55).toFixed(1) + ' ' + 1 + ' ' + (bot - t).toFixed(1); }
    return ['R', d, 2.2];
  }
  function plate(x, y, h) { return ['S', 'M' + (x - 7) + ' ' + (y + 6) + 'L' + x + ' ' + (y - h) + 'L' + (x + 7) + ' ' + (y + 6) + 'Z', 'plate', x, y, h]; }
  var SKEL = {
    raptor: [
      { id: 'skull', name: 'Schädel', shape: 'skull', g: [['S', 'M98 36c0-10 8-16 18-16 10 0 20 3 24 8 2 3 0 6-4 6h-12c-3 0-5 2-7 5-6 4-17 3-19-3Z'], ['H', 124, 25, 3.2], ['H', 110, 30, 3.4], ['R', 'M119 34l1 3M124 34l1 3M129 34l1 3M134 34l1 3', 1.3]] },
      { id: 'chest', name: 'Brustkorb', shape: 'rib', g: [['V', [62, 49, 72, 44, 84, 42, 96, 43, 102, 40, 104, 36], 3.4], ribs(66, 96, 6, function (x) { return 47 - (x - 66) * 0.12; }, 64), ['B', 100, 52, 108, 62, 2.4], ['R', 'M108 62l4 1M108 62l3 3', 1.2]] },
      { id: 'tail', name: 'Schwanz', shape: 'vertebra', g: [['V', [60, 50, 50, 47, 40, 44, 30, 40, 21, 35, 13, 31, 6, 28], 3.4]] },
      { id: 'legs', name: 'Becken und Beine', shape: 'femur', g: [['S', 'M60 48c4-6 16-6 20 0l-2 8c-5 3-11 3-16 0Z'], ['B', 68, 54, 72, 76, 4.4], ['B', 72, 76, 66, 95, 3.4], ['B', 66, 95, 58, 101, 2.4], ['R', 'M71 99q5-5 1-10', 1.8], ['B', 80, 56, 88, 76, 4.2], ['B', 88, 76, 84, 95, 3.3], ['B', 84, 95, 93, 101, 2.4]] }
    ],
    stego: [
      { id: 'skull', name: 'Schädel', shape: 'skull', g: [['S', 'M116 64c4-6 14-8 22-4 4 3 4 8-1 11-6 3-14 3-19 0Z'], ['H', 131, 66, 2.6], ['H', 124, 66, 2.2]] },
      { id: 'plates', name: 'Rückenplatten', shape: 'claw', g: [plate(50, 50, 14), plate(62, 42, 18), plate(76, 37, 20), plate(91, 36, 20), plate(105, 40, 16), plate(116, 47, 12)] },
      { id: 'chest', name: 'Brustkorb', shape: 'rib', g: [['V', [46, 60, 58, 52, 72, 47, 88, 46, 104, 49, 116, 58, 120, 63], 3.4], ribs(62, 104, 7, function (x) { return x < 90 ? 50 - (x - 62) * 0.12 : 47 + (x - 90) * 0.25; }, 72)] },
      { id: 'front', name: 'Vorderbeine', shape: 'femur', g: [['B', 100, 66, 102, 84, 5], ['B', 102, 84, 100, 100, 4.2], ['B', 112, 68, 116, 86, 4.4], ['B', 116, 86, 114, 100, 3.8]] },
      { id: 'hind', name: 'Becken und Hinterbeine', shape: 'femur', g: [['S', 'M46 58c6-8 18-8 24 0l-3 9c-6 3-12 3-18 0Z'], ['B', 52, 66, 54, 84, 5.5], ['B', 54, 84, 52, 100, 4.6], ['B', 66, 68, 70, 86, 5], ['B', 70, 86, 68, 100, 4.2]] },
      { id: 'tail', name: 'Stachelschwanz', shape: 'claw', g: [['V', [44, 62, 34, 61, 25, 58, 16, 54, 9, 50], 3.4], ['S', 'M10 50 2 40l12 6Z'], ['S', 'M17 54 11 42l12 8Z']] }
    ],
    trice: [
      { id: 'frill', name: 'Nackenschild', shape: 'skull', g: [['S', 'M100 30c10-14 32-12 38 4 4 14-6 26-20 26-10-4-18-16-18-30Z'], ['H', 113, 32, 4.2], ['H', 126, 30, 4.2]] },
      { id: 'skull', name: 'Schädel', shape: 'skull', g: [['S', 'M110 48c8-6 24-2 34 8 4 6 0 14-8 14-10 2-22-4-26-12Z'], ['H', 130, 58, 3], ['H', 140, 62, 2]] },
      { id: 'horns', name: 'Hörner', shape: 'claw', g: [['S', 'M122 46 140 28l-8 22Z'], ['S', 'M130 50l20-12-10 16Z'], ['S', 'M142 56l10-6-4 10Z']] },
      { id: 'chest', name: 'Brustkorb', shape: 'rib', g: [['V', [72, 50, 86, 48, 100, 50, 110, 54], 3.4], ribs(76, 104, 7, function (x) { return 49 + (x - 76) * 0.12; }, 72)] },
      { id: 'pelvis', name: 'Becken', shape: 'vertebra', g: [['V', [48, 62, 60, 54, 72, 50], 3.4], ['S', 'M50 56c6-8 18-8 24 0l-3 9c-6 3-12 3-18 0Z']] },
      { id: 'front', name: 'Vorderbeine', shape: 'femur', g: [['B', 96, 66, 98, 84, 5], ['B', 98, 84, 96, 100, 4.2], ['B', 106, 68, 110, 86, 4.5], ['B', 110, 86, 108, 100, 3.8]] },
      { id: 'hind', name: 'Hinterbeine', shape: 'femur', g: [['B', 56, 66, 58, 84, 5.5], ['B', 58, 84, 56, 100, 4.6], ['B', 68, 68, 72, 86, 5], ['B', 72, 86, 70, 100, 4.2]] },
      { id: 'tail', name: 'Schwanz', shape: 'vertebra', g: [['V', [46, 62, 37, 61, 28, 58, 18, 55, 10, 51], 3.6]] }
    ],
    trex: [
      { id: 'skull', name: 'Schädel', shape: 'skull', g: [['S', 'M96 32c2-14 16-24 34-22 14 2 22 10 22 18 0 6-4 10-10 10h-26c-6 4-12 6-18 4Z'], ['H', 132, 22, 3.4], ['H', 116, 26, 4.6], ['H', 104, 31, 3], ['R', 'M121 40l2 4M127 40l2 4M133 40l2 4M139 40l2 4M145 40l2 4', 1.4]] },
      { id: 'jaw', name: 'Unterkiefer', shape: 'skull', g: [['S', 'M108 45h38c2 0 3 2 1 4-4 4-12 6-22 6-8 0-14-4-17-10Z'], ['R', 'M123 45l1-3M129 45l1-3M135 45l1-3M141 45l1-3', 1.2]] },
      { id: 'neck', name: 'Halswirbel', shape: 'vertebra', g: [['V', [86, 44, 92, 40, 98, 38, 104, 38], 4]] },
      { id: 'chest', name: 'Brustkorb', shape: 'rib', g: [['V', [66, 52, 76, 46, 86, 44], 3.6], ribs(70, 98, 6, function (x) { return 49 - (x - 70) * 0.12; }, 68)] },
      { id: 'pelvis', name: 'Becken', shape: 'vertebra', g: [['S', 'M56 54c4-8 16-10 22-2l-2 10c-6 4-14 4-18 0Z']] },
      { id: 'arms', name: 'Ärmchen', shape: 'claw', g: [['B', 100, 52, 106, 58, 2.4], ['B', 106, 58, 112, 60, 1.8], ['R', 'M112 60l3 2M112 60l2 4', 1.2]] },
      { id: 'thigh', name: 'Oberschenkel', shape: 'femur', g: [['B', 64, 64, 62, 82, 5.5], ['B', 78, 64, 84, 82, 5.2]] },
      { id: 'feet', name: 'Unterschenkel und Füße', shape: 'femur', g: [['B', 62, 82, 58, 96, 4.4], ['B', 58, 96, 48, 101, 3], ['B', 84, 82, 82, 96, 4.2], ['B', 82, 96, 92, 101, 3]] },
      { id: 'tail1', name: 'Schwanz vorne', shape: 'vertebra', g: [['V', [58, 60, 48, 62, 38, 64, 30, 65], 4.2]] },
      { id: 'tail2', name: 'Schwanzspitze', shape: 'vertebra', g: [['V', [28, 65, 21, 67, 13, 68, 6, 69], 3.2]] }
    ],
    brachio: [
      { id: 'skull', name: 'Schädel', shape: 'skull', g: [['S', 'M110 12c4-7 16-9 24-4 5 4 4 10-3 12h-10c-6 0-10-3-11-8Z'], ['H', 124, 10, 2.6], ['H', 117, 8, 2.2]] },
      { id: 'neck1', name: 'Halswirbel oben', shape: 'vertebra', g: [['V', [113, 18, 112, 25, 109, 32, 106, 39], 3.6]] },
      { id: 'neck2', name: 'Halswirbel unten', shape: 'vertebra', g: [['V', [104, 44, 101, 50, 98, 56, 94, 61], 4.2]] },
      { id: 'spine', name: 'Rückenwirbel', shape: 'vertebra', g: [['V', [90, 62, 80, 56, 66, 54, 52, 57], 3.8]] },
      { id: 'chest', name: 'Brustkorb', shape: 'rib', g: [ribs(62, 96, 7, function (x) { return 57 + Math.abs(x - 80) * 0.08; }, 78)] },
      { id: 'pelvis', name: 'Becken', shape: 'vertebra', g: [['S', 'M38 62c6-8 18-8 24 0l-3 9c-6 3-12 3-18 0Z']] },
      { id: 'farm', name: 'Vorderbeine oben', shape: 'femur', g: [['B', 92, 70, 94, 86, 5.2], ['B', 104, 72, 106, 88, 5]] },
      { id: 'fleg', name: 'Vorderbeine unten', shape: 'femur', g: [['B', 94, 88, 92, 100, 4.4], ['B', 106, 90, 104, 100, 4.2]] },
      { id: 'hthigh', name: 'Hinterbeine oben', shape: 'femur', g: [['B', 46, 70, 48, 86, 5.6], ['B', 58, 72, 62, 88, 5.2]] },
      { id: 'hleg', name: 'Hinterbeine unten', shape: 'femur', g: [['B', 48, 88, 46, 100, 4.6], ['B', 62, 90, 60, 100, 4.4]] },
      { id: 'tail1', name: 'Schwanz', shape: 'vertebra', g: [['V', [38, 64, 30, 66, 22, 66], 4]] },
      { id: 'tail2', name: 'Schwanzspitze', shape: 'vertebra', g: [['V', [19, 65, 13, 63, 7, 59], 3]] }
    ]
  };
  ORDER.forEach(function (k) { spec(k).need = skel(k).length; });
  function partDef(k, id) { var a = skel(k); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return a[0]; }
  var BONE_OUT = '#5c4526', VAR_OUT = { n: '#5c4526', s: '#475569', g: '#854d0e', r: '#6b21a8' };
  function f1(n) { return Math.round(n * 100) / 100; }
  // Lichtseite (oben links) für eine Richtung
  function lightN(ux, uy) { var nx = -uy, ny = ux; return nx + ny > 0 ? [-nx, -ny] : [nx, ny]; }
  // Röhrenknochen: Schaft mit Taille und zwei Gelenkköpfen an jedem Ende
  function longBone(p, pass, fill, out) {
    var x1 = p[1], y1 = p[2], x2 = p[3], y2 = p[4], w = p[5], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    var hw = w * 0.34, hm = w * 0.22, cw = 2 * hm - hw, kr = w * 0.33, ko = w * 0.24, ext = w * 0.1, xm = (x1 + x2) / 2, ym = (y1 + y2) / 2;
    var P = function (x, y) { return f1(x) + ' ' + f1(y); };
    var d = 'M' + P(x1 + nx * hw, y1 + ny * hw) + 'Q' + P(xm + nx * cw, ym + ny * cw) + ' ' + P(x2 + nx * hw, y2 + ny * hw) +
      'L' + P(x2 - nx * hw, y2 - ny * hw) + 'Q' + P(xm - nx * cw, ym - ny * cw) + ' ' + P(x1 - nx * hw, y1 - ny * hw) + 'Z';
    var knobs = [[x1 - ux * ext + nx * ko, y1 - uy * ext + ny * ko], [x1 - ux * ext - nx * ko, y1 - uy * ext - ny * ko],
                 [x2 + ux * ext + nx * ko, y2 + uy * ext + ny * ko], [x2 + ux * ext - nx * ko, y2 + uy * ext - ny * ko]];
    if (pass === 'd') {
      var ln = lightN(ux, uy), a = kr * 1.4, s2 = '';
      s2 += '<path d="M' + P(x1 + ux * a + ln[0] * hm * 0.5, y1 + uy * a + ln[1] * hm * 0.5) + 'L' + P(x2 - ux * a + ln[0] * hm * 0.5, y2 - uy * a + ln[1] * hm * 0.5) + '" stroke="#fff" stroke-opacity=".6" stroke-width="' + f1(w * 0.13) + '" stroke-linecap="round" fill="none"/>';
      s2 += '<path d="M' + P(x1 + ux * a - ln[0] * hm * 0.62, y1 + uy * a - ln[1] * hm * 0.62) + 'L' + P(x2 - ux * a - ln[0] * hm * 0.62, y2 - uy * a - ln[1] * hm * 0.62) + '" stroke="#5a3d17" stroke-opacity=".28" stroke-width="' + f1(w * 0.14) + '" stroke-linecap="round" fill="none"/>';
      knobs.forEach(function (k) { s2 += '<circle cx="' + f1(k[0] + ln[0] * kr * 0.35) + '" cy="' + f1(k[1] + ln[1] * kr * 0.35) + '" r="' + f1(kr * 0.38) + '" fill="#fff" fill-opacity=".55"/>'; });
      return s2;
    }
    var st = pass === 'o' ? ' stroke="' + out + '" stroke-width="2.4" stroke-linejoin="round"' : '';
    return '<path d="' + d + '" fill="' + fill + '"' + st + '/>' + knobs.map(function (k) { return '<circle cx="' + f1(k[0]) + '" cy="' + f1(k[1]) + '" r="' + f1(kr) + '" fill="' + fill + '"' + st + '/>'; }).join('');
  }
  // Wirbelkette: einzelne Wirbelkörper mit Dornfortsätzen
  function spineChain(p, pass, fill, out) {
    var pts = p[1], w = p[2], s2 = '', i, d = '';
    if (pass === 'o') {
      for (i = 0; i < pts.length; i += 2) d += (i ? 'L' : 'M') + pts[i] + ' ' + pts[i + 1];
      s2 = '<path d="' + d + '" fill="none" stroke="' + out + '" stroke-width="' + f1(w + 2.4) + '" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    for (i = 2; i < pts.length; i += 2) {
      var ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      var ln = lightN(ux, uy), mx = (ax + bx) / 2, my = (ay + by) / 2, gap = Math.min(w * 0.42, L * 0.2);
      var sx = ax + ux * gap, sy = ay + uy * gap, ex = bx - ux * gap, ey = by - uy * gap;
      // Dornfortsatz zur Rückenseite
      var sp = 'M' + f1(mx - ux * w * 0.32) + ' ' + f1(my - uy * w * 0.32) + 'L' + f1(mx + ln[0] * w * 0.95 - ux * w * 0.12) + ' ' + f1(my + ln[1] * w * 0.95 - uy * w * 0.12) + 'L' + f1(mx + ux * w * 0.32) + ' ' + f1(my + uy * w * 0.32) + 'Z';
      if (pass === 'o') { s2 += '<path d="' + sp + '" fill="' + out + '" stroke="' + out + '" stroke-width="2.2" stroke-linejoin="round"/>'; continue; }
      if (pass === 'f') {
        s2 += '<path d="' + sp + '" fill="' + fill + '"/>';
        s2 += '<path d="M' + f1(sx) + ' ' + f1(sy) + 'L' + f1(ex) + ' ' + f1(ey) + '" stroke="' + fill + '" stroke-width="' + w + '" stroke-linecap="round"/>';
      } else {
        s2 += '<path d="M' + f1(sx + ln[0] * w * 0.2) + ' ' + f1(sy + ln[1] * w * 0.2) + 'L' + f1(ex + ln[0] * w * 0.2) + ' ' + f1(ey + ln[1] * w * 0.2) + '" stroke="#fff" stroke-opacity=".55" stroke-width="' + f1(w * 0.2) + '" stroke-linecap="round"/>';
        s2 += '<path d="M' + f1(sx - ln[0] * w * 0.26) + ' ' + f1(sy - ln[1] * w * 0.26) + 'L' + f1(ex - ln[0] * w * 0.26) + ' ' + f1(ey - ln[1] * w * 0.26) + '" stroke="#5a3d17" stroke-opacity=".25" stroke-width="' + f1(w * 0.18) + '" stroke-linecap="round"/>';
        s2 += '<circle cx="' + f1(mx) + '" cy="' + f1(my) + '" r="' + f1(w * 0.12) + '" fill="#5a3d17" fill-opacity=".35"/>';
      }
    }
    return s2;
  }
  function primSVG(p, pass, v) {
    v = v || 'n';
    var BONE_OUT = VAR_OUT[v], fillU = 'url(#boneFill' + (v !== 'n' ? '-' + v : '') + ')';
    var o = pass === 'o', col = o ? BONE_OUT : fillU;
    if (p[0] === 'S') {
      if (pass === 'd') {
        var ex = '';
        if (p[2] === 'plate') { // Mittelgrat und Rillen einer Rückenplatte
          var px = p[3], py = p[4], ph = p[5];
          ex = '<path d="M' + px + ' ' + (py + 4) + 'L' + px + ' ' + (py - ph + 3) + '" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>' +
            '<path d="M' + (px + 0.9) + ' ' + (py + 4) + 'L' + (px + 0.9) + ' ' + (py - ph + 4) + '" stroke="#5a3d17" stroke-opacity=".3" stroke-width=".6"/>';
          for (var q = 1; q <= 3; q++) { var yy = py + 4 - q * (ph / 4); ex += '<path d="M' + px + ' ' + f1(yy) + 'l' + f1(-3.6 + q * 0.7) + ' ' + f1(2.4) + 'M' + px + ' ' + f1(yy) + 'l' + f1(3.6 - q * 0.7) + ' ' + f1(2.4) + '" stroke="#5a3d17" stroke-opacity=".25" stroke-width=".45" fill="none" stroke-linecap="round"/>'; }
        }
        return '<path d="' + p[1] + '" fill="url(#boneTex)"/><path d="' + p[1] + '" fill="url(#boneShade)"/>' + ex;
      }
      return '<path d="' + p[1] + '" fill="' + col + '"' + (o ? ' stroke="' + BONE_OUT + '" stroke-width="2.6" stroke-linejoin="round"' : '') + '/>';
    }
    if (p[0] === 'H') {
      if (pass !== 'd') return '';
      return '<circle cx="' + p[1] + '" cy="' + p[2] + '" r="' + p[3] + '" fill="url(#boneHole)" stroke="#3b2a14" stroke-opacity=".5" stroke-width=".7"/>' +
        '<path d="M' + f1(p[1] - p[3] * 0.7) + ' ' + f1(p[2] + p[3] * 0.75) + 'a' + p[3] + ' ' + p[3] + ' 0 0 0 ' + f1(p[3] * 1.4) + ' 0" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".7" stroke-linecap="round"/>';
    }
    if (p[0] === 'R') {
      if (pass === 'd') return '<path d="' + p[1] + '" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="' + f1(p[2] * 0.32) + '" stroke-linecap="round" transform="translate(-.3 -.35)"/>';
      return '<path d="' + p[1] + '" fill="none" stroke="' + col + '" stroke-width="' + (p[2] + (o ? 2.4 : 0)) + '" stroke-linecap="round"/>';
    }
    if (p[0] === 'B') return longBone(p, pass, col, BONE_OUT);
    if (p[0] === 'V') return spineChain(p, pass, col, BONE_OUT);
    return '';
  }
  function partInner(k, id, ghost) {
    var g = partDef(k, id).g, v = bvar(k);
    return g.map(function (p) { return primSVG(p, 'o', v); }).join('') + (ghost ? '' : g.map(function (p) { return primSVG(p, 'f', v); }).join('') + g.map(function (p) { return primSVG(p, 'd', v); }).join(''));
  }
  function ownedCount(k, id) { return (state.parts[k] && state.parts[k][id]) || 0; }
  function isBuilt(k, id) { return !!(state.built[k] && state.built[k][id]); }
  function isComplete(k) { return skel(k).every(function (p) { return isBuilt(k, p.id); }); }
  function isAlive(k) { return isComplete(k) && !!state.alive[k]; }
  function placeable(k) { return skel(k).filter(function (p) { return !isBuilt(k, p.id) && ownedCount(k, p.id) > 0; }); }
  function hasPart(k, id) { return isBuilt(k, id) || ownedCount(k, id) > 0 || state.dirty.some(function (d) { return bkey(d.sp, d.v) === k && d.part === id; }); }
  function activeKeys() {
    var seen = {}, out = [];
    var add = function (k) { if (!seen[k] && SPECIES[bsp(k)]) { seen[k] = 1; out.push(k); } };
    Object.keys(state.built).forEach(function (k) { if (Object.keys(state.built[k]).length) add(k); });
    Object.keys(state.parts).forEach(function (k) { if (Object.keys(state.parts[k]).some(function (p) { return state.parts[k][p] > 0; })) add(k); });
    state.dirty.forEach(function (d) { add(bkey(d.sp, d.v)); });
    return out.sort(function (a, b) { return ORDER.indexOf(bsp(a)) - ORDER.indexOf(bsp(b)) || VAR_KEYS.indexOf(bvar(a)) - VAR_KEYS.indexOf(bvar(b)); });
  }
  function randomPart(k) {
    var w = {};
    skel(k).forEach(function (p) { w[p.id] = hasPart(k, p.id) ? 1 : 4; });
    return pick(w);
  }
  function partLabel(k, id) { return dinoName(k) + ': ' + partDef(k, id).name; }
  function bwOn() { return !!(state && state.gfx === 'bwae'); }
  function look(k) {
    var s = spec(k);
    if (bwOn()) return { a: s.a, belly: s.belly, acc: s.acc, spot: s.spot, frill: s.frill, ps: '#be185d', ph: '#fce7f3', sp: '#fbcfe8' };
    var n = s.n;
    return { a: n.a, belly: n.belly, acc: n.acc, spot: n.spot, frill: n.frill, ps: '#5a3a1a', ph: '#f3dcb5', sp: '#efe3c8' };
  }

  // Knochenformen für die Säuber-Station
  var SHAPES = { femur: 'Oberschenkel', rib: 'Rippe', skull: 'Schädel', vertebra: 'Wirbel', claw: 'Kralle' };
  var SHAPE_KEYS = Object.keys(SHAPES);

  // Fundorte: jeder geht endlos tief. Der nächste öffnet sich, wenn der vorige tief genug ist.
  var SITES = {
    sand:    { name: 'Sandgrube',    soil: 'Sand',  desc: 'Weicher Sand, flache Schichten.', depth: [1, 2], w: { raptor: 7, stego: 3 },            coins: [4, 10],   bonus: 15,  unlock: null },
    canyon:  { name: 'Roter Canyon', soil: 'Fels',  desc: 'Harter roter Fels.',        depth: [2, 3], w: { raptor: 2, stego: 4, trice: 4 }, coins: [24, 56],  bonus: 100,  unlock: { site: 'sand' } },
    jungle:  { name: 'Dschungelsumpf', soil: 'Schlamm', desc: 'Matschiger Sumpf unter Riesenfarnen.', depth: [2, 3], w: { stego: 3, trice: 4, trex: 2 }, coins: [90, 210], bonus: 360, unlock: { site: 'canyon' } },
    volcano: { name: 'Vulkanhang',   soil: 'Asche', desc: 'Tiefe Asche, heiße Funde.',               depth: [2, 4], w: { trice: 2, trex: 4, brachio: 3 }, coins: [250, 600], bonus: 1000, unlock: { site: 'jungle' } },
    ice:     { name: 'Eisgletscher', soil: 'Eis', desc: 'Uraltes Gletschereis.', depth: [3, 4], w: { trice: 1, trex: 4, brachio: 4 }, coins: [600, 1350], bonus: 2400, unlock: { site: 'volcano' } },
    crystal: { name: 'Kristallhöhle', soil: 'Kristall', desc: 'Funkelnde Höhle tief im Berg.', depth: [3, 5], w: { trex: 3, brachio: 6 }, coins: [1500, 3250], bonus: 6250, unlock: { site: 'ice' } }
  };
  var SITE_ORDER = ['sand', 'canyon', 'jungle', 'volcano', 'ice', 'crystal'];
  SITE_ORDER.forEach(function (k) { SITES[k].desc += ' Eigene Arten: ' + ORDER.filter(function (id) { return SPECIES[id].site === k; }).map(function (id) { return SPECIES[id].name; }).join(', ') + '.'; SITES[k].w = {}; ORDER.forEach(function (id) { if (SPECIES[id].site === k) SITES[k].w[id] = RARITY[SPECIES[id].rarity].w; }); });
  var LEVELS = 10; // Ebenen pro Fundort

  var UPGRADES = {
    shovel:   { name: 'Schaufel', icon: 'i-shovel', max: 2, cost: function (l) { return [150, 1500][l]; },
                desc: function (l) { return l >= 2 ? 'Gräbt 3 Schichten pro Tipp.' : 'Gräbt ' + (l + 2) + ' statt ' + (l + 1) + (l ? ' Schichten' : ' Schicht') + ' pro Tipp.'; } },
    brush:    { name: 'Pinsel',   icon: 'i-brush', max: 4, cost: function (l) { return Math.round(100 * Math.pow(2.5, l)); },
                desc: function (l) { return l >= 4 ? 'Breiter Profi-Pinsel, putzt doppelt so schnell.' : 'Breiter und kräftiger. Danach kannst du die Pinselgröße beim Waschen selbst einstellen.'; } },
    detector: { name: 'Detektor', icon: 'i-sparkle', max: 1, cost: function () { return 500; },
                desc: function (l) { return l ? 'Funde glitzern schon zwei Schichten vorher.' : 'Funde glitzern schon zwei Schichten vorher statt einer.'; } },
    luck:     { name: 'Glückslupe', icon: 'i-sparkle', max: 3, cost: function (l) { return [2500, 40000, 600000][l]; },
                desc: function (l) { return 'Silber-, Gold- und Regenbogenknochen kommen ' + (l >= 3 ? '2,5-mal so oft wie am Anfang.' : 'öfter: ' + [1, 1.5, 2, 2.5][l + 1].toString().replace('.', ',') + '-mal so oft wie am Anfang' + (l ? ' (jetzt ' + [1, 1.5, 2, 2.5][l].toString().replace('.', ',') + '-mal).' : '.')); } }
  };

  var LAB = [
    { id: 'wash',  name: 'Waschmittel', icon: 'i-drop', max: 5, base: 800, desc: function (l) { return 'Pinsel, Schwamm und Tuch arbeiten ' + (12 * (l + (l < 5 ? 1 : 0))) + ' % kräftiger' + (l && l < 5 ? ' (jetzt ' + 12 * l + ' %).' : '.'); } },
    { id: 'store', name: 'Größere Sammelkörbe', icon: 'g-coin', max: 5, base: 1500, desc: function (l) { return 'Gehege sammeln ' + (10 + 5 * Math.min(5, l + (l < 5 ? 1 : 0))) + ' statt ' + (10 + 5 * l) + ' Minuten lang Münzen, auch wenn du weg bist.'; } },
    { id: 'food',  name: 'Haltbares Futter', icon: 'i-food', max: 5, base: 1000, desc: function (l) { return 'Dinos werden ' + (12 * Math.min(5, l + (l < 5 ? 1 : 0))) + ' % langsamer hungrig' + (l && l < 5 ? ' (jetzt ' + 12 * l + ' %).' : '.'); } },
    { id: 'tools', name: 'Werkzeugkoffer', icon: 'i-hammer', max: 3, base: 2000, desc: function (l) { return 'Jedes Spezialwerkzeug fasst ' + Math.min(3, l + (l < 3 ? 1 : 0)) + ' Ladung' + (Math.min(3, l + (l < 3 ? 1 : 0)) > 1 ? 'en' : '') + ' mehr.'; } },
    { id: 'crate', name: 'Kistenkunde', icon: 'i-gift', max: 3, base: 3000, desc: function (l) { return 'Knochenkisten und Große Kisten enthalten ' + Math.min(3, l + (l < 3 ? 1 : 0)) + ' Teil' + (Math.min(3, l + (l < 3 ? 1 : 0)) > 1 ? 'e' : '') + ' mehr.'; } }
  ];
  function labLv(id) { return (state && state.lab && state.lab[id]) || 0; }
  function labDef(id) { return LAB.filter(function (x) { return x.id === id; })[0]; }
  function labCost(d) { return Math.round(d.base * SITE_MULT[bestSite()] * Math.pow(3, labLv(d.id))); }
  function renderLab() {
    var ul = $('#labList'); if (!ul) return;
    ul.innerHTML = LAB.map(function (d) {
      var l = labLv(d.id), maxed = l >= d.max, c = maxed ? 0 : labCost(d), lv = '';
      for (var j = 0; j < d.max; j++) lv += '<i class="' + (j < l ? 'on' : '') + '"></i>';
      return '<li class="shop-item"><div class="shop-icon lab">' + icon(d.icon) + '</div><div><h3>' + esc(d.name) + '<span class="uplvl" aria-label="Stufe ' + l + ' von ' + d.max + '">' + lv + '</span></h3><p>' + esc(d.desc(l)) + '</p></div>' +
        (maxed ? '<button type="button" class="btn ghost small" disabled>' + icon('i-check') + '<span>Erforscht</span></button>'
          : '<button type="button" class="btn primary small" data-lab="' + d.id + '" data-cost="' + c + '"' + (state.coins < c ? ' disabled' : '') + ' aria-label="' + esc(d.name) + ' erforschen für ' + c + ' Münzen">' + icon('i-flask') + '<span>Forschen</span>' + coinPrice(c) + '</button>') + '</li>';
    }).join('');
    $$('[data-lab]', ul).forEach(function (b) { b.addEventListener('click', function () { doResearch(b.dataset.lab); }); });
  }
  function doResearch(id) {
    var d = labDef(id); if (!d) return;
    var l = labLv(id), c = labCost(d);
    if (l >= d.max || state.coins < c) return;
    state.coins -= c; state.lab[id] = l + 1; state.stats.research = (state.stats.research || 0) + 1; gainXP(40);
    sfx.fanfare(); vibrate([15, 30, 15]); toast(esc(d.name) + ' erforscht (Stufe ' + (l + 1) + ')', 'i-flask');
    save(); renderHud(); renderShop();
  }

  // ---------- Park-Attraktionen ----------
  var ATTR = [
    { id: 'cafe', name: 'Café', base: 2500, bonus: 0.04 },
    { id: 'shop', name: 'Souvenirladen', base: 6000, bonus: 0.04 },
    { id: 'tower', name: 'Aussichtsturm', base: 15000, bonus: 0.04 }
  ];
  var ATTR_MAX = 5;
  var ATTR_SVG = {
    cafe: '<rect x="4" y="10" width="16" height="10" rx="1.5" fill="#fef3c7" stroke="#92400e" stroke-width="1.2"/><path d="M3 10l2-5h14l2 5Z" fill="#ef4444"/><path d="M5 5v5M9 5v5M13 5v5M17 5v5" stroke="#fff" stroke-width="1.6"/><rect x="7" y="13" width="4" height="7" fill="#92400e"/><rect x="13" y="13" width="5" height="4" rx=".8" fill="#7dd3fc"/>',
    shop: '<rect x="4" y="9" width="16" height="11" rx="1.5" fill="#ddd6fe" stroke="#5b21b6" stroke-width="1.2"/><path d="M3 9h18l-1.5-4h-15Z" fill="#8b5cf6"/><rect x="6" y="12" width="5" height="5" rx=".8" fill="#fef9c3"/><path d="M15 12h3v8h-3Z" fill="#5b21b6"/><circle cx="8.5" cy="14.5" r="1.4" fill="#22c55e"/>',
    tower: '<path d="M9 21 10.5 8h3L15 21Z" fill="#a8a29e" stroke="#57534e" stroke-width="1.1"/><path d="M10 13h4M9.7 17h4.6" stroke="#57534e" stroke-width="1"/><rect x="7" y="5" width="10" height="3.5" rx="1" fill="#0ea5e9" stroke="#075985" stroke-width="1"/><path d="M8 5l4-3 4 3Z" fill="#f97316"/>'
  };
  function attrSVG(id) { return '<svg class="deco-ic" viewBox="0 0 24 24" aria-hidden="true">' + ATTR_SVG[id] + '</svg>'; }
  function attrLv(site, id) { return (state && state.attr && state.attr[site] && state.attr[site][id]) || 0; }
  function attrBonus(site) { var b = 1; ATTR.forEach(function (a) { b += a.bonus * attrLv(site, a.id); }); return b; }
  function attrCost(site, a) { return Math.round(a.base * SITE_MULT[site] * Math.pow(2.6, attrLv(site, a.id))); }
  function attrHTML(site) {
    return '<p class="attr-title">' + icon('i-people') + 'Attraktionen · <b>+' + Math.round((attrBonus(site) - 1) * 100) + ' %</b> Geld</p><div class="deco-row attr-row">' + ATTR.map(function (a) {
      var l = attrLv(site, a.id), dots = '';
      for (var j = 0; j < ATTR_MAX; j++) dots += '<i class="' + (j < l ? 'on' : '') + '"></i>';
      if (l >= ATTR_MAX) return '<span class="pdeco owned">' + attrSVG(a.id) + '<span>' + esc(a.name) + ' <span class="uplvl">' + dots + '</span></span></span>';
      var c = attrCost(site, a);
      return '<button type="button" class="pdeco buy" data-attr="' + site + '|' + a.id + '" data-cost="' + c + '" aria-label="' + esc(a.name) + (l ? ' ausbauen auf Stufe ' + (l + 1) : ' bauen') + ': +4 % Geld für ' + c + ' Münzen">' + attrSVG(a.id) +
        '<span>' + esc(a.name) + ' <b>+4 %</b><span class="uplvl">' + dots + '</span></span>' + coinPrice(c) + '</button>';
    }).join('') + '</div>';
  }
  function buildAttr(site, id) {
    var a = ATTR.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var l = attrLv(site, id), c = attrCost(site, a);
    if (l >= ATTR_MAX || state.coins < c) return;
    state.coins -= c; state.attr[site] = state.attr[site] || {}; state.attr[site][id] = l + 1; state.stats.attr = (state.stats.attr || 0) + 1; gainXP(30);
    sfx.fanfare(); vibrate([15, 30]); toast(esc(a.name) + ' in ' + esc(SITES[site].name) + ': Stufe ' + (l + 1), 'i-people');
    save(); renderHud(); renderPark();
  }

  // ---------- Hilfen ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  // Event nur verdrahten, wenn das Element existiert (z. B. alte, zwischengespeicherte index.html)
  function on(sel, ev, fn, opt) { var el = $(sel); if (el) el.addEventListener(ev, fn, opt); }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  var nf = new Intl.NumberFormat('de-DE');
  var nfc = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 1 });
  function fmt(n) { n = Math.floor(n); return n >= 100000 ? nfc.format(n) : nf.format(n); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pick(weights) {
    var keys = Object.keys(weights), sum = 0, i;
    for (i = 0; i < keys.length; i++) sum += weights[keys[i]];
    var r = Math.random() * sum;
    for (i = 0; i < keys.length; i++) { r -= weights[keys[i]]; if (r < 0) return keys[i]; }
    return keys[keys.length - 1];
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var icon = function (id, cls) { return '<svg class="' + (cls || (id.charAt(0) === 'g' ? 'g' : 'i')) + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  var coinPrice = function (n) { return '<span class="price">' + icon('g-coin') + fmt(n) + '</span>'; };

  // ---------- Dino-Zeichnungen (Seitenansicht, Blick nach rechts, viewBox 160x110) ----------
  function buildDinoDefs() {
    var html = '', lg = function (id, stops, x2) {
      return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x2 ? 1 : 0) + '" y2="' + (x2 ? 0 : 1) + '">' + stops.map(function (c, i) { return '<stop offset="' + (i / (stops.length - 1)).toFixed(2) + '" stop-color="' + c + '"/>'; }).join('') + '</linearGradient>';
    };
    ORDER.forEach(function (k) {
      var s = SPECIES[k];
      html += lg('d-' + k + '-na', s.n.a) + lg('d-' + k + '-nb', [s.n.a[1], s.n.a[2]]) + lg('d-' + k + '-a', s.a) + lg('d-' + k + '-b', [s.a[1], s.a[2]]);
      html += '<linearGradient id="d-' + k + '-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + s.hair[0] + '"/><stop offset="1" stop-color="' + s.hair[1] + '"/></linearGradient>';
    });
    var RB = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
    html += lg('d-v-s-a', ['#ffffff', '#cbd5e1', '#64748b']) + lg('d-v-s-b', ['#cbd5e1', '#475569']) +
            lg('d-v-g-a', ['#fff7c2', '#facc15', '#a16207']) + lg('d-v-g-b', ['#facc15', '#854d0e']) +
            lg('d-v-r-a', RB, true) + lg('d-v-r-b', RB.map(function (c) { return c; }).reverse(), true);
    var us = function (id, stops, hor) {
      return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="' + (hor ? 0 : -18) + '" x2="' + (hor ? 160 : 0) + '" y2="' + (hor ? 0 : 110) + '">' +
        stops.map(function (c, i) { return '<stop offset="' + (i / (stops.length - 1)).toFixed(2) + '" stop-color="' + c + '"/>'; }).join('') + '</linearGradient>';
    };
    html += us('boneFill', ['#fffaf0', '#f2e6c6', '#e2cf9f']) + us('boneFill-s', ['#ffffff', '#e2e8f0', '#94a3b8']) +
            us('boneFill-g', ['#fff7c2', '#fcd34d', '#d97706']) + us('boneFill-r', ['#fca5a5', '#fdba74', '#fde047', '#86efac', '#93c5fd', '#d8b4fe'], true);
    html += '<linearGradient id="boneShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#5a3d17" stop-opacity="0"/><stop offset="1" stop-color="#5a3d17" stop-opacity=".4"/></linearGradient>' +
      '<radialGradient id="boneHole" cx=".45" cy=".4" r=".65"><stop offset="0" stop-color="#1c120a"/><stop offset=".7" stop-color="#3b2a17"/><stop offset="1" stop-color="#6b5230"/></radialGradient>' +
      '<pattern id="boneTex" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(25)"><circle cx="1" cy="1" r=".45" fill="#6b4d22" fill-opacity=".28"/><circle cx="3.4" cy="3.1" r=".3" fill="#6b4d22" fill-opacity=".22"/><path d="M0 4.4h2.2" stroke="#6b4d22" stroke-opacity=".14" stroke-width=".35"/></pattern>';
    html += '<linearGradient id="d-horn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbeb"/><stop offset="1" stop-color="#d6c39a"/></linearGradient>';
    $('#dinoDefs').innerHTML = html;
  }

  function dinoSVG(k, extraClass) {
    var sp = bsp(k), vv = bvar(k), tpl = spec(k).tpl;
    var bw = bwOn(), s = look(k), A = 'url(#d-' + sp + (bw ? '-a)' : '-na)'), B = 'url(#d-' + sp + (bw ? '-b)' : '-nb)'), o = s.a[2];
    if (vv !== 'n') { A = 'url(#d-v-' + vv + '-a)'; B = 'url(#d-v-' + vv + '-b)'; o = VAR_OUT[vv]; }
    var fun = function (x) { return bw ? x : ''; };
    var gogN = 0;
    var st = ' stroke="' + o + '" stroke-width="2.2" stroke-linejoin="round"';
    var eye = function (x, y, r) {
      r = r || 5;
      if (bw) {
        var R = r * 1.5, pr = R * 0.45, off = R - pr - 0.6, ang = Math.random() * 6.28;
        return '<circle cx="' + x + '" cy="' + y + '" r="' + R + '" fill="#fff" stroke="' + o + '" stroke-width="1.4"/>' +
          '<g class="gog' + (gogN++ ? ' r2' : '') + '" style="transform-origin:' + x + 'px ' + y + 'px;animation-delay:-' + (Math.random() * 2).toFixed(2) + 's">' +
          '<circle cx="' + (x + Math.cos(ang) * off).toFixed(1) + '" cy="' + (y + Math.sin(ang) * off).toFixed(1) + '" r="' + pr.toFixed(1) + '" fill="#1c1917"/></g>';
      }
      return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" stroke="' + o + '" stroke-width="1.4"/><circle cx="' + (x + r * 0.25) + '" cy="' + (y + r * 0.1) + '" r="' + (r * 0.58) + '" fill="#1c1917"/><circle cx="' + (x + r * 0.5) + '" cy="' + (y - r * 0.25) + '" r="' + (r * 0.24) + '" fill="#fff"/>';
    };
    var cheek = function (x, y) { return !bw ? '' : '<ellipse cx="' + x + '" cy="' + y + '" rx="4" ry="2.6" fill="#ff6fae" opacity=".6"/>'; };
    var H = 'url(#d-' + sp + '-h)';
    var TONGUE = function (d) { return '<path d="' + d + '" fill="#ff5c93" stroke="#9d174d" stroke-width="1.2" stroke-linejoin="round"/>'; };
    var shadow = '<ellipse cx="80" cy="104" rx="56" ry="5" fill="#000" opacity=".22"/>';
    var body = '';
    if (tpl === 'raptor') {
      body =
        '<path d="M66 54C48 50 26 42 6 28c14 20 34 32 60 38Z" fill="' + A + '"' + st + '/>' +
        '<path d="M72 60c-4 12-8 22-4 34l-8 7h16l-1-7c4-11 8-22 8-34Z" fill="' + B + '"' + st + '/>' +
        '<path d="M58 50c4-14 28-18 44-10 10 5 10 20-2 26-14 7-36 6-42-4Z" fill="' + A + '"' + st + '/>' +
        '<path d="M62 60c10 6 26 6 36 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
        '<path d="M96 44c4-10 8-18 14-22 8-6 22-4 30 2 4 4 2 8-4 8h-16c-6 3-10 10-14 18Z" fill="' + A + '"' + st + '/>' +
        '<path d="M120 30q9 6 18 0" fill="none" stroke="' + o + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M100 54c6 3 10 7 12 12l-4 1" fill="none" stroke="' + o + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M86 62c4 12 2 22-2 34l-8 6h17l-1-6c6-12 8-24 4-34Z" fill="' + A + '"' + st + '/>' +
        '<g stroke="' + s.acc + '" stroke-width="3" stroke-linecap="round" opacity=".55"><path d="M66 46l4 6M74 42l3 7M82 40l2 7M90 40l1 7M36 42l4 6M46 46l3 6"/></g>' +
        '<path d="M108 24c-4 2-6 6-6 10" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>' +
        fun('<path d="M106 26 102 11l9 7 1-15 7 12 5-14 4 14 8-9-1 14Z" fill="' + H + '" stroke="#86198f" stroke-width="1.8" stroke-linejoin="round"/>') +
        fun('<path d="M111 16l1-6M119 14l4-8" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>') +
        fun(eye(117, 22, 3.6)) + cheek(133, 30) + eye(126, 24) +
        fun('<path d="M128 34c3-4 7-4 9-1 2-3 6-3 9 1-3 4-7 2-9-1-2 3-6 5-9 1Z" fill="#3b1d0e"/>') +
        '<path d="M68 44c8-4 18-5 26-2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>';
    } else if (tpl === 'stego') {
      var plates = '';
      [[50, 50, 14], [62, 42, 18], [76, 37, 20], [91, 36, 20], [105, 40, 16], [116, 47, 12]].forEach(function (p) {
        plates += '<path d="M' + (p[0] - 7) + ' ' + (p[1] + 6) + 'L' + p[0] + ' ' + (p[1] - p[2]) + 'L' + (p[0] + 7) + ' ' + (p[1] + 6) + 'Z" fill="' + s.acc + '" stroke="' + s.ps + '" stroke-width="2" stroke-linejoin="round"/>' +
                  '<path d="M' + (p[0] - 2) + ' ' + (p[1] + 2) + 'L' + p[0] + ' ' + (p[1] - p[2] + 6) + '" stroke="' + s.ph + '" stroke-width="1.6" stroke-linecap="round"/>';
      });
      body = plates +
        '<path d="M46 62C32 60 18 56 6 48c8 14 24 22 42 26Z" fill="' + A + '"' + st + '/>' +
        '<path d="M10 50 2 40l12 6M16 54 10 42l12 8" fill="' + s.sp + '" stroke="' + s.ps + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M52 74h13v26H50ZM100 74h13v26H98Z" fill="' + B + '"' + st + '/>' +
        '<path d="M40 66c4-22 36-32 64-26 18 4 24 18 16 32-12 10-64 12-78 2Z" fill="' + A + '"' + st + '/>' +
        '<path d="M50 74c18 6 46 6 64 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M118 62c8-2 16 0 22 6 2 6-4 10-12 8-6-1-10-4-12-6Z" fill="' + A + '"' + st + '/>' +
        '<path d="M66 76h14v26H64ZM110 76h13v26h-15Z" fill="' + A + '"' + st + '/>' +
        '<g fill="' + s.spot + '" opacity=".9"><circle cx="70" cy="56" r="3"/><circle cx="86" cy="52" r="2.5"/><circle cx="96" cy="60" r="3"/><circle cx="60" cy="62" r="2"/></g>' +
        '<path d="M56 54c10-8 26-12 40-10" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>' +
        fun('<g fill="' + H + '" stroke="#6b21a8" stroke-width="1.5"><circle cx="121" cy="59" r="5"/><circle cx="139" cy="58" r="5"/><circle cx="126" cy="53" r="6"/><circle cx="134" cy="52" r="6"/><circle cx="130" cy="58" r="6"/></g>') +
        fun('<path d="M124 50a4 4 0 0 1 5-2M132 49a4 4 0 0 1 5 0" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".75"/>') +
        '<path d="M133 73q4 3 8 0" fill="none" stroke="' + o + '" stroke-width="1.6" stroke-linecap="round"/>' +
        cheek(136, 70) + eye(131, 66, 4.2) + fun(TONGUE('M139 74q1 9 6 8t1-8Z'));
    } else if (tpl === 'trice') {
      body =
        '<path d="M50 60C36 58 22 54 8 50c10 12 24 20 42 22Z" fill="' + A + '"' + st + '/>' +
        '<path d="M52 74h13v26H50ZM94 74h13v26H92Z" fill="' + B + '"' + st + '/>' +
        '<path d="M44 64c2-20 28-28 54-24 14 4 20 16 16 30-10 12-54 14-68 6Z" fill="' + A + '"' + st + '/>' +
        '<path d="M52 74c16 6 40 6 56 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M100 30c10-14 32-12 38 4 4 14-6 26-20 26-10-4-18-16-18-30Z" fill="' + s.frill + '"' + st + '/>' +
        '<g fill="' + s.acc + '"><circle cx="112" cy="26" r="3"/><circle cx="126" cy="24" r="3"/><circle cx="134" cy="34" r="3"/><circle cx="104" cy="38" r="2.5"/></g>' +
        '<path d="M110 48c8-6 24-2 34 8 4 6 0 14-8 14-10 2-22-4-26-12Z" fill="' + A + '"' + st + '/>' +
        '<path d="M122 46 140 28l-8 22ZM130 50l20-12-10 16Z" fill="url(#d-horn)" stroke="#8a7146" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M142 56l10-6-4 10Z" fill="url(#d-horn)" stroke="#8a7146" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M66 76h14v26H64ZM104 76h13v26h-15Z" fill="' + A + '"' + st + '/>' +
        '<path d="M58 52c12-8 28-10 40-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>' +
        fun(['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'].map(function (col, i) {
          var x0 = 104 + i * 5.5, y0 = 25 - (i < 3 ? i * 2 : (5 - i) * 2);
          return '<path d="M' + x0 + ' ' + y0 + 'c-4 -12 -16 -16 -26 -10" fill="none" stroke="' + col + '" stroke-width="4.5" stroke-linecap="round"/>';
        }).join('')) +
        '<path d="M140 64q4 3 8 -1" fill="none" stroke="' + o + '" stroke-width="1.8" stroke-linecap="round"/>' +
        cheek(136, 63) + eye(130, 58) +
        fun('<path d="M130 66c-9-5-11-12-6-15 2-1 5 0 6 2 1-2 4-3 6-2 5 3 3 10-6 15Z" fill="#ff4fa3" fill-opacity=".8" stroke="#9d174d" stroke-width="1.4"/><path d="M124 56 108 50" stroke="#9d174d" stroke-width="1.6"/>') +
        fun(TONGUE('M144 65q1 8 6 7t0-8Z'));
    } else if (tpl === 'trex') {
      body =
        '<path d="M62 58C42 56 20 60 4 70c20-2 38 0 58 4Z" fill="' + A + '"' + st + '/>' +
        '<path d="M64 66c-6 12-8 22-6 30l-8 6h18l-1-6c2-8 6-18 8-28Z" fill="' + B + '"' + st + '/>' +
        '<path d="M54 58c2-18 24-28 44-24 14 4 18 20 10 34-10 12-42 12-52 4Z" fill="' + A + '"' + st + '/>' +
        '<path d="M60 70c12 6 30 6 42 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M94 34c2-16 16-26 36-24 16 2 24 10 24 20 0 8-8 12-18 12h-18c-6 6-14 8-20 6Z" fill="' + A + '"' + st + '/>' +
        '<path d="M118 42h34" stroke="' + o + '" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M120 42l3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4" fill="#fff" stroke="#e7e5e4" stroke-width=".8" stroke-linejoin="round"/>' +
        '<path d="M104 50c6 2 9 5 9 9l-3 1" fill="none" stroke="' + o + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M80 66c6 12 6 22 2 30l-8 6h18l-1-6c6-10 8-22 4-32Z" fill="' + A + '"' + st + '/>' +
        '<g stroke="' + s.acc + '" stroke-width="3" stroke-linecap="round" opacity=".45"><path d="M66 46l3 6M76 40l2 7M86 38l1 7M40 62l2 6M28 64l2 6"/></g>' +
        '<path d="M104 22c6-6 14-8 22-7" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>' +
        '<path d="M126 17c4-2 8-2 12 0" stroke="' + o + '" stroke-width="2.4" stroke-linecap="round"/>' +
        fun('<path d="M108 20c-8-16 10-28 28-20 9 4 10 13 3 15 0-7-9-11-16-8-7 3-9 9-15 13Z" fill="' + H + '" stroke="#a16207" stroke-width="1.8" stroke-linejoin="round"/>') +
        fun('<path d="M116 10c5-5 12-6 17-3M113 15c3-3 6-4 9-4" fill="none" stroke="#fffbe0" stroke-width="1.6" stroke-linecap="round"/>') +
        fun(eye(122, 22, 3.8)) + cheek(140, 33) + eye(132, 24) + fun(TONGUE('M143 43q1 13 7 11t0-11Z'));
    } else if (tpl === 'brachio') {
      body =
        '<path d="M42 72C28 72 16 66 6 58c8 14 20 22 36 24Z" fill="' + A + '"' + st + '/>' +
        '<path d="M48 80h13v20H46ZM92 80h13v20H90Z" fill="' + B + '"' + st + '/>' +
        '<path d="M36 74c2-20 28-28 54-24 16 4 22 16 18 30-10 10-56 10-70 2Z" fill="' + A + '"' + st + '/>' +
        '<path d="M44 82c16 5 42 5 58 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M90 58c8-16 16-34 24-46l12 4c-8 12-14 30-18 50Z" fill="' + A + '"' + st + '/>' +
        '<path d="M110 10c4-6 16-8 24-4 6 4 6 10-2 12h-10c-6 0-10-3-12-8Z" fill="' + A + '"' + st + '/>' +
        '<path d="M120 8c2-4 6-5 9-3" fill="none" stroke="' + o + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M62 82h14v20H60ZM104 82h13v20h-15Z" fill="' + A + '"' + st + '/>' +
        '<g fill="' + s.spot + '" opacity=".9"><circle cx="62" cy="62" r="3.5"/><circle cx="76" cy="58" r="2.5"/><circle cx="86" cy="66" r="3"/><circle cx="100" cy="40" r="2.2"/><circle cx="106" cy="28" r="2"/></g>' +
        '<path d="M50 62c10-8 26-10 38-8M98 50c4-10 9-22 15-32" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>' +
        fun('<g fill="' + H + '" stroke="#c2410c" stroke-width="1.5"><circle cx="114" cy="-1" r="4.5"/><circle cx="119" cy="-8" r="5"/><circle cx="127" cy="-10" r="5"/><circle cx="134" cy="-5" r="4.5"/></g>') +
        fun('<path d="M124 3 117-2v10ZM124 3l7-5v10Z" fill="#22c55e" stroke="#15803d" stroke-width="1.3" stroke-linejoin="round"/><circle cx="124" cy="3" r="2.2" fill="#4ade80" stroke="#15803d" stroke-width="1"/>') +
        '<path d="M130 15q4 2 7 -1" fill="none" stroke="' + o + '" stroke-width="1.5" stroke-linecap="round"/>' +
        cheek(131, 14) + eye(124, 11, 4.2) + fun(TONGUE('M134 15q1 7 5 6t0-6Z'));
    }
    var CROWN = { raptor: [121, 6], stego: [130, 48], trice: [119, 15], trex: [126, 4], brachio: [122, -10] };
    if (spec(k).rarity === 2) {
      var cx = CROWN[tpl][0], cy = CROWN[tpl][1];
      body += '<path d="M' + (cx - 9) + ' ' + (cy + 5) + 'l-2-11 6 5 5-8 5 8 6-5-2 11Z" fill="#facc15" stroke="#92400e" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<circle cx="' + cx + '" cy="' + (cy + 1) + '" r="1.8" fill="#ef4444"/><path d="M' + (cx - 9) + ' ' + (cy + 5) + 'h18" stroke="#fde68a" stroke-width="1.2"/>';
    }
    if (vv !== 'n') body += '<g class="sparks" fill="#fff">' + [[30, 30], [70, 26], [112, 60], [52, 86]].map(function (p, i) {
      return '<path style="animation-delay:' + (-i * 0.4) + 's" d="M' + p[0] + ' ' + (p[1] - 5) + 'l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4Z"/>';
    }).join('') + '</g>';
    return '<svg class="dino-svg v-' + vv + (spec(k).rarity === 2 ? ' legend' : '') + ' ' + (extraClass || '') + '" viewBox="0 -18 160 128" aria-hidden="true">' + shadow + body + '</svg>';
  }

  // ---------- Spielstand ----------
  var state;
  function fresh() {
    var bones = {}; ORDER.forEach(function (k) { bones[k] = 0; });
    return {
      v: 2, coins: 0, lastTs: Date.now(),
      up: { shovel: 0, brush: 0, detector: 0, luck: 0 }, ach: {}, daily: { day: '', streak: 0 }, deco: {}, boostUntil: 0, pinned: null, vib: true, quests: null, vitrine: {}, tool: 'shovel', tools: { hammer: 3, pick: 2, dyn: 1, xray: 2, t: 0 }, mapParts: 0, eggs: [], eggClock: {}, museum: { slots: 3, items: [] }, xp: 0, fame: 0, music: true, pname: '', lab: {}, attr: {}, helper: null, crateQty: 1, helperPrio: 'queue',
      sites: { sand: true, canyon: false, jungle: false, volcano: false, ice: false, crystal: false }, site: 'sand',
      layer: { sand: 1, canyon: 1, jungle: 1, volcano: 1, ice: 1, crystal: 1 },
      max: { sand: 1, canyon: 1, jungle: 1, volcano: 1, ice: 1, crystal: 1 },
      stars: { sand: {}, canyon: {}, jungle: {}, volcano: {}, ice: {}, crystal: {} },
      fields: {}, bones: bones, parts: {}, built: {}, alive: {}, album: {}, seen: {}, speciesV: 1, dirty: [], nextId: 1,
      pens: [{ site: 'sand', dino: null, level: 1, stored: 0 }],
      sound: true, gfx: 'normal', stats: { dug: 0, dinos: 0, cleaned: 0, built: 0, special: 0, sold: 0, deco: 0, boosts: 0, crates: 0, collected: 0, layers: 0, fossils: 0, quests: 0, treasures: 0, tools: 0, glued: 0, restored: 0, fed: 0, petted: 0, babies: 0, expeditions: 0 }
    };
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* kaputt oder privat */ }
    if (!s || (s.v !== 1 && s.v !== 2)) return fresh();
    var f = fresh();
    if (s.v === 1) { // alter Stand mit Energie: Münzen, Knochen, Gehege und Fundorte bleiben
      s = { v: 2, coins: s.coins || 0, lastTs: s.lastTs || Date.now(), up: { shovel: (s.up && s.up.shovel) || 0, brush: 0, detector: (s.up && s.up.detector) || 0 },
            sites: s.sites || f.sites, site: s.site || 'sand', bones: s.bones || f.bones, pens: s.pens || f.pens, sound: s.sound !== false, stats: f.stats };
    }
    var noMap = !s.max, oldSp = !s.speciesV;
    if (!s.album) s.album = {};
    if (!s.seen) s.seen = {};
    Object.keys(f).forEach(function (k) { if (s[k] === undefined) s[k] = f[k]; });
    if (oldSp) { // alte fünf Arten auf die neuen Fundort-Arten übertragen
      var mapK = function (k) { var b = String(k).split('|'); return (OLD_SPECIES[b[0]] || b[0]) + (b[1] ? '|' + b[1] : ''); };
      ['bones', 'parts', 'built'].forEach(function (f) {
        if (!s[f]) return; var o = {};
        Object.keys(s[f]).forEach(function (k) { o[mapK(k)] = s[f][k]; }); s[f] = o;
      });
      (s.dirty || []).forEach(function (d) { d.sp = mapK(d.sp); });
      Object.keys(s.fields || {}).forEach(function (fk) { var fl = s.fields[fk]; if (fl && fl.tiles) fl.tiles.forEach(function (t) { if (t.item && t.item.sp) t.item.sp = mapK(t.item.sp); }); });
      (s.pens || []).forEach(function (p) { if (p.dino) { p.dino = mapK(p.dino); s.album[p.dino] = true; s.seen[bsp(p.dino)] = true; } });
      s.speciesV = 1;
    }
    (s.pens || []).forEach(function (p) { if (p.dino && !SPECIES[bsp(p.dino)]) p.dino = null; });
    s.dirty = (s.dirty || []).filter(function (d) { return SPECIES[d.sp]; });
    ORDER.forEach(function (k) { if (typeof s.bones[k] !== 'number') s.bones[k] = 0; });
    var oldBones = !s.partsV;
    s.partsV = 1;
    ORDER.forEach(function (k) {
      if (!s.parts[k]) s.parts[k] = {};
      if (!s.built[k]) s.built[k] = {};
      if (oldBones && s.bones[k] > 0) { // alte Knochen-Anzahl auf echte Teile verteilen
        for (var c = 0; c < s.bones[k]; c++) { var id = skel(k)[c % skel(k).length].id; s.parts[k][id] = (s.parts[k][id] || 0) + 1; }
        s.bones[k] = 0;
      }
    });
    if (!s.alive) { // ältere Stände: fertige Skelette leben schon
      s.alive = {};
      Object.keys(s.built).forEach(function (k) { if (SPECIES[bsp(k)] && SKEL[SPECIES[bsp(k)].tpl].every(function (p) { return s.built[k][p.id]; })) s.alive[k] = true; });
    }
    Object.keys(s.parts).forEach(function (k) { if (SPECIES[bsp(k)] && Object.keys(s.parts[k]).length) s.seen[bsp(k)] = true; });
    var anyPart = function (k) { return skel(k)[rnd(0, skel(k).length - 1)]; };
    s.dirty.forEach(function (d) { if (!d.part) { var p = anyPart(d.sp); d.part = p.id; } });
    Object.keys(s.fields || {}).forEach(function (fk) {
      var fl = s.fields[fk]; if (!fl || !fl.tiles) return;
      fl.tiles.forEach(function (t) { if (t.item && t.item.t === 'bone' && !t.item.part) { var p = anyPart(t.item.sp); t.item.part = p.id; t.item.shape = p.shape; } });
    });
    Object.keys(f.up).forEach(function (k) { if (typeof s.up[k] !== 'number') s.up[k] = 0; });
    Object.keys(f.stats).forEach(function (k) { if (typeof s.stats[k] !== 'number') s.stats[k] = 0; });
    if (!s.daily || typeof s.daily !== 'object') s.daily = f.daily;
    if (!s.deco || typeof s.deco !== 'object') s.deco = {};
    if (s.pinned && !SITES[s.pinned]) s.pinned = null;
    if (typeof s.vib !== 'boolean') s.vib = true;
    if (!s.tools || typeof s.tools !== 'object') s.tools = f.tools;
    Object.keys(f.tools).forEach(function (k) { if (typeof s.tools[k] !== 'number') s.tools[k] = f.tools[k]; });
    if (typeof s.mapParts !== 'number') s.mapParts = 0;
    if (!Array.isArray(s.eggs)) s.eggs = [];
    if (!s.museum || !Array.isArray(s.museum.items)) s.museum = { slots: 3, items: [] };
    if (typeof s.xp !== 'number') s.xp = 0;
    if (typeof s.music !== 'boolean') s.music = true;
    if (typeof s.pname !== 'string') s.pname = '';
    if (typeof s.fame !== 'number') s.fame = 0;
    if (!s.eggClock || typeof s.eggClock !== 'object') s.eggClock = {};
    (s.pens || []).forEach(function (p) { if (typeof p.food !== 'number') p.food = 1; });
    s.tool = 'shovel';
    if (!s.vitrine || typeof s.vitrine !== 'object') s.vitrine = {};
    if (typeof s.boostUntil !== 'number') s.boostUntil = 0;
    (s.pens || []).forEach(function (p) { if (!p.site || !SITES[p.site]) p.site = p.dino ? SPECIES[bsp(p.dino)].site : 'sand'; });
    SITE_ORDER.forEach(function (k) {
      if (typeof s.sites[k] !== 'boolean') s.sites[k] = k === 'sand';
      if (typeof s.layer[k] !== 'number') s.layer[k] = 1;
      s.layer[k] = Math.max(1, Math.min(LEVELS, s.layer[k]));
      if (!s.stars[k]) s.stars[k] = {};
      if (noMap || typeof s.max[k] !== 'number') { // älterer Stand ohne Levelkarte: frühere Ebenen gelten als geschafft
        s.max[k] = s.layer[k];
        for (var n = 1; n < s.layer[k]; n++) s.stars[k][n] = s.stars[k][n] || 1;
      }
      s.max[k] = Math.max(s.layer[k], Math.min(LEVELS, s.max[k]));
    });
    SITE_ORDER.forEach(function (k) { var u = SITES[k].unlock; if (!s.sites[k] && u && s.sites[u.site] && levelsDone(s, u.site) >= LEVELS) s.sites[k] = true; });
    if (!SITES[s.site] || !s.sites[s.site]) s.site = 'sand';
    if (s.gfx !== 'bwae') s.gfx = 'normal';
    return s;
  }
  function save() {
    state.lastTs = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* voll oder privat */ }
  }

  function power() { return 1 + state.up.shovel; }
  function brushRadius() { return 46 + 8 * state.up.brush; }
  function brushPower() { return (1 + 0.3 * state.up.brush) * (1 + 0.12 * labLv('wash')); }
  var BRUSH_MIN = 22;
  function sizeUnlocked() { return state.up.brush > 0; }
  // eingestellte Größe (nur nach dem Pinsel-Kauf); kleinere Pinsel arbeiten feiner, aber kräftiger
  function toolRadius() { var mx = brushRadius(); if (!sizeUnlocked() || typeof state.brushPx !== 'number') return mx; return Math.max(BRUSH_MIN, Math.min(mx, state.brushPx)); }
  function toolPower() { return brushPower() * (1 + 0.6 * (1 - toolRadius() / brushRadius())); }
  var PEN_LEVELS = 10;
  var PARK_DECO = [
    { id: 'fountain', name: 'Brunnen', bonus: 0.05, cost: 1200 },
    { id: 'feeder', name: 'Futterstation', bonus: 0.08, cost: 4500 },
    { id: 'play', name: 'Spielplatz', bonus: 0.12, cost: 18000 },
    { id: 'lights', name: 'Lichterkette', bonus: 0.18, cost: 75000 },
    { id: 'statue', name: 'Goldene Dino-Statue', bonus: 0.25, cost: 360000 }
  ];
  var DECO_SVG = {
    fountain: '<ellipse cx="12" cy="19" rx="9" ry="3" fill="#64748b"/><ellipse cx="12" cy="18" rx="8" ry="2.4" fill="#38bdf8"/><path d="M11 18V9h2v9Z" fill="#94a3b8"/><path d="M12 9c-3 0-5 3-6 6M12 9c3 0 5 3 6 6" fill="none" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="6" r="2" fill="#bae6fd"/>',
    feeder: '<path d="M4 10h16l-2 10H6Z" fill="#a16207"/><path d="M4 10h16" stroke="#713f12" stroke-width="2"/><path d="M6 10c1-3 3-4 6-4s5 1 6 4" fill="#4ade80"/><circle cx="9" cy="8" r="1.6" fill="#ef4444"/><circle cx="15" cy="8" r="1.6" fill="#ef4444"/>',
    play: '<path d="M4 20 9 6h2l5 14" fill="none" stroke="#f97316" stroke-width="2" stroke-linecap="round"/><path d="M14 20l4-10" stroke="#3b82f6" stroke-width="2" stroke-linecap="round"/><path d="M9 6h9v4" fill="none" stroke="#facc15" stroke-width="2" stroke-linecap="round"/><rect x="15" y="12" width="5" height="2" rx="1" fill="#ef4444"/>',
    lights: '<path d="M2 6c5 6 15 6 20 0" fill="none" stroke="#475569" stroke-width="1.4"/><circle cx="5" cy="9" r="2" fill="#f472b6"/><circle cx="9.5" cy="11" r="2" fill="#facc15"/><circle cx="14.5" cy="11" r="2" fill="#4ade80"/><circle cx="19" cy="9" r="2" fill="#60a5fa"/>',
    statue: '<rect x="5" y="18" width="14" height="4" rx="1" fill="#78716c"/><path d="M7 18c0-4 1-7 4-8l1-4c2-1 4 0 4 2l-2 2c1 2 1 5 0 8Z" fill="#facc15" stroke="#a16207" stroke-width="1"/><circle cx="14.5" cy="7" r=".9" fill="#422006"/>'
  };
  function decoSVG(id) { return '<svg class="deco-ic" viewBox="0 0 24 24" aria-hidden="true">' + DECO_SVG[id] + '</svg>'; }
  function decoCost(site, d) { return Math.round(d.cost * SITE_MULT[site]); }
  function parkBonus(site) { var b = 1, o = (state.deco && state.deco[site]) || {}; PARK_DECO.forEach(function (d) { if (o[d.id]) b += d.bonus; }); return b; }
  function boostOn() { return state.boostUntil > Date.now(); }
  var FOOD_TIME = 30 * 60; // Sekunden, bis ein Dino ganz hungrig ist
  function foodRate(site) { return (state.deco[site] && state.deco[site].feeder ? 0.5 : 1) * (1 - 0.12 * labLv('food')) / FOOD_TIME; }
  function moodMult(p) { var f = typeof p.food === 'number' ? p.food : 1; return 0.5 + 0.7 * f; }
  function isNight() { var h = new Date().getHours(); return h >= 20 || h < 7; }
  function nightOwl(k) { return spec(k).tpl === 'raptor'; }
  function nightMult(p) { return isNight() && nightOwl(p.dino) ? 1.5 : 1; }
  var BABY_TIME = 60 * 60 * 1000;
  function isBaby(p) { return p.born && Date.now() - p.born < BABY_TIME; }
  function visitors(site) {
    var n = sitePens(site).filter(function (p) { return p.dino; }).length, d = PARK_DECO.filter(function (x) { return state.deco[site] && state.deco[site][x.id]; }).length;
    var v = Math.min(40, n * 3 + d * 4) * (weekIs('fest') ? 2 : 1);
    return isNight() ? Math.round(v / 2) : v;
  }
  function visitorMult(site) { return 1 + 0.01 * visitors(site); }
  function penBase(p) { return p.dino ? dinoIncome(p.dino) * levelMult(p.level) * parkBonus(p.site) * attrBonus(p.site) * vitrineBonus() * moodMult(p) * visitorMult(p.site) * nightMult(p) * (isBaby(p) ? 0.5 : 1) * expoMult() : 0; }
  function expoMult() { return (1 + 0.01 * museumPoints()) * (1 + 0.25 * (state.fame || 0)); }
  // ---------- Museum ----------
  var MUSEUM_MAX = 8;
  function exhibitPoints(k) { return [1, 2, 4][spec(k).rarity] * VARS[bvar(k)].mult; }
  function museumPoints() { return (state.museum.items || []).reduce(function (a, k) { return a + (k && SPECIES[bsp(k)] ? exhibitPoints(k) : 0); }, 0); }
  function museumStars() { var p = museumPoints(); return p >= 60 ? 5 : p >= 36 ? 4 : p >= 20 ? 3 : p >= 9 ? 2 : p >= 3 ? 1 : 0; }
  function museumSlotCost() { return Math.round(5000 * Math.pow(4, state.museum.slots - 3)); }
  function albumKeys() { return Object.keys(state.album).filter(function (k) { return state.album[k] && SPECIES[bsp(k)]; }); }
  function renderMuseum() {
    var box = $('#museum'), M = state.museum, pts = museumPoints(), st = museumStars(), stars = '';
    for (var k = 1; k <= 5; k++) stars += '<i class="' + (k <= st ? 'on' : '') + '"></i>';
    var html = '<div class="mus-head"><div><h2 class="sub-title">Dino-Museum</h2><p class="hint-line">Stell deine schönsten Dinos als Skelett aus. Seltene Arten und Sonderfarben bringen mehr Punkte. Jeder Punkt lässt alle Dinos 1 % mehr verdienen.</p></div>' +
      '<div class="mus-score"><span class="mstars" aria-label="' + st + ' von 5 Sternen">' + stars + '</span><b>' + pts + ' Punkte · +' + pts + ' % Geld</b></div></div><ul class="mus-grid">';
    for (var i = 0; i < M.slots; i++) {
      var key = M.items[i];
      if (key && SPECIES[bsp(key)]) {
        html += '<li class="mus-slot full r' + spec(key).rarity + '"><div class="mus-art">' + dinoSVG(key) + '</div><b>' + esc(dinoName(key)) + '</b><small>' + exhibitPoints(key) + ' Punkte</small>' +
          '<button type="button" class="btn ghost small" data-unexhibit="' + i + '">' + icon('i-refresh') + '<span>Tauschen</span></button></li>';
      } else {
        html += '<li class="mus-slot"><div class="mus-art empty">' + icon('i-plus') + '</div><b>Freie Vitrine</b><small>' + (albumKeys().length ? 'Wähle einen Dino aus deinem Album' : 'Bau erst einen Dino') + '</small>' +
          '<button type="button" class="btn primary small" data-exhibit="' + i + '"' + (albumKeys().length ? '' : ' disabled') + '>' + icon('i-plus') + '<span>Ausstellen</span></button></li>';
      }
    }
    if (M.slots < MUSEUM_MAX) html += '<li class="mus-slot buy"><div class="mus-art empty">' + icon('i-lock') + '</div><b>Neuer Saal</b><small>Platz für eine weitere Vitrine</small><button type="button" class="btn ghost small" data-musbuy="1" data-cost="' + museumSlotCost() + '"' + (state.coins < museumSlotCost() ? ' disabled' : '') + '>' + icon('i-plus') + '<span>Bauen</span>' + coinPrice(museumSlotCost()) + '</button></li>';
    box.innerHTML = html + '</ul>';
  }
  function pickExhibit(slot) {
    var used = state.museum.items, list = albumKeys().filter(function (k) { return used.indexOf(k) < 0; })
      .sort(function (a, b) { return exhibitPoints(b) - exhibitPoints(a); });
    if (!list.length) { toast('Alle deine Dinos stehen schon im Museum.', 'i-star'); return; }
    showModal({ title: 'Welchen Dino ausstellen?', body: '<ul class="mus-pick">' + list.map(function (k) {
      return '<li><button type="button" data-pickex="' + k + '" class="r' + spec(k).rarity + '"><span class="mus-art">' + dinoSVG(k) + '</span><b>' + esc(dinoName(k)) + '</b><small>' + exhibitPoints(k) + ' Punkte</small></button></li>';
    }).join('') + '</ul>', actions: [{ label: 'Abbrechen' }] });
    $$('#modalBody [data-pickex]').forEach(function (b) { b.addEventListener('click', function () {
      state.museum.items[slot] = b.dataset.pickex; closeModal(); sfx.fanfare(); vibrate([15, 30]);
      toast(esc(dinoName(b.dataset.pickex)) + ' steht jetzt im Museum.', 'i-star'); save(); renderMuseum(); renderHud();
    }); });
  }
  function penIncome(p) { return penBase(p) * (boostOn() ? 2 : 1); }
  function penCap(p) { return penBase(p) * (PEN_CAP_SECONDS + 300 * labLv('store')); }
  function boostCost() { return Math.max(100, Math.round(state.pens.reduce(function (s, p) { return s + penBase(p); }, 0) * 280)); }
  function levelMult(l) { return 1 + 0.4 * (l - 1); }
  function penUpCost(p) { return Math.round(dinoIncome(p.dino) * 150 * Math.pow(2.1, p.level - 1)); }
  function sitePens(site) { return state.pens.filter(function (p) { return p.site === site; }); }
  function buildCost(site) { return Math.round(150 * SITE_MULT[site] * Math.pow(2.5, Math.max(0, sitePens(site).length - 1))); }
  function ensureParks() { SITE_ORDER.forEach(function (k) { if (state.sites[k] && !sitePens(k).length) state.pens.push({ site: k, dino: null, level: 1, stored: 0 }); }); }
  function totalIncome() { return state.pens.reduce(function (s, p) { return s + penIncome(p); }, 0); }
  function freePen(site) { for (var i = 0; i < state.pens.length; i++) if (!state.pens[i].dino && state.pens[i].site === site) return i; return -1; }
  function freeFor(k) { return freePen(spec(k).site); }
  function curLayer() { return state.layer[state.site]; }
  function depthScale(n) { return 1 + 0.15 * (n - 1); }

  // ---------- Feld (eine Ebene) ----------
  function newField(site, n) {
    var S = SITES[site], cells = COLS * ROWS, tiles = [], i;
    var lo = Math.min(5, S.depth[0] + Math.floor((n - 1) / 4)), hi = Math.min(6, S.depth[1] + Math.floor((n - 1) / 3));
    if (lo > hi) lo = hi;
    for (i = 0; i < cells; i++) { var d = rnd(lo, hi); tiles.push({ d: d, max: d, item: null }); }
    // Je tiefer, desto häufiger die selteneren Arten des Fundorts
    var w = S.w; // 3 häufige je 20 %, 2 seltene je 15 %, 1 legendäre 10 %
    var spots = shuffle(Array.from({ length: cells }, function (_, j) { return j; }));
    var items = [], nb = Math.min(8, 5 + Math.floor(n / 4)), sc = depthScale(n);
    for (i = 0; i < nb; i++) { var sp = pick(w), v = rollVar(), bk = bkey(sp, v), pt = partDef(bk, randomPart(bk)); items.push({ t: 'bone', sp: sp, v: v, part: pt.id, shape: pt.shape }); }
    for (i = 0; i < 3; i++) items.push({ t: 'coin', n: Math.round(rnd(S.coins[0], S.coins[1]) * sc) });
    if (n % 2 === 1 || Math.random() < 0.5) items.push({ t: 'amber', n: Math.round(S.coins[1] * 3 * sc) });
    for (i = 0; i < 3; i++) items.push({ t: 'stone' });
    if (Math.random() < 0.22) items[items.length - 1] = { t: 'cave', n: Math.round(S.coins[1] * 2 * sc) };
    if ((state.mapParts || 0) < 4 && Math.random() < 0.18) items[items.length - 2] = { t: 'map' };
    items.forEach(function (it, j) {
      var t = tiles[spots[j]];
      t.item = it;
      if (it.t === 'bone' && t.max < hi) { t.d = t.max = t.max + 1; } // Knochen liegen eher tief
    });
    var nf = { id: state.nextId++, site: site, layer: n, tiles: tiles, done: false };
    // Wasseradern: erst abpumpen, dann graben
    if (Math.random() < ({ jungle: 0.6, ice: 0.5 }[site] || 0.25)) {
      shuffle(Array.from({ length: cells }, function (_, j) { return j; })).slice(0, rnd(3, 5)).forEach(function (j) { tiles[j].w = 2; });
    }
    // Erdbeben lockert den Boden
    if (n > 1 && Math.random() < 0.1) { nf.quake = true; tiles.forEach(function (t) { if (t.d > 1) { t.d--; t.max = t.d; } }); }
    return nf;
  }
  function field() {
    var f = state.fields[state.site];
    if (!f || f.layer !== curLayer()) f = state.fields[state.site] = newField(state.site, curLayer());
    return f;
  }
  function remaining(f) { return f.tiles.filter(function (t) { return t.item && t.item.t !== 'stone' && t.d > 0; }).length; }

  // ---------- Wetter, Ereignisse ----------
  function hashStr(str) { var h = 7; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 1000003; return h; }
  var WEATHER = {
    sun:   { name: 'Sonnig',  icon: 'i-sun',   desc: 'Ganz normales Grabewetter.' },
    rain:  { name: 'Regen',   icon: 'i-rain',  desc: 'Weicher Boden: eine Schicht mehr pro Tipp. Knochen werden aber schmutziger.' },
    heat:  { name: 'Hitze',   icon: 'i-heat',  desc: 'Knochen trocknen doppelt so schnell, Münzfunde +25 %.' },
    snow:  { name: 'Schnee',  icon: 'i-snow',  desc: 'Münzfunde +50 %.' },
    storm: { name: 'Gewitter', icon: 'i-storm', desc: 'Silber-, Gold- und Regenbogenknochen doppelt so häufig.' }
  };
  var SITE_WEATHER = { sand: ['sun', 'heat', 'rain', 'sun'], canyon: ['sun', 'heat', 'storm', 'heat'], jungle: ['rain', 'storm', 'sun', 'rain'],
    volcano: ['heat', 'storm', 'heat', 'sun'], ice: ['snow', 'sun', 'storm', 'snow'], crystal: ['sun', 'storm', 'snow', 'sun'] };
  var WX_PERIOD = 20 * 60 * 1000;
  function weatherOf(site) { var l = SITE_WEATHER[site || state.site]; return l[hashStr((site || state.site) + Math.floor(Date.now() / WX_PERIOD)) % l.length]; }
  function wxLeft() { return WX_PERIOD - Date.now() % WX_PERIOD; }
  function isGoldenDay() { return hashStr('gold' + dayKey()) % 5 === 0; }
  function luckEvent() { return (weatherOf() === 'storm' ? 2 : 1) * (isGoldenDay() ? 2 : 1) * weekLuck(); }
  var WEEK_EVENTS = [
    { id: 'glitter', name: 'Glitzer-Woche', icon: 'i-sparkle', desc: 'Silber-, Gold- und Regenbogenknochen 1,5-mal so häufig.' },
    { id: 'crate', name: 'Kisten-Woche', icon: 'i-gift', desc: 'Alle Knochenkisten kosten nur die Hälfte.' },
    { id: 'fest', name: 'Park-Fest', icon: 'i-people', desc: 'Doppelt so viele Besucher in allen Gehegen.' },
    { id: 'tools', name: 'Werkzeug-Woche', icon: 'i-hammer', desc: 'Spezialwerkzeuge laden doppelt so schnell auf.' },
    { id: 'fossil', name: 'Fossilien-Woche', icon: 'i-star', desc: 'Fundstücke für die Vitrine doppelt so häufig.' },
    { id: 'egg', name: 'Eier-Woche', icon: 'i-egg', desc: 'Eier schlüpfen doppelt so schnell.' }
  ];
  function weekNo() { return Math.floor((Date.now() / 86400000 + 3) / 7); }
  function weekEvent() { return WEEK_EVENTS[weekNo() % WEEK_EVENTS.length]; }
  function weekIs(id) { return weekEvent().id === id; }
  function weekLeftDays() { var d = (Date.now() / 86400000 + 3) % 7; return Math.max(1, Math.ceil(7 - d)); }
  function weekLuck() { return weekIs('glitter') ? 1.5 : 1; }
  function coinWx() { var w = weatherOf(); return w === 'snow' ? 1.5 : w === 'heat' ? 1.25 : 1; }

  // ---------- Spezialwerkzeuge ----------
  var TOOLS = [
    { id: 'shovel', name: 'Schaufel', icon: 'i-shovel', desc: 'Normal graben, auch per Wischen.' },
    { id: 'hammer', name: 'Hammer',   icon: 'i-hammer', max: 5, price: 20, desc: 'Schlägt ein Feld mit einem Schlag ganz frei.' },
    { id: 'pick',   name: 'Spitzhacke', icon: 'i-pick', max: 3, price: 45, desc: 'Gräbt eine ganze Reihe um 2 Schichten tiefer.' },
    { id: 'dyn',    name: 'Dynamit',  icon: 'i-dyn',    max: 2, price: 90, desc: 'Sprengt ein 3×3-Feld komplett frei.' },
    { id: 'xray',   name: 'Röntgen',  icon: 'i-xray',   max: 3, price: 35, desc: 'Zeigt 4 Sekunden lang alle Funde unter der Erde.' }
  ];
  var TOOL_REFILL_BASE = 3 * 60 * 1000;
  function toolRefill() { return TOOL_REFILL_BASE / (weekIs('tools') ? 2 : 1); }
  function toolDef(id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; }
  function toolPrice(t) { return Math.round(t.price * SITE_MULT[state.site]); }
  function toolMax(d) { return d.max ? d.max + labLv('tools') : 0; }
  function refillTools() {
    var T = state.tools, now = Date.now();
    if (!T.t) { T.t = now; return; }
    var TOOL_REFILL = toolRefill(), n = Math.floor((now - T.t) / TOOL_REFILL); if (n < 1) return;
    var full = true;
    TOOLS.forEach(function (d) { if (toolMax(d)) { T[d.id] = Math.min(toolMax(d), T[d.id] + n); if (T[d.id] < toolMax(d)) full = false; } });
    T.t = full ? now : T.t + n * TOOL_REFILL;
  }
  function renderTools() {
    var bar = $('#toolBar'); if (!bar) return;
    refillTools();
    var allFull = TOOLS.every(function (d) { return !toolMax(d) || state.tools[d.id] >= toolMax(d); });
    var left = Math.max(0, toolRefill() - (Date.now() - state.tools.t)), mm = Math.floor(left / 60000), ss = Math.floor(left / 1000) % 60;
    bar.innerHTML = TOOLS.map(function (d) {
      var n = toolMax(d) ? state.tools[d.id] : -1, sel = state.tool === d.id, empty = toolMax(d) && n < 1;
      var dots = ''; if (toolMax(d)) for (var k = 0; k < toolMax(d); k++) dots += '<i class="' + (k < n ? 'on' : '') + '"></i>';
      return '<button type="button" class="tool' + (sel ? ' sel' : '') + (empty ? ' empty' : '') + '" data-tool="' + d.id + '" aria-pressed="' + sel + '" title="' + esc(d.desc) + '" aria-label="' + esc(d.name + ': ' + d.desc + (toolMax(d) ? ' ' + n + ' von ' + toolMax(d) + ' Ladungen.' : '') + (empty ? ' Leer, nachkaufen für ' + toolPrice(d) + ' Münzen.' : '')) + '">' +
        icon(d.icon) + '<span class="tn">' + d.name + '</span>' + (toolMax(d) ? (empty ? coinPrice(toolPrice(d)) : '<span class="charges">' + dots + '</span>') : '') + '</button>';
    }).join('') + '<span class="tool-refill">' + (allFull ? 'Alle Werkzeuge voll' : '+1 Ladung in ' + mm + ':' + ('0' + ss).slice(-2)) + '</span>';
    var hint = $('#toolHint'), cur = toolDef(state.tool);
    hint.hidden = state.tool === 'shovel';
    hint.innerHTML = state.tool === 'shovel' ? '' : icon(cur.icon) + '<span><b>' + cur.name + ' bereit:</b> Tippe auf ein Feld. ' + esc(cur.desc) + '</span>';
  }
  function chooseTool(id) {
    var d = toolDef(id); if (!d) return;
    if (id === 'shovel' || state.tool === id) { state.tool = 'shovel'; sfx.click(); renderTools(); return; }
    if (state.tools[id] < 1) {
      var c = toolPrice(d); if (state.coins < c) { toast('Zu wenig Münzen für ' + d.name + ' (' + fmt(c) + ')', 'i-lock'); return; }
      state.coins -= c; state.tools[id]++; renderHud(); toast(d.name + ' nachgekauft', d.icon);
    }
    if (id === 'xray') { useXray(); return; }
    state.tool = id; sfx.click(); vibrate(10); renderTools(); save();
  }
  var xrayT = 0;
  function useXray() {
    state.tools.xray--; state.stats.tools++; state.tool = 'shovel';
    var fe = $('#field'); fe.classList.add('xray'); clearTimeout(xrayT);
    tone(900, 0.4, 'sine', 0.08, 0, 1800); vibrate([10, 40, 10]);
    xrayT = setTimeout(function () { fe.classList.remove('xray'); }, 4000);
    save(); renderTools();
  }
  function useTool(i, el) {
    var f = field(), id = state.tool, cols = COLS, r = Math.floor(i / cols), c0 = i % cols, list = [];
    if (state.tools[id] < 1) { state.tool = 'shovel'; renderTools(); return; }
    state.tools[id]--; state.stats.tools++; state.tool = 'shovel';
    if (id === 'hammer') list = [[i, 99]];
    if (id === 'pick') for (var x = 0; x < cols; x++) list.push([r * cols + x, 2]);
    if (id === 'dyn') for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var rr2 = r + dy, cc = c0 + dx; if (rr2 >= 0 && rr2 < ROWS && cc >= 0 && cc < cols) list.push([rr2 * cols + cc, 99]); }
    if (id === 'dyn') { boom(el); } else if (id === 'pick') { sfx.dig(); sfx.crack(); vibrate([15, 20, 15, 20, 15]); } else { tone(120, 0.12, 'square', 0.15); sfx.crack(); vibrate(35); }
    list.forEach(function (p, k) {
      var tel = $('#field .tile[data-i="' + p[0] + '"]');
      if (tel) setTimeout(function () { dig(p[0], tel, p[1], true); }, id === 'pick' ? k * 60 : 0);
    });
    save(); renderTools();
  }
  function boom(el) {
    tone(70, 0.6, 'sawtooth', 0.2, 0, 35); noise(0.6, 0.3, 900); vibrate([60, 30, 90]);
    var fw = $('.field-wrap'); fw.classList.remove('boom'); void fw.offsetWidth; fw.classList.add('boom');
    crumbs(el, 30);
    if (canAnimate) {
      var c = center(el), fl = document.createElement('i'); fl.className = 'blast';
      fl.style.left = c.x + 'px'; fl.style.top = c.y + 'px'; fxLayer.appendChild(fl);
      fl.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(3.2)', opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = function () { fl.parentNode && fl.parentNode.removeChild(fl); };
    }
  }
  function renderWeather() {
    var w = WEATHER[weatherOf()], chip = $('#wxChip'); if (!chip) return;
    var left = Math.ceil(wxLeft() / 60000);
    chip.innerHTML = icon(w.icon) + '<span><b>' + w.name + '</b> · noch ' + left + ' Min.</span>';
    chip.title = w.desc; chip.setAttribute('aria-label', 'Wetter: ' + w.name + '. ' + w.desc + ' Wechselt in ' + left + ' Minuten.');
    var fw = $('.field-wrap'); fw.dataset.wx = weatherOf();
    var ev = [];
    if (isGoldenDay()) ev.push('<span class="ev gold">' + icon('i-sparkle') + '<span><b>Goldener Tag:</b> Sonderknochen doppelt so häufig</span></span>');
    ev = ev.concat(weekBanner());
    if (state.mapParts > 0) ev.push('<span class="ev map">' + icon('i-map') + '<span><b>Schatzkarte</b> ' + state.mapParts + '/4 Teile</span></span>');
    $('#eventRow').innerHTML = ev.join('');
    $('#eventRow').hidden = !ev.length;
  }
  function weekBanner() { var w = weekEvent(); return ['<span class="ev week">' + icon(w.icon) + '<span><b>' + w.name + ':</b> ' + esc(w.desc) + '</span></span>']; }

  // ---------- Sound ----------
  var ac = null;
  function audio() {
    if (!state.sound) return null;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    try { if (ac.state === 'suspended') { var r = ac.resume(); if (r && r.catch) r.catch(function () {}); } } catch (e) { /* egal */ }
    return ac;
  }
  function tone(freq, dur, type, vol, delay, slide) {
    try { toneRaw(freq, dur, type, vol, delay, slide); } catch (e) { /* ohne Ton weiterspielen */ }
  }
  function toneRaw(freq, dur, type, vol, delay, slide) {
    var a = audio(); if (!a) return;
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    try { noiseRaw(dur, vol, freq); } catch (e) { /* ohne Ton weiterspielen */ }
  }
  function noiseRaw(dur, vol, freq) {
    var a = audio(); if (!a) return;
    var len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8; g.gain.value = vol || 0.3;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start();
  }
  var sfx = {
    dig: function () { noise(0.12, 0.35, 700 + Math.random() * 500); },
    bone: function () { tone(523, 0.12, 'triangle', 0.18); tone(784, 0.18, 'triangle', 0.18, 0.09); },
    coin: function () { tone(988, 0.08, 'square', 0.06); tone(1319, 0.16, 'square', 0.06, 0.07); },
    amber: function () { tone(440, 0.25, 'sine', 0.15, 0, 880); },
    stone: function () { tone(160, 0.12, 'triangle', 0.15); },
    empty: function () { tone(200, 0.15, 'sawtooth', 0.06, 0, 120); },
    fanfare: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.16, i * 0.1); }); },
    roar: function () { tone(140, 0.5, 'sawtooth', 0.12, 0, 70); noise(0.4, 0.15, 300); },
    click: function () { tone(660, 0.05, 'triangle', 0.08); },
    crack: function () { noise(0.05, 0.25, 3800); tone(1900, 0.03, 'square', 0.03); },
    boing: function () { tone(220 + Math.random() * 300, 0.18, 'sine', 0.1, 0, 600 + Math.random() * 600); },
    squeak: function () { tone(1200, 0.07, 'square', 0.05, 0, 2200); tone(1800, 0.07, 'square', 0.04, 0.08, 2600); },
    whistle: function () { var up = Math.random() < 0.5; tone(up ? 400 : 1500, 0.42, 'sine', 0.1, 0, up ? 1500 : 380); },
    quack: function () { tone(330, 0.12, 'sawtooth', 0.08, 0, 240); tone(320, 0.14, 'sawtooth', 0.08, 0.15, 220); },
    blubb: function () { tone(180, 0.1, 'sine', 0.16, 0, 70); tone(260, 0.1, 'sine', 0.12, 0.1, 90); tone(340, 0.12, 'sine', 0.1, 0.2, 110); },
    silly: function () { sfx[any(['boing', 'squeak', 'whistle', 'quack', 'blubb'])](); }
  };
  // Vibration: Android/Chrome über navigator.vibrate, iPhone (ab iOS 18) über den Schalter-Trick der Taptic Engine.
  // iPads haben keinen Vibrationsmotor, dort passiert nichts.
  var hapLbl = null, rubT = 0;
  function isIPad() { return /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isIPhone() { return /iPhone|iPod/.test(navigator.userAgent); }
  function hapticKind() { return typeof navigator.vibrate === 'function' ? 'vibrate' : isIPhone() ? 'taptic' : isIPad() ? 'ipad' : 'none'; }
  function tapticTick() {
    try {
      if (!hapLbl) {
        hapLbl = document.createElement('label'); hapLbl.setAttribute('aria-hidden', 'true');
        hapLbl.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
        var inp = document.createElement('input'); inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1;
        hapLbl.appendChild(inp); document.body.appendChild(hapLbl);
      }
      hapLbl.click();
    } catch (e) { /* egal */ }
  }
  function vibrate(ms) {
    if (state && state.vib === false) return;
    if (typeof navigator.vibrate === 'function') { try { navigator.vibrate(ms); } catch (e) { /* egal */ } return; }
    if (!isIPhone()) return;
    if (typeof ms === 'number') { tapticTick(); return; }
    var t = 0; ms.forEach(function (d, i) { if (i % 2 === 0) setTimeout(tapticTick, t); t += d; });
  }
  function rumble(ms) { // gedrosselt, für Wischbewegungen
    var now = Date.now(), gap = typeof navigator.vibrate === 'function' ? 55 : 120;
    if (now - rubT < gap) return; rubT = now; vibrate(ms);
  }

  // ---------- Effekte ----------
  var fxLayer;
  var canAnimate = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function crumbs(el, n) {
    if (reduceMotion || !canAnimate) return;
    var c = center(el), cs = getComputedStyle(document.body);
    var cols = [cs.getPropertyValue('--L1'), cs.getPropertyValue('--L2'), cs.getPropertyValue('--L3')];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i'); p.className = 'crumb';
      p.style.left = c.x + 'px'; p.style.top = c.y + 'px';
      p.style.background = state.gfx === 'bwae' ? 'hsl(' + rnd(0, 359) + ' 100% 60%)' : cols[i % 3];
      fxLayer.appendChild(p);
      var ang = Math.random() * Math.PI * 2, dist = 18 + Math.random() * 34;
      var anim = p.animate([
        { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist + 'px), calc(-50% + ' + (Math.sin(ang) * dist - 20) + 'px)) rotate(' + rnd(-180, 180) + 'deg)', opacity: 1, offset: 0.5 },
        { transform: 'translate(calc(-50% + ' + Math.cos(ang) * dist * 1.3 + 'px), calc(-50% + ' + (Math.sin(ang) * dist + 26) + 'px)) rotate(' + rnd(-360, 360) + 'deg)', opacity: 0 }
      ], { duration: 520 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.4,1)' });
      anim.onfinish = p.remove.bind(p);
    }
  }
  function floaty(el, text, cls) {
    if (!canAnimate) return;
    var c = center(el), p = document.createElement('span');
    p.className = 'floaty ' + (cls || ''); p.textContent = text; p.style.left = c.x + 'px'; p.style.top = c.y + 'px';
    fxLayer.appendChild(p);
    var a = p.animate([{ opacity: 0, translate: '0 6px', scale: .8 }, { opacity: 1, translate: '0 -18px', scale: 1, offset: .25 }, { opacity: 0, translate: '0 -54px', scale: 1 }],
      { duration: reduceMotion ? 900 : 1100, easing: 'ease-out' });
    a.onfinish = p.remove.bind(p);
  }
  function fly(fromEl, toEl, sym, done) {
    if (reduceMotion || !toEl || !canAnimate) { if (done) done(); return; }
    var a = center(fromEl), b = center(toEl);
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'flyer'); s.innerHTML = '<use href="#' + sym + '"/>';
    s.style.left = (a.x - 17) + 'px'; s.style.top = (a.y - 17) + 'px';
    fxLayer.appendChild(s);
    var dx = b.x - a.x, dy = b.y - a.y;
    var anim = s.animate([
      { transform: 'translate(0,0) scale(.6) rotate(0)' },
      { transform: 'translate(' + dx * 0.35 + 'px,' + (dy * 0.35 - 80) + 'px) scale(1.3) rotate(160deg)', offset: .4 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5) rotate(360deg)', opacity: .7 }
    ], { duration: 760, easing: 'cubic-bezier(.45,0,.3,1)' });
    anim.onfinish = function () { s.remove(); if (done) done(); };
  }
  function bump(el) { if (!el) return; el.classList.remove('bump', 'pulse'); void el.offsetWidth; el.classList.add(el.classList.contains('stat') ? 'pulse' : 'bump'); }

  // ---------- Toasts & Modal ----------
  function toast(html, sym) {
    var box = $('#toasts');
    if ($$('.toast:not(.out)', box).some(function (x) { return x.dataset.msg === html; })) return;
    var t = document.createElement('div'); t.dataset.msg = html;
    if (state && state.gfx === 'bwae') html = '<b class="shout">' + any(BW_SHOUTS) + '</b> ' + html;
    t.className = 'toast'; t.innerHTML = (sym ? icon(sym) : '') + '<span>' + html + '</span>';
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 240); }, 2600);
  }
  var modal = $('#modal');
  function closeModal() {
    try { if (typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open'); } catch (e) { modal.removeAttribute('open'); }
  }
  function showModal(o) {
    $('#modalArt').innerHTML = o.art || '';
    $('#modalTitle').textContent = o.title;
    $('#modalBody').innerHTML = o.body || '';
    var act = $('#modalActions'); act.innerHTML = '';
    (o.actions || [{ label: 'Weiter', primary: true }]).forEach(function (a, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + (a.primary ? 'primary' : 'ghost') + (a.danger ? ' danger' : '');
      b.innerHTML = (a.icon ? icon(a.icon) : '') + '<span>' + esc(a.label) + '</span>';
      b.addEventListener('click', function () { closeModal(); if (a.run) a.run(); });
      act.appendChild(b);
      if (i === 0 && a.primary) setTimeout(function () { b.focus(); }, 30);
    });
    try { if (typeof modal.showModal === 'function') { if (!modal.open) modal.showModal(); } else modal.setAttribute('open', ''); } catch (e) { modal.setAttribute('open', ''); }
  }

  // ---------- Ansichten ----------
  var view = 'dig';
  function setView(v) {
    if (view && view !== v) {
      if (view === 'bones') { if (artObs) artObs.disconnect(); ['#boneList', '#album', '#museum'].forEach(function (s) { var el = $(s); if (el) el.innerHTML = ''; }); }
      if (view === 'park') { var pe = $('#pens'); if (pe) pe.innerHTML = ''; }
      if (view === 'wash') { var wq = $('#washQueue'); if (wq) wq.innerHTML = ''; }
    }
    view = v;
    $$('.view').forEach(function (s) { s.hidden = s.id !== 'view-' + v; });
    var tv = v === 'map' ? 'dig' : v;
    $$('.tab').forEach(function (t) { if (t.dataset.view === tv) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    $$('.dseg button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.go === v ? 'true' : 'false'); });
    safe(function () {
      if (v === 'wash') renderWash();
      if (v === 'dig') renderDig();
      if (v === 'map') renderMap();
      if (v === 'bones') renderBones();
      if (v === 'park') renderPark();
      if (v === 'shop') renderShop();
    });
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  // HUD
  function setTxt(el, t) { if (el && el.textContent !== String(t)) el.textContent = t; }
  function setBadge(el, n) { if (!el) return; if (el.hidden !== !n) el.hidden = !n; setTxt(el, n); }
  function renderHud() {
    setTxt($('#coinText'), fmt(state.coins));
    var inc = totalIncome();
    setTxt($('#incomeText'), inc ? '+' + fmt(inc) + '/s' : '');
    var n = curLayer();
    setTxt($('#depthText'), 'Ebene ' + n);
    setTxt($('#depthSub'), (n * METERS_PER_LAYER) + ' m · ' + SITES[state.site].name);
    setBadge($('#washBadge'), state.dirty.length);
    var ready = activeKeys().filter(function (k) { return placeable(k).length > 0 || ((isAlive(k) && freeFor(k) >= 0) || (isComplete(k) && !isAlive(k))); }).length;
    setBadge($('#boneBadge'), ready);
    var full = state.pens.filter(function (p) { return p.dino && p.stored >= penCap(p) * 0.999; }).length;
    setBadge($('#parkBadge'), full);
    setBadge($('#shopBadge'), ACH.filter(achReady).length + questReadyCount());
  }

  // ---------- Grabung ----------
  function itemName(it) {
    if (it.t === 'bone') return partLabel(bkey(it.sp, it.v), it.part) + (it.dirty ? ' (schmutzig)' : '');
    if (it.t === 'coin') return it.n + ' Münzen';
    if (it.t === 'amber') return 'Bernstein, ' + it.n + ' Münzen wert';
    if (it.t === 'cave') return 'Höhle mit Knochen und Münzen';
    if (it.t === 'map') return 'Stück einer Schatzkarte';
    return 'Gestein';
  }
  function tileLabel(t, i) {
    var pos = 'Reihe ' + (Math.floor(i / COLS) + 1) + ', Feld ' + (i % COLS + 1) + ': ';
    if (t.d > 0) return pos + 'noch ' + t.d + (t.d === 1 ? ' Schicht' : ' Schichten');
    if (!t.item) return pos + 'leer';
    return pos + itemName(t.item) + (t.item.dirty ? ', antippen zum Säubern' : '');
  }
  function itemSym(it) { return { bone: 'g-bone', coin: 'g-coin', amber: 'g-amber', stone: 'g-stone', cave: 'g-cave', map: 'g-map' }[it.t]; }
  function itemHTML(it) {
    var sym = itemSym(it);
    var cls = it.dirty ? 'item dirty' : 'item taken';
    return '<span class="' + cls + (it.v && it.v !== 'n' ? ' v-' + it.v : '') + '">' + icon(sym) + (it.t === 'bone' ? '<i class="tint" style="background:' + spec(it.sp).c + '"></i>' : '') +
      (it.dirty ? '<i class="brush-hint">' + icon('i-brush') + '</i>' : '') + '</span>';
  }
  var CRACKS = [
    'M20 20l-5-6-1-6-4-4M20 20l7-3 6 2 5-2',
    'M20 20l2 8-3 6 1 5M20 20l-8 4-6-1-5 3',
    'M15 14l-6 1-4-3M26 15l3-6 5-3M27 27l6 2 4 5',
    'M20 20l-3-9 3-6-1-4M12 28l-4 5-4 1M30 11l5-2',
    'M20 20l9 8 1 6 4 3M9 18l-5-4M23 32l1 6'
  ];
  function crackSVG(t, i, fresh) {
    var n = Math.min(t.hits || 0, CRACKS.length);
    if (!n) return '';
    var rot = (i * 67) % 360, paths = '';
    for (var k = 0; k < n; k++) {
      var cls = fresh && k === n - 1 ? ' new' : '';
      paths += '<path class="dark' + cls + '" d="' + CRACKS[k] + '"/><path class="light' + cls + '" d="' + CRACKS[k] + '"/>';
    }
    return '<svg class="cracks" viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(' + rot + ' 20 20)">' + paths + '</g></svg>';
  }
  function updateTile(el, t, i, fresh) {
    el.dataset.d = t.d;
    var hintAt = state.up.detector ? 2 : 1;
    el.classList.toggle('glint', !!(t.item && t.item.t !== 'stone' && t.d > 0 && t.d <= hintAt));
    var layers = '';
    if (t.d > 0) { layers = '<span class="layers">'; for (var j = 0; j < t.d; j++) layers += '<i></i>'; layers += '</span>'; }
    var xr = t.d > 0 && t.item && t.item.t !== 'stone' ? '<span class="xr">' + icon(itemSym(t.item)) + '</span>' : '';
    el.innerHTML = t.d > 0 ? crackSVG(t, i, fresh) + layers + xr + (t.w > 0 ? '<i class="water w' + t.w + '"></i>' : '') : (t.item ? itemHTML(t.item) : '');
    el.classList.toggle('wet', t.w > 0 && t.d > 0);
    el.setAttribute('aria-label', tileLabel(t, i) + (t.w > 0 && t.d > 0 ? ', Wasser: noch ' + t.w + '-mal abpumpen' : '') + (t.d > 0 && t.hits ? ', rissig' : ''));
  }
  function renderSites(box) {
    box.innerHTML = '<span class="where">' + icon('i-pin') + '<span><b>' + esc(SITES[state.site].name) + '</b> · Ebene ' + curLayer() + ' von ' + LEVELS + '</span></span>';
  }
  function switchSite(k) {
    state.site = k; sfx.click(); save(); renderHud();
    if (view === 'dig') renderDig(); else setView('dig');
  }
  function levelsDone(s, k) { var st = (s.stars && s.stars[k]) || {}, n = 0; for (var i = 1; i <= LEVELS; i++) if (st[i] > 0) n++; return n; }
  function siteComplete(k) { return levelsDone(state, k) >= LEVELS; }
  function unlockText(k) {
    var u = SITES[k].unlock;
    return u ? 'Schaffe alle ' + LEVELS + ' Ebenen in ' + SITES[u.site].name + ' (' + levelsDone(state, u.site) + '/' + LEVELS + ' geschafft).' : '';
  }
  function nextUnlock() {
    for (var i = 0; i < SITE_ORDER.length; i++) {
      var k = SITE_ORDER[i], u = SITES[k].unlock;
      if (!state.sites[k] && u && u.site === state.site) return { site: k, done: levelsDone(state, u.site) };
    }
    return null;
  }
  function renderDig() {
    document.body.dataset.site = state.site;
    renderSites($('#siteChips'));
    var f = field(), box = $('#field');
    box.innerHTML = '';
    box.style.setProperty('--depth', Math.max(0.7, 1 - 0.03 * (f.layer - 1)));
    f.tiles.forEach(function (t, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tile'; b.dataset.i = i;
      b.style.setProperty('--h', rnd(0, 359));
      updateTile(b, t, i);
      box.appendChild(b);
    });
    renderDigInfo(); renderTools(); renderWeather();
    if (f.quake && !f.quakeShown) {
      f.quakeShown = true; save();
      var fw = $('.field-wrap'); fw.classList.remove('quake'); void fw.offsetWidth; fw.classList.add('quake');
      noise(0.9, 0.2, 200); vibrate([80, 40, 80, 40, 120]);
      toast('Erdbeben! Der Boden in dieser Ebene ist gelockert: jedes Feld hat eine Schicht weniger.', 'i-layers');
    }
  }
  function renderDigInfo() {
    var f = field(), r = remaining(f), n = f.layer, S = SITES[state.site];
    $('#digInfo').textContent = f.done ? 'Ebene ' + n + ' ist abgesucht. Weiter nach unten!'
      : (state.stats.dug === 0 ? 'Tippe oder wische über den Boden, um zu graben. Glitzern verrät einen Fund.'
      : 'Noch ' + r + (r === 1 ? ' Fund' : ' Funde') + ' in dieser Ebene.');
    $('#layerName').textContent = 'Ebene ' + n + ' · ' + (n * METERS_PER_LAYER) + ' m tief · ' + S.soil;
    var nu = nextUnlock();
    $('#layerNext').innerHTML = nu ? icon('i-lock') + esc(SITES[nu.site].name) + ': ' + nu.done + '/' + LEVELS + ' Ebenen geschafft' : '';
    $('#fieldDone').hidden = !f.done;
    if (f.done) {
      $('#fieldBonus').innerHTML = 'Bonus: ' + coinPrice(f.bonus || layerBonus(n)) + (f.again ? ' <small>(Wiederholung: halber Bonus)</small>' : '');
      $('#nextFieldLabel').textContent = n < LEVELS ? 'Tiefer graben: Ebene ' + (n + 1) : 'Zur Levelkarte';
    }
    $('#deeperLabel').textContent = n < LEVELS ? 'Tiefer graben' : 'Levelkarte';
    $('#replayBtn').hidden = f.done || state.stats.dug === 0;
    $('#deeperBtn').classList.toggle('primary', f.done);
    $('#deeperBtn').classList.toggle('ghost', !f.done);
  }
  function layerBonus(n) { return Math.round(SITES[state.site].bonus * (1 + 0.25 * (n - 1))); }

  // Graben per Tippen und Wischen
  var swipe = null, pendingClean = null;
  function digTileEl(el, first) {
    var f = field(), i = +el.dataset.i, t = f.tiles[i];
    if (!t) return;
    if (t.d > 0) { if (first && state.tool !== 'shovel') useTool(i, el); else if (first || state.tool === 'shovel') dig(i, el); }
    else if (first && t.item && t.item.dirty) {
      var e = entryFor(f.id, i);
      if (e) pendingClean = e.id;
    }
  }
  function dig(i, el, amt, quiet) {
    var f = field(), t = f.tiles[i];
    if (!t || t.d <= 0 || f.done) return;
    state.stats.dug++; gainXP(1);
    if (t.w > 0 && !amt) { // Wasserader: erst abpumpen
      t.w--; sfx.blubb(); vibrate([8, 20, 8]);
      floaty(el, t.w ? 'Pumpen …' : 'Trocken!', 'water');
      splash(el);
      updateTile(el, t, i, true); save(); return;
    }
    t.w = 0;
    t.d = Math.max(0, t.d - (amt || (power() + (weatherOf() === 'rain' ? 1 : 0))));
    t.hits = (t.hits || 0) + 1;
    if (!quiet) { sfx.dig(); sfx.crack(); vibrate(t.d === 0 ? 18 : 6 + Math.min(10, t.d * 2)); }
    if (state.gfx === 'bwae') {
      el.style.setProperty('--h', rnd(0, 359));
      el.style.setProperty('--blob', blob());
      sfx.silly();
      if (Math.random() < 0.22) floaty(el, any(BW_WORDS), 'bwae-word');
    }
    crumbs(el, state.gfx === 'bwae' ? 16 : 9);
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    updateTile(el, t, i, true);
    if (t.d === 0) reveal(f, t, i, el);
    if (!f.done && remaining(f) === 0) finishField();
    renderDigInfo(); renderHud();
    save();
  }
  function splash(el) {
    if (reduceMotion || !canAnimate) return;
    var c = center(el);
    for (var k = 0; k < 8; k++) {
      var p = document.createElement('i'); p.className = 'crumb drop';
      p.style.left = c.x + 'px'; p.style.top = c.y + 'px'; fxLayer.appendChild(p);
      var a = -Math.PI / 2 + (Math.random() - .5) * 2.2, dd = 20 + Math.random() * 26;
      p.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * dd + 'px), calc(-50% + ' + (Math.sin(a) * dd + 30) + 'px))', opacity: 0 }], { duration: 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = p.remove.bind(p);
    }
  }
  function flagEntry(e) {
    var lvl = SITE_ORDER.indexOf(e.site) + (e.layer || 1) / 10;
    if (Math.random() < 0.1 + 0.02 * lvl) e.broken = Math.random() < 0.6 ? 2 : 3;
    if (Math.random() < 0.08 + 0.02 * lvl) e.damaged = true;
    return e;
  }
  function addFound(sp, v, site, layer, fid) {
    var bk = bkey(sp, v), pt = partDef(bk, randomPart(bk));
    var entry = { id: state.nextId++, sp: sp, v: v, part: pt.id, shape: pt.shape, site: site, layer: layer, field: fid, i: -1 };
    flagEntry(entry); state.dirty.push(entry); state.seen[sp] = true; if (v !== 'n') state.stats.special++;
    return entry;
  }
  function caveFind(f, el, it) {
    var a = addFound(pick(SITES[f.site].w), rollVar(), f.site, f.layer, 'höhle'), b = addFound(pick(SITES[f.site].w), rollVar(), f.site, f.layer, 'höhle');
    var cn = Math.round(it.n * coinWx());
    sfx.fanfare(); vibrate([20, 30, 20, 30, 50]); floaty(el, 'Höhle!', 'gold');
    fly(el, $('#coinStat'), 'g-coin', function () { addCoins(cn); });
    bump($('.tab[data-view="wash"]'));
    toast('Eine Höhle! Darin: ' + esc(partLabel(bkey(a.sp, a.v), a.part)) + ', ' + esc(partLabel(bkey(b.sp, b.v), b.part)) + ' und ' + fmt(cn) + ' Münzen.', 'i-sparkle');
  }
  function mapFind(el) {
    state.mapParts = Math.min(4, (state.mapParts || 0) + 1);
    sfx.amber(); vibrate([15, 30, 15]); floaty(el, 'Kartenteil ' + state.mapParts + '/4', 'gold');
    if (state.mapParts >= 4) {
      var prize = Math.round(SITES[bestSite()].bonus * 8);
      state.mapParts = 0; state.stats.treasures++; gainXP(100);
      setTimeout(function () {
        sfx.fanfare(); vibrate([30, 40, 30, 40, 80]); addCoins(prize);
        showModal({ title: 'Schatz gefunden!', body: '<div class="fossil-big">' + treasureSVG() + '</div><p>Die Schatzkarte ist komplett. Du folgst dem Kreuz und gräbst eine Truhe mit <b>' + fmt(prize) + ' Münzen</b> aus!</p>',
          actions: [{ label: 'Juhu!', primary: true, icon: 'i-gift' }] });
      }, 500);
    } else toast('Ein Stück Schatzkarte! ' + state.mapParts + ' von 4. Ist sie komplett, wartet ein Schatz.', 'i-map');
    renderWeather();
  }
  function treasureSVG() {
    return '<svg class="fossil-ic" viewBox="0 0 48 48" aria-hidden="true"><path d="M7 20h34v20H7Z" fill="#a16207"/><path d="M7 20c0-8 6-12 17-12s17 4 17 12Z" fill="#ca8a04"/><path d="M7 20h34v4H7Z" fill="#713f12"/>' +
      '<path d="M21 22h6v8h-6Z" fill="#fde047" stroke="#713f12" stroke-width="1.5"/><path d="M14 14l3-3M34 14l-3-3M24 8v-4" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/><path d="M10 26h28M10 33h28" stroke="rgb(0 0 0 / .2)" stroke-width="1.2"/><path d="M10 12c3-2 7-3 10-3" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
  }
  function reveal(f, t, i, el) {
    var it = t.item, span = el.querySelector('.item');
    if (span) span.classList.remove('taken');
    if (!it) return;
    if (it.t === 'bone') {
      it.dirty = true;
      var entry = { id: state.nextId++, sp: it.sp, v: it.v || 'n', part: it.part, shape: it.shape, site: f.site, layer: f.layer, field: f.id, i: i };
      state.seen[it.sp] = true;
      if (entry.v !== 'n') { state.stats.special++; setTimeout(function () { sfx.fanfare(); toast(VARS[entry.v].name + '-Knochen gefunden! Ein ganzes ' + VARS[entry.v].name + '-Skelett bringt ' + VARS[entry.v].mult + 'x Geld.', 'i-sparkle'); }, 300); }
      flagEntry(entry); state.dirty.push(entry);
      updateTile(el, t, i);
      sfx.bone(); vibrate(20);
      floaty(el, partLabel(bkey(it.sp, it.v), it.part) + '!', 'gold');
      bump($('.tab[data-view="wash"]'));
      if (!state.stats.cleaned && state.dirty.length === 1) setTimeout(function () { toast('Knochen gefunden! Waschen kannst du ihn im Tab <b>Waschen</b>.', 'i-drop'); }, 600);
      return;
    }
    if (it.t === 'coin') {
      var cn = Math.round(it.n * coinWx());
      sfx.coin(); floaty(el, '+' + cn, 'gold'); vibrate([10, 40, 10]);
      fly(el, $('#coinStat'), 'g-coin', function () { addCoins(cn); });
    } else if (it.t === 'cave') {
      it.dirty = false; caveFind(f, el, it);
    } else if (it.t === 'map') {
      mapFind(el);
    } else if (it.t === 'amber') {
      sfx.amber(); floaty(el, 'Bernstein! +' + it.n, 'gold');
      fly(el, $('#coinStat'), 'g-amber', function () { addCoins(it.n); });
    } else {
      var fz = Math.random() < (weekIs('fossil') ? 0.24 : 0.12) ? findFossil(el) : null;
      if (!fz) { sfx.stone(); floaty(el, 'Nur Gestein'); vibrate([25, 30, 15]); }
    }
    setTimeout(function () { if (span && !it.dirty) span.classList.add('taken'); }, 900);
  }
  function finishField() {
    var f = field(); f.done = true; state.stats.layers++; gainXP(25);
    var k = f.site, n = f.layer, bonus = layerBonus(n);
    f.again = state.stars[k][n] === 3;
    if (f.again) bonus = Math.round(bonus / 2);
    f.bonus = bonus;
    state.stars[k][n] = 3;
    if (n < LEVELS) state.max[k] = Math.max(state.max[k], n + 1);
    save();
    setTimeout(function () {
      addCoins(bonus); sfx.fanfare();
      toast(f.again ? 'Ebene ' + n + ' nochmal geschafft: +' + bonus + ' Münzen' : n < LEVELS ? 'Ebene ' + n + ' geschafft: +' + bonus + ' Münzen' : SITES[k].name + ' komplett geschafft! +' + bonus + ' Münzen', n < LEVELS ? 'g-coin' : 'i-star');
      checkUnlocks();
    }, 700);
  }
  function askDeeper() {
    if (curLayer() >= LEVELS) { sfx.click(); setView('map'); return; }
    var f = field(), r = remaining(f);
    if (!f.done && r > 0) {
      showModal({ title: 'Schon tiefer graben?', body: '<p>In Ebene ' + f.layer + ' liegen noch ' + r + (r === 1 ? ' Fund' : ' Funde') + '. Die bleiben dann im Boden.</p>',
        actions: [{ label: 'Hier weitergraben', primary: true, icon: 'i-shovel' }, { label: 'Tiefer graben', icon: 'i-layers', run: deeper }] });
    } else deeper();
  }
  function deeper() {
    var k = state.site, n = curLayer();
    if (n >= LEVELS) { setView('map'); return; }
    if (!(state.stars[k][n] > 0)) state.stars[k][n] = 1; // früher weitergegangen: ein Stern
    state.layer[k] = n + 1;
    state.max[k] = Math.max(state.max[k], n + 1);
    delete state.fields[state.site];
    tone(330, 0.3, 'sine', 0.12, 0, 160); noise(0.35, 0.25, 400);
    save(); renderHud(); renderDig();
    var w = $('.field-wrap'); w.classList.remove('descend'); void w.offsetWidth; w.classList.add('descend');
    var first = $('#field .tile'); if (first) first.focus({ preventScroll: true });
    checkUnlocks();
  }
  function restartLevel(ask) {
    var f = field(), r = remaining(f);
    if (ask && !f.done && r > 0) {
      showModal({ title: 'Ebene ' + f.layer + ' neu starten?', body: '<p>Hier liegen noch ' + r + (r === 1 ? ' Fund' : ' Funde') + '. Beim Neustart wird die Ebene neu verbuddelt, mit neuen Funden.</p>',
        actions: [{ label: 'Neu starten', primary: true, icon: 'i-refresh', run: function () { restartLevel(false); } }, { label: 'Weitergraben', icon: 'i-shovel' }] });
      return;
    }
    delete state.fields[state.site];
    sfx.click(); tone(440, 0.2, 'sine', 0.1, 0, 220);
    save(); renderHud(); renderDig();
    var w = $('.field-wrap'); w.classList.remove('descend'); void w.offsetWidth; w.classList.add('descend');
    toast('Ebene ' + curLayer() + ' neu gestartet', 'i-refresh');
  }
  function checkUnlocks() {
    SITE_ORDER.forEach(function (k) {
      var u = SITES[k].unlock;
      if (state.sites[k] || !u || !siteComplete(u.site)) return;
      state.sites[k] = true; ensureParks(); save();
      sfx.fanfare();
      showModal({ title: 'Neuer Fundort: ' + SITES[k].name, body: '<p>' + esc(SITES[k].desc) + '</p><p>Du kannst jederzeit oben zwischen den Fundorten wechseln. Jeder merkt sich seine Tiefe.</p>',
        actions: [{ label: 'Dorthin wechseln', primary: true, icon: 'i-pin', run: function () { switchSite(k); } }, { label: 'Hier bleiben', icon: 'i-shovel', run: renderDig }] });
    });
  }
  function addCoins(n) { state.coins += n; bump($('#coinStat')); renderHud(); }

  // ---------- Levelkarte ----------
  var ROW_H = 106, DECOS = ['g-bone', 'g-stone', 'g-amber', 'g-coin'];
  function lvlPos(i, wi) { return { x: Math.round((50 + 30 * Math.sin(i * 1.05 + wi * 1.7)) * 10) / 10, y: 64 + i * ROW_H }; }
  function starsHTML(n) {
    var h = '';
    for (var j = 1; j <= 3; j++) h += '<svg class="st' + (j <= n ? ' on' : '') + '" aria-hidden="true"><use href="#i-star"/></svg>';
    return '<span class="stars">' + h + '</span>';
  }
  function trailPath(pts, upto) {
    var d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (var i = 1; i <= upto; i++) {
      var a = pts[i - 1], b = pts[i], m = (a.y + b.y) / 2;
      d += ' C' + a.x + ' ' + m + ' ' + b.x + ' ' + m + ' ' + b.x + ' ' + b.y;
    }
    return d;
  }
  function renderMap() {
    var box = $('#worlds'), html = '', total = 0, levels = 0;
    SITE_ORDER.forEach(function (k, wi) {
      var S = SITES[k], open = state.sites[k], max = state.max[k], st = state.stars[k] || {}, got = 0, n;
      for (n = 1; n <= LEVELS; n++) got += st[n] || 0;
      total += got; if (open) levels += max;
      var H = 128 + (LEVELS - 1) * ROW_H, pts = [];
      for (var i = 0; i < LEVELS; i++) pts.push(lvlPos(i, wi));
      var reach = open ? max - 1 : 0;
      if (wi) html += '<div class="world-link' + (open ? ' on' : '') + '" aria-hidden="true"></div>';
      html += '<section class="world w-' + k + (open ? '' : ' locked') + '" aria-label="' + esc(S.name) + '">' +
        '<header class="world-head"><div><p class="kicker">Fundort ' + (wi + 1) + ' · ' + esc(S.soil) + '</p><h2>' + esc(S.name) + '</h2></div>' +
        '<div class="prog">' + (open
          ? '<span>' + icon('i-layers') + Math.min(max, LEVELS) + '/' + LEVELS + '</span><span class="sp">' + icon('i-star') + got + '/' + (LEVELS * 3) + '</span>'
          : '<span>' + icon('i-lock') + 'Gesperrt</span>') + '</div></header>' +
        '<div class="trail" style="height:' + H + 'px">' +
        '<svg class="path" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
          '<path class="p-base" d="' + trailPath(pts, LEVELS - 1) + '"/>' +
          (reach > 0 ? '<path class="p-done" d="' + trailPath(pts, reach) + '"/>' : '') +
          '<path class="p-dash" d="' + trailPath(pts, LEVELS - 1) + '"/></svg>';
      pts.forEach(function (p, i) {
        var lv = i + 1, dx = p.x > 50 ? p.x - 31 : p.x + 31;
        html += '<svg class="g deco" style="left:' + dx + '%;top:' + (p.y + (i % 2 ? 22 : -18)) + 'px;--r:' + ((i * 47 + wi * 13) % 70 - 35) + 'deg" aria-hidden="true"><use href="#' + DECOS[(i + wi) % DECOS.length] + '"/></svg>';
        var locked = !open || lv > max, cur = open && lv === state.layer[k], here = cur && k === state.site, s = st[lv] || 0;
        var cls = 'lvl' + (lv === LEVELS ? ' boss' : '') + (locked ? ' locked' : cur ? ' current' : s ? ' done' : ' open') + (here ? ' here' : '');
        var label = S.name + ' Ebene ' + lv + (locked ? ', gesperrt' : s ? ', ' + s + (s === 1 ? ' Stern' : ' Sterne') : '') + (here ? ', hier gräbst du gerade' : '');
        html += '<button type="button" class="' + cls + '" style="left:' + p.x + '%;top:' + p.y + 'px" data-site="' + k + '" data-n="' + lv + '"' + (locked ? ' disabled' : '') + ' aria-label="' + esc(label) + '">' +
          (here ? '<span class="here">' + icon('i-shovel') + '</span>' : '') +
          (locked ? icon('i-lock') : '<b>' + lv + '</b>') + (s ? starsHTML(s) : '') + '</button>';
      });
      if (!open) html += '<div class="gate">' + icon('i-lock', 'i big') + '<b>Noch gesperrt</b><span>' + esc(unlockText(k)) + '</span></div>';
      html += '</div></section>';
    });
    box.innerHTML = html;
    $('#mapInfo').innerHTML = (LEVELS * SITE_ORDER.length) + ' Ebenen in ' + SITE_ORDER.length + ' Fundorten. Tippe auf einen Kreis, um dort zu graben. ' +
      '<span class="map-total">' + icon('i-star') + total + ' von ' + (LEVELS * SITE_ORDER.length * 3) + ' Sternen</span>';
    setTimeout(function () {
      var h = $('.lvl.here');
      if (h && view === 'map') h.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 60);
  }
  function playLevel(k, n) {
    if (!state.sites[k] || n > state.max[k]) return;
    state.site = k;
    if (state.layer[k] !== n || (state.fields[k] && state.fields[k].done)) { state.layer[k] = n; delete state.fields[k]; }
    sfx.click(); save(); renderHud(); setView('dig');
  }

  // ---------- Säuber-Station ----------
  var CW = 640, CH = 400, CELL = 16, GX = CW / CELL, GY = CH / CELL;
  var cleanCache = {}, cl = null, cleanCanvas, cctx, bgCanvas;
  var DIRT = {
    sand:    ['#9a6b3c', '#b7854d', '#d4a76a', '#7f5530'],
    canyon:  ['#7d3420', '#a84d2c', '#cf7451', '#5e2416'],
    volcano: ['#2b2623', '#47403b', '#6b625b', '#1b1714'],
    jungle:  ['#3f4a1e', '#5b6b2a', '#7d8a3c', '#2c3414'],
    ice:     ['#9fb7c9', '#c5d8e6', '#e3eef6', '#7f97ab'],
    crystal: ['#4b2a6b', '#6b3f94', '#9a6cc4', '#321b49']
  };
  var RAINBOW_DIRT = ['#ff4fa3', '#ffe14d', '#22d3ee', '#a855f7'];
  function dirtCols(site) { return state.gfx === 'bwae' ? RAINBOW_DIRT : DIRT[site]; }
  function entryFor(fid, i) { for (var j = 0; j < state.dirty.length; j++) if (state.dirty[j].field === fid && state.dirty[j].i === i) return state.dirty[j]; return null; }

  function rr(p, x, y, w, h, r) { if (p.roundRect) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h); }
  function circ(p, x, y, r) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); }
  function ell(p, x, y, rx, ry) { p.moveTo(x + rx, y); p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
  // Jede Form: mehrere Teile (werden einzeln gefüllt), Löcher, Zähne, Risse, Position
  function shapeDef(shape) {
    var parts = [], holes = [], teeth = null, cracks = new Path2D(), x = 320, y = 200, rot = 0, p;
    if (shape === 'femur') {
      rot = -0.12;
      [[-150, -34], [-150, 34], [150, -34], [150, 34]].forEach(function (c) { p = new Path2D(); circ(p, c[0], c[1], 44); parts.push(p); });
      p = new Path2D(); p.rect(-150, -26, 300, 52); parts.push(p);
      cracks = new Path2D('M-70 -6l18 8 14-10 12 6M50 10l18-6 12 8M-170 -40l14 10');
    } else if (shape === 'rib') {
      y = 215;
      p = new Path2D(); p.moveTo(-220, 120); p.quadraticCurveTo(-50, -210, 220, 40); p.lineTo(206, 88); p.quadraticCurveTo(-40, -130, -176, 142); p.closePath(); parts.push(p);
      p = new Path2D(); circ(p, -200, 132, 36); parts.push(p);
      cracks = new Path2D('M-60 -40l10 16M60 -30l6 18M140 10l-4 16');
    } else if (shape === 'skull') {
      p = new Path2D(); p.moveTo(-190, -10); p.bezierCurveTo(-180, -110, -20, -130, 60, -90); p.bezierCurveTo(130, -60, 210, -30, 220, 10);
      p.bezierCurveTo(222, 40, 180, 50, 120, 50); p.lineTo(-60, 70); p.bezierCurveTo(-150, 80, -200, 50, -190, -10); p.closePath(); parts.push(p);
      p = new Path2D(); ell(p, -40, -40, 38, 30); holes.push(p);
      p = new Path2D(); ell(p, -125, -5, 30, 24); holes.push(p);
      p = new Path2D(); ell(p, 160, -8, 18, 10); holes.push(p);
      teeth = new Path2D();
      for (var tx = -40; tx <= 110; tx += 22) { var ty = 50 + (120 - tx) * (20 / 180); teeth.moveTo(tx - 8, ty - 4); teeth.lineTo(tx + 8, ty - 4); teeth.lineTo(tx, ty + 22); teeth.closePath(); }
      cracks = new Path2D('M30 -70l14 18-6 14M-160 30l18 4M90 0l20 12');
    } else if (shape === 'vertebra') {
      y = 250;
      p = new Path2D(); rr(p, -70, -20, 140, 110, 30); parts.push(p);
      p = new Path2D(); p.moveTo(-32, -10); p.lineTo(-14, -172); p.quadraticCurveTo(0, -186, 14, -172); p.lineTo(32, -10); p.closePath(); parts.push(p);
      p = new Path2D(); rr(p, -178, -6, 356, 42, 21); parts.push(p);
      p = new Path2D(); ell(p, 0, 22, 22, 18); holes.push(p);
      cracks = new Path2D('M-40 60l16-8 10 10M-120 10l12 14M6 -120l-8 20');
    } else { // claw
      y = 205;
      p = new Path2D(); p.moveTo(-170, 90); p.bezierCurveTo(-170, -60, 40, -150, 190, -60); p.bezierCurveTo(60, -90, -60, -20, -80, 100); p.closePath(); parts.push(p);
      p = new Path2D(); ell(p, -125, 105, 62, 34); parts.push(p);
      cracks = new Path2D('M-120 20l16 10M-40 -50l10 14M60 -80l14 8');
    }
    return { parts: parts, holes: holes, teeth: teeth, cracks: cracks, x: x, y: y, rot: rot };
  }
  function drawBone(ctx, def, site, maskOnly, v) {
    ctx.save(); ctx.translate(def.x, def.y); ctx.rotate(def.rot);
    if (maskOnly) { ctx.fillStyle = '#000'; def.parts.forEach(function (p) { ctx.fill(p); }); ctx.restore(); return; }
    var dark = site === 'volcano' || site === 'jungle';
    ctx.save(); ctx.translate(10, 16); ctx.fillStyle = 'rgba(20,10,4,.45)'; def.parts.forEach(function (p) { ctx.fill(p); }); ctx.restore();
    ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = v && v !== 'n' ? VAR_OUT[v] : dark ? '#4a3b28' : '#7a6038';
    def.parts.forEach(function (p) { ctx.stroke(p); });
    if (def.teeth) { ctx.fillStyle = '#fff8e6'; ctx.fill(def.teeth); ctx.lineWidth = 3; ctx.stroke(def.teeth); ctx.lineWidth = 12; }
    var g = ctx.createLinearGradient(0, -170, 0, 160);
    if (v === 's') { g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e2e8f0'); g.addColorStop(1, '#94a3b8'); }
    else if (v === 'g') { g.addColorStop(0, '#fffbe0'); g.addColorStop(0.5, '#facc15'); g.addColorStop(1, '#b45309'); }
    else if (v === 'r') { g = ctx.createLinearGradient(-200, 0, 200, 0); ['#fca5a5', '#fdba74', '#fde047', '#86efac', '#93c5fd', '#d8b4fe'].forEach(function (c, i) { g.addColorStop(i / 5, c); }); }
    else { g.addColorStop(0, '#fffdf4'); g.addColorStop(0.5, dark ? '#d9cba8' : '#ecdfbd'); g.addColorStop(1, dark ? '#9c875e' : '#c4ab7b'); }
    ctx.fillStyle = g; def.parts.forEach(function (p) { ctx.fill(p); });
    def.parts.forEach(function (p) {
      ctx.save(); ctx.clip(p);
      var h = ctx.createLinearGradient(0, -170, 0, 40); h.addColorStop(0, 'rgba(255,255,255,.55)'); h.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = h; ctx.fillRect(-320, -220, 640, 260);
      ctx.strokeStyle = 'rgba(110,80,40,.45)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke(def.cracks);
      ctx.fillStyle = 'rgba(140,110,60,.18)';
      for (var i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(-240 + ((i * 97) % 480), -150 + ((i * 53) % 300), 2 + (i % 3), 0, 7); ctx.fill(); }
      ctx.restore();
    });
    def.holes.forEach(function (p) { ctx.fillStyle = '#3b2a1a'; ctx.fill(p); ctx.lineWidth = 4; ctx.strokeStyle = '#7a6038'; ctx.stroke(p); });
    ctx.restore();
  }
  function buildBg() {
    bgCanvas = document.createElement('canvas'); bgCanvas.width = CW; bgCanvas.height = CH;
    var c = bgCanvas.getContext('2d');
    var g = c.createRadialGradient(CW / 2, CH / 2, 40, CW / 2, CH / 2, CW * 0.7);
    if (bwOn()) { g.addColorStop(0, '#5b3fa0'); g.addColorStop(1, '#1e0b48'); } else { g.addColorStop(0, '#4a3524'); g.addColorStop(1, '#1f150d'); }
    c.fillStyle = g; c.fillRect(0, 0, CW, CH);
    c.strokeStyle = 'rgba(255,230,180,.06)'; c.lineWidth = 1;
    for (var x = 0; x <= CW; x += 40) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, CH); c.stroke(); }
    for (var y = 0; y <= CH; y += 40) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(CW, y + .5); c.stroke(); }
    c.fillStyle = 'rgba(255,230,180,.25)'; c.font = '700 13px Nunito, sans-serif';
    for (var m = 1; m < 16; m++) c.fillRect(m * 40, CH - 10, 1, 10);
    c.fillText('cm', 8, CH - 14);
  }
  function makeClean(entry) {
    var def = shapeDef(entry.shape);
    var boneImg = document.createElement('canvas'); boneImg.width = CW; boneImg.height = CH;
    drawBone(boneImg.getContext('2d'), def, entry.site, false, entry.v);
    var mc = document.createElement('canvas'); mc.width = CW; mc.height = CH;
    var mx = mc.getContext('2d'); drawBone(mx, def, entry.site, true);
    var data = mx.getImageData(0, 0, CW, CH).data; mc.width = 0; mc.height = 0;
    var N = GX * GY, mask = new Uint8Array(N), dirt = new Uint8Array(N), gx, gy, i;
    for (gy = 0; gy < GY; gy++) for (gx = 0; gx < GX; gx++) {
      var pts = [[8, 8], [3, 3], [13, 3], [3, 13], [13, 13]];
      for (var k = 0; k < pts.length; k++) { var px = gx * CELL + pts[k][0], py = gy * CELL + pts[k][1]; if (data[(py * CW + px) * 4 + 3] > 40) { mask[gy * GX + gx] = 1; break; } }
    }
    var s1 = Math.random() * 10, s2 = Math.random() * 10;
    for (gy = 0; gy < GY; gy++) for (gx = 0; gx < GX; gx++) {
      var reach = 2.4 + 1.6 * Math.sin(gx * 0.45 + s1) * Math.cos(gy * 0.55 + s2) + Math.random() * 0.8, R = Math.ceil(reach);
      for (var dy = -R; dy <= R && !dirt[gy * GX + gx]; dy++) for (var dx = -R; dx <= R; dx++) {
        var nx = gx + dx, ny = gy + dy;
        if (nx >= 0 && ny >= 0 && nx < GX && ny < GY && mask[ny * GX + nx] && Math.hypot(dx, dy) <= reach) { dirt[gy * GX + gx] = 1; break; }
      }
    }
    var base = Math.min(6, 2 + Math.floor((entry.layer - 1) / 3) + SITE_ORDER.indexOf(entry.site) * 0.5) * (weatherOf(entry.site) === 'rain' ? 1.3 : 1);
    var hp = new Float32Array(N), max = new Float32Array(N), jit = new Float32Array(N * 3), cells = [], maskCount = 0;
    for (i = 0; i < N; i++) {
      jit[i * 3] = (Math.random() - .5) * 6; jit[i * 3 + 1] = (Math.random() - .5) * 6; jit[i * 3 + 2] = Math.random();
      if (dirt[i]) { hp[i] = max[i] = base * (0.7 + Math.random() * 0.6) * (mask[i] ? 1 : 0.7); cells.push(i); }
      if (mask[i]) maskCount++;
    }
    var o = { entry: entry, boneImg: boneImg, mask: mask, hp: hp, max: max, jit: jit, cells: cells, maskCount: maskCount, clean: 0,
             phase: 0, wet: new Float32Array(N), wetN: 0, dryN: 0, stage: 'wash',
             particles: [], done: false, ptr: null, down: false, last: null, moved: 0, lastSound: 0 };
    if (entry.damaged) makeHoles(o);
    if (entry.broken) makePieces(o, entry.broken);
    return o;
  }
  // ---------- Zerbrochene Knochen kleben ----------
  function boneBox(o) {
    var x0 = GX, x1 = 0, y0 = GY, y1 = 0;
    for (var i = 0; i < o.mask.length; i++) if (o.mask[i]) { var gx = i % GX, gy = (i / GX) | 0; x0 = Math.min(x0, gx); x1 = Math.max(x1, gx); y0 = Math.min(y0, gy); y1 = Math.max(y1, gy); }
    return { x0: x0 * CELL, x1: (x1 + 1) * CELL, y0: y0 * CELL, y1: (y1 + 1) * CELL };
  }
  function makePieces(o, n) {
    var b = boneBox(o), cuts = [], k, y;
    for (k = 1; k < n; k++) {
      var cx = b.x0 + (b.x1 - b.x0) * k / n, pts = [];
      for (y = -10; y <= CH + 10; y += 22) pts.push([cx + (Math.random() - .5) * 26, y]);
      cuts.push(pts);
    }
    // schmutziges Abbild für die Klebe-Phase
    var di = document.createElement('canvas'); di.width = CW; di.height = CH;
    var dc = di.getContext('2d'); dc.drawImage(o.boneImg, 0, 0);
    dc.globalCompositeOperation = 'source-atop'; dc.fillStyle = dirtCols(o.entry.site)[1]; dc.globalAlpha = .55; dc.fillRect(0, 0, CW, CH);
    o.dirtyImg = di; o.pieces = []; o.cuts = cuts;
    var fixed = rnd(0, n - 1);
    for (k = 0; k < n; k++) {
      var p = new Path2D(), left = k ? cuts[k - 1] : [[-20, -20], [-20, CH + 20]], right = k < n - 1 ? cuts[k] : [[CW + 20, -20], [CW + 20, CH + 20]];
      p.moveTo(left[0][0], left[0][1]);
      left.forEach(function (q) { p.lineTo(q[0], q[1]); });
      right.slice().reverse().forEach(function (q) { p.lineTo(q[0], q[1]); });
      p.closePath();
      var lx = k ? cuts[k - 1][0][0] : b.x0, rx = k < n - 1 ? cuts[k][0][0] : b.x1;
      var cxp = (lx + rx) / 2, cyp = (b.y0 + b.y1) / 2, dir = k < fixed ? -1 : 1;
      var pc = { path: p, cx: cxp, cy: cyp, dx: 0, dy: 0, rot0: 0, snapped: k === fixed };
      if (!pc.snapped) { pc.dx = dir * rnd(60, 110); pc.dy = (Math.random() < .5 ? -1 : 1) * rnd(30, 70); pc.rot0 = (Math.random() - .5) * 0.9; }
      o.pieces.push(pc);
    }
    o.stage = 'glue';
  }
  function pieceRot(pc) { return pc.rot0 * Math.min(1, Math.hypot(pc.dx, pc.dy) / 110); }
  function pieceHit(pc, x, y) {
    var r = -pieceRot(pc), px = x - pc.cx - pc.dx, py = y - pc.cy - pc.dy;
    var qx = px * Math.cos(r) - py * Math.sin(r) + pc.cx, qy = px * Math.sin(r) + py * Math.cos(r) + pc.cy;
    if (!cctx.isPointInPath(pc.path, qx, qy)) return false;
    var gx = Math.floor(qx / CELL), gy = Math.floor(qy / CELL);
    for (var a = -2; a <= 2; a++) for (var b2 = -2; b2 <= 2; b2++) { var nx = gx + a, ny = gy + b2; if (nx >= 0 && ny >= 0 && nx < GX && ny < GY && cl.mask[ny * GX + nx]) return true; }
    return false;
  }
  function glueDown(p) {
    for (var k = cl.pieces.length - 1; k >= 0; k--) { var pc = cl.pieces[k]; if (!pc.snapped && pieceHit(pc, p.x, p.y)) { cl.drag = pc; cl.dragLast = p; tone(300, 0.06, 'triangle', 0.08); vibrate(6); return; } }
  }
  function glueMove(p) {
    if (!cl.drag) return;
    cl.drag.dx += p.x - cl.dragLast.x; cl.drag.dy += p.y - cl.dragLast.y; cl.dragLast = p;
    if (Math.hypot(cl.drag.dx, cl.drag.dy) < 16) snapPiece(cl.drag);
  }
  function snapPiece(pc) {
    pc.dx = 0; pc.dy = 0; pc.snapped = true; cl.drag = null;
    tone(520, 0.08, 'square', 0.06); tone(780, 0.12, 'sine', 0.08, 0.06); vibrate([15, 20, 30]);
    for (var y = 20; y < CH; y += 14) cl.particles.push({ kind: 'spark', x: pc.cx + (Math.random() - .5) * 30, y: y, vx: 0, vy: 0, life: 1, r: 3 + Math.random() * 3 });
    afterBrush();
  }
  function glueAuto() { var pc = cl.pieces.filter(function (q) { return !q.snapped; })[0]; if (pc) snapPiece(pc); }
  function drawPieces(c) {
    cl.pieces.forEach(function (pc) {
      c.save();
      c.translate(pc.cx + pc.dx, pc.cy + pc.dy); c.rotate(pieceRot(pc)); c.translate(-pc.cx, -pc.cy);
      c.clip(pc.path);
      if (!pc.snapped) { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 14; c.shadowOffsetY = 8; }
      c.drawImage(cl.dirtyImg, 0, 0);
      c.restore();
    });
    if (cl.drag) { c.fillStyle = 'rgba(253,224,71,.12)'; c.fillRect(0, 0, CW, CH); }
    // Zielumriss
    c.save(); c.globalAlpha = .22; c.setLineDash([5, 6]); c.strokeStyle = '#fde68a'; c.lineWidth = 2;
    cl.pieces.forEach(function (pc) { if (!pc.snapped) { c.save(); c.clip(pc.path); c.drawImage(cl.boneImg, 0, 0); c.restore(); } });
    c.restore();
  }
  function drawSeams(c) {
    if (!cl.cuts) return;
    c.save(); c.strokeStyle = 'rgba(255,240,200,.45)'; c.lineWidth = 1.6; c.setLineDash([3, 3]);
    var b = boneBox(cl);
    c.beginPath(); c.rect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); c.clip();
    cl.cuts.forEach(function (pts) { c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke(); });
    c.restore();
  }

  // ---------- Fehlstellen: Gipsen und Anmalen ----------
  function makeHoles(o) {
    var ms = []; for (var i = 0; i < o.mask.length; i++) if (o.mask[i]) ms.push(i);
    if (!ms.length) return;
    var b = boneBox(o), edge = ms.filter(function (i) { var x = (i % GX) * CELL; return x < b.x0 + 3 * CELL || x > b.x1 - 4 * CELL; });
    var c0 = any(edge.length ? edge : ms), cx = c0 % GX, cy = (c0 / GX) | 0, R = 3 + Math.random() * 1.5;
    o.hole = ms.filter(function (i) { return Math.hypot((i % GX) - cx, ((i / GX) | 0) - cy) <= R; });
    o.holeN = o.hole.length; o.plast = new Float32Array(o.mask.length); o.paint = new Float32Array(o.mask.length);
    var full = document.createElement('canvas'); full.width = CW; full.height = CH; full.getContext('2d').drawImage(o.boneImg, 0, 0);
    o.boneFull = full;
    var bc = o.boneImg.getContext('2d'); bc.save(); bc.globalCompositeOperation = 'destination-out';
    o.hole.forEach(function (i) { bc.beginPath(); bc.arc((i % GX) * CELL + 8, ((i / GX) | 0) * CELL + 8, CELL * 0.85, 0, 7); bc.fill(); });
    bc.restore();
  }
  function restoreAt(x, y, strength, radius) {
    var arr = cl.stage === 'plaster' ? cl.plast : cl.paint, hit = 0;
    cl.hole.forEach(function (i) {
      var cx = (i % GX) * CELL + 8, cy = ((i / GX) | 0) * CELL + 8, d = Math.hypot(cx - x, cy - y);
      if (d > radius || arr[i] >= 1 || (cl.stage === 'paint' && cl.plast[i] < 1)) return;
      arr[i] = Math.min(1, arr[i] + strength * 1.2 * (1 - 0.5 * d / radius)); hit++;
      if (cl.particles.length < 260 && Math.random() < 0.05) cl.particles.push(cl.stage === 'plaster'
        ? { kind: 'dust', x: cx, y: cy, vx: (Math.random() - .5) * .6, vy: -0.4, life: 1, c: '#f5f1e6', r: 4 + Math.random() * 3 }
        : { kind: 'spark', x: cx, y: cy, vx: 0, vy: 0, life: 1, r: 3 });
    });
    return hit;
  }
  // Felder, die im aktuellen Schritt noch fehlen
  function missingCells() {
    var out = [], i;
    if (!cl || cl.stage === 'glue') return out;
    if (cl.stage === 'plaster' || cl.stage === 'paint') {
      var arr = cl.stage === 'plaster' ? cl.plast : cl.paint;
      cl.hole.forEach(function (j) { if (arr[j] < 1) out.push(j); });
      return out;
    }
    for (i = 0; i < cl.mask.length; i++) {
      if (!cl.mask[i]) continue;
      if (cl.phase === 0 ? cl.hp[i] > 0 : cl.phase === 1 ? cl.wet[i] < 1 : cl.wet[i] > 0) out.push(i);
    }
    return out;
  }
  function drawLockHint(c) {
    var t = performance.now(), a = 0.85 + 0.15 * Math.sin(t / 180), txt = 'Neues Werkzeug! Finger hochnehmen und neu ansetzen';
    c.save(); c.font = '700 19px Nunito, sans-serif';
    var w = c.measureText(txt).width + 36, x = (CW - w) / 2, y = 14;
    c.globalAlpha = a; c.fillStyle = bwOn() ? '#f0abfc' : '#fde047';
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
    rrFill(c, x, y, w, 38, 19);
    c.shadowColor = 'transparent'; c.globalAlpha = 1;
    c.fillStyle = bwOn() ? '#3b0764' : '#422006'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, CW / 2, y + 20);
    c.restore();
  }
  function drawMissing(c) {
    if (cl.done || cl.stage === 'glue') return;
    var miss = missingCells(), total = cl.stage === 'plaster' || cl.stage === 'paint' ? cl.holeN : cl.maskCount;
    if (!miss.length || (miss.length > 40 && miss.length / total > 0.12)) return;
    var t = performance.now(), pulse = 0.5 + 0.5 * Math.sin(t / 220);
    c.save(); c.lineWidth = 2.5;
    miss.forEach(function (i) {
      var x = (i % GX) * CELL + 8, y = ((i / GX) | 0) * CELL + 8;
      c.globalAlpha = 0.35 + 0.5 * pulse; c.strokeStyle = '#fde047';
      c.beginPath(); c.arc(x, y, 7 + 3 * pulse, 0, 7); c.stroke();
      c.globalAlpha = 0.5; c.fillStyle = '#fde047'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill();
    });
    c.restore();
  }
  function holeSum(arr) { var n = 0; cl.hole.forEach(function (i) { n += arr[i]; }); return n; }
  function drawHoles(c) {
    if (!cl.hole) return;
    var showOutline = cl.stage === 'plaster' || (cl.stage === 'wash' && cl.phase === 2);
    c.save();
    cl.hole.forEach(function (i) {
      var x = (i % GX) * CELL + 8, y = ((i / GX) | 0) * CELL + 8, p = cl.plast[i], q = cl.paint[i];
      if (p > 0) { c.globalAlpha = p * (1 - q * 0.9); c.fillStyle = '#f2ede0'; c.beginPath(); c.arc(x, y, CELL * 0.85, 0, 7); c.fill(); c.globalAlpha = p * .35 * (1 - q); c.fillStyle = '#d6cfbd'; c.beginPath(); c.arc(x + 2, y + 2, 2.2, 0, 7); c.fill(); }
      if (q > 0) { c.save(); c.globalAlpha = q; c.beginPath(); c.arc(x, y, CELL * 0.85, 0, 7); c.clip(); c.drawImage(cl.boneFull, 0, 0); c.restore(); }
      if (showOutline && p < 1) { c.globalAlpha = .5; c.strokeStyle = '#fca5a5'; c.setLineDash([3, 4]); c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, CELL * 0.6, 0, 7); c.stroke(); c.setLineDash([]); }
    });
    c.restore();
  }
  function drawTrowel(c, x, y, down) {
    var R = toolRadius(), t = performance.now();
    c.save(); c.translate(x, y);
    c.globalAlpha = .22; c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.scale(toolScale(), toolScale()); c.rotate(-0.5 + (down ? Math.sin(t / 70) * 0.15 : 0));
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    var g = c.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, '#9ca3af'); g.addColorStop(.5, '#f9fafb'); g.addColorStop(1, '#6b7280');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 8); c.lineTo(26, -18); c.lineTo(-26, -18); c.closePath(); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = '#f2ede0'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.lineTo(0, 7); c.closePath(); c.fill();
    c.fillStyle = '#6b7280'; c.fillRect(-2, -40, 4, 22);
    c.fillStyle = '#b91c1c'; rrFill(c, -6, -76, 12, 38, 5);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-4, -72, 3, 30);
    c.restore();
  }
  function drawPaintBrush(c, x, y, down) {
    var R = toolRadius(), t = performance.now(), col = spec(cl.entry.sp).c;
    c.save(); c.translate(x, y);
    c.globalAlpha = .22; c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.scale(toolScale(), toolScale()); c.rotate(-0.6 + (down ? Math.sin(t / 55) * 0.18 : 0));
    c.fillStyle = '#e7d3b0'; c.beginPath(); c.moveTo(-5, -20); c.quadraticCurveTo(-7, -4, 0, 2); c.quadraticCurveTo(7, -4, 5, -20); c.closePath(); c.fill();
    c.fillStyle = col; c.globalAlpha = .7; c.beginPath(); c.moveTo(-4, -8); c.quadraticCurveTo(-5, -2, 0, 2); c.quadraticCurveTo(5, -2, 4, -8); c.closePath(); c.fill(); c.globalAlpha = 1;
    c.fillStyle = '#d1d5db'; c.fillRect(-5, -32, 10, 12);
    c.fillStyle = '#1d4ed8'; c.beginPath(); c.moveTo(-4, -32); c.lineTo(4, -32); c.lineTo(2.5, -100); c.lineTo(-2.5, -100); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-2.5, -95, 1.5, 60);
    c.restore();
  }

  var PHASES = [
    { name: 'Abstauben', icon: 'i-brush', hint: 'Schritt 1: Staub den Dreck mit dem Pinsel ab. Wischen oder auf Dreckklumpen tippen.' },
    { name: 'Nass machen', icon: 'i-drop', hint: 'Schritt 2: Mach den Knochen mit dem Schwamm überall nass.' },
    { name: 'Abtrocknen', icon: 'i-towel', hint: 'Schritt 3: Trockne ihn mit dem Tuch ab, bis er glänzt.' }
  ];
  function cleanPct() {
    if (!cl) return 0;
    if (cl.stage === 'glue') return cl.pieces.filter(function (p) { return p.snapped; }).length / cl.pieces.length;
    if (cl.stage === 'plaster' || cl.stage === 'paint') return 1 - missingCells().length / cl.holeN;
    return Math.min(1, (cl.phase === 0 ? cl.clean : cl.phase === 1 ? cl.wetN : cl.dryN) / cl.maskCount);
  }
  var STAGE_INFO = {
    glue: { name: 'Kleben', icon: 'i-glue', hint: 'Der Knochen ist zerbrochen! Zieh die Bruchstücke an die richtige Stelle, bis sie einrasten.' },
    plaster: { name: 'Gipsen', icon: 'i-trowel', hint: 'Ein Stück fehlt! Füll die rot umrandete Stelle mit Gips auf.' },
    paint: { name: 'Anmalen', icon: 'i-paint', hint: 'Mal den Gips in Knochenfarbe an, damit man nichts mehr sieht.' }
  };
  function stageList() {
    var l = []; if (cl.entry.broken) l.push('glue');
    l.push(0, 1, 2); if (cl.entry.damaged && cl.hole) l.push('plaster', 'paint');
    return l;
  }
  function stageIndex() { var l = stageList(); return cl.stage === 'wash' ? l.indexOf(cl.phase) : l.indexOf(cl.stage); }
  function washAt(x, y, strength, radius) {
    var x0 = Math.max(0, Math.floor((x - radius) / CELL)), x1 = Math.min(GX - 1, Math.floor((x + radius) / CELL));
    var y0 = Math.max(0, Math.floor((y - radius) / CELL)), y1 = Math.min(GY - 1, Math.floor((y + radius) / CELL)), hit = 0;
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var i = gy * GX + gx; if (!cl.mask[i]) continue;
      var cx = gx * CELL + 8, cy = gy * CELL + 8, d = Math.hypot(cx - x, cy - y);
      if (d > radius) continue;
      var a = strength * 1.5 * (1 - 0.5 * d / radius) * (cl.phase === 2 && weatherOf(cl.entry.site) === 'heat' ? 2 : 1);
      if (cl.phase === 1 && cl.wet[i] < 1) {
        cl.wet[i] = Math.min(1, cl.wet[i] + a); hit++;
        if (cl.particles.length < 260 && Math.random() < 0.03) cl.particles.push({ kind: 'bubble', x: cx + (Math.random() - .5) * 10, y: cy, vx: (Math.random() - .5) * .4, vy: -0.2 - Math.random() * .4, life: 1, r: 2.5 + Math.random() * 5, ph: Math.random() * 6 });
        if (cl.particles.length < 260 && Math.random() < 0.025) cl.particles.push({ kind: 'drop', x: cx, y: cy, vx: (cl.vx || 0) * 0.12 + (Math.random() - .5), vy: -1 - Math.random() * 1.5, life: 1, r: 2 + Math.random() * 2, floor: cy + 20 + Math.random() * 40 });
        if (cl.wet[i] >= 1) { cl.wetN++; if (cl.particles.length < 200 && Math.random() < 0.35) cl.particles.push({ x: cx, y: cy, vx: (Math.random() - .5) * 2, vy: Math.random() * 1.5, life: 1, c: 'rgba(147,197,253,.9)', r: 2 + Math.random() * 2.5 }); }
      } else if (cl.phase === 2 && cl.wet[i] > 0) {
        cl.wet[i] = Math.max(0, cl.wet[i] - a); hit++;
        if (cl.particles.length < 260 && Math.random() < 0.025) cl.particles.push({ kind: 'steam', x: cx, y: cy, vx: 0, vy: -0.6 - Math.random() * .5, life: 1, r: 6 + Math.random() * 6, ph: Math.random() * 6 });
        if (cl.wet[i] <= 0) { cl.dryN++; if (cl.particles.length < 260 && Math.random() < 0.12) cl.particles.push({ kind: 'spark', x: cx, y: cy, vx: 0, vy: 0, life: 1, r: 4 + Math.random() * 4 }); }
      }
    }
    return hit;
  }
  // Nach einem Schrittwechsel geht es erst weiter, wenn der Finger neu aufgesetzt wird
  function lockTool() { if (cl && cl.down) { cl.lock = true; cl.drag = null; } }
  function nextPhase() {
    var i; lockTool();
    if (cl.phase === 0) {
      for (i = 0; i < cl.hp.length; i++) cl.hp[i] = 0;
      cl.clean = cl.maskCount; cl.phase = 1;
      tone(520, 0.15, 'sine', 0.12, 0, 380); tone(380, 0.2, 'sine', 0.1, 0.12, 260);
    } else if (cl.phase === 1) {
      for (i = 0; i < cl.mask.length; i++) if (cl.mask[i]) cl.wet[i] = 1;
      cl.wetN = cl.maskCount; cl.phase = 2;
      tone(660, 0.12, 'triangle', 0.1); tone(880, 0.12, 'triangle', 0.1, 0.1);
    }
    vibrate(20); renderWashUI();
  }
  function renderBrushSize() {
    var box = $('#brushSize'); if (!box) return;
    var r = $('#brushRange'), mx = brushRadius(), un = sizeUnlocked();
    box.classList.toggle('locked', !un);
    r.disabled = !un; r.min = BRUSH_MIN; r.max = mx; r.step = 2; r.value = toolRadius();
    var pct = (toolRadius() - BRUSH_MIN) / Math.max(1, mx - BRUSH_MIN);
    r.style.setProperty('--fill', (pct * 100) + '%');
    $('#brushSizeVal').textContent = un ? (pct < 0.34 ? 'Fein' : pct < 0.67 ? 'Mittel' : 'Breit') : 'Gesperrt';
    $('#brushSizeNote').textContent = un ? 'Klein = genauer und kräftiger, groß = schneller.' : 'Kauf in der Werkstatt einen besseren Pinsel, dann kannst du die Größe einstellen.';
    r.setAttribute('aria-valuetext', un ? $('#brushSizeVal').textContent + ', ' + Math.round(toolRadius()) + ' Pixel' : 'gesperrt');
  }
  function renderWashUI() {
    renderBrushSize();
    if (!cl) return;
    var list = stageList(), cur = stageIndex(), ol = $('#washSteps');
    var sig = list.join(',');
    if (ol.dataset.sig !== sig) {
      ol.dataset.sig = sig; ol.style.setProperty('--n', list.length); ol.classList.toggle('many', list.length > 3);
      ol.innerHTML = list.map(function (st, n) { var d = typeof st === 'number' ? PHASES[st] : STAGE_INFO[st]; return '<li>' + icon(d.icon) + '<span><small>Schritt ' + (n + 1) + '</small>' + d.name + '</span></li>'; }).join('');
    }
    $$('#washSteps li').forEach(function (li, n) {
      li.classList.toggle('done', n < cur || cl.done);
      li.classList.toggle('now', n === cur && !cl.done);
      li.setAttribute('aria-current', n === cur && !cl.done ? 'step' : 'false');
    });
    var ph = cl.stage === 'wash' ? PHASES[cl.phase] : STAGE_INFO[cl.stage];
    $('#cleanHintIcon').innerHTML = '<use href="#' + ph.icon + '"/>';
    $('#cleanHintText').textContent = ph.hint;
    $('#cleanBar').setAttribute('aria-label', ph.name);
  }
  function brushAt(x, y, strength, radius) {
    if (cl.stage === 'glue') return 0;
    if (cl.stage === 'plaster' || cl.stage === 'paint') return restoreAt(x, y, strength, radius);
    if (cl.phase > 0) return washAt(x, y, strength, radius);
    var x0 = Math.max(0, Math.floor((x - radius) / CELL)), x1 = Math.min(GX - 1, Math.floor((x + radius) / CELL));
    var y0 = Math.max(0, Math.floor((y - radius) / CELL)), y1 = Math.min(GY - 1, Math.floor((y + radius) / CELL));
    var cols = dirtCols(cl.entry.site), hit = 0;
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var i = gy * GX + gx; if (cl.hp[i] <= 0) continue;
      var cx = gx * CELL + 8, cy = gy * CELL + 8, d = Math.hypot(cx - x, cy - y);
      if (d > radius) continue;
      cl.hp[i] -= strength * (1 - 0.6 * d / radius); hit++;
      if (cl.particles.length < 260 && Math.random() < 0.05) cl.particles.push({ kind: 'dust', x: cx, y: cy, vx: (cl.vx || 0) * 0.08 + (Math.random() - .5) * .6, vy: -0.3 - Math.random() * .5, life: 1, c: cols[2], r: 5 + Math.random() * 5 });
      if (cl.hp[i] <= 0) {
        cl.hp[i] = 0;
        if (cl.mask[i]) cl.clean++;
        if (cl.particles.length < 220 && Math.random() < 0.6) {
          cl.particles.push({ x: cx, y: cy, vx: (cx - x) * 0.06 + (Math.random() - .5) * 3, vy: -Math.random() * 3 - 1, life: 1, c: cols[rnd(0, 3)], r: 2 + Math.random() * 4 });
        }
      }
    }
    return hit;
  }
  function stagePoint(e) {
    var r = cleanCanvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * CW / r.width, y: (e.clientY - r.top) * CH / r.height };
  }
  function cleanSound() {
    var now = performance.now();
    if (now - cl.lastSound < 70) return;
    cl.lastSound = now;
    if (cl.phase === 1) { noise(0.09, 0.1, 500 + Math.random() * 300); if (Math.random() < 0.3) tone(300 + Math.random() * 200, 0.08, 'sine', 0.05, 0, 600); }
    else if (cl.phase === 2) noise(0.08, 0.07, 1100 + Math.random() * 500);
    else noise(0.07, 0.12, 2400 + Math.random() * 1600);
  }
  function afterBrush() {
    cleanDirty = true;
    var p = cleanPct();
    $('#cleanFill').style.width = (p * 100) + '%';
    $('#cleanPct').textContent = Math.floor(p * 100) + ' %';
    $('#cleanBar').setAttribute('aria-valuenow', Math.floor(p * 100));
    var mc = cl.done ? 0 : missingCells().length, ml = $('#cleanMissing');
    if (ml) { ml.hidden = !(mc && p >= 0.88); ml.textContent = mc === 1 ? 'Noch 1 Stelle! Sie blinkt gelb.' : 'Noch ' + mc + ' Stellen. Sie blinken gelb.'; }
    if (cl.done || p < 1 || missingCells().length) return;
    if (cl.stage === 'glue') {
      if (p < 1) return;
      cl.stage = 'wash'; lockTool(); state.stats.glued++; toast('Geklebt! Jetzt kann gewaschen werden.', 'i-glue');
      renderWashUI(); afterBrush(); return;
    }
    if (cl.stage === 'wash') {
      if (cl.phase < 2) { nextPhase(); afterBrush(); return; }
      if (cl.hole) { cl.stage = 'plaster'; lockTool(); tone(330, 0.15, 'triangle', 0.1); tone(440, 0.15, 'triangle', 0.1, 0.12); vibrate(20); renderWashUI(); afterBrush(); return; }
      finishClean(); return;
    }
    if (cl.stage === 'plaster') { cl.stage = 'paint'; lockTool(); tone(660, 0.12, 'sine', 0.1); vibrate(20); renderWashUI(); afterBrush(); return; }
    if (cl.stage === 'paint') { state.stats.restored++; finishClean(); }
  }
  function onCleanDown(e) {
    cleanDirty = true;
    if (!cl || cl.done) return;
    e.preventDefault();
    cleanCanvas.setPointerCapture(e.pointerId);
    var p = stagePoint(e);
    cl.down = true; cl.lock = false; cl.last = p; cl.ptr = p; cl.moved = 0; cl.touched = true;
    if (cl.stage === 'glue') { glueDown(p); return; }
    if (brushAt(p.x, p.y, 0.9 * toolPower(), toolRadius() * 0.75)) { cleanSound(); vibrate(5); }
    afterBrush();
  }
  function onCleanMove(e) {
    if (!cl) return;
    cleanDirty = true;
    var p = stagePoint(e); cl.ptr = p;
    if (!cl.down || cl.done) return;
    if (cl.lock) { cl.last = p; return; }
    if (cl.stage === 'glue') { glueMove(p); return; }
    var dx = p.x - cl.last.x, dy = p.y - cl.last.y, dist = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(dist / 10)), hit = 0;
    cl.vx = (cl.vx || 0) * 0.6 + dx * 0.4; cl.vy = (cl.vy || 0) * 0.6 + dy * 0.4;
    for (var s = 1; s <= steps; s++) hit += brushAt(cl.last.x + dx * s / steps, cl.last.y + dy * s / steps, 0.2 * toolPower(), toolRadius());
    cl.moved += dist; cl.last = p;
    if (hit) { cleanSound(); rumble(cl.phase === 0 ? 8 : cl.phase === 1 ? 5 : 4); }
    afterBrush();
  }
  function onCleanUp() { cleanDirty = true; if (cl) { cl.down = false; cl.drag = null; cl.lock = false; } }
  function drawClean() {
    if (!cl) return;
    var c = cctx, cols = dirtCols(cl.entry.site);
    c.drawImage(bgCanvas, 0, 0);
    if (cl.stage === 'glue') {
      drawPieces(c); drawParticles(c);
      return;
    }
    c.drawImage(cl.boneImg, 0, 0);
    drawHoles(c); drawSeams(c);
    // Dreck in drei Stufen: Kruste, mittel, lose
    var paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], specks = new Path2D();
    for (var k = 0; k < cl.cells.length; k++) {
      var i = cl.cells[k], hp = cl.hp[i]; if (hp <= 0) continue;
      var ratio = hp / cl.max[i], cls = ratio > 0.66 ? (cl.jit[i * 3 + 2] > 0.7 ? 3 : 0) : ratio > 0.33 ? 1 : 2;
      var gx = i % GX, gy = (i / GX) | 0, x = gx * CELL + 8 + cl.jit[i * 3], y = gy * CELL + 8 + cl.jit[i * 3 + 1];
      var r = CELL * 0.6 + 5 * ratio + cl.jit[i * 3 + 2] * 3;
      paths[cls].moveTo(x + r, y); paths[cls].arc(x, y, r, 0, Math.PI * 2);
      if (ratio > 0.5 && cl.jit[i * 3 + 2] > 0.55) { specks.moveTo(x + 2, y - 3); specks.arc(x, y - 3, 1.8, 0, 7); }
    }
    c.save();
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
    c.globalAlpha = 0.78; c.fillStyle = cols[2]; c.fill(paths[2]);
    c.globalAlpha = 0.95; c.fillStyle = cols[1]; c.fill(paths[1]);
    c.globalAlpha = 1; c.fillStyle = cols[0]; c.fill(paths[0]); c.fillStyle = cols[3]; c.fill(paths[3]);
    c.restore();
    c.fillStyle = 'rgba(255,235,200,.28)'; c.fill(specks);
    if (cl.phase > 0) {
      var film = new Path2D(), sheen = new Path2D(), drops = new Path2D(), glint = new Path2D();
      for (var m = 0; m < cl.mask.length; m++) {
        if (!cl.mask[m]) continue;
        var mx = (m % GX) * CELL + 8, my = ((m / GX) | 0) * CELL + 8, w = cl.wet[m], jt = cl.jit[m * 3 + 2];
        if (cl.phase === 1 && w < 1) { film.moveTo(mx + 12, my); film.arc(mx, my, 12, 0, 7); }
        if (w > 0) {
          sheen.moveTo(mx + 11, my); sheen.arc(mx, my, 11, 0, 7);
          if (w > 0.5 && jt > 0.72) { var dx2 = mx + cl.jit[m * 3], dy2 = my + cl.jit[m * 3 + 1]; drops.moveTo(dx2 + 3.5, dy2); drops.arc(dx2, dy2, 3.5, 0, 7); glint.moveTo(dx2 + 0.2, dy2 - 1.4); glint.arc(dx2 - 1, dy2 - 1.4, 1.2, 0, 7); }
        }
      }
      if (cl.phase === 1) { c.fillStyle = 'rgba(214,196,160,.55)'; c.fill(film); }
      c.fillStyle = cl.phase === 1 ? 'rgba(59,130,246,.22)' : 'rgba(59,130,246,.16)'; c.fill(sheen);
      c.fillStyle = 'rgba(191,219,254,.85)'; c.fill(drops);
      c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(glint);
    }
    drawMissing(c);
    drawParticles(c);
    if (cl.lock && cl.down && !cl.done) drawLockHint(c);
    // Werkzeug am Zeiger
    if (cl.ptr && !cl.done) (cl.stage === 'plaster' ? drawTrowel : cl.stage === 'paint' ? drawPaintBrush : cl.phase === 1 ? drawSponge : cl.phase === 2 ? drawTowel : drawBrush)(c, cl.ptr.x, cl.ptr.y, cl.down);
  }
  function drawParticles(c) {
    var now = performance.now();
    for (var j = cl.particles.length - 1; j >= 0; j--) {
      var q = cl.particles[j];
      if (!q.kind) {
        q.x += q.vx; q.y += q.vy; q.vy += q.puff ? -0.02 : 0.25; q.life -= 0.025;
        if (q.life <= 0) { cl.particles.splice(j, 1); continue; }
        c.globalAlpha = Math.max(0, q.life); c.fillStyle = q.c;
        c.beginPath(); c.arc(q.x, q.y, q.r * (q.gold ? 1 : q.life), 0, 7); c.fill();
        continue;
      }
      if (!simParticle(c, q, now)) cl.particles.splice(j, 1);
    }
    c.globalAlpha = 1;
  }
  // Simulierte Effekte: Staubwolken, Seifenblasen, Tropfen mit Spritzern, Dampf und Glanzfunken
  function simParticle(c, q, now) {
    if (q.kind === 'dust') {
      q.x += q.vx; q.y += q.vy; q.vx *= 0.97; q.r += 0.45; q.life -= 0.018;
      if (q.life <= 0) return false;
      c.globalAlpha = q.life * 0.35; c.fillStyle = q.c;
      c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill();
      c.globalAlpha = q.life * 0.2; c.beginPath(); c.arc(q.x - q.r * .3, q.y - q.r * .2, q.r * .6, 0, 7); c.fill();
      return true;
    }
    if (q.kind === 'bubble') {
      q.x += q.vx + Math.sin(now / 300 + q.ph) * 0.25; q.y += q.vy; q.life -= 0.009;
      if (q.life <= 0) { // Blase platzt
        for (var k = 0; k < 5; k++) cl.particles.push({ kind: 'mist', x: q.x, y: q.y, vx: Math.cos(k * 1.26) * 1.2, vy: Math.sin(k * 1.26) * 1.2, life: .5, r: 1.2 });
        return false;
      }
      c.globalAlpha = Math.min(1, q.life * 2) * .8;
      c.strokeStyle = 'rgba(224,242,254,.9)'; c.lineWidth = 1.2; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.stroke();
      c.fillStyle = 'rgba(186,230,253,.18)'; c.fill();
      c.strokeStyle = 'rgba(244,114,182,.5)'; c.beginPath(); c.arc(q.x, q.y, q.r * .8, 0.3, 1.6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(q.x - q.r * .35, q.y - q.r * .4, Math.max(.8, q.r * .22), 0, 7); c.fill();
      return true;
    }
    if (q.kind === 'drop') {
      q.x += q.vx; q.y += q.vy; q.vy += 0.22; q.life -= 0.01;
      if (q.y >= q.floor || q.life <= 0) { // Spritzer
        cl.particles.push({ kind: 'ring', x: q.x, y: q.y, vx: 0, vy: 0, life: 1, r: 2 });
        for (var m = 0; m < 3; m++) cl.particles.push({ kind: 'mist', x: q.x, y: q.y, vx: (Math.random() - .5) * 2.4, vy: -Math.random() * 1.8, life: .6, r: 1.3 });
        return false;
      }
      var sp = Math.min(2.2, 1 + Math.abs(q.vy) * .15);
      c.globalAlpha = .9; c.fillStyle = 'rgba(147,197,253,.95)';
      c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * sp, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(q.x - q.r * .3, q.y - q.r * .3, q.r * .35, 0, 7); c.fill();
      return true;
    }
    if (q.kind === 'ring') {
      q.r += 0.7; q.life -= 0.05;
      if (q.life <= 0) return false;
      c.globalAlpha = q.life * .7; c.strokeStyle = 'rgba(191,219,254,.95)'; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(q.x, q.y, q.r * 1.6, q.r * .55, 0, 0, 7); c.stroke();
      return true;
    }
    if (q.kind === 'mist') {
      q.x += q.vx; q.y += q.vy; q.vy += 0.12; q.life -= 0.04;
      if (q.life <= 0) return false;
      c.globalAlpha = q.life; c.fillStyle = 'rgba(219,234,254,.95)'; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill();
      return true;
    }
    if (q.kind === 'steam') {
      q.y += q.vy; q.x += Math.sin(now / 250 + q.ph) * 0.5; q.r += 0.25; q.life -= 0.014;
      if (q.life <= 0) return false;
      c.globalAlpha = q.life * .28; c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.arc(q.x + q.r * .6, q.y + q.r * .3, q.r * .7, 0, 7); c.fill();
      return true;
    }
    if (q.kind === 'spark') {
      q.life -= 0.022;
      if (q.life <= 0) return false;
      var a = Math.sin(q.life * Math.PI), r = q.r * a;
      c.globalAlpha = a; c.fillStyle = '#fffbeb';
      c.beginPath(); c.moveTo(q.x, q.y - r * 2); c.quadraticCurveTo(q.x, q.y, q.x + r * 2, q.y); c.quadraticCurveTo(q.x, q.y, q.x, q.y + r * 2);
      c.quadraticCurveTo(q.x, q.y, q.x - r * 2, q.y); c.quadraticCurveTo(q.x, q.y, q.x, q.y - r * 2); c.fill();
      return true;
    }
    return false;
  }
  function toolScale() { return Math.max(0.55, Math.min(1.4, toolRadius() / 50)); }
  function drawBrush(c, x, y, down) {
    var rot = -0.7 + (down ? Math.sin(performance.now() / 50) * 0.12 : 0), sc = toolScale();
    // Borsten biegen sich gegen die Bewegungsrichtung
    var vx = down ? (cl.vx || 0) : 0, vy = down ? (cl.vy || 0) : 0;
    var bend = Math.max(-14, Math.min(14, -(vx * Math.cos(rot) + vy * Math.sin(rot)) * 0.9)) / sc;
    c.save(); c.translate(x, y);
    c.globalAlpha = 0.22; c.strokeStyle = '#fff6e8'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(0, 0, toolRadius(), 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.rotate(rot); c.scale(sc, sc);
    var bw = 26 + state.up.brush * 4, spread = down ? 1.25 : 1, n = Math.round(bw / 2.2);
    c.lineCap = 'round';
    for (var b = 0; b < n; b++) {
      var u = n > 1 ? b / (n - 1) - .5 : 0, bx = u * (bw - 6), tipX = bx * spread + bend * (1 - Math.abs(u) * .4), tipY = down ? -2 : 0;
      c.strokeStyle = b % 3 === 0 ? '#6b4423' : b % 3 === 1 ? '#3b2412' : '#52331a'; c.lineWidth = 2.3;
      c.beginPath(); c.moveTo(bx, -26); c.quadraticCurveTo(bx + bend * .25, -12, tipX, tipY); c.stroke();
      c.strokeStyle = 'rgba(214,196,160,.75)'; c.lineWidth = 2; // staubige Spitzen
      c.beginPath(); c.moveTo(tipX - (tipX - bx) * .12, tipY - 4); c.lineTo(tipX, tipY); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-bw / 2 + 3, -25, bw - 6, 3);
    var m = c.createLinearGradient(-bw / 2, 0, bw / 2, 0); m.addColorStop(0, '#9ca3af'); m.addColorStop(.5, '#f3f4f6'); m.addColorStop(1, '#6b7280');
    c.fillStyle = m; c.fillRect(-bw / 2 + 2, -40, bw - 4, 14);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-bw / 2 + 2, -31, bw - 4, 2);
    var w = c.createLinearGradient(-6, 0, 6, 0); w.addColorStop(0, '#b45309'); w.addColorStop(.5, '#f59e0b'); w.addColorStop(1, '#92400e');
    c.fillStyle = w; c.beginPath(); c.moveTo(-7, -40); c.lineTo(7, -40); c.lineTo(5, -110); c.quadraticCurveTo(0, -118, -5, -110); c.closePath(); c.fill();
    c.restore();
  }
  function drawSponge(c, x, y, down) {
    var R = toolRadius(), t = performance.now();
    c.save(); c.translate(x, y);
    c.globalAlpha = 0.22; c.strokeStyle = '#dbeafe'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.scale(toolScale(), toolScale());
    c.rotate(-0.25 + (down ? Math.sin(t / 60) * 0.1 : 0));
    var sq = down ? 0.9 + Math.sin(t / 45) * 0.05 : 1;
    c.scale(1 / sq, sq);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    c.fillStyle = '#16a34a'; rrFill(c, -38, -40, 76, 16, 6);
    c.shadowColor = 'transparent';
    var g = c.createLinearGradient(0, -26, 0, 14); g.addColorStop(0, '#fde047'); g.addColorStop(1, '#eab308');
    c.fillStyle = g; rrFill(c, -38, -27, 76, 40, 10);
    c.fillStyle = 'rgba(161,98,7,.45)';
    [[-24, -16, 3], [-8, -8, 2.4], [10, -18, 3.2], [24, -4, 2.6], [-20, 2, 2.2], [4, 4, 3], [-30, -6, 1.8], [20, -20, 1.6]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], p[2], 0, 7); c.fill(); });
    c.fillStyle = 'rgba(255,255,255,.35)'; rrFill(c, -34, -25, 40, 5, 3);
    if (down) { c.fillStyle = 'rgba(147,197,253,.9)'; for (var d = 0; d < 3; d++) { var ph = ((t / 300) + d / 3) % 1; c.beginPath(); c.arc(-20 + d * 20, 14 + ph * 26, 3 * (1 - ph * .5), 0, 7); c.fill(); } }
    c.restore();
  }
  function drawTowel(c, x, y, down) {
    var R = toolRadius(), t = performance.now();
    c.save(); c.translate(x, y);
    c.globalAlpha = 0.22; c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.scale(toolScale(), toolScale());
    c.rotate(0.2 + (down ? Math.sin(t / 55) * 0.16 : 0));
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
    var wv = down ? Math.sin(t / 70) * 3 : 0;
    c.beginPath(); c.moveTo(-42, -34);
    c.quadraticCurveTo(0, -40 + wv, 42, -34); c.lineTo(46, 22); c.quadraticCurveTo(0, 30 - wv, -46, 22); c.closePath();
    var g = c.createLinearGradient(-46, 0, 46, 0); g.addColorStop(0, '#f472b6'); g.addColorStop(1, '#ec4899');
    c.fillStyle = g; c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-44, -18, 89, 5); c.fillRect(-45, 6, 90, 5);
    c.fillStyle = 'rgba(255,255,255,.4)'; for (var f = -40; f <= 40; f += 8) c.fillRect(f, 22 + Math.sin(f) * 1.5, 2, 6);
    c.restore();
  }
  function rrFill(c, x, y, w, h, r) { c.beginPath(); rr(c, x, y, w, h, r); c.fill(); }
  var cleanLoopOn = false;
  // Nur neu zeichnen, wenn sich etwas bewegt: spart auf dem Tablet viel Rechenzeit
  var cleanDirty = true, cleanLast = 0;
  function cleanLoop() {
    if (!cl || view !== 'wash') { cleanLoopOn = false; return; }
    var now = performance.now(), busy = cleanDirty || cl.down || cl.lock || (cl.particles && cl.particles.length) || (cl.drag);
    var wait = busy ? 0 : (!cl.done && cl.stage !== 'glue' && missingCells().length && cleanPct() >= 0.85) ? 66 : 250;
    if (now - cleanLast >= wait) { drawClean(); cleanLast = now; cleanDirty = false; }
    requestAnimationFrame(cleanLoop);
  }
  // Jeder geöffnete Knochen hält bis zu vier Bild-Leinwände (je ~1 MB). Ohne Grenze sammelt sich das beim
  // Durchtippen der Warteschlange an, und iPad/iPhone beenden die Seite (weißer Bildschirm).
  var CLEAN_KEEP = 5, cleanOrder = [];
  function freeCanvas(c) { if (c && c.getContext) { c.width = 0; c.height = 0; } }
  function dropClean(id) {
    var o = cleanCache[id]; delete cleanCache[id];
    cleanOrder = cleanOrder.filter(function (x) { return x !== id; });
    if (!o || o === cl) return;
    freeCanvas(o.boneImg); freeCanvas(o.dirtyImg); freeCanvas(o.boneFull);
    o.boneImg = o.dirtyImg = o.boneFull = null;
  }
  function dropAllClean() {
    Object.keys(cleanCache).forEach(function (k) { var o = cleanCache[k]; if (o) { freeCanvas(o.boneImg); freeCanvas(o.dirtyImg); freeCanvas(o.boneFull); } });
    cleanCache = {}; cleanOrder = [];
  }
  function getClean(entry) {
    var id = entry.id, o = cleanCache[id];
    if (!o) o = cleanCache[id] = makeClean(entry);
    cleanOrder = cleanOrder.filter(function (x) { return x !== id; }); cleanOrder.push(id);
    while (cleanOrder.length > CLEAN_KEEP) {
      // zuerst Knochen verwerfen, an denen noch nichts gemacht wurde
      var victim = null;
      for (var i = 0; i < cleanOrder.length - 1; i++) { var c = cleanCache[cleanOrder[i]]; if (!c || !c.touched) { victim = cleanOrder[i]; break; } }
      if (victim === null) victim = cleanOrder[0];
      dropClean(victim);
    }
    return o;
  }
  function openClean(id) {
    var entry = null;
    for (var j = 0; j < state.dirty.length; j++) if (state.dirty[j].id === id) entry = state.dirty[j];
    if (!entry) entry = state.dirty[0];
    if (!entry) return;
    cl = getClean(entry); cleanDirty = true;
    if (view !== 'wash') { setView('wash'); return; }
    var s = spec(entry.sp);
    $('#washStation').hidden = false; $('#washEmpty').hidden = true;
    $('#cleanKicker').textContent = SITES[entry.site].name + ' · Ebene ' + entry.layer;
    $('#cleanTitle').textContent = partLabel(bkey(entry.sp, entry.v), entry.part) + ' waschen';
    $('#cleanSpecies').style.setProperty('--c', s.c);
    $('#cleanSpecies').textContent = dinoName(bkey(entry.sp, entry.v));
    $('#cleanDone').hidden = !cl.done;
    if ($('#cleanRestart')) $('#cleanRestart').disabled = !!cl.done;
    renderWashUI(); afterBrush(); renderQueue();
    if (!cleanLoopOn) { cleanLoopOn = true; requestAnimationFrame(cleanLoop); }
  }
  function restartBone() {
    if (!cl || cl.done) return;
    var e = cl.entry;
    showModal({ title: 'Knochen neu starten?', body: '<p>Alles, was du an diesem Knochen schon geschafft hast, geht verloren. Er ist danach wieder ganz schmutzig' + (e.broken ? ', zerbrochen' : '') + (e.damaged ? ' und beschädigt' : '') + '.</p>',
      actions: [{ label: 'Weitermachen', primary: true, icon: 'i-brush' }, { label: 'Neu starten', icon: 'i-refresh', run: function () {
        var old = cl; cl = null; dropClean(e.id); if (old) { freeCanvas(old.boneImg); freeCanvas(old.dirtyImg); freeCanvas(old.boneFull); } openClean(e.id);
        sfx.click(); tone(330, 0.2, 'sine', 0.1, 0, 180); vibrate(20);
        toast('Knochen neu gestartet', 'i-refresh');
      } }] });
  }
  var HELPERS = [
    { id: 'pia', name: 'Praktikantin Pia', min: 10, every: 30, base: 250, cap: '#22c55e', desc: 'Langsam, aber gründlich.' },
    { id: 'team', name: 'Putz-Team', min: 15, every: 12, base: 1200, cap: '#3b82f6', desc: 'Drei fleißige Helfer.' },
    { id: 'pro', name: 'Museums-Profis', min: 30, every: 5, base: 5000, cap: '#a855f7', desc: 'Die Besten aus dem Museum.' }
  ];
  function helperDef(id) { return HELPERS.filter(function (h) { return h.id === id; })[0]; }
  function helperCost(h) { return Math.round(h.base * SITE_MULT[bestSite()]); }
  function helperOn() { var H = state.helper; return !!(H && helperDef(H.id) && H.until > Date.now()); }
  function helperSVG(h) {
    return '<svg class="helper-ic" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="' + h.cap + '" fill-opacity=".22"/>' +
      '<path d="M9 37c1-8 5-12 11-12s10 4 11 12Z" fill="' + h.cap + '"/><path d="M15 26l5 6 5-6" fill="#fff" fill-opacity=".85"/>' +
      '<circle cx="20" cy="17" r="7" fill="#fcd9b6" stroke="#7c4a1e" stroke-width=".8"/><circle cx="17.6" cy="16.6" r=".9" fill="#3b2a1a"/><circle cx="22.4" cy="16.6" r=".9" fill="#3b2a1a"/><path d="M17.8 19.6q2.2 1.6 4.4 0" stroke="#7c4a1e" stroke-width=".8" fill="none" stroke-linecap="round"/>' +
      '<path d="M12.6 15c0-5 3.3-7.6 7.4-7.6s7.4 2.6 7.4 7.6c-2-1.6-4.6-2.4-7.4-2.4s-5.4.8-7.4 2.4Z" fill="' + h.cap + '"/><path d="M27 15h4" stroke="' + h.cap + '" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M30 22l5-5" stroke="#a16207" stroke-width="1.8" stroke-linecap="round"/><path d="M28.5 23.5l2-2 2 2-2 2Z" fill="#fde68a" stroke="#a16207" stroke-width=".6"/></svg>';
  }
  var helperDone = 0, helperToastT = 0;
  function hireHelper(id) {
    var h = helperDef(id), c = helperCost(h); if (!h || state.coins < c) return;
    var H = state.helper, now = Date.now();
    state.coins -= c;
    if (H && H.id === id && H.until > now) H.until += h.min * 60000; // gleiche Hilfe: Zeit verlängern
    else state.helper = { id: id, until: now + h.min * 60000, last: now, acc: 0, n: 0 };
    state.stats.helpers = (state.stats.helpers || 0) + 1;
    sfx.fanfare(); vibrate([15, 30, 15]);
    toast(esc(h.name) + ' säubert jetzt ' + h.min + ' Minuten lang deine Knochen.', 'i-people');
    save(); renderHud(); renderHelpers();
  }
  var HELPER_PRIO = [
    { id: 'queue', name: 'Der Reihe nach' },
    { id: 'rainbow', name: 'Regenbogen zuerst' },
    { id: 'special', name: 'Sonderknochen zuerst' },
    { id: 'missing', name: 'Fehlende Teile zuerst' }
  ];
  var VRANK = { r: 0, g: 1, s: 2, n: 3 };
  function helperScore(d) {
    var p = state.helperPrio || 'queue', v = VRANK[d.v] !== undefined ? VRANK[d.v] : 3;
    if (p === 'rainbow') return d.v === 'r' ? 0 : 1;
    if (p === 'special') return v;
    if (p === 'missing') { var k = bkey(d.sp, d.v); return (isBuilt(k, d.part) || ownedCount(k, d.part) > 0 ? 10 : 0) + v; }
    return 0;
  }
  function helperPick() {
    var skip = cl && !cl.done && view === 'wash' ? cl.entry.id : -1, best = null, bs = 1e9;
    for (var i = 0; i < state.dirty.length; i++) {
      var d = state.dirty[i]; if (d.id === skip) continue;
      var sc = helperScore(d); if (sc < bs) { bs = sc; best = d; if (sc === 0) break; }
    }
    return best;
  }
  function helperWork() {
    var H = state.helper; if (!H || !helperDef(H.id)) return;
    var h = helperDef(H.id), now = Date.now(), end = Math.min(now, H.until);
    if (end > H.last) { H.acc += (end - H.last) / 1000; H.last = end; }
    var did = 0, e;
    while (H.acc >= h.every && (e = helperPick())) {
      H.acc -= h.every;
      if (cl && cl.entry.id === e.id) cl = null;
      creditBone(e, 5); H.n++; did++;
    }
    if (!state.dirty.length || (H.acc > h.every && !helperPick())) H.acc = Math.min(H.acc, h.every); // ohne Arbeit nicht ansparen
    if (H.until <= now && !H.ended) { H.ended = true; toast(esc(h.name) + ' hat Feierabend. Gesäubert: ' + H.n + (H.n === 1 ? ' Knochen' : ' Knochen') + '.', 'i-people'); }
    if (did) {
      helperDone += did; save(); renderHud();
      if (view === 'wash') { if (!cl) renderWash(); else renderQueue(); }
      if (view === 'bones' && now - (helperWork.lastBones || 0) > 4000) { helperWork.lastBones = now; renderHud(); }
    }
    if (helperDone && now - helperToastT > 6000) {
      helperToastT = now;
      toast(esc(h.name) + ': ' + helperDone + (helperDone === 1 ? ' Knochen' : ' Knochen') + ' gesäubert', 'i-people');
      helperDone = 0;
    }
  }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function renderHelpers() {
    var box = $('#helpers'); if (!box) return;
    var H = state.helper, on = helperOn(), h = on ? helperDef(H.id) : null, now = Date.now();
    var head = on
      ? '<div class="helper-now">' + helperSVG(h) + '<div><b>' + esc(h.name) + ' arbeitet</b><small id="helperStatus">' + helperStatus() + '</small>' +
        '<div class="pbar helper-bar"><i id="helperBar" style="width:' + Math.min(100, H.acc / h.every * 100) + '%"></i></div></div></div>'
      : '<p class="hint-line">Bezahl Helfer, dann säubern sie eine Zeit lang automatisch Knochen aus der Warteschlange. Den Knochen, an dem du gerade selbst arbeitest, lassen sie liegen.</p>';
    var prio = state.helperPrio || 'queue';
    head += '<div class="qty-seg prio-seg" role="radiogroup" aria-label="Welche Knochen die Putzhilfe zuerst säubert"><span class="qlab">Zuerst säubern</span>' +
      HELPER_PRIO.map(function (x) { return '<button type="button" role="radio" aria-checked="' + (x.id === prio) + '" data-prio="' + x.id + '">' + esc(x.name) + '</button>'; }).join('') + '</div>';
    box.innerHTML = head + '<div class="helper-row">' + HELPERS.map(function (x) {
      var c = helperCost(x), same = on && H.id === x.id;
      return '<button type="button" class="helper-opt' + (same ? ' cur' : '') + '" data-hire="' + x.id + '" data-cost="' + c + '"' + (state.coins < c ? ' disabled' : '') +
        ' aria-label="' + esc(x.name) + (same ? ' verlängern' : ' anheuern') + ': ' + x.min + ' Minuten, alle ' + x.every + ' Sekunden ein Knochen, ' + c + ' Münzen">' + helperSVG(x) +
        '<span><b>' + esc(x.name) + '</b><small>' + x.min + ' Min. · 1 Knochen alle ' + x.every + ' s</small><small>' + esc(x.desc) + '</small></span>' +
        '<em>' + (same ? 'Verlängern' : on ? 'Wechseln' : 'Anheuern') + coinPrice(c) + '</em></button>';
    }).join('') + '</div>';
    $$('[data-hire]', box).forEach(function (b) { b.addEventListener('click', function () { hireHelper(b.dataset.hire); }); });
    $$('[data-prio]', box).forEach(function (b) { b.addEventListener('click', function () { state.helperPrio = b.dataset.prio; sfx.click(); save(); renderHelpers(); }); });
  }
  function helperStatus() {
    var H = state.helper, h = helperDef(H.id), left = (H.until - Date.now()) / 1000;
    var wait = helperPick() ? 'nächster Knochen in ' + mmss(h.every - H.acc) : 'wartet auf schmutzige Knochen';
    return 'Noch ' + mmss(left) + ' · ' + wait + ' · schon ' + H.n + ' gesäubert';
  }
  function updateHelpers() {
    var box = $('#helpers'); if (!box || view !== 'wash') return;
    var on = helperOn(), shown = !!$('.helper-now', box);
    if (on !== shown) { renderHelpers(); return; }
    if (on) { var H = state.helper, h = helperDef(H.id); $('#helperStatus').textContent = helperStatus(); $('#helperBar').style.width = Math.min(100, H.acc / h.every * 100) + '%'; }
    $$('[data-hire]', box).forEach(function (b) { b.disabled = state.coins < +b.dataset.cost; });
  }
  var QUEUE_SHOW = 24, queueAll = false;
  function renderQueue() {
    var q = $('#washQueue'), n = state.dirty.length, title = $('#washQueueTitle');
    title.hidden = n < 2;
    if (n < 2) { q.innerHTML = ''; return; }
    var cnt = { r: 0, g: 0, s: 0, n: 0 };
    state.dirty.forEach(function (d) { cnt[d.v && cnt[d.v] !== undefined ? d.v : 'n']++; });
    title.innerHTML = 'Warten aufs Waschen <small class="qsum">' + n + ' Knochen' + (cnt.r ? ' · ' + cnt.r + ' Regenbogen' : '') + (cnt.g ? ' · ' + cnt.g + ' Gold' : '') + (cnt.s ? ' · ' + cnt.s + ' Silber' : '') + '</small>';
    var list = state.dirty, more = 0;
    if (!queueAll && n > QUEUE_SHOW) {
      list = state.dirty.slice(0, QUEUE_SHOW);
      if (cl && !list.some(function (d) { return d.id === cl.entry.id; })) list = [cl.entry].concat(list.slice(0, QUEUE_SHOW - 1));
      more = n - list.length;
    }
    q.innerHTML = list.map(function (d) {
      var k = bkey(d.sp, d.v), sp = spec(k), cur = cl && cl.entry.id === d.id;
      return '<li><button type="button" class="qchip r' + sp.rarity + (d.v && d.v !== 'n' ? ' v-' + d.v : '') + (cur ? ' cur' : '') + '" data-wash="' + d.id + '"' + (cur ? ' aria-current="true"' : '') + '>' +
        icon('g-bone') + '<span><b>' + esc(dinoName(k)) + '</b>' + esc(partDef(k, d.part).name) + (d.broken ? ' · zerbrochen' : '') + (d.damaged ? ' · beschädigt' : '') + '</span></button></li>';
    }).join('') + (more ? '<li><button type="button" class="qchip qmore" data-qall="1">' + icon('i-plus') + '<span><b>' + more + ' weitere</b>Alle anzeigen (kann langsam sein)</span></button></li>'
      : queueAll && n > QUEUE_SHOW ? '<li><button type="button" class="qchip qmore" data-qall="0">' + icon('i-down') + '<span><b>Weniger anzeigen</b>Nur die ersten ' + QUEUE_SHOW + '</span></button></li>' : '');
  }
  function renderWash() {
    var n = state.dirty.length;
    renderHelpers();
    $('#washInfo').textContent = n ? (n === 1 ? '1 Knochen wartet.' : n + ' Knochen warten.') + ' Kaputte Knochen musst du erst kleben, beschädigte danach eingipsen.' : 'Alles sauber! Gefundene Knochen landen hier.';
    if (!n) { cl = null; $$('#washSteps li').forEach(function (li) { li.className = ''; li.setAttribute('aria-current', 'false'); }); $('#washStation').hidden = true; $('#washEmpty').hidden = false; renderQueue(); return; }
    if (!cl || !state.dirty.some(function (d) { return d.id === cl.entry.id; })) cl = null;
    openClean(cl ? cl.entry.id : state.dirty[0].id);
  }
  function closeClean() {
    cl = null;
    if (view === 'wash') renderWash(); else if (view === 'bones') renderBones();
  }
  // Gesäuberten Knochen ins Lager buchen (auch für die Putzhilfe)
  function creditBone(e, xp) {
    var ek = bkey(e.sp, e.v);
    state.dirty = state.dirty.filter(function (x) { return x.id !== e.id; });
    dropClean(e.id);
    var wasNew = !isBuilt(ek, e.part) && !ownedCount(ek, e.part);
    if (!state.parts[ek]) state.parts[ek] = {};
    if (!state.built[ek]) state.built[ek] = {};
    state.parts[ek][e.part] = ownedCount(ek, e.part) + 1; state.stats.cleaned++; gainXP(xp + (e.broken ? 10 : 0) + (e.damaged ? 10 : 0));
    var f = state.fields[e.site];
    if (f && f.id === e.field && f.tiles[e.i] && f.tiles[e.i].item) f.tiles[e.i].item.dirty = false;
    return { ek: ek, wasNew: wasNew, reached: wasNew && skel(ek).every(function (p) { return isBuilt(ek, p.id) || ownedCount(ek, p.id) > 0; }) };
  }
  function finishClean() {
    cl.done = true;
    for (var k = 0; k < cl.cells.length; k++) { var i = cl.cells[k]; if (cl.hp[i] > 0) { cl.hp[i] = 0; } }
    cl.clean = cl.maskCount;
    for (var p = 0; p < 40; p++) cl.particles.push({ x: 320 + (Math.random() - .5) * 360, y: 200 + (Math.random() - .5) * 200, vx: (Math.random() - .5) * 4, vy: -Math.random() * 5, life: 1.2, c: '#ffe08a', r: 2 + Math.random() * 3, gold: true });
    sfx.fanfare(); vibrate([20, 30, 40]);
    var e = cl.entry, s = spec(e.sp);
    if (e.broken || e.damaged) {
      var rb = Math.round(SITES[e.site].coins[1] * (e.broken && e.damaged ? 6 : 3));
      setTimeout(function () { addCoins(rb); toast((e.damaged ? 'Restauriert' : 'Geklebt') + '! Das Museum zahlt ' + fmt(rb) + ' Münzen Finderlohn.', 'i-sparkle'); }, 700);
    }
    $('#cleanDone').hidden = false;
    var ek = bkey(e.sp, e.v);
    $('#cleanDoneText').textContent = partLabel(ek, e.part) + ' ist sauber!';
    afterBrush();
    var cr = creditBone(e, 15), wasNew = cr.wasNew, reached = cr.reached;
    save(); renderHud();
    setTimeout(function () {
      if (!cl || cl.entry !== e || view !== 'wash') return;
      var from = cleanCanvas;
      fly(from, $('.tab[data-view="bones"]'), 'g-bone', function () { bump($('.tab[data-view="bones"]')); });
      var next = state.dirty[0];
      if (reached) toast('Alle Teile für <b>' + esc(dinoName(ek)) + '</b> gefunden! Setz das Skelett im Tab Knochen zusammen.', 'g-bone');
      else if (wasNew) toast('Neues Teil: <b>' + esc(partLabel(ek, e.part)) + '</b>', 'g-bone');
      if (next) openClean(next.id); else closeClean();
    }, 1300);
  }

  // ---------- Knochen ----------
  function skeletonSVG(k, cls) {
    var html = '<svg class="skel ' + (cls || '') + '" viewBox="0 -18 160 128" aria-hidden="true"><g class="sil">' + dinoSVG(k).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</g>';
    skel(k).forEach(function (p) { html += isBuilt(k, p.id) ? '<g class="placed">' + partInner(k, p.id) + '</g>' : '<g class="slot">' + partInner(k, p.id, true) + '</g>'; });
    return html + '</svg>';
  }
  var boneTab = 'lager';
  function rarTag(k) { var r = spec(k).rarity; return '<span class="rar r' + r + '">' + RARITY[r].name + '</span>'; }
  function renderBones() {
    $$('#boneSeg button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.bt === boneTab ? 'true' : 'false'); });
    $('#boneList').hidden = boneTab !== 'lager'; $('#album').hidden = boneTab !== 'album'; $('#museum').hidden = boneTab !== 'museum';
    if (boneTab === 'album') { renderAlbum(); return; }
    if (boneTab === 'museum') { renderMuseum(); return; }
    var list = $('#boneList'); list.innerHTML = '';
    var keys = activeKeys(), lazyArt = keys.length > LAZY_FROM && 'IntersectionObserver' in window;
    if (artObs) artObs.disconnect();
    if (!keys.length) list.innerHTML = '<li class="empty-note">' + icon('i-shovel', 'i big') + '<p>Noch keine Skelettteile. Grab los! Welche Dinos es gibt, siehst du im Sammelalbum.</p></li>';
    keys.forEach(function (k) {
      var s = spec(k), N = skel(k).length, v = bvar(k);
      var built = skel(k).filter(function (p) { return isBuilt(k, p.id); }).length, can = placeable(k).length, done = isAlive(k), magic = isComplete(k) && !done;
      var dirty = state.dirty.filter(function (d) { return bkey(d.sp, d.v) === k; }).length;
      var missing = skel(k).filter(function (p) { return !hasPart(k, p.id); }).map(function (p) { return p.name; });
      var spare = skel(k).reduce(function (n, p) { return n + Math.max(0, ownedCount(k, p.id) - (isBuilt(k, p.id) ? 0 : 1)); }, 0);
      var li = document.createElement('li');
      li.className = 'bcard r' + s.rarity + ' v-' + v + (done ? ' ready' : '');
      li.style.setProperty('--c', s.c);
      var dinos = state.pens.filter(function (p) { return p.dino === k; }).length;
      li.innerHTML =
        (lazyArt ? '<div class="fossil lazy' + (done ? ' alive' : '') + '" data-art="' + k + '"><span class="art-wait" aria-hidden="true"></span></div>'
          : '<div class="fossil' + (done ? ' alive' : '') + '">' + skeletonSVG(k) + '<div class="live">' + dinoSVG(k) + '</div></div>') +
        '<div>' +
          '<h3>' + esc(dinoName(k)) + '</h3>' +
          '<p class="tags">' + rarTag(k) + (v !== 'n' ? '<span class="xmult v-' + v + '">' + VARS[v].mult + 'x Geld</span>' : '') + '<span class="site-tag">' + esc(SITES[s.site].name) + '</span></p>' +
          '<p class="meta">Verdient <b>' + fmt(dinoIncome(k)) + '/s</b>' + (dinos ? ' · ' + dinos + ' im Park' : '') + '</p>' +
          '<div class="pbar" role="progressbar" aria-label="Skelett ' + esc(dinoName(k)) + '" aria-valuemin="0" aria-valuemax="' + N + '" aria-valuenow="' + built + '"><i style="width:' + (built / N * 100) + '%"></i></div>' +
          '<div class="pcount">' + icon('g-bone') + '<span>' + built + ' von ' + N + ' Teilen eingebaut' +
            (can ? ' · <b>' + can + ' bereit</b>' : '') + (dirty ? ' · ' + dirty + ' schmutzig' : '') + (spare ? ' · ' + spare + ' auf Vorrat' : '') + '</span></div>' +
          (missing.length && missing.length < N ? '<p class="note">Fehlt noch: ' + esc(missing.join(', ')) + '</p>' : '') +
          (v !== 'n' ? '<p class="note">Braucht ein ganzes Skelett aus ' + VARS[v].name + '-Teilen.</p>' : '') +
          '<div class="act"></div>' +
        '</div>';
      var act = li.querySelector('.act');
      var btn = function (cls, ic, label, fn) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls + ' small';
        b.innerHTML = icon(ic) + '<span>' + label + '</span>'; b.addEventListener('click', fn); act.appendChild(b);
      };
      var free = freeFor(k);
      if (done) btn(free >= 0 ? 'primary' : 'ghost', free >= 0 ? 'i-fence' : 'i-plus', free >= 0 ? 'Ins Gehege setzen' : 'Erst Platz kaufen', function () { if (free >= 0) placeDino(k); else setView('park'); });
      else if (magic) btn('primary', 'i-wand', 'Zum Leben erwecken', function () { openBuild(k); });
      else if (can) btn('primary', 'i-wrench', 'Skelett bauen', function () { openBuild(k); });
      if (!done && dirty) btn('ghost', 'i-brush', 'Jetzt säubern', function () { openClean(state.dirty.filter(function (d) { return bkey(d.sp, d.v) === k; })[0].id); });
      if (!done && !magic && !can && built) btn('ghost', 'i-wrench', 'Skelett ansehen', function () { openBuild(k); });
      if (spare) {
        var price = sparePrice(k) * spare;
        btn('ghost', 'g-coin', 'Vorrat verkaufen +' + fmt(price), function () { sellSpare(k); });
      }
      list.appendChild(li);
    });
    if (lazyArt) watchArt(list);
  }
  var LAZY_FROM = 8, artObs = null;
  function fillArt(el) {
    if (!el.classList.contains('lazy')) return;
    var k = el.dataset.art; el.classList.remove('lazy');
    el.innerHTML = skeletonSVG(k) + '<div class="live">' + dinoSVG(k) + '</div>';
  }
  function watchArt(list) {
    var lz = $$('.fossil.lazy', list); if (!lz.length) return;
    artObs = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { fillArt(x.target); artObs.unobserve(x.target); } }); }, { rootMargin: '300px 0px' });
    lz.forEach(function (el) { artObs.observe(el); });
  }
  function sparePrice(k) { return Math.max(5, Math.round(dinoIncome(k) * 20 / skel(k).length)); }
  function sellSpare(k) {
    var n = 0;
    skel(k).forEach(function (p) {
      var keep = isBuilt(k, p.id) ? 0 : 1, c = ownedCount(k, p.id);
      if (c > keep) { n += c - keep; state.parts[k][p.id] = keep; }
    });
    if (!n) return;
    var amt = sparePrice(k) * n;
    state.stats.sold += n; addCoins(amt); sfx.coin(); save();
    toast(n + (n === 1 ? ' Teil' : ' Teile') + ' verkauft: +' + fmt(amt) + ' Münzen', 'g-coin');
    renderBones();
  }
  function renderAlbum() {
    var box = $('#album'), html = '', got = 0, gotV = 0;
    SITE_ORDER.forEach(function (site) {
      var have = ORDER.filter(function (id) { return SPECIES[id].site === site && VAR_KEYS.some(function (v) { return state.album[bkey(id, v)]; }); }).length, full = have === 6;
      html += '<section class="alb-site"><h2 class="sub-title">' + esc(SITES[site].name) + (state.sites[site] ? '' : ' ' + icon('i-lock')) +
        '<span class="set-tag' + (full ? ' on' : '') + '">' + (full ? icon('i-check') + 'Komplett: +50 % Geld' : have + '/6 · komplett = +50 % Geld') + '</span></h2><ul class="alb-grid">';
      ORDER.filter(function (id) { return SPECIES[id].site === site; }).forEach(function (id) {
        var s = SPECIES[id], has = VAR_KEYS.filter(function (v) { return state.album[bkey(id, v)]; }), seen = state.seen[id] || has.length;
        if (has.length) got++;
        gotV += has.filter(function (v) { return v !== 'n'; }).length;
        var best = has.length ? has[has.length - 1] : 'n';
        html += '<li class="alb-card r' + s.rarity + (has.length ? ' got' : seen ? ' seen' : ' unknown') + '">' +
          '<div class="alb-art">' + dinoSVG(bkey(id, best), has.length ? '' : 'sil-only') + '</div>' +
          '<b>' + (seen ? esc(s.name) : '???') + '</b>' + rarTag(id) +
          '<span class="vdots">' + VAR_KEYS.map(function (v) { return '<i class="vd v-' + v + (state.album[bkey(id, v)] ? ' on' : '') + '" title="' + VARS[v].name + '"></i>'; }).join('') + '</span>' +
          '<small>' + (seen ? fmt(s.income) + '/s · ' + skel(id).length + ' Teile' : 'Noch nicht entdeckt') + '</small></li>';
      });
      html += '</ul></section>';
    });
    box.innerHTML = '<div class="alb-sum"><span>' + icon('i-star') + '<b>' + got + '</b> von ' + ORDER.length + ' Arten</span><span><i class="vd v-s on"></i><i class="vd v-g on"></i><i class="vd v-r on"></i><b>' + gotV + '</b> von ' + (ORDER.length * 3) + ' Sonderfarben</span></div>' +
      vitrineHTML() + '<p class="hint-line">Pro Fundort: 3 häufige Arten (je 20 %), 2 seltene (je 15 %) und 1 legendäre (10 %). Die Punkte zeigen Normal, Silber, Gold und Regenbogen. Seltene Dinos verdienen 4-mal, legendäre 15-mal so viel wie häufige. Jeder Fundort verdient deutlich mehr als der vorige. Hast du alle 6 Arten eines Fundorts gebaut, verdienen dessen Dinos 50 % mehr.</p>' + html;
  }

  // ---------- Skelett zusammensetzen ----------
  var bd = null; // { k, sel, wrong:{} }
  var bboxCache = {};
  function partBox(k, id) {
    var key = k + ':' + id;
    if (bboxCache[key]) return bboxCache[key];
    var m = $('#measure');
    m.innerHTML = '<g>' + partInner(k, id) + '</g>';
    var b = m.firstChild.getBBox();
    var r = { x: b.x - 3, y: b.y - 3, w: b.width + 6, h: b.height + 6, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
    m.innerHTML = '';
    return (bboxCache[key] = r);
  }
  function pieceSVG(k, id, cls, style) {
    var b = partBox(k, id);
    return '<svg class="' + (cls || '') + '" viewBox="' + b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h + '"' + (style ? ' style="' + style + '"' : '') + ' aria-hidden="true">' + partInner(k, id) + '</svg>';
  }
  function openBuild(k) {
    bd = { k: k, sel: null, wrong: {} };
    var s = spec(k);
    $('#buildSpecies').style.setProperty('--c', s.c);
    $('#buildSpecies').textContent = dinoName(k);
    $('#buildDone').hidden = true;
    $('#build').hidden = false; document.body.classList.add('no-scroll');
    renderBuild();
    if (isComplete(k) && !state.alive[k]) startWand();
    else if (isAlive(k)) { bd.shown = true; buildComplete(); }
    setTimeout(function () { var f = $('#tray .piece') || $('#wandKey') || $('#buildClose'); f.focus(); }, 30);
  }
  function closeBuild() {
    if (!bd) return;
    $('#build').hidden = true; document.body.classList.remove('no-scroll');
    bd = null; endDrag(); $('#board').classList.remove('wanding');
    renderHud();
    if (view === 'bones') renderBones(); else if (view === 'park') renderPark();
  }
  function renderBuild(flash) {
    var k = bd.k, N = skel(k).length, built = 0, html = '<g class="sil">' + dinoSVG(k).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</g>';
    skel(k).forEach(function (p) {
      if (isBuilt(k, p.id)) { built++; html += '<g class="placed' + (flash === p.id ? ' flash' : '') + '">' + partInner(k, p.id) + '</g>'; }
      else html += '<g class="slot' + ((bd.wrong[p.id] || 0) >= 2 && bd.sel === p.id ? ' hint' : '') + '" data-p="' + p.id + '">' + partInner(k, p.id, true) + '</g>';
    });
    if (bd.wand) {
      html += '<g class="wand-layer"><ellipse class="wand-guide" cx="' + WC.x + '" cy="' + WC.y + '" rx="74" ry="56"/>' +
        '<path class="wand-arc" id="wandArc" d=""/><path class="wand-trail" id="wandTrail" d=""/><g id="wandSparks"></g>' +
        '<g class="wand-tool" id="wandTool" transform="translate(' + (WC.x + 74) + ' ' + WC.y + ')">' +
          '<path d="M1.5 1.5L17 17" stroke="#3b1d0a" stroke-width="3.2" stroke-linecap="round"/><path d="M12.5 12.5L17 17" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path class="wand-star" d="M0 -6.5L1.9 -2 6.5 -1.6 3 1.5 4 6 0 3.6 -4 6 -3 1.5 -6.5 -1.6 -1.9 -2Z" fill="#fde047" stroke="#b45309" stroke-width=".9" stroke-linejoin="round"/></g></g>';
    }
    $('#board').innerHTML = html;
    $('#buildProg').textContent = built + ' von ' + N + ' Teilen';
    var tray = $('#tray'), can = placeable(k);
    tray.innerHTML = '';
    can.forEach(function (p) {
      var li = document.createElement('li'), n = ownedCount(k, p.id);
      li.innerHTML = '<button type="button" class="piece' + (bd.sel === p.id ? ' sel' : '') + '" data-p="' + p.id + '" aria-pressed="' + (bd.sel === p.id) + '">' +
        pieceSVG(k, p.id) + '<span>' + esc(p.name) + '</span>' + (n > 1 ? '<b class="cnt">' + n + '×</b>' : '') + '</button>';
      tray.appendChild(li);
    });
    var missing = skel(k).filter(function (p) { return !isBuilt(k, p.id) && !ownedCount(k, p.id); }).length;
    if (bd.wand) tray.innerHTML = '<li class="tray-empty wand-note">' + icon('i-wand') + '<span>Kringel mit dem Zauberstab einmal ganz um den Dino herum, dann erwacht er.</span>' +
      '<button type="button" class="btn ghost small sr-focus" id="wandKey">Zauber per Tastatur</button></li>';
    else if (!can.length && missing) tray.innerHTML = '<li class="tray-empty">' + icon('i-shovel') + '<span>Dir fehlen noch ' + missing + (missing === 1 ? ' Teil' : ' Teile') + '. Grab weiter und säubere sie!</span></li>';
  }
  function boardPoint(cx, cy) {
    var svg = $('#board'), m = svg.getScreenCTM(); if (!m) return null;
    var pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    return pt.matrixTransform(m.inverse());
  }
  function tryPlace(id, cx, cy) {
    var k = bd.k, b = partBox(k, id), p = boardPoint(cx, cy);
    if (!p) return false;
    var tol = Math.max(14, Math.min(b.w, b.h) * 0.45);
    if (Math.hypot(p.x - b.cx, p.y - b.cy) <= tol) { placePart(id); return true; }
    bd.wrong[id] = (bd.wrong[id] || 0) + 1;
    sfx.empty(); vibrate(30);
    var st = $('#boardStage'); st.classList.remove('nope'); void st.offsetWidth; st.classList.add('nope');
    setHint(bd.wrong[id] >= 2 ? 'Tipp: Die leuchtende Stelle gehört zu „' + partDef(k, id).name + '“.' : 'Passt da nicht. Schau dir die Form im Umriss genau an!');
    bd.sel = id; renderBuild();
    return false;
  }
  function setHint(t) { $('#buildHint span').textContent = t; }
  function placePart(id) {
    var k = bd.k;
    state.parts[k][id] = ownedCount(k, id) - 1;
    if (!state.parts[k][id]) delete state.parts[k][id];
    state.built[k][id] = true;
    bd.sel = null;
    save();
    sfx.bone(); vibrate(15);
    if (state.gfx === 'bwae') sfx.silly();
    setHint(any(['Passt perfekt!', 'Klick, sitzt!', 'Super, genau da hin!', 'Richtig!']));
    renderBuild(id);
    if (isComplete(k)) setTimeout(startWand, 450);
  }
  var WC = { x: 80, y: 46 };
  function startWand() {
    if (!bd) return;
    bd.wand = { sum: 0, lastA: null, pts: [], down: false, pid: null };
    $('#board').classList.add('wanding');
    setHint('Letzter Schritt: Nimm den Zauberstab und kringel einmal ganz um den Dino herum!');
    $('#buildProg').textContent = 'Zauber: 0 %';
    renderBuild();
    var kb = $('#wandKey'); if (kb) kb.addEventListener('click', function () { autoWand(); });
    tone(784, 0.2, 'sine', 0.08); tone(1175, 0.3, 'sine', 0.06, 0.12);
  }
  function wandMoveTo(p) {
    var w = bd && bd.wand; if (!w) return;
    var tool = $('#wandTool'); if (tool) tool.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
    if (!w.down) return;
    w.pts.push([p.x, p.y]); if (w.pts.length > 46) w.pts.shift();
    $('#wandTrail').setAttribute('d', w.pts.length > 1 ? 'M' + w.pts.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') : '');
    var dx = p.x - WC.x, dy = p.y - WC.y, a = Math.atan2(dy, dx);
    if (Math.hypot(dx / 74, dy / 56) > 0.45) {
      if (w.lastA !== null) { var d = a - w.lastA; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 1.2) w.sum += d; }
      w.lastA = a;
    } else w.lastA = null;
    var pr = Math.min(1, Math.abs(w.sum) / (2 * Math.PI));
    $('#buildProg').textContent = 'Zauber: ' + Math.floor(pr * 100) + ' %';
    // Bogen zeigt, wie weit der Kringel schon ist
    var arc = $('#wandArc');
    if (arc && pr > 0.01) {
      var a0 = w.startA === undefined ? (w.startA = a) : w.startA, sweep = (w.sum >= 0 ? 1 : -1) * pr * 2 * Math.PI, steps = Math.max(2, Math.ceil(pr * 40)), dd = '';
      for (var n = 0; n <= steps; n++) { var t = a0 + sweep * n / steps; dd += (n ? 'L' : 'M') + (WC.x + Math.cos(t) * 74).toFixed(1) + ' ' + (WC.y + Math.sin(t) * 56).toFixed(1); }
      arc.setAttribute('d', dd);
    }
    if (Math.random() < 0.45) wandSpark(p.x + (Math.random() - .5) * 8, p.y + (Math.random() - .5) * 8);
    var now = performance.now();
    if (!w.lastSnd || now - w.lastSnd > 90) { w.lastSnd = now; tone(900 + pr * 900 + Math.random() * 200, 0.07, 'sine', 0.04); }
    if (pr >= 1) wandDone();
  }
  function wandSpark(x, y) {
    var g = $('#wandSparks'); if (!g) return;
    var cols = ['#fde047', '#f0abfc', '#93c5fd', '#fff'];
    var el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    el.setAttribute('cx', x.toFixed(1)); el.setAttribute('cy', y.toFixed(1)); el.setAttribute('r', (1 + Math.random() * 1.8).toFixed(1));
    el.setAttribute('fill', cols[rnd(0, 3)]); el.setAttribute('class', 'wspark');
    g.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 800);
    if (g.childNodes.length > 60) g.removeChild(g.firstChild);
  }
  function wandDone() {
    if (!bd || !bd.wand) return;
    bd.wand = null;
    $('#board').classList.remove('wanding');
    var st = $('#boardStage'); st.classList.remove('magic'); void st.offsetWidth; st.classList.add('magic');
    [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.18, 'sine', 0.09, i * 0.06); });
    for (var n = 0; n < 40; n++) wandSpark(WC.x + Math.cos(n / 40 * 6.28) * 74, WC.y + Math.sin(n / 40 * 6.28) * 56);
    setTimeout(function () { if (bd) { renderBuild(); buildComplete(); } }, 650);
  }
  function autoWand() {
    if (!bd || !bd.wand) return;
    var w = bd.wand, n = 0; w.down = true;
    var tmr = setInterval(function () {
      if (!bd || !bd.wand) { clearInterval(tmr); return; }
      var t = n / 30 * 2 * Math.PI; n++;
      wandMoveTo({ x: WC.x + Math.cos(t) * 74, y: WC.y + Math.sin(t) * 56 });
    }, 30);
  }
  function onWandDown(e) {
    if (!bd || !bd.wand) return;
    e.preventDefault();
    var w = bd.wand; w.down = true; w.pid = e.pointerId; w.lastA = null;
    try { $('#board').setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    var p = boardPoint(e.clientX, e.clientY); if (p) wandMoveTo(p);
  }
  function onWandMove(e) {
    if (!bd || !bd.wand) return;
    var p = boardPoint(e.clientX, e.clientY); if (p) wandMoveTo(p);
  }
  function onWandUp() { if (bd && bd.wand) { bd.wand.down = false; bd.wand.lastA = null; } }
  function buildComplete() {
    if (!bd) return;
    var again = bd.shown; bd.shown = false;
    state.alive[bd.k] = true;
    var k = bd.k, s = spec(k), free = freeFor(k);
    if (!again) { sfx.roar(); setTimeout(sfx.fanfare, 350); vibrate([30, 40, 60]); state.stats.built = (state.stats.built || 0) + 1; gainXP(60); }
    var site = spec(k).site, wasSet = setDone(site);
    var firstTime = !state.album[k]; state.album[k] = true; save(); renderHud();
    if (!wasSet && setDone(site)) setTimeout(function () { sfx.fanfare(); toast('Alle 6 Arten aus ' + esc(SITES[site].name) + ' gesammelt! Ihre Dinos verdienen jetzt 50 % mehr.', 'i-star'); }, 2200);
    if (firstTime) setTimeout(function () { toast('Neu im Sammelalbum: <b>' + esc(dinoName(k)) + '</b>', 'i-star'); }, 900);
    var d = $('#buildDone');
    d.innerHTML = '<div class="alive-art">' + dinoSVG(k) + '</div><b>' + esc(dinoName(k)) + ' lebt!</b>' +
      '<div class="modal-actions"><button type="button" class="btn primary" id="buildPlace">' + icon(free >= 0 ? 'i-fence' : 'i-plus') + '<span>' + (free >= 0 ? 'Ins Gehege setzen' : 'Platz im Gehege kaufen') + '</span></button></div>';
    d.hidden = false;
    setHint('Das Skelett ist komplett und der Zauber hat den Dino erweckt!');
    on('#buildPlace', 'click', function () {
      closeBuild();
      if (free >= 0) placeDino(k); else setView('park');
    });
    setTimeout(function () { var b = $('#buildPlace'); if (b) b.focus(); }, 40);
  }
  // Ziehen und Ablegen
  var drag = null;
  function endDrag() { if (drag && drag.ghost) drag.ghost.remove(); drag = null; }
  function onPieceDown(e) {
    var b = e.target.closest('.piece'); if (!b || !bd) return;
    if (e.button !== undefined && e.button !== 0) return;
    drag = { id: b.dataset.p, x0: e.clientX, y0: e.clientY, moved: false, btn: b, pid: e.pointerId };
    try { b.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    e.preventDefault();
  }
  function onPieceMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      var bx = partBox(bd.k, drag.id), m = $('#board').getScreenCTM(), sc = m ? m.a : 3;
      var g = document.createElement('div'); g.className = 'drag-ghost';
      g.innerHTML = pieceSVG(bd.k, drag.id, '', 'width:' + (bx.w * sc) + 'px;height:' + (bx.h * sc) + 'px');
      document.body.appendChild(g); drag.ghost = g; drag.w = bx.w * sc; drag.h = bx.h * sc;
      drag.btn.classList.add('lifted');
      sfx.click();
    }
    drag.ghost.style.transform = 'translate(' + (e.clientX - drag.w / 2) + 'px,' + (e.clientY - drag.h / 2) + 'px)';
  }
  function onPieceUp(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag; d.btn.classList.remove('lifted'); endDrag();
    if (d.moved) { tryPlace(d.id, e.clientX, e.clientY); return; }
    bd.sel = bd.sel === d.id ? null : d.id; sfx.click();
    setHint(bd.sel ? 'Jetzt tippe auf die Stelle, wo „' + partDef(bd.k, bd.sel).name + '“ hingehört.' : 'Zieh ein Teil an seine Stelle im Umriss. Oder tippe erst das Teil und dann die Stelle an.');
    renderBuild();
  }
  function onBoardTap(e) {
    if (!bd || bd.wand || !bd.sel || !$('#buildDone').hidden) return;
    tryPlace(bd.sel, e.clientX, e.clientY);
  }

  function placeDino(k) {
    var i = freeFor(k); if (i < 0 || !isAlive(k)) return;
    delete state.alive[k];
    var s = spec(k);
    state.built[k] = {};
    state.pens[i] = { site: spec(k).site, dino: k, level: 1, stored: 0 };
    state.stats.dinos++;
    save(); renderHud();
    if (view === 'park') renderPark();
    sfx.roar(); setTimeout(sfx.fanfare, 350); vibrate([30, 40, 60]);
    showModal({
      art: dinoSVG(k),
      title: dinoName(k) + ' ist eingezogen!',
      body: '<p>Er verdient ab jetzt <b>' + fmt(dinoIncome(k)) + (dinoIncome(k) === 1 ? ' Münze' : ' Münzen') + ' pro Sekunde</b>' + (bvar(k) !== 'n' ? ' (' + VARS[bvar(k)].mult + 'x dank ' + VARS[bvar(k)].name + ')' : '') + '. Sammle sie im Park ein.</p>',
      actions: [{ label: 'Zum Park', primary: true, icon: 'i-fence', run: function () { setView('park'); } }, { label: 'Weiter graben', icon: 'i-shovel', run: function () { setView('dig'); } }]
    });
  }

  // ---------- Park ----------
  var TREE = '<svg class="tree" viewBox="0 0 34 64" aria-hidden="true"><path d="M15 30h4l2 34h-8Z" fill="#7a4a1f"/><path d="M17 4C6 4 0 14 2 24c2 8 10 12 15 12s13-4 15-12c2-10-4-20-15-20Z" fill="#3f7d2a"/><path d="M17 4C8 4 4 12 6 20c4-6 10-10 18-10-2-4-4-6-7-6Z" fill="#6cb04a"/></svg>';
  function yardRow(p, i) {
    var li = document.createElement('li');
    li.className = 'yrow';
    var v = bvar(p.dino);
    li.innerHTML = '<span class="yic">' + dinoSVG(p.dino) + '</span>' +
      '<div class="ytx"><b class="nm r' + spec(p.dino).rarity + '">' + esc(dinoName(p.dino)) + (v !== 'n' ? ' <span class="xmult v-' + v + '">' + VARS[v].mult + 'x</span>' : '') + '</b>' +
      '<small>' + (isBaby(p) ? 'Baby, groß in ' + Math.ceil((BABY_TIME - (Date.now() - p.born)) / 60000) + ' Min. · ' : '') + 'Stufe ' + p.level + '/' + PEN_LEVELS + ' · ' + fmt(penIncome(p)) + '/s' + (isNight() && nightOwl(p.dino) ? ' · nachtaktiv +50 %' : '') + '</small>' +
      '<span class="foodbar" data-food="' + i + '" title="Futter"><i style="width:' + Math.round(p.food * 100) + '%"></i></span></div>';
    if (p.level < PEN_LEVELS) {
      var c = penUpCost(p), ub = document.createElement('button');
      ub.type = 'button'; ub.className = 'btn ghost small yup'; ub.dataset.up = i; ub.dataset.cost = c;
      ub.innerHTML = icon('i-up') + coinPrice(c);
      ub.setAttribute('aria-label', esc(dinoName(p.dino)) + ' ausbauen auf Stufe ' + (p.level + 1) + ' für ' + c + ' Münzen');
      li.appendChild(ub);
    } else {
      li.insertAdjacentHTML('beforeend', '<span class="ymax">' + icon('i-check') + 'Max</span>');
    }
    return li;
  }
  function yardScene(site, idx) {
    var night = isNight(), lights = state.deco[site] && state.deco[site].lights;
    var html = '<div class="pen-scene yard' + (night ? ' night' : '') + '"><i class="hill"></i>' + (night ? '<i class="moon"></i><i class="stars"></i>' : '') +
      (lights ? '<i class="lightchain"></i>' : '') +
      TREE.replace('class="tree"', 'class="tree" style="left:6%"') + TREE.replace('class="tree"', 'class="tree t2" style="left:78%"') +
      '<i class="disco" aria-hidden="true"></i>';
    var n = idx.length;
    idx.forEach(function (i, o) {
      var dur = 10 + (i * 3.7) % 7, delay = -((i * 2.3) % dur);
      var left = n > 1 ? 2 + (o * 56 / (n - 1)) : 20, bottom = 10 + (o % 3) * 9, range = 40 + (i * 23) % 70;
      var st = 'left:' + left.toFixed(1) + '%;bottom:' + bottom + 'px;z-index:' + (6 - o % 3) + ';--dur:' + dur.toFixed(1) + 's;--delay:' + delay.toFixed(1) + 's;--range:' + range + 'px';
      var pp = state.pens[i];
      html += '<div class="walker' + (isBaby(pp) ? ' baby' : '') + (pp.food < 0.3 ? ' hungry' : '') + '" data-pet="' + i + '" style="' + st + '">' + dinoSVG(pp.dino) + (pp.food < 0.3 ? '<i class="hunger">' + icon('i-food') + '</i>' : '') + '</div>' +
        '<b class="say" data-say="' + i + '" style="' + st.replace(/bottom:\d+px;z-index:\d;/, '') + '" aria-hidden="true"></b>';
    });
    if (!n) html += '<span class="yard-empty">Noch leer</span>';
    var vis = Math.min(6, Math.ceil(visitors(site) / 5)), VC = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899'];
    for (var v = 0; v < vis; v++) html += '<i class="visitor" style="--vc:' + VC[(v + site.length) % 6] + ';--vd:' + (14 + v * 3.3).toFixed(1) + 's;--vdl:-' + (v * 4.1).toFixed(1) + 's"><b></b></i>';
    var ab = ATTR.filter(function (a) { return attrLv(site, a.id) > 0; });
    if (ab.length) html += '<span class="yard-attr" aria-hidden="true">' + ab.map(function (a) { return attrSVG(a.id); }).join('') + '</span>';
    html += '<i class="fence"></i><button class="bubble" type="button" data-collect="' + site + '">' + icon('g-coin') + '<span class="amt">0</span></button></div>';
    return html;
  }
  function parkOrder() {
    var list = SITE_ORDER.filter(function (k) { return state.sites[k]; });
    if (state.pinned && state.sites[state.pinned]) list = [state.pinned].concat(list.filter(function (k) { return k !== state.pinned; }));
    return list;
  }
  function renderPark() {
    var box = $('#pens'); box.innerHTML = incubatorHTML();
    var any = state.pens.some(function (p) { return p.dino; });
    parkOrder().forEach(function (site) {
      var own = [], used = [], slots = 0;
      state.pens.forEach(function (p, i) { if (p.site === site) { slots++; own.push(i); if (p.dino) used.push(i); } });
      var pinned = state.pinned === site;
      var sec = document.createElement('section'); sec.className = 'park w-' + site + (pinned ? ' pinned' : '');
      var meter = '';
      for (var m = 0; m < PARK_MAX; m++) meter += '<i class="' + (m < used.length ? 'on' : m < slots ? 'free' : '') + '"></i>';
      var dOwn = (state.deco[site] = state.deco[site] || {}), pb = parkBonus(site);
      var nOwn = PARK_DECO.filter(function (d) { return dOwn[d.id]; }).length;
      var decoHTML = '<details class="deco-box"' + (state.decoOpen && state.decoOpen[site] ? ' open' : '') + ' data-site="' + site + '"><summary>' + icon('i-sparkle') + '<span>Deko und Attraktionen · <b>+' + Math.round((pb * attrBonus(site) - 1) * 100) + ' %</b> Geld</span>' + icon('i-down', 'i chev') + '</summary><div class="deco-row">' + PARK_DECO.map(function (d) {
        var has = dOwn[d.id], c = decoCost(site, d);
        return has ? '<span class="pdeco owned" title="' + esc(d.name) + ' +' + Math.round(d.bonus * 100) + ' %">' + decoSVG(d.id) + '<span>' + esc(d.name) + '</span></span>'
          : '<button type="button" class="pdeco buy" data-deco="' + site + '|' + d.id + '" data-cost="' + c + '" aria-label="' + esc(d.name) + ' kaufen: +' + Math.round(d.bonus * 100) + ' % Geld für ' + c + ' Münzen">' + decoSVG(d.id) + '<span>' + esc(d.name) + ' <b>+' + Math.round(d.bonus * 100) + ' %</b></span>' + coinPrice(c) + '</button>';
      }).join('') + '</div>' + attrHTML(site) + '</details>';
      var sum = used.reduce(function (a, i) { return a + penIncome(state.pens[i]); }, 0);
      sec.innerHTML = '<header class="park-head"><div><p class="kicker">' + (pinned ? icon('i-pin') + 'Angepinnt' : 'Gehege') + '</p><h2>' + esc(SITES[site].name) + '</h2></div>' +
        '<div class="park-tools"><div class="park-cap" aria-label="' + used.length + ' Dinos, ' + slots + ' von ' + PARK_MAX + ' Plätzen"><span><b>' + used.length + '/' + slots + '</b> Plätze · ' + fmt(sum) + '/s</span><span class="cap-meter">' + meter + '</span></div>' +
        '<button type="button" class="pin-btn' + (pinned ? ' on' : '') + '" data-pin="' + site + '" aria-pressed="' + pinned + '" aria-label="' + (pinned ? 'Gehege ' + esc(SITES[site].name) + ' lösen' : 'Gehege ' + esc(SITES[site].name) + ' oben anpinnen') + '" title="' + (pinned ? 'Lösen' : 'Oben anpinnen') + '">' + icon('i-pushpin') + '</button></div></header>' +
        '<div class="park-stats"><span class="pchip">' + icon('i-people') + '<b>' + visitors(site) + '</b> Besucher · +' + visitors(site) + ' %</span>' +
        '<span class="pchip' + (siteFood(site) < 0.3 ? ' warn' : '') + '">' + icon('i-food') + 'Futter <b class="food-pct" data-site="' + site + '">' + Math.round(siteFood(site) * 100) + ' %</b></span>' +
        (isNight() ? '<span class="pchip night">' + icon('i-moon') + 'Nacht: Raptoren +50 %</span>' : '') +
        (used.length ? '<button type="button" class="btn ghost small feed-btn" data-feed="' + site + '" data-cost="' + feedCost(site) + '">' + icon('i-food') + '<span>Füttern</span>' + coinPrice(feedCost(site)) + '</button>' : '') + '</div>' +
        yardScene(site, used);
      var ul = document.createElement('ul'); ul.className = 'yard-list';
      used.forEach(function (i) { ul.appendChild(yardRow(state.pens[i], i)); });
      var free = slots - used.length;
      var ready = activeKeys().filter(function (k) { return isAlive(k) && spec(k).site === site; });
      if (free > 0) {
        var fl = document.createElement('li'); fl.className = 'yrow yfree';
        fl.innerHTML = '<span class="yic empty">' + icon('i-plus') + '</span><div class="ytx"><b>' + free + (free === 1 ? ' Platz frei' : ' Plätze frei') + '</b><small>' + (ready.length ? 'Bereit zum Einsetzen:' : 'Setze hier fertige Dinos aus ' + esc(SITES[site].name) + ' ein.') + '</small></div>';
        ready.slice(-Math.min(free, 3)).forEach(function (rk) {
          var pbn = document.createElement('button');
          pbn.type = 'button'; pbn.className = 'btn primary small';
          pbn.innerHTML = icon('i-plus') + '<span>' + esc(dinoName(rk)) + '</span>';
          pbn.setAttribute('aria-label', esc(dinoName(rk)) + ' einsetzen');
          pbn.addEventListener('click', function () { placeDino(rk); });
          fl.appendChild(pbn);
        });
        ul.appendChild(fl);
      }
      if (slots < PARK_MAX) {
        var c = buildCost(site), bl = document.createElement('li'); bl.className = 'yrow ybuild';
        bl.innerHTML = '<span class="yic empty">' + icon('i-fence') + '</span><div class="ytx"><b>Platz ' + (slots + 1) + ' von ' + PARK_MAX + '</b><small>Mehr Platz im Gehege</small></div>' +
          '<button class="btn ghost small" type="button" data-build="' + site + '" data-cost="' + c + '">' + icon('i-plus') + '<span>Platz kaufen</span>' + coinPrice(c) + '</button>';
        ul.appendChild(bl);
      }
      sec.appendChild(ul);
      sec.insertAdjacentHTML('beforeend', decoHTML);
      sec.querySelector('.deco-box').addEventListener('toggle', function (ev) { state.decoOpen = state.decoOpen || {}; state.decoOpen[site] = ev.target.open; save(); });
      box.appendChild(sec);
    });
    $('#parkInfo').textContent = any ? 'Jeder Fundort hat ein Gehege mit bis zu ' + PARK_MAX + ' Plätzen. Mit der Nadel pinnst du ein Gehege nach oben.' : 'Noch kein Dino im Park. Grabe Knochen aus, säubere sie und setze deinen ersten Dino ins Gehege.';
    updatePark();
  }
  function updatePark() {
    if (view !== 'park') return;
    var total = 0;
    $$('.bubble[data-collect]').forEach(function (b) {
      var amt = 0, full = false;
      sitePens(b.dataset.collect).forEach(function (p) { if (!p.dino) return; amt += Math.floor(p.stored); if (p.stored >= penCap(p) * 0.999) full = true; });
      total += amt;
      b.querySelector('.amt').textContent = fmt(amt);
      b.disabled = amt < 1;
      b.classList.toggle('full', full);
      b.setAttribute('aria-label', fmt(amt) + ' Münzen einsammeln');
    });
    $$('[data-up]').forEach(function (b) { b.disabled = state.coins < +b.dataset.cost; });
    $$('[data-build], [data-deco], [data-feed], [data-attr]').forEach(function (b) { b.disabled = state.coins < +b.dataset.cost; });
    $$('.foodbar[data-food]').forEach(function (fb) { var p = state.pens[+fb.dataset.food]; if (p) { fb.firstChild.style.width = Math.round(p.food * 100) + '%'; fb.classList.toggle('low', p.food < 0.3); } });
    $$('.food-pct').forEach(function (b) { b.textContent = Math.round(siteFood(b.dataset.site) * 100) + ' %'; });
    var eggNeedsRender = false;
    $$('.egg[data-egg]').forEach(function (li) {
      var e = state.eggs.filter(function (x) { return x.id === +li.dataset.egg; })[0]; if (!e) return;
      var left = eggLeft(e), t = li.querySelector('.egg-t');
      if (left <= 0 && !li.classList.contains('ready')) eggNeedsRender = true;
      t.textContent = left <= 0 ? 'Bereit zum Schlüpfen!' : 'Schlüpft in ' + Math.floor(left / 60000) + ':' + ('0' + Math.floor(left / 1000) % 60).slice(-2);
    });
    if (eggNeedsRender) { renderPark(); return; }
    var bt = $('#boostBtn');
    if (bt) {
      var on = boostOn(), left = Math.max(0, Math.ceil((state.boostUntil - Date.now()) / 1000)), bc = boostCost();
      bt.dataset.cost = bc; bt.disabled = !on && state.coins < bc;
      bt.classList.toggle('on', on);
      var lbl = on ? 'Turbo läuft: noch ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) : 'Turbo-Futter: 2x Geld für 5 Min.';
      if (bt.dataset.lbl !== lbl + bc) { bt.dataset.lbl = lbl + bc; bt.innerHTML = icon('i-bolt') + '<span>' + lbl + '</span>' + (on ? '' : coinPrice(bc)); }
    }
    $('#collectAllBtn').disabled = total < 1;
  }
  // ---------- Füttern ----------
  function feedCost(site) {
    var full = 0; sitePens(site).forEach(function (p) { if (p.dino) { var f = p.food; p.food = 1; full += penBase(p); p.food = f; } });
    return Math.max(5, Math.round(full * 45));
  }
  function siteFood(site) { var l = sitePens(site).filter(function (p) { return p.dino; }); if (!l.length) return 1; return l.reduce(function (a, p) { return a + p.food; }, 0) / l.length; }
  function feed(site, el) {
    var c = feedCost(site); if (state.coins < c) return;
    tick();
    state.coins -= c; state.stats.fed++;
    sitePens(site).forEach(function (p) { if (p.dino) p.food = 1; });
    tone(300, 0.08, 'square', 0.06); tone(240, 0.08, 'square', 0.06, 0.1); tone(300, 0.08, 'square', 0.06, 0.2); vibrate([10, 30, 10, 30, 10]);
    var sc = el.closest('.park').querySelector('.pen-scene');
    if (sc && canAnimate && !reduceMotion) for (var k = 0; k < 14; k++) {
      var f = document.createElement('i'); f.className = 'food-bit'; f.style.left = rnd(5, 95) + '%'; sc.appendChild(f);
      f.animate([{ transform: 'translateY(-20px) rotate(0)', opacity: 1 }, { transform: 'translateY(' + rnd(80, 110) + 'px) rotate(' + rnd(90, 360) + 'deg)', opacity: 0 }], { duration: rnd(700, 1200), delay: k * 40, easing: 'ease-in' }).onfinish = f.remove.bind(f);
    }
    toast('Alle Dinos in ' + esc(SITES[site].name) + ' sind satt und verdienen 20 % mehr!', 'i-food');
    save(); renderHud(); renderPark();
  }

  // ---------- Streicheln ----------
  var petT = {};
  function pet(i, el) {
    var p = state.pens[i]; if (!p || !p.dino) return;
    el.classList.remove('jump'); void el.offsetWidth; el.classList.add('jump');
    sfx[any(['squeak', 'boing'])](); vibrate([8, 30, 8]);
    hearts(el);
    if (!petT[i] || Date.now() - petT[i] > 60000) {
      petT[i] = Date.now(); state.stats.petted++;
      var b = Math.max(1, Math.round(penBase(p) * 15));
      floaty(el, '+' + fmt(b), 'gold'); addCoins(b); save();
    }
  }
  function hearts(el) {
    if (!canAnimate || reduceMotion) return;
    var c = center(el);
    for (var k = 0; k < 4; k++) {
      var h = document.createElement('span'); h.className = 'heart'; h.innerHTML = icon('i-heart');
      h.style.left = (c.x + rnd(-20, 20)) + 'px'; h.style.top = (c.y - 10) + 'px'; fxLayer.appendChild(h);
      h.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-20px) scale(1)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-60px) scale(.8)', opacity: 0 }], { duration: 900, delay: k * 90, easing: 'ease-out' }).onfinish = h.remove.bind(h);
    }
  }

  // ---------- Eier und Brutkasten ----------
  var EGG_TIME = 20 * 60, HATCH_TIME = 10 * 60 * 1000, EGG_MAX = 3;
  function layEggs(dt) {
    SITE_ORDER.forEach(function (site) {
      var ds = sitePens(site).filter(function (p) { return p.dino && !isBaby(p); });
      if (ds.length < 2 || siteFood(site) < 0.4) return;
      state.eggClock[site] = (state.eggClock[site] || 0) + dt;
      while (state.eggClock[site] >= EGG_TIME) {
        state.eggClock[site] -= EGG_TIME;
        if (state.eggs.length >= EGG_MAX) { state.eggClock[site] = 0; break; }
        var k = bsp(any(ds).dino);
        state.eggs.push({ id: state.nextId++, sp: k, site: site, t: Date.now() });
        toast('Ein Dino-Ei im Gehege ' + esc(SITES[site].name) + '! Es liegt jetzt im Brutkasten.', 'i-egg');
        if (view === 'park') renderPark();
      }
    });
  }
  function eggLeft(e) { return Math.max(0, HATCH_TIME / (weekIs('egg') ? 2 : 1) - (Date.now() - e.t)); }
  function eggSVG(e) {
    var c = spec(e.sp).c;
    return '<svg class="egg-ic" viewBox="0 0 48 56" aria-hidden="true"><ellipse cx="24" cy="52" rx="15" ry="3" fill="rgb(0 0 0 / .25)"/><path d="M24 3C13 3 6 20 6 33c0 11 8 18 18 18s18-7 18-18C42 20 35 3 24 3Z" fill="#fff7e6" stroke="#b9a37a" stroke-width="1.5"/>' +
      '<circle cx="17" cy="26" r="4" fill="' + c + '" opacity=".75"/><circle cx="30" cy="34" r="5" fill="' + c + '" opacity=".75"/><circle cx="26" cy="16" r="2.6" fill="' + c + '" opacity=".75"/><circle cx="16" cy="40" r="2.4" fill="' + c + '" opacity=".75"/>' +
      '<path d="M15 12c2-4 5-6 8-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/></svg>';
  }
  function incubatorHTML() {
    var eggs = state.eggs;
    var inner = eggs.length ? '<ul class="eggs">' + eggs.map(function (e) {
      var left = eggLeft(e), ready = left <= 0, m = Math.floor(left / 60000), ss = Math.floor(left / 1000) % 60;
      return '<li class="egg' + (ready ? ' ready' : '') + '" data-egg="' + e.id + '">' + eggSVG(e) + '<span><b>' + esc(spec(e.sp).name) + '-Ei</b><small class="egg-t">' + (ready ? 'Bereit zum Schlüpfen!' : 'Schlüpft in ' + m + ':' + ('0' + ss).slice(-2)) + '</small></span>' +
        '<button type="button" class="btn ' + (ready ? 'primary' : 'ghost') + ' small" data-hatch="' + e.id + '"' + (ready ? '' : ' disabled') + '>' + icon('i-egg') + '<span>Schlüpfen</span></button></li>';
    }).join('') + '</ul>' : '<p class="hint-line">Leben 2 oder mehr satte Dinos in einem Gehege, legen sie alle 20 Minuten ein Ei. Im Brutkasten schlüpft daraus nach 10 Minuten ein Baby-Dino.</p>';
    return '<section class="incubator"><header><h2 class="sub-title">' + icon('i-egg') + 'Brutkasten <small>' + eggs.length + '/' + EGG_MAX + '</small></h2></header>' + inner + '</section>';
  }
  function hatch(id) {
    var e = state.eggs.filter(function (x) { return x.id === id; })[0]; if (!e || eggLeft(e) > 0) return;
    var i = freePen(e.site);
    if (i < 0) { toast('Kein Platz frei im Gehege ' + esc(SITES[e.site].name) + '. Kauf erst einen Platz dazu.', 'i-fence'); return; }
    state.eggs = state.eggs.filter(function (x) { return x !== e; });
    state.pens[i] = { site: e.site, dino: e.sp, level: 1, stored: 0, food: 1, born: Date.now() };
    state.stats.babies++; state.album[e.sp] = true; gainXP(50);
    sfx.fanfare(); vibrate([20, 40, 20, 40, 60]);
    showModal({ art: '<div class="baby-art">' + dinoSVG(e.sp) + '</div>', title: 'Ein Baby-' + spec(e.sp).name + ' ist geschlüpft!',
      body: '<p>Es wohnt jetzt im Gehege ' + esc(SITES[e.site].name) + '. Eine Stunde lang ist es noch klein und verdient die Hälfte, danach ist es groß.</p>',
      actions: [{ label: 'Wie süß!', primary: true, icon: 'i-heart' }] });
    save(); renderHud(); renderPark();
  }

  function collect(site, el) {
    var amt = 0;
    sitePens(site).forEach(function (p) { var a = Math.floor(p.stored); p.stored -= a; amt += a; });
    if (amt < 1) return;
    state.stats.collected += amt;
    sfx.coin(); vibrate(10);
    floaty(el, '+' + fmt(amt), 'gold');
    fly(el, $('#coinStat'), 'g-coin', function () { addCoins(amt); updatePark(); });
    updatePark(); save();
  }

  // ---------- Werkstatt ----------
  // ---------- Vitrine (Fundstücke) ----------
  var FOSSILS = [
    { id: 'ammo', name: 'Ammonit', desc: 'Spiralschnecke aus dem Urmeer.', svg: '<circle cx="24" cy="25" r="17" fill="#c08a4a"/><circle cx="24" cy="25" r="17" fill="none" stroke="#7c4a1c" stroke-width="2"/><path d="M24 25m-3 0a3 3 0 1 1 3 3a6 6 0 1 1 6-6a9 9 0 1 1-9-9a12 12 0 1 1 12 12" fill="none" stroke="#6b3d14" stroke-width="2.2" stroke-linecap="round"/><path d="M12 16a15 15 0 0 1 10-6" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>' },
    { id: 'trilo', name: 'Trilobit', desc: 'Urzeit-Krabbeltier mit drei Längslappen.', svg: '<path d="M24 6c9 0 14 6 14 14 0 10-6 21-14 22-8-1-14-12-14-22 0-8 5-14 14-14Z" fill="#8b8f99"/><path d="M24 6c9 0 14 6 14 14 0 10-6 21-14 22-8-1-14-12-14-22 0-8 5-14 14-14Z" fill="none" stroke="#4b5060" stroke-width="2"/><path d="M19 15v24M29 15v24" stroke="#4b5060" stroke-width="1.6"/><path d="M12 20h24M12 25h24M13 30h22M15 35h18" stroke="#4b5060" stroke-width="1.3" stroke-opacity=".7"/><ellipse cx="20" cy="11" rx="5" ry="2.5" fill="#fff" fill-opacity=".45"/>' },
    { id: 'shark', name: 'Megalodon-Zahn', desc: 'Zahn eines Riesenhais.', svg: '<path d="M8 12h32L24 44Z" fill="#e7e1cf"/><path d="M8 12h32L24 44Z" fill="none" stroke="#7a6f55" stroke-width="2" stroke-linejoin="round"/><path d="M8 12h32v-4H8Z" fill="#6b5a3c"/><path d="M14 16l10 22" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/><path d="M10 14l2 2 2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2 2-2 2 2" fill="none" stroke="#a69a7a" stroke-width="1"/>' },
    { id: 'egg', name: 'Dino-Ei', desc: 'Versteinertes Ei mit Rissen.', svg: '<ellipse cx="24" cy="27" rx="13" ry="17" fill="#d6c7a1"/><ellipse cx="24" cy="27" rx="13" ry="17" fill="none" stroke="#7d6a40" stroke-width="2"/><circle cx="19" cy="22" r="2.2" fill="#8f7a4a"/><circle cx="29" cy="30" r="2.8" fill="#8f7a4a"/><circle cx="21" cy="35" r="1.8" fill="#8f7a4a"/><path d="M14 24l5 3 3-4 4 5 3-3 5 2" fill="none" stroke="#5a4a28" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="19" cy="15" rx="4" ry="2.5" fill="#fff" fill-opacity=".55"/>' },
    { id: 'foot', name: 'Fußabdruck', desc: 'Dreizehige Spur im Stein.', svg: '<rect x="5" y="5" width="38" height="38" rx="9" fill="#a8a29e"/><rect x="5" y="5" width="38" height="38" rx="9" fill="none" stroke="#57534e" stroke-width="2"/><path d="M24 38c-5 0-7-4-6-8l-6-12c-1-2 2-3 3-1l6 9 1-14c0-2 3-2 3 0l1 14 6-9c1-2 4-1 3 1l-6 12c1 4-1 8-5 8Z" fill="#57534e"/><path d="M9 11h14" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>' },
    { id: 'amber', name: 'Mücke im Bernstein', desc: 'Eingeschlossen seit Millionen Jahren.', svg: '<path d="M10 20c2-9 12-14 20-11s11 13 8 21-12 13-20 10S8 29 10 20Z" fill="#f59e0b"/><path d="M10 20c2-9 12-14 20-11s11 13 8 21-12 13-20 10S8 29 10 20Z" fill="none" stroke="#b45309" stroke-width="2"/><ellipse cx="24" cy="26" rx="3" ry="5" fill="#3b2410"/><circle cx="24" cy="20" r="2.2" fill="#3b2410"/><path d="M21 25l-6-4M27 25l6-4M21 28l-5 3M27 28l5 3" stroke="#3b2410" stroke-width="1.2"/><path d="M22 23l-7-7M26 23l7-7" stroke="#fff7ed" stroke-opacity=".8" stroke-width="1.4"/><path d="M14 16c2-3 5-5 8-5" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none" stroke-linecap="round"/>' },
    { id: 'fern', name: 'Farn-Abdruck', desc: 'Blatt aus dem Urwald, platt gepresst.', svg: '<rect x="5" y="7" width="38" height="34" rx="8" fill="#78716c"/><rect x="5" y="7" width="38" height="34" rx="8" fill="none" stroke="#44403c" stroke-width="2"/><path d="M12 36C20 28 28 20 37 12" stroke="#1f3d1a" stroke-width="2" stroke-linecap="round"/><path d="M16 32l-2-6M16 32l6 1M20 28l-2-6M20 28l6 1M24 24l-2-6M24 24l6 1M28 20l-2-5M28 20l5 1M32 16l-1-4M32 16l4 1" stroke="#3f6b2a" stroke-width="2" stroke-linecap="round"/><path d="M9 12h12" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>' },
    { id: 'meteor', name: 'Meteoritensplitter', desc: 'Stück vom Stein, der die Dinos traf.', svg: '<path d="M10 22l6-11 14-2 9 9-2 15-12 8-12-5Z" fill="#3f3f46"/><path d="M10 22l6-11 14-2 9 9-2 15-12 8-12-5Z" fill="none" stroke="#18181b" stroke-width="2" stroke-linejoin="round"/><path d="M18 20l8 4-3 8M28 16l4 9" stroke="#f97316" stroke-width="2" stroke-linecap="round"/><circle cx="26" cy="24" r="3" fill="#fdba74"/><path d="M16 13l10-2" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>' }
  ];
  var FOSSIL_BONUS = 0.04;
  function fossilSVG(f, cls) { return '<svg class="fossil-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 48 48" aria-hidden="true">' + f.svg + '</svg>'; }
  function fossilCount() { return FOSSILS.filter(function (f) { return state.vitrine[f.id]; }).length; }
  function vitrineBonus() { return 1 + FOSSIL_BONUS * fossilCount(); }
  function findFossil(el) {
    var open = FOSSILS.filter(function (f) { return !state.vitrine[f.id]; });
    if (!open.length) return null;
    var f = any(open);
    state.vitrine[f.id] = true; state.stats.fossils++; gainXP(80);
    sfx.amber(); setTimeout(sfx.fanfare, 200); vibrate([20, 40, 20, 40, 40]);
    floaty(el, f.name + '!', 'gold');
    setTimeout(function () {
      showModal({ title: 'Fundstück: ' + f.name,
        body: '<div class="fossil-big">' + fossilSVG(f) + '</div><p>' + esc(f.desc) + ' Es kommt in deine <b>Vitrine</b> im Sammelalbum. Jedes Fundstück lässt alle Dinos für immer <b>' + Math.round(FOSSIL_BONUS * 100) + ' % mehr</b> verdienen (' + fossilCount() + ' von ' + FOSSILS.length + ').</p>',
        actions: [{ label: 'Weiter graben', primary: true, icon: 'i-shovel' }, { label: 'Zur Vitrine', icon: 'i-star', run: function () { boneTab = 'album'; setView('bones'); } }] });
    }, 500);
    return f;
  }
  function vitrineHTML() {
    var n = fossilCount();
    return '<section class="vitrine"><h2 class="sub-title">Vitrine<span class="set-tag' + (n === FOSSILS.length ? ' on' : '') + '">' + n + '/' + FOSSILS.length + ' · +' + Math.round(n * FOSSIL_BONUS * 100) + ' % Geld</span></h2>' +
      '<p class="hint-line">Manchmal steckt im Gestein ein besonderes Fundstück. Jedes bringt allen Dinos ' + Math.round(FOSSIL_BONUS * 100) + ' % mehr Geld.</p><ul class="vit-grid">' +
      FOSSILS.map(function (f) {
        var has = state.vitrine[f.id];
        return '<li class="vit-card' + (has ? ' got' : '') + '">' + fossilSVG(f) + '<b>' + (has ? esc(f.name) : '???') + '</b><small>' + (has ? esc(f.desc) : 'Noch im Gestein versteckt') + '</small></li>';
      }).join('') + '</ul></section>';
  }

  // ---------- Tagesaufträge ----------
  var QUEST_POOL = [
    { id: 'dig', stat: 'dug', goals: [40, 60, 90], text: function (g) { return 'Grabe ' + g + ' Felder frei'; } },
    { id: 'clean', stat: 'cleaned', goals: [3, 5, 8], text: function (g) { return 'Wasche ' + g + ' Knochen sauber'; } },
    { id: 'layers', stat: 'layers', goals: [1, 2, 3], text: function (g) { return g === 1 ? 'Schließe eine Ebene ab' : 'Schließe ' + g + ' Ebenen ab'; } },
    { id: 'collect', stat: 'collected', goals: [1, 2, 4], money: true, text: function (g) { return 'Sammle ' + fmt(g) + ' Münzen im Park ein'; } },
    { id: 'built', stat: 'built', goals: [1, 1, 2], text: function (g) { return g === 1 ? 'Setze ein Skelett zusammen' : 'Setze ' + g + ' Skelette zusammen'; } },
    { id: 'crate', stat: 'crates', goals: [1, 2, 3], text: function (g) { return g === 1 ? 'Kaufe eine Knochenkiste' : 'Kaufe ' + g + ' Knochenkisten'; } },
    { id: 'sold', stat: 'sold', goals: [3, 5, 8], text: function (g) { return 'Verkaufe ' + g + ' doppelte Teile'; } }
  ];
  function bestSite() { var b = 'sand'; SITE_ORDER.forEach(function (k) { if (state.sites[k]) b = k; }); return b; }
  function totalIncome() { return state.pens.reduce(function (a, p) { return a + penBase(p); }, 0); }
  function ensureQuests() {
    var today = dayKey();
    if (state.quests && state.quests.day === today) return;
    var pool = shuffle(QUEST_POOL.slice()).slice(0, 3), mult = SITE_MULT[bestSite()];
    state.quests = { day: today, bonus: false, list: pool.map(function (q, n) {
      var g = q.goals[n];
      if (q.money) g = Math.max(100, Math.round(totalIncome() * 120 * g / 100) * 100);
      return { id: q.id, base: state.stats[q.stat] || 0, goal: g, prize: Math.round((250 + n * 150) * mult), done: false };
    }) };
    save();
  }
  function questDef(q) { return QUEST_POOL.filter(function (d) { return d.id === q.id; })[0]; }
  function questNow(q) { return Math.max(0, (state.stats[questDef(q).stat] || 0) - q.base); }
  function questReady(q) { return !q.done && questNow(q) >= q.goal; }
  function questReadyCount() { if (!state.quests) return 0; return state.quests.list.filter(questReady).length + (questBonusReady() ? 1 : 0); }
  function questBonusReady() { return state.quests && !state.quests.bonus && state.quests.list.every(function (q) { return q.done; }); }
  function renderQuests() {
    var ul = $('#questList'); if (!ul) return;
    ensureQuests();
    var Q = state.quests;
    ul.innerHTML = Q.list.map(function (q, n) {
      var d = questDef(q), cur = Math.min(q.goal, questNow(q)), ready = questReady(q);
      return '<li class="ach-item quest' + (q.done ? ' got' : ready ? ' ready' : '') + '">' +
        '<div class="ach-icon">' + icon(q.done ? 'i-check' : 'i-map') + '</div>' +
        '<div class="ach-text"><h3>' + esc(d.text(q.goal)) + '</h3>' +
        (q.done ? '<p>Erledigt!</p>' : '<div class="pbar" role="progressbar" aria-label="' + esc(d.text(q.goal)) + '" aria-valuemin="0" aria-valuemax="' + q.goal + '" aria-valuenow="' + cur + '"><i style="width:' + (cur / q.goal * 100) + '%"></i></div><small>' + fmt(cur) + ' / ' + fmt(q.goal) + '</small>') + '</div>' +
        (q.done ? '<span class="ach-done">Abgeholt</span>'
          : '<button type="button" class="btn ' + (ready ? 'primary' : 'ghost') + ' small" data-quest="' + n + '"' + (ready ? '' : ' disabled') + '>' + icon('g-coin') + '<span>' + (ready ? 'Abholen ' : '') + fmt(q.prize) + '</span></button>') + '</li>';
    }).join('') +
      '<li class="ach-item quest bonus' + (Q.bonus ? ' got' : questBonusReady() ? ' ready' : '') + '"><div class="ach-icon">' + icon(Q.bonus ? 'i-check' : 'i-gift') + '</div>' +
      '<div class="ach-text"><h3>Alle 3 geschafft</h3><p>Belohnung: eine Glitzerkiste geschenkt (2 Sonderknochen).</p></div>' +
      (Q.bonus ? '<span class="ach-done">Abgeholt</span>' : '<button type="button" class="btn ' + (questBonusReady() ? 'primary' : 'ghost') + ' small" data-quest="bonus"' + (questBonusReady() ? '' : ' disabled') + '>' + icon('i-gift') + '<span>Öffnen</span></button>') + '</li>';
    var left = Q.list.filter(function (q) { return !q.done; }).length;
    $('#questInfo').textContent = left ? 'Jeden Tag gibt es 3 neue Aufträge. Noch ' + left + ' offen.' : 'Alles erledigt für heute. Morgen gibt es neue Aufträge.';
  }
  function claimQuest(key) {
    var Q = state.quests; if (!Q) return;
    if (key === 'bonus') {
      if (!questBonusReady()) return;
      Q.bonus = true; save(); renderQuests(); renderHud();
      openCrate(bestSite(), CRATES[2], true); return;
    }
    var q = Q.list[+key]; if (!q || !questReady(q)) return;
    q.done = true; state.stats.quests = (state.stats.quests || 0) + 1; gainXP(40);
    addCoins(q.prize); sfx.fanfare(); vibrate([20, 30]);
    toast('Auftrag erledigt: +' + fmt(q.prize) + ' Münzen', 'i-map');
    save(); renderQuests(); renderHud();
  }
  var questSeen = {};
  function checkQuests() {
    if (!state.quests || state.quests.day !== dayKey()) { ensureQuests(); questSeen = {}; }
    state.quests.list.forEach(function (q, n) {
      if (questReady(q) && !questSeen[n]) { questSeen[n] = true; toast('Tagesauftrag geschafft! Belohnung in der Werkstatt abholen.', 'i-map'); renderHud(); }
    });
  }

  // ---------- Forscher-Rang ----------
  var RANKS = ['Sandkasten-Forscher', 'Hobby-Buddler', 'Knochensucher', 'Fossilienfan', 'Grabungshelfer', 'Junior-Paläontologe', 'Paläontologe', 'Feldforscher',
    'Expeditionsleiter', 'Museumskurator', 'Dino-Professor', 'Urzeit-Profi', 'Fossil-Legende', 'Dino-Meister', 'Urzeit-Legende'];
  function rankXP(r) { return Math.round(120 * Math.pow(r, 1.7)); }
  function rankOf(xp) { var r = 0; while (r < RANKS.length - 1 && xp >= rankXP(r + 1)) r++; return r; }
  function gainXP(n) {
    var before = rankOf(state.xp); state.xp += n;
    var after = rankOf(state.xp);
    if (after > before) setTimeout(function () { rankUp(after); }, 400);
  }
  function rankUp(r) {
    var prize = Math.round(SITES[bestSite()].bonus * (2 + r));
    addCoins(prize); sfx.fanfare(); vibrate([20, 40, 20, 40, 60]);
    var gift = r % 5 === 0;
    showModal({ title: 'Neuer Rang: ' + RANKS[r] + '!', art: '<div class="rank-badge big">' + rankBadge(r) + '</div>',
      body: '<p>Du bist jetzt <b>' + RANKS[r] + '</b> (Rang ' + (r + 1) + ' von ' + RANKS.length + '). Belohnung: <b>' + fmt(prize) + ' Münzen</b>' + (gift ? ' und eine Glitzerkiste' : '') + '.</p>',
      actions: [{ label: 'Super!', primary: true, icon: 'i-star', run: function () { if (gift) openCrate(bestSite(), CRATES[2], true); } }] });
    save(); renderHud();
  }
  function rankBadge(r) {
    var cols = ['#a16207', '#94a3b8', '#fbbf24', '#38bdf8', '#c084fc'], c = cols[Math.min(4, Math.floor(r / 3))];
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 42 12v14c0 10-8 17-18 19C14 43 6 36 6 26V12Z" fill="' + c + '" stroke="rgb(0 0 0 / .35)" stroke-width="2"/>' +
      '<path d="M24 8 37 14.5v11c0 7.5-5.8 12.8-13 14.5-7.2-1.7-13-7-13-14.5v-11Z" fill="rgb(255 255 255 / .18)"/>' +
      '<text x="24" y="31" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="16" fill="#fff" stroke="rgb(0 0 0 / .4)" stroke-width=".8">' + (r + 1) + '</text>' +
      '<path d="M14 12c3-2 6-3 9-3" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
  }
  function renderRank() {
    var box = $('#rankCard'); if (!box) return;
    var r = rankOf(state.xp), lo = rankXP(r), hi = r < RANKS.length - 1 ? rankXP(r + 1) : lo, pct = hi > lo ? (state.xp - lo) / (hi - lo) : 1, w = weekEvent();
    box.innerHTML = '<div class="rank-badge">' + rankBadge(r) + '</div><div class="rank-text"><small>Forscher-Rang ' + (r + 1) + ' von ' + RANKS.length + '</small><h3>' + RANKS[r] + '</h3>' +
      '<div class="pbar" role="progressbar" aria-label="Erfahrung bis zum nächsten Rang" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct * 100) + '"><i style="width:' + (pct * 100) + '%"></i></div>' +
      '<small>' + (r < RANKS.length - 1 ? fmt(state.xp - lo) + ' / ' + fmt(hi - lo) + ' Erfahrung bis „' + RANKS[r + 1] + '“' : 'Höchster Rang erreicht!') + '</small></div>' +
      '<div class="week-card">' + icon(w.icon) + '<span><span><b>' + w.name + '</b> · noch ' + weekLeftDays() + (weekLeftDays() === 1 ? ' Tag' : ' Tage') + '</span><small>' + esc(w.desc) + '</small></span></div>' +
      ((state.fame || 0) ? '<div class="fame">' + icon('i-trophy') + '<span><b>Ruhm ' + state.fame + '</b> · alle Dinos +' + (state.fame * 25) + ' %</span></div>' : '');
  }

  // ---------- Neue Expedition ----------
  function canExpedition() { return !!state.sites.crystal; }
  function renderExpedition() {
    var box = $('#expedition'); if (!box) return;
    var ok = canExpedition();
    box.innerHTML = '<p>Fang mit allem neu an, aber werde dabei berühmter. Jede Expedition gibt dir <b>1 Ruhm</b>: alle Dinos verdienen für immer <b>25 % mehr</b>.</p>' +
      '<p class="small">Du behältst: Sammelalbum, Museum, Vitrine, Erfolge, Forscher-Rang, Statistik und Einstellungen. Neu beginnen: Münzen, Fundorte, Gehege, Knochen und Werkzeug-Upgrades.</p>' +
      '<button type="button" class="btn ' + (ok ? 'primary' : 'ghost') + '" id="expBtn"' + (ok ? '' : ' disabled') + '>' + icon('i-map') + '<span>' + (ok ? 'Neue Expedition starten' : 'Erst die Kristallhöhle freischalten') + '</span></button>';
  }
  function startExpedition() {
    if (!canExpedition()) return;
    showModal({ title: 'Neue Expedition starten?', body: '<p>Münzen, Fundorte, Gehege, Knochen und Upgrades fangen von vorne an. Dafür bekommst du <b>Ruhm ' + ((state.fame || 0) + 1) + '</b>: alle Dinos verdienen dann <b>+' + (((state.fame || 0) + 1) * 25) + ' %</b>, für immer.</p>',
      actions: [{ label: 'Lieber nicht', primary: true }, { label: 'Expedition starten', icon: 'i-map', run: function () {
        var keep = { album: state.album, seen: state.seen, ach: state.ach, stats: state.stats, vitrine: state.vitrine, museum: state.museum, xp: state.xp, quests: state.quests,
          daily: state.daily, gfx: state.gfx, sound: state.sound, vib: state.vib, brushPx: state.brushPx, lab: state.lab, music: state.music, pname: state.pname, fame: (state.fame || 0) + 1 };
        keep.stats.expeditions = (keep.stats.expeditions || 0) + 1;
        var f = fresh(); Object.keys(keep).forEach(function (k) { f[k] = keep[k]; });
        state = f; cl = null; dropAllClean(); ensureParks(); save(); applyGfx(); renderHud(); setView('dig');
        sfx.fanfare(); vibrate([30, 40, 30, 40, 80]);
        toast('Expedition ' + state.stats.expeditions + ' beginnt! Ruhm ' + state.fame + ': alle Dinos +' + (state.fame * 25) + ' %.', 'i-map');
      } }] });
  }

  // ---------- Erfolge ----------
  function albumCount(f) { return ORDER.filter(function (id) { return VAR_KEYS.some(function (v) { return state.album[bkey(id, v)] && (!f || f(id, v)); }); }).length; }
  function anyAlbum(f) { return Object.keys(state.album).some(function (k) { return state.album[k] && SPECIES[bsp(k)] && f(k); }); }
  function starCount() { var n = 0; SITE_ORDER.forEach(function (k) { var st = state.stars[k] || {}; Object.keys(st).forEach(function (l) { n += st[l] || 0; }); }); return n; }
  var ACH = [
    { id: 'dig100', name: 'Buddelprofi', desc: 'Grabe 100 Felder frei.', goal: 100, now: function () { return state.stats.dug; }, prize: 100 },
    { id: 'dig1000', name: 'Maulwurf', desc: 'Grabe 1.000 Felder frei.', goal: 1000, now: function () { return state.stats.dug; }, prize: 3000 },
    { id: 'clean25', name: 'Putzteufel', desc: 'Säubere 25 Knochen.', goal: 25, now: function () { return state.stats.cleaned; }, prize: 300 },
    { id: 'clean250', name: 'Hochglanz', desc: 'Säubere 250 Knochen.', goal: 250, now: function () { return state.stats.cleaned; }, prize: 8000 },
    { id: 'build1', name: 'Es lebt!', desc: 'Setze dein erstes Skelett zusammen.', goal: 1, now: function () { return state.stats.built; }, prize: 50 },
    { id: 'build10', name: 'Dino-Doktor', desc: 'Setze 10 Skelette zusammen.', goal: 10, now: function () { return state.stats.built; }, prize: 2000 },
    { id: 'special', name: 'Glitzerfund', desc: 'Finde einen Silber-, Gold- oder Regenbogenknochen.', goal: 1, now: function () { return state.stats.special; }, prize: 200 },
    { id: 'rare', name: 'Seltener Gast', desc: 'Baue einen seltenen Dino.', goal: 1, now: function () { return albumCount(function (id) { return SPECIES[id].rarity === 1; }); }, prize: 500 },
    { id: 'legend', name: 'Legende', desc: 'Baue einen legendären Dino.', goal: 1, now: function () { return albumCount(function (id) { return SPECIES[id].rarity === 2; }); }, prize: 3000 },
    { id: 'silver', name: 'Silberglanz', desc: 'Baue einen Silber-Dino.', goal: 1, now: function () { return anyAlbum(function (k) { return bvar(k) === 's'; }) ? 1 : 0; }, prize: 1500 },
    { id: 'gold', name: 'Goldrichtig', desc: 'Baue einen Gold-Dino.', goal: 1, now: function () { return anyAlbum(function (k) { return bvar(k) === 'g'; }) ? 1 : 0; }, prize: 6000 },
    { id: 'rainbow', name: 'Regenbogenjäger', desc: 'Baue einen Regenbogen-Dino.', goal: 1, now: function () { return anyAlbum(function (k) { return bvar(k) === 'r'; }) ? 1 : 0; }, prize: 25000 },
    { id: 'set', name: 'Fundort komplett', desc: 'Baue alle 6 Arten eines Fundorts.', goal: 1, now: function () { return SITE_ORDER.filter(setDone).length; }, prize: 2500 },
    { id: 'album12', name: 'Forscher', desc: 'Sammle 12 Arten im Album.', goal: 12, now: function () { return albumCount(); }, prize: 10000 },
    { id: 'album36', name: 'Museumsreif', desc: 'Sammle alle 36 Arten im Album.', goal: 36, now: function () { return albumCount(); }, prize: 500000 },
    { id: 'stars30', name: 'Sternsammler', desc: 'Sammle 30 Sterne auf der Levelkarte.', goal: 30, now: starCount, prize: 1000 },
    { id: 'stars180', name: 'Sternenhimmel', desc: 'Sammle alle 180 Sterne.', goal: 180, now: starCount, prize: 200000 },
    { id: 'pens6', name: 'Parkdirektor', desc: 'Besitze 6 Gehege-Plätze.', goal: 6, now: function () { return state.pens.length; }, prize: 5000 },
    { id: 'park10', name: 'Volles Haus', desc: 'Setze 10 Dinos in den Park eines Fundorts.', goal: 10, now: function () { return Math.max.apply(null, SITE_ORDER.map(function (k) { return sitePens(k).filter(function (p) { return p.dino; }).length; })); }, prize: 50000 },
    { id: 'deco5', name: 'Parkgestalter', desc: 'Kaufe 5 Dekorationen für deine Parks.', goal: 5, now: function () { return state.stats.deco; }, prize: 8000 },
    { id: 'crate10', name: 'Kistenknacker', desc: 'Öffne 10 Kisten beim Fossilien-Händler.', goal: 10, now: function () { return state.stats.crates; }, prize: 5000 },
    { id: 'pen10', name: 'Luxus-Gehege', desc: 'Baue einen Dino auf Stufe 10 aus.', goal: 10, now: function () { return Math.max.apply(null, state.pens.map(function (p) { return p.dino ? p.level : 0; })); }, prize: 40000 },
    { id: 'vitrine', name: 'Museumsdirektor', desc: 'Fülle die Vitrine mit allen 8 Fundstücken.', goal: 8, now: function () { return fossilCount(); }, prize: 100000 },
    { id: 'quest10', name: 'Fleißig', desc: 'Erledige 10 Tagesaufträge.', goal: 10, now: function () { return state.stats.quests || 0; }, prize: 20000 },
    { id: 'treasure', name: 'Schatzjäger', desc: 'Finde 3 Schätze mit der Schatzkarte.', goal: 3, now: function () { return state.stats.treasures; }, prize: 30000 },
    { id: 'tools50', name: 'Sprengmeister', desc: 'Setze 50-mal ein Spezialwerkzeug ein.', goal: 50, now: function () { return state.stats.tools; }, prize: 15000 },
    { id: 'glue10', name: 'Kleber-Profi', desc: 'Klebe 10 zerbrochene Knochen.', goal: 10, now: function () { return state.stats.glued; }, prize: 8000 },
    { id: 'restore10', name: 'Restaurator', desc: 'Gipse und bemale 10 beschädigte Knochen.', goal: 10, now: function () { return state.stats.restored; }, prize: 12000 },
    { id: 'baby1', name: 'Dino-Eltern', desc: 'Lass ein Baby-Dino schlüpfen.', goal: 1, now: function () { return state.stats.babies; }, prize: 5000 },
    { id: 'pet50', name: 'Kuschelfreund', desc: 'Streichle 50-mal einen Dino.', goal: 50, now: function () { return state.stats.petted; }, prize: 3000 },
    { id: 'museum5', name: 'Fünf-Sterne-Museum', desc: 'Erreiche 5 Sterne im Museum.', goal: 5, now: function () { return museumStars(); }, prize: 80000 },
    { id: 'rank10', name: 'Dino-Professor', desc: 'Erreiche Forscher-Rang 11.', goal: 11, now: function () { return rankOf(state.xp) + 1; }, prize: 60000 },
    { id: 'exped1', name: 'Weltreisende Crew', desc: 'Starte eine neue Expedition.', goal: 1, now: function () { return state.stats.expeditions || 0; }, prize: 10000 },
    { id: 'sell', name: 'Händler', desc: 'Verkaufe 20 Teile aus deinem Vorrat.', goal: 20, now: function () { return state.stats.sold; }, prize: 400 }
  ];
  function achReady(a) { return !state.ach[a.id] && a.now() >= a.goal; }
  function renderAch() {
    var ul = $('#achList'); if (!ul) return;
    var done = ACH.filter(function (a) { return state.ach[a.id]; }).length;
    $('#achInfo').textContent = done + ' von ' + ACH.length + ' Erfolgen geschafft. Hol dir die Belohnung ab, sobald ein Erfolg fertig ist.';
    var list = ACH.slice().sort(function (a, b) { return (achReady(b) - achReady(a)) || (!!state.ach[a.id] - !!state.ach[b.id]); });
    ul.innerHTML = list.map(function (a) {
      var cur = Math.min(a.goal, a.now()), got = !!state.ach[a.id], ready = achReady(a);
      return '<li class="ach-item' + (got ? ' got' : ready ? ' ready' : '') + '">' +
        '<div class="ach-icon">' + icon(got ? 'i-check' : 'i-trophy') + '</div>' +
        '<div class="ach-text"><h3>' + esc(a.name) + '</h3><p>' + esc(a.desc) + '</p>' +
        (got ? '' : '<div class="pbar" role="progressbar" aria-label="' + esc(a.name) + '" aria-valuemin="0" aria-valuemax="' + a.goal + '" aria-valuenow="' + cur + '"><i style="width:' + (cur / a.goal * 100) + '%"></i></div><small>' + fmt(cur) + ' / ' + fmt(a.goal) + '</small>') + '</div>' +
        (got ? '<span class="ach-done">Abgeholt</span>'
          : '<button type="button" class="btn ' + (ready ? 'primary' : 'ghost') + ' small" data-ach="' + a.id + '"' + (ready ? '' : ' disabled') + '>' + icon('g-coin') + '<span>' + (ready ? 'Abholen ' : '') + fmt(a.prize) + '</span></button>') +
        '</li>';
    }).join('');
  }
  function claimAch(id) {
    var a = ACH.filter(function (x) { return x.id === id; })[0];
    if (!a || !achReady(a)) return;
    state.ach[id] = true; addCoins(a.prize); sfx.fanfare(); vibrate([20, 30]);
    toast('Erfolg <b>' + esc(a.name) + '</b>: +' + fmt(a.prize) + ' Münzen', 'i-trophy');
    save(); renderAch();
  }
  var achSeen = {};
  function checkAch() {
    ACH.forEach(function (a) {
      if (achReady(a) && !achSeen[a.id]) { achSeen[a.id] = true; toast('Erfolg geschafft: <b>' + esc(a.name) + '</b>. Belohnung in der Werkstatt abholen.', 'i-trophy'); }
    });
  }

  // ---------- Tagesbonus ----------
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function dailyPrize(streak) { return Math.round((60 + totalIncome() * 90) * (1 + 0.5 * (streak - 1)) / 10) * 10; }
  function checkDaily(extra) {
    var today = dayKey(), y = new Date(); y.setDate(y.getDate() - 1);
    if (state.daily.day === today) return false;
    var streak = state.daily.day === dayKey(y) ? Math.min(7, state.daily.streak + 1) : 1;
    if (state.daily.streak >= 7 && state.daily.day === dayKey(y)) streak = 1; // nach Tag 7 beginnt die Woche neu
    var prize = dailyPrize(streak);
    state.daily = { day: today, streak: streak };
    addCoins(prize); save();
    var dots = '';
    for (var d = 1; d <= 7; d++) dots += '<li class="' + (d < streak ? 'past' : d === streak ? 'now' : '') + '"><b>' + d + '</b><span>Tag</span></li>';
    showModal({ title: 'Tagesbonus: Tag ' + streak + ' von 7',
      body: (extra || '') + '<p>Schön, dass du heute gräbst! Du bekommst <b>' + fmt(prize) + ' Münzen</b>. Komm morgen wieder, dann wird der Bonus größer.</p><ol class="daily">' + dots + '</ol>',
      actions: [{ label: 'Danke!', primary: true, icon: 'i-gift' }] });
    sfx.fanfare();
    return true;
  }

  var CRATES = [
    { id: 'small', name: 'Knochenkiste', n: 3, cost: 150, desc: '3 zufällige Teile aus diesem Fundort.' },
    { id: 'big', name: 'Große Kiste', n: 8, cost: 350, desc: '8 zufällige Teile. Fehlende Teile kommen öfter.' },
    { id: 'glitter', name: 'Glitzerkiste', n: 2, cost: 2500, glitter: true, desc: '2 Teile, garantiert Silber, Gold oder Regenbogen.' }
  ];
  function crateCost(site, c) { return Math.round(c.cost * SITE_MULT[site] * (weekIs('crate') ? 0.5 : 1)); }
  var CRATE_QTY = [1, 5, 10, 25];
  function qtyRebate(q) { return q >= 25 ? 0.9 : q >= 10 ? 0.95 : 1; }
  function crateTotal(site, c, q) { return Math.round(crateCost(site, c) * q * qtyRebate(q)); }
  function openCrate(site, c, free, qty) {
    var q = free ? 1 : qty || 1, cost = free ? 0 : crateTotal(site, c, q);
    if (state.coins < cost || !state.sites[site]) return;
    state.coins -= cost; if (!free) state.stats.crates += q;
    var got = [];
    for (var i = 0, cn = (c.n + (c.glitter ? 0 : labLv('crate'))) * q; i < cn; i++) {
      var sp = pick(SITES[site].w), v = c.glitter ? (Math.random() < 0.15 ? 'r' : Math.random() < 0.45 ? 'g' : 's') : rollVar(), bk = bkey(sp, v), pt = partDef(bk, randomPart(bk));
      var entry = { id: state.nextId++, sp: sp, v: v, part: pt.id, shape: pt.shape, site: site, layer: state.layer[site], field: 'kiste', i: -1 };
      flagEntry(entry); state.dirty.push(entry); state.seen[sp] = true; if (v !== 'n') state.stats.special++;
      got.push(entry);
    }
    save(); renderHud(); sfx.fanfare(); vibrate([20, 30]);
    if (q > 1) { crateSummary(c, q, got, cost); return; }
    showModal({ title: (free ? 'Geschenk: ' : '') + c.name + ' geöffnet!',
      body: '<ul class="crate-list">' + got.map(function (e) { var k = bkey(e.sp, e.v), r = spec(k).rarity; return '<li class="r' + r + (e.v !== 'n' ? ' v-' + e.v : '') + '">' + icon('g-bone') + '<span><b>' + esc(dinoName(k)) + '</b>' + esc(partDef(k, e.part).name) + '</span>' + '<span class="rar r' + r + '">' + RARITY[r].name + '</span></li>'; }).join('') + '</ul><p>Die Teile sind noch schmutzig und warten in der Wasch-Station.</p>',
      actions: [{ label: 'Zum Waschen', primary: true, icon: 'i-drop', run: function () { setView('wash'); } }, { label: 'Weiter einkaufen', icon: 'i-plus', run: renderShop }] });
  }
  function crateSummary(c, q, got, cost) {
    var groups = {}, order = [], special = 0, fresh = 0;
    got.forEach(function (e) {
      var k = bkey(e.sp, e.v), id = k + '|' + e.part;
      if (e.v !== 'n') special++;
      if (!groups[id]) { groups[id] = { e: e, k: k, n: 0 }; order.push(id); if (!hasPartBefore(k, e.part, got)) fresh++; }
      groups[id].n++;
    });
    order.sort(function (a, b) { var A = groups[a], B = groups[b]; return spec(B.k).rarity - spec(A.k).rarity || VAR_KEYS.indexOf(bvar(B.k)) - VAR_KEYS.indexOf(bvar(A.k)); });
    showModal({ title: q + ' × ' + c.name + ' geöffnet!',
      body: '<p class="crate-sum"><b>' + got.length + ' Teile</b> für ' + fmt(cost) + ' Münzen' + (qtyRebate(q) < 1 ? ' (' + Math.round((1 - qtyRebate(q)) * 100) + ' % Mengenrabatt)' : '') + ' · ' + special + ' Sonderteile</p>' +
        '<ul class="crate-list many">' + order.slice(0, 60).map(function (id) { var G = groups[id], r = spec(G.k).rarity, e = G.e;
          return '<li class="r' + r + (e.v !== 'n' ? ' v-' + e.v : '') + '">' + icon('g-bone') + '<span><b>' + esc(dinoName(G.k)) + '</b>' + esc(partDef(G.k, e.part).name) + '</span>' + (G.n > 1 ? '<b class="cnt">' + G.n + '×</b>' : '') + '<span class="rar r' + r + '">' + RARITY[r].name + '</span></li>'; }).join('') +
          (order.length > 60 ? '<li class="more">… und ' + (order.length - 60) + ' weitere Sorten</li>' : '') + '</ul>' +
        '<p>Alle Teile warten in der Wasch-Station. Tipp: Eine Putzhilfe säubert viele Knochen für dich.</p>',
      actions: [{ label: 'Zum Waschen', primary: true, icon: 'i-drop', run: function () { setView('wash'); } }, { label: 'Weiter einkaufen', icon: 'i-plus', run: renderShop }] });
  }
  function hasPartBefore(k, part) { return isBuilt(k, part) || ownedCount(k, part) > 0; }
  function renderCrates() {
    var ul = $('#crates'); if (!ul) return;
    ul.innerHTML = '';
    var q = CRATE_QTY.indexOf(state.crateQty) >= 0 ? state.crateQty : 1;
    var seg = $('#crateQty');
    if (seg) {
      seg.innerHTML = '<span class="qlab">Menge</span>' + CRATE_QTY.map(function (n) { return '<button type="button" role="radio" aria-checked="' + (n === q) + '" data-qty="' + n + '">' + n + '×' + (qtyRebate(n) < 1 ? '<small>−' + Math.round((1 - qtyRebate(n)) * 100) + ' %</small>' : '') + '</button>'; }).join('');
      $$('[data-qty]', seg).forEach(function (b) { b.addEventListener('click', function () { state.crateQty = +b.dataset.qty; sfx.click(); save(); renderCrates(); }); });
    }
    SITE_ORDER.forEach(function (site) {
      if (!state.sites[site]) return;
      var li = document.createElement('li'); li.className = 'crate-site w-' + site;
      li.innerHTML = '<h3>' + esc(SITES[site].name) + '</h3><div class="crate-row"></div>';
      var row = li.querySelector('.crate-row');
      CRATES.forEach(function (c) {
        var cost = crateTotal(site, c, q), b = document.createElement('button');
        b.type = 'button'; b.className = 'crate' + (c.glitter ? ' glitter' : ''); b.disabled = state.coins < cost;
        b.innerHTML = '<svg class="crate-ic" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 12h24v15H4Z" fill="' + (c.glitter ? '#a855f7' : '#a16207') + '"/><path d="M3 8h26v5H3Z" fill="' + (c.glitter ? '#c084fc' : '#ca8a04') + '"/><path d="M14 8h4v19h-4Z" fill="' + (c.glitter ? '#fde047' : '#713f12') + '"/><path d="M4 18h24" stroke="rgb(0 0 0 / .25)" stroke-width="1.4"/></svg>' +
          '<span><b>' + (q > 1 ? q + ' × ' : '') + c.name + '</b><small>' + esc(q > 1 ? (c.n + (c.glitter ? 0 : labLv('crate'))) * q + ' Teile auf einmal.' : c.desc) + '</small></span>' + coinPrice(cost);
        b.setAttribute('aria-label', (q > 1 ? q + ' mal ' : '') + c.name + ' für ' + SITES[site].name + ' kaufen, ' + cost + ' Münzen');
        b.addEventListener('click', function () { openCrate(site, c, false, q); });
        row.appendChild(b);
      });
      ul.appendChild(li);
    });
  }
  function renderShop() {
    var ul = $('#upgrades'); ul.innerHTML = '';
    Object.keys(UPGRADES).forEach(function (k) {
      var u = UPGRADES[k], l = state.up[k], maxed = l >= u.max, c = maxed ? 0 : u.cost(l), lv = '';
      for (var j = 0; j < u.max; j++) lv += '<i class="' + (j < l ? 'on' : '') + '"></i>';
      var li = document.createElement('li'); li.className = 'shop-item';
      li.innerHTML = '<div class="shop-icon">' + icon(u.icon) + '</div>' +
        '<div><h3>' + u.name + '<span class="uplvl" aria-label="Stufe ' + l + ' von ' + u.max + '">' + lv + '</span></h3><p>' + esc(u.desc(l)) + '</p></div>';
      var b = document.createElement('button'); b.type = 'button';
      if (maxed) { b.className = 'btn ghost small'; b.disabled = true; b.innerHTML = icon('i-check') + '<span>Maximal</span>'; }
      else {
        b.className = 'btn primary small'; b.disabled = state.coins < c;
        b.innerHTML = icon('i-up') + '<span>Kaufen</span>' + coinPrice(c);
        b.setAttribute('aria-label', u.name + ' verbessern für ' + c + ' Münzen');
        b.addEventListener('click', function () {
          if (state.coins < c) return;
          state.coins -= c; state.up[k]++;
          sfx.fanfare(); toast(u.name + ' verbessert!', 'i-sparkle');
          save(); renderHud(); renderShop();
        });
      }
      li.appendChild(b); ul.appendChild(li);
    });

    var sl = $('#sitesShop');
    if (sl) SITE_ORDER.forEach(function (k) {
      var S = SITES[k], open = state.sites[k], u = S.unlock;
      var li = document.createElement('li'); li.className = 'shop-item';
      var info = open ? 'Du bist in Ebene ' + state.layer[k] + ' (' + state.layer[k] * METERS_PER_LAYER + ' m).'
        : unlockText(k);
      li.innerHTML = '<div class="shop-icon site-' + k + '">' + icon(open ? 'i-pin' : 'i-lock') + '</div>' +
        '<div><h3>' + S.name + '</h3><p>' + esc(S.desc) + '</p><p class="small">' + esc(info) + '</p></div>';
      var b = document.createElement('button'); b.type = 'button';
      if (open) {
        var cur = state.site === k;
        b.className = 'btn ' + (cur ? 'ghost' : 'green') + ' small'; b.disabled = cur;
        b.innerHTML = icon(cur ? 'i-check' : 'i-shovel') + '<span>' + (cur ? 'Hier gräbst du' : 'Hier graben') + '</span>';
        b.addEventListener('click', function () { switchSite(k); });
      } else {
        b.className = 'btn ghost small'; b.disabled = true;
        b.innerHTML = icon('i-lock') + '<span>' + levelsDone(state, u.site) + '/' + LEVELS + ' Ebenen</span>';
      }
      li.appendChild(b); sl.appendChild(li);
    });
    renderSoundBtn(); renderVibBtn(); renderGfx();
    renderLab(); renderStats(); renderRank(); renderQuests(); renderCrates(); renderAch(); renderExpedition();
  }
  function applyGfx() {
    var on = state.gfx === 'bwae', was = document.body.classList.contains('bwae');
    document.body.classList.toggle('bwae', on);
    document.title = on ? 'Dinö-Buddelei – BWÄÄÄ!' : 'Dino-Grabung';
    if (bgCanvas) buildBg();
    if (on) bwWalk(document.body);
    else if (was) bwRestore(document.body);
  }
  function renderGfx() {
    var box = $('#gfxChoice'); box.innerHTML = '';
    [['normal', 'Normal', 'Klassische Ausgrabung in Erdbraun, ruhig und übersichtlich.'], ['bwae', 'BWÄ-Modus', 'Knallbunt und völlig verrückt: Quatsch-Sprache, Glubschaugen, Frisuren, Dino-Disco und alberne Geräusche.']].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'gfx-opt ' + o[0]; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.gfx === o[0] ? 'true' : 'false');
      b.innerHTML = '<i class="swatch"></i><b>' + o[1] + '</b><small>' + o[2] + '</small>';
      b.addEventListener('click', function () {
        state.gfx = o[0]; applyGfx(); save(); renderGfx();
        if (o[0] === 'bwae') { sfx.whistle(); setTimeout(sfx.quack, 300); toast('BWÄ-Modus an!', 'i-sparkle'); } else { sfx.click(); toast('Alles wieder normal.', 'i-check'); }
        setView(view);
      });
      box.appendChild(b);
    });
  }
  function renderVibBtn() {
    var k = hapticKind();
    $('#vibBtn').innerHTML = icon('i-vibe') + '<span>Vibration ' + (state.vib ? 'an' : 'aus') + '</span>';
    $('#vibBtn').setAttribute('aria-pressed', state.vib ? 'true' : 'false');
    $('#vibNote').textContent = k === 'vibrate' ? 'Beim Graben, Abstauben, Nassmachen und Abtrocknen ruckelt dein Gerät leicht.'
      : k === 'taptic' ? 'Auf dem iPhone gibt es kurze Klick-Vibrationen (ab iOS 18).'
      : k === 'ipad' ? 'Hinweis: iPads haben keinen Vibrationsmotor, deshalb kann das Spiel dort nicht vibrieren. Auf iPhone und Android-Geräten klappt es.'
      : 'Dieses Gerät oder dieser Browser unterstützt leider keine Vibration.';
  }
  function profileInfo(n) {
    var d = null; try { d = JSON.parse(localStorage.getItem(profileKey(n))); } catch (e) { /* egal */ }
    return d && (d.v === 2 || d.v === 1) ? { name: d.pname || 'Spielstand ' + (n + 1), coins: d.coins || 0, rank: rankOf(d.xp || 0) + 1, empty: false } : { name: 'Spielstand ' + (n + 1), empty: true };
  }
  function renderProfiles() {
    var box = $('#profiles'); if (!box) return;
    var html = '';
    for (var n = 0; n < PROFILES; n++) {
      var pi = n === PROFILE ? { name: state.pname || 'Spielstand ' + (n + 1), coins: state.coins, rank: rankOf(state.xp) + 1 } : profileInfo(n), cur = n === PROFILE;
      html += '<button type="button" class="prof' + (cur ? ' cur' : '') + '" data-prof="' + n + '" aria-pressed="' + cur + '">' + icon(cur ? 'i-check' : 'i-people') +
        '<span><b>' + esc(pi.name) + '</b><small>' + (pi.empty ? 'Noch leer: neues Spiel' : 'Rang ' + pi.rank + ' · ' + fmt(pi.coins) + ' Münzen') + '</small></span></button>';
    }
    box.innerHTML = html;
    var inp = $('#pname'); if (document.activeElement !== inp) inp.value = state.pname || '';
  }
  function switchProfile(n) {
    if (n === PROFILE) return;
    save();
    try { localStorage.setItem(PROFILE_KEY, String(n)); } catch (e) { return; }
    location.reload();
  }
  function renderMusicBtn() { $('#musicBtn').innerHTML = icon(state.music ? 'i-music' : 'i-mute') + '<span>Musik ' + (state.music ? 'an' : 'aus') + '</span>'; $('#musicBtn').setAttribute('aria-pressed', state.music ? 'true' : 'false'); }

  // ---------- Musik: erzeugt live, eigene Stimmung je Fundort, Disco im BWÄ-Modus ----------
  var MUSIC = {
    sand:    { bpm: 92,  scale: [0, 2, 4, 7, 9], root: 60, lead: 'triangle', prog: [0, 5, 3, 4] },
    canyon:  { bpm: 100, scale: [0, 2, 3, 5, 7, 9, 10], root: 57, lead: 'sawtooth', prog: [0, 3, 6, 4], cut: 1400 },
    jungle:  { bpm: 108, scale: [0, 2, 4, 7, 9], root: 62, lead: 'sine', prog: [0, 3, 4, 3], perc: true },
    volcano: { bpm: 84,  scale: [0, 2, 3, 5, 7, 8, 10], root: 52, lead: 'square', prog: [0, 5, 3, 4], cut: 900 },
    ice:     { bpm: 72,  scale: [0, 2, 4, 7, 9, 11], root: 67, lead: 'sine', prog: [0, 4, 5, 3], bell: true },
    crystal: { bpm: 96,  scale: [0, 2, 4, 6, 7, 9, 11], root: 64, lead: 'triangle', prog: [0, 1, 4, 3], bell: true },
    disco:   { bpm: 122, scale: [0, 2, 3, 5, 7, 9, 10], root: 57, lead: 'square', prog: [0, 5, 3, 4], disco: true, cut: 2400 }
  };
  var mus = { on: false, next: 0, step: 0, timer: 0, gain: null, deg: 0 };
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function mnote(a, t, f, dur, type, vol, cut) {
    var o = a.createOscillator(), g = a.createGain(), dst = mus.gain;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (cut) { var fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; o.connect(fl); fl.connect(g); } else o.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(dst); o.start(t); o.stop(t + dur + 0.05);
  }
  function mnoise(a, t, dur, vol, freq, type) {
    var len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    var src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = type || 'highpass'; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(mus.gain); src.start(t);
  }
  function scaleNote(m, deg, oct) { var n = m.scale.length, o = Math.floor(deg / n); return m.root + 12 * (oct + o) + m.scale[((deg % n) + n) % n]; }
  function musicTheme() { return state.gfx === 'bwae' ? MUSIC.disco : MUSIC[state.site] || MUSIC.sand; }
  function musicTick() {
    var a = ac; if (!a || !mus.on) return;
    var m = musicTheme(), spb = 60 / m.bpm / 2; // Achtel
    while (mus.next < a.currentTime + 0.3) {
      var t = mus.next, st = mus.step % 32, bar = Math.floor(mus.step / 8) % 4, chord = m.prog[bar];
      if (st % 8 === 0) { // Bass + Akkord
        mnote(a, t, midi(scaleNote(m, chord, -2)), spb * 3.6, 'triangle', 0.5);
        if (!m.disco) [0, 2, 4].forEach(function (k) { mnote(a, t, midi(scaleNote(m, chord + k, -1)), spb * 7.5, 'sine', 0.09); });
      }
      if (m.disco) {
        if (st % 2 === 0) mnoise(a, t, 0.12, 0.9, 120, 'lowpass'), mnote(a, t, 110, 0.12, 'sine', 0.6);
        if (st % 2 === 1) { mnoise(a, t, 0.05, 0.25, 7000); mnote(a, t, midi(scaleNote(m, chord, -1)), spb * 0.9, 'sawtooth', 0.18, 900); }
        if (st % 8 === 4) mnoise(a, t, 0.18, 0.5, 1500, 'bandpass');
      }
      if (m.perc && st % 2 === 0) mnoise(a, t, 0.05, st % 4 === 0 ? 0.35 : 0.15, 3000, 'bandpass');
      // Melodie: kleine Schritte, Pausen, manchmal Sprünge
      if (Math.random() < (m.disco ? 0.55 : 0.6) && (st % 2 === 0 || Math.random() < 0.35)) {
        mus.deg += any([-2, -1, -1, 0, 1, 1, 2, 3]) ; mus.deg = Math.max(-2, Math.min(9, mus.deg));
        if (st % 8 === 0) mus.deg = chord + any([0, 2, 4]);
        var f = midi(scaleNote(m, mus.deg, 0));
        if (m.bell) { mnote(a, t, f, 1.6, 'sine', 0.22); mnote(a, t, f * 2.01, 0.8, 'sine', 0.06); }
        else mnote(a, t, f, spb * (Math.random() < 0.3 ? 1.8 : 0.9), m.lead, m.lead === 'square' || m.lead === 'sawtooth' ? 0.11 : 0.22, m.cut);
      }
      mus.next += spb; mus.step++;
    }
  }
  function musicSync() {
    var want = state.sound && state.music && !document.hidden;
    if (want && !mus.on) {
      var a = audio(); if (!a || a.state !== 'running') return; // startet nach der ersten Berührung
      if (!mus.gain) { mus.gain = a.createGain(); mus.gain.gain.value = 0.07; mus.gain.connect(a.destination); }
      mus.on = true; mus.next = a.currentTime + 0.1; mus.step = 0;
      mus.gain.gain.cancelScheduledValues(a.currentTime); mus.gain.gain.setTargetAtTime(0.07, a.currentTime, 0.3);
      mus.timer = setInterval(musicTick, 100);
    } else if (!want && mus.on) {
      mus.on = false; clearInterval(mus.timer);
      if (ac && mus.gain) mus.gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.1);
    }
  }

  // ---------- Statistik ----------
  function siteIncome(site) { return sitePens(site).reduce(function (a, p) { return a + penIncome(p); }, 0); }
  function renderStats() {
    var box = $('#statsBox'); if (!box) return;
    var S = state.stats;
    var tiles = [
      ['i-shovel', 'Felder gegraben', S.dug], ['i-layers', 'Ebenen geschafft', S.layers], ['i-drop', 'Knochen gewaschen', S.cleaned], ['i-bone', 'Skelette gebaut', S.built],
      ['i-fence', 'Dinos eingezogen', S.dinos], ['i-egg', 'Babys geschlüpft', S.babies], ['g-coin', 'Münzen eingesammelt', S.collected], ['i-sparkle', 'Sonderknochen', S.special],
      ['i-star', 'Fundstücke', fossilCount() + '/' + FOSSILS.length], ['i-map', 'Schätze', S.treasures], ['i-heart', 'Gestreichelt', S.petted], ['i-trophy', 'Expeditionen', S.expeditions || 0]
    ];
    var sites = SITE_ORDER.filter(function (k) { return state.sites[k]; }), vals = sites.map(siteIncome), mx = Math.max.apply(null, vals.concat([1]));
    box.innerHTML = '<ul class="stat-tiles">' + tiles.map(function (t) { return '<li>' + icon(t[0]) + '<b>' + (typeof t[2] === 'number' ? fmt(t[2]) : t[2]) + '</b><small>' + t[1] + '</small></li>'; }).join('') + '</ul>' +
      '<figure class="inc-chart"><figcaption>Einkommen pro Gehege <small>(Münzen pro Sekunde, gerade jetzt)</small></figcaption><ul>' +
      sites.map(function (k, n) {
        var v = vals[n], w = v / mx * 100;
        return '<li title="' + esc(SITES[k].name) + ': ' + fmt(v) + ' Münzen pro Sekunde"><span class="lbl">' + esc(SITES[k].name) + '</span><span class="track"><i style="width:' + (v > 0 ? Math.max(1.5, w) : 0) + '%"></i></span><b>' + fmt(v) + '/s</b></li>';
      }).join('') + '</ul></figure>';
  }

  function renderSoundBtn() { $('#soundBtn').innerHTML = icon(state.sound ? 'i-sound' : 'i-mute') + '<span>Ton ' + (state.sound ? 'an' : 'aus') + '</span>'; }

  // ---------- BWÄ-Sprache ----------
  function any(a) { return a[Math.floor(Math.random() * a.length)]; }
  var BW_SHOUTS = ['Bwäää!', 'Heiliger Hühnerknochen!', 'Hui!', 'Potzblitz-Dino!', 'Ätschibätsch!', 'Ogottogott!', 'Krass bwä!', 'Schnabeldiplapp!'];
  var BW_WORDS = ['Bwä!', 'Plopp!', 'Hui!', 'Bonk!', 'Quiek!', 'Blubb!', 'Ätsch!', 'Zack!', 'Schmatz!'];
  var BW_SAYS = ['Bwä!', 'Ich hab Hunger auf Kies.', 'Rawr heißt Hallo!', 'Disco! Disco!', 'Kitzel mich nicht!', 'Wo ist mein Kamm?', 'Ich bin ein Huhn. Glaub ich.',
    'Schau mal, meine Frisur!', 'Bin ich schön?', 'Mampf.', 'Hihihi.', 'Tanzen!', 'Ich kann bis drei zählen: eins, zwei, Bwä!', 'Hatschi!'];
  // längere Wörter zuerst, damit "Fundort" nicht zu "Schatzort" wird
  var BW_DICT = {
    'Spielesammlung': 'Spiele-Schublade', 'Grabungstiefe': 'Buddeltiefe', 'Grabung': 'Buddelei', 'Graben': 'Buddeln', 'graben': 'buddeln', 'gräbst': 'buddelst', 'Gräbst': 'Buddelst',
    'ausgegraben': 'ausgebuddelt', 'Ausgegraben': 'Ausgebuddelt',
    'Knochen': 'Klappergebeine', 'Münzblase': 'Glitzerblase', 'Münzen': 'Glitzertaler', 'Münze': 'Glitzertaler', 'Bernstein': 'Bärenstein', 'Gestein': 'Langweilstein',
    'Ebenen': 'Etagen', 'Ebene': 'Etage', 'Werkstatt': 'Bastelbude', 'Tiefer': 'Noch tiefer', 'Säuber': 'Schrubbel', 'säuber': 'schrubbel', 'Sauber': 'Blitzeblank', 'sauber': 'blitzeblank',
    'Schaufel': 'Schaufeldings', 'Pinsel': 'Kitzelpinsel', 'Detektor': 'Piepsdings', 'Gehege': 'Kuschelkäfig', 'Werkzeug': 'Werkzeugs-Kram',
    'Velociraptor': 'Turbo-Rappi', 'Raptor': 'Rappi', 'Stegosaurus': 'Stego-Stefan', 'Triceratops': 'Drei-Horn-Horst', 'Tyrannosaurus': 'Tyranno-Schnurrus',
    'T-Rex': 'T-Rex-Schnecks', 'Brachiosaurus': 'Langhals-Lothar', 'Dinosaurier': 'Dinösaurier', 'Dinos': 'Dinös', 'Dino': 'Dinö',
    'Sandgrube': 'Sandkasten', 'Dschungelsumpf': 'Matschepampe', 'Eisgletscher': 'Brrr-Gletscher', 'Kristallhöhle': 'Glitzer-Grotte',
    'Levelkarte': 'Schatzkarte', 'Karte': 'Schatzkarte', 'Sternen': 'Glitzersternchen', 'Gesperrt': 'Zugesperrt, bäh', 'gesperrt': 'zugesperrt, bäh', 'Roter Canyon': 'Ketchup-Schlucht', 'Canyon': 'Ketchup-Schlucht', 'Vulkanhang': 'Popcorn-Vulkan',
    'Fundorte': 'Buddelplätze', 'Fundort': 'Buddelplatz', 'Funde': 'Schätze', 'Fund': 'Schatz',
    'Einstellungen': 'Verstellungen', 'Grafik-Modus': 'Glitzer-Modus', 'Kaufen': 'Haben will!', 'Ausbauen': 'Aufpimpen', 'einsammeln': 'einsacken', 'Einsammeln': 'Einsacken',
    'Alle einsammeln': 'Alles einsacken', 'Später': 'Nö, später', 'Spielstand löschen': 'Alles wegzaubern', 'Spielstand': 'Spielkram', 'Fertig': 'Bin fertig, bwä',
    'Sammelalbum': 'Glitzer-Poesiealbum', 'Turbo-Futter': 'Raketen-Müsli', 'Fossilien-Händler': 'Knochen-Flohmarkt', 'Knochenkiste': 'Klapperkiste', 'Glitzerkiste': 'Funkelkiste', 'Waschen': 'Plantschen', 'Abstauben': 'Wegpusten', 'Nass machen': 'Einweichen', 'Abtrocknen': 'Trockenrubbeln', 'Zauberstab': 'Glitzerzepter', 'Erfolge': 'Angeber-Pokale', 'Tagesbonus': 'Taschengeld', 'Abholen': 'Einsacken', 'Glückslupe': 'Schummel-Monokel', 'Legendär': 'Mega-Ober-Legendär', 'Selten': 'Superselten', 'Häufig': 'Massenware', 'Sonderfarben': 'Schillerfarben',
    'Skelett': 'Klappergestell', 'Brustkorb': 'Rippchenkäfig', 'Unterkiefer': 'Mampfklappe', 'Halswirbel': 'Halsdingsbums', 'Nackenschild': 'Nackenfrisbee',
    'Becken': 'Popo-Knochen', 'Hörner': 'Pieks-Hörnchen', 'Ärmchen': 'Winke-Ärmchen', 'Rückenplatten': 'Rückenchips', 'Stachelschwanz': 'Piekseschwanz',
    'Oberschenkel': 'Schenkelchen', 'Rippe': 'Rippchen', 'Schädel': 'Dötz', 'Wirbel': 'Wirbelwind', 'Kralle': 'Krallekralle',
    'Park': 'Disco', 'Lager': 'Rumpelkammer', 'Urzeit': 'Uralt', 'Weiter': 'Weiterwurschteln', 'Willkommen zurück': 'Hallöchen Popöchen',
    'Ton an': 'Krach an', 'Ton aus': 'Pssst', 'Leeres': 'Gähnend leeres', 'Neuer': 'Nigelnagelneuer', 'Neues': 'Nigelnagelneues'
  };
  var BW_EXACT = { 'Werk-': 'Krims-', 'statt': 'krams', 'Normal': 'Normal', 'BWÄ-Modus': 'BWÄ-Modus' };
  var bwRe = new RegExp(Object.keys(BW_DICT).sort(function (a, b) { return b.length - a.length; })
    .map(function (k) { return k.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&'); }).join('|'), 'g');
  var bwRec = typeof WeakMap === 'function' ? new WeakMap() : null;
  function bwText(v) {
    var key = v.trim();
    if (Object.prototype.hasOwnProperty.call(BW_EXACT, key)) return v.replace(key, BW_EXACT[key]);
    var o = v.replace(bwRe, function (m) { return BW_DICT[m]; });
    if (o.length > 34) o = o.replace(/\.(\s*)$/, ', bwä.$1');
    return o.replace(/!(\s*)$/, '!!$1');
  }
  function bwSkip(n) {
    var p = n.parentNode;
    return !p || !p.closest || !!p.closest('[data-no-bwae], script, style, .say');
  }
  function bwNode(n) {
    if (!bwRec || state.gfx !== 'bwae') return;
    var v = n.nodeValue; if (!v || !/[A-Za-zÄÖÜäöü]/.test(v) || bwSkip(n)) return;
    var r = bwRec.get(n);
    if (r && r.bw === v) return;
    var t = bwText(v);
    if (t === v) return;
    bwRec.set(n, { orig: v, bw: t });
    n.nodeValue = t;
  }
  function bwEach(root, fn) {
    if (root.nodeType === 3) { fn(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(fn);
  }
  function bwWalk(root) { bwEach(root, bwNode); }
  function bwRestore(root) {
    if (!bwRec) return;
    bwEach(root, function (n) { var r = bwRec.get(n); if (r && n.nodeValue === r.bw) n.nodeValue = r.orig; bwRec.delete(n); });
  }
  function bwWatch() {
    if (!window.MutationObserver || !bwRec) return;
    new MutationObserver(function (muts) {
      if (state.gfx !== 'bwae') return;
      muts.forEach(function (m) {
        if (m.type === 'characterData') bwNode(m.target);
        else for (var i = 0; i < m.addedNodes.length; i++) bwWalk(m.addedNodes[i]);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function blob() {
    var a = []; for (var i = 0; i < 8; i++) a.push(rnd(28, 72) + '%');
    return a.slice(0, 4).join(' ') + ' / ' + a.slice(4).join(' ');
  }
  // sprechende Disco-Dinos
  function dinoChatter() {
    if (state.gfx !== 'bwae' || view !== 'park' || document.hidden) return;
    var all = $$('.say'); if (!all.length) return;
    var s = any(all);
    if (s.classList.contains('on')) return;
    s.textContent = any(BW_SAYS);
    s.classList.add('on');
    if (Math.random() < 0.5) sfx.squeak();
    setTimeout(function () { s.classList.remove('on'); }, 2200);
  }

  // ---------- Einstellungen ----------
  var setDlg;
  function openSettings() {
    setDlg = setDlg || $('#settings');
    renderGfx(); renderSoundBtn(); renderVibBtn(); renderMusicBtn(); renderProfiles();
    sfx.click();
    try { if (typeof setDlg.showModal === 'function') { if (!setDlg.open) setDlg.showModal(); } else setDlg.setAttribute('open', ''); } catch (e) { setDlg.setAttribute('open', ''); }
  }
  function closeSettings() {
    setDlg = setDlg || $('#settings');
    try { if (typeof setDlg.close === 'function') setDlg.close(); else setDlg.removeAttribute('open'); } catch (e) { setDlg.removeAttribute('open'); }
  }

  // ---------- Zeit ----------
  function tick() {
    var now = Date.now();
    var dt = Math.min((now - state.lastTs) / 1000, 60 * 60 * 24);
    state.lastTs = now;
    if (dt > 0) state.pens.forEach(function (p) {
      if (!p.dino) return;
      var rate = foodRate(p.site), f0 = typeof p.food === 'number' ? p.food : 1, f1 = Math.max(0, f0 - dt * rate), tS = f0 / rate;
      p.food = dt <= tS ? (f0 + f1) / 2 : (f0 * tS / 2) / dt; // Durchschnitt über die Zeit
      var inc = penIncome(p) * dt;
      p.food = f1;
      p.stored = Math.min(penCap(p), p.stored + inc);
    });
    if (dt > 0) layEggs(dt);
    helperWork();
    renderHud(); updatePark();
  }

  // ---------- Staub im Hintergrund ----------
  function dust() {
    var c = $('#dust'), x = c.getContext('2d'), parts = [], w, h, dpr;
    function size() { dpr = Math.min(devicePixelRatio || 1, 2); w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr; }
    size(); addEventListener('resize', size);
    for (var i = 0; i < 40; i++) parts.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + .4, v: Math.random() * .00012 + .00004, a: Math.random() * .5 + .15 });
    function draw() {
      x.clearRect(0, 0, w, h);
      x.globalCompositeOperation = 'lighter';
      parts.forEach(function (p) {
        p.x += p.v; p.y += Math.sin((p.x + p.r) * 20) * .0002;
        if (p.x > 1.02) p.x = -.02;
        x.fillStyle = 'rgba(255,214,150,' + p.a + ')';
        x.beginPath(); x.arc(p.x * w, p.y * h, p.r * dpr, 0, 7); x.fill();
      });
      if (reduceMotion) return;
      if (!document.hidden) requestAnimationFrame(draw); else setTimeout(function () { requestAnimationFrame(draw); }, 500);
    }
    if (reduceMotion) { draw(); return; }
    requestAnimationFrame(draw);
  }


  // ---------- Start ----------
  function showError(msg) {
    try { toast('Hoppla, ein Fehler: ' + esc(String(msg).slice(0, 140)), 'i-x'); } catch (e) { /* letzte Rettung */ }
  }
  window.addEventListener('error', function (e) { showError(e.message || e.error); });
  window.addEventListener('unhandledrejection', function (e) { showError(e.reason && e.reason.message || e.reason); });

  // Fehler sichtbar machen, statt dass still Knöpfe ausfallen
  function showError(msg) {
    var bar = document.getElementById('errBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'errBar'; bar.setAttribute('role', 'alert'); document.body.appendChild(bar); bar.addEventListener('click', function () { bar.hidden = true; }); }
    bar.hidden = false;
    bar.textContent = 'Fehler im Spiel: ' + msg + ' (Tippen zum Schließen. Bitte neu laden.)';
    try { traceStep('Fehler: ' + msg); } catch (e) { /* egal */ }
  }
  addEventListener('error', function (e) { showError((e && e.message) || 'unbekannt'); });
  function safe(fn) { try { fn(); } catch (e) { showError(e && e.message ? e.message : String(e)); if (window.console) console.error(e); } }

  // ---------- Absturz-Protokoll ----------
  // Wird die Seite vom Browser beendet (weißer Bildschirm), läuft kein Code mehr. Darum werden die letzten
  // Schritte laufend mitgeschrieben; fehlt beim nächsten Start das "sauber beendet", zeigen wir sie an.
  var TRACE_KEY = 'dino-trace-v1', trace = { steps: [], clean: false, beat: 0, start: Date.now() }, traceOld = null;
  function traceWrite() { try { localStorage.setItem(TRACE_KEY, JSON.stringify(trace)); } catch (e) { /* egal */ } }
  function traceInfo() {
    var n = 0; try { n = document.getElementsByTagName('*').length; } catch (e) { /* egal */ }
    return { view: view, nodes: n, dirty: state && state.dirty ? state.dirty.length : 0 };
  }
  function traceStep(what) {
    var i = traceInfo();
    trace.steps.push({ t: Date.now(), w: String(what).slice(0, 60), v: i.view, n: i.nodes, d: i.dirty });
    if (trace.steps.length > 25) trace.steps.shift();
    trace.clean = false; traceWrite();
  }
  function traceLabel(el) {
    var b = el && el.closest ? el.closest('button, a, [data-wash], [data-view], label, canvas') : null;
    if (!b) return el && el.tagName ? el.tagName.toLowerCase() : '?';
    var d = b.dataset || {}, keys = Object.keys(d).slice(0, 2).map(function (k) { return k + '=' + d[k]; }).join(' ');
    var txt = (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return (b.id ? '#' + b.id + ' ' : '') + (keys ? '[' + keys + '] ' : '') + txt;
  }
  function traceInit() {
    try { traceOld = JSON.parse(localStorage.getItem(TRACE_KEY) || 'null'); } catch (e) { traceOld = null; }
    var ua = navigator.userAgent || '';
    trace.ua = ua.slice(0, 160); trace.w = innerWidth; trace.h = innerHeight; trace.dpr = devicePixelRatio || 1;
    traceStep('Start');
    document.addEventListener('pointerdown', function (e) { if (e.target && e.target.id === 'cleanCanvas') return; traceStep('Tipp: ' + traceLabel(e.target)); }, true);
    var cv = 0; document.addEventListener('pointerdown', function (e) { if (e.target && e.target.id === 'cleanCanvas' && ++cv % 10 === 1) traceStep('Wischen (' + cv + ')'); }, true);
    setInterval(function () { trace.beat = Date.now(); var i = traceInfo(); trace.view = i.view; trace.nodes = i.nodes; traceWrite(); }, 3000);
    function bye() { trace.clean = true; trace.beat = Date.now(); traceWrite(); }
    addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', function () { if (document.hidden) bye(); else traceStep('Wieder geöffnet'); });
  }
  function traceReport(o) {
    var lines = ['Gerät: ' + (o.ua || '?'), 'Bildschirm: ' + o.w + 'x' + o.h + ' @' + o.dpr, 'Lief seit: ' + Math.round(((o.beat || o.start) - o.start) / 1000) + ' s'];
    function hms(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }
    (o.steps || []).forEach(function (st) {
      lines.push(hms(st.t) + '  ' + st.v + '  ' + st.w + '  (Elemente ' + st.n + ', Knochen ' + st.d + ')');
    });
    if (o.beat) lines.push('Zuletzt lebendig: ' + hms(o.beat) + ' in ' + (o.view || '?') + ', Elemente ' + (o.nodes || '?'));
    return lines.join('\n');
  }
  function traceShowOld() {
    var o = traceOld; traceOld = null;
    if (!o || o.clean || !o.steps || !o.steps.length) return false;
    var last = o.beat || o.steps[o.steps.length - 1].t;
    if (Date.now() - last > 30 * 60 * 1000) return false; // zu alt, wohl nur geschlossen
    var txt = traceReport(o);
    showModal({ title: 'Das Spiel wurde unerwartet beendet', body: '<p>Beim letzten Mal ist das Spiel plötzlich ausgegangen (weißer Bildschirm). Diese Angaben helfen, den Fehler zu finden. Du kannst sie kopieren und weitergeben.</p>' +
      '<pre class="trace">' + esc(txt) + '</pre>',
      actions: [{ label: 'Kopieren', primary: true, icon: 'i-check', run: function () {
        try { navigator.clipboard.writeText(txt).then(function () { toast('Kopiert', 'i-check'); }, function () { toast('Kopieren ging nicht. Bitte markieren.', 'i-x'); }); } catch (e) { toast('Kopieren ging nicht', 'i-x'); }
      } }, { label: 'Schließen', icon: 'i-x' }] });
    return true;
  }

  function init() {
    // Die untere Leiste zuerst verdrahten: sie muss immer gehen
    $$('.tab').forEach(function (t) { t.addEventListener('click', function () { try { sfx.click(); } catch (e) { /* Ton egal */ } setView(t.dataset.view); }); });
    state = load();
    safe(traceInit);
    ensureParks();
    bwWatch();
    applyGfx();
    fxLayer = $('#fx');
    buildDinoDefs();
    buildBg();
    cleanCanvas = $('#cleanCanvas'); cctx = cleanCanvas.getContext('2d');

    // Offline-Fortschritt
    var away = (Date.now() - state.lastTs) / 1000;
    var before = state.pens.reduce(function (s, p) { return s + p.stored; }, 0);
    tick();
    var earned = Math.floor(state.pens.reduce(function (s, p) { return s + p.stored; }, 0) - before);

    $('#backLink').href = COLLECTION_URL;

    // Graben: Tippen oder über mehrere Felder wischen
    var fieldEl = $('#field');
    fieldEl.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      var t = e.target.closest('.tile'); if (!t) return;
      e.preventDefault();
      swipe = { last: t };
      digTileEl(t, true);
    });
    fieldEl.addEventListener('pointermove', function (e) {
      if (!swipe) return;
      var el = document.elementFromPoint(e.clientX, e.clientY);
      var t = el && el.closest && el.closest('#field .tile');
      if (t && t !== swipe.last) { swipe.last = t; digTileEl(t, false); }
    });
    function endSwipe() {
      if (!swipe) return;
      swipe = null;
      if (pendingClean) { var id = pendingClean; pendingClean = null; setTimeout(function () { openClean(id); }, 250); }
    }
    addEventListener('pointerup', endSwipe);
    addEventListener('pointercancel', endSwipe);
    fieldEl.addEventListener('click', function (e) {
      if (window.PointerEvent && e.detail !== 0) return; // Maus/Touch laufen über pointerdown
      var t = e.target.closest('.tile'); if (!t) return;
      digTileEl(t, true);
      if (pendingClean) { var id = pendingClean; pendingClean = null; openClean(id); }
    });
    fieldEl.addEventListener('keydown', function (e) {
      var b = e.target.closest('.tile'); if (!b) return;
      var i = +b.dataset.i, n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (n === undefined) return;
      var j = i + n; if (j < 0 || j >= COLS * ROWS) return;
      e.preventDefault(); $('#field .tile[data-i="' + j + '"]').focus();
    });
    on('#deeperBtn', 'click', askDeeper);
    on('#toolBar', 'click', function (e) { var b = e.target.closest('[data-tool]'); if (b) chooseTool(b.dataset.tool); });
    on('#wxChip', 'click', function () { var w = WEATHER[weatherOf()]; toast('<b>' + w.name + ':</b> ' + esc(w.desc), w.icon); });
    setInterval(function () { if (view === 'dig') { renderTools(); renderWeather(); } if (view === 'wash') updateHelpers(); }, 1000);
    on('#nextFieldBtn', 'click', deeper);
    on('#againBtn', 'click', function () { restartLevel(false); });
    on('#replayBtn', 'click', function () { restartLevel(true); });
    $$('.dseg button').forEach(function (b) { b.addEventListener('click', function () { if (view !== b.dataset.go) { sfx.click(); setView(b.dataset.go); } }); });
    on('#depthStat', 'click', function () { sfx.click(); setView('map'); });
    on('#worlds', 'click', function (e) {
      var b = e.target.closest('.lvl'); if (!b || b.disabled) return;
      playLevel(b.dataset.site, +b.dataset.n);
    });

    // Säuber-Station
    cleanCanvas.addEventListener('pointerdown', onCleanDown);
    cleanCanvas.addEventListener('pointermove', onCleanMove);
    cleanCanvas.addEventListener('pointerup', onCleanUp);
    cleanCanvas.addEventListener('pointercancel', onCleanUp);
    cleanCanvas.addEventListener('pointerleave', function () { if (cl && !cl.down) cl.ptr = null; });
    cleanCanvas.addEventListener('keydown', function (e) {
      // Tastatur: Leertaste/Enter arbeitet an der Stelle, die es am nötigsten hat
      if (!cl || cl.done || (e.key !== ' ' && e.key !== 'Enter')) return;
      e.preventDefault();
      if (cl.stage === 'glue') { glueAuto(); return; }
      if (cl.stage === 'plaster' || cl.stage === 'paint') {
        var arr = cl.stage === 'plaster' ? cl.plast : cl.paint, hi = cl.hole.filter(function (i) { return arr[i] < 1; })[0];
        if (hi === undefined) return;
        var hx = (hi % GX) * CELL + 8, hy = ((hi / GX) | 0) * CELL + 8; cl.ptr = { x: hx, y: hy };
        brushAt(hx, hy, 0.9 * toolPower(), toolRadius()); cleanSound(); afterBrush(); return;
      }
      var best = -1, bh = 0, k, i;
      if (cl.phase === 0) { for (k = 0; k < cl.cells.length; k++) { i = cl.cells[k]; if (cl.mask[i] && cl.hp[i] > bh) { bh = cl.hp[i]; best = i; } } }
      else for (i = 0; i < cl.mask.length; i++) if (cl.mask[i] && (cl.phase === 1 ? cl.wet[i] < 1 : cl.wet[i] > 0)) { best = i; break; }
      if (best < 0) return;
      var x = (best % GX) * CELL + 8, y = ((best / GX) | 0) * CELL + 8;
      cl.ptr = { x: x, y: y };
      brushAt(x, y, 0.9 * toolPower(), toolRadius()); cleanSound(); afterBrush();
    });
    on('#washQueue', 'click', function (e) {
      var m = e.target.closest('[data-qall]'); if (m) { queueAll = m.dataset.qall === '1'; sfx.click(); renderQueue(); return; }
      var b = e.target.closest('[data-wash]'); if (b) { sfx.click(); openClean(+b.dataset.wash); }
    });
    on('#washDig', 'click', function () { sfx.click(); setView('dig'); });
    on('#buildClose', 'click', closeBuild);
    $$('#boneSeg button').forEach(function (b) { b.addEventListener('click', function () { boneTab = b.dataset.bt; sfx.click(); renderBones(); }); });
    var tray = $('#tray');
    tray.addEventListener('pointerdown', onPieceDown);
    tray.addEventListener('pointermove', onPieceMove);
    tray.addEventListener('pointerup', onPieceUp);
    tray.addEventListener('pointercancel', function () { if (drag) { drag.btn.classList.remove('lifted'); endDrag(); } });
    tray.addEventListener('click', function (e) { // Tastatur: Enter setzt das Teil direkt ein
      var b = e.target.closest('.piece'); if (!b || e.detail !== 0 || !bd) return;
      placePart(b.dataset.p);
    });
    on('#board', 'click', onBoardTap);
    on('#board', 'pointerdown', onWandDown);
    on('#board', 'pointermove', onWandMove);
    on('#board', 'pointerup', onWandUp);
    on('#board', 'pointercancel', onWandUp);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bd) closeBuild(); });

    on('#pens', 'click', function (e) {
      var c = e.target.closest('[data-collect]'); if (c) return collect(c.dataset.collect, c);
      var fd = e.target.closest('[data-feed]'); if (fd) return feed(fd.dataset.feed, fd);
      var ht = e.target.closest('[data-hatch]'); if (ht) return hatch(+ht.dataset.hatch);
      var pt = e.target.closest('[data-pet]'); if (pt) return pet(+pt.dataset.pet, pt);
      var pn = e.target.closest('[data-pin]');
      if (pn) {
        var ps = pn.dataset.pin; state.pinned = state.pinned === ps ? null : ps;
        sfx.click(); toast(state.pinned ? 'Gehege ' + esc(SITES[ps].name) + ' oben angepinnt' : 'Gehege gelöst', 'i-pushpin');
        save(); renderPark(); window.scrollTo({ top: 0, behavior: 'smooth' }); return;
      }
      var u = e.target.closest('[data-up]');
      if (u) {
        var p = state.pens[+u.dataset.up], cost = penUpCost(p);
        if (state.coins < cost || p.level >= PEN_LEVELS) return;
        state.coins -= cost; p.level++; sfx.fanfare(); toast(esc(dinoName(p.dino)) + ' ausgebaut: ' + fmt(penIncome(p)) + ' Münzen/s', 'i-up');
        save(); renderHud(); renderPark(); return;
      }
      var at = e.target.closest('[data-attr]');
      if (at) { var ap = at.dataset.attr.split('|'); buildAttr(ap[0], ap[1]); return; }
      var dc = e.target.closest('[data-deco]');
      if (dc) {
        var pr = dc.dataset.deco.split('|'), dd = PARK_DECO.filter(function (x) { return x.id === pr[1]; })[0], cc = decoCost(pr[0], dd);
        if (state.coins < cc || state.deco[pr[0]][dd.id]) return;
        state.coins -= cc; state.deco[pr[0]][dd.id] = true; state.stats.deco++;
        sfx.fanfare(); toast(dd.name + ' im Park ' + esc(SITES[pr[0]].name) + ': +' + Math.round(dd.bonus * 100) + ' % Geld', 'i-sparkle');
        save(); renderHud(); renderPark(); return;
      }
      var bt = e.target.closest('[data-build]');
      if (bt) {
        var site = bt.dataset.build, bc = buildCost(site);
        if (state.coins < bc || sitePens(site).length >= PARK_MAX) return;
        state.coins -= bc; state.pens.push({ site: site, dino: null, level: 1, stored: 0 });
        sfx.fanfare(); toast('Gehege ' + esc(SITES[site].name) + ': ' + sitePens(site).length + ' von ' + PARK_MAX + ' Plätzen', 'i-fence'); save(); renderHud(); renderPark();
      }
    });
    on('#achList', 'click', function (e) { var b = e.target.closest('[data-ach]'); if (b) claimAch(b.dataset.ach); });
    setInterval(checkAch, 1500);
    setInterval(checkQuests, 1500);
    on('#museum', 'click', function (e) {
      var a = e.target.closest('[data-exhibit]'); if (a) return pickExhibit(+a.dataset.exhibit);
      var u = e.target.closest('[data-unexhibit]'); if (u) { state.museum.items[+u.dataset.unexhibit] = null; save(); return pickExhibit(+u.dataset.unexhibit); }
      var bb = e.target.closest('[data-musbuy]');
      if (bb) { var c = museumSlotCost(); if (state.coins < c || state.museum.slots >= MUSEUM_MAX) return; state.coins -= c; state.museum.slots++; sfx.fanfare(); toast('Neuer Museumssaal gebaut!', 'i-star'); save(); renderHud(); renderMuseum(); }
    });
    on('#expedition', 'click', function (e) { if (e.target.closest('#expBtn')) startExpedition(); });
    var hudH = function () { var h = $('.hud'); if (h) document.documentElement.style.setProperty('--hud-h', h.offsetHeight + 'px'); };
    hudH(); window.addEventListener('resize', hudH);
    on('#cleanRestart', 'click', restartBone);
    on('#brushRange', 'input', function (e) { state.brushPx = +e.target.value; renderBrushSize(); if (cl && !cl.ptr) cl.ptr = { x: 320, y: 200 }; });
    on('#brushRange', 'change', function () { save(); vibrate(8); });
    on('#questList', 'click', function (e) { var b = e.target.closest('[data-quest]'); if (b) claimQuest(b.dataset.quest); });
    on('#vibBtn', 'click', function () { state.vib = !state.vib; save(); renderVibBtn(); if (state.vib) vibrate([20, 40, 20]); sfx.click(); });
    on('#boostBtn', 'click', function () {
      if (boostOn()) return;
      var c = boostCost(); if (state.coins < c) return;
      tick(); // bisher Verdientes zum alten Satz gutschreiben
      state.coins -= c; state.boostUntil = Date.now() + 5 * 60 * 1000; state.stats.boosts++;
      sfx.fanfare(); toast('Turbo-Futter! 5 Minuten lang verdienen alle Dinos doppelt.', 'i-bolt');
      save(); renderHud(); renderPark();
    });
    on('#collectAllBtn', 'click', function () {
      $$('.bubble[data-collect]').forEach(function (b) { collect(b.dataset.collect, b); });
    });
    on('#soundBtn', 'click', function () { state.sound = !state.sound; save(); renderSoundBtn(); if (state.sound) sfx.click(); musicSync(); });
    on('#musicBtn', 'click', function () { state.music = !state.music; save(); renderMusicBtn(); sfx.click(); musicSync(); });
    on('#profiles', 'click', function (e) { var b = e.target.closest('[data-prof]'); if (b) switchProfile(+b.dataset.prof); });
    on('#pname', 'input', function (e) { state.pname = e.target.value.slice(0, 20); save(); renderProfiles(); });
    ['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, function () { setTimeout(musicSync, 50); }, { passive: true }); });
    document.addEventListener('visibilitychange', musicSync);
    setInterval(musicSync, 2000);
    on('#resetBtn', 'click', function () {
      closeSettings();
      showModal({ title: 'Spielstand löschen?', body: '<p>Alle Knochen, Dinos, Gehege, Münzen und deine Grabungstiefe sind danach weg. Das lässt sich nicht rückgängig machen.</p>',
        actions: [{ label: 'Behalten', primary: true }, { label: 'Endgültig löschen', danger: true, icon: 'i-trash', run: function () {
          try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* egal */ }
          state = fresh(); cl = null; dropAllClean(); applyGfx(); save(); renderHud(); setView('dig'); toast('Neuer Spielstand', 'i-refresh');
        } }] });
    });
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    on('#gearBtn', 'click', openSettings);
    on('#setClose', 'click', closeSettings);
    on('#setDone', 'click', function () { sfx.click(); closeSettings(); });
    on('#settings', 'click', function (e) { if (e.target === e.currentTarget) closeSettings(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) save(); else tick(); });
    addEventListener('pagehide', save);

    setView('dig');
    renderHud();
    save();
    setInterval(tick, 250);
    setInterval(save, 5000);
    setInterval(dinoChatter, 1400);
    dust();

    var withDino = state.pens.filter(function (p) { return p.dino; });
    ACH.forEach(function (a) { if (achReady(a)) achSeen[a.id] = true; });
    if (traceShowOld()) return;
    if (checkDaily(earned > 0 && away > 30 && withDino.length ? '<p>Willkommen zurück! Deine Dinos haben in der Zwischenzeit <b>' + fmt(earned) + ' Münzen</b> verdient.</p>' : '')) return;
    if (earned > 0 && away > 30 && withDino.length) {
      showModal({ art: dinoSVG(withDino[withDino.length - 1].dino), title: 'Willkommen zurück!',
        body: '<p>Deine Dinos haben in der Zwischenzeit <b>' + fmt(earned) + ' Münzen</b> verdient.</p>',
        actions: [{ label: 'Zum Park', primary: true, icon: 'i-fence', run: function () { setView('park'); } }, { label: 'Graben', icon: 'i-shovel' }] });
    }
  }

  safe(init);
})();
