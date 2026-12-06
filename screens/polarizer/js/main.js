/* 偏振片（五組畫面共用的程式）：一張圖鋪滿畫面，上面有幾張半透明的矩形片子。
   畫面上每一點被幾張片子蓋住（各片子 weight 的總和），就顯示第幾級的圖：0 層是原圖，1 到 4 層依序是同一個主題的四種畫風（越疊越暗、越抽象）。
   圖的順序完全由 config.js 的 layers 決定，程式不假設哪一張是原圖。
   - 拖片子內部：移動（抓最上面那張，抓到的移到最上層）；片子的中心不能離開畫布。
   - 拖四個角的把手：縮放（對角固定）；最小 160×120，面積不超過畫布的一半。
   - 拖上緣外側的把手，或在片子上滾滾輪（每格 3 度）：旋轉。
   - R：這一組的片子回到預設。
   - 不存檔：重新整理網頁就是預設（切到別組畫面再回來則會保留）。
   純原生 JS，可在 file:// 下執行（只用 drawImage / clip / 路徑 / 漸層 / shadowBlur / fillText，不讀像素）。
   全域名稱 PZ；每組畫面的設定在 config.js，用 PZ.mount(設定) 建立一組畫面。
   遵守 js/show.js 的約定（輸入先問 Show.is、主迴圈先問 Show.current）。 */
window.PZ = window.PZ || {};

PZ.W = 1672;                                 // 畫布座標 = 素材尺寸（16:9）
PZ.H = 941;
PZ.BASE = 'images/polarizer/';               // config.js 裡的圖片路徑從這裡算起（專案根目錄的 images/polarizer/）
PZ.MIN_W = 160;
PZ.MIN_H = 120;
PZ.MAX_AREA = PZ.W * PZ.H / 2;               // 786,676：一張片子的面積上限
PZ.screens = {};                             // id → 這組畫面的內部介面（測試用）

