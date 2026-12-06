/* 版面、輸入分派、面板、主迴圈 */
(function () {
  var W = CI.W, H = CI.H, N = CI.CHARS.length;
  var screen = document.getElementById('cutin');
  var cv = document.getElementById('cutin-stage');
  var ctx = cv.getContext('2d');
  var bufCvs = [document.createElement('canvas'), document.createElement('canvas')];
  var bufs = bufCvs.map(function (b) { return b.getContext('2d'); });
  var dev = document.getElementById('cutin-dev');
  var hintEl = document.getElementById('cutin-hint');

  /* 素材：每個角色 × 每種畫風（中間六種 + 側邊兩種）一張 <img>，放進 #cutin-assets。
     canvas 只 drawImage，不讀像素（file:// 限制） */
  var assetBox = document.getElementById('cutin-assets');
  var LOOKS = CI.STYLES.concat([CI.SIDE.prev, CI.SIDE.next]);
  CI.img = {};
  CI.CHARS.forEach(function (ch) {
    CI.img[ch.id] = {};
    LOOKS.forEach(function (look) {
      var im = new Image();
      im.alt = '';
      im.src = 'images/cutin/' + ch.id + '-' + look.id + '.webp';
      assetBox.appendChild(im);
      CI.img[ch.id][look.id] = im;
    });
  });

  var st = CI.freshState();
  st.idx = CI.mod(st.idx, N);
  if (CI.styleIndex(st.style) < 0) st.style = CI.defaults.style;
  var S = CI.STYLES.length;

  var view = {
    shown: st.idx,            // 目前轉到的位置（連續值，可超過 N）
    style: { a: CI.styleIndex(st.style), b: CI.styleIndex(st.style), t: 0 },   // 中間畫風：a 換到 b，進度 t
    hoverZone: 0,             // 游標下是哪一塊（0 目前、1 下一個、-1 上一個）
    hot: null,                // 游標下的把手或線（CI.Fan.pick 的結果）
    ui: 0,                    // 線和把手的不透明度 0..1
    text: st.text ? 1 : 0     // 兩排字（字幕）的不透明度 0..1，跟著 st.text 淡入淡出
  };
  var UI_IDLE = 5000;         // 多久沒有操作，線和把手就淡出（毫秒）
  var uiUntil = 0;
  var target = st.idx;        // 目標位置（整數，不取餘數，轉動才有方向）
  var STYLE_FADE = 0.35;      // 換畫風的交叉淡化（秒）
  var TEXT_FADE = 0.25;       // 字幕開關的淡入淡出（秒）
  var dirty = true, lastDraw = 0;

  /* ---------- 版面：16:9 畫面框 ---------- */
  function layout() {
    var vp = Show.viewport(), vw = vp.w, vh = vp.h;   // 直拿手機時是轉正之後的大小
    var s = Math.min(vw / W, vh / H);
    var sw = Math.round(W * s), sh = Math.round(H * s);
    screen.style.width = sw + 'px';
    screen.style.height = sh + 'px';
    view.left = (vw - sw) / 2;               // 畫面框的位置（style.css 用 50% 置中，這裡算出同樣的值給 toStage 用）
    view.top = (vh - sh) / 2;
    view.px = W / sw;                        // 一個 CSS px 的舞台長度（線和把手的粗細用）
    var dpr = Math.min(window.devicePixelRatio || 1, Show.coarse ? 2 : 1.5);   // 手機畫面小、像素密，多給一點才不糊
    var bw = Math.min(Math.round(sw * dpr), 2400);
    var bh = Math.round(bw * H / W);
    [cv].concat(bufCvs).forEach(function (c) { c.width = bw; c.height = bh; });
    [ctx].concat(bufs).forEach(function (c) { c.setTransform(bw / W, 0, 0, bh / H, 0, 0); });
    dirty = true;
  }

  function toStage(e) {
    var p = Show.point(e);
    return { x: (p.x - view.left) * view.px, y: (p.y - view.top) * view.px };
  }

  /* ---------- 動作 ---------- */
  function go(d) {                           // 換角色；畫風是全域設定，保留不變
    target += d;
    st.idx = CI.mod(target, N);
    if (CI.reducedMotion()) view.shown = target;
    dirty = true;
  }

  /* 換中間的畫風：d = 1 下一種、-1 上一種 */
  function cycleStyle(d) {
    var s = view.style;
    var from = s.t > 0.5 ? s.b : s.a;         // 連按時從目前比較接近的那張開始淡
    var to = CI.mod(s.b + d, S);
    setStyle(from, to);
    st.style = CI.STYLES[to].id;
  }
  /* 字幕（兩排大字）開關：全域設定，所有角色一起 */
  function toggleText() {
    st.text = !st.text;
    hint(st.text ? Settings.t({ zh: '顯示字幕', ja: '字幕を表示', en: 'Captions on' })
      : Settings.t({ zh: '隱藏字幕　·　點同一個位置再顯示', ja: '字幕を非表示　·　同じ場所をもう一度タップで表示', en: 'Captions off  ·  tap the same spot to show them again' }), 1400);
    dirty = true;
  }

  function setStyle(from, to) {
    view.style = CI.reducedMotion() || from === to ? { a: to, b: to, t: 0 } : { a: from, b: to, t: 0 };
    dirty = true;
  }

  var hintTimer = 0;
  /* tip = true 的是操作說明：選單「互動」裡關掉「操作提示」時不顯示（換畫風、重設這類回應照常顯示） */
  function hint(msg, ms, tip) {
    if (tip && !Settings.get('hints')) return;
    hintEl.textContent = msg;
    hintEl.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hintEl.classList.remove('show'); }, ms || 1600);
  }

  var resetArmed = 0;
  function askReset() {
    var now = performance.now();
    if (now - resetArmed < 2000) {
      var keep = st.idx;
      st = CI.freshState();                    // 構圖和畫風都回到預設（黑底）
      st.idx = keep;
      setStyle(view.style.t > 0.5 ? view.style.b : view.style.a, CI.styleIndex(st.style));
      showUI();
      resetArmed = 0;
      hint(Settings.t({ zh: '已恢復預設構圖', ja: 'デフォルトの構図に戻しました', en: 'Layout reset' }));
      dirty = true;
    } else {
      resetArmed = now;
      hint(Settings.t({ zh: '再按一次 R 恢復預設構圖', ja: 'もう一度 R でデフォルトの構図に戻す', en: 'Press R again to reset the layout' }), 2000);
    }
  }

  /* ---------- 指標輸入 ----------
     線和把手平常是隱藏的。點一下畫面（或滑鼠移到線、把手附近）就出現細白線，
     五秒沒有操作就淡出。線看得見的時候才能拖；看不見時按下去就是一般的點擊或滑動。 */
  var press = null;           // { cx, cy, x, y, hit, grab, moved, ox, oy }

  function showUI() { uiUntil = performance.now() + UI_IDLE; dirty = true; }
  /* 多近算點到線（舞台座標；把手是 1.8 倍）。以螢幕上的 CSS px 為準：觸控 22、滑鼠 14，
     畫面縮小時（手機）換算成比較多的舞台單位，手指才按得到 */
  function tolFor(e) { return (e.pointerType === 'touch' ? 22 : 14) * Math.max(1, view.px); }
  var HOLD_GRAB = 250;        // 觸控：線看得見、按住超過這麼久（毫秒）再移動，就算抓住那條線
  var HOLD_ONLY = 450;        // 觸控：按住超過這麼久才放開，只叫出白線，不換角色也不換畫風
  function cursorFor(hit) { return !hit ? 'pointer' : hit.kind === 'vertex' ? 'move' : 'grab'; }

  function updateHover(p, e) {
    var hit = CI.Fan.pick(st, p.x, p.y, tolFor(e));
    if (hit) showUI();                        // 滑鼠移到線或把手附近也算操作
    var z = hit ? 0 : CI.Fan.zone(st, p.x, p.y);
    if (JSON.stringify(hit) !== JSON.stringify(view.hot) || z !== view.hoverZone) dirty = true;
    view.hot = hit;
    view.hoverZone = z;
    cv.style.cursor = cursorFor(hit);
  }

  cv.addEventListener('pointerdown', function (e) {
    if (!Show.is('cutin')) return;
    var p = toStage(e), q = Show.point(e);
    var hit = CI.Fan.pick(st, p.x, p.y, tolFor(e));
    press = {
      cx: q.x, cy: q.y, x: p.x, y: p.y, moved: false,
      hit: hit, grab: !!hit && view.ui > 0.5,  // 線看得見才算抓住
      ox: st.vx - p.x, oy: st.vy - p.y,
      touch: e.pointerType === 'touch', t0: performance.now()
    };
    showUI();
    if (press.grab) {
      cv.setPointerCapture(e.pointerId);
      view.hot = hit;
      cv.style.cursor = hit.kind === 'vertex' ? 'move' : 'grabbing';
    }
  });

  cv.addEventListener('pointermove', function (e) {
    var p = toStage(e), q = Show.point(e);
    if (press && !press.moved && Math.hypot(q.x - press.cx, q.y - press.cy) > (press.touch ? 8 : 4)) {
      press.moved = true;
      // 觸控沒有「滑鼠移過去線就出現」這一步：按在線上不放，線淡入之後再拖，就直接抓住（不用先點一下）
      if (press.touch && !press.grab && press.hit && view.ui > 0.5 && performance.now() - press.t0 > HOLD_GRAB) {
        press.grab = true;
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
        view.hot = press.hit;
      }
    }
    if (press && press.grab) {
      if (!press.moved) return;
      var h = press.hit;
      if (h.kind === 'vertex') CI.Fan.moveVertex(st, p.x + press.ox, p.y + press.oy);
      else CI.Fan.moveEnd(st, h.k, p.x, p.y, h.kind === 'line');
      showUI();
      return;
    }
    if (!press) updateHover(p, e);
  });

  function endPointer(e) {
    var pr = press; press = null;
    if (!pr) return;
    if (pr.grab) {                            // 拖完（或只是點了一下把手）：不當成點擊
      updateHover(toStage(e), e);
      return;
    }
    var q = Show.point(e), dx = q.x - pr.cx, dy = q.y - pr.cy;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx) * 1.3) {
      go(dy < 0 ? 1 : -1);                    // 往上滑 = 下一個
    } else if (Math.hypot(dx, dy) < 10) {
      if (pr.touch && performance.now() - pr.t0 > HOLD_ONLY) return;   // 長按：只叫出白線
      var z = CI.Fan.zone(st, pr.x, pr.y);
      if (z !== 0) go(z);
      else if (CI.Fan.textHit(CI.CHARS[CI.mod(target, N)], pr.x, pr.y)) toggleText();   // 點中間的名字：開關字幕
      else cycleStyle(e.shiftKey ? -1 : 1);
    }
  }
  cv.addEventListener('pointerup', endPointer);
  cv.addEventListener('pointercancel', function () { press = null; });
  cv.addEventListener('pointerleave', function () {
    if (press) return;
    if (view.hoverZone || view.hot) dirty = true;
    view.hoverZone = 0; view.hot = null;
  });

  var lastWheel = 0;
  cv.addEventListener('wheel', function (e) {
    e.preventDefault();
    var now = performance.now();
    if (now - lastWheel < 320 || Math.abs(e.deltaY) < 2) return;
    lastWheel = now;
    go(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (!Show.is('cutin')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowLeft') { go(-1); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'ArrowRight') { go(1); e.preventDefault(); }
    else if (k === ' ') { cycleStyle(e.shiftKey ? -1 : 1); e.preventDefault(); }
    else if (k === 'q' || k === 'Q') { dev.hidden = !dev.hidden; dirty = true; }
    else if (k === 'r' || k === 'R') askReset();
  });

  window.addEventListener('resize', layout);

  /* ---------- 開發面板（Q） ---------- */
  function devText() {
    var ch = CI.CHARS[CI.mod(target, N)];
    return [
      '操作',
      '  點上方／下方、滾輪、方向鍵、上下滑：換角色',
      '  點中間、空白鍵：換畫風（Shift：上一種）',
      '  點中間的名字（下排大字）：隱藏字幕；再點同一個位置：顯示',
      '  點一下畫面：出現線和把手（5 秒沒操作就消失；開著面板時一直顯示）',
      '  拖起點（大圓點）：沿邊框移動（會推著終點走）　拖線或終點（小圓點）：終點沿邊框移動',
      '  Q：開關面板　R 連按兩次：恢復預設構圖',
      '  Enter：下一組畫面　Shift + Enter：上一組',
      '',
      '目前',
      '  角色　' + ch.name + '（' + ch.id + '）',
      '  畫風　' + CI.STYLES[view.style.b].name + '（' + CI.STYLES[view.style.b].id + '）' + (view.style.b + 1) + '/' + S
        + '　上方：' + CI.SIDE.prev.name + '　下方：' + CI.SIDE.next.name,
      '  起點　vx: ' + Math.round(st.vx) + ', vy: ' + Math.round(st.vy),
      '  終點　e: [' + st.e.map(function (t) {
        var q = CI.Fan.ptAt(t); return Math.round(t) + '(' + Math.round(q.x) + ',' + Math.round(q.y) + ')';
      }).join(', ') + ']',
      '  繪製　' + lastDraw.toFixed(1) + ' ms'
    ].join('\n');
  }

  /* ---------- 主迴圈：有變化才重畫 ---------- */
  var prev = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (Show.current() !== 'cutin') { requestAnimationFrame(frame); return; }   // 不在這一組：暫停

    var d = target - view.shown;
    if (Math.abs(d) > 0.0005) {
      view.shown += d * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - view.shown) < 0.0015) view.shown = target;
      dirty = true;
    }
    // 線和把手：有操作、正在拖、開著面板、或選單「互動」打開常駐顯示時顯示；淡入快、淡出慢
    var uiTarget = (now < uiUntil || (press && press.grab) || !dev.hidden || Settings.get('pinned')) ? 1 : 0;
    if (view.ui !== uiTarget) {
      view.ui = uiTarget ? Math.min(1, view.ui + dt * 8) : Math.max(0, view.ui - dt * 2.5);
      dirty = true;
    }
    var textTarget = st.text ? 1 : 0;
    if (view.text !== textTarget) {
      var ts = CI.reducedMotion ? 1 : dt / TEXT_FADE;
      view.text = textTarget ? Math.min(1, view.text + ts) : Math.max(0, view.text - ts);
      dirty = true;
    }
    if (view.style.a !== view.style.b) {
      view.style.t += dt / STYLE_FADE;
      if (view.style.t >= 1) view.style = { a: view.style.b, b: view.style.b, t: 0 };
      dirty = true;
    }

    if (dirty) {
      var t0 = performance.now();
      CI.Fan.draw(ctx, bufs, st, view);
      lastDraw = performance.now() - t0;
      if (!dev.hidden) dev.textContent = devText();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }

  /* 所有圖片載入完再開始 */
  var ready = false, introShown = false;
  function start() {
    ready = true;
    layout();
    requestAnimationFrame(frame);
    if (Show.current() === 'cutin') intro();
  }
  /* 第一次看到這組畫面時（圖片也都載入了）顯示操作說明；從選單進來時才看得到，所以不在載入時就顯示 */
  function intro() {
    if (!ready || introShown) return;
    introShown = true;
    hint(Show.coarse
      ? Settings.t({ zh: '點兩側換角色、點中間換畫風　·　按住畫面出現白線，可以拖動分割',
                     ja: '左右をタップでキャラ切替、中央で画風切替　·　長押しで白線が出て、分割をドラッグできます',
                     en: 'Tap the sides to switch character, the middle to switch style  ·  press and hold to drag the split' })
      : Settings.t({ zh: '點兩側換角色、點中間換畫風　·　點一下出現白線，可以拖動分割　·　Enter 下一組',
                     ja: '左右をクリックでキャラ切替、中央で画風切替　·　クリックで白線が出て、分割をドラッグできます　·　Enter で次へ',
                     en: 'Click the sides to switch character, the middle to switch style  ·  click to show the lines and drag the split  ·  Enter for next' }),
      3600, true);
  }
  Show.on('cutin', { enter: function () { layout(); intro(); } });
  var imgs = assetBox.querySelectorAll('img'), left = imgs.length;
  function one() { if (--left === 0) start(); }
  Array.prototype.forEach.call(imgs, function (im) {
    if (im.complete && im.naturalWidth) one();
    else { im.addEventListener('load', one); im.addEventListener('error', one); }
  });

  // 測試用
  CI._debug = { st: function () { return st; }, view: function () { return view; }, go: go, cycleStyle: cycleStyle };
})();
