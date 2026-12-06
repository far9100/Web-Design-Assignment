/* 共用的「可拖動切線」外觀：畫風交換、Cut-in、偏振片都用這一套，看起來一樣。

   - 線：2px 白線，外面一圈淡淡的暗邊（落在淺色背景上也看得到）；拖動或懸停時加粗。
   - 把手：貼在邊框上的小半圓，平的一邊貼齊邊框、圓的一邊朝畫面內，不會被邊框切掉。
     懸停或拖動時放大一點。
   - 圓點：不在邊框上的把手（偏振片的縮放、旋轉把手）用整個圓，大小、顏色和半圓一樣。

   尺寸都以「螢幕上的 CSS px」為準，不論畫面縮放多少看起來都一樣大。
   呼叫時傳 px = 一個 CSS px 等於多少舞台座標（舞台座標 ÷ CSS px），其他座標照舊用舞台座標。
   這裡只負責「畫」；命中範圍（多近算點到）由各畫面自己決定，可以比看到的把手大很多。 */
window.Grip = (function () {
  var LINE = 2, LINE_ON = 3.5;   // 白線粗細（CSS px）
  var HALO = 2;                  // 暗邊比白線多出的寬度
  var R = 4.5, R_ON = 6.5;       // 半圓半徑（CSS px）
  if (window.Show && Show.coarse) { R = 6.5; R_ON = 10; }   // 手機：手指會遮住，大一點才看得到
  function radius(on) { return on ? R_ON : R; }

  /* (x, y) 最近的那條邊往畫面內的方向；W、H 是舞台大小 */
  function inward(x, y, W, H) {
    var d = [y, W - x, H - y, x];
    var m = 0;
    for (var i = 1; i < 4; i++) if (d[i] < d[m]) m = i;
    return [[0, 1], [-1, 0], [0, -1], [1, 0]][m];
  }

  /* 一條切線 (ax, ay) → (bx, by)；on = 懸停或拖動中 */
  function line(c, ax, ay, bx, by, px, on) {
    var w = on ? LINE_ON : LINE;
    c.save();
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.lineWidth = (w + HALO) * px;
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.stroke();
    c.lineWidth = w * px;
    c.strokeStyle = '#fff';
    c.stroke();
    c.restore();
  }

  /* 邊框上 (x, y) 的把手：小半圓，圓的一邊朝畫面內 */
  function knob(c, x, y, W, H, px, on) {
    var n = inward(x, y, W, H);
    var a = Math.atan2(n[1], n[0]);
    var r = radius(on) * px;
    c.save();
    c.beginPath();
    c.arc(x, y, r, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
    c.fillStyle = '#fff';
    c.fill();
    c.lineWidth = 1 * px;
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.stroke();
    c.restore();
  }

  /* 畫面中間 (x, y) 的把手：整個圓，樣式和 knob 一樣 */
  function dot(c, x, y, px, on) {
    var r = radius(on) * px;
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.lineWidth = 1 * px;
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.stroke();
    c.restore();
  }

  return { line: line, knob: knob, dot: dot, inward: inward };
})();
