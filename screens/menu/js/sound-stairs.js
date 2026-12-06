/* 聲音頁台階的幾何（全域 SoundStairs）：網頁（screens/menu/js/sound.js）和預先渲染台階圖的腳本（screens/menu/dev/render_stairs.py）共用這一份，
   兩邊算出來的位置才會一樣。改了這裡的參數要重跑 render_stairs.py。

   台階的位置沿用使用者給的原型（dev/src/sound-stairs.zip）：台階是真正的 3D 長方形，用針孔相機投影到畫面上（設計座標 1672 × 941），
   相機和樓梯的參數是用原圖上量到的點最小平方擬合出來的。樓梯每一階往前 P、往上 H，逐階轉一個角度，是一條弧線。

     SoundStairs.treads(n)  前 n 階在畫面上的四個角 { FL, FR, BR, BL }（前緣左右、後緣右左），
                            加上 3D 的前緣兩端 fl、fr 和往前的方向 v（字立起來時重新投影用）、fadeR（右端要不要淡出）
     SoundStairs.project(p) 3D 的點 → 畫面上的點
     SoundStairs.box(q)     一階台階圖的範圍 { x, y, w, h }：四個角的外框再往外留 PAD（柔光和光暈），裁在畫面裡、取整數 px */
window.SoundStairs = (function () {
  var CAM = { yaw: 0.0010, pitch: -0.0646, roll: -0.0243, f: 1100.74 };
  var STAIR = { x0: -1.2058, y0: -1.0537, z0: 2.4768, W: 2.7865, D: 0.5966, P: 1.8078, H: 0.1141, th: 0.2587, th2: -0.0152, h2: 0.1154 };
  var PAD = { x: 24, top: 36, bottom: 56 };      // 柔光（模糊 14 px 的橢圓，往下偏）和亮線光暈要的空間
  var SW = 1672, SH = 941;

  function rotMat(c) {
    var cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), cr = Math.cos(c.roll), sr = Math.sin(c.roll);
    var Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Rx = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]], Rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
    function mul(A, B) { return A.map(function (r) { return B[0].map(function (_, j) { return r.reduce(function (t, v, k) { return t + v * B[k][j]; }, 0); }); }); }
    return mul(Rz, mul(Rx, Ry));
  }
  var R = rotMat(CAM);
  function project(p) {
    var x = p[0], y = p[1], z = p[2];
    var X = R[0][0] * x + R[0][1] * y + R[0][2] * z, Y = R[1][0] * x + R[1][1] * y + R[1][2] * z;
    var Z = Math.max(0.05, R[2][0] * x + R[2][1] * y + R[2][2] * z);
    return [836 + CAM.f * X / Z, 470.5 - CAM.f * Y / Z];
  }
  function treads(n) {
    var out = [], p = [STAIR.x0, STAIR.y0, STAIR.z0];
    function add(a, b, s) { return [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]]; }
    for (var k = 0; k < n; k++) {
      var phi = k * STAIR.th + k * k * STAIR.th2;
      var v = [Math.sin(phi), 0, Math.cos(phi)], u = [Math.cos(phi), 0, -Math.sin(phi)];
      if (k > 0) p = [p[0] + STAIR.P * v[0], p[1] + STAIR.H * (1 + STAIR.h2 * k), p[2] + STAIR.P * v[2]];
      var FL = add(p, u, -STAIR.W / 2), FR = add(p, u, STAIR.W / 2), BR = add(FR, v, STAIR.D), BL = add(FL, v, STAIR.D);
      out.push({ FL: project(FL), FR: project(FR), BR: project(BR), BL: project(BL), fadeR: k >= 1 && k <= 3, fl: FL, fr: FR, v: v });
    }
    return out;
  }
  function box(q) {
    var xs = [q.FL[0], q.FR[0], q.BR[0], q.BL[0]], ys = [q.FL[1], q.FR[1], q.BR[1], q.BL[1]];
    var x0 = Math.max(0, Math.floor(Math.min.apply(null, xs) - PAD.x)), x1 = Math.min(SW, Math.ceil(Math.max.apply(null, xs) + PAD.x));
    var y0 = Math.max(0, Math.floor(Math.min.apply(null, ys) - PAD.top)), y1 = Math.min(SH, Math.ceil(Math.max.apply(null, ys) + PAD.bottom));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  return { CAM: CAM, STAIR: STAIR, project: project, treads: treads, box: box, COUNT: 8 };
})();
