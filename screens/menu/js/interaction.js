/* 互動（#menu-interaction）：三條直的（稍微斜）警示條把畫面切成四欄，每欄是一個角色（images/menu/ia-*.webp），最右邊再一條「返回」。
   （語言頁已經用了橫的紙條，這裡用直的。）
   警示條上重複印著設定和狀態，例如「動態效果：開」。點一下警示條就切換：字先打上馬賽克、換成「動態效果：關」再顯現。
   開的時候字是黃色、關的時候字是灰色，兩種都是清楚的字（馬賽克只在切換的那一下出現）。
   動態效果開著時警示條上的字會一直往同一個方向慢慢捲動（關掉就停住，警示條本身就是示範）。
   捲動用的是 <marquee>（放在 SVG 的 <foreignObject> 裡，跟著警示條一起斜、一起套馬賽克）。
   一般的 scroll 模式字跑完會空一段；這裡讓 marquee 量到的內容只有「一段字」寬，看得到的卻是一整條溢出的長字（見 seamless()），
   每一輪重來時剛好跳整數段，接縫看不出來，也不靠計時器，不會越跑越偏。
   鍵盤：← → 或 ↑ ↓ 選擇、Enter／空白鍵切換、Esc 返回設定。

   動態效果 → Settings.motion（轉場、提示動畫、火花……；系統設定減少動態時預設關）
   操作提示 → Settings.hints
   常駐顯示 → Settings.pinned（偏振片的把手、Cut-in 的白線一直顯示，不淡出）

   全部用 SVG 在這裡畫（設計座標 1672×941）。 */
