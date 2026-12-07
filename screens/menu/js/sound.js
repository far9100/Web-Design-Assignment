/* 聲音（#menu-sound）：音量。（背景音樂不能選：js/bgm.js 六首隨機輪流播。）

   背景是一位伸出五指、掌心朝向觀眾的角色（images/menu/sound-hand.webp）。音量調的是**解析度**：畫面從左下角像扇子一樣，
   音量越大，原解析度（清楚）的範圍從畫面下緣往上轉得越多；離清楚的範圍越遠，像素格子越大（4 → 8 → 14 → 24 px 一格），解析度一段一段降下去。
     音量 0：整張都是最粗的馬賽克（24 px 一格）；音量 10：整張原解析度。預設 5（一半）。
   畫法：五張圖疊起來，最下面是最粗的（sound-hand-px24.webp，整張都看得到），往上越來越細，最上面是原解析度。
   低解析度的圖是預先縮小好的小圖（build_assets.py --sound），用 image-rendering: pixelated 放大回舞台大小，所以是清楚的方格、不是模糊。
   每一張（最下面那張以外）用一個以左下角為中心的 conic-gradient 當遮罩（CSS mask），只在「清楚的角度 + 這一層的偏移」以下看得到；
   清楚的角度是 CSS 變數 --vo-a（用 @property 註冊成角度，所以可以直接用 transition 轉過去，不用每一格重算）。
   角色的掌心上寫著大大的「返回」（紅色，字形和排法和設定頁的大字一樣：明體、中日文一個字一格；滑鼠移上去變亮、發光），點了回設定。

   操作：點畫面上任何地方（返回以外）= 清楚的範圍轉到那裡（音量換算成最接近的一格）；按住拖可以連續調。
         ↑ → PageUp 大聲、↓ ← PageDown 小聲、Home 靜音、End 最大、M 靜音／恢復、滾輪；Esc、Backspace 回設定。

   座標都是設計座標（1672 × 941，和背景圖一樣大）。 */
