/* 偏振片的五組畫面。每組一個 <section class="screen polar" id="<id>">，裡面一個 <canvas id="<id>-canvas">。
   程式（main.js）不管圖的內容，全部照這裡的設定畫：

   layers    ：第 0 張是原圖（沒被片子蓋住的地方），第 1–4 張依序是這個主題的畫風 A、B、C、D（A 最接近原圖，D 最暗、最抽象）。
               路徑從 screens/polarizer/ 算起。張數不寫死，疊的層數超過最後一張時用最後一張。
               全部要 1672×941、彼此逐像素對齊；由 dev/gen_<主題>.py 產生（還沒做的主題是 dev/gen_placeholder.py 的佔位圖）。
   labels    ：每一級的名稱，和 layers 一一對應（畫面上不顯示，只是記錄每一張是什麼畫風）。
   labelsJa、labelsEn：同樣的名稱的日文、英文。
   sheets    ：片子的預設值。cx、cy 是中心、w、h 是寬高（畫布像素），rot 是角度（度，順時針為正）；
               weight 是這張片子算幾層，目前一律 1。面積超過畫布一半（786,676）的會被等比例縮回上限。
               預設擺法（dev/layout_fit.py 找的，--check 可以檢查）：臉完全落在 0 或 1 層；0 層 ≥ 25%、1–3 層各 ≥ 6%、
               4 層 ≥ 3%；2 層以上的重疊放在有內容的地方；四張的大小、角度不同，不是同心的框。 */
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
      { cx: 659,  cy: 333, w: 950, h: 562, rot: 0,   weight: 1 },
      { cx: 1011, cy: 118, w: 689, h: 928, rot: -10, weight: 1 },
      { cx: 791,  cy: 625, w: 523, h: 680, rot: -5,  weight: 1 },
      { cx: 813,  cy: 374, w: 668, h: 239, rot: -15, weight: 1 }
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
      { cx: 395, cy: 826, w: 644, h: 908, rot: -11, weight: 1 },
      { cx: 366, cy: 386, w: 654, h: 797, rot: 4,   weight: 1 },
      { cx: 575, cy: 815, w: 742, h: 622, rot: -5,  weight: 1 },
      { cx: 689, cy: 624, w: 465, h: 521, rot: -2,  weight: 1 }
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
      { cx: 451, cy: 691, w: 638, h: 974, rot: -9, weight: 1 },
      { cx: 366, cy: 359, w: 647, h: 775, rot: 8,  weight: 1 },
      { cx: 683, cy: 797, w: 541, h: 632, rot: -5, weight: 1 },
      { cx: 663, cy: 669, w: 472, h: 542, rot: 5,  weight: 1 }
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
      { cx: 1560, cy: 615, w: 1170, h: 538, rot: 1, weight: 1 },
      { cx: 1406, cy: 741, w: 812, h: 646, rot: -4, weight: 1 },
      { cx: 1129, cy: 545, w: 734, h: 606, rot: -10, weight: 1 },
      { cx: 1508, cy: 851, w: 921, h: 409, rot: -15, weight: 1 }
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
      { cx: 1417, cy: 337, w: 1214, h: 521, rot: -13, weight: 1 },
      { cx: 1181, cy: 441, w: 718, h: 523, rot: -1, weight: 1 },
      { cx: 884, cy: 493, w: 547, h: 574, rot: 5, weight: 1 },
      { cx: 1018, cy: 138, w: 497, h: 509, rot: 10, weight: 1 }
    ]
  }
];

PZ.SCREENS.forEach(PZ.mount);
