/* Dino-Grabung: Knochen ausgraben, Dinos zusammensetzen, im Park Münzen verdienen. */
(function () {
  'use strict';

  // ---------- Daten ----------
  var SAVE_KEY = 'dino-grabung-v1';
  var COLLECTION_URL = 'https://bzjrdt2rzb-maker.github.io/Nr5-spielesammlung/';
  var COLS = 6, ROWS = 6;
  var PEN_CAP_SECONDS = 600;     // so lange sammelt ein Gehege höchstens
  var MAX_PENS = 12;
  var AMBER_ENERGY = 8;

  var SPECIES = {
    raptor:  { name: 'Velociraptor',  need: 4,  income: 1,  c: '#f59e0b', a: ['#fcd34d', '#d97706', '#92400e'], belly: '#fde68a', acc: '#7c2d12', eye: '#facc15' },
    stego:   { name: 'Stegosaurus',   need: 6,  income: 4,  c: '#84cc16', a: ['#bef264', '#65a30d', '#365314'], belly: '#d9f99d', acc: '#f97316', eye: '#fde047' },
    trice:   { name: 'Triceratops',   need: 8,  income: 10, c: '#a78bfa', a: ['#c4b5fd', '#7c3aed', '#4c1d95'], belly: '#ede9fe', acc: '#fb7185', eye: '#fde047' },
    trex:    { name: 'Tyrannosaurus', need: 10, income: 25, c: '#f43f5e', a: ['#fda4af', '#e11d48', '#881337'], belly: '#ffe4e6', acc: '#7f1d1d', eye: '#fde047' },
    brachio: { name: 'Brachiosaurus', need: 12, income: 60, c: '#2dd4bf', a: ['#99f6e4', '#0d9488', '#134e4a'], belly: '#ccfbf1', acc: '#0f766e', eye: '#fde047' }
  };
  var ORDER = ['raptor', 'stego', 'trice', 'trex', 'brachio'];

  var SITES = {
    sand:    { name: 'Sandgrube',    desc: 'Weicher Sand, flache Schichten. Raptoren und Stegosaurier.', cost: 0,    depth: [1, 2], w: { raptor: 7, stego: 3 },            coins: [4, 10],   bones: 6, bonus: 15 },
    canyon:  { name: 'Roter Canyon', desc: 'Harter Fels. Hier liegen Triceratops-Knochen.',              cost: 400,  depth: [2, 3], w: { raptor: 2, stego: 4, trice: 4 }, coins: [15, 35],  bones: 6, bonus: 60 },
    volcano: { name: 'Vulkanhang',   desc: 'Tiefe Asche. Tyrannosaurus und Brachiosaurus.',               cost: 3000, depth: [2, 4], w: { trice: 2, trex: 4, brachio: 3 }, coins: [60, 140], bones: 7, bonus: 250 }
  };
  var SITE_ORDER = ['sand', 'canyon', 'volcano'];

  var UPGRADES = {
    shovel:   { name: 'Schaufel',  icon: 'i-shovel', max: 2, cost: function (l) { return [150, 1500][l]; },
                desc: function (l) { return l >= 2 ? 'Gräbt 3 Schichten pro Tipp.' : 'Gräbt ' + (l + 2) + ' statt ' + (l + 1) + (l ? ' Schichten' : ' Schicht') + ' pro Tipp.'; } },
    stamina:  { name: 'Ausdauer',  icon: 'g-bolt',   max: 8, cost: function (l) { return Math.round(50 * Math.pow(2, l)); },
                desc: function () { return '+5 maximale Energie (jetzt ' + maxEnergy() + ').'; } },
    regen:    { name: 'Erholung',  icon: 'i-refresh', max: 6, cost: function (l) { return Math.round(80 * Math.pow(2.2, l)); },
                desc: function () { return 'Energie lädt schneller (jetzt alle ' + (regenMs() / 1000).toFixed(1).replace('.', ',') + ' s).'; } },
    detector: { name: 'Detektor',  icon: 'i-sparkle', max: 1, cost: function () { return 500; },
                desc: function (l) { return l ? 'Funde glitzern schon zwei Schichten vorher.' : 'Funde glitzern schon zwei Schichten vorher statt einer.'; } }
  };

  // ---------- Hilfen ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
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
    var html = '';
    ORDER.forEach(function (k) {
      var s = SPECIES[k];
      html += '<linearGradient id="d-' + k + '-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.a[0] + '"/><stop offset=".55" stop-color="' + s.a[1] + '"/><stop offset="1" stop-color="' + s.a[2] + '"/></linearGradient>' +
              '<linearGradient id="d-' + k + '-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.a[1] + '"/><stop offset="1" stop-color="' + s.a[2] + '"/></linearGradient>';
    });
    html += '<linearGradient id="d-horn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbeb"/><stop offset="1" stop-color="#d6c39a"/></linearGradient>';
    $('#dinoDefs').innerHTML = html;
  }

  function dinoSVG(k, extraClass) {
    var s = SPECIES[k], A = 'url(#d-' + k + '-a)', B = 'url(#d-' + k + '-b)', o = s.a[2];
    var st = ' stroke="' + o + '" stroke-width="2.2" stroke-linejoin="round"';
    var eye = function (x, y) {
      return '<circle cx="' + x + '" cy="' + y + '" r="4" fill="#fff" stroke="' + o + '" stroke-width="1.4"/><circle cx="' + (x + 1) + '" cy="' + y + '" r="2.2" fill="#1c1917"/><circle cx="' + (x + 1.8) + '" cy="' + (y - 1) + '" r=".8" fill="#fff"/>';
    };
    var shadow = '<ellipse cx="80" cy="104" rx="56" ry="5" fill="#000" opacity=".22"/>';
    var body = '';
    if (k === 'raptor') {
      body =
        '<path d="M66 54C48 50 26 42 6 28c14 20 34 32 60 38Z" fill="' + A + '"' + st + '/>' +
        '<path d="M72 60c-4 12-8 22-4 34l-8 7h16l-1-7c4-11 8-22 8-34Z" fill="' + B + '"' + st + '/>' +
        '<path d="M58 50c4-14 28-18 44-10 10 5 10 20-2 26-14 7-36 6-42-4Z" fill="' + A + '"' + st + '/>' +
        '<path d="M62 60c10 6 26 6 36 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
        '<path d="M96 44c4-10 8-18 14-22 8-6 22-4 30 2 4 4 2 8-4 8h-16c-6 3-10 10-14 18Z" fill="' + A + '"' + st + '/>' +
        '<path d="M122 31h16" stroke="' + o + '" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M100 54c6 3 10 7 12 12l-4 1" fill="none" stroke="' + o + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M86 62c4 12 2 22-2 34l-8 6h17l-1-6c6-12 8-24 4-34Z" fill="' + A + '"' + st + '/>' +
        '<g stroke="' + s.acc + '" stroke-width="3" stroke-linecap="round" opacity=".55"><path d="M66 46l4 6M74 42l3 7M82 40l2 7M90 40l1 7M36 42l4 6M46 46l3 6"/></g>' +
        '<path d="M108 24c-4 2-6 6-6 10" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>' +
        eye(126, 24) +
        '<path d="M68 44c8-4 18-5 26-2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>';
    } else if (k === 'stego') {
      var plates = '';
      [[50, 50, 14], [62, 42, 18], [76, 37, 20], [91, 36, 20], [105, 40, 16], [116, 47, 12]].forEach(function (p) {
        plates += '<path d="M' + (p[0] - 7) + ' ' + (p[1] + 6) + 'L' + p[0] + ' ' + (p[1] - p[2]) + 'L' + (p[0] + 7) + ' ' + (p[1] + 6) + 'Z" fill="' + s.acc + '" stroke="#9a3412" stroke-width="2" stroke-linejoin="round"/>' +
                  '<path d="M' + (p[0] - 2) + ' ' + (p[1] + 2) + 'L' + p[0] + ' ' + (p[1] - p[2] + 6) + '" stroke="#fed7aa" stroke-width="1.6" stroke-linecap="round"/>';
      });
      body = plates +
        '<path d="M46 62C32 60 18 56 6 48c8 14 24 22 42 26Z" fill="' + A + '"' + st + '/>' +
        '<path d="M10 50 2 40l12 6M16 54 10 42l12 8" fill="#fed7aa" stroke="#9a3412" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M52 74h13v26H50ZM100 74h13v26H98Z" fill="' + B + '"' + st + '/>' +
        '<path d="M40 66c4-22 36-32 64-26 18 4 24 18 16 32-12 10-64 12-78 2Z" fill="' + A + '"' + st + '/>' +
        '<path d="M50 74c18 6 46 6 64 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M118 62c8-2 16 0 22 6 2 6-4 10-12 8-6-1-10-4-12-6Z" fill="' + A + '"' + st + '/>' +
        '<path d="M66 76h14v26H64ZM110 76h13v26h-15Z" fill="' + A + '"' + st + '/>' +
        '<g fill="' + s.a[2] + '" opacity=".35"><circle cx="70" cy="56" r="3"/><circle cx="86" cy="52" r="2.5"/><circle cx="96" cy="60" r="3"/><circle cx="60" cy="62" r="2"/></g>' +
        '<path d="M56 54c10-8 26-12 40-10" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>' +
        eye(131, 66).replace(/r="4"/, 'r="3.2"');
    } else if (k === 'trice') {
      body =
        '<path d="M50 60C36 58 22 54 8 50c10 12 24 20 42 22Z" fill="' + A + '"' + st + '/>' +
        '<path d="M52 74h13v26H50ZM94 74h13v26H92Z" fill="' + B + '"' + st + '/>' +
        '<path d="M44 64c2-20 28-28 54-24 14 4 20 16 16 30-10 12-54 14-68 6Z" fill="' + A + '"' + st + '/>' +
        '<path d="M52 74c16 6 40 6 56 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M100 30c10-14 32-12 38 4 4 14-6 26-20 26-10-4-18-16-18-30Z" fill="' + s.a[0] + '"' + st + '/>' +
        '<g fill="' + s.acc + '"><circle cx="112" cy="26" r="3"/><circle cx="126" cy="24" r="3"/><circle cx="134" cy="34" r="3"/><circle cx="104" cy="38" r="2.5"/></g>' +
        '<path d="M110 48c8-6 24-2 34 8 4 6 0 14-8 14-10 2-22-4-26-12Z" fill="' + A + '"' + st + '/>' +
        '<path d="M122 46 140 28l-8 22ZM130 50l20-12-10 16Z" fill="url(#d-horn)" stroke="#8a7146" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M142 56l10-6-4 10Z" fill="url(#d-horn)" stroke="#8a7146" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M66 76h14v26H64ZM104 76h13v26h-15Z" fill="' + A + '"' + st + '/>' +
        '<path d="M58 52c12-8 28-10 40-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>' +
        eye(130, 58);
    } else if (k === 'trex') {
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
        eye(132, 24);
    } else if (k === 'brachio') {
      body =
        '<path d="M42 72C28 72 16 66 6 58c8 14 20 22 36 24Z" fill="' + A + '"' + st + '/>' +
        '<path d="M48 80h13v20H46ZM92 80h13v20H90Z" fill="' + B + '"' + st + '/>' +
        '<path d="M36 74c2-20 28-28 54-24 16 4 22 16 18 30-10 10-56 10-70 2Z" fill="' + A + '"' + st + '/>' +
        '<path d="M44 82c16 5 42 5 58 0" fill="none" stroke="' + s.belly + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M90 58c8-16 16-34 24-46l12 4c-8 12-14 30-18 50Z" fill="' + A + '"' + st + '/>' +
        '<path d="M110 10c4-6 16-8 24-4 6 4 6 10-2 12h-10c-6 0-10-3-12-8Z" fill="' + A + '"' + st + '/>' +
        '<path d="M120 8c2-4 6-5 9-3" fill="none" stroke="' + o + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M62 82h14v20H60ZM104 82h13v20h-15Z" fill="' + A + '"' + st + '/>' +
        '<g fill="' + s.a[2] + '" opacity=".35"><circle cx="62" cy="62" r="3.5"/><circle cx="76" cy="58" r="2.5"/><circle cx="86" cy="66" r="3"/><circle cx="100" cy="40" r="2.2"/><circle cx="106" cy="28" r="2"/></g>' +
        '<path d="M50 62c10-8 26-10 38-8M98 50c4-10 9-22 15-32" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>' +
        eye(124, 11).replace(/r="4"/, 'r="3.2"');
    }
    return '<svg class="dino-svg ' + (extraClass || '') + '" viewBox="0 0 160 110" aria-hidden="true">' + shadow + body + '</svg>';
  }

  // ---------- Spielstand ----------
  var state;
  function fresh() {
    var bones = {}; ORDER.forEach(function (k) { bones[k] = 0; });
    return {
      v: 1, coins: 0, energy: 20, energyTs: Date.now(), lastTs: Date.now(),
      up: { shovel: 0, stamina: 0, regen: 0, detector: 0 },
      sites: { sand: true, canyon: false, volcano: false }, site: 'sand',
      fields: {}, bones: bones,
      pens: [{ dino: null, level: 1, stored: 0 }],
      seen: {}, sound: true, stats: { dug: 0, dinos: 0 }
    };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && s.v === 1) {
        var f = fresh();
        Object.keys(f).forEach(function (k) { if (s[k] === undefined) s[k] = f[k]; });
        ORDER.forEach(function (k) { if (typeof s.bones[k] !== 'number') s.bones[k] = 0; });
        Object.keys(f.up).forEach(function (k) { if (typeof s.up[k] !== 'number') s.up[k] = 0; });
        return s;
      }
    } catch (e) { /* kaputt oder privat: neu anfangen */ }
    return fresh();
  }
  function save() {
    state.lastTs = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* voll oder privat */ }
  }

  function maxEnergy() { return 20 + 5 * state.up.stamina; }
  function regenMs() { return 3000 * Math.pow(0.8, state.up.regen); }
  function power() { return 1 + state.up.shovel; }
  function penIncome(p) { return p.dino ? SPECIES[p.dino].income * (1 + 0.6 * (p.level - 1)) : 0; }
  function penCap(p) { return penIncome(p) * PEN_CAP_SECONDS; }
  function penUpCost(p) { return Math.round(SPECIES[p.dino].income * 45 * Math.pow(1.9, p.level - 1)); }
  function buildCost() { return Math.round(80 * Math.pow(2.6, state.pens.length - 1)); }
  function refillCost() { return Math.round(30 * Math.pow(1.6, state.up.stamina) * (1 + SITE_ORDER.indexOf(state.site))); }
  function totalIncome() { return state.pens.reduce(function (s, p) { return s + penIncome(p); }, 0); }
  function freePen() { for (var i = 0; i < state.pens.length; i++) if (!state.pens[i].dino) return i; return -1; }

  // ---------- Feld ----------
  function newField(site) {
    var S = SITES[site], n = COLS * ROWS, tiles = [], i;
    for (i = 0; i < n; i++) { var d = rnd(S.depth[0], S.depth[1]); tiles.push({ d: d, max: d, item: null }); }
    var spots = shuffle(Array.from({ length: n }, function (_, i) { return i; }));
    var items = [];
    for (i = 0; i < S.bones; i++) items.push({ t: 'bone', sp: pick(S.w) });
    for (i = 0; i < 3; i++) items.push({ t: 'coin', n: rnd(S.coins[0], S.coins[1]) });
    items.push({ t: 'amber' });
    for (i = 0; i < 3; i++) items.push({ t: 'stone' });
    items.forEach(function (it, j) {
      var t = tiles[spots[j]];
      t.item = it;
      if (it.t === 'bone' && t.max < S.depth[1]) { t.d = t.max = t.max + 1; } // Knochen liegen eher tief
    });
    return { site: site, tiles: tiles, done: false };
  }
  function field() {
    if (!state.fields[state.site]) state.fields[state.site] = newField(state.site);
    return state.fields[state.site];
  }
  function remaining(f) { return f.tiles.filter(function (t) { return t.item && t.item.t !== 'stone' && t.d > 0; }).length; }

  // ---------- Sound ----------
  var ac = null;
  function audio() {
    if (!state.sound) return null;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type, vol, delay, slide) {
    var a = audio(); if (!a) return;
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    var a = audio(); if (!a) return;
    var len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8; g.gain.value = vol || 0.3;
    src.connect(f).connect(g).connect(a.destination); src.start();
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
    click: function () { tone(660, 0.05, 'triangle', 0.08); }
  };
  function vibrate(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* egal */ } }

  // ---------- Effekte ----------
  var fxLayer;
  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function crumbs(el, n) {
    if (reduceMotion) return;
    var c = center(el), cs = getComputedStyle(document.body);
    var cols = [cs.getPropertyValue('--L1'), cs.getPropertyValue('--L2'), cs.getPropertyValue('--L3')];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i'); p.className = 'crumb';
      p.style.left = c.x + 'px'; p.style.top = c.y + 'px'; p.style.background = cols[i % 3];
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
    var c = center(el), p = document.createElement('span');
    p.className = 'floaty ' + (cls || ''); p.textContent = text; p.style.left = c.x + 'px'; p.style.top = c.y + 'px';
    fxLayer.appendChild(p);
    var a = p.animate([{ opacity: 0, translate: '0 6px', scale: .8 }, { opacity: 1, translate: '0 -18px', scale: 1, offset: .25 }, { opacity: 0, translate: '0 -54px', scale: 1 }],
      { duration: reduceMotion ? 900 : 1100, easing: 'ease-out' });
    a.onfinish = p.remove.bind(p);
  }
  function fly(fromEl, toEl, sym, done) {
    if (reduceMotion || !toEl) { if (done) done(); return; }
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
    t.className = 'toast'; t.innerHTML = (sym ? icon(sym) : '') + '<span>' + html + '</span>';
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 240); }, 2600);
  }
  var modal = $('#modal');
  function showModal(o) {
    $('#modalArt').innerHTML = o.art || '';
    $('#modalTitle').textContent = o.title;
    $('#modalBody').innerHTML = o.body || '';
    var act = $('#modalActions'); act.innerHTML = '';
    (o.actions || [{ label: 'Weiter', primary: true }]).forEach(function (a, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + (a.primary ? 'primary' : 'ghost') + (a.danger ? ' danger' : '');
      b.innerHTML = (a.icon ? icon(a.icon) : '') + '<span>' + esc(a.label) + '</span>';
      b.addEventListener('click', function () { modal.close(); if (a.run) a.run(); });
      act.appendChild(b);
      if (i === 0 && a.primary) setTimeout(function () { b.focus(); }, 30);
    });
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
  }

  // ---------- Ansichten ----------
  var view = 'dig';
  function setView(v) {
    view = v;
    $$('.view').forEach(function (s) { s.hidden = s.id !== 'view-' + v; });
    $$('.tab').forEach(function (t) { if (t.dataset.view === v) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    if (v === 'dig') renderDig();
    if (v === 'bones') renderBones();
    if (v === 'park') renderPark();
    if (v === 'shop') renderShop();
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  // HUD
  function renderHud() {
    $('#coinText').textContent = fmt(state.coins);
    var inc = totalIncome();
    $('#incomeText').textContent = inc ? '+' + fmt(inc) + '/s' : '';
    var max = maxEnergy();
    $('#energyFill').style.width = Math.min(100, state.energy / max * 100) + '%';
    $('#energyText').textContent = state.energy + '/' + max;
    $('#energyStat').classList.toggle('low', state.energy < 3);
    if (state.energy >= max) $('#energyTimer').textContent = 'voll';
    else {
      var left = Math.ceil((regenMs() - (Date.now() - state.energyTs)) / 1000);
      $('#energyTimer').textContent = '+1 in ' + Math.max(0, left) + ' s';
    }
    var ready = ORDER.filter(function (k) { return state.bones[k] >= SPECIES[k].need; }).length;
    var bb = $('#boneBadge'); bb.hidden = !ready; bb.textContent = ready;
    var full = state.pens.filter(function (p) { return p.dino && p.stored >= penCap(p) * 0.999; }).length;
    var pb = $('#parkBadge'); pb.hidden = !full; pb.textContent = full;
  }

  // Grabung
  function tileLabel(t, i) {
    var pos = 'Reihe ' + (Math.floor(i / COLS) + 1) + ', Feld ' + (i % COLS + 1) + ': ';
    if (t.d > 0) return pos + 'noch ' + t.d + (t.d === 1 ? ' Schicht' : ' Schichten');
    if (!t.item) return pos + 'leer';
    return pos + itemName(t.item);
  }
  function itemName(it) {
    if (it.t === 'bone') return SPECIES[it.sp].name + '-Knochen';
    if (it.t === 'coin') return it.n + ' Münzen';
    if (it.t === 'amber') return 'Bernstein';
    return 'Gestein';
  }
  function itemHTML(it) {
    var sym = { bone: 'g-bone', coin: 'g-coin', amber: 'g-amber', stone: 'g-stone' }[it.t];
    return '<span class="item taken">' + icon(sym) + (it.t === 'bone' ? '<i class="tint" style="background:' + SPECIES[it.sp].c + '"></i>' : '') + '</span>';
  }
  function updateTile(el, t, i) {
    el.dataset.d = t.d;
    var hintAt = state.up.detector ? 2 : 1;
    el.classList.toggle('glint', !!(t.item && t.item.t !== 'stone' && t.d > 0 && t.d <= hintAt));
    var layers = '';
    if (t.d > 0) { layers = '<span class="layers">'; for (var j = 0; j < t.d; j++) layers += '<i></i>'; layers += '</span>'; }
    el.innerHTML = t.d > 0 ? layers : (t.item ? itemHTML(t.item) : '');
    el.setAttribute('aria-label', tileLabel(t, i));
    el.disabled = false;
    el.setAttribute('aria-disabled', t.d === 0 ? 'true' : 'false');
  }
  function renderSites(box, onPick) {
    box.innerHTML = '';
    SITE_ORDER.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'site-chip'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.site === k ? 'true' : 'false');
      b.innerHTML = icon(state.sites[k] ? 'i-pin' : 'i-lock') + esc(SITES[k].name);
      if (!state.sites[k]) { b.disabled = true; b.title = 'In der Werkstatt freischalten'; }
      b.addEventListener('click', function () { onPick(k); });
      box.appendChild(b);
    });
  }
  function renderDig() {
    document.body.dataset.site = state.site;
    renderSites($('#siteChips'), function (k) { if (k !== state.site) { state.site = k; sfx.click(); save(); renderDig(); } });
    var f = field(), box = $('#field');
    box.innerHTML = '';
    f.tiles.forEach(function (t, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tile'; b.dataset.i = i;
      updateTile(b, t, i);
      box.appendChild(b);
    });
    renderDigInfo();
    renderRefill();
  }
  function renderDigInfo() {
    var f = field(), r = remaining(f);
    $('#digInfo').textContent = f.done ? 'Alles gefunden. Weiter zum nächsten Feld!'
      : (state.stats.dug === 0 ? 'Tippe auf den Boden, um zu graben. Glitzern verrät einen Fund.'
      : SITES[state.site].name + ': noch ' + r + (r === 1 ? ' Fund' : ' Funde') + ' im Boden.');
    $('#fieldDone').hidden = !f.done;
    if (f.done) $('#fieldBonus').innerHTML = 'Bonus: ' + coinPrice(SITES[state.site].bonus);
  }
  function renderRefill() {
    var b = $('#refillBtn'), c = refillCost();
    $('#refillLabel').innerHTML = 'Auffüllen ' + coinPrice(c);
    b.disabled = state.coins < c || state.energy >= maxEnergy();
    b.setAttribute('aria-label', 'Energie auffüllen für ' + c + ' Münzen');
  }

  function dig(i, el) {
    var f = field(), t = f.tiles[i];
    if (!t || t.d <= 0 || f.done) return;
    if (state.energy < 1) {
      sfx.empty(); bump($('#energyStat')); var es = $('#energyStat'); es.classList.remove('shake'); void es.offsetWidth; es.classList.add('shake');
      toast('Keine Energie mehr. Warte kurz oder fülle sie mit Münzen auf.', 'g-bolt');
      return;
    }
    if (state.energy >= maxEnergy()) state.energyTs = Date.now();
    state.energy--;
    state.stats.dug++;
    t.d = Math.max(0, t.d - power());
    sfx.dig(); vibrate(8);
    crumbs(el, 9);
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    updateTile(el, t, i);
    if (t.d === 0) reveal(t, el);
    if (!f.done && remaining(f) === 0) finishField();
    renderDigInfo(); renderHud(); renderRefill();
    save();
  }
  function reveal(t, el) {
    var it = t.item, span = el.querySelector('.item');
    if (span) span.classList.remove('taken');
    if (!it) return;
    if (it.t === 'bone') {
      var sp = SPECIES[it.sp];
      state.bones[it.sp]++;
      sfx.bone(); vibrate(20);
      floaty(el, '+1 ' + sp.name, 'gold');
      fly(el, $('.tab[data-view="bones"]'), 'g-bone', function () { bump($('.tab[data-view="bones"]')); renderHud(); });
      if (state.bones[it.sp] === sp.need) {
        setTimeout(function () { toast('Alle Knochen für <b>' + sp.name + '</b>! Ab ins Gehege.', 'g-bone'); sfx.fanfare(); }, 500);
      }
    } else if (it.t === 'coin') {
      sfx.coin(); floaty(el, '+' + it.n, 'gold');
      fly(el, $('#coinStat'), 'g-coin', function () { addCoins(it.n); });
    } else if (it.t === 'amber') {
      sfx.amber(); floaty(el, '+' + AMBER_ENERGY + ' Energie', 'green');
      state.energy = Math.max(state.energy, Math.min(maxEnergy(), state.energy + AMBER_ENERGY));
      fly(el, $('#energyStat'), 'g-amber', function () { bump($('#energyStat')); });
    } else {
      sfx.stone(); floaty(el, 'Nur Gestein');
    }
    setTimeout(function () { if (span) span.classList.add('taken'); }, 900);
  }
  function finishField() {
    var f = field(); f.done = true;
    var bonus = SITES[state.site].bonus;
    setTimeout(function () { addCoins(bonus); sfx.fanfare(); toast('Feld abgesucht: +' + bonus + ' Münzen Bonus', 'g-coin'); }, 700);
  }
  function nextField() {
    state.fields[state.site] = newField(state.site);
    sfx.click(); save(); renderDig();
    var first = $('#field .tile'); if (first) first.focus({ preventScroll: true });
  }
  function addCoins(n) { state.coins += n; bump($('#coinStat')); renderHud(); if (view === 'dig') renderRefill(); }

  // Knochen
  function renderBones() {
    var list = $('#boneList'); list.innerHTML = '';
    var free = freePen();
    ORDER.forEach(function (k) {
      var s = SPECIES[k], have = state.bones[k], pct = Math.min(1, have / s.need);
      var where = SITE_ORDER.filter(function (sk) { return SITES[sk].w[k]; }).map(function (sk) { return SITES[sk].name; });
      var known = SITE_ORDER.some(function (sk) { return SITES[sk].w[k] && state.sites[sk]; });
      var ready = have >= s.need;
      var li = document.createElement('li');
      li.className = 'bcard' + (ready ? ' ready' : '') + (!known && !have ? ' locked' : '');
      li.style.setProperty('--c', s.c);
      var dinos = state.pens.filter(function (p) { return p.dino === k; }).length;
      li.innerHTML =
        '<div class="fossil">' +
          '<div class="layer shadow">' + dinoSVG(k) + '</div>' +
          '<div class="layer bone" style="clip-path:inset(0 ' + (100 - pct * 100) + '% 0 0)">' + dinoSVG(k) + '</div>' +
          '<div class="layer live">' + dinoSVG(k) + '</div>' +
        '</div>' +
        '<div>' +
          '<h3>' + esc(s.name) + '</h3>' +
          '<p class="meta">Verdient <b>' + fmt(s.income) + '/s</b>' + (dinos ? ' · ' + dinos + ' im Park' : '') + '</p>' +
          '<div class="pbar" role="progressbar" aria-label="Knochen ' + esc(s.name) + '" aria-valuemin="0" aria-valuemax="' + s.need + '" aria-valuenow="' + Math.min(have, s.need) + '"><i style="width:' + pct * 100 + '%"></i></div>' +
          '<div class="pcount">' + icon('g-bone') + '<span>' + have + ' / ' + s.need + ' Knochen</span></div>' +
          '<div class="act"></div>' +
        '</div>';
      var act = li.querySelector('.act');
      if (ready) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn ' + (free >= 0 ? 'primary' : 'ghost') + ' small';
        b.innerHTML = icon(free >= 0 ? 'i-fence' : 'i-plus') + '<span>' + (free >= 0 ? 'Ins Gehege setzen' : 'Erst Gehege bauen') + '</span>';
        b.addEventListener('click', function () { if (free >= 0) placeDino(k); else setView('park'); });
        act.appendChild(b);
      } else {
        act.innerHTML = '<p class="note">' + (known ? 'Fundort: ' + esc(where.join(', ')) : 'Fundort freischalten: ' + esc(where.join(', '))) + '</p>';
      }
      list.appendChild(li);
    });
  }
  function placeDino(k) {
    var i = freePen(); if (i < 0) return;
    var s = SPECIES[k];
    state.bones[k] -= s.need;
    state.pens[i] = { dino: k, level: 1, stored: 0 };
    state.stats.dinos++;
    save(); renderHud();
    sfx.roar(); setTimeout(sfx.fanfare, 350); vibrate([30, 40, 60]);
    showModal({
      art: dinoSVG(k),
      title: s.name + ' ist eingezogen!',
      body: '<p>Er verdient ab jetzt <b>' + fmt(s.income) + (s.income === 1 ? ' Münze' : ' Münzen') + ' pro Sekunde</b>. Sammle sie im Park ein.</p>',
      actions: [{ label: 'Zum Park', primary: true, icon: 'i-fence', run: function () { setView('park'); } }, { label: 'Weiter graben', icon: 'i-shovel', run: function () { setView('dig'); } }]
    });
  }

  // Park
  var TREE = '<svg class="tree" viewBox="0 0 34 64" aria-hidden="true"><path d="M15 30h4l2 34h-8Z" fill="#7a4a1f"/><path d="M17 4C6 4 0 14 2 24c2 8 10 12 15 12s13-4 15-12c2-10-4-20-15-20Z" fill="#3f7d2a"/><path d="M17 4C8 4 4 12 6 20c4-6 10-10 18-10-2-4-4-6-7-6Z" fill="#6cb04a"/></svg>';
  function renderPark() {
    var box = $('#pens'); box.innerHTML = '';
    var any = false;
    state.pens.forEach(function (p, i) {
      var li = document.createElement('li');
      li.className = 'pen' + (p.dino ? '' : ' empty');
      li.dataset.i = i;
      if (p.dino) {
        any = true;
        var s = SPECIES[p.dino], stars = '';
        for (var j = 1; j <= 5; j++) stars += '<i class="' + (j <= p.level ? 'on' : '') + '"></i>';
        var dur = 11 + (i * 3.7) % 7, delay = -((i * 2.3) % dur);
        li.innerHTML =
          '<div class="pen-scene"><i class="hill"></i>' + TREE.replace('class="tree"', 'class="tree" style="left:' + (8 + (i * 37) % 70) + '%"') +
            '<div class="walker" style="--dur:' + dur.toFixed(1) + 's;--delay:' + delay.toFixed(1) + 's">' + dinoSVG(p.dino) + '</div><i class="fence"></i>' +
            '<button class="bubble" type="button" data-collect="' + i + '">' + icon('g-coin') + '<span class="amt">0</span></button>' +
          '</div>' +
          '<div class="pen-info"><div><h3>' + esc(s.name) + '<span class="stars" aria-label="Stufe ' + p.level + ' von 5">' + stars + '</span></h3>' +
          '<p class="meta">' + fmt(penIncome(p)) + ' Münzen/s · fasst ' + fmt(penCap(p)) + '</p></div></div>';
        var info = li.querySelector('.pen-info');
        if (p.level < 5) {
          var c = penUpCost(p), ub = document.createElement('button');
          ub.type = 'button'; ub.className = 'btn ghost small'; ub.dataset.up = i; ub.dataset.cost = c;
          ub.innerHTML = icon('i-up') + '<span>Ausbauen</span>' + coinPrice(c);
          ub.setAttribute('aria-label', 'Gehege ausbauen für ' + c + ' Münzen');
          info.appendChild(ub);
        }
      } else {
        li.innerHTML = '<div class="pen-scene"><i class="hill"></i><i class="fence"></i></div>' +
          '<div class="pen-info"><div><h3>Leeres Gehege</h3><p class="meta">Sammle genug Knochen und setze einen Dino hinein.</p></div></div>';
        var ready = ORDER.filter(function (k) { return state.bones[k] >= SPECIES[k].need; });
        if (ready.length) {
          var pb = document.createElement('button');
          pb.type = 'button'; pb.className = 'btn primary small';
          pb.innerHTML = icon('i-plus') + '<span>' + esc(SPECIES[ready[ready.length - 1]].name) + ' einsetzen</span>';
          pb.addEventListener('click', function () { placeDino(ready[ready.length - 1]); });
          li.querySelector('.pen-info').appendChild(pb);
        }
      }
      box.appendChild(li);
    });
    if (state.pens.length < MAX_PENS) {
      var c = buildCost(), li = document.createElement('li');
      li.className = 'pen build';
      li.innerHTML = '<div>' + icon('i-fence', 'i big') + '<p>Neues Gehege für einen weiteren Dino.</p>' +
        '<button class="btn primary" type="button" id="buildBtn" data-cost="' + c + '">' + icon('i-plus') + '<span>Gehege bauen</span>' + coinPrice(c) + '</button></div>';
      box.appendChild(li);
    }
    $('#parkInfo').textContent = any ? 'Dinos verdienen Münzen. Tippe auf die Münzblase, um einzusammeln.' : 'Noch kein Dino im Park. Grabe Knochen aus und setze deinen ersten Dino ins Gehege.';
    updatePark();
  }
  function updatePark() {
    if (view !== 'park') return;
    var total = 0;
    state.pens.forEach(function (p, i) {
      var b = $('.bubble[data-collect="' + i + '"]'); if (!b) return;
      var amt = Math.floor(p.stored); total += amt;
      b.querySelector('.amt').textContent = fmt(amt);
      b.disabled = amt < 1;
      b.classList.toggle('full', p.stored >= penCap(p) * 0.999);
      b.setAttribute('aria-label', fmt(amt) + ' Münzen einsammeln');
    });
    $$('[data-up]').forEach(function (b) { b.disabled = state.coins < +b.dataset.cost; });
    var bb = $('#buildBtn'); if (bb) bb.disabled = state.coins < +bb.dataset.cost;
    $('#collectAllBtn').disabled = total < 1;
  }
  function collect(i, el) {
    var p = state.pens[i], amt = Math.floor(p.stored);
    if (amt < 1) return;
    p.stored -= amt;
    sfx.coin(); vibrate(10);
    floaty(el, '+' + fmt(amt), 'gold');
    fly(el, $('#coinStat'), 'g-coin', function () { addCoins(amt); updatePark(); });
    updatePark(); save();
  }

  // Werkstatt
  function renderShop() {
    var ul = $('#upgrades'); ul.innerHTML = '';
    Object.keys(UPGRADES).forEach(function (k) {
      var u = UPGRADES[k], l = state.up[k], maxed = l >= u.max, c = maxed ? 0 : u.cost(l), lv = '';
      for (var j = 0; j < u.max; j++) lv += '<i class="' + (j < l ? 'on' : '') + '"></i>';
      var li = document.createElement('li'); li.className = 'shop-item';
      li.innerHTML = '<div class="shop-icon">' + icon(u.icon) + '</div>' +
        '<div><h3>' + u.name + '<span class="lvl" aria-label="Stufe ' + l + ' von ' + u.max + '">' + lv + '</span></h3><p>' + esc(u.desc(l)) + '</p></div>';
      var b = document.createElement('button'); b.type = 'button';
      if (maxed) { b.className = 'btn ghost small'; b.disabled = true; b.innerHTML = icon('i-check') + '<span>Maximal</span>'; }
      else {
        b.className = 'btn primary small'; b.disabled = state.coins < c;
        b.innerHTML = icon('i-up') + '<span>Kaufen</span>' + coinPrice(c);
        b.setAttribute('aria-label', u.name + ' verbessern für ' + c + ' Münzen');
        b.addEventListener('click', function () {
          if (state.coins < c) return;
          state.coins -= c; state.up[k]++;
          if (k === 'stamina') state.energy = Math.min(maxEnergy(), state.energy + 5);
          sfx.fanfare(); toast(u.name + ' verbessert!', 'i-sparkle');
          save(); renderHud(); renderShop();
        });
      }
      li.appendChild(b); ul.appendChild(li);
    });

    var sl = $('#sitesShop'); sl.innerHTML = '';
    SITE_ORDER.forEach(function (k) {
      var S = SITES[k], open = state.sites[k];
      var li = document.createElement('li'); li.className = 'shop-item';
      li.innerHTML = '<div class="shop-icon site-' + k + '">' + icon(open ? 'i-pin' : 'i-lock') + '</div>' +
        '<div><h3>' + S.name + '</h3><p>' + esc(S.desc) + '</p></div>';
      var b = document.createElement('button'); b.type = 'button';
      if (open) {
        var cur = state.site === k;
        b.className = 'btn ' + (cur ? 'ghost' : 'green') + ' small'; b.disabled = cur;
        b.innerHTML = icon(cur ? 'i-check' : 'i-shovel') + '<span>' + (cur ? 'Hier gräbst du' : 'Hier graben') + '</span>';
        b.addEventListener('click', function () { state.site = k; save(); setView('dig'); });
      } else {
        b.className = 'btn primary small'; b.disabled = state.coins < S.cost;
        b.innerHTML = icon('i-lock') + '<span>Freischalten</span>' + coinPrice(S.cost);
        b.setAttribute('aria-label', S.name + ' freischalten für ' + S.cost + ' Münzen');
        b.addEventListener('click', function () {
          if (state.coins < S.cost) return;
          state.coins -= S.cost; state.sites[k] = true; state.site = k;
          sfx.fanfare(); save(); renderHud();
          showModal({ title: S.name + ' freigeschaltet', body: '<p>' + esc(S.desc) + '</p>', actions: [{ label: 'Losgraben', primary: true, icon: 'i-shovel', run: function () { setView('dig'); } }] });
          renderShop();
        });
      }
      li.appendChild(b); sl.appendChild(li);
    });
    renderSoundBtn();
  }
  function renderSoundBtn() { $('#soundBtn').innerHTML = icon(state.sound ? 'i-sound' : 'i-mute') + '<span>Ton ' + (state.sound ? 'an' : 'aus') + '</span>'; }

  // ---------- Zeit ----------
  function tick() {
    var now = Date.now(), max = maxEnergy(), iv = regenMs();
    if (state.energy < max) {
      var n = Math.floor((now - state.energyTs) / iv);
      if (n > 0) {
        state.energy = Math.min(max, state.energy + n);
        state.energyTs += n * iv;
        if (state.energy >= max) state.energyTs = now;
        if (view === 'dig') renderRefill();
      }
    } else state.energyTs = now;
    var dt = Math.min((now - state.lastTs) / 1000, 60 * 60 * 24);
    state.lastTs = now;
    state.pens.forEach(function (p) { if (p.dino) p.stored = Math.min(penCap(p), p.stored + penIncome(p) * dt); });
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
  function init() {
    state = load();
    fxLayer = $('#fx');
    buildDinoDefs();

    // Offline-Fortschritt
    var away = (Date.now() - state.lastTs) / 1000;
    var before = state.pens.reduce(function (s, p) { return s + p.stored; }, 0);
    tick();
    var earned = Math.floor(state.pens.reduce(function (s, p) { return s + p.stored; }, 0) - before);

    // Zurück zur Spielesammlung (auch lokal, falls die Seite woanders liegt)
    $('#backLink').href = COLLECTION_URL;

    $('#field').addEventListener('click', function (e) {
      var b = e.target.closest('.tile'); if (b) dig(+b.dataset.i, b);
    });
    $('#field').addEventListener('keydown', function (e) {
      var b = e.target.closest('.tile'); if (!b) return;
      var i = +b.dataset.i, n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (n === undefined) return;
      var j = i + n; if (j < 0 || j >= COLS * ROWS) return;
      e.preventDefault(); $('#field .tile[data-i="' + j + '"]').focus();
    });
    $('#newFieldBtn').addEventListener('click', function () {
      var r = remaining(field());
      if (r > 0 && !field().done) {
        showModal({ title: 'Neues Feld anfangen?', body: '<p>Im aktuellen Feld liegen noch ' + r + (r === 1 ? ' Fund' : ' Funde') + '. Die gehen dabei verloren.</p>',
          actions: [{ label: 'Weiter graben', primary: true, icon: 'i-shovel' }, { label: 'Neues Feld', icon: 'i-refresh', run: nextField }] });
      } else nextField();
    });
    $('#nextFieldBtn').addEventListener('click', nextField);
    $('#refillBtn').addEventListener('click', function () {
      var c = refillCost(); if (state.coins < c || state.energy >= maxEnergy()) return;
      state.coins -= c; state.energy = maxEnergy(); state.energyTs = Date.now();
      sfx.amber(); bump($('#energyStat')); save(); renderHud(); renderRefill();
    });
    $('#pens').addEventListener('click', function (e) {
      var c = e.target.closest('[data-collect]'); if (c) return collect(+c.dataset.collect, c);
      var u = e.target.closest('[data-up]');
      if (u) {
        var p = state.pens[+u.dataset.up], cost = penUpCost(p);
        if (state.coins < cost || p.level >= 5) return;
        state.coins -= cost; p.level++; sfx.fanfare(); toast('Gehege ausgebaut: ' + fmt(penIncome(p)) + ' Münzen/s', 'i-up');
        save(); renderHud(); renderPark(); return;
      }
      if (e.target.closest('#buildBtn')) {
        var bc = buildCost(); if (state.coins < bc) return;
        state.coins -= bc; state.pens.push({ dino: null, level: 1, stored: 0 });
        sfx.fanfare(); toast('Neues Gehege gebaut', 'i-fence'); save(); renderHud(); renderPark();
      }
    });
    $('#collectAllBtn').addEventListener('click', function () {
      state.pens.forEach(function (p, i) { var b = $('.bubble[data-collect="' + i + '"]'); if (b && p.stored >= 1) collect(i, b); });
    });
    $$('.tab').forEach(function (t) { t.addEventListener('click', function () { sfx.click(); setView(t.dataset.view); }); });
    $('#soundBtn').addEventListener('click', function () { state.sound = !state.sound; save(); renderSoundBtn(); if (state.sound) sfx.click(); });
    $('#resetBtn').addEventListener('click', function () {
      showModal({ title: 'Spielstand löschen?', body: '<p>Alle Knochen, Dinos, Gehege und Münzen sind danach weg. Das lässt sich nicht rückgängig machen.</p>',
        actions: [{ label: 'Behalten', primary: true }, { label: 'Endgültig löschen', danger: true, icon: 'i-trash', run: function () {
          try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* egal */ }
          state = fresh(); save(); renderHud(); setView('dig'); toast('Neuer Spielstand', 'i-refresh');
        } }] });
    });
    modal.addEventListener('click', function (e) { if (e.target === modal) modal.close(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) save(); else tick(); });
    addEventListener('pagehide', save);

    setView('dig');
    renderHud();
    save();
    setInterval(tick, 250);
    setInterval(save, 5000);
    dust();

    if (earned > 0 && away > 30) {
      showModal({ art: dinoSVG(state.pens.filter(function (p) { return p.dino; }).pop().dino), title: 'Willkommen zurück!',
        body: '<p>Deine Dinos haben in der Zwischenzeit <b>' + fmt(earned) + ' Münzen</b> verdient.</p>',
        actions: [{ label: 'Zum Park', primary: true, icon: 'i-fence', run: function () { setView('park'); } }, { label: 'Graben', icon: 'i-shovel' }] });
    }
  }

  init();
})();
