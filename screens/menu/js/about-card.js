/* 簡介（#menu-about）：刮畫畫風的銀髮角色伸出手，手中甩出五個選項
   （REFERENCES 參考、INTERACTION 交互、ART 美術、AUTHOR 作者、BACK 返回）。
   背景：images/menu/about.webp（screens/menu/dev/build_assets.py --about，照偏振片「刮畫」的算法：黑底、彩虹色的刮線）。
   版面：五個字從手掌往左放射成一把扇子，最上面的字朝左上、最下面的字朝左下（角度範圍是使用者在圖上畫的兩條線）：
     - 每個字貼在自己那道扇形裡（CSS matrix3d 把字的長方形對到一個梯形）：靠手那頭窄、遠的那頭寬，
       所以字有透視（左邊靠近觀眾，比較大），角度就是扇形的方向；
     - 字的長寬比照原本的字形，五個字不用一樣長：字從手的輪廓外面開始（HAND 是量好的手指輪廓），
       往外排到看得到的畫面邊緣；
     - 字的大小不因為選中而改變，版面只跟視窗和語言有關。五道扇形各分到多少角度是算出來的，
       目標是字盡量大、把左邊的黑色填滿：長的字（REFERENCES）被長度限制住，角度多了也沒用，就少分一點；
       短的字（ART、BACK）多分一點（調整四條分界線，讓五個字面積的對數和最大）。
   畫風跟著背景（刮畫：黑底上刮出彩虹色的線），顏色和背景是同一道彩虹（hueAt，和 build_assets.py 的算法一樣；照真的繞射膜，近的藍紫、遠的紅）：
     沒選中的字是暗部的畫法：單向的稀疏排線 + 細輪廓；
     選中的字是亮部的畫法：兩個方向交叉的密排線 + 粗輪廓，外面一圈同色的光（只換畫法，不換大小、位置）。
   小字（參考、交互……）不貼進梯形，放在字靠手那端的右邊，大小固定才讀得到。
   這裡是全站「大字 = 介面語言、小字 = 另一種語言」規則的例外（見 README）：大字一律英文。試過照規則改成中日文大字，
   兩個字的詞被塞進細長的扇形、透視拉得很大，字疊在一起讀不出來。
   英文字體用 Rockwell（Windows 內建的粗襯線，筆畫粗細一致；Bodoni 的細線在排線裡看不清楚），沒有的電腦退回其他粗襯線字。
   操作：↑ ↓ 或 ← → 選擇、滑鼠移到哪一道扇形就選哪個；Enter／空白鍵或點一下進入；Esc 或選 BACK 回主選單。
   INTERACTION 進交互頁 #menu-about-interaction（about-interaction.js）、ART 進美術頁 #menu-about-art（about-art.js）；
   REFERENCES、AUTHOR 換到獨立的分頁 references.html、author.html（js/pages.js：淡到黑再換頁，那兩頁的 BACK 回到 D2_index.html#menu-about）。 */
