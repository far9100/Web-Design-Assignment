/* 畫風：背景色、上下兩排字的顏色，全部從角色的主題色推算（不用每個角色各寫一次）。
   每種畫風對應一張素材 images/cutin/<角色>-<id>.webp（由 dev/build_assets.py 產生）。
   原則：上排字（在角色後面）對比低一點，下排字（在角色前面）對比高一點。
   顏色都是 0..255 的 rgb 陣列；t 是主題色。 */
(function () {
  function mul(t, k) { return t.map(function (v) { return v * k; }); }          // 變暗
  function white(t, k) { return t.map(function (v) { return v + (255 - v) * k; }); }   // 往白色混合
  function same(t) { return t; }
  function fixed(c) { return function () { return c; }; }

  /* 主題色是紅／粉紅時，孔版錯印的第二色要用藍色，否則兩色分不出來（和 build_assets.py 的 is_reddish 一致） */
  CI.isReddish = function (t) {
    var r = t[0] / 255, g = t[1] / 255, b = t[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h;
    if (d < 1e-3) return false;
    if (mx === r) h = (((g - b) / d) % 6 + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60;
    return h >= 320 || h <= 20;
  };
  function risoInk2(t) { return CI.isReddish(t) ? [51, 115, 255] : [255, 84, 158]; }

  /* 原圖的背景：淺灰加兩片淡色斜面 */
  function fullPlate(c, W, H) {
    c.fillStyle = '#f6f6f7';
    c.beginPath(); c.moveTo(0, H); c.lineTo(W * 0.55, 0); c.lineTo(W * 0.9, 0); c.lineTo(W * 0.3, H); c.fill();
    c.fillStyle = '#dcdcdf';
    c.beginPath(); c.moveTo(W * 0.62, H); c.lineTo(W, H * 0.35); c.lineTo(W, H); c.fill();
  }

  /* 中間：點一下換下一種。深淺交替，每按一下都看得出變化 */
  CI.STYLES = [
    { id: 'gray',   name: '黑底',     nameJa: '黒背景',             nameEn: 'Black',         bg: fixed([6, 6, 6]),       top: same,                         bottom: same },
    { id: 'full',   name: '原圖',     nameJa: '原画',               nameEn: 'Original',      bg: fixed([233, 233, 235]), top: same,                         bottom: same, plate: fullPlate },
    { id: 'poster', name: '色調分離', nameJa: 'ポスタリゼーション', nameEn: 'Posterize',     bg: function (t) { return mul(t, 0.22); }, top: function (t) { return mul(t, 0.5); }, bottom: function (t) { return white(t, 0.3); } },
    { id: 'line',   name: '線稿',     nameJa: '線画',               nameEn: 'Line art',      bg: fixed([243, 241, 234]), top: function (t) { return white(t, 0.55); }, bottom: same },
    { id: 'dots',   name: '網點',     nameJa: '網点',               nameEn: 'Halftone',      bg: function (t) { return mul(t, 0.08); }, top: function (t) { return mul(t, 0.35); }, bottom: function (t) { return white(t, 0.15); } },
    { id: 'riso',   name: '孔版錯印', nameJa: 'リソグラフのズレ',   nameEn: 'Riso misprint', bg: fixed([245, 240, 227]), top: function (t) { return mul(t, 0.85); }, bottom: function (t) { return mul(risoInk2(t), 0.9); } }
  ];

  /* 側邊：上方（上一個角色）代表色，下方（下一個角色）霓虹。不放進中間的輪替，才分得出哪塊是中間 */
  CI.SIDE = {
    prev: { id: 'duo',  name: '代表色', bg: same,                                   top: function (t) { return mul(t, 0.42); }, bottom: function (t) { return white(t, 0.25); } },
    next: { id: 'neon', name: '霓虹',   bg: function (t) { return mul(t, 0.08); }, top: function (t) { return mul(t, 0.28); }, bottom: function (t) { return mul(t, 0.85); } }
  };

  CI.styleIndex = function (id) {
    for (var i = 0; i < CI.STYLES.length; i++) if (CI.STYLES[i].id === id) return i;
    return -1;
  };
})();
