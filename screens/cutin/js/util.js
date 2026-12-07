/* 共用：常數、數學小工具、預設狀態 */
window.CI = window.CI || {};

CI.W = 1600;                // 設計解析度（素材也是這個尺寸）
CI.H = 900;

CI.defaults = {
  vx: 0, vy: 470,          // 起點（舞台座標，一定在邊框上）
  // 三條線的終點，用周長座標表示：從左上角順時針沿邊框走的距離（0 ≤ t < 2W + 2H = 5000）
  //   1300 = 上緣 x 1300、3174 = 下緣 x 926、4530 = 左緣 y 470（e[2] 永遠和起點重合，這條線長度為 0）
  //   上切線收在上緣 x 1300、不切到右上角：右上角留給中間那塊，頭頂、髮飾才不會被切掉（舊版是 1604 ≈ 右上角）
  e: [1300, 3174, 4530],
  idx: 0,                  // 目前角色
  style: 'gray',           // 中間的畫風（CI.STYLES 的 id；全域設定，換角色時保留）
  text: true               // 兩排大字（字幕）顯示與否：點中間的字開關；全域設定，換角色時保留
};

CI.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
CI.lerp = function (a, b, t) { return a + (b - a) * t; };
CI.wrap = function (x) { return ((x % 1) + 1) % 1; };
CI.mod = function (i, n) { return ((i % n) + n) % n; };
CI.rad = function (d) { return d * Math.PI / 180; };
CI.deg = function (r) { return r * 180 / Math.PI; };
CI.ease = function (t) { return t * t * (3 - 2 * t); };

/* 一份新的預設狀態。狀態只留在記憶體裡，不寫進瀏覽器：重新整理就回到預設
   （用 Enter 切到別組畫面再回來則會保留） */
CI.freshState = function () {
  return JSON.parse(JSON.stringify(CI.defaults));   // 複製一份，之後改 s.e 不會動到預設值
};

/* 減少動態：系統設定或選單「互動」裡的動態效果（js/settings.js）；每次用的時候再問 */
CI.reducedMotion = function () { return Settings.reducedMotion(); };

/* rgb 陣列 → CSS 色碼；k < 1 變暗，w 往白色混合 */
CI.css = function (rgb, k, w) {
  k = k == null ? 1 : k; w = w || 0;
  var c = rgb.map(function (v) { return Math.round(CI.lerp(v * k, 255, w)); });
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
};
