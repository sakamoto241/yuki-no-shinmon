// 途中の記録と、終えた夜の記録。ブラウザの中（localStorage）に残す。
(function () {
  const KEY = 'yuki-no-shinmon-save', VERSION = 1, D = window.GameData;
  // 戦いや審問の途中のものは残さない。記録するのは、地図にいるときだけ。
  const SKIP = ['rng', 'draw', 'discard', 'hand', 'foe', 'girls', 'reward', 'reaction', 'ask'];

  function read() {
    try {
      const all = JSON.parse(localStorage.getItem(KEY));
      if (all && all.version === VERSION) return all;
    } catch (e) { /* 壊れた記録は、無いものとして扱う */ }
    return { version: VERSION, game: null, cleared: {} };
  }
  function write(all) {
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* 保存できなくても遊べる */ }
  }

  function keep(s) {
    const all = read();
    all.game = JSON.parse(JSON.stringify(s, (k, v) => SKIP.includes(k) ? undefined : v));
    write(all);
  }

  // 途中の記録。カードや遺物の名前が今と合わないときは使わない。
  function game() {
    const g = read().game;
    const ok = g && g.phase === 'map' && D.NIGHTS[g.night] && g.deck.every(c => D.CARDS[c.id]) && g.relics.every(id => D.RELICS[id]) && g.row < D.NIGHTS[g.night].MAP.length;
    return ok ? Object.assign(g, { rng: Math.random }) : null;
  }

  // 夜の終わり。途中の記録を消し、正しい相手を裁いた夜は、次の夜へ持ちこすものを残す。
  function finish(s) {
    const all = read(), used = Object.entries(s.magic).sort((a, b) => b[1] - a[1])[0];
    all.game = null;
    if (D.ENDINGS[s.ending].good && !(s.ending === 'doubt' && all.cleared[s.night] && all.cleared[s.night].ending === 'truth')) {
      all.cleared[s.night] = { ending: s.ending, relics: s.relics, bonds: s.bonds, magic: used ? D.CARDS[used[0]].name : null };
    }
    write(all);
  }

  window.Save = { keep, game, finish, cleared: night => read().cleared[night] || null };
})();
