// 開發者模式（全域名稱 Dev）：在選單的六個畫面上直接調整文字的位置、角度、內容、顏色、深淺。
// Ctrl + Shift + D 打開／關閉。調整只留在記憶體裡（重新整理就沒了），不會改到任何檔案：
// 調好以後按面板上的「複製變更」，把那段文字交給 Claude，由 Claude 改回 HTML / CSS / JS。
//
// 打開時：
//   - 選單本身的滑鼠、鍵盤操作暫停（不會切畫面、不會觸發選項），改成「選文字」：
//     滑鼠移到文字上出現虛線框，點一下選取（實線框），直接拖動就是移動位置；
//   - 方向鍵微調位置（一次 1，加 Shift 一次 10）；[ 和 ] 轉角度（一次 1°，加 Shift 一次 5°）；
//   - 右邊的面板：換畫面、換語言、改內容、顏色、深淺、精確的位置和角度數字，以及「複製變更」。
//   - 主選單的三個選項是「整組」（GROUPS）：點它的字先選到整組（大字、小字、粉紅帶子一起動），
//     整組選著的時候再點一下裡面的字，才選到那一段字；面板的「選上一層」可以再往外選（例如三個選項一起）。
// 位置的單位：在背景圖上的字（.mn-stage 裡）是背景圖的設計座標 px；貼著視窗的介面（.mn-chrome 裡）是
// 介面的設計 px（和那裡的其他尺寸一樣乘上 --k）。用 CSS 的 translate 位移，不動原本的 left / top / transform。
// 角度用 CSS 的 rotate（度，順時針為正），繞著元素自己的 transform-origin 轉，疊在原本的 transform 外面。
// 每次套用變更後送出 window 的 dev-change 事件（主選單用它重算字在月亮邊緣換色的位置）。
//
// 這個檔案要在 js/settings.js 之後、js/show.js 之前載入：鍵盤要比 Show 的處理（Enter、Esc、F）先收到。
// 用到的 Show、Settings 都在執行時才讀，不需要它們先載入完。
window.Dev = (function () {
  var SCREENS = [
    ['menu', '主選單'], ['menu-settings', '設定'], ['menu-language', '語言'],
    ['menu-sound', '聲音'], ['menu-interaction', '互動'], ['menu-about', '簡介'],
    ['menu-about-info', '簡介內容']
  ];
  var LANG_NAME = { zh: '中文', ja: '日本語', en: 'English' };
  // 這些地方的文字是程式寫進去的（換語言、切換開關時會重寫），改內容要改的是 JS
  var GENERATED = '.ab-body, .ia-desc, .ia-state, .vo-big, .vo-back-sub, .lg-current';
  // 整組一起調的元素：點裡面的字先選到整組
  var GROUPS = '.mn-list .mn-item';

  var on = false;
  var changes = {};          // 路徑 → { screen, desc, stage, orig: {text, color, opacity}, x, y, rot, color, opacity, text: {zh, ja, en} }
  var order = [];            // 路徑，照第一次修改的順序
  var hoverEl = null, selEl = null, drag = null;
  var panel = null, ui = {};

  // ---------- 小工具 ----------
  function current() { return window.Show ? Show.current() : null; }
  function isMenu(id) { return SCREENS.some(function (s) { return s[0] === id; }); }
  function section() { var id = current(); return isMenu(id) ? document.getElementById(id) : null; }
  function lang() { return window.Settings ? Settings.get('lang') : 'zh'; }
  function inPanel(t) { return panel && t && t.nodeType === 1 && panel.contains(t); }

  function ownText(el) {     // 元素自己（不含子元素）的文字
    var s = '';
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) s += n.nodeValue;
    return s.trim();
  }
  function label(el) {       // 顯示用：自己的文字；整組的話是裡面所有的字
    return ownText(el) || el.textContent.replace(/\s+/g, ' ').trim();
  }
  function textAt(x, y) {    // 游標下最上面的那段文字。選單元素平常不收滑鼠（css/dev.css），
    var sec = section();     // 這裡暫時打開，用瀏覽器自己的命中測試：斜的、轉過的字照實際的形狀找
    if (!sec) return null;
    var root = document.documentElement;
    root.classList.add('dev-hit');
    var hit = document.elementsFromPoint(x, y);
    root.classList.remove('dev-hit');
    for (var i = 0; i < hit.length; i++) {
      var el = hit[i];
      if (el !== sec && sec.contains(el) && !el.closest('svg') && ownText(el)) return el;
    }
    return null;
  }
  function pathOf(el) {      // 從畫面的 <section> 開始的唯一選擇器，換語言、程式重寫內容後還找得回來
    var parts = [];
    while (el && !el.classList.contains('screen')) {
      var i = 1;
      for (var s = el.previousElementSibling; s; s = s.previousElementSibling) i++;
      parts.unshift(el.tagName.toLowerCase() + ':nth-child(' + i + ')');
      el = el.parentElement;
    }
    return '#' + el.id + ' > ' + parts.join(' > ');
  }
  function descOf(el) {
    var c = (el.getAttribute('class') || '').trim().split(/\s+/).filter(function (k) { return k && k.slice(0, 4) !== 'dev-'; }).map(function (k) { return '.' + k; }).join('');
    return el.tagName.toLowerCase() + c;
  }
  function hex(rgb) {
    var m = rgb.match(/[\d.]+/g);
    if (!m) return '#ffffff';
    return '#' + m.slice(0, 3).map(function (v) { return ('0' + Math.round(+v).toString(16)).slice(-2); }).join('');
  }
  function round(v) { return Math.round(v * 10) / 10; }

  // ---------- 套用變更 ----------
  function entry(el) {
    var p = pathOf(el);
    if (!changes[p]) {
      var cs = getComputedStyle(el);
      changes[p] = {
        screen: current(), desc: descOf(el), stage: !!el.closest('.mn-stage'),
        generated: !!el.closest(GENERATED),
        shared: !el.closest(GENERATED) && !el.hasAttribute('data-ja') && !el.hasAttribute('data-en'),   // 沒有翻譯：三種語言共用同一段字
        group: !ownText(el),                                                                            // 沒有自己的文字：整組
        orig: { text: label(el), color: hex(cs.color), opacity: +cs.opacity, lang: lang() },
        x: 0, y: 0, rot: 0, color: null, opacity: null, text: {}
      };
      order.push(p);
    }
    return changes[p];
  }
  function textKey(c) { return c.shared ? 'all' : lang(); }   // 內容存在哪個語言底下
  function translateFor(c, x, y) {
    return c.stage ? x + 'px ' + y + 'px' : 'calc(' + x + 'px * var(--k)) calc(' + y + 'px * var(--k))';
  }
  function apply(el, c) {
    el.style.translate = (c.x || c.y) ? translateFor(c, c.x, c.y) : '';
    el.style.rotate = c.rot ? c.rot + 'deg' : '';
    el.style.color = c.color || '';
    el.style.opacity = c.opacity == null ? '' : c.opacity;
    var t = c.text[textKey(c)];
    if (t != null && ownText(el) !== t) {
      // 只換元素自己的文字節點，子元素保留
      var done = false;
      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
        if (!done) { n.nodeValue = t; done = true; } else n.nodeValue = '';
      }
      if (!done) el.insertBefore(document.createTextNode(t), el.firstChild);
    }
    window.dispatchEvent(new Event('dev-change'));
  }
  function reapplyAll() {    // 換語言、程式重寫內容以後，照路徑找回元素再套一次
    order.forEach(function (p) {
      var el = document.querySelector(p);
      if (el) apply(el, changes[p]);
    });
    if (selEl && !selEl.isConnected) select(null);
    refresh();
  }

  // ---------- 選取、拖動 ----------
  function setHover(el) {
    if (hoverEl === el) return;
    if (hoverEl) hoverEl.classList.remove('dev-hover');
    hoverEl = el;
    if (el && el !== selEl) el.classList.add('dev-hover');
  }
  function select(el) {
    if (selEl) selEl.classList.remove('dev-selected');
    selEl = el;
    if (el) { el.classList.remove('dev-hover'); el.classList.add('dev-selected'); }
    refresh();
    dodge();
  }
  function dodge() {         // 選到的文字被面板蓋住：面板換到另一邊（選取後面板會變高，所以在 refresh 之後量）
    if (!selEl || !panel) return;
    var a = selEl.getBoundingClientRect(), b = panel.getBoundingClientRect();
    if (a.width && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) panel.classList.toggle('left');
  }
  // 位移 1 單位在螢幕上會移多少（含背景圖的縮放、選單斜放的角度、手機直拿時整頁的旋轉）：
  // 實際把元素各往 x、y 推一下量出來，拖動時用它的反矩陣把滑鼠的移動換回位移的單位
  function jacobian(el, c) {
    function center() { var r = el.getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; }
    var D = 100, o = center();
    el.style.translate = translateFor(c, c.x + D, c.y); var px = center();
    el.style.translate = translateFor(c, c.x, c.y + D); var py = center();
    apply(el, c);
    var a = (px[0] - o[0]) / D, b = (py[0] - o[0]) / D, cc = (px[1] - o[1]) / D, d = (py[1] - o[1]) / D;
    var det = a * d - b * cc || 1;
    return [d / det, -b / det, -cc / det, a / det];   // 反矩陣
  }
  function moveBy(el, dx, dy) {
    var c = entry(el);
    c.x = round(c.x + dx); c.y = round(c.y + dy);
    apply(el, c);
    refresh();
  }
  function rotateBy(el, d) {
    var c = entry(el);
    c.rot = round(c.rot + d);
    apply(el, c);
    refresh();
  }
  function up() {            // 選上一層（到舞台或介面那一層為止）
    var p = selEl && selEl.parentElement;
    if (!p || /(^| )(mn-stage|mn-chrome|screen)( |$)/.test(p.className)) return;
    select(p);
  }

  // ---------- 事件：打開時攔下選單的輸入 ----------
  function onKey(e) {
    if (e.type === 'keydown' && e.ctrlKey && e.shiftKey && e.code === 'KeyD') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) toggle();
      return;
    }
    if (!on) return;
    e.stopImmediatePropagation();                       // 面板以外的地方：選單、Show 都收不到
    if (inPanel(e.target)) return;                      // 在面板的輸入框裡打字：照常
    if (e.type !== 'keydown') return;
    var k = e.key, step = e.shiftKey ? 10 : 1;
    var dir = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[k];
    var turn = { BracketLeft: -1, BracketRight: 1 }[e.code];
    if (dir && selEl) { e.preventDefault(); moveBy(selEl, dir[0], dir[1]); }
    else if (turn && selEl) { e.preventDefault(); rotateBy(selEl, turn * (e.shiftKey ? 5 : 1)); }
    else if (k === 'Escape') select(null);
    else if (k === ' ' || dir) e.preventDefault();
  }
  function onPointer(e) {
    if (!on || inPanel(e.target)) return;
    e.stopImmediatePropagation();
    if (e.type === 'pointerdown') {
      if (e.button !== 0) return;
      var el = textAt(e.clientX, e.clientY), g = el && el.closest(GROUPS), drill = null;
      if (g && !(selEl && selEl !== g && g.contains(selEl))) {   // 整組裡的字：先選整組
        if (selEl === g) drill = el;                             // 整組已經選著：沒拖動就放開的話，改選這段字
        el = g;
      }
      if (el !== selEl) select(el);
      if (el) drag = { el: el, x: e.clientX, y: e.clientY, inv: jacobian(el, entry(el)), moved: false, drill: drill };
    } else if (e.type === 'pointermove') {
      if (drag) {
        var mx = e.clientX - drag.x, my = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(mx, my) < 3) return;
        drag.moved = true;
        drag.x = e.clientX; drag.y = e.clientY;
        var m = drag.inv;
        moveBy(drag.el, m[0] * mx + m[1] * my, m[2] * mx + m[3] * my);
      } else {
        setHover(textAt(e.clientX, e.clientY));
      }
    } else if (e.type === 'pointerup' || e.type === 'pointercancel') {
      if (drag && !drag.moved && drag.drill && e.type === 'pointerup') select(drag.drill);
      drag = null;
    }
  }
  function swallow(e) { if (on && !inPanel(e.target)) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); } }

  ['keydown', 'keyup'].forEach(function (t) { window.addEventListener(t, onKey, true); });
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, onPointer, true); });
  ['click', 'dblclick', 'wheel', 'contextmenu'].forEach(function (t) { window.addEventListener(t, swallow, { capture: true, passive: false }); });

  // ---------- 面板 ----------
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  function build() {
    ui.screen = el('select', { onchange: function () { var id = ui.screen.value; select(null); Show.go(id); } },
      SCREENS.map(function (s) { return el('option', { value: s[0], text: s[1] }); }));
    ui.lang = el('select', { onchange: function () { Settings.set('lang', ui.lang.value); } },
      ['zh', 'ja', 'en'].map(function (l) { return el('option', { value: l, text: LANG_NAME[l] }); }));
    ui.target = el('div', { class: 'dev-target' });
    ui.text = el('textarea', { rows: '2', oninput: function () {
      if (!selEl) return;
      var c = entry(selEl); c.text[textKey(c)] = ui.text.value; apply(selEl, c); refresh(true);
    } });
    ui.note = el('div', { class: 'dev-note' });
    ui.x = el('input', { type: 'number', step: '1', oninput: function () { setXY(); } });
    ui.y = el('input', { type: 'number', step: '1', oninput: function () { setXY(); } });
    ui.unit = el('span', { class: 'dev-unit' });
    ui.rot = el('input', { type: 'number', step: '1', oninput: function () {
      if (!selEl) return;
      var c = entry(selEl); c.rot = +ui.rot.value || 0; apply(selEl, c); refresh(true);
    } });
    ui.color = el('input', { type: 'color', oninput: function () {
      if (!selEl) return;
      var c = entry(selEl); c.color = ui.color.value; apply(selEl, c); refresh(true);
    } });
    ui.opacity = el('input', { type: 'range', min: '0', max: '100', step: '1', oninput: function () {
      if (!selEl) return;
      var c = entry(selEl); c.opacity = +ui.opacity.value / 100; apply(selEl, c); refresh(true);
    } });
    ui.opacityVal = el('span', { class: 'dev-unit' });
    ui.out = el('textarea', { class: 'dev-out', rows: '8', readonly: 'readonly' });
    ui.copied = el('span', { class: 'dev-unit' });

    function row(label, kids) { return el('div', { class: 'dev-row' }, [el('label', { text: label })].concat(kids)); }
    function btn(text, fn) { return el('button', { type: 'button', text: text, onclick: fn }); }

    panel = el('div', { id: 'dev-panel', role: 'dialog', 'aria-label': '開發者模式' }, [
      el('div', { class: 'dev-head' }, [
        el('b', { text: '開發者模式' }),
        btn('換邊', function () { panel.classList.toggle('left'); }),
        btn('關閉', function () { toggle(false); })
      ]),
      row('畫面', [ui.screen]),
      row('語言', [ui.lang]),
      el('div', { class: 'dev-sep' }),
      ui.target,
      el('div', { class: 'dev-edit' }, [
        row('內容', [ui.text]),
        ui.note,
        row('位置', [el('span', { text: 'X' }), ui.x, el('span', { text: 'Y' }), ui.y, ui.unit]),
        row('角度', [ui.rot, el('span', { class: 'dev-unit', text: '°　順時針為正，[ ] 鍵' })]),
        row('顏色', [ui.color, btn('原色', function () { if (selEl) { var c = entry(selEl); c.color = null; apply(selEl, c); refresh(); } })]),
        row('深淺', [ui.opacity, ui.opacityVal]),
        el('div', { class: 'dev-btns' }, [
          btn('還原這段', function () { if (selEl) resetOne(selEl); }),
          btn('選上一層', up)
        ])
      ]),
      el('div', { class: 'dev-sep' }),
      el('div', { class: 'dev-row' }, [el('label', { text: '變更' }), btn('複製變更', copy), btn('全部還原', resetAll), ui.copied]),
      ui.out,
      el('div', { class: 'dev-help', text: '點文字選取，直接拖動移位置；方向鍵微調（Shift 一次 10）；[ ] 轉角度（Shift 一次 5°）；' +
        '主選單的選項先選到整組，再點一下才選到裡面的字；Esc 取消選取；Ctrl + Shift + D 關閉。' })
    ]);
    document.body.appendChild(panel);
  }
  function setXY() {
    if (!selEl) return;
    var c = entry(selEl);
    c.x = +ui.x.value || 0; c.y = +ui.y.value || 0;
    apply(selEl, c); refresh(true);
  }
  function resetOne(target) {
    var p = pathOf(target), c = changes[p];
    if (!c) return;
    c.x = c.y = 0; c.rot = 0; c.color = null; c.opacity = null;
    var orig = Object.keys(c.text).length > 0;
    c.text = {};
    apply(target, c);
    if (orig && (c.shared || c.orig.lang === lang())) {        // 內容換回原文
      for (var n = target.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = c.orig.text; break; }
    }
    delete changes[p];
    order.splice(order.indexOf(p), 1);
    refresh();
  }
  function resetAll() {
    order.slice().forEach(function (p) { var t = document.querySelector(p); if (t) resetOne(t); else { delete changes[p]; order.splice(order.indexOf(p), 1); } });
    refresh();
  }
  function report() {
    var lines = [];
    order.forEach(function (p) {
      var c = changes[p], items = [];
      if (c.x || c.y) items.push('  位置：x ' + (c.x >= 0 ? '+' : '') + c.x + '、y ' + (c.y >= 0 ? '+' : '') + c.y +
        (c.stage ? '（背景圖的設計座標 px）' : '（介面的設計 px，會乘上 --k）'));
      if (c.rot) items.push('  角度：' + (c.rot >= 0 ? '+' : '') + c.rot + '°（順時針為正，繞著元素的 transform-origin 轉）');
      if (c.color) items.push('  顏色：' + c.color + '（原本 ' + c.orig.color + '）');
      if (c.opacity != null) items.push('  深淺：' + Math.round(c.opacity * 100) + '%（原本 ' + Math.round(c.orig.opacity * 100) + '%）');
      ['all', 'zh', 'ja', 'en'].forEach(function (l) {
        if (c.text[l] == null) return;
        items.push('  內容（' + (l === 'all' ? '三種語言共用' : LANG_NAME[l]) + '）：「' + c.text[l] + '」' + (c.generated ? '（這段由程式產生）' : ''));
      });
      if (!items.length) return;
      lines.push('■ ' + c.screen + '　' + c.desc + (c.group ? '（整組）' : '') + '　原文「' + c.orig.text + '」');
      lines.push('  ' + p);
      lines = lines.concat(items);
    });
    return lines.length ? '[開發者模式的變更]\n' + lines.join('\n') : '';
  }
  function copy() {
    var s = report();
    if (!s) { ui.copied.textContent = '沒有變更'; return; }
    var done = function () { ui.copied.textContent = '已複製'; setTimeout(function () { ui.copied.textContent = ''; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s).then(done, function () { ui.out.select(); document.execCommand('copy'); done(); });
    } else { ui.out.select(); document.execCommand('copy'); done(); }
  }
  function refresh(keepFocus) {   // 面板跟著目前的選取、畫面、語言更新（keepFocus：正在打字的那一格不要覆寫）
    if (!panel) return;
    var id = current();
    ui.screen.value = isMenu(id) ? id : '';
    ui.lang.value = lang();
    ui.out.value = report();
    panel.classList.toggle('has-sel', !!selEl);
    if (!isMenu(id)) { ui.target.textContent = '這個畫面不是選單，開發者模式只能調整選單六個畫面的文字。'; return; }
    if (!selEl) { ui.target.textContent = '還沒選取文字：在畫面上點一段文字。'; return; }
    var c = changes[pathOf(selEl)], cs = getComputedStyle(selEl);
    var own = ownText(selEl);
    ui.target.textContent = descOf(selEl) + (own ? '' : '（整組）') + '　「' + label(selEl).slice(0, 30) + '」';
    var act = document.activeElement;
    ui.text.disabled = !own;
    if (!(keepFocus && act === ui.text)) ui.text.value = own;
    if (!(keepFocus && (act === ui.x || act === ui.y))) { ui.x.value = c ? c.x : 0; ui.y.value = c ? c.y : 0; }
    if (!(keepFocus && act === ui.rot)) ui.rot.value = c ? c.rot : 0;
    if (!(keepFocus && act === ui.color)) ui.color.value = hex(cs.color);
    var op = c && c.opacity != null ? c.opacity : +cs.opacity;
    if (!(keepFocus && act === ui.opacity)) ui.opacity.value = Math.round(op * 100);
    ui.opacityVal.textContent = Math.round(op * 100) + '%';
    ui.unit.textContent = selEl.closest('.mn-stage') ? '背景圖 px' : '介面 px';
    ui.note.textContent = selEl.closest(GENERATED) ? '這段文字由程式產生：換語言或切換開關時會被重寫，正式修改要改 JS。' :
      own ? '' : '這是一組，沒有自己的文字：位置、角度、顏色、深淺套用到整組。要改字請再點一下裡面的字。';
  }

  // ---------- 開關 ----------
  function toggle(v) {
    on = v == null ? !on : !!v;
    document.documentElement.classList.toggle('dev-on', on);
    if (on && !panel) build();
    if (!on) { setHover(null); select(null); drag = null; }
    refresh();
  }

  // 換語言、換畫面時：重新套用、更新面板
  function hook() {
    if (!window.Settings || !window.Show) return setTimeout(hook, 0);
    Settings.on('lang', function () { setTimeout(reapplyAll, 0); });   // 等選單自己重寫完內容再套
    // Show.on 每個畫面只能登記一個 hook（選單自己已經登記了），所以換畫面用輪詢（只在打開時）
    var last = null;
    setInterval(function () {
      if (!on) return;
      var id = current();
      if (id !== last) { last = id; select(null); setHover(null); reapplyAll(); }
    }, 200);
  }
  hook();

  return {
    toggle: toggle,
    isOn: function () { return on; },
    report: report,
    changes: function () { return JSON.parse(JSON.stringify(changes)); }
  };
})();