(function () {
  var ID = 'menu-interaction';
  var W = 1672, H = 941;
  var IMG = 'images/menu/ia-';
  var SANS = '"Noto Sans TC", "Microsoft JhengHei", "Yu Gothic", "Meiryo", sans-serif';
  var ON = '#ffd23c', GRAY = '#8b8792';       // 開 = 黃色（警示條的顏色），關 = 灰色
  var PX_PEAK = 16;                            // 切換到一半時馬賽克格子的大小（停下來的字不打馬賽克：斜的格子會糊）
  var MQ_AMOUNT = 2, MQ_DELAY = 55;            // <marquee> 每 55ms 移 2px ≈ 36 px / 秒（scrolldelay < 60 要加 truespeed）

  // 警示條：cx 是在畫面正中間高度的 x、rot 是角度（90 = 正直，字由上往下讀）、h 是寬度（粗細）
  var TAPES = [
    { key: 'motion', cx: 400, rot: 84, h: 72, label: { zh: '動態效果', ja: 'アニメーション', en: 'MOTION' } },
    { key: 'hints', cx: 790, rot: 95, h: 72, label: { zh: '操作提示', ja: '操作ヒント', en: 'HINTS' } },
    { key: 'pinned', cx: 1180, rot: 85, h: 72, label: { zh: '常駐顯示', ja: '常時表示', en: 'ALWAYS SHOW' } },
    { go: 'back', cx: W - 33, rot: 90, h: 66, label: { zh: '返回', ja: '戻る', en: 'BACK' } }
  ];
  var STATE = { on: { zh: '開', ja: 'オン', en: 'ON' }, off: { zh: '關', ja: 'オフ', en: 'OFF' } };
  // 角色：裁好的圖的大小、那一欄的底色（圖是透明背景，底色加網點從角色四周透出來）、表情的中心（兩眼和嘴的中間）、臉的高度 fh（額頭到下巴）。
  // 座標都以「從原圖裁出來、還沒放大」的圖計（build_assets.py 的 IA_CROPS）：網頁用的圖放大幾倍都可以，只看長寬比
  var CHARS = {
    nefer: { size: [290, 500], bg: '#24574a', face: [128, 265], fh: 140 },
    furina: { size: [460, 740], bg: '#2f3d73', face: [232, 281], fh: 225 },
    ayaka: { size: [580, 980], bg: '#93506a', face: [290, 540], fh: 350 },
    mavuika: { size: [320, 450], bg: '#3a2c44', face: [157, 178], fh: 120 }
  };
  // 排法：FACE 是臉的高度佔畫面高度的比例（不超過 1/2）；COLS 是四欄由左到右 [角色, 表情中心放在畫面的哪個高度, 往右挪多少, 這一位再縮小多少倍]（後兩個可省略）。
  // 表情中心的 x 放在這一欄在那個高度的正中間（欄是梯形，上下寬度不一樣）；圖還是蓋滿整欄（位置限制在不露出圖邊的範圍）。
  // 臉佔 0.42 時四位的眼睛和嘴都放得進欄裡（試過 1/2：臉比欄寬，一定有眼睛被警示條切到）。
  // 欄的上下寬度不一樣，所以臉一高一低：第二、四欄上面寬（臉放高），第一、三欄下面寬（臉放低）；
  // 瑪薇卡的臉在原圖的上緣，只能放高，所以排在最右欄
  var FACE = 0.42;
  var COLS = [['nefer', 520], ['furina', 330, 0, 0.92], ['ayaka', 530], ['mavuika', 370]];

  var sec = MN.screen(ID, { enter: enter, leave: leave });
  var svg = sec.querySelector('svg');
  var sel = -1;
  var back = MN.back(sec, 'menu-settings');

  function lineX(t, y) { return t.cx + (y - H / 2) / Math.tan(t.rot * Math.PI / 180); }   // 警示條中線在高度 y 的 x
  function tf(t) { return 'translate(' + t.cx + ',' + (H / 2) + ') rotate(' + t.rot + ')'; }

  var defs = MN.svg('defs', {}, svg);
  var dots = MN.svg('pattern', { id: 'ia-dots', width: 16, height: 16, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(20)' }, defs);
  MN.svg('circle', { cx: 8, cy: 8, r: 3.2, fill: '#fff', 'fill-opacity': '.13' }, dots);
  var sh = MN.svg('filter', { id: 'ia-shadow', x: '-5%', y: '-60%', width: '110%', height: '220%', 'color-interpolation-filters': 'sRGB' }, defs);
  MN.svg('feDropShadow', { dx: 0, dy: 6, stdDeviation: 8, 'flood-color': '#000', 'flood-opacity': '.6' }, sh);

  // ---------- 四欄角色（最後一欄一直延伸到畫面右邊，返回那條蓋在上面） ----------
  var NCOL = TAPES.length;
  var cols = [];
  for (var ci = 0; ci < NCOL; ci++) {
    (function (i) {
      var left = i === 0 ? null : TAPES[i - 1], right = i === NCOL - 1 ? null : TAPES[i];
      var y0 = -40, y1 = H + 40;
      var pts = [
        [left ? lineX(left, y0) : -40, y0], [right ? lineX(right, y0) : W + 40, y0],
        [right ? lineX(right, y1) : W + 40, y1], [left ? lineX(left, y1) : -40, y1]
      ];
      var cp = MN.svg('clipPath', { id: 'ia-p' + i }, defs);
      MN.svg('polygon', { points: MN.pts(pts) }, cp);
      var g = MN.svg('g', { 'clip-path': 'url(#ia-p' + i + ')' }, svg);
      var xs = pts.map(function (q) { return q[0]; });
      cols.push({
        left: left, edge: TAPES[i],                                   // edge：右邊那條（最後一欄是返回那條，右邊的窄條不算）
        x0: Math.max(0, Math.min.apply(null, xs)), x1: Math.min(W, Math.max.apply(null, xs)),
        bg: MN.svg('rect', { x: 0, y: 0, width: W, height: H }, g),
        dots: MN.svg('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#ia-dots)' }, g),
        img: MN.svg('image', {}, g)
      });
    })(ci);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  COLS.forEach(function (c, i) {
    var col = cols[i], p = CHARS[c[0]], to = c[1];
    // 這一欄在高度 to 看得到的範圍（警示條的邊到邊），表情中心放在正中間
    var xa = col.left ? lineX(col.left, to) + col.left.h / 2 : 0, xb = lineX(col.edge, to) - col.edge.h / 2;
    var k = Math.max(FACE * (c[3] || 1) * H / p.fh, H / p.size[1]);   // 臉佔畫面的比例 → 放大倍數；至少要蓋滿整個高度
    var iw = p.size[0] * k, ih = p.size[1] * k;
    col.bg.setAttribute('fill', p.bg);
    col.img.setAttribute('href', IMG + c[0] + '.webp');
    col.img.setAttribute('width', iw); col.img.setAttribute('height', ih);
    col.img.setAttribute('preserveAspectRatio', 'xMidYMid slice');      // 放大過的圖長寬比差一兩 px 也照樣填滿
    col.img.setAttribute('x', clamp((xa + xb) / 2 + (c[2] || 0) - p.face[0] * k, col.x1 - iw, col.x0));
    col.img.setAttribute('y', clamp(to - p.face[1] * k, H - ih, 0));
  });

  // ---------- 馬賽克濾鏡（每條一個，格子大小可以動） ----------
  // 在每個 B×B 的格子裡取一個點的顏色，再膨脹成整格（SVG 濾鏡，套在警示條的本地座標上，所以格子跟著警示條斜）
  function mosaicFilter(i) {
    var X = -1300, Y = -60;
    var f = MN.svg('filter', { id: 'ia-px' + i, filterUnits: 'userSpaceOnUse', x: X, y: Y, width: 2600, height: 120, 'color-interpolation-filters': 'sRGB' }, defs);
    var fl = MN.svg('feFlood', { 'flood-color': '#000' }, f);
    var cm = MN.svg('feComposite', { x: X, y: Y }, f);
    MN.svg('feTile', { result: 'a' }, f);
    MN.svg('feComposite', { 'in': 'SourceGraphic', in2: 'a', operator: 'in' }, f);
    var mo = MN.svg('feMorphology', { operator: 'dilate' }, f);
    return function (b) {
      fl.setAttribute('x', X + b / 2); fl.setAttribute('y', Y + b / 2);
      fl.setAttribute('width', Math.max(1, b / 5)); fl.setAttribute('height', Math.max(1, b / 5));
      cm.setAttribute('width', b); cm.setAttribute('height', b);
      mo.setAttribute('radius', b / 2);
    };
  }

  // ---------- 警示條 ----------
  var tapes = TAPES.map(function (t, i) {
    var g = MN.svg('g', { 'class': 'ia-tape' + (t.go ? ' ia-back' : ''), transform: tf(t) }, svg);
    var lift = MN.svg('g', { 'class': 'ia-lift' }, g);
    MN.svg('rect', { 'class': 'ia-band', x: -1300, y: -t.h / 2, width: 2600, height: t.h, filter: 'url(#ia-shadow)' }, lift);
    MN.svg('rect', { 'class': 'ia-rule', x: -1300, y: -t.h / 2 + 6, width: 2600, height: 2 }, lift);
    MN.svg('rect', { 'class': 'ia-rule', x: -1300, y: t.h / 2 - 8, width: 2600, height: 2 }, lift);
    var roll = MN.svg('g', {}, lift);
    // 字：<foreignObject> 裡放一個 <marquee>（警示條本地座標 -1300 … 1300），相鄰兩條往相反方向
    var fo = MN.svg('foreignObject', { x: -1300, y: -t.h / 2, width: 2600, height: t.h }, roll);
    var css = 'font-family:' + SANS + ';font-size:' + Math.round(t.h * 0.56) + 'px;line-height:' + t.h + 'px;height:' + t.h + 'px;';
    var mq = document.createElement('marquee');
    mq.className = 'ia-text';
    mq.setAttribute('behavior', 'scroll');
    mq.setAttribute('direction', i % 2 ? 'right' : 'left');
    mq.setAttribute('scrollamount', MQ_AMOUNT);
    mq.setAttribute('scrolldelay', MQ_DELAY);
    mq.setAttribute('truespeed', '');
    mq.style.cssText = css + 'display:block;width:2600px;';     // 寬度在 seamless() 改成整數段
    var ruler = document.createElement('span');                       // 量一段字的長度用（看不見）
    ruler.className = 'ia-text ia-ruler';
    ruler.style.cssText = css;
    fo.appendChild(ruler);
    fo.appendChild(mq);
    var o = { t: t, g: g, roll: roll, text: mq, ruler: ruler, key: '', run: true, px: 0, setPx: null, anim: null };   // marquee 一放進頁面就會自己開始跑
    if (!t.go) {
      o.setPx = mosaicFilter(i);
      roll.setAttribute('filter', 'url(#ia-px' + i + ')');
    }
    g.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') select(i, true); });
    g.addEventListener('pointerleave', function () { if (sel === i) { sel = -1; render(); } });
    g.addEventListener('click', function () { activate(i); });
    return o;
  });

  function on(o) { return !!Settings.get(o.t.key); }
  function words(o, v) {
    var L = Settings.get('lang');
    var lab = o.t.label[L] || o.t.label.zh;
    if (o.t.go) return lab;
    var st = (v ? STATE.on : STATE.off)[L] || (v ? STATE.on : STATE.off).zh;
    return lab + (L === 'en' ? ': ' : '：') + st;
  }
  // 無縫單向捲動：marquee 的寬度 W 是整數段（比 foreignObject 的 2600 寬，超出的被裁掉），
  // 它量到的內容只有一段寬 u（box），看得到的 strip 從 -W 鋪到 W + u。marquee 每輪從 W 走到 -u 再跳回去，
  // 跳的距離 W + u 剛好是整數段，字的位置看起來一模一樣，所以沒有接縫、也沒有空白。
  function seamless(o, unit, u) {
    var k = Math.ceil(2600 / u), W = k * u, s = '';
    for (var n = 0; n < 2 * k + 3; n++) s += unit;
    // 換一個新的 marquee：正在跑的那一輪還記著舊的寬度，跑完那一輪會跳一下；新的從頭開始就沒事（字剛換掉，從頭開始看不出來）
    var mq = o.text.cloneNode(false);
    mq.style.width = W + 'px';
    var box = document.createElement('span');
    box.style.cssText = 'display:inline-block;width:' + u + 'px;';
    var strip = document.createElement('span');
    strip.style.cssText = 'position:relative;left:' + (-W) + 'px;';
    strip.textContent = s;
    box.appendChild(strip);
    mq.appendChild(box);
    o.text.replaceWith(mq);
    o.text = mq;
    if (!o.run) mq.stop();                                       // 放進頁面就會自己跑，停著的就馬上停
  }
  // 重寫一條的字。一段的寬度量 20 段再平均（offsetWidth 是整數，量一段的誤差每輪會累積成看得到的跳動）。
  // 字和寬度都沒變就不動它；這個畫面還沒顯示時量不到，等進來時再做
  function fill(o, v) {
    var unit = words(o, v) + '　·　', s = '';
    for (var n = 0; n < 20; n++) s += unit;
    o.ruler.textContent = s;
    var u = o.ruler.offsetWidth / 20, key = unit + '|' + u;
    if (u > 0 && key !== o.key) { o.key = key; seamless(o, unit, u); }
    o.text.style.color = o.t.go ? '#f2eef6' : (v ? ON : GRAY);
  }
  function setPx(o, b) {
    o.px = b;
    if (!o.setPx) return;
    if (b <= 1.5) { o.roll.removeAttribute('filter'); return; }
    o.roll.setAttribute('filter', 'url(#ia-px' + TAPES.indexOf(o.t) + ')');
    o.setPx(b);
  }

  function render() {
    tapes.forEach(function (o, i) {
      o.g.classList.toggle('sel', i === sel);
      if (o.anim) return;
      var v = o.t.go ? true : on(o);
      fill(o, v);
      setPx(o, 0);
    });
  }

  function select(i, quiet) {
    if (i !== sel && !quiet) Sound.play('move');
    sel = i;
    render();
  }

  // 切換：馬賽克變粗 → 換字 → 變細到沒有。減少動態時直接換
  function activate(i) {
    if (!Show.is(ID)) return;
    var o = tapes[i];
    if (o.t.go) { back(); return; }
    var v = !on(o);
    Sound.play(v ? 'on' : 'off');
    Settings.set(o.t.key, v);
    if (Settings.reducedMotion()) { o.anim = null; render(); return; }
    var from = o.px, t0 = performance.now(), D1 = 140, D2 = 220, swapped = false;
    o.anim = function (now) {
      var t = now - t0;
      if (t < D1) { setPx(o, from + (PX_PEAK - from) * (t / D1)); return true; }
      if (!swapped) { swapped = true; fill(o, v); }
      var u = Math.min(1, (t - D1) / D2);
      setPx(o, PX_PEAK * Math.pow(1 - u, 2));
      return u < 1;
    };
    kick();
  }

  // ---------- 捲動交給 <marquee>：在這個畫面、而且動態效果開著才跑 ----------
  function scroll() {
    var go = Show.current() === ID && !Settings.reducedMotion();
    tapes.forEach(function (o) { run(o, go); });
  }
  // 跑著的時候再呼叫 start() 會讓 marquee 從頭開始（看得到一跳），所以記住現在是不是在跑
  function run(o, go) {
    if (go === o.run) return;
    o.run = go;
    if (go) o.text.start(); else o.text.stop();
  }

  // ---------- 每一幀：只剩切換時的馬賽克動畫，跑完就停 ----------
  var running = false;
  function frame(now) {
    var busy = false;
    tapes.forEach(function (o) {
      if (o.anim) { if (o.anim(now)) busy = true; else { o.anim = null; render(); } }
    });
    running = busy && Show.current() === ID;
    if (running) requestAnimationFrame(frame);
  }
  function kick() { if (!running && Show.current() === ID) { running = true; requestAnimationFrame(frame); } }

  MN.keys(ID, function (e) {
    var n = tapes.length;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); select(sel < 0 ? n - 1 : (sel - 1 + n) % n); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); select(sel < 0 ? 0 : (sel + 1) % n); }
    else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && sel >= 0) { e.preventDefault(); activate(sel); }
  });
  ['motion', 'hints', 'pinned', 'lang'].forEach(function (k) { Settings.on(k, render); });
  Settings.on('motion', scroll);

  function enter() { render(); scroll(); }
  function leave() { running = false; tapes.forEach(function (o) { run(o, false); }); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);   // 字型載入後重新量長度
  render();
  scroll();
  if (Show.current() === ID) enter();
})();
