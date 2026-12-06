/* 選單的共用程式（全域名稱 MN）：舞台縮放、粉紅帶子、返回鍵、鍵盤。各選單畫面的檔案都用這裡的函式。
   排版的約定見 style.css 開頭：.mn-stage 用設計座標、蓋滿視窗；.mn-chrome 貼著視窗、大小乘上 --k。 */
window.MN = window.MN || {};

(function () {
  var sections = [];

  /* 把 .mn-stage 等比例放大到蓋滿視窗、置中（多出來的邊裁掉）；--k 是整張圖剛好放進視窗的縮放，給 .mn-chrome 用。
     左右要裁的時候，data-ax 決定裁哪一邊（0 = 只裁右邊、0.5 = 兩邊各半（預設）、1 = 只裁左邊） */
  MN.fit = function (sec) {
    var st = sec.querySelector('.mn-stage');
    var W = +st.getAttribute('data-w'), H = +st.getAttribute('data-h');
    var ax = st.hasAttribute('data-ax') ? +st.getAttribute('data-ax') : 0.5;
    var v = Show.viewport();
    var k = Math.max(v.w / W, v.h / H);
    st.style.width = W + 'px';
    st.style.height = H + 'px';
    st.style.transform = 'translate(' + ((v.w - W * k) * ax) + 'px,' + ((v.h - H * k) / 2) + 'px) scale(' + k + ')';
    sec.style.setProperty('--k', Math.min(v.w / W, v.h / H));
  };

  /* 登記一個選單畫面：進入時重新排版再呼叫 hk.enter，離開時呼叫 hk.leave */
  MN.screen = function (id, hk) {
    var sec = document.getElementById(id);
    sections.push(sec);
    MN.fit(sec);
    Show.on(id, {
      enter: function () { MN.fit(sec); if (hk && hk.enter) hk.enter(); },
      leave: function () { if (hk && hk.leave) hk.leave(); }
    });
    return sec;
  };
  window.addEventListener('resize', function () { sections.forEach(MN.fit); });

  /* 只在畫面 id 是目前這一組、沒有在轉場時才收鍵盤 */
  MN.keys = function (id, fn) {
    window.addEventListener('keydown', function (e) {
      if (!Show.is(id) || e.ctrlKey || e.metaKey || e.altKey) return;
      fn(e);
    });
  };

  /* 左上角的返回鍵（.mn-back）和 Esc、Backspace：回到 target */
  MN.back = function (sec, target) {
    var id = sec.id;
    function go() { if (!Show.is(id)) return; Sound.play('back'); Show.go(target); }
    var b = sec.querySelector('.mn-back');
    if (b) b.addEventListener('click', go);
    MN.keys(id, function (e) {
      if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); go(); }
    });
    return go;
  };

  /* 粉紅帶子：墊在 el 底下，四邊多出 pad = [上, 右, 下, 左]（px，和 el 同一個座標系） */
  MN.band = function (band) {
    return {
      to: function (el, pad, instant) {
        pad = pad || [0, 0, 0, 0];
        if (instant || Settings.reducedMotion()) band.style.transition = 'none';
        band.style.left = (el.offsetLeft - pad[3]) + 'px';
        band.style.top = (el.offsetTop - pad[0]) + 'px';
        band.style.width = (el.offsetWidth + pad[1] + pad[3]) + 'px';
        band.style.height = (el.offsetHeight + pad[0] + pad[2]) + 'px';
        band.style.opacity = 1;
        if (band.style.transition === 'none') { void band.offsetWidth; band.style.transition = ''; }
      },
      hide: function () { band.style.opacity = 0; },
      flash: function () {
        band.classList.remove('flash'); void band.offsetWidth; band.classList.add('flash');
      }
    };
  };

  /* 動畫要等多久再做下一步（減少動態時不等） */
  MN.wait = function (ms, fn) {
    if (Settings.reducedMotion()) fn(); else setTimeout(fn, ms);
  };

  /* 觸控裝置不顯示按鍵說明；「操作提示」關掉時也不顯示 */
  var root = document.documentElement;
  root.classList.toggle('coarse', Show.coarse);
  function hints(v) { root.classList.toggle('no-hints', !v); }
  hints(Settings.get('hints'));
  Settings.on('hints', hints);

  /* SVG 小工具 */
  var NS = 'http://www.w3.org/2000/svg';
  MN.svg = function (tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  MN.pts = function (a) { return a.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); };
})();
