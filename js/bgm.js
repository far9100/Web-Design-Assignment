// 全站的背景音樂（全域名稱 BGM）：六首（蒙德、璃月、稻妻、須彌、楓丹、挪德卡萊）隨機輪流播。
// 一首播完停 GAP（五秒左右，每次差一點）再隨機換下一首，不會連著放同一首；讀不到的那首跳過。
// 音樂是 HTML 裡的 <audio class="bgm" data-region="…" src="audio/….m4a" preload="none">（D2_index.html、references.html、author.html 都有），
// 這裡只負責：放哪一首、多大聲（Settings 的 volume）、開始時淡入、換頁時接著播。
//
// 換頁（js/pages.js）時接得上：目前是哪一首記在 Settings 的 bgm（跟著網址帶過去），播到第幾秒是 bgmt；
// 在兩首之間的停頓裡換頁，bgm 已經是下一首、沒有 bgmt，新的頁面一開始就放下一首。
// 直接打開（不是從別頁換過來）時隨機挑第一首。
// 只有看得到的分頁會放：分頁切到背景（看別的分頁、縮小視窗）就暫停，切回來接著放；停頓中切到背景，停頓也先不數。
// 不然同時開著兩個這個網站的分頁時，兩個分頁各放各的，會同時聽到兩首。
//
//   BGM.missing(id)   那一首的檔案讀不到（還沒放音樂、檔名不對）
//   BGM.playing()     正在放哪一首（停頓中是 ''）
//   BGM.time()        目前這首播到第幾秒（換頁時接在網址後面，js/pages.js）
//   BGM.onState(fn)   哪一首讀不到、開始播、換曲的時候呼叫 fn()
//
// 瀏覽器規定第一次點擊或按鍵之後才能出聲：在那之前什麼都不放，第一次點擊或按鍵時才開始。
// 換頁之後也一樣要再點一下才會繼續（從原本播到的地方接著播）。
// 要在 js/settings.js 之後載入，放在所有 <audio class="bgm"> 的後面。
window.BGM = (function () {
  var tracks = {}, ids = [];
  Array.prototype.forEach.call(document.querySelectorAll('audio.bgm'), function (a) {
    var id = a.getAttribute('data-region');
    tracks[id] = a;
    ids.push(id);
    a.volume = 0;
  });
  var FADE = 0.9;                 // 開始時淡入要幾秒
  var GAP = [4500, 5500];         // 一首播完，停多久（毫秒，在這個範圍裡隨機）才放下一首
  var unlocked = false, bad = {}, subs = [], cur = '', gapTimer = null;
  var resumeAt = parseFloat(Settings.param('bgmt')) || 0;   // 從別頁換過來時，接著播的秒數（只用一次）

  function level() {
    var v = Settings.get('volume') / Settings.VOLUME_MAX;
    return v * v * 0.5;           // 和音效一樣取平方（每一階聽起來差不多），背景音樂整體小聲一點
  }
  function notify() { subs.forEach(function (fn) { fn(); }); }

  // 目前這首的音量由計時器慢慢推到目標（開始時淡入、調音量時跟上）。
  // 只管目前這首；別首一律直接暫停（見 play），不靠淡出：淡出要等音量真的降到 0 才暫停，
  // iPhone 的 Safari 不能改音量、背景分頁的計時器又會變慢，舊的那首就可能一直沒停，和新的疊在一起。
  // （目前這首音量調到 0 時不暫停，只是聽不到，調大就接著聽）
  var target = {}, timer = null;
  function tick() {
    var a = tracks[cur], t = target[cur] || 0;
    if (!a || Math.abs(a.volume - t) <= 0.001) { clearInterval(timer); timer = null; return; }
    var step = 0.05 / FADE, v = a.volume;
    a.volume = v < t ? Math.min(t, v + step) : Math.max(t, v - step);
    if (a.volume === v) { clearInterval(timer); timer = null; }   // 改不動（iPhone）：不用一直試
  }
  function fadeTo(id, v) {
    target[id] = v;
    if (!timer) timer = setInterval(tick, 50);
  }

  // 隨機挑一首：讀得到的、不是 not 的（只剩那一首就還是它）
  function pick(not) {
    var ok = ids.filter(function (id) { return !bad[id] && id !== not; });
    if (!ok.length) ok = ids.filter(function (id) { return !bad[id]; });
    return ok.length ? ok[Math.floor(Math.random() * ok.length)] : '';
  }

  // 除了 keep 以外全部暫停：同一時間只會有一首在放
  function stopOthers(keep) {
    ids.forEach(function (id) { if (id !== keep && !tracks[id].paused) tracks[id].pause(); });
  }

  // 放 id：從頭開始（從別頁換過來的第一首接著原本的秒數），淡入
  function play(id) {
    clearTimeout(gapTimer); gapTimer = null;
    held = false; heldNext = '';
    stopOthers(id);
    cur = id;
    Settings.set('bgm', id);
    if (!id) { notify(); return; }
    var a = tracks[id];
    if (resumeAt) {
      var t = resumeAt; resumeAt = 0;
      if (a.readyState >= 1) a.currentTime = t;
      else a.addEventListener('loadedmetadata', function once() { a.removeEventListener('loadedmetadata', once); try { a.currentTime = t; } catch (e) { /* 忽略 */ } });
    } else if (a.readyState >= 1) a.currentTime = 0;
    a.volume = 0;
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* 檔案壞了：error 事件會處理 */ });
    fadeTo(id, level());
    notify();
  }

  // 一首播完：先記下下一首（停頓中換頁也接得上），停一下再放
  function queueNext() {
    var n = pick(cur);
    Settings.set('bgm', n);
    clearTimeout(gapTimer);
    gapTimer = setTimeout(function () { play(n); }, GAP[0] + Math.random() * (GAP[1] - GAP[0]));
    notify();
  }

  ids.forEach(function (id) {
    var a = tracks[id];
    a.addEventListener('ended', function () { if (id === cur) queueNext(); });
    a.addEventListener('error', function () {
      bad[id] = true;
      if (id === cur) { resumeAt = 0; play(pick(id)); } else notify();   // 讀不到的那首馬上換一首，不用等
    });
    a.addEventListener('playing', function () {
      if (id !== cur) { a.pause(); return; }                // 保險：不是目前這首卻在放（例如 play() 的 Promise 晚到），馬上停
      if (document.hidden) { a.pause(); held = true; return; }   // 在背景時開始放（例如讀不到的那首換下一首）：先停著，回到這個分頁再放
      notify();
    });
  });

  // 分頁切到背景：暫停（停頓中就先不數）；切回來：接著放（停頓重新數）
  var held = false, heldNext = '';
  document.addEventListener('visibilitychange', function () {
    if (!unlocked) return;
    if (document.hidden) {
      if (cur && !tracks[cur].paused) { tracks[cur].pause(); held = true; }
      if (gapTimer) { clearTimeout(gapTimer); gapTimer = null; heldNext = Settings.get('bgm'); }
    } else {
      if (held && cur && !bad[cur]) {
        held = false;
        var p = tracks[cur].play();
        if (p && p.catch) p.catch(function () { /* 忽略 */ });
        fadeTo(cur, level());
      }
      if (heldNext) {
        var n = heldNext; heldNext = '';
        gapTimer = setTimeout(function () { play(n); }, GAP[0] + Math.random() * (GAP[1] - GAP[0]));
      }
    }
  });

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    var want = Settings.get('bgm');
    play(Settings.arrived && tracks[want] ? want : pick(''));
  }
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);

  Settings.on('volume', function () { if (cur && !bad[cur]) fadeTo(cur, level()); });

  return {
    missing: function (id) { return !!bad[id] || !tracks[id]; },
    playing: function () { return cur && !tracks[cur].paused ? cur : ''; },
    time: function () { var a = tracks[cur]; return a && !a.paused ? a.currentTime : 0; },
    onState: function (fn) { subs.push(fn); }
  };
})();
