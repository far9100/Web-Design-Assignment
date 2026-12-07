/* 偏振片的五組畫面。每組一個 <section class="screen polar" id="<id>">，裡面一個 <canvas id="<id>-canvas">。
   程式（main.js）不管圖的內容，全部照這裡的設定畫：

   layers    ：第 0 張是原圖（沒被片子蓋住的地方），第 1–4 張依序是這個主題的畫風 A、B、C、D（A 最接近原圖，D 最暗、最抽象）。
               路徑從 screens/polarizer/ 算起。張數不寫死，疊的層數超過最後一張時用最後一張。
               全部要 1672×941、彼此逐像素對齊；由 dev/gen_<主題>.py 產生（還沒做的主題是 dev/gen_placeholder.py 的佔位圖）。
   labels    ：每一級的名稱，和 layers 一一對應（畫面上不顯示，只是記錄每一張是什麼畫風）。
   labelsJa、labelsEn：同樣的名稱的日文、英文。
   sheets    ：片子的預設值。cx、cy 是中心、w、h 是寬高（畫布像素），rot 是角度（度，順時針為正）；
               weight 是這張片子算幾層，目前一律 1。面積超過畫布一半（786,676）的會被等比例縮回上限。
               預設擺法（dev/layout_fit.py 找的，--check 可以檢查）：沒有任何片子蓋到臉（臉完全在 0 層）；
               1–4 層的面積差不多（各 8%–16%，最大的不超過最小的 1.4 倍），每一層連在一起的每一塊都至少 0.5%，沒有細條；
               2 層以上的重疊放在有內容的地方；四張的大小、角度不同，不是同心的框。 */