PZ.mount = function (cfg) {
  'use strict';
  var W = PZ.W, H = PZ.H;
  var NAME = cfg.id;                         // 畫面名稱 = <section> 的 id
  var SRC = cfg.layers.map(function (p) { return PZ.BASE + p; });
  var NL = SRC.length;                       // 圖的張數，最後一張是原圖

  // ---------- 外觀常數（尺寸是「螢幕上的 CSS px」，畫的時候乘上 px） ----------
  var TINT = 'rgba(235,242,250,0.025)';      // 片子的底色：每張最多 4%，疊四張也不會把底下的圖洗白
  var HIT = 18;                              // 把手的命中半徑（畫布像素）：可點範圍 36×36
  var TOUCH_HIT = 22;                        // 觸控時至少這麼大（CSS px）
  var ROT_GAP = 30;                          // 旋轉把手離上緣多遠（CSS px）
  var IDLE = 3000, FADE = 400;               // 把手：沒有操作 3 秒後淡出（選單「互動」打開常駐顯示時不淡出）
  var WHEEL_STEP = 3;                        // 滾輪每格幾度
  var NUDGE = 26, NUDGE_EVERY = 4000, NUDGE_LEN = 1000, NUDGE_START = 1500;   // 第一次操作前的提示

  // 減少動態：系統設定或選單「互動」裡的動態效果（js/settings.js）；每次用的時候再問，改了馬上生效
  function reduceMotion() { return Settings.reducedMotion(); }

  // ---------- 片子 ----------
  function clampCenter(s) {
    s.cx = Math.max(0, Math.min(W, s.cx));
    s.cy = Math.max(0, Math.min(H, s.cy));
    return s;
  }
  // 面積超過上限時寬高等比例縮回上限；設定檔的預設值也經過這裡
  function fitSize(s) {
    s.w = Math.max(PZ.MIN_W, s.w);
    s.h = Math.max(PZ.MIN_H, s.h);
    var a = s.w * s.h;
    if (a > PZ.MAX_AREA) {
      var f = Math.sqrt(PZ.MAX_AREA / a);
      s.w *= f; s.h *= f;
      if (s.w < PZ.MIN_W) { s.w = PZ.MIN_W; s.h = PZ.MAX_AREA / s.w; }
      if (s.h < PZ.MIN_H) { s.h = PZ.MIN_H; s.w = PZ.MAX_AREA / s.h; }
    }
    return s;
  }
  function copy(s) { return { cx: s.cx, cy: s.cy, w: s.w, h: s.h, rot: s.rot, weight: s.weight }; }
  var DEFAULTS = cfg.sheets.map(function (s) {
    return clampCenter(fitSize({ cx: s.cx, cy: s.cy, w: s.w, h: s.h, rot: s.rot || 0, weight: s.weight == null ? 1 : s.weight }));
  });
  var N = DEFAULTS.length;
  var sheets = DEFAULTS.map(copy);
  var order = DEFAULTS.map(function (s, i) { return i; });   // 畫的順序，最後一個在最上面
  // 這些只留在記憶體裡，不寫進瀏覽器：重新整理就回到預設

  function rad(d) { return d * Math.PI / 180; }
  function toLocal(s, x, y) {                // 畫布座標 → 片子自己的座標（原點在中心、沒有旋轉）
    var a = rad(s.rot), c = Math.cos(a), sn = Math.sin(a), dx = x - s.cx, dy = y - s.cy;
    return [dx * c + dy * sn, -dx * sn + dy * c];
  }
  function toWorld(s, lx, ly) {
    var a = rad(s.rot), c = Math.cos(a), sn = Math.sin(a);
    return [s.cx + lx * c - ly * sn, s.cy + lx * sn + ly * c];
  }
  function inside(s, x, y) {
    var l = toLocal(s, x, y);
    return Math.abs(l[0]) <= s.w / 2 && Math.abs(l[1]) <= s.h / 2;
  }
  var CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];   // 左上、右上、右下、左下（片子自己的座標）
  function corner(s, q) { return toWorld(s, CORNERS[q][0] * s.w / 2, CORNERS[q][1] * s.h / 2); }
  function bbox(s) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var q = 0; q < 4; q++) {
      var p = corner(s, q);
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }
    return [x0, y0, x1, y1];
  }
  function weightAt(x, y) {
    var n = 0;
    for (var i = 0; i < N; i++) if (inside(sheets[i], x, y)) n += sheets[i].weight;
    return n;
  }
  function levelAt(x, y) { return Math.max(0, Math.min(NL - 1, weightAt(x, y))); }
  function topAt(x, y) {                     // 這一點最上面的那張片子（沒有就 -1）
    for (var k = N - 1; k >= 0; k--) if (inside(sheets[order[k]], x, y)) return order[k];
    return -1;
  }
  function raise(i) { order.splice(order.indexOf(i), 1); order.push(i); }

  // 旋轉把手：上緣中點往外；超出畫布時改放下緣，才拿得到
  function rotKnob(s) {
    var gap = ROT_GAP * px();
    var a = toWorld(s, 0, -s.h / 2), b = toWorld(s, 0, -s.h / 2 - gap);
    if (b[0] < 0 || b[0] > W || b[1] < 0 || b[1] > H) {
      var a2 = toWorld(s, 0, s.h / 2), b2 = toWorld(s, 0, s.h / 2 + gap);
      if (b2[0] >= 0 && b2[0] <= W && b2[1] >= 0 && b2[1] <= H) return [a2, b2];
    }
    return [a, b];
  }

  // 所有「選 k 張片子」的組合，k 由小到大（層數多的蓋在層數少的上面）
  var MASKS = [];
  for (var m = 1; m < (1 << N); m++) MASKS.push(m);
  function bits(m) { var c = 0; while (m) { c += m & 1; m >>= 1; } return c; }
  MASKS.sort(function (a, b) { return bits(a) - bits(b) || a - b; });

  // ---------- 版面：16:9 畫面框置中 ----------
  var screen = document.getElementById(NAME);
  var canvas = document.getElementById(NAME + '-canvas');
  var ctx = canvas.getContext('2d');
  var view = { s: 1, k: 1, left: 0, top: 0 };   // s：畫布座標→CSS px；k：畫布座標→canvas 像素
  var allocated = false;
  function active() { return Show.current() === NAME; }
  function px() { return 1 / view.s; }       // 一個 CSS px 等於多少畫布座標

  function layout() {
    var vp = Show.viewport();                // 直拿手機時是轉正之後的大小
    view.s = Math.min(vp.w / W, vp.h / H);
    var sw = Math.round(W * view.s), sh = Math.round(H * view.s);
    view.left = Math.round((vp.w - sw) / 2);
    view.top = Math.round((vp.h - sh) / 2);
    screen.style.width = sw + 'px';
    screen.style.height = sh + 'px';
    screen.style.left = view.left + 'px';
    screen.style.top = view.top + 'px';
    if (!active()) return;                   // 沒顯示的那幾組不配置畫布，省記憶體
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(sw * dpr);
    canvas.height = Math.round(sh * dpr);
    view.k = canvas.width / W;
    allocated = true;
    dirty = true;
  }
  var releaseTimer = 0;
  function release() {                       // 切走一秒後釋放畫布（淡出途中還要看得到）
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(function () {
      if (active()) return;
      canvas.width = canvas.height = 1;
      allocated = false;
    }, 1000);
  }

  // ---------- 素材 ----------
  var imgs = SRC.map(function (src) {
    var im = new Image();
    im.onload = function () { im.ok = true; dirty = true; };
    im.src = src;
    return im;
  });
  function imageFor(lv) {                    // 還沒載入的話用較低一級的頂著
    for (var i = Math.min(lv, NL - 1); i >= 0; i--) if (imgs[i].ok) return imgs[i];
    return null;
  }

  // ---------- 互動狀態 ----------
  var drag = null;                           // { kind: 'move'|'corner'|'rot', i, … }
  var hover = null;                          // { kind: 'sheet'|'corner'|'rot', i, q }
  var focus = -1, lastAct = -1e9;            // 顯示把手的那張片子；最後一次操作的時間
  var touched = false;                       // 玩家碰過片子了嗎（提示動畫就停）
  var enterT = 0;
  var pointer = { inside: false, x: 0, y: 0, t: 0, touch: false };
  var dirty = true;

  function pathRect(s) {
    var p0 = corner(s, 0);
    ctx.moveTo(p0[0], p0[1]);
    for (var q = 1; q < 4; q++) { var p = corner(s, q); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
  }

  // ---------- 繪製 ----------
  function nudgeAt(now) {                    // 提示動畫：最上面那張每 4 秒輕輕滑動再回來
    if (touched || reduceMotion() || !Settings.get('hints') || drag) return 0;
    var t = now - enterT - NUDGE_START;
    if (t < 0) return 0;
    t %= NUDGE_EVERY;
    if (t >= NUDGE_LEN) return 0;
    var u = Math.sin(Math.PI * t / NUDGE_LEN);
    return Math.round(NUDGE * u * u * 10) / 10;
  }
  function handleAlpha(now) {
    if (Settings.get('pinned')) return 1;
    if (focus < 0) return 0;
    if (drag) return 1;
    var t = now - lastAct;
    if (t < IDLE) return 1;
    if (reduceMotion()) return 0;
    return Math.max(0, 1 - (t - IDLE) / FADE);
  }

  function draw(now, nudge, ha) {
    var k = view.k, P = px();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // 畫的時候用的幾何：提示動畫只是視覺上的位移，不改片子的位置
    var G = sheets.map(copy);
    var hintI = order[N - 1];
    if (nudge) G[hintI].cx += nudge;
    var B = G.map(bbox);
    function overlap(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }

    // 1. 依層數換圖：layer-0 鋪滿，再用巢狀 clip 取每種組合的交集，畫那個組合的 weight 總和那一級
    var base = imageFor(0);
    if (base) ctx.drawImage(base, 0, 0, W, H);
    for (var mi = 0; mi < MASKS.length; mi++) {
      var mask = MASKS[mi], members = [], sum = 0, ok = true;
      for (var i = 0; i < N; i++) if (mask & (1 << i)) {
        for (var j = 0; j < members.length && ok; j++) if (!overlap(B[i], B[members[j]])) ok = false;
        if (!ok) break;
        members.push(i);
        sum += G[i].weight;
      }
      if (!ok) continue;
      var im = imageFor(Math.max(0, Math.min(NL - 1, sum)));
      if (!im) continue;
      ctx.save();
      for (var a = 0; a < members.length; a++) { ctx.beginPath(); pathRect(G[members[a]]); ctx.clip(); }
      ctx.drawImage(im, 0, 0, W, H);
      ctx.restore();
    }

    // 2. 片子的外觀：由下往上，影子（只落在片子外側）→ 很淡的底色和斜向反光 → 外深內淺的細邊
    for (var o = 0; o < N; o++) {
      var si = order[o], g = G[si], grabbed = drag && drag.i === si;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-10, -10, W + 20, H + 20);
      pathRect(g);
      ctx.clip('evenodd');                   // 片子內部挖掉，影子才不會弄髒片子裡的圖
      ctx.shadowColor = grabbed ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.32)';
      ctx.shadowBlur = (grabbed ? 30 : 14) * P * k;          // shadow 不跟著 transform 縮放，要自己乘
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = (grabbed ? 10 : 4) * P * k;
      ctx.fillStyle = '#000';
      ctx.beginPath(); pathRect(g); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(g.cx, g.cy);
      ctx.rotate(rad(g.rot));
      var hw = g.w / 2, hh = g.h / 2;
      ctx.beginPath();
      ctx.rect(-hw, -hh, g.w, g.h);
      if (TINT) { ctx.fillStyle = TINT; ctx.fill(); }
      var gr = ctx.createLinearGradient(-hw, -hh, hw, hh);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.26, 'rgba(255,255,255,0)');
      gr.addColorStop(0.31, 'rgba(255,255,255,0.075)');
      gr.addColorStop(0.36, 'rgba(255,255,255,0.02)');
      gr.addColorStop(0.42, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.fill();
      var dark = (grabbed ? 3.2 : 2.2) * P, light = (grabbed ? 1.6 : 1.1) * P;
      ctx.lineJoin = 'miter';
      ctx.lineWidth = dark;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.strokeRect(-hw - dark / 2 + light / 2, -hh - dark / 2 + light / 2, g.w + dark - light, g.h + dark - light);
      ctx.lineWidth = light;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeRect(-hw + light / 2, -hh + light / 2, g.w - light, g.h - light);
      ctx.restore();
    }

    // 3. 把手：滑鼠停在上面或剛操作過的那張；常駐顯示時每張都畫（由下往上，和片子的疊放順序一樣）
    var on = drag || hover || {};
    var shown = Settings.get('pinned') ? order.slice() : (ha > 0 && focus >= 0 ? [focus] : []);
    shown.forEach(function (i) {
      var f = G[i];
      ctx.save();
      ctx.globalAlpha = ha;
      var rk = rotKnob(f);
      Grip.line(ctx, rk[0][0], rk[0][1], rk[1][0], rk[1][1], P, false);
      Grip.dot(ctx, rk[1][0], rk[1][1], P, on.kind === 'rot' && on.i === i);
      for (var q = 0; q < 4; q++) {
        var c = corner(f, q);
        Grip.dot(ctx, c[0], c[1], P, on.kind === 'corner' && on.i === i && on.q === q);
      }
      ctx.restore();
    });

    // 4. 除錯標記：每隔 160 px 寫出那一點的級數。預設關閉，只有測試腳本用 PZ.showLevels(true) 打開
    if (PZ.debugLevels) {
      ctx.save();
      ctx.font = '700 26px Arial,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.fillStyle = '#ffe14d';
      for (var dy = 60; dy < H; dy += 160) for (var dx = 60 + (Math.floor(dy / 160) % 2) * 80; dx < W; dx += 160) {
        var t = String(levelAt(dx, dy));
        ctx.strokeText(t, dx, dy); ctx.fillText(t, dx, dy);
      }
      ctx.restore();
    }
  }

  var lastNudge = 0, lastHa = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (!active() || !allocated) return;
    var nudge = nudgeAt(now), ha = handleAlpha(now);
    if (nudge !== lastNudge || ha !== lastHa) dirty = true;
    if (!dirty) return;
    dirty = false;
    lastNudge = nudge; lastHa = ha;
    draw(now, nudge, ha);
  }

  // ---------- 輸入 ----------
  function toStage(e) {                      // 指標事件 → 畫布座標
    var p = Show.point(e);
    return [(p.x - view.left) / view.s, (p.y - view.top) / view.s];
  }
  function hitAt(x, y, touch) {
    var r = touch ? Math.max(HIT, TOUCH_HIT * px()) : HIT, r2 = r * r;
    if (focus >= 0) {                        // 先看正在顯示把手的那張
      var s = sheets[focus], best = null, bd = r2;
      var rk = rotKnob(s)[1], d = (rk[0] - x) * (rk[0] - x) + (rk[1] - y) * (rk[1] - y);
      if (d < bd) { bd = d; best = { kind: 'rot', i: focus }; }
      for (var q = 0; q < 4; q++) {
        var c = corner(s, q);
        d = (c[0] - x) * (c[0] - x) + (c[1] - y) * (c[1] - y);
        if (d < bd) { bd = d; best = { kind: 'corner', i: focus, q: q }; }
      }
      if (best) return best;
    }
    var i = topAt(x, y);
    return i >= 0 ? { kind: 'sheet', i: i } : null;
  }
  function resizeCursor(s, q) {
    var c = corner(s, q), a = Math.atan2(c[1] - s.cy, c[0] - s.cx) * 180 / Math.PI;
    a = ((a % 180) + 180) % 180;
    if (a < 22.5 || a >= 157.5) return 'ew-resize';
    if (a < 67.5) return 'nwse-resize';
    if (a < 112.5) return 'ns-resize';
    return 'nesw-resize';
  }
  function setCursor() {
    var h = drag || hover, c = 'default';
    if (h) {
      if (h.kind === 'move') c = 'grabbing';
      else if (h.kind === 'sheet') c = 'grab';
      else if (h.kind === 'corner') c = resizeCursor(sheets[h.i], h.q);
      else if (h.kind === 'rot') c = 'crosshair';
    }
    if (canvas.style.cursor !== c) canvas.style.cursor = c;
  }
  function sameHover(a, b) {
    if (!a || !b) return a === b;
    return a.kind === b.kind && a.i === b.i && a.q === b.q;
  }

  function touch(i) {                        // 玩家碰了第 i 張：停止提示、顯示它的把手
    if (!touched) { touched = true; dirty = true; }
    if (focus !== i) dirty = true;
    focus = i;
    lastAct = performance.now();
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (!Show.is(NAME) || drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var isTouch = e.pointerType === 'touch';
    var p = toStage(e);
    var hv = hitAt(p[0], p[1], isTouch);
    if (!hv) return;
    e.preventDefault();
    var s = sheets[hv.i];
    touch(hv.i);
    raise(hv.i);
    drag = { kind: hv.kind === 'sheet' ? 'move' : hv.kind, i: hv.i, q: hv.q, id: e.pointerId, before: copy(s) };
    if (drag.kind === 'move') {
      drag.off = [s.cx - p[0], s.cy - p[1]];
    } else if (drag.kind === 'corner') {
      var c = corner(s, hv.q), o = corner(s, (hv.q + 2) % 4);
      drag.off = [c[0] - p[0], c[1] - p[1]];  // 按下的位置不一定剛好在角上：保持這個差距，不會跳一下
      drag.fixed = o;
    } else {
      drag.last = Math.atan2(p[1] - s.cy, p[0] - s.cx);
      drag.acc = 0;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    setCursor();
    dirty = true;
  });

  function dragTo(x, y) {
    var s = sheets[drag.i];
    if (drag.kind === 'move') {
      s.cx = x + drag.off[0]; s.cy = y + drag.off[1];
      clampCenter(s);
    } else if (drag.kind === 'corner') {
      // 在片子自己旋轉後的座標系裡算：對角固定，寬和高各自改變
      var sx = CORNERS[drag.q][0], sy = CORNERS[drag.q][1];
      var a = rad(s.rot), c = Math.cos(a), sn = Math.sin(a);
      var dx = x + drag.off[0] - drag.fixed[0], dy = y + drag.off[1] - drag.fixed[1];
      var lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
      s.w = Math.max(PZ.MIN_W, lx * sx);
      s.h = Math.max(PZ.MIN_H, ly * sy);
      fitSize(s);                            // 面積超過上限：寬高等比例縮回上限
      var hx = sx * s.w / 2, hy = sy * s.h / 2;
      s.cx = drag.fixed[0] + hx * c - hy * sn;
      s.cy = drag.fixed[1] + hx * sn + hy * c;
      clampCenter(s);
    } else {
      var ang = Math.atan2(y - s.cy, x - s.cx), d = ang - drag.last;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      drag.acc += d; drag.last = ang;
      s.rot = drag.before.rot + drag.acc * 180 / Math.PI;
    }
  }

  canvas.addEventListener('pointermove', function (e) {
    if (drag) {
      if (e.pointerId !== drag.id) return;
      var p = toStage(e);
      dragTo(p[0], p[1]);
      lastAct = performance.now();
      dirty = true;
      return;
    }
    if (!Show.is(NAME)) return;
    var q = toStage(e), now = performance.now();
    if (Math.abs(q[0] - pointer.x) + Math.abs(q[1] - pointer.y) > 0.5 || !pointer.inside) {
      pointer.x = q[0]; pointer.y = q[1]; pointer.t = now;
    }
    pointer.inside = true;
    pointer.touch = e.pointerType === 'touch';
    var hv = hitAt(q[0], q[1], pointer.touch);
    if (hv && !pointer.touch) {
      // 滑鼠停在片子（或它的把手）上：顯示這張的把手
      if (focus !== hv.i) dirty = true;
      focus = hv.i;
      lastAct = now;
    }
    if (!sameHover(hv, hover)) { hover = hv; dirty = true; setCursor(); }
  });

  function endDrag(cancel) {
    if (!drag) return;
    if (cancel) {                            // 兩指手勢開始、切到別組：放棄這次拖動
      var b = drag.before, s = sheets[drag.i];
      s.cx = b.cx; s.cy = b.cy; s.w = b.w; s.h = b.h; s.rot = b.rot;
    }
    drag = null;
    lastAct = performance.now();
    setCursor();
    dirty = true;
  }
  canvas.addEventListener('pointerup', function (e) { if (drag && e.pointerId === drag.id) endDrag(false); });
  canvas.addEventListener('pointercancel', function (e) { if (drag && (e.pointerId === drag.id || e.pointerType === 'touch')) endDrag(true); });
  canvas.addEventListener('pointerleave', function () {
    pointer.inside = false;
    if (!drag && hover) { hover = null; dirty = true; setCursor(); }
  });

  // 滾輪：轉動滑鼠底下最上面那張，每格 3 度（觸控板的小幅捲動累積起來算）
  var wheelAcc = 0;
  canvas.addEventListener('wheel', function (e) {
    if (!Show.is(NAME)) return;
    e.preventDefault();                      // 頁面不跟著捲動
    if (drag) return;
    var p = toStage(e), i = topAt(p[0], p[1]);
    if (i < 0) return;
    var d = e.deltaY || e.deltaX;
    if (e.deltaMode === 1) d *= 100 / 3;     // 以「行」為單位：一格約 3 行
    else if (e.deltaMode === 2) d *= 100;
    var steps;
    if (Math.abs(d) >= 50) {                 // 一般滑鼠：一格 = 一次事件
      steps = (d > 0 ? 1 : -1) * Math.max(1, Math.round(Math.abs(d) / 100));
      wheelAcc = 0;
    } else {
      wheelAcc += d / 100;
      steps = wheelAcc;
      wheelAcc = 0;
    }
    sheets[i].rot += steps * WHEEL_STEP;
    touch(i);
    pointer.t = performance.now();
    dirty = true;
  }, { passive: false });

  function reset() {
    endDrag(true);
    sheets = DEFAULTS.map(copy);
    order = DEFAULTS.map(function (s, i) { return i; });
    focus = -1; hover = null;
    setCursor();
    dirty = true;
  }

  window.addEventListener('keydown', function (e) {
    if (!Show.is(NAME) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;   // Ctrl + R 是瀏覽器的重新整理，不攔
    if (e.key === 'r' || e.key === 'R') reset();
  });
  window.addEventListener('resize', layout);
  Settings.on('pinned', function () { dirty = true; });
  Show.on(NAME, {
    enter: function () { clearTimeout(releaseTimer); enterT = performance.now(); layout(); },
    leave: function () { endDrag(true); hover = null; pointer.inside = false; release(); }
  });
  layout();
  enterT = performance.now();
  requestAnimationFrame(loop);

  // 對外介面（測試用）：PZ.state(id)、PZ.levelAt(id, x, y)、PZ.reset(id)、PZ.screens[id]
  PZ.screens[NAME] = {
    view: view,
    state: function () {
      return sheets.map(function (s) { return { cx: s.cx, cy: s.cy, w: s.w, h: s.h, rot: s.rot }; });
    },
    defaults: function () { return DEFAULTS.map(copy); },
    levelAt: levelAt,
    topAt: topAt,
    handleAlpha: function () { return handleAlpha(performance.now()); },
    order: function () { return order.slice(); },
    focus: function () { return focus; },
    // 第 i 張片子的把手位置（畫布座標）：四個角和旋轉把手
    handles: function (i) {
      var s = sheets[i];
      return { corners: [0, 1, 2, 3].map(function (q) { return corner(s, q); }), rot: rotKnob(s)[1] };
    },
    // 畫布座標 → 視窗座標（沒有轉 90° 時）
    redraw: function () { dirty = true; },
    toClient: function (x, y) { return [view.left + x * view.s, view.top + y * view.s]; },
    reset: reset
  };
};

PZ.state = function (id) { return PZ.screens[id].state(); };
PZ.levelAt = function (id, x, y) { return PZ.screens[id].levelAt(x, y); };
PZ.reset = function (id) { PZ.screens[id].reset(); };
// 除錯標記（測試用，預設關閉）：PZ.showLevels(true) 在畫面上每隔 160 px 寫出那一點的級數
PZ.debugLevels = false;
PZ.showLevels = function (on) {
  PZ.debugLevels = !!on;
  for (var id in PZ.screens) PZ.screens[id].redraw();
};
