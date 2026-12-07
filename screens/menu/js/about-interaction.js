/* 簡介的交互頁（#menu-about-interaction）：從簡介（#menu-about）選 INTERACTION 進來。
   一堆映像管螢幕前坐著角色和電視頭機器人（images/menu/about-interaction.webp，使用者調過的圖：牆是透明的，七個螢幕挖空）。
   挖空的七個螢幕由這裡畫，放在圖的「下面」，所以螢幕的外框、橫過螢幕的電線、角色都自然蓋在上面：
     五個螢幕各寫一個操作（ENTER、ESC、F、R、兩指滑動），字是 5×7 的點陣（和圖裡原本的「x x」、波形同一種粗點）；
     左下、角色斗篷旁邊那個螢幕是 BACK：點它回到簡介（滑鼠停在上面時，說明寫「回到簡介」）；
     最上面那個螢幕是說明：滑鼠停在哪個螢幕，就顯示那個操作做什麼；沒停在任何螢幕上時是一張點陣的臉（原圖最上面那個螢幕的表情）。
   說明換內容時先閃一下雜訊，像轉台（減少動態時不閃）。
   操作：滑鼠移到螢幕上（觸控是點一下）；← → ↑ ↓ 依序換；直接按 Enter、F、R 也會亮那個螢幕（F 同時真的切換全螢幕）。
         點 BACK 的螢幕、或按 Esc／Backspace 回到簡介。
   螢幕的位置 KEYS[].quad、VIEW 是從圖量的挖空範圍的四個角 [左上, 右上, 右下, 左下]（設計座標 1672×941）：
   每個螢幕都歪幾度、有一點透視，所以內容（底色、掃描線、字）整塊用 CSS matrix3d 貼到那四個角上，字才會和螢幕同一個角度。
   量法：逐列、逐欄看挖空範圍的左右、上下邊，四邊各取中段擬合一條直線（被電線咬掉的點當成離群值丟掉）、求交點；
   F 的左上角被電線擋住，是照看得到的邊手動量的。BACK 的右下角被角色的斗篷蓋住：quad 量的是看得到的部分（滑鼠的範圍，斗篷上不算），
   center 是整個螢幕的中心：挖空範圍上下 426–580、左緣 463，右緣照左邊外框的寬度（約 34px）推回去在 619，所以是 (541, 503)。
   字放在 center，右邊一點被斗篷擋住。
   內容一律放在螢幕正中間（不為了躲電線挪開）。
   ENTER 那個螢幕前面有兩條電線，粗點的大字被擋到一點還讀得出來；說明的小字放在沒被擋住的那個螢幕。 */
