/* 參考頁（references.html）的漫畫：整張漫畫紙（.rf-sheet，1672 × 941 設計座標）等比例縮放到「整張放得進視窗」（不裁邊，和選單的舞台不一樣：
   格子角落的說明框和換頁格都不能被裁掉），視窗比例不是 16:9 時，多出來的地方看到後面模糊、壓暗的主選單圖（.mn-stage）。
   換頁：每頁右下角換頁格裡的上一頁／下一頁（<button data-go="-1 / 1">）、← → 或 PageUp / PageDown、手指左右滑。
   四頁都寫在 HTML 裡，同一時間只顯示一頁（.rf-page.on）。
   返回（換頁格的「離開」、Esc、Backspace）由 about-page.js 接。格子和說明框都是一般的 <a target="_blank">，這裡不管點擊。 */
(function () {
  var sec = document.getElementById('menu-about-ref');
  if (!sec || !sec.classList.contains('rf')) return;
  var W = 1672, H = 941;
  var sheet = sec.querySelector('.rf-sheet');
  var pages = [].slice.call(sec.querySelectorAll('.rf-page'));
  var at = 0;

  function fit() {
    var v = Show.viewport(), k = Math.min(v.w / W, v.h / H);
    sheet.style.transform = 'translate(' + (v.w - W * k) / 2 + 'px,' + (v.h - H * k) / 2 + 'px) scale(' + k + ')';
  }
  fit();
  window.addEventListener('resize', fit);
  // 後面的 .mn-stage 蓋滿視窗、比視窗寬，overflow: hidden 的畫面還是捲得動：按鈕拿到焦點時瀏覽器會把畫面捲過去，整張漫畫跟著歪掉。固定在 0
  sec.addEventListener('scroll', function () { sec.scrollLeft = 0; sec.scrollTop = 0; });

  function go(n) {
    if (n < 0 || n >= pages.length || n === at) return;
    var dir = n > at ? 1 : -1;
    // 用換頁格換頁時，焦點跟到新的一頁同一個位置的格子（舊的那格隱藏了，焦點不能留在看不見的地方）
    var focused = document.activeElement && pages[at].contains(document.activeElement) && document.activeElement.classList.contains('rf-go');
    var spot = focused && (document.activeElement.classList.contains('rf-fwd') ? '.rf-fwd' : '.rf-bwd');
    pages[at].classList.remove('on');
    at = n;
    pages[at].style.setProperty('--rf-dx', dir * 40 + 'px');   // 新的一頁從翻過來的方向滑進來
    pages[at].classList.add('on');
    if (spot) { var to = pages[at].querySelector(spot); if (to) to.focus({ preventScroll: true }); }
    Sound.play('move');
  }
  sec.querySelectorAll('.rf-go[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { go(at + Number(b.getAttribute('data-go'))); });
  });

  MN.keys(sec.id, function (e) {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(at + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(at - 1); }
  });

  // 手指（或滑鼠拖）左右滑超過 60 px 就換頁；滑過的那一下不算點擊，不會打開連結
  // 直拿手機時整個網頁轉了 90 度（畫面的上緣在手機右邊，js/show.js），畫面的「左右」是手機的上下：改看 clientY
  var sx = null, swiped = false;
  function along(e) { return Show.viewport().rot ? e.clientY : e.clientX; }
  sheet.addEventListener('pointerdown', function (e) { sx = along(e); swiped = false; });
  sheet.addEventListener('pointerup', function (e) {
    if (sx === null) return;
    var dx = along(e) - sx;
    sx = null;
    if (Math.abs(dx) > 60) { swiped = true; go(at + (dx < 0 ? 1 : -1)); }
  });
  sheet.addEventListener('click', function (e) {
    if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; }
  }, true);
  sheet.addEventListener('dragstart', function (e) { e.preventDefault(); });   // 拖圖或連結時不要變成瀏覽器的拖放
})();
