/* 簡介的美術頁（#menu-about-art）：從簡介（#menu-about）選 ART 進來。
   角色兩手貼在一張試算表上（背景 images/menu/art.webp，screens/menu/dev/build_assets.py --art：試算表像一片白色的毛玻璃，
   貼著的手掌清楚、越遠越模糊）。試算表是真的 <table>（COLS × ROWS 格，鋪滿舞台），整張寫在 D2_index.html 裡（每一格一個 <td>），
   上面散著全專案 39 種畫風的名字，一個名字佔一格（字太長就像試算表一樣蓋到右邊的空格）。名字的位置固定，寫在 D2_index.html；
   這支程式不產生表格，只從表格讀出每一格的位置、接上互動。
   名字的格子照玩法填色（Office 佈景主題的淡色，剛好是角色頭髮和衣服的顏色）：畫風交換淡金、偏振片淡藍、Cut-in 白。
   最左邊一欄（A 欄）整欄合併成一格「返回」（藍色底線的連結）。
   另外有六張圖放在合併的格子裡（每張 2 欄 × 3 列，colspan="2" rowspan="3"，裁成剛好填滿格子），點圖也會彈出大圖。
   圖的位置照 art.webp 量的：左邊三張在頭髮外側、左手上方，右邊三張在右手外側、右手臂上下（避開臉、手、胸口）；故意不對齊，看起來像隨手貼的。
   選的都是 Cut-in 的畫風：它們是去背圖，在格子裡直接墊白色，和試算表一樣白（其他畫風的圖都有自己的底色）。
   操作：滑鼠移到名字上，綠色的選取框跳到那一格；點名字彈出那種畫風的圖（不佔滿畫面；樣子是試算表裡選取中的圖片物件，
         四邊和四角八個圓點、上面一個旋轉把手），點圖的周圍收起來。
         方向鍵一次移一格、Tab／Shift + Tab 跳到下一個／上一個名字，Enter／空白鍵打開；
         圖開著的時候 ← → 換上一張／下一張，Esc、Enter 收起來；沒開圖時 Esc 回到簡介。
   在 D2_index.html 移動名字時的規則（欄、列從 0 算，A 欄是 0）：名字整個落在第 1–17 欄、第 1–30 列（視窗不是 16:9 時邊緣會被裁掉）；
   避開臉（第 6–8 欄、第 6–15 列）、左手掌（第 2–4 欄、第 18–26 列）、右手掌（第 11–13 欄、第 0–10 列）和放圖的格子；
   同一列的兩個名字至少隔一格（字長的會蓋到右邊，「三種語言裡最寬的」要放得下），上下相鄰的兩列盡量不重疊。
   表格裡的名字用中文對到 ITEMS（彈出的圖、分類），所以按鈕的中文要和 ITEMS 一樣；日文、英文寫在按鈕的 data-ja / data-en（圖是 data-aria-ja / data-aria-en）。
   畫風的資料在 ITEMS：[中文, 日文, 英文, 哪一組, 圖（從 D2_index.html 算起）, 選項]；選項 bg 是去背圖後面墊的顏色、px 是低解析度的圖（放大時保持方格）。 */
