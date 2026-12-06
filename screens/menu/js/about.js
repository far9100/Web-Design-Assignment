/* 簡介的內容（#menu-about-info，暫時）：從簡介的光柵卡（#menu-about）進來；專案在做什麼、三種玩法、操作、素材來源。內容是三種語言的 HTML（只有這裡寫的固定文字），
   依 Settings 的 lang 換。Esc 或左上角返回主選單。 */
(function () {
  var ID = 'menu-about-info';
  var BODY = {
    zh:
      '<div><h3>CONCEPT<span class="mn-sub">同圖異畫</span></h3>' +
      '<p>同一張插畫，用不同的技術、媒材或時代的限制重新畫一次。共有三種玩法、九組畫面，從選單的 BEGIN 開始，按 Enter 一組一組往下看。</p>' +
      '<ul>' +
      '<li><b>畫風交換（3 組）</b>　插畫被三條斜線切成四塊，每塊是一種舊時代的限制：用文字當像素、圖片格式、螢幕的色彩深度。把一塊拖到另一塊上就交換，拖邊框上的半圓可以移動切線。</li>' +
      '<li><b>偏振片（5 組）</b>　圖上有四張半透明的片子，被蓋住的層數越多，畫風離原圖越遠。拖動、縮放、旋轉片子，看每一層變成什麼。所有畫風都由原圖的像素算出來，沒有加上原圖沒有的東西。</li>' +
      '<li><b>Cut-in（1 組）</b>　七個角色的分割畫面。點兩側換角色、點中間換畫風，拖動白線調整分割。</li>' +
      '</ul></div>' +
      '<div><h3>CONTROLS<span class="mn-sub">操作</span></h3><table>' +
      '<tr><td>Enter</td><td>下一組（Shift + Enter 上一組）</td></tr>' +
      '<tr><td>Esc</td><td>回到主選單</td></tr>' +
      '<tr><td>F</td><td>全螢幕</td></tr>' +
      '<tr><td>R</td><td>回到預設（畫風交換、偏振片、Cut-in）</td></tr>' +
      '<tr><td>Touch</td><td>兩指左右滑動切換畫面</td></tr>' +
      '</table>' +
      '<h3>CREDITS<span class="mn-sub">素材</span></h3>' +
      '<p class="ab-small">角色出自《原神》《崩壞：星穹鐵道》等作品，著作權屬於 HoYoverse／米哈遊及各原作者；插畫出處與繪師見 README.md。本作品為非營利課堂作業，僅作學習用途。<br>' +
      '標題字型 Bodoni Moda（SIL Open Font License 1.1）。音效全部由程式即時合成。</p></div>',
    ja:
      '<div><h3>CONCEPT<span class="mn-sub">同図異画</span></h3>' +
      '<p>一枚のイラストを、さまざまな技術・素材・時代の制約で描き直す作品です。三つの遊び方、九つの画面があります。メニューの BEGIN から始めて、Enter で次へ進みます。</p>' +
      '<ul>' +
      '<li><b>画風スワップ（3 画面）</b>　イラストが三本の斜線で四つに分かれ、それぞれが昔の制約で描かれています：文字をピクセルにする技法、画像フォーマット、画面の色数。ブロックを別のブロックにドラッグすると入れ替わり、枠の半円をドラッグすると分割線が動きます。</li>' +
      '<li><b>偏光フィルム（5 画面）</b>　半透明のフィルムが四枚。重なる枚数が多いほど、画風は原画から遠ざかります。フィルムを動かし、拡大縮小し、回転して、各層の姿を探してください。どの画風も原画のピクセルから計算したもので、原画にないものは足していません。</li>' +
      '<li><b>Cut-in（1 画面）</b>　七人のキャラクターの分割画面。左右をクリックでキャラ切替、中央で画風切替、白線をドラッグして分割を調整します。</li>' +
      '</ul></div>' +
      '<div><h3>CONTROLS<span class="mn-sub">操作</span></h3><table>' +
      '<tr><td>Enter</td><td>次の画面（Shift + Enter で前へ）</td></tr>' +
      '<tr><td>Esc</td><td>メインメニューに戻る</td></tr>' +
      '<tr><td>F</td><td>全画面</td></tr>' +
      '<tr><td>R</td><td>初期状態に戻す（画風スワップ・偏光フィルム・Cut-in）</td></tr>' +
      '<tr><td>Touch</td><td>二本指で左右にスワイプして画面を切り替え</td></tr>' +
      '</table>' +
      '<h3>CREDITS<span class="mn-sub">素材</span></h3>' +
      '<p class="ab-small">キャラクターは『原神』『崩壊：スターレイル』などの作品から。著作権は HoYoverse および各原作者に帰属します。イラストの出典は README.md を参照。本作品は非営利の授業課題で、学習目的のみに使用しています。<br>' +
      'タイトル書体 Bodoni Moda（SIL Open Font License 1.1）。効果音はすべてプログラムでリアルタイムに合成しています。</p></div>',
    en:
      '<div><h3>CONCEPT</h3>' +
      '<p>One illustration, redrawn through different techniques, materials and the limits of different eras. There are three kinds of play across nine screens: start from BEGIN and press Enter to move on.</p>' +
      '<ul>' +
      '<li><b>Style Swap (3 screens)</b>  Three diagonal lines cut the picture into four pieces, each drawn under an old limitation: text as pixels, image formats, screen colour depth. Drag one piece onto another to swap them; drag the half-circles on the frame to move the lines.</li>' +
      '<li><b>Polarizer (5 screens)</b>  Four translucent sheets lie on the picture. The more sheets overlap, the further the style drifts from the original. Move, scale and rotate them to find every layer. Every style is computed from the original pixels; nothing the original lacks is added.</li>' +
      '<li><b>Cut-in (1 screen)</b>  A split scene of seven characters. Click the sides to switch character, the middle to switch style, and drag the white lines to change the split.</li>' +
      '</ul></div>' +
      '<div><h3>CONTROLS</h3><table>' +
      '<tr><td>Enter</td><td>Next screen (Shift + Enter for previous)</td></tr>' +
      '<tr><td>Esc</td><td>Back to the main menu</td></tr>' +
      '<tr><td>F</td><td>Fullscreen</td></tr>' +
      '<tr><td>R</td><td>Reset (Style Swap, Polarizer, Cut-in)</td></tr>' +
      '<tr><td>Touch</td><td>Swipe left or right with two fingers to switch screens</td></tr>' +
      '</table>' +
      '<h3>CREDITS</h3>' +
      '<p class="ab-small">Characters are from Genshin Impact, Honkai: Star Rail and other works; copyright belongs to HoYoverse and the respective creators. Illustration sources are listed in README.md. This is a non-commercial class project for learning purposes only.<br>' +
      'Title typeface: Bodoni Moda (SIL Open Font License 1.1). All sound effects are synthesised live in code.</p></div>'
  };

  var sec = MN.screen(ID, {});
  var body = sec.querySelector('.ab-body');
  MN.back(sec, 'menu-about');
  function render() { body.innerHTML = Settings.t(BODY); }
  Settings.on('lang', render);
  render();
})();
