/* 主選單（#menu）：開始、設定、簡介，三個選項橫著疊在月亮上（排版見 style.css 的 .mn-list）。
   字寫在 D2_index.html：大字是介面語言、小字是另一種（中日文介面配英文小字，英文介面配中文小字），換語言由 js/settings.js 換字。
   滑鼠移上去或 ↑ ↓ 選擇，選中的那一項伸出粉紅帶子；點擊、Enter 或空白鍵確定。
   Enter 在這裡是「確定」（js/show.js 不攔 hub 畫面的 Enter），選 BEGIN 時等於切到下一組；Shift + Enter 回到最後一組。 */
(function () {
  var ID = 'menu';
  var MOON = [1023, 802];        // 月亮的圓心（背景圖的設計座標；半徑在 style.css 的 --moon-r）
  var sec, stage, list, items, sel = 0;

  sec = MN.screen(ID, { enter: enter });
  stage = sec.querySelector('.mn-stage');
  list = sec.querySelector('.mn-list');
  items = Array.prototype.slice.call(list.querySelectorAll('.mn-item'));

  function select(i, quiet) {
    i = (i + items.length) % items.length;
    if (i !== sel && !quiet) Sound.play('move');
    sel = i;
    items.forEach(function (el, k) { el.classList.toggle('on', k === i); });
  }

  function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

  function activate(i) {
    if (!Show.is(ID)) return;
    select(i, true);
    flash(items[i]);
    Sound.play('select');
    var to = items[i].getAttribute('data-go');
    MN.wait(140, function () { if (to === 'next') Show.next(); else Show.go(to); });
  }

  items.forEach(function (el, i) {
    el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') select(i); });
    el.addEventListener('focus', function () { select(i, true); });
    el.addEventListener('click', function () { activate(i); });
  });

  MN.keys(ID, function (e) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); select(sel - 1); }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); select(sel + 1); }
    else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); if (!e.repeat) Show.prev(); }
    else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); activate(sel); }
  });

  // 字的顏色在月亮邊緣換色（style.css 的漸層），漸層的圓心要是「月亮的圓心在這個項目自己座標裡的位置」。
  // 沒動過的項目用 CSS 算就對了；用開發者模式移動、旋轉過以後（js/dev.js 送 dev-change），在這裡照實際的位置重算：
  // 在項目裡放三個量測點、舞台上放一個，從它們在螢幕上的位置解出來（縮放、旋轉、手機直拿都算在內）
  function at(parent, x, y) {
    var p = document.createElement('i');
    p.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:0;height:0';
    parent.appendChild(p);
    var r = p.getBoundingClientRect();
    parent.removeChild(p);
    return [r.left, r.top];
  }
  function tint() {
    var m = at(stage, MOON[0], MOON[1]);
    items.forEach(function (el) {
      var o = at(el, 0, 0), ex = at(el, 100, 0), ey = at(el, 0, 100);
      var a = (ex[0] - o[0]) / 100, b = (ey[0] - o[0]) / 100, c = (ex[1] - o[1]) / 100, d = (ey[1] - o[1]) / 100;
      var det = a * d - b * c;
      if (!det) return;
      var dx = m[0] - o[0], dy = m[1] - o[1];
      el.style.setProperty('--mx', ((d * dx - b * dy) / det).toFixed(1) + 'px');
      el.style.setProperty('--my', ((a * dy - c * dx) / det).toFixed(1) + 'px');
    });
  }
  window.addEventListener('dev-change', function () { if (Show.current() === ID) tint(); });

  function enter() {
    // 每次進來都從 BEGIN 開始；項目從右邊依序滑進來
    select(0, true);
    if (!Settings.reducedMotion()) {
      items.forEach(function (el, k) {
        el.classList.remove('in'); void el.offsetWidth;
        el.style.animationDelay = (0.08 + k * 0.07) + 's';
        el.classList.add('in');
      });
    }
  }
  if (Show.current() === ID) enter();
})();
