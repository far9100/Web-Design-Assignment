// 換到另一個 HTML 檔（全域名稱 Pages）：參考頁 references.html、作者頁 author.html 是獨立的檔案，
// 和 D2_index.html 之間用一般的連結來回。這裡讓換頁看起來和畫面切換（js/show.js）一樣：先淡到黑，再換頁，新的頁面等背景圖好了才淡入。
//
//   Pages.go('references.html')        淡到黑再換頁；設定（語言、音量、背景音樂……）接在網址後面帶過去（Settings.query()），
//                                      背景音樂播到的秒數也帶過去（bgmt，js/bgm.js 接著播）
//   Pages.go('D2_index.html#menu-about')  # 後面是 D2_index.html 一打開要顯示哪一組畫面
//   參考、作者頁都在同一個分頁裡換過去、換回來（不開新分頁）：開新分頁的話「離開」只能關掉分頁，
//   瀏覽器關掉分頁後跳到哪個分頁由瀏覽器決定（開過 pixiv 的連結後常常跳到別的分頁），不一定回到這裡。
//
// 換頁一定會重新載入整個網頁，所以黑幕蓋著的時間比頁內切換長：
//   - 參考、作者頁很小（一張背景圖），幾乎馬上好；
//   - 回到 D2_index.html 要重新跑所有程式、讀所有圖（約 117 張），本機雙擊開啟實測約 0.3–1.5 秒（看電腦當下忙不忙）。
//   黑幕在那段時間一直蓋著，等目前畫面的背景圖解碼好（最多等 MAX_WAIT）才淡入，不會先閃出一半的畫面。
//
// 這個檔案要在 js/settings.js 之後、所有 .screen 和 #veil 的後面載入。
window.Pages = (function () {
  var FADE = 450;        // 和 css/base.css 的 #veil、js/show.js 一致
  var MAX_WAIT = 2500;   // 背景圖最多等多久就淡入（圖壞了也不會一直黑著）
  var veil = document.getElementById('veil');
  var leaving = false;

  // href 加上設定和背景音樂播到的秒數（新的頁面接著播）
  function withState(href) {
    var i = href.indexOf('#');
    var q = Settings.query();
    if (window.BGM && BGM.time() > 0) q += '&bgmt=' + BGM.time().toFixed(1);
    return (i < 0 ? href : href.slice(0, i)) + q + (i < 0 ? '' : href.slice(i));
  }

  function go(href) {
    if (leaving) return;
    leaving = true;
    var url = withState(href);
    if (Settings.reducedMotion() || !veil) { location.href = url; return; }
    veil.classList.add('on');
    setTimeout(function () { location.href = url; }, FADE);
  }

  // 目前畫面的背景圖（CSS background-image）解碼好了沒
  function ready(done) {
    var stage = document.querySelector('.screen:not([hidden]) .mn-stage');
    var m = stage && /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(stage).backgroundImage);
    var t = setTimeout(done, MAX_WAIT);
    function fin() { clearTimeout(t); done(); }
    if (!m) { fin(); return; }
    var im = new Image();
    im.src = m[1];
    if (im.decode) im.decode().then(fin, fin); else { im.onload = im.onerror = fin; }
  }

  // 從別頁換過來（網址帶著設定）的時候 D2_index.html 也先蓋黑幕；參考、作者頁的 #veil 本來就寫著 class="on"
  if (veil && Settings.arrived) veil.classList.add('on');
  if (veil && veil.classList.contains('on')) {
    document.addEventListener('DOMContentLoaded', function () {
      ready(function () { veil.classList.remove('on'); });
    });
  }
  // 按瀏覽器的「上一頁」回來時，頁面可能是直接從快取還原的（黑幕還停在換頁前的樣子）：拿掉
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && veil) { leaving = false; veil.classList.remove('on'); }
  });

  return { go: go };
})();
