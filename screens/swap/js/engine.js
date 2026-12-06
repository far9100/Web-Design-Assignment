/* 畫風交換（三組畫面共用的程式）：可拖動的切線把插畫切成好幾塊，
   畫面上每一點「落在幾條線的右側」（0…線數）決定它顯示哪一種畫風。
   - 拖邊框上的半圓：移動切線端點（線可以相交）。
   - 拖任一塊到另一塊：交換兩個等級的畫風（同等級的區塊一起換）。
   - 點背景的名字：名字淡出；再點它原本大致的位置：淡入回來。
   - R：切線、畫風配置、名字全部回到預設。
   - 不存檔：重新整理網頁就是預設（切到別組畫面再回來則會保留）。
   純原生 JS，可在 file:// 下執行（只用 drawImage / clip / fillText，不讀像素）。
   全域名稱 SW；每個角色的設定在 chars.js，用 SW.mount(設定) 建立一組畫面。
   遵守 js/show.js 的約定（輸入先問 Show.is、主迴圈先問 Show.current）。 */
window.SW = window.SW || {};

SW.W = 1672;                                 // 設計解析度 = 原圖尺寸（16:9）
SW.H = 941;
SW.debug = {};

SW.mount = function (cfg) {
  'use strict';
  var W = SW.W, H = SW.H;
  var PER = 2 * W + 2 * H;                   // 邊框周長
  var STYLES = cfg.styles;
  var NS = STYLES.length;                    // 畫風數 = 等級數
  var NL = NS - 1;                           // 切線數
  var NAME = 'swap-' + cfg.id;               // 畫面名稱 = <section> 的 id
  var ASSETS = 'images/swap/' + cfg.id + '/';

  // ---------- 周長參數 u ↔ 邊框上的點 ----------
  // 0..W 上緣（左→右）、W..W+H 右緣（上→下）、W+H..2W+H 下緣（右→左）、其餘左緣（下→上）
  function wrapU(u) { u %= PER; return u < 0 ? u + PER : u; }
  function uToPt(u) {
    u = wrapU(u);
    if (u <= W) return [u, 0];
    if (u <= W + H) return [W, u - W];
    if (u <= 2 * W + H) return [W - (u - W - H), H];
    return [0, H - (u - 2 * W - H)];
  }
  function edgeOf(u) {
    u = wrapU(u);
    if (u < W) return 0;
    if (u < W + H) return 1;
    if (u < 2 * W + H) return 2;
    return 3;
  }
  function ptToU(x, y) {                     // 投影到最近的邊
    x = Math.max(0, Math.min(W, x)); y = Math.max(0, Math.min(H, y));
    var d = [y, W - x, H - y, x], e = 0;
    for (var i = 1; i < 4; i++) if (d[i] < d[e]) e = i;
    if (e === 0) return x;
    if (e === 1) return W + y;
    if (e === 2) return W + H + (W - x);
    return 2 * W + H + (H - y);
  }

  // 每條線 [a, b]：方向 a→b，「右側」由這個方向決定，端點互換位置也不會翻轉。
  // 設定檔寫成 [上緣 x, 下緣 x]
  var DEFAULT_LINES = cfg.cuts.map(function (c) { return [c[0], W + H + (W - c[1])]; });
  var lines = DEFAULT_LINES.map(function (l) { return l.slice(); });
  var assign = cfg.assign.slice();           // 等級 k 顯示 STYLES[assign[k]]
  var nameOn = true;                         // 背景的名字有沒有顯示
  // 這三樣只留在記憶體裡，不寫進瀏覽器：重新整理就回到預設

  // 減少動態：系統設定或選單「互動」裡的動態效果（js/settings.js）
  function reduceMotion() { return Settings.reducedMotion(); }

  // ---------- 線的排列 → 區塊 ----------
  // side(i, p) < 0 表示 p 在第 i 條線的右側
  function lineSide(i, x, y) {
    var a = uToPt(lines[i][0]), b = uToPt(lines[i][1]);
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  }
  function levelAt(x, y) {
    var n = 0;
    for (var i = 0; i < NL; i++) if (lineSide(i, x, y) < 0) n++;
    return n;
  }
  // Sutherland–Hodgman：保留第 i 條線右側（right）或左側的那一半
  function clipPoly(poly, i, right) {
    var out = [];
    for (var k = 0; k < poly.length; k++) {
      var P = poly[k], Q = poly[(k + 1) % poly.length];
      var fp = lineSide(i, P[0], P[1]), fq = lineSide(i, Q[0], Q[1]);
      var inP = right ? fp < 0 : fp >= 0, inQ = right ? fq < 0 : fq >= 0;
      if (inP) out.push(P);
      if (inP !== inQ) {
        var t = fp / (fp - fq);
        out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
      }
    }
    return out;
  }
  function polyArea(p) {
    var s = 0;
    for (var i = 0; i < p.length; i++) {
      var a = p[i], b = p[(i + 1) % p.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(s) / 2;
  }

  // 每種左右組合（2^線數 種）是邊框與各半平面的交集，必定是凸多邊形
  var regions = [];                          // { poly, level, area }
  function computeRegions() {
    regions = [];
    for (var m = 0; m < (1 << NL); m++) {
      var poly = [[0, 0], [W, 0], [W, H], [0, H]];
      var lvl = 0;
      for (var i = 0; i < NL && poly.length; i++) {
        var r = (m >> i) & 1;
        lvl += r;
        poly = clipPoly(poly, i, !!r);
      }
      if (poly.length < 3) continue;
      var area = polyArea(poly);
      if (area < 4) continue;
      regions.push({ poly: poly, level: lvl, area: area });
    }
  }

  // ---------- 版面：16:9 畫面框置中 ----------
  var screen = document.getElementById(NAME);
  var canvas = document.getElementById(NAME + '-stage');
  var ctx = canvas.getContext('2d');
  var view = { s: 1, k: 1, ox: 0, left: 0, top: 0 };   // s：舞台→CSS px；k：舞台→畫布像素；left、top：畫面框的位置
  function active() { return Show.current() === NAME; }

  function layout() {
    var vp = Show.viewport(), vw = vp.w, vh = vp.h;   // 直拿手機時是轉正之後的大小
    var BW = H * 16 / 9;
    view.s = Math.min(vw / BW, vh / H);
    var sw = Math.round(BW * view.s), sh = Math.round(H * view.s);
    screen.style.width = sw + 'px';
    screen.style.height = sh + 'px';
    view.left = Math.round((vw - sw) / 2);
    view.top = Math.round((vh - sh) / 2);
    screen.style.left = view.left + 'px';
    screen.style.top = view.top + 'px';
    view.ox = (BW - W) / 2;
    if (!active()) return;                   // 沒顯示的那幾組不配置畫布，省記憶體
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(sw * dpr);
    canvas.height = Math.round(sh * dpr);
    view.k = canvas.width / BW;
    rebuild();
  }

  // ---------- 素材 ----------
  // 每種畫風有兩張圖：<畫風>.<副檔名> 是沒有名字的底圖，<畫風>-name.png 是名字的疊圖
  // （只有「有名字時不一樣」的像素，其他透明）。底圖先畫成一張滿版離屏 canvas，每幀只裁切貼上；
  // 疊圖用 nameT（0..1）的透明度蓋上去，名字就能淡入淡出。只有目前這一組會配置畫布
  STYLES.forEach(function (st) {
    if (st.kind !== 'img') return;
    st.img = new Image();
    st.img.onload = function () { if (active()) rebuild(); };
    st.img.src = ASSETS + st.file;
    st.ov = new Image();
    st.ov.onload = function () { if (active()) rebuild(); };
    st.ov.src = ASSETS + (st.nameFile || st.file.replace(/\.\w+$/, '-name.png'));
  });

  var layers = [];
  var overs = [];                            // 要先畫好的名字疊圖（ASCII、SVG）；其他畫風直接貼 st.ov
  function makeLayer() {
    var c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    var g = c.getContext('2d');
    g.setTransform(view.k, 0, 0, view.k, view.ox * view.k, 0);
    return { c: c, g: g };
  }
  function drawAscii(g, st) {
    var D = SW.ASCII[cfg.id], chars = D[st.chars], colors = D[st.colors];
    g.fillStyle = st.bg;
    g.fillRect(-view.ox, 0, W + 2 * view.ox, H);
    g.font = 'bold ' + (D.CH * 0.98) + 'px Consolas, "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    var last = '';
    for (var r = 0; r < D.rows; r++) {
      var line = chars[r], y = r * D.CH + D.CH / 2;
      for (var c = 0; c < D.cols; c++) {
        var ch = line.charAt(c);
        if (ch === ' ') continue;
        var col = '#' + colors[r].substr(c * 3, 3);
        if (col !== last) { g.fillStyle = col; last = col; }
        g.fillText(ch, c * D.CW + D.CW / 2, y);
      }
    }
  }
  function drawAsciiName(g, st) {            // 名字那一層：每格先用紙色蓋掉底下的原始碼，再畫字
    var D = SW.ASCII[cfg.id];
    g.font = 'bold ' + (D.CH * 0.98) + 'px Consolas, "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (var pass = 0; pass < 2; pass++) {
      g.fillStyle = pass ? '#' + D.nameK : st.bg;
      for (var r = 0; r < D.rows; r++) {
        var line = D.name[r];
        for (var c = 0; c < D.cols; c++) {
          var ch = line.charAt(c);
          if (ch === ' ') continue;
          if (pass) g.fillText(ch, c * D.CW + D.CW / 2, r * D.CH + D.CH / 2);
          else g.fillRect(c * D.CW, r * D.CH, D.CW, D.CH);
        }
      }
    }
  }
  function ready(im) { return im && im.complete && im.naturalWidth; }
  function drawImageLayer(g, st) {
    g.fillStyle = st.bg || '#000';           // 畫面比 16:9 寬時，圖左右兩邊補這個顏色
    g.fillRect(-view.ox, 0, W + 2 * view.ox, H);
    if (!ready(st.img)) return;
    g.imageSmoothingEnabled = st.smooth !== false;
    g.drawImage(st.img, 0, 0, W, H);
  }
  function rebuild() {
    if (!canvas.width || !active()) return;
    layers = STYLES.map(function (st) {
      var L = makeLayer();
      if (st.kind === 'ascii') drawAscii(L.g, st); else drawImageLayer(L.g, st);
      return L;
    });
    // SVG 每次貼都要重新算向量，太慢；ASCII 要一個字一個字畫。這兩種的名字先畫成 canvas
    overs = STYLES.map(function (st) {
      var L = null;
      if (st.kind === 'ascii') { L = makeLayer(); drawAsciiName(L.g, st); }
      else if (/\.svg$/.test(st.nameFile || '') && ready(st.ov)) { L = makeLayer(); L.g.drawImage(st.ov, 0, 0, W, H); }
      return L;
    });
    dirty = true;
  }
  function release() {                       // 離開這一組：等淡出結束後放掉畫布，省記憶體
    setTimeout(function () {
      if (active()) return;
      layers = []; overs = [];
      canvas.width = canvas.height = 0;
    }, 1000);
  }

  // ---------- 小工具 ----------
  function pathPoly(g, poly, dx, dy) {
    g.beginPath();
    for (var i = 0; i < poly.length; i++) {
      var x = poly[i][0] + (dx || 0), y = poly[i][1] + (dy || 0);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }
  function inPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function regionAt(x, y) {
    for (var i = 0; i < regions.length; i++) if (inPoly(x, y, regions[i].poly)) return i;
    return -1;
  }
  function toStage(e) {                      // 指標事件 → 舞台座標
    var p = Show.point(e);
    return [(p.x - view.left) / view.s - view.ox, (p.y - view.top) / view.s];
  }
  var HANDLE_R = 30;                         // 命中半徑（舞台座標）
  var TOUCH_R = 30;                          // 觸控時至少這麼大（CSS px）：手機上畫面縮得很小，30 個舞台單位只剩十幾 px
  function handleAt(x, y, touch) {
    var hr = touch ? Math.max(HANDLE_R, TOUCH_R / view.s) : HANDLE_R;
    var best = null, bd = hr * hr;
    for (var i = 0; i < NL; i++) for (var j = 0; j < 2; j++) {
      var p = uToPt(lines[i][j]);
      var d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bd) { bd = d; best = [i, j]; }
    }
    return best;
  }
  // 名字：顯示時要點到看得見的字（build.py 算好的 12 px 格子地圖），隱藏後點每行字的外框內就算
  var HITMAP = (SW.HIT || {})[cfg.id];
  function onName(x, y) {
    if (!HITMAP) return false;
    if (nameOn) {
      var row = HITMAP.map[Math.floor(y / HITMAP.cell)];
      return !!row && row.charAt(Math.floor(x / HITMAP.cell)) === '1';
    }
    return HITMAP.boxes.some(function (b) { return x >= b[0] - 24 && x <= b[2] + 24 && y >= b[1] - 24 && y <= b[3] + 24; });
  }
  // 每種畫風至少要佔畫面的 2%。沒有這個限制的話，線可以被推到貼著邊框或擠在角落，
  // 線和把手幾乎看不見，畫面只剩一種畫風、也沒有別塊可以交換，看起來像壞掉
  var MIN_AREA = W * H * 0.02;
  function allLevelsVisible() {
    var sum = [];
    for (var k = 0; k < NS; k++) sum.push(0);
    regions.forEach(function (rg) { sum[rg.level] += rg.area; });
    return sum.every(function (a) { return a >= MIN_AREA; });
  }
  function moveHandle(i, j, x, y) {
    var u = ptToU(x, y);
    var other = lines[i][1 - j];
    if (edgeOf(u) === edgeOf(other)) return false;          // 兩端不能在同一條邊
    var a = uToPt(u), b = uToPt(other);
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 120) return false;  // 太短
    var before = lines[i][j];
    lines[i][j] = u;
    computeRegions();
    if (!allLevelsVisible()) {                              // 會讓某種畫風消失：這一步不算
      lines[i][j] = before;
      computeRegions();
      return false;
    }
    if (hover && hover.kind === 'region') hover = null;   // 區塊重算後索引失效
    return true;
  }

  // ---------- 繪製 ----------
  var dirty = true;
  var hover = null;          // { kind:'handle', h } | { kind:'region', r }
  var drag = null;           // 區塊：{ kind:'region', from, start, cur, target }；端點：{ kind:'handle', h }
  var solo = -1;             // ≥ 0 時整個畫面只畫第幾種畫風（dev/preview.py 截圖檢查用）
  var wipes = [];            // { level, from, to, dir, t0 }
  var WIPE_MS = 650;
  var nameT = nameOn ? 1 : 0;                // 名字目前的不透明度
  var nameAnim = null;                       // { from, to, t0 }
  var NAME_MS = 420;
  var lineAnim = null;                       // 按 R 以後切線滑回預設位置：{ from, t0 }
  var LINE_MS = 450;

  function blitLayer(styleIdx, dx, dy) {     // 底圖，再疊上名字
    dx = dx || 0; dy = dy || 0;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, dx * view.k, dy * view.k);
    ctx.drawImage(layers[styleIdx].c, 0, 0);
    if (nameT > 0) {
      var st = STYLES[styleIdx];
      ctx.globalAlpha = nameT;
      if (overs[styleIdx]) {
        ctx.drawImage(overs[styleIdx].c, 0, 0);
      } else if (ready(st.ov)) {
        ctx.setTransform(view.k, 0, 0, view.k, (view.ox + dx) * view.k, dy * view.k);
        ctx.imageSmoothingEnabled = st.smooth !== false;
        ctx.drawImage(st.ov, 0, 0, W, H);
      }
    }
    ctx.restore();
  }
  function setName(on) {
    if (on === nameOn) return;
    nameOn = on;
    if (reduceMotion()) { nameT = on ? 1 : 0; nameAnim = null; }
    else nameAnim = { from: nameT, to: on ? 1 : 0, t0: performance.now() };
    dirty = true;
  }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function wipeFor(level) {
    for (var j = 0; j < wipes.length; j++) if (wipes[j].level === level) return wipes[j];
    return null;
  }

  function drawRegion(rg, now) {
    var w = wipeFor(rg.level);
    ctx.save();
    pathPoly(ctx, rg.poly);
    ctx.clip();
    if (!w || now < w.t0) {
      blitLayer(w ? w.from : assign[rg.level]);
    } else {
      var t = Math.min(1, (now - w.t0) / WIPE_MS), e = ease(t);
      blitLayer(w.from);
      var d = w.dir, lo = Infinity, hi = -Infinity;
      rg.poly.forEach(function (v) {
        var q = v[0] * d[0] + v[1] * d[1];
        if (q < lo) lo = q; if (q > hi) hi = q;
      });
      var b = lo + (hi - lo + 40) * e - 20;
      var nx = -d[1], ny = d[0], L = 4000, ax = d[0] * b, ay = d[1] * b;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax + nx * L, ay + ny * L);
      ctx.lineTo(ax - nx * L, ay - ny * L);
      ctx.lineTo(ax - nx * L - d[0] * L, ay - ny * L - d[1] * L);
      ctx.lineTo(ax + nx * L - d[0] * L, ay + ny * L - d[1] * L);
      ctx.closePath();
      ctx.clip();
      blitLayer(w.to);
      ctx.restore();
      if (t < 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.moveTo(ax + nx * L, ay + ny * L);
        ctx.lineTo(ax - nx * L, ay - ny * L);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }

  function outlineLevel(level, color, width) {
    regions.forEach(function (rg) {
      if (rg.level !== level) return;
      ctx.save();
      pathPoly(ctx, rg.poly);
      ctx.clip();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      pathPoly(ctx, rg.poly);
      ctx.stroke();
      ctx.restore();
    });
  }

  function draw(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!layers.length) return;
    if (solo >= 0) { blitLayer(solo); return; }      // 檢查用：整個畫面只畫一種畫風
    ctx.setTransform(view.k, 0, 0, view.k, view.ox * view.k, 0);

    regions.forEach(function (rg) { drawRegion(rg, now); });

    // 切線（外觀和 Cut-in 共用，見 js/grip.js）；正在拖或懸停的端點，它那條線一起加粗
    var hotH = drag && drag.kind === 'handle' ? drag.h : (!drag && hover && hover.kind === 'handle' ? hover.h : null);
    var px = 1 / view.s;                       // 一個 CSS px 的舞台長度
    lines.forEach(function (l, i) {
      var a = uToPt(l[0]), b = uToPt(l[1]);
      Grip.line(ctx, a[0], a[1], b[0], b[1], px, !!hotH && hotH[0] === i);
    });

    // 懸停／拖曳目標：同等級的所有區塊一起亮
    var lifted = drag && drag.kind === 'region' && drag.moved;
    if (lifted) {
      if (drag.target >= 0) outlineLevel(drag.target, '#ffd54a', 18);
    } else if (!drag && hover && hover.kind === 'region' && regions[hover.r]) {
      outlineLevel(regions[hover.r].level, 'rgba(255,255,255,0.9)', 10);
    }

    // 拿起的區塊跟著游標
    if (lifted) {
      var rg = regions[drag.from];
      var dx = drag.cur[0] - drag.start[0], dy = drag.cur[1] - drag.start[1];
      ctx.save();
      pathPoly(ctx, rg.poly);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      pathPoly(ctx, rg.poly, dx, dy);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
      ctx.save();
      pathPoly(ctx, rg.poly, dx, dy);
      ctx.clip();
      blitLayer(assign[rg.level], dx, dy);
      ctx.restore();
      ctx.strokeStyle = '#ffd54a';
      ctx.lineWidth = 6;
      pathPoly(ctx, rg.poly, dx, dy);
      ctx.stroke();
    }

    // 端點：邊框上的小半圓
    for (var i = 0; i < NL; i++) for (var j = 0; j < 2; j++) {
      var p = uToPt(lines[i][j]);
      Grip.knob(ctx, p[0], p[1], W, H, px, !!hotH && hotH[0] === i && hotH[1] === j);
    }
  }

  function loop(now) {
    if (!active()) { requestAnimationFrame(loop); return; }   // 不在這一組：暫停
    wipes = wipes.filter(function (w) { return now - w.t0 < WIPE_MS + 30; });
    if (nameAnim) {
      var t = Math.min(1, (now - nameAnim.t0) / NAME_MS);
      nameT = nameAnim.from + (nameAnim.to - nameAnim.from) * ease(t);
      if (t >= 1) nameAnim = null;
      dirty = true;
    }
    if (lineAnim) {
      var lt = Math.min(1, (now - lineAnim.t0) / LINE_MS), le = ease(lt);
      lines = lineAnim.from.map(function (l, i) {
        return l.map(function (u, j) { return lt >= 1 ? DEFAULT_LINES[i][j] : wrapU(u + arc(u, DEFAULT_LINES[i][j]) * le); });
      });
      if (lt >= 1) lineAnim = null;
      computeRegions();
      dirty = true;
    }
    if (dirty || wipes.length || drag) { draw(now); dirty = false; }
    requestAnimationFrame(loop);
  }

  // ---------- 回到預設（R）----------
  function arc(a, b) {                       // 沿邊框從 a 到 b 比較近的那一邊要走多少（有正負）
    var d = wrapU(b - a);
    return d > PER / 2 ? d - PER : d;
  }
  function reset() {
    endDrag(true);
    hover = null;
    setName(true);
    var now = performance.now();
    wipes = [];
    if (reduceMotion()) {
      lines = DEFAULT_LINES.map(function (l) { return l.slice(); });
      lineAnim = null;
      computeRegions();
    } else {
      lineAnim = { from: lines.map(function (l) { return l.slice(); }), t0: now };   // 切線滑回去
      for (var k = 0; k < NS; k++) {                                                  // 換過的畫風一塊一塊掃回來
        if (assign[k] !== cfg.assign[k]) wipes.push({ level: k, from: assign[k], to: cfg.assign[k], dir: [1, 0], t0: now + 70 * k });
      }
    }
    assign = cfg.assign.slice();
    setCursor();
    dirty = true;
  }

  // ---------- 交換 ----------
  function swapLevels(a, b, from, to) {
    var sa = assign[a], sb = assign[b];
    var dir = [to[0] - from[0], to[1] - from[1]];
    var len = Math.hypot(dir[0], dir[1]) || 1;
    dir = [dir[0] / len, dir[1] / len];
    assign[a] = sb; assign[b] = sa;
    if (!reduceMotion()) {
      var now = performance.now();
      wipes = wipes.filter(function (w) { return w.level !== a && w.level !== b; });
      wipes.push({ level: b, from: sb, to: sa, dir: dir, t0: now });
      wipes.push({ level: a, from: sa, to: sb, dir: [-dir[0], -dir[1]], t0: now + 90 });
    }
    dirty = true;
  }

  // ---------- 輸入 ----------
  function setCursor() {
    var c = 'grab';
    if (drag) c = drag.kind === 'handle' ? 'move' : 'grabbing';
    else if (hover && hover.kind === 'handle') c = 'move';
    else if (!hover) c = 'default';
    if (canvas.style.cursor !== c) canvas.style.cursor = c;
  }
  function hoverAt(s, touch) {
    var h = handleAt(s[0], s[1], touch);
    if (h) return { kind: 'handle', h: h };
    var r = regionAt(s[0], s[1]);
    return r >= 0 ? { kind: 'region', r: r } : null;
  }
  function sameHover(a, b) {
    if (!a || !b) return a === b;
    if (a.kind !== b.kind) return false;
    return a.kind === 'handle' ? (a.h[0] === b.h[0] && a.h[1] === b.h[1]) : a.r === b.r;
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (!Show.is(NAME) || lineAnim) return;                // 切線滑回預設的途中不接受拖動
    var touch = e.pointerType === 'touch';
    var s = toStage(e);
    var hv = hoverAt(s, touch);
    if (!hv) return;
    canvas.setPointerCapture(e.pointerId);
    if (hv.kind === 'handle') drag = { kind: 'handle', h: hv.h };
    else drag = { kind: 'region', from: hv.r, start: s, cur: s, target: -1, moved: false, cx: e.clientX, cy: e.clientY, slop: touch ? 10 : 6 };
    setCursor();
    dirty = true;
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag && !Show.is(NAME)) return;
    var s = toStage(e);
    if (drag && drag.kind === 'handle') {
      if (moveHandle(drag.h[0], drag.h[1], s[0], s[1])) dirty = true;
    } else if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < drag.slop) return;   // 還沒超過 6 px（觸控 10 px）：當作點一下
      drag.moved = true;
      drag.cur = s;
      var lv = (s[0] >= 0 && s[0] <= W && s[1] >= 0 && s[1] <= H) ? levelAt(s[0], s[1]) : -1;
      drag.target = (lv === regions[drag.from].level) ? -1 : lv;
    } else {
      var hv = hoverAt(s, e.pointerType === 'touch');
      if (!sameHover(hv, hover)) { hover = hv; dirty = true; setCursor(); }
    }
  });
  function endDrag(cancel) {
    if (!drag) return;
    var d = drag;
    drag = null;
    if (d.kind === 'handle') {
      /* 端點放開：位置已經在拖的時候更新了 */
    } else if (!cancel && !d.moved) {
      if (onName(d.start[0], d.start[1])) setName(!nameOn);     // 沒拖動 = 點一下：開關名字
    } else if (!cancel && d.target >= 0) {
      swapLevels(regions[d.from].level, d.target, d.start, d.cur);
    }
    setCursor();
    dirty = true;
  }
  canvas.addEventListener('pointerup', function () { endDrag(false); });
  canvas.addEventListener('pointercancel', function () { endDrag(true); });
  canvas.addEventListener('pointerleave', function () {
    if (!drag && hover) { hover = null; dirty = true; setCursor(); }
  });

  window.addEventListener('keydown', function (e) {
    if (!Show.is(NAME) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;   // Ctrl + R 是瀏覽器的重新整理，不攔
    if (e.key === 'r' || e.key === 'R') reset();
  });
  window.addEventListener('resize', layout);
  Show.on(NAME, {
    enter: function () { layout(); },
    leave: function () { endDrag(true); hover = null; release(); }   // 拖到一半按 Enter：放棄這次拖曳
  });
  computeRegions();
  layout();
  requestAnimationFrame(loop);

  // 測試用：SW.debug.<角色>
  SW.debug[cfg.id] = {
    view: view,
    lines: function () { return lines.map(function (l) { return [uToPt(l[0]), uToPt(l[1])]; }); },
    regions: function () { return regions.map(function (r) { return { level: r.level, area: Math.round(r.area) }; }); },
    assign: function () { return assign.slice(); },
    layers: function () { return layers.length; },
    name: function () { return { on: nameOn, t: nameT }; },
    onName: onName,
    solo: function (i) { solo = i; dirty = true; },
    reset: reset,
    moveHandle: function (i, j, x, y) { var ok = moveHandle(i, j, x, y); dirty = true; return ok; }
  };
};
