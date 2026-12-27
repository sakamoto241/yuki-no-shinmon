// 音。assets/audio に置いた ogg を鳴らす。ファイルが無い音は、何も鳴らさずに進む。
(function () {
  const DIR = 'assets/audio/', BGM_VOLUME = 0.45, SE_VOLUME = 0.7, FADE = 1200;
  const KEY = 'yuki-no-shinmon-muted';
  const tracks = {}, effects = {};
  let muted = false, current = null, started = false, timer = null;
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* 保存できない環境でも遊べる */ }

  const play = a => { const p = a.play(); if (p) p.catch(() => {}); };

  function track(name) {
    if (!tracks[name]) {
      const a = tracks[name] = new Audio(DIR + 'bgm_' + name + '.ogg');
      a.loop = true;
      a.volume = 0;
    }
    return tracks[name];
  }

  // いまの曲を大きく、ほかの曲を小さくしていく
  function fade() {
    clearInterval(timer);
    const step = BGM_VOLUME / (FADE / 50);
    timer = setInterval(() => {
      let busy = false;
      for (const [name, a] of Object.entries(tracks)) {
        const goal = name === current && !muted ? BGM_VOLUME : 0;
        a.volume = goal > a.volume ? Math.min(goal, a.volume + step) : Math.max(goal, a.volume - step);
        if (a.volume !== goal) busy = true;
        else if (!goal) a.pause();
      }
      if (!busy) clearInterval(timer);
    }, 50);
  }

  function bgm(name) {
    if (!started || current === name) return;
    current = name;
    const a = track(name);
    if (!muted) { if (a.paused) a.currentTime = 0; play(a); }
    fade();
  }

  // 曲を一瞬で消し、ms 後にまた戻す
  function hush(ms) {
    if (!current || muted) return;
    clearInterval(timer);
    Object.values(tracks).forEach(a => { a.volume = 0; });
    setTimeout(fade, ms);
  }

  function se(name) {
    if (!started || muted) return;
    const base = effects[name] || (effects[name] = new Audio(DIR + 'se_' + name + '.ogg'));
    const a = base.cloneNode();   // 続けて鳴らしても途切れないように
    a.volume = SE_VOLUME;
    play(a);
  }

  function toggle() {
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* 同上 */ }
    if (!muted && current) play(track(current));
    fade();
  }

  // ブラウザは、最初に押されるまで音を出せない
  const start = () => { started = true; };
  window.Sound = { start, bgm, se, hush, toggle, isMuted: () => muted };
})();
