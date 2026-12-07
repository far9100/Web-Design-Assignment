/* 主選單（#menu）：開始、設定、簡介，三個選項橫著疊在月亮上（排版見 style.css 的 .mn-list）。
   字寫在 D2_index.html：大字是介面語言、小字是另一種（中日文介面配英文小字，英文介面配中文小字），換語言由 js/settings.js 換字。
   滑鼠移上去或 ↑ ↓ 選擇，選中的那一項伸出粉紅帶子；點擊、Enter 或空白鍵確定。
   Enter 在這裡是「確定」（js/show.js 不攔 hub 畫面的 Enter），選 BEGIN 時等於切到下一組；Shift + Enter 回到最後一組。 */
(function () {
  var ID = 'menu';
  var sec, list, items, sel = 0;

  sec = MN.screen(ID, { enter: enter });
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
