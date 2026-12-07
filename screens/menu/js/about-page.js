/* 簡介的參考頁（references.html）和作者頁（author.html）：兩個獨立的 HTML 檔，共用這支程式的返回。
   作者頁：一張背景圖蓋滿畫面，中間一欄直的、半透明毛玻璃的內容欄：左右兩側看得到背景圖，中間寫字的地方隱約透出背景圖。
   參考頁是漫畫（references.js），沒有內容欄，這裡只有返回對它有用。
   內容直接寫在各自的 HTML 裡（看原始碼就看得到清單和連結）；這裡只接返回：
   作者頁左下角的 BACK（.ap-back）、參考頁第 1、4 頁換頁格的「離開」（.rf-exit）都是一般的 <a href="D2_index.html#menu-about">，
   點它、按 Esc 或 Backspace：淡到黑，在同一個分頁回到 D2_index.html 的簡介（js/pages.js）。一定回到這裡，不靠瀏覽器的上一頁或關分頁。
   背景圖在 style.css 的 --ap-bg 換；欄寬 --ap-w 由這裡依視窗算。 */
(function () {
  var sec = document.querySelector('.mn.ap');
  if (!sec) return;
  // 手機直向時舞台左右被裁掉，看得到的寬度不到 620：欄就直接佔滿整個螢幕（不留兩側的背景圖）
  function size() {
    var v = Show.viewport(), k = Math.max(v.w / 1672, v.h / 941);
    sec.style.setProperty('--ap-w', Math.round(Math.min(620, v.w / k)) + 'px');
  }
  MN.screen(sec.id, { enter: size });
  size();
  window.addEventListener('resize', size);

  var links = sec.querySelectorAll('.ap-back, .rf-exit'), href = links[0].getAttribute('href');
  function back() {
    if (!Show.is(sec.id)) return;
    Sound.play('back');
    Pages.go(href);
  }
  links.forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;   // Ctrl + 點（開新分頁）照瀏覽器原本的做法
      e.preventDefault();
      back();
    });
  });
  MN.keys(sec.id, function (e) {
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); back(); }
  });
})();
