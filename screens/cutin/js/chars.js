/* 角色資料。順序就是轉動的順序：照主題色的色相排，由紅到紫（紅 → 橙 → 黃 → 青 → 藍 → 紫），
   粉紅在色環上介於紫和紅之間，排在最後，轉一圈剛好接回紅色。新增角色：
   1. 透明背景的全彩圖放進 screens/cutin/dev/src/<id>.png
   2. screens/cutin/dev/build_assets.py 的 CHARS 加一筆（主題色、重點色色相；原圖是全身時加 crop 裁成近景）後執行，產生 8 張素材
   3. 這裡照色相插進對的位置（素材會自動載入，不用改 D2_index.html） */
CI.TEXT_TOP = { x: -20, y: 260 };                      // 上排字：在角色後面，從左緣開始（第一個字母稍微出血），會被角色遮住
CI.TEXT_BOTTOM = { x: 1570, y: 860, align: 'right' };   // 下排字（名字）：在角色前面，靠右對齊（x 是右緣）
CI.CHARS = [
  {
    id: 'nilou',
    name: '妮露',
    hidden: true,             // 構圖不夠好，暫時不放（見下面的 filter）
    theme: [225, 50, 60],     // 主題色，與 build_assets.py 一致
    top: 'ZUBAYR THEATER',
    bottom: '“NILOU'
  },
  {
    id: 'yoimiya',
    name: '宵宮',
    theme: [255, 104, 40],
    top: 'FROLICKING FLAMES',
    bottom: '“YOIMIYA'
  },
  {
    id: 'escoffier',
    name: '愛可菲',
    hidden: true,             // 構圖不夠好，暫時不放
    theme: [240, 180, 40],
    top: 'FONTAINE',
    bottom: 'ESCOFFIER”'
  },
  {
    id: 'lauma',
    name: '菈烏瑪',
    theme: [30, 190, 200],
    top: 'NOD-KRAI',
    bottom: 'LAUMA”'
  },
  {
    id: 'ayaka',
    name: '神里綾華',
    theme: [80, 150, 255],
    top: 'FROSTFLAKE HERON',
    bottom: 'AYAKA”'
  },
  {
    id: 'raiden',
    name: '雷電將軍',
    theme: [150, 70, 235],
    top: 'PLANE OF EUTHYMIA',
    bottom: 'RAIDEN EI”'
  },
  {
    id: 'kokomi',
    name: '珊瑚宮心海',
    theme: [255, 120, 150],
    top: 'WATATSUMI',
    bottom: '“KOKOMI'
  }
];
/* hidden: true 的角色先拿掉（轉動、素材載入都不算它）；要放回來刪掉那一行就好，素材還在 images/cutin/ */
CI.CHARS = CI.CHARS.filter(function (ch) { return !ch.hidden; });
/* 兩排字的位置每個角色都一樣，寫在上面的 TEXT_TOP、TEXT_BOTTOM；這裡把文字和位置合起來（fan.js 讀 ch.top.text、ch.top.x…） */
CI.CHARS.forEach(function (ch) {
  ch.top = { text: ch.top, x: CI.TEXT_TOP.x, y: CI.TEXT_TOP.y };
  ch.bottom = { text: ch.bottom, x: CI.TEXT_BOTTOM.x, y: CI.TEXT_BOTTOM.y, align: CI.TEXT_BOTTOM.align };
});

/* 兩排字的字級：統一 270px（舊版是 330px 的大字，縮成 110px 之後太小，這裡放回大字）。
   270 是「最長的名字還放得進畫面」的最大值：ESCOFFIER” 在這個字級約 1496px，靠右對齊後左緣剛好還在畫面內。
   字比中間區塊大，所以不要求整個字都看得到：上排字夾在背景和角色之間，大半被角色遮住；
   名字在角色前面，靠左的字母會被「下一個」那塊的撕邊蓋住一部分。
   新角色的名字在這個字級下寬度要在約 1550px 內，否則開頭會跑出畫面左緣（要整體放大或縮小只改這個數字）。 */
CI.FONT_SIZE = 270;
CI.LETTER_SPACING = Math.round(-6 * CI.FONT_SIZE / 330) + 'px';   // 字距跟著字級等比例縮放
CI.FONT = 'bold ' + CI.FONT_SIZE + 'px "Bodoni 72", Didot, "Bodoni MT", "Times New Roman", Georgia, serif';
