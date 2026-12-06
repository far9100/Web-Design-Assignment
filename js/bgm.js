// 全站的背景音樂（全域名稱 BGM）：七個地區（蒙德、璃月、稻妻、須彌、楓丹、納塔、挪德卡萊）各一首，在「設定 → 聲音」選。
// 音樂是 HTML 裡的 <audio class="bgm" data-region="…" src="audio/….mp3" loop preload="none">（D2_index.html、references.html、author.html 都有），
// 這裡只負責：放哪一首（Settings 的 bgm）、多大聲（Settings 的 volume）、換曲時淡入淡出、換頁時接著播。
//
//   BGM.missing(id)   那一首的檔案讀不到（還沒放音樂、檔名不對）
//   BGM.time()        目前這首播到第幾秒（換頁時接在網址後面，js/pages.js）
//   BGM.onState(fn)   哪一首讀不到、開始播的時候呼叫 fn()（聲音頁用來更新畫面）
//
// 瀏覽器規定第一次點擊或按鍵之後才能出聲：在那之前什麼都不放，第一次點擊或按鍵時才開始。
// 換頁之後也一樣要再點一下才會繼續（從原本播到的地方接著播）。
// 要在 js/settings.js 之後載入，放在所有 <audio class="bgm"> 的後面。
window.BGM = (function () {
  var tracks = {};
  Array.prototype.forEach.call(document.querySelectorAll('audio.bgm'), function (a) {
    tracks[a.getAttribute('data-region')] = a;
    a.volume = 0;
  });
  var FADE = 0.9;                 // 淡入淡出要幾秒
  var unlocked = false, bad = {}, subs = [], cur = '';
  var resumeAt = parseFloat(Settings.param('bgmt')) || 0;   // 從別頁換過來時，接著播的秒數（只用一次）

  function level() {
    var v = Settings.get('volume') / Settings.VOLUME_MAX;
    return v * v * 0.5;           // 和音效一樣取平方（每一階聽起來差不多），背景音樂整體小聲一點
  }
  function notify() { subs.forEach(function (fn) { fn(); }); }

  // 每首各自有一個目標音量，計時器慢慢把音量推過去；換掉的那首淡到 0 就暫停
  // （目前這首音量調到 0 時不暫停，只是聽不到，調大就接著聽）
  var target = {}, timer = null;
  function tick() {
    var busy = false, step = 0.05 / FADE;
    Object.keys(tracks).forEach(function (id) {
      var a = tracks[id], t = target[id] || 0, v = a.volume;
      if (Math.abs(v - t) > 0.001) { a.volume = v < t ? Math.min(t, v + step) : Math.max(t, v - step); busy = true; }
      else if (t === 0 && id !== cur && !a.paused) a.pause();
    });
    if (!busy) { clearInterval(timer); timer = null; }
  }
  function fadeTo(id, v) {
    target[id] = v;
    if (!timer) timer = setInterval(tick, 50);
  }

  function start(id) {
    var a = tracks[id];
    if (!a || bad[id]) return;
    if (resumeAt) {               // 換頁過來：接著原本的秒數
      var t = resumeAt; resumeAt = 0;
      if (a.readyState >= 1) a.currentTime = t;
      else a.addEventListener('loadedmetadata', function once() { a.removeEventListener('loadedmetadata', once); try { a.currentTime = t; } catch (e) { /* 忽略 */ } });
    } else if (a.paused) {
      a.currentTime = 0;          // 重新選到這首：從頭開始
    }
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* 還不能出聲（沒有點擊過）或檔案壞了：error 事件會處理 */ });
    fadeTo(id, level());
  }

  function sync() {
    var want = Settings.get('bgm');
    if (!unlocked) return;
    if (want !== cur) {
      if (cur && tracks[cur]) fadeTo(cur, 0);
      cur = want;
      if (cur) start(cur);
      notify();
    } else if (cur && tracks[cur] && tracks[cur].paused && !bad[cur]) start(cur);
  }

  Object.keys(tracks).forEach(function (id) {
    tracks[id].addEventListener('error', function () { bad[id] = true; target[id] = 0; notify(); });
    tracks[id].addEventListener('playing', notify);
  });

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    sync();
  }
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);

  Settings.on('bgm', sync);
  Settings.on('volume', function () { if (cur && tracks[cur] && !bad[cur]) fadeTo(cur, level()); });

  return {
    missing: function (id) { return !!bad[id] || !tracks[id]; },
    playing: function () { return cur && tracks[cur] && !tracks[cur].paused ? cur : ''; },
    time: function () { var a = tracks[cur]; return a && !a.paused ? a.currentTime : 0; },
    onState: function (fn) { subs.push(fn); }
  };
})();
