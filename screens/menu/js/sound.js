/* 聲音（#menu-sound）：背景音樂和音量。
   通往遠處角色的金色台階，每一階的地板上平躺著一個地名：由近到遠、照遊戲裡開放的順序，蒙德、璃月、稻妻、須彌、楓丹、納塔、挪德卡萊，
   最近的那一階是返回（走下台階 = 回設定）。點台階就把背景音樂換成那個地區的曲子（js/bgm.js，全站都聽得到），再點一次正在放的那首就停。
   背景是純深色，上面疊一張去背的圖（角色和她身後的光帶，images/menu/sound-ribbons.webp）。
   音量（Settings 的 volume，0 … 6）只決定台階的亮度：音量 0 台階暗到只剩前緣一條線，越大聲越亮（CSS 變數 --lv，0 … 1）；光帶、角色和字不跟著變。
   改音量時響一聲鈴（音越高越大聲）。
   字平常平躺在台階上；滑鼠移到某一階（或用 ← → 選到）時，那一階的字以前緣為軸立起來，移開就躺回去。
   正在放的那個地區的字一直立著，直到選了別的地區。
   操作：點台階換曲；在畫面空的地方上下拖、滾滾輪、↑ ↓ 調音量（Home 靜音、End 最大、M 靜音／恢復）；
         ← → 在台階之間移動、Enter／空白鍵確定；Esc、Backspace 回設定。

   台階的位置和畫法沿用使用者給的原型（dev/src/sound-stairs.zip）：台階是真正的 3D 長方形，用針孔相機投影到畫面上（幾何在 sound-stairs.js）；
   每一片是半透明的暖金色面（前緣亮、往後變淡）、面下一團柔光、前緣和左端一條極細的亮線。
   這些金色台階是**預先渲染好的圖片**（images/menu/stairs/plank-N.webp，由 dev/render_stairs.py 產生），不是即時畫的 SVG：
   原本的 SVG 有兩種高斯模糊、遮罩、混色和一道一直在移動的反光，反光每動一格、音量每改一次都要整片重畫，內顯上只有 30 fps 左右。
   現在音量只改圖片的不透明度、反光是一塊裁成台階形狀的漸層在平移，都由 GPU 合成，不用重畫。
   SVG 只留下點擊範圍、前緣的細線、選定時的閃光和火花。
   地名是寫在台階地板上的：每一階另外有一個 HTML 長方形（台階真實的長寬比，寫著地名），用 CSS matrix3d 貼到那一階投影出來的四邊形上，
   所以近的字大、遠的字小，越遠越扁。相機幾乎是平視的，最遠幾階在畫面上只有幾 px 高，躺著的字小到讀不出來——這是照著畫面的透視，美術優先；
   立起來的字是同一個長方形在 3D 裡繞著台階的前緣轉 90°（重新投影、重算 matrix3d），正對著觀眾，遠的也讀得到。 */
