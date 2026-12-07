/* 設定（#menu-settings）：去背的刻晴（images/menu/settings.webp）身後有三道刀光，把畫面切成幾塊，
   其中四塊是選項：上方「語言」、左下「聲音」、左上（直排）「互動」、右側（直排）「返回」。
   字盡量大、放在角色前面，被刀光切到的角落就不見（每個字用它那一塊的形狀裁切，往內縮半道刀光寬）。
   英文（中文介面、日文介面）／中文（英文介面）小字沿著刀光的邊走。
   滑鼠移到哪一塊就選那一塊：那塊微微變亮、圍著它的刀光變粗變亮、字變金色；點擊確定。
   大字各有一種畫風（OPT 的 look）：語言＝網點、聲音＝手繪線稿、互動＝孔版錯印，返回是一般的字（深色字＋淡紫描邊）。
   沒選中是淡紫色的版本，選中是同一種畫風的金色版本（畫法不變，只換顏色、加亮）；CSS 在 style.css 的 .st-look-*。
   比較過的其他畫風（點陣、刮畫排線、霓虹、海報）見 screens/menu/dev/settings-text-styles.js、filter_previews.py --text。
   鍵盤：← → ↑ ↓ 依「語言 → 聲音 → 互動 → 返回」的順序換，Enter／空白鍵確定，Esc 返回主選單。

   刀光的位置、顏色、粗細照原畫（有刀光的版本）量：同一張畫，用劍尖和項鍊墜子對位換算到 1672×941
   （x' = 1.423x − 9.8，y' = 1.423y + 18.7）。刀光：白芯約 10px、一側帶洋紅邊、外圈只有很淡的紫暈。
   預渲染：screens/menu/dev/settings-mock.html */