PZ.SCREENS = [
  {
    id: 'polar-math',
    theme: '數學',
    layers: ['polar-math/layer-0.jpg', 'polar-math/layer-1.jpg', 'polar-math/layer-2.jpg',
             'polar-math/layer-3.jpg', 'polar-math/layer-4.jpg'],
    labels: ['原圖', '傅立葉輪廓', '線條變函數', '釘線畫', '擴散雜訊'],
    labelsJa: ['原画', 'フーリエ輪郭', '線を関数に', 'ストリングアート', '拡散ノイズ'],
    labelsEn: ['Original', 'Fourier outline', 'Lines to functions', 'String art', 'Diffusion noise'],
    sheets: [                                // 原圖 dev/src/ganyu.png（甘雨）；臉的範圍約 x 1290–1480、y 290–510
      { cx: 293, cy: 409, w: 918, h: 821, rot: 20, weight: 1 },
      { cx: 437, cy: 342, w: 777, h: 671, rot: 14, weight: 1 },
      { cx: 558, cy: 252, w: 650, h: 679, rot: 7, weight: 1 },
      { cx: 660, cy: 120, w: 545, h: 677, rot: -18, weight: 1 }
    ]
  },
  {
    id: 'polar-web',
    theme: '網頁設計潮流',
    layers: ['polar-web/layer-0.jpg', 'polar-web/layer-1.jpg', 'polar-web/layer-2.jpg',
             'polar-web/layer-3.jpg', 'polar-web/layer-4.jpg'],
    labels: ['原圖', '新粗野主義', 'Frutiger Aero', '蒸氣波', '深色模式'],
    labelsJa: ['原画', 'ネオブルータリズム', 'Frutiger Aero', 'ヴェイパーウェイヴ', 'ダークモード'],
    labelsEn: ['Original', 'Neo-brutalism', 'Frutiger Aero', 'Vaporwave', 'Dark mode'],
    sheets: [                                // 原圖 dev/src/columbina.png（哥倫比婭）；臉的範圍約 x 960–1340、y 470–800
      { cx: 110, cy: 331, w: 761, h: 880, rot: -8, weight: 1 },
      { cx: 205, cy: 458, w: 763, h: 673, rot: -1, weight: 1 },
      { cx: 394, cy: 512, w: 721, h: 603, rot: 4, weight: 1 },
      { cx: 491, cy: 632, w: 689, h: 492, rot: 9, weight: 1 }
    ]
  },
  {
    id: 'polar-lens',
    theme: '透過鏡片看',
    layers: ['polar-lens/layer-0.jpg', 'polar-lens/layer-1.jpg', 'polar-lens/layer-2.jpg',
             'polar-lens/layer-3.jpg', 'polar-lens/layer-4.jpg'],
    labels: ['原圖', '紅藍立體眼鏡', '熱像儀', '夜視鏡', 'X 光'],
    labelsJa: ['原画', '赤青立体メガネ', 'サーモグラフィー', '暗視ゴーグル', 'X 線'],
    labelsEn: ['Original', 'Red-cyan 3D glasses', 'Thermal camera', 'Night vision', 'X-ray'],
    sheets: [                                // 原圖 dev/src/shenhe.png（申鶴）；臉的範圍約 x 1190–1370、y 510–720（一部分被手遮住）
      { cx: 324, cy: 355, w: 866, h: 877, rot: 20, weight: 1 },
      { cx: 479, cy: 371, w: 648, h: 829, rot: 15, weight: 1 },
      { cx: 555, cy: 231, w: 683, h: 585, rot: 10, weight: 1 },
      { cx: 636, cy: 90, w: 646, h: 426, rot: -3, weight: 1 }
    ]
  },
  {
    id: 'polar-craft',
    theme: '手工材料',
    layers: ['polar-craft/layer-0.jpg', 'polar-craft/layer-1.jpg', 'polar-craft/layer-2.jpg',
             'polar-craft/layer-3.jpg', 'polar-craft/layer-4.jpg'],
    labels: ['原圖', '剪紙', '十字繡', '彩繪玻璃', '刮畫'],
    labelsJa: ['原画', '切り絵', 'クロスステッチ', 'ステンドグラス', 'スクラッチアート'],
    labelsEn: ['Original', 'Paper cut', 'Cross-stitch', 'Stained glass', 'Scratch art'],
    sheets: [                                // 原圖 dev/src/citlali.png（茜特菈莉）；臉的範圍約 x 600–960、y 360–640
      { cx: 1397, cy: 357, w: 792, h: 787, rot: -12, weight: 1 },
      { cx: 1486, cy: 498, w: 847, h: 620, rot: -7, weight: 1 },
      { cx: 1365, cy: 609, w: 722, h: 616, rot: -1, weight: 1 },
      { cx: 1383, cy: 756, w: 786, h: 477, rot: 7, weight: 1 }
    ]
  },
  {
    id: 'polar-draft',
    theme: '圖紙與標示',
    layers: ['polar-draft/layer-0.jpg', 'polar-draft/layer-1.jpg', 'polar-draft/layer-2.jpg',
             'polar-draft/layer-3.jpg', 'polar-draft/layer-4.jpg'],
    labels: ['原圖', '等高線地圖', '牛皮紙素描', '藍圖', '黑板粉筆'],
    labelsJa: ['原画', '等高線地図', 'クラフト紙のスケッチ', '青写真', '黒板とチョーク'],
    labelsEn: ['Original', 'Contour map', 'Kraft paper sketch', 'Blueprint', 'Chalkboard'],
    sheets: [                                // 原圖 dev/src/sandrone.png（桑多涅）；臉的範圍約 x 540–810、y 470–730（臉是倒置的）
      { cx: 1438, cy: 352, w: 1001, h: 702, rot: -13, weight: 1 },
      { cx: 1453, cy: 498, w: 1038, h: 573, rot: -7, weight: 1 },
      { cx: 1256, cy: 600, w: 839, h: 600, rot: -2, weight: 1 },
      { cx: 1294, cy: 742, w: 865, h: 493, rot: 4, weight: 1 }
    ]
  }
];

PZ.SCREENS.forEach(PZ.mount);