(function () {
  var ID = 'menu-about-art';
  var W = 1672, H = 941, COLS = 19, ROWS = 32, CW = W / COLS;
  var SW = 'images/swap/', PZ = 'images/polarizer/polar-', CI = 'images/cutin/';
  var GROUPS = {
    text:   { zh: '畫風交換 · 文字當像素',   ja: '画風スワップ · 文字をピクセルに',     en: 'Style Swap · Text as pixels' },
    format: { zh: '畫風交換 · 圖片格式',     ja: '画風スワップ · 画像フォーマット',     en: 'Style Swap · Image formats' },
    depth:  { zh: '畫風交換 · 螢幕色彩深度', ja: '画風スワップ · 画面の色数',           en: 'Style Swap · Screen colour depth' },
    math:   { zh: '偏振片 · 數學',           ja: '偏光フィルム · 数学',                 en: 'Polarizer · Maths' },
    web:    { zh: '偏振片 · 網頁設計潮流',   ja: '偏光フィルム · ウェブデザインの流行', en: 'Polarizer · Web design trends' },
    lens:   { zh: '偏振片 · 透過鏡片看',     ja: '偏光フィルム · レンズ越しに',         en: 'Polarizer · Through a lens' },
    craft:  { zh: '偏振片 · 手工材料',       ja: '偏光フィルム · 手作りの素材',         en: 'Polarizer · Craft materials' },
    draft:  { zh: '偏振片 · 圖紙與標示',     ja: '偏光フィルム · 図面と標示',           en: 'Polarizer · Drawings and signs' },
    cutin:  { zh: 'Cut-in',                  ja: 'Cut-in',                              en: 'Cut-in' }
  };
  var KIND = { text: 'swap', format: 'swap', depth: 'swap', cutin: 'cutin' };   // 哪一種玩法（決定格子的填色）；沒列的是偏振片
  var ITEMS = [
    ['Teletext',      'テレテキスト',         'Teletext',            'text',   SW + 'hutao/teletext.png'],
    ['ASCII 文字畫',  'アスキーアート',       'ASCII art',           'text',   'images/menu/art-ascii.webp'],
    ['BBS ANSI',      'BBS ANSI',             'BBS ANSI',            'text',   SW + 'hutao/ansi.png'],
    ['半格方塊',      'ハーフブロック',       'Half blocks',         'text',   SW + 'hutao/halfblock.png'],
    ['JPEG 低品質',   'JPEG 低画質',          'Low-quality JPEG',    'format', SW + 'vesna/jpeg.jpg'],
    ['GIF 32 色',     'GIF 32 色',            '32-colour GIF',       'format', SW + 'vesna/gif.gif'],
    ['SVG 向量',      'SVG ベクター',         'SVG vector',          'format', SW + 'vesna/svg.svg'],
    ['IE6 的 PNG',    'IE6 の PNG',           'PNG in IE6',          'format', SW + 'vesna/ie6.png'],
    ['CGA 4 色',      'CGA 4 色',             'CGA 4 colours',       'depth',  SW + 'mizuki/cga.png',     { px: true }],
    ['VGA 16 色',     'VGA 16 色',            'VGA 16 colours',      'depth',  SW + 'mizuki/vga16.png',   { px: true }],
    ['Web 安全色',    'Web セーフカラー',     'Web-safe colours',    'depth',  SW + 'mizuki/websafe.png', { px: true }],
    ['高彩 16 位元',  'ハイカラー 16 ビット', '16-bit high colour',  'depth',  SW + 'mizuki/hicolor.png'],
    ['傅立葉輪廓',    'フーリエ輪郭',         'Fourier outline',     'math',   PZ + 'math/layer-1.jpg'],
    ['線條變函數',    '線を関数に',           'Lines to functions',  'math',   PZ + 'math/layer-2.jpg'],
    ['釘線畫',        'ストリングアート',     'String art',          'math',   PZ + 'math/layer-3.jpg'],
    ['擴散雜訊',      '拡散ノイズ',           'Diffusion noise',     'math',   PZ + 'math/layer-4.jpg'],
    ['新粗野主義',    'ネオブルータリズム',   'Neo-brutalism',       'web',    PZ + 'web/layer-1.jpg'],
    ['Frutiger Aero', 'Frutiger Aero',        'Frutiger Aero',       'web',    PZ + 'web/layer-2.jpg'],
    ['蒸氣波',        'ヴェイパーウェイヴ',   'Vaporwave',           'web',    PZ + 'web/layer-3.jpg'],
    ['深色模式',      'ダークモード',         'Dark mode',           'web',    PZ + 'web/layer-4.jpg'],
    ['紅藍立體眼鏡',  '赤青立体メガネ',       'Red-cyan 3D glasses', 'lens',   PZ + 'lens/layer-1.jpg'],
    ['熱像儀',        'サーモグラフィー',     'Thermal camera',      'lens',   PZ + 'lens/layer-2.jpg'],
    ['夜視鏡',        '暗視ゴーグル',         'Night vision',        'lens',   PZ + 'lens/layer-3.jpg'],
    ['X 光',          'X 線',                 'X-ray',               'lens',   PZ + 'lens/layer-4.jpg'],
    ['剪紙',          '切り絵',               'Paper cut',           'craft',  PZ + 'craft/layer-1.jpg'],
    ['十字繡',        'クロスステッチ',       'Cross-stitch',        'craft',  PZ + 'craft/layer-2.jpg'],
    ['彩繪玻璃',      'ステンドグラス',       'Stained glass',       'craft',  PZ + 'craft/layer-3.jpg'],
    ['刮畫',          'スクラッチアート',     'Scratch art',         'craft',  PZ + 'craft/layer-4.jpg'],
    ['等高線地圖',    '等高線地図',           'Contour map',         'draft',  PZ + 'draft/layer-1.jpg'],
    ['牛皮紙素描',    'クラフト紙のスケッチ', 'Kraft paper sketch',  'draft',  PZ + 'draft/layer-2.jpg'],
    ['藍圖',          '青写真',               'Blueprint',           'draft',  PZ + 'draft/layer-3.jpg'],
    ['黑板粉筆',      '黒板とチョーク',       'Chalkboard',          'draft',  PZ + 'draft/layer-4.jpg'],
    // Cut-in 的圖是去背的，bg 照 screens/cutin/js/styles.js 從各角色的主題色算
    ['黑底',          '黒背景',               'Black',               'cutin',  CI + 'raiden-gray.webp',       { bg: '#060606' }],
    ['色調分離',      'ポスタリゼーション',   'Posterize',           'cutin',  CI + 'ayaka-poster.webp',      { bg: '#122138' }],
    ['線稿',          '線画',                 'Line art',            'cutin',  CI + 'kokomi-line.webp',       { bg: '#f3f1ea' }],
    ['網點',          '網点',                 'Halftone',            'cutin',  CI + 'lauma-dots.webp',        { bg: '#020f10' }],
    ['孔版錯印',      'リソグラフのズレ',     'Riso misprint',       'cutin',  CI + 'yoimiya-riso.webp',      { bg: '#f5f0e3' }],
    ['代表色',        'テーマカラー',         'Theme colour',        'cutin',  CI + 'kokomi-duo.webp',        { bg: '#ff7896' }],
    ['霓虹',          'ネオン',               'Neon',                'cutin',  CI + 'raiden-neon.webp',       { bg: '#0c0613' }]
  ].map(function (a) { return { name: { zh: a[0], ja: a[1], en: a[2] }, group: a[3], img: a[4], bg: (a[5] || {}).bg || '#000', px: !!(a[5] || {}).px }; });
  var BACK = { name: { zh: '返回', ja: '戻る', en: 'BACK' }, back: true };

  var sec = MN.screen(ID, { enter: function () { close(true); } });
  var table = sec.querySelector('.ar-sheet'), box = sec.querySelector('.ar-sel');
  var pop = sec.querySelector('.ar-pop'), fig = pop.querySelector('figure'), pic = pop.querySelector('img');
  var capName = pop.querySelector('.ar-pop-name'), capGroup = pop.querySelector('.ar-pop-group');
  var sel = { c: 0, r: 0, w: 1, h: 1 }, open = -1;
  var cells = [];                                  // 可以點的格子，照列、欄排：{ c, r, w, h, it, b（按鈕）, pic }
  var RH = H / ROWS;

  // 格子寫在 D2_index.html 的 <table> 裡。這裡從表格讀出每一格在第幾欄、第幾列：
  // rowspan / colspan 合併的格子只有左上角一個 <td>，被它蓋住的格子 grid[r][c] 指到同一個 <td>、cover[r][c] 指到同一個合併格子
  var grid = [], cover = [], r;                    // grid[r][c]：那一格的 <td>；cover[r][c]：那一格屬於哪個合併格子（沒有就是 null）
  for (r = 0; r < ROWS; r++) { grid.push(new Array(COLS).fill(null)); cover.push(new Array(COLS).fill(null)); }
  Array.prototype.forEach.call(table.tBodies[0].rows, function (tr, y) {
    var x = 0;
    Array.prototype.forEach.call(tr.cells, function (cell) {
      while (x < COLS && grid[y][x]) x++;          // 跳過上面幾列合併下來的格子
      var w = cell.colSpan, h = cell.rowSpan, m = (w > 1 || h > 1) ? { c: x, r: y, w: w, h: h } : null;
      for (var yy = y; yy < Math.min(ROWS, y + h); yy++) {
        for (var xx = x; xx < Math.min(COLS, x + w); xx++) { grid[yy][xx] = cell; cover[yy][xx] = m; }
      }
      cell.setAttribute('data-c', x);
      cell.setAttribute('data-r', y);
      x += w;
    });
  });

  // 可以點的格子：表格裡的每個按鈕（照列、欄的順序）。用中文名字對到 ITEMS；換過語言時中文記在 data-zh / data-aria-zh（js/settings.js）
  function zhName(b) {
    if (b.classList.contains('ar-picbtn')) return b.getAttribute('data-aria-zh') || b.getAttribute('aria-label');
    return b.getAttribute('data-zh') || b.textContent;
  }
  Array.prototype.forEach.call(table.querySelectorAll('.ar-name'), function (b) {
    var cell = b.closest('td'), c0 = +cell.getAttribute('data-c'), r0 = +cell.getAttribute('data-r');
    var m = cover[r0][c0], o = { c: c0, r: r0, w: m ? m.w : 1, h: m ? m.h : 1, b: b, pic: b.classList.contains('ar-picbtn') };
    if (b.classList.contains('ar-back')) o.it = BACK;
    else {
      var zh = zhName(b);
      o.it = ITEMS.filter(function (x) { return x.name.zh === zh; })[0];
      if (!o.it) { console.warn('about-art：表格裡的「' + zh + '」不在 ITEMS 裡'); return; }
      if (o.pic && o.it.px) b.querySelector('img').classList.add('px');
    }
    b.tabIndex = -1;
    b.setAttribute('data-i', cells.length);
    if (o.h > 1) b.style.height = (o.h * RH - 1) + 'px';    // 合併的格子：按鈕撐滿整格（圖裁掉多出來的部分）
    cells.push(o);
  });

  // 名字、圖的 aria-label 由 Settings 換語言（D2_index.html 的 data-ja / data-en）；這裡只換彈出的圖下面的說明
  function words() {
    if (open >= 0) caption();
  }
  function caption() {
    var it = cells[open].it;
    capName.textContent = Settings.t(it.name);
    capGroup.textContent = Settings.t(GROUPS[it.group]);
  }

  function at(c, r) { for (var i = 0; i < cells.length; i++) if (cells[i].c === c && cells[i].r === r) return i; return -1; }
  // 選一格；落在合併的格子裡就選整個合併的格子（選取框跟著變大）
  function select(c, r, quiet) {
    c = Math.max(0, Math.min(COLS - 1, c)); r = Math.max(0, Math.min(ROWS - 1, r));
    var m = cover[r][c], w = 1, h = 1;
    if (m) { c = m.c; r = m.r; w = m.w; h = m.h; }
    if (c === sel.c && r === sel.r) return;
    sel = { c: c, r: r, w: w, h: h };
    box.style.left = (c * CW) + 'px';
    box.style.top = (r * RH) + 'px';
    box.style.width = (w * CW + 1) + 'px';
    box.style.height = (h * RH + 1) + 'px';
    if (!quiet) Sound.play('move');
  }
  // 下一個／上一個有字的格子（照列、欄的順序繞一圈）
  function hop(d) {
    var i = at(sel.c, sel.r);
    if (i < 0) {
      for (i = 0; i < cells.length; i++) if (cells[i].r > sel.r || (cells[i].r === sel.r && cells[i].c > sel.c)) break;
      i = d > 0 ? i % cells.length : (i - 1 + cells.length) % cells.length;
    } else i = (i + d + cells.length) % cells.length;
    return i;
  }

  function show(i) {
    var it = cells[i].it;
    open = i;
    pic.src = it.img;
    pic.style.background = it.bg;
    pic.classList.toggle('px', it.px);
    caption();
    pop.classList.toggle('instant', Settings.reducedMotion());
    pop.classList.add('open');
  }
  function close(quiet) {
    if (open < 0) return;
    open = -1;
    pop.classList.toggle('instant', !!quiet || Settings.reducedMotion());
    pop.classList.remove('open');
    if (!quiet) Sound.play('back');
  }
  function goBack() { Sound.play('back'); Show.go('menu-about'); }
  function activate(i) {
    if (i < 0) return;
    if (cells[i].it.back) goBack(); else { Sound.play('select'); show(i); }
  }

  // 滑鼠移到名字上：選取框跳過去。點名字：打開；點空的格子：只選那一格
  table.addEventListener('pointerover', function (e) {
    var b = e.target.closest && e.target.closest('.ar-name');
    if (!b || e.pointerType === 'touch' || !Show.is(ID)) return;
    var o = cells[+b.getAttribute('data-i')];
    select(o.c, o.r);
  });
  table.addEventListener('click', function (e) {
    if (!Show.is(ID)) return;
    var b = e.target.closest('.ar-name'), cell = e.target.closest('td');
    if (b) { var i = +b.getAttribute('data-i'); select(cells[i].c, cells[i].r, true); activate(i); }
    else if (cell) select(+cell.getAttribute('data-c'), +cell.getAttribute('data-r'));
  });
  // 圖開著：點圖的周圍收起來（點在圖上不動）
  pop.addEventListener('click', function (e) { if (Show.is(ID) && !fig.contains(e.target)) close(); });

  // 要在 MN.back 之前登記：圖開著的時候，Esc 只收起圖
  MN.keys(ID, function (e) {
    var k = e.key, i;
    if (open >= 0) {
      if (k === 'Escape' || k === 'Backspace' || k === 'Enter' || k === ' ') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp' || k === 'Tab') {
        e.preventDefault();
        var d = (k === 'ArrowLeft' || k === 'ArrowUp' || (k === 'Tab' && e.shiftKey)) ? -1 : 1;
        do { i = hop(d); select(cells[i].c, cells[i].r, true); } while (cells[i].it.back);
        Sound.play('move');
        show(i);
      }
      return;
    }
    if (k === 'ArrowRight') { e.preventDefault(); select(sel.c + sel.w, sel.r); }
    else if (k === 'ArrowLeft') { e.preventDefault(); select(sel.c - 1, sel.r); }
    else if (k === 'ArrowDown') { e.preventDefault(); select(sel.c, sel.r + sel.h); }
    else if (k === 'ArrowUp') { e.preventDefault(); select(sel.c, sel.r - 1); }
    else if (k === 'Tab') { e.preventDefault(); i = hop(e.shiftKey ? -1 : 1); select(cells[i].c, cells[i].r); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); activate(at(sel.c, sel.r)); }
  });
  MN.back(sec, 'menu-about');

  sel.c = -1;                                      // 一開始選 A 欄（「返回」那一整欄），選取框才會是那一欄的大小
  select(0, 0, true);
  Settings.on('lang', words);
  words();
})();