(function () {
  var ID = 'menu-about-interaction';
  // 5×7 點陣字（只有用到的字母）
  var FONT = {
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#']
  };
  // 兩指左右滑：左右兩個三角形
  var SWIPE = [
    '...#.....#...',
    '..##.....##..',
    '.###.....###.',
    '####.....####',
    '.###.....###.',
    '..##.....##..',
    '...#.....#...'
  ];
  // 沒選任何螢幕時的臉（> <）
  var FACE = [
    '#.........#',
    '.#.......#.',
    '..#.....#..',
    '.#.......#.',
    '#.........#',
    '...........',
    '....###....',
    '...........'
  ];
  // px：一個點陣的點畫多大（螢幕自己的座標，約等於設計座標）
  var KEYS = [
    { key: 'Enter', word: 'ENTER', quad: [[981.3, 225.6], [1147.1, 230.2], [1141.3, 364.6], [989.9, 365.3]], px: 4.4,
      text: { zh: '下一組畫面\nShift+Enter\n上一組', ja: '次の画面\nShift+Enter\n前の画面', en: 'Next screen\nShift+Enter:\nprevious' } },
    { key: 'Escape', word: 'ESC', quad: [[582.8, 46.4], [686.3, 45.7], [681.3, 152.4], [583.8, 154.1]], px: 5,
      text: { zh: '回到主選單\n選單裡是\n返回上一層', ja: 'メニューに戻る\nメニュー内は\n一つ前へ', en: 'Back to menu\nIn menus:\nup one level' } },
    { key: 'f', word: 'F', quad: [[429, 240], [519.5, 236], [516.5, 361], [431, 363]], px: 9,
      text: { zh: '全螢幕\n再按一次\n離開', ja: '全画面\nもう一度押すと\n解除', en: 'Fullscreen\nPress again\nto leave' } },
    { key: 'r', word: 'R', quad: [[280.5, 429], [382.3, 429.2], [375.1, 572], [285.7, 568.8]], px: 10,
      text: { zh: '回到預設\n只重設\n目前這一組', ja: '初期状態に戻す\n今の画面だけ', en: 'Reset\nthis screen\nonly' } },
    { key: null, art: SWIPE, quad: [[1388.7, 421.6], [1490.7, 429.2], [1494.4, 574.4], [1399.3, 573]], px: 6,
      name: { zh: '兩指滑動', ja: '二本指スワイプ', en: 'Two-finger swipe' },
      text: { zh: '觸控：兩指\n左右滑動\n切換畫面', ja: 'タッチ：二本指で\n左右にスワイプ\n画面切替', en: 'Touch: swipe\nwith 2 fingers\nto switch' } },
    { key: null, word: 'BACK', back: true, quad: [[461, 427.4], [620.8, 425.3], [601, 582.3], [467.9, 577.4]], center: [541, 503], px: 5,
      text: { zh: '回到簡介', ja: '紹介に戻る', en: 'Back to\nABOUT' } }
  ];
  var VIEW = [[784.1, 40.9], [933.7, 41.7], [928.6, 157], [791.4, 157]];   // 說明的螢幕
  var PAD = 10;                            // 畫的範圍比挖空的範圍多出幾 px（多的被圖蓋住）
  var NS = 'http://www.w3.org/2000/svg';

  var sec = MN.screen(ID, { enter: function () { select(-1, true); } });
  var wrap = sec.querySelector('.ai-screens');
  var sel = -1;
  var goBack = MN.back(sec, 'menu-about');

  // 點陣 → SVG：每個點一個 1×1 的方塊（相鄰的點連成一條，少一點元素）
  function bitmap(rows, px) {
    var w = rows[0].length, h = rows.length, d = '';
    rows.forEach(function (row, y) {
      for (var x = 0; x < w; x++) {
        if (row.charAt(x) !== '#') continue;
        var x0 = x;
        while (x + 1 < w && row.charAt(x + 1) === '#') x++;
        d += 'M' + x0 + ' ' + y + 'h' + (x - x0 + 1) + 'v1h-' + (x - x0 + 1) + 'z';
      }
    });
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', w * px);
    svg.setAttribute('height', h * px);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
    return svg;
  }
  function word(s) {                       // 把幾個字母排成一列，字母之間空一欄
    var rows = ['', '', '', '', '', '', ''];
    s.split('').forEach(function (ch, i) { FONT[ch].forEach(function (r, y) { rows[y] += (i ? '.' : '') + r; }); });
    return rows;
  }
  /* 把 el 貼到四個角 q 上：el 是一個 w × h 的長方形（四邊的平均長度），用 matrix3d 做透視對應。
     先把四個角從中心往外推 PAD px，多出來的一圈被圖的外框蓋住 */
  function place(el, q) {
    var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    function len(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
    var w = (len(q[0], q[1]) + len(q[3], q[2])) / 2, h = (len(q[0], q[3]) + len(q[1], q[2])) / 2;
    var p = q.map(function (c) { return [cx + (c[0] - cx) * (1 + 2 * PAD / w), cy + (c[1] - cy) * (1 + 2 * PAD / h)]; });
    w += PAD * 2; h += PAD * 2;
    // 單位正方形 → 四邊形的投影（Heckbert 的公式）：p[0] 左上、p[1] 右上、p[2] 右下、p[3] 左下
    var dx1 = p[1][0] - p[2][0], dx2 = p[3][0] - p[2][0], sx = p[0][0] - p[1][0] + p[2][0] - p[3][0];
    var dy1 = p[1][1] - p[2][1], dy2 = p[3][1] - p[2][1], sy = p[0][1] - p[1][1] + p[2][1] - p[3][1];
    var den = dx1 * dy2 - dy1 * dx2, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
    var a = p[1][0] - p[0][0] + g * p[1][0], b = p[3][0] - p[0][0] + k * p[3][0];
    var d = p[1][1] - p[0][1] + g * p[1][1], e = p[3][1] - p[0][1] + k * p[3][1];
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.transform = 'matrix3d(' + [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, p[0][0], p[0][1], 0, 1].join(',') + ')';
  }

  /* 四邊形內容的正中間會落在哪：透視對應把長方形的中心送到兩條對角線的交點（不是四個角的平均） */
  function middle(q) {
    var p = q[0], r = [q[2][0] - p[0], q[2][1] - p[1]], o = q[1], s = [q[3][0] - o[0], q[3][1] - o[1]];
    var t = ((o[0] - p[0]) * s[1] - (o[1] - p[1]) * s[0]) / (r[0] * s[1] - r[1] * s[0]);
    return [p[0] + t * r[0], p[1] + t * r[1]];
  }

  var els = KEYS.map(function (k, i) {
    var b = document.createElement('button');
    b.className = 'ai-key' + (k.back ? ' ai-back' : '');
    b.tabIndex = -1;
    place(b, k.quad);
    var g = bitmap(k.art || word(k.word), k.px);
    if (k.center) {                        // 字移到整個螢幕的中心（按鈕還是只蓋看得到的部分）
      var m0 = middle(k.quad);
      g.style.transform = 'translate(' + (k.center[0] - m0[0]).toFixed(1) + 'px,' + (k.center[1] - m0[1]).toFixed(1) + 'px)';
    }
    b.appendChild(g);
    b.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') select(i); });
    b.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch' && sel === i) select(-1); });
    b.addEventListener('click', function () { if (!Show.is(ID)) return; if (k.back) goBack(); else select(i); });
    wrap.appendChild(b);
    return b;
  });
  // 說明的螢幕：一張臉 + 文字，兩個只顯示一個
  var view = document.createElement('div');
  view.className = 'ai-view';
  place(view, VIEW);
  view.appendChild(bitmap(FACE, 9));
  var txt = document.createElement('p');
  view.appendChild(txt);
  wrap.appendChild(view);

  function words() {
    els.forEach(function (b, i) {
      var k = KEYS[i];
      b.setAttribute('aria-label', (k.word || Settings.t(k.name)) + '：' + Settings.t(k.text).replace(/\n/g, ' '));
    });
    txt.textContent = sel >= 0 ? Settings.t(KEYS[sel].text) : '';
  }
  function select(i, quiet) {
    if (i === sel) return;
    sel = i;
    els.forEach(function (b, k) { b.classList.toggle('on', k === i); });
    view.classList.toggle('on', i >= 0);
    words();
    if (!Settings.reducedMotion() && !quiet) {       // 轉台：閃一下雜訊
      view.classList.remove('tune'); void view.offsetWidth; view.classList.add('tune');
    }
    if (!quiet && i >= 0) Sound.play('move');
  }

  // 點螢幕以外的地方：回到臉（觸控沒有「滑鼠移開」）
  sec.addEventListener('click', function (e) { if (Show.is(ID) && !e.target.closest('.ai-key')) select(-1); });
  MN.keys(ID, function (e) {
    var k = e.key, i;
    if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); select((sel + 1) % KEYS.length); return; }
    if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); select(((sel < 0 ? 0 : sel) + KEYS.length - 1) % KEYS.length); return; }
    for (i = 0; i < KEYS.length; i++) {
      if (KEYS[i].key && KEYS[i].key.toLowerCase() === k.toLowerCase()) { if (k === 'Enter') e.preventDefault(); select(i); return; }
    }
  });

  // 雜訊：一小張隨機的綠點（和整頁的綠色單色螢幕同色），當成背景鋪在說明的螢幕上（只在轉台的那一下看得到）
  (function () {
    var c = document.createElement('canvas'), n = 48;
    c.width = c.height = n;
    var x = c.getContext('2d'), im = x.createImageData(n, n), i, v;
    for (i = 0; i < n * n; i++) { v = Math.random() * 255; im.data[i * 4] = v * 0.55; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v * 0.45; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    view.style.setProperty('--noise', 'url(' + c.toDataURL() + ')');
  })();

  Settings.on('lang', words);
  words();
})();