(function () {
  var ID = 'menu-sound';
  var STAIR = SoundStairs.STAIR, project = SoundStairs.project;
  var N = Settings.VOLUME_MAX;

  // 台階上的字：第 0 階是返回，第 1–7 階是七個地區（id 要和 HTML 裡 <audio class="bgm"> 的 data-region 一樣）
  var ITEMS = [
    { back: true,        en: 'BACK',      sub: { zh: '返回',     ja: '戻る',           en: '' } },
    { id: 'mondstadt',   en: 'MONDSTADT', sub: { zh: '蒙德',     ja: 'モンド',         en: '' } },
    { id: 'liyue',       en: 'LIYUE',     sub: { zh: '璃月',     ja: '璃月',           en: '' } },
    { id: 'inazuma',     en: 'INAZUMA',   sub: { zh: '稻妻',     ja: '稲妻',           en: '' } },
    { id: 'sumeru',      en: 'SUMERU',    sub: { zh: '須彌',     ja: 'スメール',       en: '' } },
    { id: 'fontaine',    en: 'FONTAINE',  sub: { zh: '楓丹',     ja: 'フォンテーヌ',   en: '' } },
    { id: 'natlan',      en: 'NATLAN',    sub: { zh: '納塔',     ja: 'ナタ',           en: '' } },
    { id: 'nodkrai',     en: 'NOD-KRAI',  sub: { zh: '挪德卡萊', ja: 'ナド・クライ',   en: '' } }
  ];
  var MISSING = { zh: '未放音樂', ja: '音楽なし', en: 'no music file' };
  var BW = 1000, BH = BW * STAIR.D / STAIR.W;   // 每一階寫字的 HTML 長方形（px，貼上去之前；和台階一樣的長寬比）
  var FS = BH * 0.62, FS_SUB = BH * 0.34;       // 地名、小字的字級（之後由 matrix3d 縮放）
  var FILL = 0.74;                              // 字沿著台階的深度拉長到佔台階深度的多少（像馬路上的字，斜著看才不會太扁）
  var X_MIN = 70;                               // 最近那一階的左端在畫面外：字從 x = 70 開始寫

  // 單位正方形 → 四邊形 q（左上、右上、右下、左下）的投影變換（Heckbert 的公式）
  function homography(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    return { a: x1 - x0 + g * x1, b: x3 - x0 + h * x3, c: x0, d: y1 - y0 + g * y1, e: y3 - y0 + h * y3, f: y0, g: g, h: h };
  }
  function mapPt(H, s, t) { var w = H.g * s + H.h * t + 1; return [(H.a * s + H.b * t + H.c) / w, (H.d * s + H.e * t + H.f) / w]; }
  function matrix3d(H, w, h) {
    var m = [H.a / w, H.d / w, 0, H.g / w, H.b / h, H.e / h, 0, H.h / h, 0, 0, 1, 0, H.c, H.f, 0, 1];
    return 'matrix3d(' + m.map(function (v) { return +v.toFixed(8); }).join(',') + ')';
  }

  var sec = MN.screen(ID, { enter: enter, leave: leave });
  var stage = sec.querySelector('.mn-stage'), floor = sec.querySelector('.vo-floor'), svg = sec.querySelector('svg');
  var el = MN.svg, pts = MN.pts;
  var back = MN.back(sec, 'menu-settings');

  var stairsG = el('g', {}, svg), sparksG = el('g', {}, svg);
  var planks = sec.querySelector('.vo-planks');

  /* 一階金色台階（預先渲染的圖）：放在 SoundStairs.box() 的位置。反光：一塊斜斜的亮帶在台階的面裡從左掃到右（6 秒一次），
     用 clip-path 裁成台階的形狀、CSS 動畫平移（GPU 合成）；減少動態效果時不掃。 */
  function plank(p, i) {
    var b = SoundStairs.box(p), d = document.createElement('div'), img = document.createElement('img'), sh = document.createElement('div'), band = document.createElement('i');
    d.className = 'vo-plank';
    d.style.cssText = 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px';
    img.src = 'images/menu/stairs/plank-' + i + '.webp'; img.alt = ''; img.decoding = 'async';
    sh.className = 'vo-sheen';
    var q = [p.FL, p.FR, p.BR, p.BL].map(function (c) { return [c[0] - b.x, c[1] - b.y]; });
    sh.style.clipPath = 'polygon(' + q.map(function (c) { return c[0].toFixed(1) + 'px ' + c[1].toFixed(1) + 'px'; }).join(',') + ')';
    var x0 = Math.min(q[0][0], q[3][0]), x1 = Math.max(q[1][0], q[2][0]);
    band.style.left = x0.toFixed(1) + 'px'; band.style.width = (x1 - x0).toFixed(1) + 'px';
    sh.appendChild(band); d.appendChild(img); d.appendChild(sh);
    planks.insertBefore(d, planks.firstChild);    // 遠的在下、近的在上
    return d;
  }

  // ---- 每一階：台階的圖 ＋ SVG（點擊範圍、前緣、閃光）＋ 平躺在上面的字（HTML，matrix3d）。由遠畫到近，近的蓋在遠的上面 ----
  var TREADS = SoundStairs.treads(ITEMS.length);
  var items = [];
  for (var n = ITEMS.length - 1; n >= 0; n--) (function (i) {
    var it = ITEMS[i], p = TREADS[i], depth = i / (ITEMS.length - 1);
    var g = el('g', { 'class': 'vo-step' + (it.back ? ' vo-back' : ''), role: it.back ? 'button' : 'radio', tabindex: -1 }, stairsG);
    var pl = plank(p, i);
    var flash = el('polygon', { 'class': 'vo-flash', points: pts([p.FL, p.FR, p.BR, p.BL]), fill: '#fff8ea', style: 'mix-blend-mode:screen' }, g);   // 選定時閃一下
    el('line', { 'class': 'vo-ghost', x1: p.FL[0], y1: p.FL[1], x2: p.FR[0], y2: p.FR[1] }, g);                                              // 台階暗的時候也看得到前緣
    var pad = 8 + 10 * depth;                   // 點擊範圍：整個面再往外放大一點，遠處的細台階才點得到
    el('polygon', { 'class': 'vo-hit', points: pts([[p.BL[0] - pad, p.BL[1] - pad], [p.BR[0] + pad, p.BR[1] - pad], [p.FR[0] + pad, p.FR[1] + pad], [p.FL[0] - pad, p.FL[1] + pad]]), fill: 'transparent' }, g);
    g.addEventListener('pointerenter', function (ev) { if (ev.pointerType !== 'touch') select(i, true); });
    g.addEventListener('click', function () { activate(i); });

    // 字：長方形的下緣貼台階的前緣，上緣平躺時貼後緣（從觀眾這邊讀）、立起來時在前緣的正上方；從看得到的左端開始寫
    var H = homography([p.BL, p.BR, p.FR, p.FL]);
    var t0 = Math.max(0.04, (X_MIN - p.FL[0]) / (p.FR[0] - p.FL[0]));
    var box = document.createElement('div'), line = document.createElement('span'), en = document.createElement('span'), sub = document.createElement('span');
    box.className = 'vo-text' + (it.back ? ' vo-back' : '');
    line.className = 'vo-line'; en.className = 'vo-name'; sub.className = 'vo-sub';
    box.style.width = BW + 'px'; box.style.height = BH + 'px'; box.style.paddingLeft = (t0 * BW).toFixed(1) + 'px';
    box.style.transform = matrix3d(H, BW, BH);
    en.textContent = it.en;
    line.appendChild(en); line.appendChild(sub); box.appendChild(line); floor.appendChild(box);
    var deep = (Math.hypot(p.BL[0] - p.FL[0], p.BL[1] - p.FL[1]) + Math.hypot(p.BR[0] - p.FR[0], p.BR[1] - p.FR[1])) / 2;   // 這一階在畫面上有多深（px）
    g.addEventListener('pointerleave', function () { if (sel === i) { sel = -1; render(); } });
    items[i] = { it: it, g: g, pl: pl, box: box, subText: null, line: line, en: en, sub: sub, flash: flash, H: H, t0: t0, p: p, up: 0, fs: FS, sy: 1, stroke: 0,
                 room: BW * (1 - t0 - (p.fadeR ? 0.2 : 0.04)), sv: deep / BH, w: Math.hypot(p.FR[0] - p.FL[0], p.FR[1] - p.FL[1]) };
  })(n);

  /* 排字：一行太長（日文的小字、加上「未放音樂」）就縮小，塞進台階看得到的那一段——先縮小字（最小到 0.6 倍），還不夠再整行一起縮；
     然後（平躺時）沿著台階的深度拉長到佔深度的 FILL（最多 2.4 倍）；立起來的字不拉長。
     細的筆畫壓扁之後會不見（Bodoni 的橫線、斜線尤其細，所以地名改用 Georgia 粗體），再用同色的描邊把筆畫加粗一點，遠的台階加到畫面上大約 1 px。 */
  function fit(all) {
    items.forEach(function (o) {
      if (!all && !o.dirty) return;
      function size(kn, ks) { o.en.style.fontSize = FS * kn + 'px'; o.sub.style.fontSize = FS_SUB * ks + 'px'; o.sub.style.marginLeft = o.sub.textContent ? FS * 0.3 * kn + 'px' : '0'; }
      size(1, 1);
      var w = o.line.offsetWidth, k = 1;           // offsetWidth 不受 transform 影響；畫面還沒顯示時是 0，等進來再量
      if (!w) return;
      if (w > o.room) {
        var ks = Math.max(0.6, 1 - (w - o.room) / o.sub.offsetWidth);
        size(1, ks); w = o.line.offsetWidth;
        if (w > o.room) { k = o.room / w; size(k, ks * k); w = o.room; }
      }
      o.fs = FS * k;
      o.sy = Math.max(1, Math.min(2.4, FILL * BH / (o.fs * 0.7)));       // 大寫字高約 0.7 em
      o.stroke = Math.max(o.fs * 0.03, Math.min(o.fs * 0.07, 1.1 / (o.sy * o.sv) - o.fs * 0.03));
      o.end = Math.min(1, o.t0 + w / BW + 0.02);
      o.dirty = false;
      pose(o);
    });
  }

  /* 字的姿勢：o.up 0（平躺）… 1（立起來）。長方形的下緣固定在台階的前緣，上緣繞著前緣往上轉 up × 90°，
     四個角重新投影到畫面上，再算一次 matrix3d。拉長和描邊只給平躺的字用。
     立起來、躺回去都是直接換，不播動畫（逐格重算 matrix3d 會明顯卡頓）。 */
  function pose(o) {
    var e = o.up * o.up * (3 - 2 * o.up), a = e * Math.PI / 2, c = Math.cos(a) * STAIR.D, u = Math.sin(a) * STAIR.D, p = o.p;
    function top(q) { return project([q[0] + p.v[0] * c, q[1] + u, q[2] + p.v[2] * c]); }
    o.box.style.transform = matrix3d(homography([top(p.fl), top(p.fr), p.FR, p.FL]), BW, BH);
    o.line.style.transform = 'scaleY(' + (o.sy + (1 - o.sy) * e).toFixed(3) + ')';
    o.en.style.webkitTextStroke = (o.stroke * (1 - e)).toFixed(1) + 'px currentColor';
  }

  // 選定時：台階閃一下，從地板（字的範圍）冒出火花
  function ignite(o) {
    if (Settings.reducedMotion()) return;
    o.flash.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
    var sc = Math.max(0.3, o.w / items[1].w);    // 這一階在畫面上比蒙德那一階小多少
    for (var k = 0, n = 8 + Math.round(16 * sc); k < n; k++) {
      var p = mapPt(o.H, o.t0 + Math.random() * ((o.end || 0.8) - o.t0), 0.2 + 0.8 * Math.random());
      var dot = el('circle', { 'class': 'vo-spark', cx: p[0], cy: p[1], r: 1 + 2.5 * Math.random() * sc, fill: '#fff4dc' }, sparksG);
      var dy = -(20 + 60 * Math.random()) * sc, dx = (Math.random() - 0.5) * 30 * sc;
      dot.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: 0 }],
                  { duration: 700 + 600 * Math.random(), easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = (function (d) { return function () { d.remove(); }; })(dot);
    }
  }

  var sel = -1;
  // 音量：只改 CSS 變數 --lv（台階圖的不透明度跟著它，GPU 合成），不碰字
  function level() { sec.style.setProperty('--lv', (Settings.get('volume') / N).toFixed(3)); }
  // 狀態：哪一階選到、哪一首在放、哪一首沒有檔案；字的內容有變的那幾階才重新排（量寬度會強迫瀏覽器重排版）
  function render() {
    var bgm = Settings.get('bgm');
    items.forEach(function (o, i) {
      var on = !o.it.back && o.it.id === bgm, miss = !o.it.back && BGM.missing(o.it.id);
      [o.g, o.pl, o.box].forEach(function (e) {
        e.classList.toggle('on', on);
        e.classList.toggle('sel', i === sel);
        e.classList.toggle('missing', miss);
      });
      var up = on || i === sel ? 1 : 0;           // 選到的、正在放的：字立起來
      if (up !== o.up) { o.up = up; pose(o); }
      if (!o.it.back) o.g.setAttribute('aria-checked', on ? 'true' : 'false');
      var s = Settings.t(o.it.sub);
      if (miss) s = (s ? s + ' · ' : '') + Settings.t(MISSING);
      if (s !== o.subText) { o.subText = s; o.sub.textContent = s; o.dirty = true; o.g.setAttribute('aria-label', o.it.en + (s ? ' ' + s : '')); }
    });
    if (Show.current() === ID) fit(false);
  }
  function select(i, quiet) {
    if (i === sel) return;
    sel = i;
    if (!quiet) Sound.play('move');
    render();
  }
  function activate(i) {
    if (!Show.is(ID)) return;
    var o = items[i];
    select(i, true);
    if (o.it.back) { back(); return; }
    var stop = Settings.get('bgm') === o.it.id;
    Sound.play(stop ? 'off' : 'select');
    Settings.set('bgm', stop ? '' : o.it.id);     // 會觸發 render（下面的 on('bgm')）
    if (!stop) ignite(o);
  }

  // 音量
  var before = Math.ceil(N / 2);                  // M 靜音之前的音量
  function setVol(v) {
    v = Math.max(0, Math.min(N, v));
    if (v === Settings.get('volume')) return;
    if (v === 0) before = Settings.get('volume');
    Settings.set('volume', v);
    Sound.chime(Math.max(0, v - 1));
  }
  // 在空的地方上下拖：往上拖 = 大聲，每 DRAG px 一階（滑鼠、觸控都可以）
  var DRAG = 44, drag = null;
  stage.addEventListener('pointerdown', function (e) {
    if (!Show.is(ID) || (e.target.closest && e.target.closest('.vo-step'))) return;
    drag = { id: e.pointerId, y: Show.point(e).y, v: Settings.get('volume') };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var v = Show.viewport(), k = Math.max(v.w / 1672, v.h / 941);   // 舞台放大了幾倍（和 MN.fit 一樣）
    setVol(drag.v + Math.round((drag.y - Show.point(e).y) / (DRAG * k)));
  });
  function endDrag(e) { if (drag && e.pointerId === drag.id) drag = null; }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  MN.keys(ID, function (e) {
    var lv = Settings.get('volume'), k = e.key;
    if (k === 'ArrowUp' || k === 'PageUp') { setVol(lv + 1); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'PageDown') { setVol(lv - 1); e.preventDefault(); }
    else if (k === 'Home') setVol(0);
    else if (k === 'End') setVol(N);
    else if (k === 'm' || k === 'M') setVol(lv ? 0 : before || Math.ceil(N / 2));
    else if (k === 'ArrowRight') { select(sel < 0 ? 1 : Math.min(items.length - 1, sel + 1)); e.preventDefault(); }
    else if (k === 'ArrowLeft') { select(sel < 0 ? 0 : Math.max(0, sel - 1)); e.preventDefault(); }
    else if ((k === 'Enter' || k === ' ') && !e.repeat) { e.preventDefault(); if (sel >= 0) activate(sel); }
  });
  var wheelAcc = 0;
  window.addEventListener('wheel', function (e) {
    if (!Show.is(ID)) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) > 60) { setVol(Settings.get('volume') + (wheelAcc < 0 ? 1 : -1)); wheelAcc = 0; }
  }, { passive: true });

  Settings.on('volume', level);
  Settings.on('bgm', render);
  Settings.on('lang', render);
  BGM.onState(render);
  function enter() { sel = -1; level(); render(); fit(true); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (Show.current() === ID) fit(true); });
  function leave() { drag = null; }
  level();
  render();
})();
