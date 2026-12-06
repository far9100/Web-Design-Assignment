/* 畫風交換的三個角色。每個角色一組畫面（<section id="swap-<id>">），四種畫風、三條切線。
   每種畫風都是某個年代的「技術限制」，不是美術風格；由最不清楚排到清楚。
   主題和角色不綁定：胡桃的高對比、大色塊適合「文字當像素」，Vesna 的細髮絲、虹彩漸層翅膀適合「圖片格式」，
   瑞希的青、紫、粉紅剛好是 CGA 第 1 組調色盤，適合「螢幕色彩深度」（分析見 README）。

   styles：畫風，順序就是編號（assign 用的數字）
     kind 'img'   ：images/swap/<id>/<file> 是沒有名字的底圖，<file 的主檔名>-name.png 是名字的疊圖
                    （nameFile 可以另外指定），都由 dev/build.py 產生；smooth: false 是低解析度、放大時保持方格；
                    bg 是畫面比圖寬時左右兩邊補的顏色（預設黑）
     kind 'ascii' ：用 js/ascii-<id>.js 的字元（chars）和每格顏色（colors）在執行時畫出來，bg 是底色；
                    名字是同一個檔裡的另一層
     label 只寫給人看（README、開發時對照），畫面上不顯示
   cuts：預設的三條切線，[上緣 x, 下緣 x]，由左到右排。三個角色的切法不一樣，照各自的構圖決定；
         三條線在畫面裡不相交，中間那條都沿著臉的中線、從兩眼之間切過
   assign：由左到右四塊（等級 0–3）預設顯示哪一種畫風。中間兩塊放最清楚的兩種（編號 2、3），
         臉落在這兩塊裡；最不清楚的兩種放左右兩邊 */
SW.CHARS = [
  {
    id: 'hutao',
    name: 'Hu Tao',
    theme: '文字當像素',
    styles: [
      { id: 'teletext',  kind: 'img', file: 'teletext.png',  bg: '#0000ff',
                                                             label: 'Teletext 馬賽克 · 2×3 小塊、8 色（1974）' },
      { id: 'ascii',     kind: 'ascii', chars: 'mono', colors: 'monoK', bg: '#000000',
                                                             label: 'ASCII 文字畫 · 黑底彩色字、背景鋪原始碼（1966 起）' },
      { id: 'ansi',      kind: 'img', file: 'ansi.png',      label: 'BBS ANSI · 16 色方塊字和網點字（1980–90 年代）' },
      { id: 'halfblock', kind: 'img', file: 'halfblock.png', label: '全彩終端機半格方塊 ▀（2010 年代）' }
    ],
    // 俯視的構圖：比心的雙手在上面張開、身體往下收到腳，所以切成往下收攏的扇形（V）。
    // 左邊是伸出來的拳頭，右邊是袖子；睜開的那隻眼睛給最清楚的半格方塊
    cuts: [[300, 820], [714, 997], [1400, 1180]],
    assign: [0, 3, 2, 1]
  },
  {
    id: 'vesna',
    name: 'Vesna Strivozha',
    theme: '圖片格式',
    styles: [
      { id: 'jpeg', kind: 'img', file: 'jpeg.jpg', label: 'JPEG 低品質（1992）' },
      { id: 'gif',  kind: 'img', file: 'gif.gif',  label: 'GIF 32 色＋1 位元透明（1987）' },
      { id: 'svg',  kind: 'img', file: 'svg.svg',  nameFile: 'svg-name.svg', label: 'SVG 向量（2001）' },
      { id: 'ie6',  kind: 'img', file: 'ie6.png',  label: 'PNG 在 IE6 的透明錯誤（2001–2006）' }
    ],
    // 正面的三角形構圖：頭在上面、肩膀和長髮往下散開，所以切成往上收攏的扇形（Λ）。
    // 中間兩塊是頭和身體，左右兩塊各是一片翅膀
    cuts: [[540, 250], [921, 639], [1120, 1420]],
    assign: [0, 2, 3, 1]
  },
  {
    id: 'mizuki',
    name: 'Yumemizuki Mizuki',
    theme: '螢幕色彩深度',
    styles: [
      { id: 'cga',     kind: 'img', file: 'cga.png',     smooth: false, label: 'CGA 4 色 · 320×200（1981）' },
      { id: 'vga16',   kind: 'img', file: 'vga16.png',   smooth: false, label: 'VGA 16 色 · 640×480（1987）' },
      { id: 'websafe', kind: 'img', file: 'websafe.png', smooth: false, label: 'Web 安全 216 色＋抖色（1996）' },
      { id: 'hicolor', kind: 'img', file: 'hicolor.png',                label: '高彩 65,536 色 · 16 位元（1990 年代中）' }
    ],
    // 頭往左上歪、頭髮往右下流：三條平行的斜線，方向和臉的中線一樣。
    // 左邊是髮髻和糖果髮飾，右邊是披下來的頭髮
    cuts: [[238, 784], [541, 1087], [979, 1525]],
    assign: [0, 2, 3, 1]
  }
];

SW.CHARS.forEach(SW.mount);