(function () {
  var ID = 'menu-sound';
  var W = 1672, H = 941;
  var N = Settings.VOLUME_MAX;                 // 10
  // 由下往上疊的圖：src、這一層在清楚的角度往上多少度以內看得到（最下面那張整張都看得到）
  var STEP = 10, SOFT = 3;                     // 每降一段解析度隔幾度；每段的邊界柔和幾度
  var LAYERS = [
    { src: 'images/menu/sound-hand-px24.webp', px: true },
    { src: 'images/menu/sound-hand-px14.webp', px: true, o: 3 * STEP },
    { src: 'images/menu/sound-hand-px8.webp', px: true, o: 2 * STEP },
    { src: 'images/menu/sound-hand-px4.webp', px: true, o: STEP },
    { src: 'images/menu/sound-hand.webp', o: 0 }
  ];
  var A0 = -(3 * STEP + SOFT), A1 = 90 + SOFT; // 音量 0 時最細的那段也在下緣以下；音量最大時原解析度蓋過左緣
  var CJK = '"Noto Serif TC", "Source Han Serif TC", "Source Han Serif", "Yu Mincho", "PMingLiU", serif';   // 和設定頁的大字一樣
  var SERIF = '"Bodoni Moda", "Bodoni MT", "Didot", serif';
  var BACK = { box: [150, 575, 300, 150], word: { zh: '返回', ja: '戻る', en: 'BACK' } };   // 「返回」的框（在掌心上）：左、上、寬、高（中日文一個字一格，格子 = 高）

  // 音量 v → 清楚的角度（度，從左下角量，0 = 沿著下緣往右、90 = 沿著左緣往上）
  function angleOf(v) { return A0 + v * (A1 - A0) / N; }
  // 指標 → 音量：指標和左下角連線的角度，平均分成 0 … N
  function volAt(p) {
    var a = Math.atan2(H - p[1], p[0]) * 180 / Math.PI;
    return Math.max(0, Math.min(N, Math.round(a / 90 * N)));
  }

  var sec = MN.screen(ID, { enter: enter, leave: leave });
  var stage = sec.querySelector('.mn-stage'), svg = sec.querySelector('svg');
  var back = MN.back(sec, 'menu-settings');

  // ---- 疊圖 ----
  var layersBox = sec.querySelector('.vo-layers');
  LAYERS.forEach(function (L) {
    var img = document.createElement('img');
    img.src = L.src; img.alt = ''; img.decoding = 'async';
    img.className = 'vo-layer' + (L.px ? ' vo-px' : '') + (L.o != null ? ' vo-masked' : '');
    if (L.o != null) img.style.setProperty('--o', L.o + 'deg');
    layersBox.appendChild(img);
  });

  // ---- 返回：掌心上的大字（和設定頁一樣：中日文一個字一格，英文量字寬塞滿框）＋ 下面的小字 ----
  var backG = MN.svg('g', { 'class': 'vo-back' }, svg);
  var hit = MN.svg('rect', { 'class': 'vo-back-hit', x: BACK.box[0] - 20, y: BACK.box[1] - 15, width: BACK.box[2] + 40, height: BACK.box[3] + 70 }, backG);
  var bigG = MN.svg('g', {}, backG);
  var small = MN.svg('text', { 'class': 'vo-back-sub', 'text-anchor': 'middle', x: BACK.box[0] + BACK.box[2] / 2, y: BACK.box[1] + BACK.box[3] + 36 }, backG);
  function drawBack() {
    var lang = Settings.get('lang'), bx = BACK.box, word = BACK.word[lang] || BACK.word.zh;
    while (bigG.firstChild) bigG.removeChild(bigG.firstChild);
    if (lang !== 'en') {
      var size = bx[3];
      word.split('').forEach(function (ch, k) {
        MN.svg('text', { 'class': 'vo-big', x: bx[0] + k * size, y: bx[1] + size * 0.88, 'font-size': size, 'font-family': CJK }, bigG).textContent = ch;
      });
    } else {
      var t = MN.svg('text', { 'class': 'vo-big', 'font-size': 100, 'font-family': SERIF, x: bx[0] }, bigG);
      t.textContent = word;
      var len = t.getComputedTextLength() || word.length * 70, s = Math.min(bx[2] / len * 100, bx[3] / 0.72);
      t.setAttribute('font-size', s.toFixed(1));
      t.setAttribute('y', (bx[1] + (bx[3] + s * 0.7) / 2).toFixed(1));
    }
    small.textContent = lang === 'en' ? BACK.word.zh : BACK.word.en;
    small.setAttribute('font-family', lang === 'en' ? CJK : SERIF);
  }
  hit.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') backG.classList.add('on'); });
  hit.addEventListener('pointerleave', function () { backG.classList.remove('on'); });
  hit.addEventListener('click', function () { back(); });

  // ---- 音量 → 清楚的角度 ----
  function render() {
    var v = Settings.get('volume');
    sec.style.setProperty('--vo-a', angleOf(v).toFixed(2) + 'deg');
    sec.style.setProperty('--vo-f', SOFT + 'deg');
    svg.setAttribute('aria-valuenow', v);
    svg.setAttribute('aria-valuetext', v + ' / ' + N);
  }

  var before = Math.ceil(N / 2);                  // M 靜音之前的音量
  function setVol(v) {
    v = Math.max(0, Math.min(N, v));
    if (v === Settings.get('volume')) return;
    if (v === 0) before = Settings.get('volume');
    Settings.set('volume', v);                    // 會觸發 render（下面的 on('volume')）
    Sound.chime(Math.max(0, v - 1));
  }

  // ---- 指標：點、拖 ----
  // 視窗座標 → 設計座標（和 MN.fit 一樣：等比例放大到蓋滿視窗、置中）
  function toStage(e) {
    var p = Show.point(e), v = Show.viewport(), k = Math.max(v.w / W, v.h / H);
    return [(p.x - (v.w - W * k) / 2) / k, (p.y - (v.h - H * k) / 2) / k];
  }
  var drag = null;
  stage.addEventListener('pointerdown', function (e) {
    if (!Show.is(ID) || e.button > 0 || e.target === hit) return;
    drag = e.pointerId;
    setVol(volAt(toStage(e)));
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
  });
  stage.addEventListener('pointermove', function (e) { if (drag === e.pointerId) setVol(volAt(toStage(e))); });
  function endDrag(e) { if (drag === e.pointerId) drag = null; }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  MN.keys(ID, function (e) {
    var lv = Settings.get('volume'), k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowRight' || k === 'PageUp') { setVol(lv + 1); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'ArrowLeft' || k === 'PageDown') { setVol(lv - 1); e.preventDefault(); }
    else if (k === 'Home') setVol(0);
    else if (k === 'End') setVol(N);
    else if (k === 'm' || k === 'M') setVol(lv ? 0 : before || Math.ceil(N / 2));
  });
  var wheelAcc = 0;
  window.addEventListener('wheel', function (e) {
    if (!Show.is(ID)) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) > 60) { setVol(Settings.get('volume') + (wheelAcc < 0 ? 1 : -1)); wheelAcc = 0; }
  }, { passive: true });

  Settings.on('volume', render);
  Settings.on('lang', drawBack);
  function enter() { drawBack(); render(); }
  function leave() { drag = null; backG.classList.remove('on'); }
  if (document.fonts && document.fonts.load) document.fonts.load('900 100px "Bodoni Moda"').then(function () { if (Show.current() === ID) drawBack(); });
  render();
  if (Show.current() === ID) enter();
})();
