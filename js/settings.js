// 全專案共用的設定（全域名稱 Settings）：語言、音量、互動。選單的「設定」畫面改這裡，各組畫面讀這裡。
// 不存 localStorage：重新整理就回到預設值。換到別的 HTML 檔（參考、作者頁）時接在網址後面帶過去（Settings.query()，見 js/pages.js）。
//
//   Settings.get('lang')            讀一個設定
//   Settings.set('lang', 'ja')      改一個設定（值沒變就什麼都不做）
//   Settings.on('lang', fn)         設定改變時呼叫 fn(新的值)
//   Settings.t({ zh, ja, en })      依目前語言從三個版本裡挑一個（缺的話用中文）
//   Settings.reducedMotion()        要不要減少動態效果（「互動」裡關掉動態效果，或系統設定減少動態時預設關）
//
// 設定：
//   lang     'zh' | 'ja' | 'en'    介面語言。改了以後 HTML 裡有 data-ja / data-en 的元素換文字、
//                                 有 data-aria-ja / data-aria-en 的元素換 aria-label，<html lang> 和 <title> 跟著換
//   volume   0 … VOLUME_MAX        音量（選單的音效，js/sound.js）
//   motion   true | false          動態效果（轉場、提示動畫、火花……）；系統設定「減少動態」時預設 false
//   hints    true | false          操作提示（Cut-in 的說明文字、偏振片的提示動畫、手機的滑動提示）
//   pinned   true | false          常駐顯示：切線、白線、把手一直顯示，不淡出（偏振片、Cut-in；畫風交換的切線本來就一直在）
//   bgm      曲子的 id | ''         背景音樂（js/bgm.js）目前（或停頓之後下一首）是哪一首：'mondstadt'、'liyue'……；'' 是還沒開始（開始時隨機挑）。
//                                 不是使用者選的，是 bgm.js 自己記的，換頁時跟著網址帶過去，新的頁面才接得上同一首
//
// 這個檔案要比 js/show.js 和所有畫面的程式先載入。
window.Settings = (function () {
  var systemReduce = false;
  try { systemReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* 忽略 */ }

  var VOLUME_MAX = 10;
  var HTML_LANG = { zh: 'zh-Hant', ja: 'ja', en: 'en' };
  var TITLE = { zh: '同圖異畫', ja: '同図異画', en: 'One Image, Many Styles' };
  var state = { lang: 'zh', volume: 5, motion: !systemReduce, hints: true, pinned: false, bgm: '' };
  var subs = {};

  function t(d) {
    if (d == null || typeof d !== 'object') return d;
    return d[state.lang] != null ? d[state.lang] : d.zh;
  }

  // HTML 裡的翻譯：中文寫在原本的位置，日文、英文寫在 data-ja / data-en（aria-label 是 data-aria-ja / data-aria-en）。
  // 第一次換語言時把中文記到 data-zh / data-aria-zh，換回來時用。
  function applyLang() {
    var L = state.lang;
    document.documentElement.lang = HTML_LANG[L];
    // <title> 自己有 data-ja / data-en（參考、作者頁）就由下面一起換，沒有才用專案名稱
    var tt = document.querySelector('title');
    if (!tt || !(tt.hasAttribute('data-ja') || tt.hasAttribute('data-en'))) document.title = TITLE[L];
    var els = document.querySelectorAll('[data-ja],[data-en]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.hasAttribute('data-zh')) el.setAttribute('data-zh', el.textContent);
      var v = el.getAttribute('data-' + L);
      el.textContent = v != null ? v : el.getAttribute('data-zh');
    }
    els = document.querySelectorAll('[data-aria-ja],[data-aria-en]');
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (!el.hasAttribute('data-aria-zh')) el.setAttribute('data-aria-zh', el.getAttribute('aria-label') || '');
      v = el.getAttribute('data-aria-' + L);
      el.setAttribute('aria-label', v != null ? v : el.getAttribute('data-aria-zh'));
    }
  }

  function applyMotion() {
    document.documentElement.classList.toggle('reduce-motion', !state.motion);
  }

  // 換頁時帶著設定走（參考、作者是獨立的 HTML 檔，見 js/pages.js）：設定寫在網址的 ?lang=ja&volume=3&motion=1&hints=1&pinned=0&bgm=liyue，
  // 新的頁面在這裡讀回來，讀完把 ? 這段從網址拿掉（重新整理就回到預設，和原本一樣）。
  // 不是設定的其他參數（例如背景音樂播到哪裡 bgmt）留在 params，用 Settings.param('bgmt') 讀。
  function toQuery() {
    return '?lang=' + state.lang + '&volume=' + state.volume +
      '&motion=' + (state.motion ? 1 : 0) + '&hints=' + (state.hints ? 1 : 0) + '&pinned=' + (state.pinned ? 1 : 0) +
      '&bgm=' + encodeURIComponent(state.bgm);
  }
  var arrived = false, params = {};
  (function readQuery() {
    var q = params;
    location.search.slice(1).split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    if (HTML_LANG[q.lang]) { state.lang = q.lang; arrived = true; }
    if (/^\d+$/.test(q.volume || '')) { state.volume = Math.min(VOLUME_MAX, +q.volume); arrived = true; }
    ['motion', 'hints', 'pinned'].forEach(function (k) {
      if (q[k] === '0' || q[k] === '1') { state[k] = q[k] === '1'; arrived = true; }
    });
    if ('bgm' in q && /^[a-z-]*$/.test(q.bgm)) { state.bgm = q.bgm; arrived = true; }
    if (arrived) {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* 忽略 */ }
    }
  })();

  function set(key, value) {
    if (!(key in state) || state[key] === value) return;
    if (key === 'lang' && !HTML_LANG[value]) return;
    if (key === 'volume') value = Math.max(0, Math.min(VOLUME_MAX, Math.round(value)));
    state[key] = value;
    if (key === 'lang') applyLang();
    if (key === 'motion') applyMotion();
    (subs[key] || []).slice().forEach(function (fn) { fn(value); });
  }

  applyMotion();
  if (state.lang !== 'zh') applyLang();

  return {
    arrived: arrived,           // 這一頁是從另一頁換過來的（網址帶著設定）
    query: toQuery,             // 目前的設定寫成網址的 ?…（換頁時接在網址後面）
    param: function (k) { return params[k]; },   // 網址帶來的其他參數（已經從網址拿掉，只能從這裡讀）
    VOLUME_MAX: VOLUME_MAX,
    LANGS: ['zh', 'ja', 'en'],
    TITLE: TITLE,
    systemReducedMotion: systemReduce,
    get: function (key) { return state[key]; },
    set: set,
    on: function (key, fn) { (subs[key] = subs[key] || []).push(fn); },
    t: t,
    reducedMotion: function () { return !state.motion; }
  };
})();
