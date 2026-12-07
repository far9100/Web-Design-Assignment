// 選單的音效（全域名稱 Sound）：全部用 Web Audio 即時合成，不需要音檔。音量跟著 Settings 的 volume。
// 瀏覽器規定第一次點擊或按鍵之後才能出聲，所以在那時才建立 AudioContext；之前呼叫 play() 什麼都不做。
//
//   Sound.play('move')      選項移動（很短的高音）
//   Sound.play('select')    確定（往上的兩個音）
//   Sound.play('back')      返回（往下的兩個音）
//   Sound.play('on')、'off' 開關打開、關上
//   Sound.chime(i)          鈴聲，i 越大音越高（聲音畫面調音量時用）
//
// 要在 js/settings.js 之後載入。
window.Sound = (function () {
  var ctx = null, master = null;
  // 五聲音階（G 大調），鈴聲用
  var SCALE = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.3, 2637, 3136];

  function level() {
    var v = Settings.get('volume') / Settings.VOLUME_MAX;
    return v * v * 0.6;                       // 人耳對音量是對數感知，平方讓每一階聽起來比較平均
  }
  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = level();
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  window.addEventListener('pointerdown', ensure, true);
  window.addEventListener('keydown', ensure, true);
  Settings.on('volume', function () {
    if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.02);
  });

  // 一個鈴聲：基音加兩個泛音，很快起音、指數衰減
  function bell(f, t0, amp, len) {
    [1, 2.01, 3.98].forEach(function (m, k) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(amp * [1, 0.36, 0.14][k], t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len * (1 - k * 0.2));
      o.connect(g).connect(master);
      o.start(t0);
      o.stop(t0 + len + 0.05);
    });
  }

  function play(kind) {
    if (!ctx || Settings.get('volume') === 0) return;
    var t = ctx.currentTime;
    if (kind === 'move') bell(1318.51, t, 0.12, 0.25);
    else if (kind === 'select') { bell(783.99, t, 0.35, 0.9); bell(1174.66, t + 0.07, 0.3, 1.1); }
    else if (kind === 'back') { bell(1046.5, t, 0.28, 0.7); bell(659.25, t + 0.07, 0.28, 0.9); }
    else if (kind === 'on') bell(1567.98, t, 0.25, 0.6);
    else if (kind === 'off') bell(587.33, t, 0.22, 0.5);
  }

  function chime(i) {
    if (!ensure() || Settings.get('volume') === 0) return;
    bell(SCALE[Math.max(0, i) % SCALE.length], ctx.currentTime, 0.5, 1.4);
  }

  return { play: play, chime: chime };
})();
