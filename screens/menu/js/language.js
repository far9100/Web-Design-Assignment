/* 語言（#menu-language）：一張去背的圖（Cut-in 的遐蝶）上橫貼著四條撕過的紙條，由上到下是「中文」「日本語」「English」「返回」。
   紙條像濾鏡：紙條蓋住的地方，底下的圖換成另一種畫風（images/cutin/ 現成的畫風層）；紙條外面是原圖。
   紙條上印著字：沒選的語言半透明，目前的語言不透明、紙條底下露出一條粉紅紙邊；滑鼠移上去的那條字變深一點。
   點語言的紙條或用 ↑ ↓ 換語言（馬上套用到整個專案）；點「返回」或按 Esc 回到設定。
   紙條、字全部用 SVG 在這裡畫（設計座標 1672×941）。 */
(function () {
  var ID = 'menu-language';
  var W = 1672, H = 941;
  var IMG = 'images/cutin/castorice-';
  var CJK = '"Noto Serif TC", "Source Han Serif TC", "Source Han Serif", "Yu Mincho", "PMingLiU", serif';
  var SERIF = '"Bodoni Moda", "Bodoni MT", "Didot", serif';
  // 四條紙條都橫過整個畫面（x0、x1 是本地座標，中心在舞台正中），由上到下：中文、日本語、English、返回
  var STRIPS = [
    { lang: 'zh', word: '中文', style: 'line',
      cy: 140, h: 164, rot: -3, x0: -1000, x1: 1000, tx: 120, ty: 50, size: 136, font: CJK, ls: 34 },
    { lang: 'ja', word: '日本語', style: 'riso',
      cy: 360, h: 164, rot: 2, x0: -1000, x1: 1000, tx: 60, ty: 50, size: 132, font: CJK, ls: 14 },
    { lang: 'en', word: 'English', style: 'poster',
      cy: 580, h: 164, rot: -2.4, x0: -1000, x1: 1000, tx: 110, ty: 30, size: 146, font: SERIF, ls: 0 },
    { go: 'back', word: { zh: '返回', ja: '戻る', en: 'BACK' }, style: 'gray',
      cy: 800, h: 164, rot: 1.6, x0: -1000, x1: 1000, tx: 80, ty: 42, size: 112, ls: 20, font: SERIF.replace(', serif', ', ') + CJK }
  ];
  var LANGS = STRIPS.filter(function (s) { return s.lang; }).map(function (s) { return s.lang; });

  var sec = MN.screen(ID, { enter: render });
  var svg = sec.querySelector('svg');
  var hover = -1;
  var back = MN.back(sec, 'menu-settings');

  // 固定的亂數（每次打開撕邊都一樣）
  var seed = 11;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  // 撕過的紙條：本地座標，上下邊每 12–20 px 抖一下；沒伸出舞台的那一端也撕過
  function tornPath(s) {
    var h = s.h, pts = [], x, y;
    for (x = s.x0; x <= s.x1; x += 12 + rnd() * 8) pts.push([x, -h / 2 + (rnd() - 0.5) * 5 + (rnd() < 0.08 ? (rnd() - 0.3) * 9 : 0)]);
    if (s.x1 < 900) for (y = -h / 2 + 14; y < h / 2; y += 12 + rnd() * 8) pts.push([s.x1 + (rnd() - 0.5) * 10, y]);
    for (x = s.x1; x >= s.x0; x -= 12 + rnd() * 8) pts.push([x, h / 2 + (rnd() - 0.5) * 5 + (rnd() < 0.08 ? (rnd() - 0.7) * 9 : 0)]);
    return 'M' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('L') + 'Z';
  }

  var defs = MN.svg('defs', {}, svg);
  var f = MN.svg('filter', { id: 'lg-shadow', x: '-5%', y: '-40%', width: '110%', height: '180%', 'color-interpolation-filters': 'sRGB' }, defs);
  MN.svg('feDropShadow', { dx: '0', dy: '8', stdDeviation: '10', 'flood-color': '#000', 'flood-opacity': '.7' }, f);

  // 最底下：原圖
  MN.svg('image', { 'class': 'lg-base', href: IMG + 'full.webp', x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'xMidYMid slice' }, svg);

  var groups = STRIPS.map(function (s, i) {
    var tf = 'translate(' + (W / 2) + ',' + s.cy + ') rotate(' + s.rot + ')';
    var d = tornPath(s);
    var clip = MN.svg('clipPath', { id: 'lg-c' + i }, defs);
    MN.svg('path', { d: d, transform: tf }, clip);

    var g = MN.svg('g', { 'class': 'lg-strip' + (s.go ? ' lg-back' : ''), 'data-i': i }, svg);
    MN.svg('path', { 'class': 'lg-tape', d: d, transform: tf + ' translate(0,9)' }, g);         // 目前的語言：底下露出一條粉紅紙邊
    MN.svg('path', { 'class': 'lg-shade', d: d, transform: tf, filter: 'url(#lg-shadow)' }, g);  // 紙條投在圖上的影子
    var win = MN.svg('g', { 'clip-path': 'url(#lg-c' + i + ')' }, g);                           // 紙條蓋住的地方換成另一種畫風
    MN.svg('rect', { x: 0, y: 0, width: W, height: H, 'class': 'lg-under' }, win);
    MN.svg('image', { href: IMG + s.style + '.webp', x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'xMidYMid slice' }, win);
    MN.svg('path', { 'class': 'lg-edge', d: d, transform: tf }, g);                              // 撕邊露出的白色紙纖維

    var t = MN.svg('text', {
      'class': 'lg-word', transform: tf, x: s.tx, y: s.ty, 'text-anchor': 'middle',
      'font-family': s.font || SERIF, 'font-weight': 900, 'font-size': s.size, 'letter-spacing': s.ls
    }, g);
    if (typeof s.word === 'string') t.textContent = s.word;

    g.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') { hover = i; render(); } });
    g.addEventListener('pointerleave', function () { if (hover === i) { hover = -1; render(); } });
    g.addEventListener('click', function () { if (s.go) back(); else choose(LANGS.indexOf(s.lang)); });
    return { g: g, t: t, s: s };
  });

  function choose(i) {
    if (!Show.is(ID)) return;
    var l = LANGS[(i + LANGS.length) % LANGS.length];
    if (l === Settings.get('lang')) return;
    Sound.play('select');
    Settings.set('lang', l);
  }

  function render() {
    var lang = Settings.get('lang');
    groups.forEach(function (o, i) {
      var on = o.s.lang === lang;
      if (on && svg.lastChild !== o.g) svg.appendChild(o.g);   // 目前的語言疊在最上面，粉紅紙邊才不會被隔壁蓋住
      o.g.classList.toggle('on', on);
      o.g.classList.toggle('hover', i === hover && !on);
      if (typeof o.s.word !== 'string') o.t.textContent = o.s.word[lang] || o.s.word.zh;
    });
  }
  Settings.on('lang', render);

  MN.keys(ID, function (e) {
    var cur = LANGS.indexOf(Settings.get('lang'));
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); choose(cur - 1); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); choose(cur + 1); }
  });

  render();
})();