(function () {
  var ID = 'menu-about';
  var W = 1672, H = 941;
  var ITEMS = [
    { en: 'REFERENCES',  sub: { zh: '參考', ja: '参考', en: '' }, page: 'references.html' },   // page：獨立的 HTML 檔，在同一個分頁換過去（js/pages.js）
    { en: 'INTERACTION', sub: { zh: '交互', ja: '操作', en: '' }, go: 'menu-about-interaction' },
    { en: 'ART',         sub: { zh: '美術', ja: '美術', en: '' }, go: 'menu-about-art' },
    { en: 'AUTHOR',      sub: { zh: '作者', ja: '作者', en: '' }, page: 'author.html' },
    { en: 'BACK',        sub: { zh: '返回', ja: '戻る', en: '' }, go: 'menu', back: true }
  ];
  var N = ITEMS.length;
  // 背景彩虹的算法（和 screens/menu/dev/build_assets.py 的 about() 一樣，改一邊要改另一邊）：
  // t = x/W × 0.9 + y/H × 0.1，再照 HUE_STOPS 換成色相。照真的繞射膜：近的（左邊）偏藍紫，遠的（右邊）偏紅
  var HUE_STOPS = [[0, 0.80], [0.12, 0.70], [0.26, 0.60], [0.4, 0.5], [0.52, 0.36], [0.64, 0.17], [0.76, 0.09], [0.88, 0.02], [1.0, -0.04]];
  var V = [1200, 525];                     // 扇子的頂點：手掌中心（使用者畫的兩條線延長後的交點）
  var A_TOP = 224, A_BOT = 131;            // 整把扇子的角度範圍（度；180 = 正左方，y 往下為正）
  // 手的輪廓：從 V 往每個角度看出去，手（手指）最遠到多遠。HAND[0] 是 HAND0 度，一度一格（從 about.webp 量的）
  var HAND0 = 118;
  var HAND = [301, 309, 317, 325, 331, 335, 336, 335, 333, 329, 316, 146, 146, 149, 152, 155, 159, 165, 171, 178, 188, 207, 227, 246, 263, 274, 287, 296, 304,
    312, 318, 324, 329, 335, 339, 343, 346, 348, 351, 351, 352, 352, 350, 346, 341, 327, 168, 159, 150, 144, 142, 138, 136, 134, 133, 131, 130, 130, 130,
    129, 129, 129, 129, 130, 130, 131, 132, 133, 134, 136, 138, 139, 142, 144, 148, 150, 155, 161, 178, 209, 233, 252, 272, 289, 305, 318, 330, 342, 352,
    362, 371, 379, 386, 393, 399, 406, 411, 416, 420, 423, 426, 427, 427, 424, 412, 295, 308, 322, 336, 348, 363, 378, 390, 402, 412, 422, 432, 441];
  var HAND_GAP = 16;                       // 字離手的輪廓多遠
  var SUB_GAP = 58;                        // 字靠手那端留給小字的長度
  var PAD = 1;                             // 字離扇形上下兩邊各留幾度
  var SPAN_MIN = 6;                        // 一道扇形最少幾度
  var PUSH_MAX = 150;                      // 短的字可以離手再遠一點（遠就大），最多推這麼遠
  var SQUEEZE = 0.8, STRETCH = 1.12;       // 字形最多壓窄、拉寬到原本的幾倍
  var H_MIN = 1.5;                         // 字最少佔幾度（半角）
  var FS = 200;                            // 字原本的字級（之後由 matrix3d 縮放）

  var sec = MN.screen(ID, { enter: enter });
  var stage = sec.querySelector('.mn-stage'), list = sec.querySelector('.ah-list');
  MN.back(sec, 'menu');
  var sel = 0, lastXY = null, wedges = [];

  function hueAt(x, y) {
    var t = Math.max(0, Math.min(1, x / W * 0.9 + y / H * 0.1)), S = HUE_STOPS;
    for (var j = 1; j < S.length; j++) if (t <= S[j][0]) return S[j - 1][1] + (S[j][1] - S[j - 1][1]) * (t - S[j - 1][0]) / (S[j][0] - S[j - 1][0]);
    return S[S.length - 1][1];
  }
  function colorAt(p) { return 'hsl(' + (((hueAt(p[0], p[1]) % 1) + 1) % 1 * 360).toFixed(0) + ',100%,57%)'; }
  function lerp(p, q, t) { return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  var els = ITEMS.map(function (it, i) {
    var b = document.createElement('button');
    b.className = 'ah-item';
    b.setAttribute('role', 'menuitem');
    b.style.fontSize = FS + 'px';
    b.innerHTML = '<span class="ah-en"></span><span class="ah-ol" aria-hidden="true"></span>';
    b.querySelector('.ah-en').textContent = it.en;
    // 輪廓一個字母一個 span：text-stroke 不能用漸層，就每個字母各取一個顏色
    b.querySelector('.ah-ol').innerHTML = it.en.split('').map(function (ch) { return '<span>' + ch + '</span>'; }).join('');
    b.setAttribute('aria-label', it.en);
    list.appendChild(b);
    var s = document.createElement('span');
    s.className = 'ah-sub';
    list.appendChild(s);
    return { b: b, s: s };
  });

  function words() { els.forEach(function (e, i) { e.s.textContent = Settings.t(ITEMS[i].sub); }); }

  // ---------- 幾何 ----------
  function rad(a) { return a * Math.PI / 180; }
  function dir(a) { a = rad(a); return [Math.cos(a), Math.sin(a)]; }
  function ray(a, r) { var d = dir(a); return [V[0] + d[0] * r, V[1] + d[1] * r]; }
  // a0 ~ a1 度之間，手最遠伸到多遠
  function handR(a0, a1) {
    var m = 0;
    for (var a = Math.floor(Math.min(a0, a1)); a <= Math.ceil(Math.max(a0, a1)); a++) m = Math.max(m, HAND[Math.max(0, Math.min(HAND.length - 1, a - HAND0))]);
    return m;
  }
  // 長寬比 A 的字、佔半角 h 度、從 r0 開始，要排到多遠（字長 = A × 兩端高度的幾何平均）
  function farR(A, h, r0) { var k = A * 2 * Math.tan(rad(h)), x = (k * Math.sqrt(r0) + Math.sqrt(k * k * r0 + 4 * r0)) / 2; return x * x; }
  // 單位正方形 → 四邊形 (TL, TR, BR, BL) 的投影變換，再換成 w×h 的長方形 → CSS matrix3d
  function quadMatrix(w, h, q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    var den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
    var a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
    var m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
    return 'matrix3d(' + m.map(function (v) { return +v.toFixed(8); }).join(',') + ')';
  }

  function layout() {
    var sr = stage.getBoundingClientRect(), k = sr.width / W;
    if (!k) return;
    // 看得到的範圍（舞台蓋滿視窗時會被裁掉一些），留一點邊
    var XL = Math.max(0, -sr.left / k) + 26, YT = Math.max(0, -sr.top / k) + 16, YB = Math.min(H, (window.innerHeight - sr.top) / k) - 16;
    function exitR(a) {   // 往 a 度走，走多遠會碰到看得到的範圍的邊
      var d = dir(a), r = (XL - V[0]) / d[0];
      if (d[1] < -1e-6) r = Math.min(r, (YT - V[1]) / d[1]); else if (d[1] > 1e-6) r = Math.min(r, (YB - V[1]) / d[1]);
      return r;
    }
    // 每個字原本的大小
    var box = els.map(function (e, i) {
      e.b.style.letterSpacing = '0px'; e.b.style.paddingLeft = '0px'; e.b.style.transform = 'none';
      var bw = e.b.offsetWidth, bh = e.b.offsetHeight;
      return { bw: bw, bh: bh, A: bw / bh, gap: HAND_GAP + SUB_GAP };   // 英文版沒有小字也留一樣的位置，三種語言的版面才一樣
    });
    // 第 i 個字放進 hi ~ lo 度的扇形裡，能排到多大：半角 h 從大試到小，中心 c 從扇形中間往兩邊試
    var memo = {};
    function place(i, top, bot) {
      var key = i + ':' + top + ':' + bot;
      if (memo[key]) return memo[key];
      var A = box[i].A, gap = box[i].gap, hi = top - PAD, lo = bot + PAD, mid = (hi + lo) / 2, fit = null;
      for (var h = (hi - lo) / 2; h >= H_MIN && !fit; h -= 0.25) {
        var room = (hi - lo) / 2 - h;
        for (var t = 0; t <= room + 1e-6 && !fit; t += 1) {
          for (var sgn = -1; sgn <= 1 && !fit; sgn += 2) {
            if (t === 0 && sgn > 0) continue;
            var c = mid + sgn * t, r0 = handR(c - h, c + h) + gap, rx = Math.min(exitR(c + h), exitR(c - h));
            if (farR(A * SQUEEZE, h, r0) <= rx) fit = { c: c, h: h, rb: r0, r0: r0, r1: Math.min(rx, farR(A * STRETCH, h, r0)), rx: rx };
          }
        }
      }
      if (!fit) { var r00 = handR(mid - H_MIN, mid + H_MIN) + gap; fit = { c: mid, h: H_MIN, rb: r00, r0: r00, r1: farR(A * SQUEEZE, H_MIN, r00), rx: 0 }; }
      // 字排不到邊緣（被扇形的角度限制住）：整個字往外推，離手遠一點就大一點
      if (fit.r1 < fit.rx - 1) {
        var rho = farR(A * STRETCH, fit.h, 1), rp = Math.min(fit.rx / rho, fit.r0 + PUSH_MAX);
        if (rp > fit.r0) { fit.r0 = rp; fit.r1 = rp * rho; }
      }
      fit.area = (fit.r1 - fit.r0) * 2 * Math.tan(rad(fit.h)) * Math.sqrt(fit.r0 * fit.r1);
      return (memo[key] = fit);
    }
    // 分界線：從平分開始，一條一條挪，讓五個字面積的對數和最大（字都盡量大，又不會有哪個字特別小）
    var bd = [];
    for (var i = 0; i <= N; i++) bd.push(A_TOP - (A_TOP - A_BOT) * i / N);
    function score(b) { var sum = 0; for (var i = 0; i < N; i++) sum += Math.log(place(i, b[i], b[i + 1]).area); return sum; }
    var best = score(bd);
    [6, 3, 1.5, 0.75].forEach(function (step) {
      for (var pass = 0, moved = true; moved && pass < 12; pass++) {
        moved = false;
        for (var j = 1; j < N; j++) for (var sgn = -1; sgn <= 1; sgn += 2) {
          var v = bd[j] + sgn * step;
          if (bd[j - 1] - v < SPAN_MIN || v - bd[j + 1] < SPAN_MIN) continue;
          var tr = bd.slice(); tr[j] = v;
          var sc = score(tr);
          if (sc > best + 1e-9) { best = sc; bd = tr; moved = true; }
        }
      }
    });
    wedges = [];
    els.forEach(function (e, i) {
      var w = [bd[i], bd[i + 1]], fit = place(i, w[0], w[1]), bx = box[i], n = ITEMS[i].en.length;
      wedges.push(w);
      var aT = fit.c + fit.h, aB = fit.c - fit.h;
      var q = [ray(aT, fit.r1), ray(aT, fit.r0), ray(aB, fit.r0), ray(aB, fit.r1)];
      // 字距：長度和原本差一點的用字距補（剩下的由 matrix3d 把字形壓窄或拉寬）
      var want = (fit.r1 - fit.r0) / (2 * Math.tan(rad(fit.h)) * Math.sqrt(fit.r0 * fit.r1)) * bx.bh, ls = (want - bx.bw) / n;
      ls = Math.max(-0.03 * FS, Math.min(0.12 * FS, ls));
      e.b.style.letterSpacing = ls.toFixed(1) + 'px';
      e.b.style.paddingLeft = Math.max(0, ls).toFixed(1) + 'px';   // 最後一個字母後面也有字距，左邊補一樣多，字才置中
      e.b.style.transform = quadMatrix(e.b.offsetWidth, bx.bh, q);
      // 顏色：沿著字的中線，從遠的那頭到靠手那頭取背景彩虹的顏色（輪廓、光用中間那一點的顏色）
      var far = lerp(q[0], q[3], 0.5), near = lerp(q[1], q[2], 0.5), stops = [];
      for (var j = 0; j <= 4; j++) stops.push(colorAt(lerp(far, near, j / 4)));
      e.b.style.setProperty('--rb', 'linear-gradient(90deg,' + stops.join(',') + ')');
      e.b.style.setProperty('--c', stops[2]);
      e.s.style.setProperty('--c', colorAt(near));
      [].forEach.call(e.b.querySelectorAll('.ah-ol span'), function (sp, j, all) { sp.style.setProperty('--k', colorAt(lerp(far, near, (j + 0.5) / all.length))); });
      // 小字：放在字靠手那端的右邊，沿著字的方向
      var p = ray(fit.c, fit.r0 - 6), rot = fit.c - 180;
      e.s.style.left = p[0].toFixed(1) + 'px'; e.s.style.top = p[1].toFixed(1) + 'px';
      e.s.style.transform = 'translate(0,-50%) rotate(' + rot.toFixed(1) + 'deg)';
    });
    paint();
  }
  // 選中的那個換畫法（字的大小、位置不變）
  function paint() {
    els.forEach(function (e, i) { e.b.classList.toggle('on', i === sel); e.s.classList.toggle('on', i === sel); });
  }

  // 指標在哪一道扇形裡（用角度判斷；在手上或扇子外面的不算）
  function wedgeAt(x, y) {
    var dx = x - V[0], dy = y - V[1];
    if (Math.hypot(dx, dy) < 190) return -1;
    var a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < 0) a += 360;
    for (var i = 0; i < N; i++) if (a <= wedges[i][0] && a > wedges[i][1]) return i;
    return -1;
  }
  function toStage(e) { var sr = stage.getBoundingClientRect(), k = sr.width / W; return [(e.clientX - sr.left) / k, (e.clientY - sr.top) / k]; }

  function select(i, quiet) {
    i = (i + N) % N;
    if (i === sel && !quiet) return;
    if (!quiet) Sound.play('move');
    sel = i;
    paint();
  }
  function activate(i) {
    if (!Show.is(ID)) return;
    if (i !== sel) select(i, true);
    var b = els[i].b; b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
    Sound.play(ITEMS[i].back ? 'back' : 'select');
    // page（參考、作者）是另一個 HTML 檔：在同一個分頁換過去（js/pages.js 的 Pages.go），回來也一樣
    MN.wait(160, function () { if (ITEMS[i].page) Pages.go(ITEMS[i].page); else Show.go(ITEMS[i].go); });
  }

  // 滑鼠：指標在哪一道扇形就選哪個（指標沒有真的移動時不換）
  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var moved = !lastXY || Math.hypot(e.clientX - lastXY[0], e.clientY - lastXY[1]) > 3;
    lastXY = [e.clientX, e.clientY];
    if (!moved) return;
    var p = toStage(e), i = wedgeAt(p[0], p[1]);
    stage.style.cursor = i >= 0 ? 'pointer' : '';
    if (i >= 0 && i !== sel) select(i);
  });
  stage.addEventListener('click', function (e) { var p = toStage(e), i = wedgeAt(p[0], p[1]); if (i >= 0) activate(i); });

  MN.keys(ID, function (e) {
    var k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); select(sel + 1); }
    else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); select(sel - 1); }
    else if ((k === 'Enter' || k === ' ') && !e.repeat) { e.preventDefault(); activate(sel); }
  });
  Settings.on('lang', function () { words(); if (Show.is(ID)) layout(); });
  window.addEventListener('resize', function () { if (Show.is(ID)) layout(); });

  function enter() { words(); layout(); requestAnimationFrame(layout); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (Show.is(ID)) layout(); });
  words();
})();