(function () {
  var ID = 'menu-settings';
  var W = 1672, H = 941;
  var CJK = '"Noto Serif TC", "Source Han Serif TC", "Source Han Serif", "Yu Mincho", "PMingLiU", serif';
  var SERIF = '"Bodoni Moda", "Bodoni MT", "Didot", serif';
  var BL = {
    A: [[111, 0], [817, 941]],     // 左上往右下的長刀光，從頭髮後面穿過
    B: [[0, 662], [1469, 0]],      // 左下往右上，從頭後面穿出
    C: [[1321, 0], [1654, 941]]    // 右邊那道
  };
  var HALF = 11;                   // 刀光半寬：字被裁到刀光的邊
  // sides：在那道刀光的哪一邊（+1 = 沿線方向的右手邊；A 往下走，右手邊是畫面左側；B 往右上走，右手邊是下方）
  // box：放字的框；dir 'h' 橫排、'v' 直排；sub：小字沿著 [哪道刀光, 沿線位置 (x 或 y), 哪一側]
  var OPT = [
    { go: 'menu-language', look: 'dots', sides: { A: -1, B: -1, C: +1 }, box: [336, 22, 584, 292], dir: 'h', sub: ['B', 700, -1],
      word: { zh: '語言', ja: '言語', en: 'LANGUAGE' } },
    { go: 'menu-sound', look: 'sketch', sides: { A: +1, B: +1 }, box: [18, 640, 600, 300], dir: 'h', sub: ['B', 470, 1],
      word: { zh: '聲音', ja: '音声', en: 'SOUND' } },
    { go: 'menu-interaction', look: 'riso', sides: { A: +1, B: -1 }, box: [22, 70, 190, 380], dir: 'v', sub: ['A', 330, 1],
      word: { zh: '互動', ja: '操作', en: 'INTERACTION' }, enBox: [40, 40, 130, 560] },
    { go: 'back', sides: { C: -1 }, box: [1478, 300, 150, 300], dir: 'v', sub: ['C', 720, 1],
      word: { zh: '返回', ja: '戻る', en: 'BACK' }, enBox: [1490, 260, 150, 380] }
  ];

  var sec = MN.screen(ID, { enter: enter });
  var svg = sec.querySelector('svg');
  var goBack = MN.back(sec, 'menu');
  var sel = 0;

  // ---- 幾何：半平面裁切 ----
  function side(L, p) { var a = L[0], b = L[1]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }
  function clip(poly, L, sgn, off) {
    var a = L[0], b = L[1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    function f(p) { return sgn * side(L, p) / len - off; }
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
      if (fp >= 0) out.push(p);
      if ((fp >= 0) !== (fq >= 0)) { var t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  }
  function region(sides, off) {
    var p = [[-80, -80], [W + 80, -80], [W + 80, H + 80], [-80, H + 80]];
    for (var k in sides) p = clip(p, BL[k], sides[k], off);
    return p;
  }

  // ---- 畫 SVG：每塊的亮面、刀光、角色、字、點擊範圍 ----
  var defs = MN.svg('defs', {}, svg);
  var f = MN.svg('filter', { id: 'st-soft', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
  MN.svg('feGaussianBlur', { stdDeviation: 9 }, f);
  f = MN.svg('filter', { id: 'st-drop', x: '-10%', y: '-10%', width: '120%', height: '120%', 'color-interpolation-filters': 'sRGB' }, defs);
  MN.svg('feDropShadow', { dx: 0, dy: 0, stdDeviation: 12, 'flood-color': '#0b0618', 'flood-opacity': 0.8 }, f);
  f = MN.svg('filter', { id: 'st-tglow', x: '-10%', y: '-20%', width: '120%', height: '140%', 'color-interpolation-filters': 'sRGB' }, defs);
  MN.svg('feDropShadow', { dx: 0, dy: 0, stdDeviation: 8, 'flood-color': '#000', 'flood-opacity': 0.75 }, f);

  // 大字的畫風：網點（圖樣）、孔版錯印（兩色油墨錯開＋顆粒）、手繪線稿（線條用雜訊推歪）
  var LAV = '#e9ddff', GOLD = '#f3c96b';
  [['st-dots', LAV, 2.5], ['st-dots-on', GOLD, 3.3]].forEach(function (d) {
    var p = MN.svg('pattern', { id: d[0], width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    MN.svg('circle', { cx: 4.5, cy: 4.5, r: d[2], fill: d[1] }, p);
  });
  [['st-riso', '#5b6cff', '#ff5fa8', 7, -5], ['st-riso-on', GOLD, '#ff6a3d', 4, -3]].forEach(function (d) {
    var r = MN.svg('filter', { id: d[0], x: '-10%', y: '-10%', width: '120%', height: '120%', 'color-interpolation-filters': 'sRGB' }, defs);
    MN.svg('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.9, numOctaves: 1, seed: 3, result: 'n' }, r);
    MN.svg('feColorMatrix', { 'in': 'n', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.9', result: 'grain' }, r);
    MN.svg('feComposite', { 'in': 'SourceAlpha', in2: 'grain', operator: 'in', result: 'a' }, r);
    MN.svg('feFlood', { 'flood-color': d[1] }, r);
    MN.svg('feComposite', { in2: 'a', operator: 'in', result: 'c1' }, r);
    MN.svg('feFlood', { 'flood-color': d[2] }, r);
    MN.svg('feComposite', { in2: 'a', operator: 'in' }, r);
    MN.svg('feOffset', { dx: d[3], dy: d[4], result: 'c2' }, r);
    MN.svg('feBlend', { 'in': 'c2', in2: 'c1', mode: 'screen' }, r);
  });
  f = MN.svg('filter', { id: 'st-wobble', x: '-5%', y: '-5%', width: '110%', height: '110%' }, defs);
  MN.svg('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.035, numOctaves: 2, seed: 7, result: 'n' }, f);
  MN.svg('feDisplacementMap', { 'in': 'SourceGraphic', in2: 'n', scale: 7, xChannelSelector: 'R', yChannelSelector: 'G' }, f);

  var gTint = MN.svg('g', {}, svg), gBlade = MN.svg('g', {}, svg);
  MN.svg('image', { href: 'images/menu/settings.webp', x: 0, y: 0, width: W, height: H, filter: 'url(#st-drop)' }, svg);
  var gText = MN.svg('g', {}, svg), gFlash = MN.svg('g', {}, svg), gHit = MN.svg('g', {}, svg);

  var blades = {};
  Object.keys(BL).forEach(function (k) {
    var L = BL[k], a = L[0], b = L[1], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy);
    var ex = dx / n * 200, ey = dy / n * 200, x1 = a[0] - ex, y1 = a[1] - ey, x2 = b[0] + ex, y2 = b[1] + ey;
    var nx = -dy / n * 4, ny = dx / n * 4;
    var g = MN.svg('g', { 'class': 'st-blade' }, gBlade);
    MN.svg('line', { 'class': 'st-haze', x1: x1, y1: y1, x2: x2, y2: y2, filter: 'url(#st-soft)' }, g);
    MN.svg('line', { 'class': 'st-rim', x1: x1 + nx, y1: y1 + ny, x2: x2 + nx, y2: y2 + ny }, g);
    MN.svg('line', { 'class': 'st-core', x1: x1 - nx / 2, y1: y1 - ny / 2, x2: x2 - nx / 2, y2: y2 - ny / 2 }, g);
    blades[k] = g;
  });

  OPT.forEach(function (o, i) {
    var rp = MN.pts(region(o.sides, 0));
    o.tint = MN.svg('polygon', { 'class': 'st-tint', points: rp }, gTint);
    var c = MN.svg('clipPath', { id: 'st-c' + i }, defs);
    MN.svg('polygon', { points: MN.pts(region(o.sides, HALF)) }, c);
    o.g = MN.svg('g', { 'class': 'st-opt' + (o.look ? ' st-look-' + o.look : '') }, gText);
    o.big = MN.svg('g', { 'clip-path': 'url(#st-c' + i + ')' }, o.g);
    o.small = MN.svg('text', { 'class': 'st-sub', 'text-anchor': 'middle', filter: 'url(#st-tglow)' }, o.g);
    o.flash = MN.svg('polygon', { 'class': 'st-flash', points: rp }, gFlash);
    var hit = MN.svg('polygon', { 'class': 'st-hit', points: rp }, gHit);
    hit.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') select(i); });
    hit.addEventListener('click', function () { activate(i); });
    placeSub(o);
  });

  // 小字沿著刀光的邊走
  function placeSub(o) {
    var L = BL[o.sub[0]], a = L[0], b = L[1], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy);
    var steep = Math.abs(dy) > Math.abs(dx), t = steep ? (o.sub[1] - a[1]) / dy : (o.sub[1] - a[0]) / dx;
    var px = a[0] + dx * t, py = a[1] + dy * t, ang = Math.atan2(dy, dx) * 180 / Math.PI;
    if (ang > 90 || ang < -90) ang += 180;
    var nx = -dy / n, ny = dx / n;
    if (ny * o.sub[2] < 0) { nx = -nx; ny = -ny; }
    var d = o.sub[2] > 0 ? 34 : 20;
    o.small.setAttribute('transform', 'translate(' + (px + nx * d).toFixed(1) + ' ' + (py + ny * d).toFixed(1) + ') rotate(' + ang.toFixed(2) + ')');
  }

  // 大字：中日文一個字一格（格子 = 框的短邊）；英文量字寬後塞滿框，直排的轉 90°
  function drawWords() {
    var lang = Settings.get('lang');
    OPT.forEach(function (o) {
      while (o.big.firstChild) o.big.removeChild(o.big.firstChild);
      var word = o.word[lang] || o.word.zh, bx = o.box;
      if (lang !== 'en') {
        var size = o.dir === 'h' ? bx[3] : bx[2];
        word.split('').forEach(function (ch, k) {
          var x = bx[0] + (o.dir === 'h' ? k * size : 0), y = bx[1] + (o.dir === 'h' ? 0 : k * size) + size * 0.88;
          MN.svg('text', { 'class': 'st-big', x: x, y: y, 'font-size': size, 'font-family': CJK }, o.big).textContent = ch;
        });
      } else {
        if (o.enBox) bx = o.enBox;
        var t = MN.svg('text', { 'class': 'st-big', 'font-size': 100, 'font-family': SERIF }, o.big);
        t.textContent = word;
        var len = t.getComputedTextLength() || word.length * 70;
        var along = o.dir === 'h' ? bx[2] : bx[3], across = o.dir === 'h' ? bx[3] : bx[2];
        var s = Math.min(along / len * 100, across / 0.72);
        t.setAttribute('font-size', s.toFixed(1));
        if (o.dir === 'h') { t.setAttribute('x', bx[0]); t.setAttribute('y', (bx[1] + (bx[3] + s * 0.7) / 2).toFixed(1)); }
        else {   // 由上往下讀：轉 90°，字頂朝右
          var cx = bx[0] + bx[2] / 2;
          t.setAttribute('x', 0); t.setAttribute('y', 0);
          t.setAttribute('transform', 'translate(' + (cx - s * 0.35).toFixed(1) + ' ' + bx[1] + ') rotate(90)');
        }
      }
      o.small.textContent = lang === 'en' ? o.word.zh : o.word.en;
      o.small.setAttribute('font-family', lang === 'en' ? CJK : SERIF);
    });
  }

  function select(i, quiet) {
    i = (i + OPT.length) % OPT.length;
    if (i !== sel && !quiet) Sound.play('move');
    sel = i;
    OPT.forEach(function (o, k) {
      o.tint.classList.toggle('on', k === i);
      o.g.classList.toggle('on', k === i);
    });
    Object.keys(blades).forEach(function (k) { blades[k].classList.toggle('on', !!OPT[i].sides[k]); });
  }

  function activate(i) {
    if (!Show.is(ID)) return;
    select(i, true);
    var o = OPT[i];
    if (o.go === 'back') { goBack(); return; }
    Sound.play('select');
    if (!Settings.reducedMotion() && o.flash.animate) {
      o.flash.animate([{ opacity: 0 }, { opacity: 0.35 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    }
    MN.wait(160, function () { Show.go(o.go); });
  }

  MN.keys(ID, function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); select(sel + 1); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); select(sel - 1); }
    else if ((k === 'Enter' || k === ' ') && !e.repeat) { e.preventDefault(); activate(sel); }
  });
  Settings.on('lang', function () { drawWords(); });

  function enter() { drawWords(); select(sel, true); }
  // 字型（Bodoni 量英文字寬）載入後重排一次
  if (document.fonts && document.fonts.load) document.fonts.load('900 100px "Bodoni Moda"').then(function () { if (Show.current() === ID) drawWords(); });
  if (Show.current() === ID) enter();
})();
