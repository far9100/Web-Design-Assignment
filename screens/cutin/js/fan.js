/* 畫面分割：一個起點、三條線，把畫面切成「目前／下一個／上一個」三塊。

   - 起點一定在邊框上（只能沿邊框移動）；線從起點出發，終點也在邊框上。
   - 第三個終點 e[2] 永遠和起點重合（長度 0），所以畫面上永遠只有兩條線，剛好切成三塊。
     （起點在邊框上時若三條線都看得見，起點兩側會被切成四塊，所以不允許。）
   - 終點用「周長座標」t 表示：從左上角出發、順時針沿邊框走的距離（0 ≤ t < P = 2W + 2H）。
   - 長方形是凸的，所以從框內任何一點看出去，三個終點繞起點的順序就是 t 的順序。
     因此三塊永遠是「起點 + 一段邊框」圍成的多邊形：
       第 0 塊 t0 → t1（目前）、第 1 塊 t1 → t2（下一個）、第 2 塊 t2 → t0（上一個）。
   - 換角色：三個終點同時沿邊框走到前一個（或後一個）終點的位置，整組像繞著起點轉一格。
   - 分界畫成撕紙邊（見「撕邊」一節）：命中測試和拖動仍然用直線算，只有畫出來的邊是不規則的。 */
CI.Fan = (function () {
  var W = CI.W, H = CI.H, P = 2 * (W + H);
  var CORNERS = [0, W, W + H, 2 * W + H];
  var OFFSET = [0, 1, -1];        // 第 k 塊顯示的角色 = 目前角色 + OFFSET[k]
  var GAP = 120;                  // 相鄰兩個終點沿邊框至少隔多遠：每一塊都留得夠大，永遠點得到、拖得回來

  function wrapT(t) { return ((t % P) + P) % P; }
  function cw(a, b) { return wrapT(b - a); }          // 從 a 順時針沿邊框走到 b 的距離

  /* 周長座標 → 邊框上的點 */
  function ptAt(t) {
    t = wrapT(t);
    if (t < W) return { x: t, y: 0 };
    if (t < W + H) return { x: W, y: t - W };
    if (t < 2 * W + H) return { x: W - (t - W - H), y: H };
    return { x: 0, y: H - (t - 2 * W - H) };
  }

  /* 邊框上離 (x, y) 最近的點的周長座標 */
  function tNear(x, y) {
    x = CI.clamp(x, 0, W); y = CI.clamp(y, 0, H);
    var d = [y, W - x, H - y, x];                      // 到上、右、下、左邊的距離
    var m = d.indexOf(Math.min(d[0], d[1], d[2], d[3]));
    if (m === 0) return x;
    if (m === 1) return W + y;
    if (m === 2) return W + H + (W - x);
    return wrapT(2 * W + H + (H - y));
  }

  /* 從起點朝 (x, y) 的方向射出去，碰到邊框的位置（拖線的身體時用） */
  function tToward(st, x, y) {
    var dx = x - st.vx, dy = y - st.vy;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return null;
    var s = Infinity;
    if (dx > 0) s = Math.min(s, (W - st.vx) / dx);
    if (dx < 0) s = Math.min(s, -st.vx / dx);
    if (dy > 0) s = Math.min(s, (H - st.vy) / dy);
    if (dy < 0) s = Math.min(s, -st.vy / dy);
    return tNear(st.vx + dx * s, st.vy + dy * s);
  }

  /* 三個終點是否合法：三個數字、依順時針排列、彼此至少隔 GAP */
  CI.validEnds = function (e) {
    if (!Array.isArray(e) || e.length !== 3) return false;
    for (var k = 0; k < 3; k++) if (typeof e[k] !== 'number' || !isFinite(e[k])) return false;
    var a = cw(e[0], e[1]), b = cw(e[1], e[2]), c = cw(e[2], e[0]);
    return Math.abs(a + b + c - P) < 0.5 && a >= GAP - 0.5 && b >= GAP - 0.5 && c >= GAP - 0.5;
  };

  /* 把第 k 個終點限制在兩個鄰居之間（不能越過鄰居，也不能貼得太近） */
  function constrain(st, k, t) {
    // 用「從前一個鄰居順時針走多遠」來算，鄰居貼得很緊時才不會因為浮點誤差把範圍算成整圈
    var prev = st.e[(k + 2) % 3], span = cw(prev, st.e[(k + 1) % 3]);
    var lo = GAP, hi = Math.max(GAP, span - GAP), off = cw(prev, t);
    if (off < lo || off > hi) off = (off - hi) < (P - off + lo) && off > hi ? hi : lo;   // 超出範圍：貼到比較近的那一端
    return wrapT(prev + off);
  }

  /* 轉動到 f（0..1）時的三個分界：每個終點逆時針往前一個終點的位置走 */
  function bounds(st, f) {
    var e = st.e;
    return [0, 1, 2].map(function (k) {
      return f ? wrapT(e[k] - cw(e[(k + 2) % 3], e[k]) * f) : e[k];
    });
  }

  /* 起點 + 從 ta 順時針到 tb 這段邊框（含經過的角落）圍成的多邊形 */
  function polygon(st, ta, tb) {
    var d = cw(ta, tb), pts = [{ x: st.vx, y: st.vy }, ptAt(ta)];
    CORNERS.map(function (c) { return cw(ta, c); })
      .filter(function (dc) { return dc > 0 && dc < d; })
      .sort(function (a, b) { return a - b; })
      .forEach(function (dc) { pts.push(ptAt(ta + dc)); });
    pts.push(ptAt(tb));
    return pts;
  }

  function inPoly(pts, x, y) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function segDist(ax, ay, bx, by, x, y) {
    var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    var t = L ? CI.clamp(((x - ax) * dx + (y - ay) * dy) / L, 0, 1) : 0;
    return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
  }

  /* 把手就在邊框上（畫成貼齊邊框的半圓，見 js/grip.js） */
  function handleAt(t) { return ptAt(t); }
  function lineLen(st, t) { var p = ptAt(t); return Math.hypot(p.x - st.vx, p.y - st.vy); }
  function vertexAt(st) { return { x: st.vx, y: st.vy }; }

  /* ---------- 命中測試 ---------- */

  /* 點到哪一塊：0 = 目前（中間），1 = 下一個，-1 = 上一個 */
  function zone(st, x, y) {
    for (var k = 0; k < 3; k++) {
      if (inPoly(polygon(st, st.e[k], st.e[(k + 1) % 3]), x, y)) return OFFSET[k];
    }
    return 0;
  }

  /* 游標下的可拖動物件：{ kind: 'vertex' } / { kind: 'end', k } / { kind: 'line', k } / null。
     把手優先於線；長度為 0 的線（終點和起點重合）沒有自己的把手，要先把起點拖開。 */
  function pick(st, x, y, tol) {
    var best = null, bd = tol * 1.8, d, k, v = vertexAt(st);
    d = Math.hypot(x - v.x, y - v.y);
    if (d < bd) { best = { kind: 'vertex' }; bd = d; }
    for (k = 0; k < 3; k++) {
      if (lineLen(st, st.e[k]) < 2) continue;
      var h = handleAt(st.e[k]);
      d = Math.hypot(x - h.x, y - h.y);
      if (d < bd) { best = { kind: 'end', k: k }; bd = d; }
    }
    if (best) return best;
    bd = tol;
    for (k = 0; k < 3; k++) {
      if (lineLen(st, st.e[k]) < 2) continue;
      var p = ptAt(st.e[k]);
      d = segDist(st.vx, st.vy, p.x, p.y, x, y);
      if (d < bd) { best = { kind: 'line', k: k }; bd = d; }
    }
    return best;
  }

  /* ---------- 拖動 ---------- */

  /* 起點：沿邊框移動（邊框上離游標最近的點）。e[2] 跟著起點走；
     碰到另外兩個終點時推著它們一起走（保持間隔 GAP），所以起點可以繞到邊框任何地方。 */
  function moveVertex(st, x, y) {
    var t0 = st.e[2], t = tNear(x, y);
    var d = cw(t0, t); if (d > P / 2) d -= P;          // 起點這一步順時針走了多少（負的是逆時針）
    var a = cw(t0, st.e[0]) - d, b = cw(t0, st.e[1]) - d;   // 兩個終點相對新起點的順時針距離
    if (d > 0) { a = Math.max(a, GAP); b = Math.max(b, a + GAP); }
    else { b = Math.min(b, P - GAP); a = Math.min(a, b - GAP); }
    st.e = [wrapT(t + a), wrapT(t + b), t];
    var p = ptAt(t); st.vx = p.x; st.vy = p.y;
  }

  /* 讀檔後整理：起點投影到邊框上、e[2] 和起點重合；不合法就回傳 false */
  CI.fixVertex = function (st) {
    var t = tNear(st.vx, st.vy), p = ptAt(t);
    st.vx = p.x; st.vy = p.y;
    if (!CI.validEnds(st.e)) return false;
    st.e = st.e.slice(); st.e[2] = t;
    return CI.validEnds(st.e);
  };

  /* 終點：拖把手 = 邊框上離游標最近的點；拖線的身體 = 從起點朝游標方向射到邊框的點。
     e[2] 黏在起點上，不能單獨拖。 */
  function moveEnd(st, k, x, y, byLine) {
    if (k === 2) return;
    var t = byLine ? tToward(st, x, y) : tNear(x, y);
    if (t == null) return;
    st.e[k] = constrain(st, k, t);
  }

  /* ---------- 撕邊 ----------
     三塊像三張疊起來的紙：每條線的逆時針那一側是上層、順時針那一側是下層
     （預設構圖裡就是「上方蓋住中間、中間蓋住下方」）。上層沿著線被撕開：
       edge   紙的邊緣（不規則）
       print  印刷面的邊緣，比 edge 往上層退一點；兩者之間露出紙的白色毛邊
       mid    毛邊裡的一條分界，靠印刷面那一半顏色略深
     撕痕的形狀跟著線的位置變：終點或起點沿邊框每移動 TEAR.cell px，就換成另一道完全不同的撕痕，
     中間平滑地變形（拖的時候看起來像一路重新撕開）。作法是把邊框切成一格一格，每一格有自己的一組
     亂數，形狀是相鄰幾格的加權混合（見 cells、tear 的 mix）。
     id 是這條線的編號（draw 裡用 base + k）：換角色後同一個位置的撕痕也會不一樣。
     SALT 是每次載入網頁抽一次的亂數：重新整理後整組撕痕都換新的；同一次載入裡，
     同樣的位置、同一個角色還是同一道（切到別組畫面再回來也不變）。 */
  var SALT = Math.random() * 1000;
  var TEAR = {
    step: 4,            // 每隔多少 px 取一個點
    cell: 40,           // 線的端點沿邊框移動多少 px，撕痕就完全換一個樣子（要能整除周長 5000）
    ext: 60,            // 超出終點多長（畫到邊框外，邊框上才不會露出缺口）
    paper: '#f6f2e9',   // 毛邊的顏色
    fibre: 'rgba(104, 90, 72, 0.16)',
    shadow: [[38, 0.05], [26, 0.07], [16, 0.09], [9, 0.11], [4, 0.14]]   // 影子：[線寬, 不透明度]，由寬到窄疊起來
  };
  function hash(i, seed) {
    var x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function noise1(x, seed) {                   // -1..1，平滑
    var i = Math.floor(x), f = x - i;
    f = f * f * (3 - 2 * f);
    return CI.lerp(hash(i, seed), hash(i + 1, seed), f) * 2 - 1;
  }

  /* 終點在 t、起點在 tv 時，要混合哪幾組亂數：[{ seed, w }]，權重合計 = w。
     t 和 tv 各落在兩格之間，所以是 2 × 2 = 4 組；格子編號繞邊框一圈會接回來 */
  function cells(t, tv, w) {
    var n = Math.round(P / TEAR.cell), out = [];
    var y = wrapT(t) / TEAR.cell, z = wrapT(tv) / TEAR.cell;
    var iy = Math.floor(y), iz = Math.floor(z), fy = CI.ease(y - iy), fz = CI.ease(z - iz);
    [[0, 0, (1 - fy) * (1 - fz)], [1, 0, fy * (1 - fz)], [0, 1, (1 - fy) * fz], [1, 1, fy * fz]].forEach(function (q) {
      if (q[2] * w > 0.0005) out.push({ seed: ((iy + q[0]) % n) * 12.9898 + ((iz + q[1]) % n) * 78.233, w: q[2] * w });
    });
    return out;
  }

  /* 從起點到周長座標 t 的那條線的撕邊；線的長度是 0 時回傳 null。
     mix：要混合的亂數組（cells 的結果，可以接起來）。幾組獨立的亂數直接平均，起伏會變小，
     所以權重除以「平方和的平方根」，混合到一半時撕痕才不會變平 */
  function tear(st, t, id, mix) {
    var norm = 0, q;
    for (q = 0; q < mix.length; q++) norm += mix[q].w * mix[q].w;
    norm = Math.sqrt(norm) || 1;
    function noise(x, off) {                   // -1..1 左右（混合後偶爾略超出）
      for (var v = 0, j = 0; j < mix.length; j++) v += mix[j].w * noise1(x, SALT + id * 5.31 + mix[j].seed + off);
      return v / norm;
    }
    function noise01(x, off) { return CI.clamp(noise(x, off) * 0.5 + 0.5, 0, 1); }

    var p = ptAt(t), dx = p.x - st.vx, dy = p.y - st.vy, len = Math.hypot(dx, dy);
    if (len < 2) return null;
    dx /= len; dy /= len;
    var nx = -dy, ny = dx;                     // 法線：指向順時針那一側（下層）
    var k = CI.clamp(len / 220, 0, 1);          // 很短的線（轉動時縮回起點的那條）撕痕跟著變小
    var tr = { vx: st.vx, vy: st.vy, dx: dx, dy: dy, nx: nx, ny: ny, k: k, edge: [], print: [], mid: [] };
    for (var d = 0, end = len + TEAR.ext; ; d += TEAR.step) {
      if (d > end) d = end;
      var grow = CI.ease(CI.clamp(d / 70, 0, 1));                 // 起點附近收攏成一點
      var a = k * grow * (9 * noise(d / 110, id) + 4 * noise(d / 27, id + 17) + 1.6 * noise(d / 6.5, id + 31));
      var wide = noise01(d / 55, id + 53);
      var w = k * Math.min(1, d / 14) * (2.5 + 15 * wide * wide + 2.2 * noise01(d / 8, id + 71));
      var m = w * (0.3 + 0.45 * noise01(d / 13, id + 97));
      var bx = st.vx + dx * d, by = st.vy + dy * d;
      tr.edge.push({ x: bx + nx * a, y: by + ny * a });
      tr.print.push({ x: bx + nx * (a - w), y: by + ny * (a - w) });
      tr.mid.push({ x: bx + nx * (a - m), y: by + ny * (a - m) });
      if (d >= end) break;
    }
    return tr;
  }

  /* 一條不規則的線把整個平面分成兩半，取其中一半當路徑：side = 1 順時針那一側（下層），-1 另一側 */
  function sidePath(c, tr, curve, side) {
    var FAR = 5000, i, last = curve[curve.length - 1];
    var ox = side * tr.nx * FAR, oy = side * tr.ny * FAR;
    var ax = tr.vx - tr.dx * FAR, ay = tr.vy - tr.dy * FAR;         // 往起點後面延伸（一定在邊框外）
    var bx = last.x + tr.dx * FAR, by = last.y + tr.dy * FAR;
    c.beginPath();
    c.moveTo(ax, ay);
    for (i = 0; i < curve.length; i++) c.lineTo(curve[i].x, curve[i].y);
    c.lineTo(bx, by);
    c.lineTo(bx + ox, by + oy);
    c.lineTo(ax + ox, ay + oy);
    c.closePath();
  }

  /* 裁成一塊：trA 是逆時針那一側的邊界、trB 是順時針那一側的邊界；null 表示那一側就是邊框。
     起點在邊框上，每一塊的夾角不會超過 180°，所以兩個半平面的交集就是這一塊。
     相鄰兩塊都裁在 print 上，接縫由之後畫的毛邊蓋住 */
  function clipSector(c, trA, trB) {
    if (trA) { sidePath(c, trA, trA.print, 1); c.clip(); }
    if (trB) { sidePath(c, trB, trB.print, -1); c.clip(); }
  }

  /* 一條撕邊：先在下層畫影子，再畫上層露出來的白色毛邊 */
  function drawTear(c, tr) {
    var i, e = tr.edge, pr = tr.print, md = tr.mid;
    // 影子：只落在紙邊以外（下層那一側），往下層和畫面下方偏一點
    c.save();
    sidePath(c, tr, e, 1); c.clip();
    c.translate(tr.nx * 2.5, tr.ny * 2.5 + 1.5);
    c.beginPath();
    c.moveTo(e[0].x, e[0].y);
    for (i = 1; i < e.length; i++) c.lineTo(e[i].x, e[i].y);
    c.lineJoin = 'round'; c.lineCap = 'round';
    TEAR.shadow.forEach(function (sh) {
      c.strokeStyle = 'rgba(0,0,0,' + sh[1] + ')';
      c.lineWidth = sh[0] * tr.k;
      c.stroke();
    });
    c.restore();

    // 毛邊：edge 和 print 之間（往印刷面多蓋 0.8px，遮住兩塊的接縫）
    c.beginPath();
    c.moveTo(e[0].x, e[0].y);
    for (i = 1; i < e.length; i++) c.lineTo(e[i].x, e[i].y);
    for (i = pr.length - 1; i >= 0; i--) c.lineTo(pr[i].x - tr.nx * 0.8, pr[i].y - tr.ny * 0.8);
    c.closePath();
    c.fillStyle = TEAR.paper;
    c.fill();
    // 紙纖維：靠印刷面那一半略深，毛邊看起來才有厚度
    c.beginPath();
    c.moveTo(md[0].x, md[0].y);
    for (i = 1; i < md.length; i++) c.lineTo(md[i].x, md[i].y);
    for (i = pr.length - 1; i >= 0; i--) c.lineTo(pr[i].x, pr[i].y);
    c.closePath();
    c.fillStyle = TEAR.fibre;
    c.fill();
  }

  /* ---------- 繪製 ---------- */

  /* 單一角色、單一階段的完整畫面。圖層：背景 → 上排字 → 角色 → 下排字（角色夾在兩排字中間） */
  var textA = 1;                  // 兩排字的不透明度（字幕開關淡入淡出），draw() 每次從 view.text 取
  function setFont(c) {
    c.font = CI.FONT;
    c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = CI.LETTER_SPACING;
  }
  function text(c, t, color) {
    if (textA < 0.002) return;
    var a = c.globalAlpha;
    setFont(c);
    c.textAlign = t.align || 'left';
    c.fillStyle = color;
    c.globalAlpha = a * textA;
    c.fillText(t.text, t.x, t.y);
    c.globalAlpha = a;
    c.textAlign = 'left';
  }

  /* (x, y) 是否落在角色 ch 的名字（下排字）上（字幕隱藏時也一樣算，點原來的位置才能叫回來）。
     上排字不算：它很大、橫過整個畫面，又大半被角色遮住，算進去的話中間幾乎點不到「換畫風」 */
  var mctx = document.createElement('canvas').getContext('2d');
  function textHit(ch, x, y) {
    var PAD = 12;
    setFont(mctx);
    return [ch.bottom].some(function (t) {
      var m = mctx.measureText(t.text);
      var asc = m.actualBoundingBoxAscent || CI.FONT_SIZE * 0.72;
      var desc = m.actualBoundingBoxDescent || CI.FONT_SIZE * 0.05;
      var left = t.align === 'right' ? t.x - m.width : t.x - (m.actualBoundingBoxLeft || 0);
      var right = t.align === 'right' ? t.x : t.x + m.width;
      return x >= left - PAD && x <= right + PAD && y >= t.y - asc - PAD && y <= t.y + desc + PAD;
    });
  }

  /* 一個角色用某種畫風（look，見 styles.js）畫成完整的一格 */
  function comp(c, ch, look) {
    var t = ch.theme;
    c.fillStyle = CI.css(look.bg(t));
    c.fillRect(0, 0, W, H);
    if (look.plate) look.plate(c, W, H);
    text(c, ch.top, CI.css(look.top(t)));
    c.drawImage(CI.img[ch.id][look.id], 0, 0, W, H);
    text(c, ch.bottom, CI.css(look.bottom(t)));
  }

  function clearBuf(buf) {
    buf.save();
    buf.setTransform(1, 0, 0, 1, 0, 0);
    buf.clearRect(0, 0, buf.canvas.width, buf.canvas.height);
    buf.restore();
  }

  /* 一塊：側邊配色（side）和中間畫風之間交叉淡化，m = 離中間多近（0 側邊 … 1 中間）。
     中間畫風本身也可能正在換：sty = { a: 舊畫風, b: 新畫風, t: 0..1 }。
     trA、trB：這一塊兩側的撕邊（見 clipSector）。
     bufs：兩個暫存畫布，先把中間畫風合成好再整片淡入，比例才正確 */
  function panel(c, bufs, trA, trB, ch, side, m, sty, hover) {
    var fading = sty.t > 0.002;
    c.save();
    clipSector(c, trA, trB);
    if (m < 0.998) comp(c, ch, side);
    if (m >= 0.998) {
      comp(c, ch, sty.a);
      if (fading) layer(c, bufs[1], ch, sty.b, sty.t);
    } else if (m > 0.002) {
      var b0 = bufs[0];
      clearBuf(b0); comp(b0, ch, sty.a);
      if (fading) layer(b0, bufs[1], ch, sty.b, sty.t);
      c.globalAlpha = m;
      c.drawImage(b0.canvas, 0, 0, W, H);
      c.globalAlpha = 1;
    }
    if (hover) {
      c.fillStyle = 'rgba(255,255,255,0.10)';
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  }

  /* 在暫存畫布畫好一格，再以 alpha 疊到 dst 上 */
  function layer(dst, buf, ch, look, alpha) {
    clearBuf(buf); comp(buf, ch, look);
    dst.globalAlpha = alpha;
    dst.drawImage(buf.canvas, 0, 0, W, H);
    dst.globalAlpha = 1;
  }

  /* 整個場景
     view: { shown, style: { a, b, t }, hoverZone, hot, ui }
       style：中間畫風（CI.STYLES 的索引；a 換到 b，進度 t），全域設定，每個角色都一樣
       hot：游標下的把手或線（pick 的結果），ui：線和把手的不透明度 0..1，px：一個 CSS px 的舞台長度
     bufs：兩個和主畫布同尺寸的暫存畫布 */
  function draw(c, bufs, st, view) {
    var N = CI.CHARS.length;
    var base = Math.floor(view.shown), f = view.shown - base;
    var settled = f < 0.001;
    var B = bounds(st, settled ? 0 : f);
    textA = view.text == null ? 1 : view.text;

    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);

    var sty = { a: CI.STYLES[view.style.a], b: CI.STYLES[view.style.b], t: view.style.t };
    // 三條線的撕邊。形狀由線的位置決定：靜止時就是自己的位置；轉動中每條線從 e[j] 走到前一個終點，
    // 形狀也從起點的樣子平滑變到終點的樣子（不跟著途中的每個位置變，轉動時才不會亂閃）。
    // 編號用 base + j：轉完一格後第 1 條線變成第 0 條，編號不變，形狀接得上
    var T = [0, 1, 2].map(function (j) {
      var mix = settled ? cells(st.e[j], st.e[2], 1)
        : cells(st.e[j], st.e[2], 1 - f).concat(cells(st.e[(j + 2) % 3], st.e[2], f));
      return tear(st, B[j], base + j, mix);
    });
    for (var k = 0; k < 3; k++) {
      // 離中間多近：第 0 塊從中間轉到上方（淡成代表色），第 1 塊從下方轉進中間（霓虹淡成目前畫風），
      // 第 2 塊（上方）繞到下方
      var m = k === 0 ? 1 - f : k === 1 ? f : 0;
      var side = k === 1 ? CI.SIDE.next : CI.SIDE.prev;
      var off = OFFSET[k];
      var i = CI.mod(base + off, N);
      var hover = settled && view.hoverZone !== 0 && off === view.hoverZone;
      var tv = st.e[2];
      if (!settled && k === 2 && cw(B[2], tv) > 0.5 && cw(B[2], tv) < cw(B[2], B[0]) - 0.5) {
        // 轉動中：這一塊跨過起點，被起點分成兩片（不相連）。
        // 起點之前那片是從下方轉進來的新角色（下一個的下一個，霓虹），起點之後那片是正要轉出去的舊角色（代表色）
        panel(c, bufs, T[2], null, CI.CHARS[CI.mod(base + 2, N)], CI.SIDE.next, 0, sty, false);
        panel(c, bufs, null, T[0], CI.CHARS[i], CI.SIDE.prev, 0, sty, false);
        continue;
      }
      panel(c, bufs, T[k], T[(k + 1) % 3], CI.CHARS[i], side, m, sty, hover);
    }
    T.forEach(function (tr) { if (tr) drawTear(c, tr); });

    if (view.ui < 0.002) return;

    // 線和把手：外觀和畫風交換共用（js/grip.js）
    var hot = view.hot, px = view.px || 1;
    c.save();
    c.globalAlpha = view.ui;
    for (k = 0; k < 3; k++) {
      var p = ptAt(B[k]);
      if (Math.hypot(p.x - st.vx, p.y - st.vy) < 2) continue;
      var on = hot && hot.k === k && (hot.kind === 'line' || hot.kind === 'end');
      Grip.line(c, st.vx, st.vy, p.x, p.y, px, on);
    }
    if (settled) {
      for (k = 0; k < 3; k++) {
        if (lineLen(st, B[k]) < 2) continue;
        var h = handleAt(B[k]);
        Grip.knob(c, h.x, h.y, W, H, px, hot && hot.kind === 'end' && hot.k === k);
      }
    }
    Grip.knob(c, st.vx, st.vy, W, H, px, hot && hot.kind === 'vertex');
    c.restore();
  }

  return {
    zone: zone, pick: pick, moveVertex: moveVertex, moveEnd: moveEnd, draw: draw,
    ptAt: ptAt, textHit: textHit
  };
})();
