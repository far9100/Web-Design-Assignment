// 畫面切換器：D2_index.html 裡每個 <section class="screen" id="名字"> 是一組畫面，
// 依它們在 HTML 裡的順序排列。Enter 下一組、Shift + Enter 上一組，切換時淡到黑再淡入。
// F 切換全螢幕（每一組畫面都一樣，所以放在這裡）。
//
// 選單（screens/menu/）：
//   - 選單的畫面加 class="hub"。在 hub 上 Enter、Esc 不由這裡處理，交給那個畫面自己（Enter 是「確定」）；
//   - 主選單 #menu 在 Enter 的循環裡（最後一組的下一組是主選單），其他選單畫面加 data-cycle="off"，
//     不會被 Enter、兩指滑動切到，只能由選單自己用 Show.go('名字') 進去；
//   - 不是 hub 的畫面按 Esc 回到主選單。
//
// 手機（主要輸入是觸控的裝置）沒有鍵盤，另外做了三件事，也都放在這裡：
//   - 兩指左右滑動 = 換下一組／上一組畫面（往左滑是下一組）；
//   - 直拿手機時把整頁轉 90°，畫面還是橫的、填滿螢幕（把手機轉橫著看）；
//   - 第一次點畫面時進入全螢幕，並試著把方向鎖成橫向（瀏覽器不支援就算了）。
//
// 每組畫面要遵守的約定：
//   - 自己的輸入處理先問 Show.is('名字')，不是目前這一組就不動作（轉場中也一律 false）；
//   - 自己的主迴圈先問 Show.current() === '名字'，不是就跳過這一格；
//   - 需要在進出時做事（重新排版、停止聲音……）就呼叫 Show.on('名字', { enter, leave })。
//     leave 在開始淡出時呼叫，enter 在新畫面顯示、開始淡入時呼叫。
//   - 排版用 Show.viewport() 的 w、h（不要直接用 window.innerWidth／innerHeight），
//     指標座標用 Show.point(e)（不要直接用 e.clientX／clientY 或 getBoundingClientRect）：
//     直拿手機時整頁被轉了 90°，這兩個函式回傳的是「轉正之後」的大小和座標。
//
// 這個檔案要在 js/settings.js 之後、所有畫面的程式之前載入，而且放在所有 .screen 的後面。
window.Show = (function () {
  var FADE = 450;   // 淡出、淡入各多久（毫秒），和 css/base.css 的 #veil 一致
  var screens = Array.prototype.slice.call(document.querySelectorAll('.screen'));
  var names = screens.map(function (el) { return el.id; });
  var cur = 0, busy = false, hooks = {};
  var veil = document.getElementById('veil');
  function hub(i) { return screens[i].classList.contains('hub'); }
  function inCycle(i) { return screens[i].getAttribute('data-cycle') !== 'off'; }
  var MENU = names.indexOf('menu');

  // 網址可以指定從哪一組開始：D2_index.html#cutin，或用數字 D2_index.html#2（第幾組作品，不算選單）。
  // 參考頁、作者頁的 BACK 就是用 #menu-about 回到簡介。
  // 只用一次：讀完就把 # 從網址拿掉，之後按 F5 重新整理一律從第一組（主選單）開始。
  var h = decodeURIComponent(location.hash.slice(1));
  if (h) {
    var i = names.indexOf(h);
    if (i < 0 && /^\d+$/.test(h)) i = names.indexOf(names.filter(function (n, k) { return !hub(k); })[+h - 1]);
    if (i >= 0 && i < names.length) cur = i;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 忽略 */ }
  }
  screens.forEach(function (el, i) { el.hidden = i !== cur; });

  function call(i, what) { var hk = hooks[names[i]]; if (hk && hk[what]) hk[what](); }

  // 從 cur 往前（d = 1）或往後（d = -1）找下一個在循環裡的畫面
  function step(d) {
    var i = cur;
    for (var n = 0; n < names.length; n++) {
      i = ((i + d) % names.length + names.length) % names.length;
      if (inCycle(i)) return i;
    }
    return cur;
  }

  function go(to) {
    to = ((to % names.length) + names.length) % names.length;
    if (busy || to === cur) return;
    busy = true;
    var from = cur;
    call(from, 'leave');
    veil.classList.add('on');
    setTimeout(function () {
      cur = to;
      screens[from].hidden = true;
      screens[to].hidden = false;
      document.body.style.cursor = '';
      call(to, 'enter');
      if (!hub(to)) showTip();
      veil.classList.remove('on');
      setTimeout(function () { busy = false; }, FADE);
    }, FADE);
  }

  /* ---------- 可用的畫面大小與指標座標（手機直拿時整頁轉 90°） ----------
     轉的方法：把 <body> 設成「寬 = 視窗高、高 = 視窗寬」再順時針轉 90°。<body> 有 transform 之後，
     裡面 position: fixed 的元素都改成相對它定位，所以各畫面的排版程式不用知道有沒有轉，
     只要把 viewport() 的 w、h 當成視窗大小就可以。 */
  var COARSE = false;
  try { COARSE = window.matchMedia('(pointer: coarse)').matches; } catch (err) { /* 忽略 */ }
  var vp = {};
  function viewport() {
    var iw = window.innerWidth, ih = window.innerHeight;
    var rot = COARSE && ih > iw;
    if (iw !== vp.iw || ih !== vp.ih || rot !== vp.rot) {
      vp = { iw: iw, ih: ih, rot: rot, w: rot ? ih : iw, h: rot ? iw : ih };
      var s = document.body.style;
      if (rot) {
        s.position = 'fixed'; s.left = '0'; s.top = '0';
        s.width = ih + 'px'; s.height = iw + 'px';
        s.transformOrigin = '0 0';
        s.transform = 'translateX(' + iw + 'px) rotate(90deg)';   // 畫面的上緣在手機的右邊
      } else {
        s.position = s.left = s.top = s.width = s.height = s.transformOrigin = s.transform = '';
      }
    }
    return vp;
  }
  function point(e) {
    var v = viewport();
    return v.rot ? { x: e.clientY, y: v.iw - e.clientX } : { x: e.clientX, y: e.clientY };
  }
  viewport();
  window.addEventListener('resize', viewport);
  // 有些手機轉向後視窗大小晚一點才更新，而且不一定會再送 resize：過一下再請各畫面重新排版
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 350);
  });

  /* ---------- 觸控：兩指左右滑動換畫面 ----------
     在捕獲階段看所有觸控點。第二根手指放下時手勢開始：先送一個 pointercancel 給目前畫面的 canvas，
     讓它放棄第一根手指已經開始的操作，之後到所有手指離開為止，觸控事件都不再傳給畫面。 */
  var SWIPE = 50;             // 兩指都至少滑這麼遠才算（CSS px）
  var AUTO_FULLSCREEN = true; // 觸控裝置第一次點畫面時進入全螢幕；不要的話改成 false
  var touches = {}, gesture = null, synthetic = false, fullTried = false;
  function ids() { return Object.keys(touches); }

  window.addEventListener('pointerdown', function (e) {
    if (synthetic || e.pointerType !== 'touch') return;
    var p = point(e);
    touches[e.pointerId] = { x0: p.x, y0: p.y, x: p.x, y: p.y };
    if (ids().length < 2) return;
    if (!gesture) {
      gesture = { done: false };
      var cv = screens[cur].querySelector('canvas');
      ids().forEach(function (id) {
        var t = touches[id];
        t.x0 = t.x; t.y0 = t.y;               // 從這一刻開始算滑了多遠
        if (+id === e.pointerId || !cv) return;
        synthetic = true;
        try { cv.dispatchEvent(new PointerEvent('pointercancel', { pointerId: +id, pointerType: 'touch', bubbles: true })); }
        catch (err) { /* 忽略 */ }
        synthetic = false;
      });
    }
    e.stopPropagation();
  }, true);

  window.addEventListener('pointermove', function (e) {
    var t = touches[e.pointerId];
    if (synthetic || !t) return;
    var p = point(e);
    t.x = p.x; t.y = p.y;
    if (!gesture) return;
    e.stopPropagation();
    var all = ids();
    if (gesture.done || all.length < 2) return;
    var a = touches[all[0]], b = touches[all[1]];
    var ax = a.x - a.x0, bx = b.x - b.x0, ay = a.y - a.y0, by = b.y - b.y0;
    if (ax * bx <= 0 || Math.min(Math.abs(ax), Math.abs(bx)) < SWIPE) return;   // 要同方向、都夠遠
    if (Math.abs(ax) + Math.abs(bx) < (Math.abs(ay) + Math.abs(by)) * 1.3) return;   // 要比較接近水平
    gesture.done = true;
    if (inCycle(cur)) go(step(ax < 0 ? 1 : -1));   // 往左滑 = 下一組（設定、簡介畫面裡不換）
  }, true);

  function lift(e) {
    if (synthetic || !touches[e.pointerId]) return;
    delete touches[e.pointerId];
    if (gesture) {
      e.stopPropagation();
      if (!ids().length) gesture = null;
    } else if (e.type === 'pointerup' && COARSE && AUTO_FULLSCREEN && !fullTried) {
      fullTried = true;                       // 只試一次：使用者自己離開全螢幕後不會再被拉回去
      enterFullscreen();
    }
  }
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);
  window.addEventListener('blur', function () { touches = {}; gesture = null; });

  if (COARSE) {
    // 長按不要跳出選單；iPhone 的兩指縮放手勢也不要
    window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }

  // 手機第一次進到作品畫面（不是選單）時，提示兩指滑動可以換畫面；「操作提示」關掉時不顯示
  var tipShown = false;
  function showTip() {
    if (!COARSE || tipShown || !Settings.get('hints')) return;
    tipShown = true;
    var tip = document.createElement('div');
    tip.id = 'show-hint';
    tip.textContent = Settings.t({ zh: '兩指左右滑動：切換畫面', ja: '二本指で左右にスワイプ：画面を切り替え', en: 'Swipe left or right with two fingers to switch screens' });
    document.body.appendChild(tip);
    setTimeout(function () { tip.classList.add('on'); }, 600);
    setTimeout(function () { tip.classList.remove('on'); }, 5600);
  }
  if (!hub(cur)) showTip();

  function enterFullscreen() {
    try {
      var el = document.documentElement;
      if (document.fullscreenElement || !el.requestFullscreen) return;
      el.requestFullscreen().then(function () {
        var o = window.screen && window.screen.orientation;
        if (o && o.lock) o.lock('landscape').catch(function () { /* 不支援時忽略 */ });
      }).catch(function () { /* 環境不允許時忽略 */ });
    } catch (err) { /* 忽略 */ }
  }

  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(function () { /* 環境不允許時忽略 */ });
    } catch (err) { /* 忽略 */ }
  }

  // 捕獲階段：比各組自己掛在 window 上的鍵盤處理先收到，Enter、Esc 和 F 就不會傳下去。
  // 選單（hub）上的 Enter、Esc 例外：交給選單自己處理。
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var full = e.key === 'f' || e.key === 'F';
    if (full) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) toggleFullscreen();
      return;
    }
    if ((e.key !== 'Enter' && e.key !== 'Escape') || hub(cur)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (e.key === 'Escape') { if (MENU >= 0) go(MENU); }
    else go(step(e.shiftKey ? -1 : 1));
  }, true);

  return {
    coarse: COARSE,             // 主要輸入是觸控（手機、平板）
    viewport: viewport,         // { w, h, rot }：可用的畫面大小（直拿手機時已轉成橫的）
    point: point,               // 指標事件 → 同一個座標系裡的 { x, y }
    is: function (name) { return !busy && names[cur] === name; },
    current: function () { return names[cur]; },
    list: function () { return names.slice(); },
    on: function (name, hk) { hooks[name] = hk; },
    go: function (name) { var i = names.indexOf(name); if (i >= 0) go(i); },
    next: function () { go(step(1)); },       // 循環裡的下一組（略過 data-cycle="off" 的畫面）
    prev: function () { go(step(-1)); },
    toggleFullscreen: toggleFullscreen
  };
})();
