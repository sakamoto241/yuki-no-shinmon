(function () {
  const D = window.GameData, E = window.Engine, A = window.Art, S = window.Sound, M = window.Motion, N = window.Novel, T = window.Scenes, V = window.Save, R = D.RULES;
  const app = document.getElementById('app'), modalBox = document.getElementById('modal');
  const NIGHT = ['', '第一夜', '第二夜'], LAST = 2;
  let night = 1;                      // いま遊んでいる夜
  function setNight(n) { night = n; D.use(n); T.use(n); }
  let intro = -1, s = null;            // intro: -1=題名、0=始まりの場面、null=ゲーム中
  let judging = false, polishing = false;
  let target = 'ilse', message = '', pick = { girl: null, proof: null };
  let cutTarget = null;               // 主張が崩れて、かけらを散らす少女
  let modal = null, fx = {}, thrown = false, seen = {}, cut = null, magicShown = false;
  let scene = null;                   // 次に描いたあとで始める会話
  let played = null, took = false, raged = false;     // 音を決めるための、直前の行動の結果

  const lines = list => list.map(t => `<p>${t.replace(/\n/g, '<br>')}</p>`).join('');
  const btn = (act, label, opt = {}) =>
    `<button type="button" class="${opt.cls || 'plain'}" data-act="${act}" ${opt.style ? `style="${opt.style}"` : ''} ${opt.arg !== undefined ? `data-arg="${opt.arg}"` : ''} ${opt.off ? 'disabled' : ''} ${opt.pressed !== undefined ? `aria-pressed="${opt.pressed}"` : ''}>${label}</button>`;
  const relicInfo = id => `<span class="disc">${A.relic(id)}</span><span class="about"><strong>${D.RELICS[id].name}</strong><span>${D.RELICS[id].text}</span><small>${D.RELICS[id].lore}</small></span>`;
  const relicPick = () => `<div class="relics">${s.offer.map(id => btn('relic', relicInfo(id), { cls: 'relic', arg: id })).join('')}</div>`;
  // 持っている遺物。押すと、働きの一覧が出る。
  const relicBar = () => s.relics.length ? `<button type="button" class="held" data-act="relics" aria-label="持っている遺物">${s.relics.map(id => `<span class="disc" title="${D.RELICS[id].name}：${D.RELICS[id].text}">${A.relic(id)}</span>`).join('')}</button>` : '';
  const soundBtn = () => btn('sound', S.isMuted() ? '音：なし' : '音：あり');
  // 専用の画面（「ゲームを始める」から開いたとき）。最初の「はじめる」で全画面にする
  const APP = new URLSearchParams(location.search).has('app');
  let widened = false;
  const wideText = () => document.fullscreenElement ? '全画面：あり' : '全画面：なし';
  const wideBtn = () => document.fullscreenEnabled ? btn('wide', wideText()) : '';
  function widen(want) {
    if (!document.fullscreenEnabled || want === !!document.fullscreenElement) return;
    (want ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => document.querySelectorAll('[data-act=wide]').forEach(b => { b.textContent = wideText(); }));

  const moveBtn = () => btn('motion', M.isOn() ? '動き：あり' : '動き：なし');
  const bar = (now, max, cls = '') => `<i class="bar ${cls}"><i style="width:${max ? now / max * 100 : 0}%"></i></i>`;
  const pop = who => fx.who === who && fx.n ? `<em class="pop">${fx.n}</em>` : '';
  const hit = who => fx.who === who ? ' hit' : '';

  const KIND = { 魔法: 'magic', 問い: 'ask', 記憶: 'memory', 邪魔: 'knot', 嘘: 'knot' };
  const kindClass = id => 'k-' + (KIND[D.CARDS[id].kind] || 'proof');
  function cardFace(held, mode, now) {
    const c = D.CARDS[held.id];
    const text = mode === 'both' && !E.isProof(c) && E.describe(held, 'shadow') !== E.describe(held, 'trial')
      ? `<span class="desc"><b>戦い</b> ${E.describe(held, 'shadow')}</span><span class="desc"><b>審問</b> ${E.describe(held, 'trial')}</span>`
      : `<span class="desc">${E.describe(held, mode === 'both' ? 'trial' : mode, now)}</span>`;
    const fit = mode === 'trial' && now && E.isProof(c) ? `<span class="fit">食いちがえば ${R.hitDamage}崩す</span>` : '';
    const wrap = `<span class="texts">${text}${fit}</span>`;
    return `<span class="cost" aria-label="集中${c.cost}">${c.cost}</span><span class="kind">${c.kind}</span>${A.cardArt(held.id)}<strong>${c.name}${held.plus ? '＋' : ''}</strong>${wrap}`;
  }

  const suspicion = () => `<div class="suspicion"><span>あなたへの疑い <b>${s.suspicion}</b> / ${R.maxSuspicion}</span><i class="life">${bar(s.suspicion, R.maxSuspicion, 'red')}${s.phase === 'trial' ? R.askAt.filter(n => !s.asked.includes(n)).map(n => `<i class="half" style="left:${n * 10}%" title="ここまで疑われると、あなたが問われる"></i>`).join('') : ''}</i></div>`;
  const heart = () => `<div class="suspicion"><span>心 <b>${s.heart}</b> / ${R.heart}</span>${bar(s.heart, R.heart, 'blue')}</div>`;
  const hand = mode => `<div class="hand" style="--n:${s.hand.length}">${s.hand.map((h, i) => btn('play', cardFace(h, mode, s), { cls: 'card ' + kindClass(h.id) + (!D.CARDS[h.id].unplayable && E.resolve(s, h).lit ? ' lit' : ''), arg: h.uid, style: `--i:${i - (s.hand.length - 1) / 2}`, off: !E.canPlay(s, h.uid, target) })).join('')}</div>
    <footer><p class="status">${A.cardBack()}<span>集中 <b>${s.energy}</b> / ${R.energy}　<small>山札 ${s.draw.length}・捨て札 ${s.discard.length}</small></span></p>${btn('end', 'ターンを終える', { cls: 'main' })}</footer>`;

  // 地図の場所（画面の割合）。スマホでは下から上へ進むように、縦横を入れかえて使う。
  const START = { x: 4, y: 62 };
  const COLUMN = [12, 21, 38.5, 56, 65, 82, 91], ASIDE = { 2: { x: 29.7, y: 16 }, 3: { x: 47.2, y: 83 }, 5: { x: 73.5, y: 16 } };
  const spotAt = (r, i) => {
    if (i === 'side') return ASIDE[r];
    const n = D.MAP[r].length, wave = [0, -4, 3, 0, 4, -3, 0][r] || 0;
    return { x: COLUMN[r], y: (n === 1 ? [50] : n === 2 ? [31, 71] : [19, 50, 81])[i] + wave };
  };
  const curve = (p, q, tall) => {
    const m = (p.x + q.x) / 2;
    return tall ? `M${p.y} ${100 - p.x}C${p.y} ${100 - m} ${q.y} ${100 - m} ${q.y} ${100 - q.x}` : `M${p.x} ${p.y}C${m} ${p.y} ${m} ${q.y} ${q.x} ${q.y}`;
  };
  function trails() {
    const here = r => r < 0 ? START : spotAt(r, s.path[r]);
    const from = r => s.sides.includes(r) ? ASIDE[r] : here(r - 1);   // 列 r へ入る前にいる場所
    const draw = tall => {
      let out = '';
      for (const r of s.sides) out += `<path class="walked" d="${curve(here(r - 1), ASIDE[r], tall)}"/>`;
      for (let r = 0; r < s.row; r++) out += `<path class="walked" d="${curve(from(r), here(r), tall)}"/>`;
      if (E.sideOf(s)) out += `<path class="next detour" data-to="side" d="${curve(here(s.row - 1), ASIDE[s.row], tall)}"/>`;
      if (D.MAP[s.row]) D.MAP[s.row].forEach((_, i) => { out += `<path class="next" data-to="${i}" d="${curve(from(s.row), spotAt(s.row, i), tall)}"/>`; });
      for (let r = s.row; r < D.MAP.length - 1; r++) D.MAP[r].forEach((_, i) => D.MAP[r + 1].forEach((_, j) => { out += `<path d="${curve(spotAt(r, i), spotAt(r + 1, j), tall)}"/>`; }));
      return out;
    };
    const svg = (cls, tall) => `<svg class="trails ${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${draw(tall)}</svg>`;
    return svg('wide', false) + svg('tall', true);
  }
  const at = p => `--x:${p.x};--y:${p.y}`;
  // 進むほど日が暮れる
  const DUSK = ['#ffffff', '#ffeccb', '#ffd09a', '#f0a070', '#a8688c', '#5a5a96', '#34406e'];
  const LEAD = '行き先をひとつ選んで進む。選ばなかった場所には、もう行けない。';
  const ABOUT = {
    look: '手がかりを探す。証拠のカードが1枚手に入る。', talk: '少女と話す。カードが1枚手に入る。',
    battle: '影と戦う。勝って得たカードと遺物は、夜の審問でも使える。証拠を落とすこともある。', rest: '休んで心を癒やすか、カードを1枚磨く。',
    event: '何かが、ここであなたを待っている。', trial: '日が落ちた。少女たちの嘘を、証拠で崩す。',
  };

  // 影の強さと、勝ったときに得るもの。行く前に比べられるようにする。
  const prizeText = n => { const p = n.prize || D.PRIZE; return [p.relics && '遺物', p.cards && 'カード', p.polish && '磨き'].filter(Boolean).join('・'); };
  const danger = n => { const x = D.SHADOWS[n.shadow], m = Math.max(...x.moves.concat(n.strong ? x.rage.moves : []).map(v => (v.attack || 0) * (v.times || 1))) + (n.strong ? D.STRONG.attack : 0); return { hp: E.shadowHp(n), hit: m }; };
  const foeText = n => { const x = D.SHADOWS[n.shadow], d = danger(n); return `<b>${x.name}</b>　体力${d.hp}・攻撃は最大${d.hit}ほど　${x.quirk.text}<br><span class="get">勝てば：${prizeText(n)}</span>　<span class="warn">負ければ：疑い+${R.faintSuspicion}・心は${R.faintHeart}になる</span>`; };
  const sideText = () => `寄り道できる場所がある。寄っても日は傾かない。いまの心は ${s.heart}。<br>${foeText(E.sideOf(s))}`;

  const TYPE = { look: '調査', talk: '会話', battle: '戦い', rest: '祈り', event: '出来事', trial: '審問' };

  function intentText() {
    const m = E.intent(s), out = [];
    if (m.attack) out.push(`攻撃 ${m.attack}${m.times > 1 ? `×${m.times}` : ''}`);
    if (m.block) out.push(`守り ${m.block}`);
    if (m.power) out.push(`攻撃力+${m.power}`);
    if (m.knot) out.push(`「もつれ」を${m.knot}枚混ぜる`);
    return `${m.text}（${out.join('・')}）`;
  }

  // 影のクセ。いまどうなっているかも書く。
  function quirkText() {
    const q = D.SHADOWS[s.foe.id].quirk, left = q.limit - s.played.length;
    if (q.type === 'stare') { const last = s.played[s.played.length - 1]; return `<p class="quirk"><b>${q.name}</b> ${q.text}<span>${last ? `いまは「${last}」が見切られている` : 'まだ見切られていない'}</span></p>`; }
    if (q.type === 'erase') return `<p class="quirk${s.hand.length > 1 ? ' danger' : ''}"><b>${q.name}</b> ${q.text}<span>残り${s.hand.length}枚</span></p>`;
    if (q.type === 'crave' || q.type === 'ice') {
      const rest = q.limit - s.foe.taken;
      return `<p class="quirk${rest <= 0 ? ' danger' : ''}"><b>${q.name}</b> ${q.text}<span>${q.type === 'crave' ? 'ただし、疑いは夜まで残る' : rest > 0 ? `このターン、あと${rest}まで` : 'もう氷に阻まれる'}</span></p>`;
    }
    const danger = q.type === 'flare' ? !s.foe.hurt : left <= 0;
    const now = q.type === 'flare' ? (s.foe.hurt ? '傷つけた' : s.foe.burn ? '残り火が傷つける' : 'まだ傷ついていない') : left > 0 ? `あと${left}枚まで安全` : '次から心が削られる';
    return `<p class="quirk${danger && !(q.type === 'flare' && s.foe.burn) ? ' danger' : ''}"><b>${q.name}</b> ${q.text}<span>${now}</span></p>`;
  }

  // 途中の記録があれば「つづきから」、前の夜を終えていれば次の夜も選べる
  function titleMenu() {
    const g = V.game(), next = V.cleared(1);
    return `${g ? btn('resume', `つづきから<small>${NIGHT[g.night]}・${g.row < 6 ? `日没まで、あと${6 - g.row}` : '審問の前'}</small>`, { cls: 'main stack' }) : ''}${next ? btn('intro', `第二夜へ<small>昨夜の遺物と、少女たちとの関わりを引きつぐ</small>`, { cls: g ? 'plain stack' : 'main stack', arg: 2 }) : ''}${btn('intro', g || next ? '第一夜からはじめる' : 'はじめる', { cls: g || next ? 'plain' : 'main', arg: 1 })}${g ? '<p class="tip">新しくはじめると、途中の記録は上書きされる。</p>' : ''}`;
  }

  const views = {
    relic: () => `<section class="center story" ${A.background('bgDay')}><h2>審問官の小箱</h2>${lines(D.RELIC_TEXT.start)}${relicPick()}</section>`,

    title: () => `<section class="center title" ${A.background('bgDay')}><p class="sub">推理カードゲーム・試作</p><h1>雪の審問</h1>
      <p>魔女を裁くために魔法を使うほど、<br>あなたは魔女に近づいていく。</p>${titleMenu()}<nav>${soundBtn()}${moveBtn()}${wideBtn()}${APP ? btn('quit', 'ゲームを終わる') : ''}</nav></section>`,

    // 会話の後ろに敷く、何もない場面
    intro: () => `<section ${A.background('bgDay')}></section>`,

    map: () => {
      const left = D.MAP.length - 1 - s.row, me = s.aside ? ASIDE[s.row] : s.row ? spotAt(s.row - 1, s.path[s.row - 1]) : START;
      return `<section class="journey" ${A.background('bgMap')}><header><h2><small>${NIGHT[night]}</small>${left > 0 ? `日没まで、あと${left}` : '日が落ちた'}</h2>${heart()}${suspicion()}${relicBar()}<nav>${btn('deck', `山札（${s.deck.length}）`)}${soundBtn()}${moveBtn()}${wideBtn()}</nav></header>
        <div class="world"><div class="dusk" style="background:${DUSK[s.row]}" data-next="${DUSK[s.row + 1] || DUSK[s.row]}"></div>${trails()}
        ${D.MAP.map((row, r) => row.map((n, i) => {
          const state = r < s.row ? (s.path[r] === i ? 'chosen' : 'missed') : r === s.row ? 'open' : 'later';
          return btn('enter', `<span class="disc">${A.spot(n)}</span><span class="badge">${A.badge(n.type)}</span><span class="label"><small>${TYPE[n.type]}${n.strong ? '・強い影' : ''}</small>${n.label.replace('：', '<br>')}</span>`,
            { cls: `spot n-${n.type} ${state}${n.strong ? ' strong' : ''}`, arg: i, off: r !== s.row, style: at(spotAt(r, i)) });
        }).join('')).join('')}
        ${Object.entries(D.SIDES).map(([r, n]) => {
          const been = s.sides.includes(Number(r)), open = Number(r) === s.row && !been;
          return btn('enter', `<span class="disc">${A.spot(n)}</span><span class="badge">${A.badge(n.type)}</span><span class="label"><small>寄り道${n.strong ? '・強い影' : ''}</small>${n.label.split('：')[0]}<em>${prizeText(n)}</em></span>`,
            { cls: `spot side n-battle ${been ? 'chosen' : open ? 'open' : Number(r) < s.row ? 'missed' : 'later'}${n.strong ? ' strong' : ''}`, arg: open ? 'side' : 'side' + r, off: !open, style: at(ASIDE[r]) });
        }).join('')}
        <div class="walker" style="${at(me)}"><span>${A.body('player')}</span></div></div>
        <p class="guide" role="status">${E.sideOf(s) ? sideText() : left ? LEAD : ABOUT.trial}</p></section>`;
    },

    battle: () => {
      const foe = s.foe, info = D.SHADOWS[foe.id], node = s.aside ? D.SIDES[s.row] : D.MAP[s.row - 1][s.path[s.row - 1]];
      return `<section class="trial battle"><header><h2>影との戦い</h2><p>ターン <b>${s.turn}</b></p>${suspicion()}${relicBar()}<nav>${btn('helpBattle', '遊び方')}${soundBtn()}</nav></header>
        <div class="arena" ${A.background(node && node.bg || 'bgBattle')}>
          <div class="fighter${hit('me')}"><div class="art">${A.body('player')}${pop('me')}</div>
            <p class="name">あなた</p><p>心 <b>${s.heart}</b> / ${R.heart}${s.block ? `　<span class="tag">守り ${s.block}</span>` : ''}</p>${bar(s.heart, R.heart, 'blue')}</div>
          ${quirkText()}
          <div class="fighter foe${hit('foe')}${foe.raging ? ' raging' : ''}"><p class="intent">次：${intentText()}</p><div class="art">${A.body(foe.id)}${pop('foe')}</div>
            <p class="name">${info.name} <small>${info.of}</small></p><p>体力 <b>${foe.hp}</b> / ${foe.maxHp}${foe.block ? `　<span class="tag">守り ${foe.block}</span>` : ''}${foe.burn ? `　<span class="tag fire">残り火 ${foe.burn}</span>` : ''}</p><i class="life">${bar(foe.hp, foe.maxHp, 'red')}${foe.strong && !foe.raging ? '<i class="half" title="ここまで減ると、影の姿が変わる"></i>' : ''}</i></div>
        </div>
        <p class="message" role="status">${message}</p>${hand('shadow')}</section>`;
    },

    reward: () => {
      const r = s.reward, first = s.offer.length;
      return `<section class="page reward"><header><h2>${r.won ? '影は消えた' : '心が折れた'}</h2></header>
        ${r.won ? '' : `<p>気がつくと、廊下に倒れていた。誰かに見られていたらしい。疑い+${R.faintSuspicion}、心は${R.faintHeart}になった。</p>`}
        ${r.evidence && (first || !r.cards.length) ? `<div class="drop"><div class="card ${kindClass(r.evidence)}">${cardFace({ id: r.evidence }, 'trial')}</div><div>${lines(D.FOUND[r.evidence])}</div></div>` : ''}
        ${first ? `<h3>${D.RELIC_TEXT.won[0]}　<small>遺物をひとつ選ぶ</small></h3>${relicPick()}` : ''}
        ${!first && !r.cards.length && r.polish ? `<h3>カードを1枚磨く　<small>磨いたあとの効果が書いてある</small></h3><div class="row">${s.deck.filter(E.canUpgrade).map(h => btn('polishReward', cardFace({ id: h.id, plus: true }, 'both'), { cls: 'card tall ' + kindClass(h.id), arg: h.uid })).join('')}</div>` : ''}
        ${!first && r.cards.length ? `<h3>カードを1枚選ぶ　<small>夜の審問でも、このカードを使う</small></h3><div class="row">${r.cards.map(id => btn('take', cardFace({ id }, 'both'), { cls: 'card tall ' + kindClass(id), arg: id })).join('')}</div>` : ''}
        ${first ? '' : `<footer>${btn('take', r.won ? '選ばずに進む' : '起き上がる', { cls: r.won ? 'plain' : 'main' })}</footer>`}</section>`;
    },

    rest: () => polishing
      ? `<section class="page" ${A.background('bgChapel', true)}><header><h2>磨くカードを選ぶ</h2>${btn('polish', 'やめる')}</header><p class="lead">磨いたあとの効果が書いてある。</p>
        <div class="row">${s.deck.filter(E.canUpgrade).map(h => btn('rest', cardFace({ id: h.id, plus: true }, 'both'), { cls: 'card tall ' + kindClass(h.id), arg: h.uid })).join('')}</div></section>`
      : `<section class="center story" ${A.background('bgChapel', true)}><h2>祈りの部屋</h2><p>祭壇の蝋燭が、静かに燃えている。</p>${heart()}${suspicion()}
        ${btn('rest', `休む<small>心+${R.restHeart}・疑い${R.restSuspicion}</small>`, { cls: 'main stack' })}${btn('polish', '磨く<small>カードを1枚強くする</small>', { cls: 'main stack' })}</section>`,

    event: () => `<section ${A.background(D.EVENT.bg)}></section>`,

    trial: () => {
      const girl = D.GIRLS[target], st = s.girls[target], claim = E.claimOf(s, target), r = s.reaction;
      return `<section class="trial" ${A.background('bgTrial')}>
        <header><h2>審問</h2><p>ターン <b>${s.turn}</b> / ${R.turns}${s.turn >= R.midnight ? '　<span class="warn">真夜中</span>' : ''}</p>${suspicion()}${relicBar()}<nav>${btn('helpTrial', '遊び方')}${soundBtn()}${btn('verdict', '判決へ')}</nav></header>
        <div class="girls">${Object.entries(D.GIRLS).map(([id, g]) => {
          const x = s.girls[id], c = E.claimOf(s, id);
          return btn('target', `<span class="art">${A.portrait(id, x.claim > 0)}${pop(id)}</span><span class="plate"><strong>${g.name}</strong>
            <span>${c ? `主張 ${x.claim + 1}/${g.claims.length}　守り ${x.guard}` : '語り終えた'}</span>${bar(c ? x.guard : 0, c ? E.guardOf(s, id, c) : 1)}
            <span class="habit">${c ? `<b>${g.quirk.name}</b> ${girlState(id)}` : ''}</span>
            <span class="react">${r && r.girl === id ? `ターンの終わりに ${r.text}（${r.type === 'suspicion' ? '疑い' : '守り'}+${r.n}）` : ''}</span></span>`, { cls: 'girl' + hit(id), arg: id, pressed: id === target });
        }).join('')}</div>
        <div class="claim"><p class="who">${girl.name}の${claim ? '主張' : '沈黙'}　<small>${girl.magic}：${girl.about}</small></p>
          <p class="speech">${claim ? `「${claim.text}」` : '（もう、隠していることはない）'}</p>
          ${claim ? `<p class="habit"><b>${girl.quirk.name}</b>　${girl.quirk.text}</p>` : ''}
          ${claim && st.revealed ? `<p class="hint">ほころび：${claim.hint}</p>` : ''}</div>
        <p class="now"><b>いま</b>${nowText()}</p>
        <p class="message" role="status">${message}</p>${hand('trial')}</section>`;
    },

    verdict: () => `<section class="page verdict"><header><h2>判決</h2>${s.phase === 'trial' ? btn('back', '審問に戻る') : '<p>夜が明ける。もう、決めなければならない。</p>'}</header>
      <p class="lead">真実がどうであっても、判決は覆らない。裁く相手の主張をすべて崩してあるほど、真相に近づく。</p>
      <h3>魔女は、誰か</h3><div class="choices">${Object.entries(D.GIRLS).map(([id, g]) => btn('pickGirl', `${g.name}<small class="left">${E.claimOf(s, id) ? `崩していない主張 あと${g.claims.length - s.girls[id].claim}` : '主張をすべて崩した'}</small>`, { cls: 'choice', arg: id, pressed: pick.girl === id })).join('')}</div>
      <h3>決め手　<small>その子が魔女だと示す、証拠か証言をひとつ</small></h3><div class="choices proofs">${E.proofs(s).map(id => btn('pickProof', `<strong>${D.CARDS[id].name}</strong><span>${D.CARDS[id].text}</span>`, { cls: 'choice', arg: id, pressed: pick.proof === id })).join('')}</div>
      <footer>${btn('judge', pick.girl ? `${D.GIRLS[pick.girl].name}を裁く` : '裁く', { cls: 'main', off: !pick.girl || !pick.proof })}</footer></section>`,

    end: () => {
      const e = D.ENDINGS[s.ending];
      const used = Object.entries(s.magic).sort((a, b) => b[1] - a[1])[0];
      const memory = s.ending === 'witch' ? '' : used
        ? `翌朝、あなたの記憶は欠けていた。「${D.CARDS[used[0]].name}」を${used[1]}度使ったことも、覚えていない。`
        : '翌朝、あなたの記憶は欠けていた。昨夜、誰を裁いたのか、すぐには思い出せなかった。';
      return `<section class="center story ending" ${A.background('bgTrial')}>${s.ending === 'witch' ? A.past() : ''}<p class="sub">${NIGHT[night]}・結末</p><h2>${e.title}</h2>${memory ? `<p class="memory">${memory}</p>` : ''}${s.lies ? `<p class="memory">あなたは、この夜に${s.lies}度、嘘をついた。</p>` : ''}${e.tip ? `<p class="tip">${e.tip}</p>` : ''}${e.good && night < LAST ? btn('intro', '次の夜へ', { cls: 'main', arg: night + 1 }) : ''}${btn('intro', 'この夜を、もう一度', { cls: e.good && night < LAST ? 'plain' : 'main', arg: night })}${btn('title', '題名へ戻る')}</section>`;
    },
  };

  // 少女のクセが、いまどうなっているか
  function girlState(id) {
    const q = D.GIRLS[id].quirk, g = s.girls[id];
    if (!E.claimOf(s, id)) return '';
    if (q.type === 'proud') return g.cards ? `<span class="warn">崩しきらないと守り+${q.n}</span>` : '';
    if (q.type === 'lull') return s.tired ? '<span class="warn">眠気が残っている</span>' : g.cards ? '<span class="warn">次で眠くなる</span>' : '';
    if (q.type === 'rushed') return g.cards ? '<span class="warn">次から半分</span>' : '';
    return g.pitied ? '' : '<span class="calm">証拠なしは疑い+1</span>';
  }

  const HELP = {
    battle: { title: '影との戦い方', text: [
      '<b>ここで得たカードと遺物は、夜の審問でそのまま使います。</b>負けると疑いが増え、審問が苦しくなります。',
      'カードを押すと使えます。1ターンに使える「集中」は3つ。左上の数字が、使う集中の数です。',
      '影の頭の上に、次の行動が出ています。攻撃が来るなら<b>守り</b>を張りましょう。守りはターンごとに消えます。',
      '<b>影のクセ</b>が、影の下に書いてあります。影ごとに戦い方を変えましょう。強い影は、体力が半分になると姿を変えます。',
      `証拠カードは、戦いでは「守り+${R.proofBlock}」になります。`,
      '「証拠のあと +7」のような<b>組み合わせ</b>は、同じターンに先に使うとそろいます。証言も証拠に数えます。そろったカードは金色に光ります。',
      '<b>魔法</b>は強いですが、疑いが増えます。<b>増えた疑いは、夜の審問まで残ります。</b>'] },
    trial: { title: '審問の進め方', text: [
      '<b>目的</b>：少女の主張を崩して話を聞き出し、最後に「判決へ」で魔女を決めます。',
      `<b>1</b>　少女を選び、主張を読む。<br><b>2</b>　主張と<b>食いちがう証拠・証言</b>を使う（守りを${R.hitDamage}崩す）。外れると疑い+${R.missSuspicion}。<br><b>3</b>　合うものが無ければ、ほかのカードで少しずつ崩す。<br><b>4</b>　守りが0になると、主張が崩れて次の話になる。`,
      `疑いが${R.maxSuspicion}になると、あなたが魔女として裁かれます。${R.askAt.join('と')}では、あなたが問われます。`,
      `<b>こつ</b>：同じターンに、食いちがう証拠を2つ重ねると一気に崩れ、疑いも${-R.doubleSuspicion}下がります。`,
      `赤い字の少女は、ターンの終わりに反応します。その前に主張を崩せば止まります。${R.midnight}ターン目からは、反応が強くなります。`],
      get html() { return btn('coach', '画面で順に見る'); } },
  };

  // はじめての審問で、画面の場所を順に光らせて教える
  const COACH = [
    { at: '.girls', text: () => `この中に、<b>魔女がひとり</b>います。主張を崩して話を聞き出し、${R.turns}ターンのうちに見つけましょう。まず、話を聞く子を選びます。` },
    { at: '.claim', text: () => '選んだ子の<b>主張</b>です。ここに、嘘や思いちがいがまじっています。上の<b>守り</b>が0になると崩れ、隠していたことを話します。' },
    { at: '.hand', text: () => `カードを押すと、選んだ子に使います。<b>証拠・証言</b>は、主張と食いちがっていれば${R.hitDamage}崩し、外れると疑い+${R.missSuspicion}。ほかのカードは、書いてある数だけ崩します。昼の戦いで得たカードも、ここに来ます。` },
    { at: '.suspicion', text: () => `<b>あなたへの疑い</b>です。${R.maxSuspicion}になると、あなたが魔女にされます。昼に負けたり、魔法を使ったりした分も残っています。` },
    { at: 'footer .main', text: () => `<b>集中</b>（1ターンに${R.energy}）を使ったら、ターンを終えます。赤い字の子は、このとき反応します。` },
    { at: '[data-act=verdict]', text: () => '魔女が分かったら<b>判決へ</b>。迷ったら、主張の下の「<b>いま</b>」に、次にすることが出ています。' },
  ];
  const COACH_KEY = 'yuki-no-shinmon-coach';
  let coach = null;
  const coached = () => { try { return localStorage.getItem(COACH_KEY) === '1'; } catch { return !!seen.trial; } };
  function endCoach() { coach = null; seen.trial = true; try { localStorage.setItem(COACH_KEY, '1'); } catch {} }
  function placeCoach() {
    const c = coach !== null && modalBox.querySelector('.coach'), el = c && app.querySelector(COACH[coach].at);
    if (!el) return;
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect(), hole = c.querySelector('.hole'), tip = c.querySelector('.tip');
    const top = Math.max(2, r.top - 6), bottom = Math.min(innerHeight - 2, r.bottom + 6), left = Math.max(2, r.left - 6);
    Object.assign(hole.style, { left: left + 'px', top: top + 'px', width: Math.min(innerWidth - 2, r.right + 6) - left + 'px', height: bottom - top + 'px' });
    const h = tip.offsetHeight, w = tip.offsetWidth;
    tip.style.top = Math.max(8, bottom + 12 + h <= innerHeight - 8 ? bottom + 12 : top - 12 - h) + 'px';
    tip.style.left = Math.min(innerWidth - w - 10, Math.max(10, (r.left + r.right - w) / 2)) + 'px';
  }
  addEventListener('resize', placeCoach);

  // 審問で、次に何をすればよいかを一行で
  function nowText() {
    const claim = E.claimOf(s, target), g = s.girls[target], name = D.GIRLS[target].name;
    const last = s.turn >= R.turns ? '<span class="warn">最後のターン。</span>' : '';
    if (!E.openGirls(s).length) return '全員の主張を崩した。「判決へ」を押して、魔女を決めよう。';
    if (!claim) return `${last}${name}の話は、もう聞き終えた。ほかの少女を選ぼう。`;
    const can = s.hand.filter(h => E.canPlay(s, h.uid, target)), eye = can.find(h => E.effect(h, 'trial').reveal);
    if (!can.length) return `${last}使えるカードがない。「ターンを終える」を押そう。`;
    if (g.hits.length) return `${last}「${D.CARDS[g.hits[0]].name}」で矛盾を突いた。このターンに、食いちがう証拠をもうひとつ重ねれば一気に崩れる。`;
    if (can.some(h => E.isProof(D.CARDS[h.id]))) return `${last}この主張と<b>食いちがう証拠</b>が、手札にあるだろうか。${eye && !g.revealed ? `迷ったら「${D.CARDS[eye.id].name}」で、ほころびを調べられる。` : '無ければ、ほかのカードで崩そう。'}`;
    return `${last}証拠が手札にない。「主張を◯崩す」カードで、${name}の守り（あと${g.guard}）を減らそう。`;
  }
  function helpOnce(name) { if (!seen[name]) { modal = HELP[name]; seen[name] = true; } }

  // 画面ごとの曲。書いていない画面は、地図の曲のまま。
  const BGM = { battle: 'battle', trial: 'trial', verdict: 'trial', end: 'end' };

  let lastView = '';
  function render() {
    const view = intro === -1 ? 'title' : intro !== null ? 'intro' : judging && s.phase !== 'end' ? 'verdict' : s.phase;
    const a = document.activeElement, focused = a && a.dataset ? { ...a.dataset } : {};
    const scroll = app.querySelector('.hand') ? app.querySelector('.hand').scrollLeft : 0;
    const sameView = view === lastView, hand = sameView ? M.handSpots(app) : new Map(), bars = sameView ? M.barWidths(app) : [], blow = fx;
    app.innerHTML = views[view]();
    S.bgm(BGM[view] || 'map');
    fx = {};
    if (!scene && !modal && !N.isOpen()) scene = nextScene(view, !!(cut && A.cutIn(cut)));
    const talking = scene || N.isOpen();
    const coaching = coach !== null && view === 'trial' && !modal && !talking;
    app.inert = !!(modal || talking || coaching);
    modalBox.innerHTML = modal ? `<div class="shade"><div class="box${modal.wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">${modal.title}</h2>${lines(modal.text || [])}
      ${modal.card ? `<p class="gain">カードを手に入れた</p><div class="card ${kindClass(modal.card)}">${cardFace({ id: modal.card }, 'both')}</div>` : ''}${modal.relic ? `<p class="gain">遺物を手に入れた</p><div class="relics"><div class="relic">${relicInfo(modal.relic)}</div></div>` : ''}${modal.html || ''}${btn('close', '閉じる', { cls: 'main' })}</div></div>` : '';
    if (coaching) modalBox.innerHTML = `<div class="coach"><i class="hole"></i><div class="tip" role="dialog" aria-modal="true" aria-label="審問の案内"><p class="count">審問の案内 ${coach + 1} / ${COACH.length}</p><p>${COACH[coach].text()}</p><p class="row">${coach < COACH.length - 1 ? btn('close', 'とばす') : ''}${btn('coachNext', coach < COACH.length - 1 ? '次へ' : 'はじめる', { cls: 'main' })}</p></div></div>`;
    const smash = scene && scene.smash && M.isOn(), face = scene && scene.stands && scene.stands[1];
    if (cut && A.cutIn(cut)) modalBox.insertAdjacentHTML('beforeend', `<div class="cut${smash ? ' smash' : ''}${A.isUnseen(cut) ? ' unseen' : ''}" aria-hidden="true"><img src="${A.cutIn(cut, face)}" alt=""></div>`);
    modalBox.className = cut && A.cutIn(cut) ? 'with-cut' : '';
    cut = null;
    if (view !== lastView) window.scrollTo(0, 0);
    else if (app.querySelector('.hand')) app.querySelector('.hand').scrollLeft = scroll;
    if (view === 'map' && innerWidth <= 720) app.querySelector('.walker').scrollIntoView({ block: 'center' });
    const [kind, amount] = view === 'battle' ? ({ ember: ['ember', 60], frost: ['snow', 130] }[s.foe.id] || ['dust', 60])
      : view === 'trial' || view === 'verdict' || view === 'rest' ? ['dust', 40]
      : ['snow', view === 'map' ? 50 + s.row * 28 : 90];
    M.ambient(kind, amount);
    M.deal(app, hand);
    M.slideBars(app, bars);
    if (blow.who && blow.n) {
      const el = blow.who === 'me' ? app.querySelector('.fighter .art') : blow.who === 'foe' ? app.querySelector('.foe .art') : app.querySelector(`.girl[data-arg=${blow.who}] .art`);
      M.impact(el, -Number(blow.n), blow.who === 'me' ? ['#cf4358', '#5e1722', '#f3b0b8'] : ['#eaf4ff', '#9fc6dc', '#c2a463']);
    }
    if (blow.guard) M.guard(app.querySelector('.fighter .art'));
    lastView = view;
    if (view === 'map' && !scene) V.keep(s);
    if (view === 'end' && !s.kept) { s.kept = true; V.finish(s); }
    if (view === 'end' && !talking && !s.titled) { s.titled = true; M.title(app.querySelector('h2'), D.ENDINGS[s.ending].motion || s.ending); }
    if (scene) startScene();
    if (coaching) { placeCoach(); modalBox.querySelector('.main').focus({ preventScroll: true }); }
    else if (modal) modalBox.querySelector('button').focus({ preventScroll: true });
    else if (!talking && focused.act) {
      const same = [...app.querySelectorAll('button')].find(b => b.dataset.act === focused.act && b.dataset.arg === focused.arg && !b.disabled);
      if (same) same.focus({ preventScroll: true });
    }
  }

  // いまの場面で始まる会話。主張が崩れた話などがあれば、それが終わってから。
  function nextScene(view, wait) {
    if (view === 'intro') { const carry = night > 1 ? V.cleared(night - 1) : null; return { steps: typeof T.INTRO === 'function' ? T.INTRO(carry) : T.INTRO, bg: 'bgDay', wait: 500, onEnd() { intro = null; s = E.newGame(undefined, night, carry); } }; }
    if (view === 'event') return portraits();
    if (view === 'trial' && s.ask) return questioned();
    if (view === 'end' && !s.told) { s.told = true; return { steps: T.ENDS[s.ending], bg: 'bgTrial', bond: s.bonds[s.ending === 'truth' ? D.CULPRIT : s.ending] || 0, wait: wait ? 1150 : 300 }; }
    return null;
  }

  // 魔女と呼ばれたかどうかを、会話の返事のあとで確かめる
  function doomed() {
    if (s.ending !== 'witch') return false;
    cut = 'witch';
    S.se('bell');
    return true;
  }

  function portraits() {
    let got = null;
    return {
      place: D.EVENT.title, bg: D.EVENT.bg, wait: 520,
      steps: [...D.EVENT.text.map(t => ['', t, null, 'picture']), { choices: D.EVENT.choices.map(c => ({ label: c.label, note: c.note })) }],
      onChoose(_, i) {
        const before = s.suspicion;
        got = E.chooseEvent(s, i);
        if (s.suspicion > before) S.se('doubt');
        return got.result.map(t => ['', t]);
      },
      onEnd() {
        if (doomed() || !(got.card || got.relic)) return;
        modal = { title: got.card ? (E.isProof(D.CARDS[got.card]) ? '手がかりを見つけた' : '心に残ったこと') : '隠されていたもの', card: got.card, relic: got.relic };
        S.se('gain');
      },
    };
  }

  function questioned() {
    const { girl, step, text } = s.ask;
    return {
      bg: 'bgTrial', veil: true, stands: [girl, 'calm'],
      steps: [T.ASKED.before[step], [girl, text, step ? 'shaken' : 'calm'], { choices: Object.entries(D.ANSWERS).map(([id, a]) => ({ id, label: a.label, note: a.note })) }],
      wait: 350,
      onChoose(c) {
        const before = s.suspicion, said = T.ASKED.reply[c.id];
        E.answer(s, c.id);
        message = '';
        if (s.suspicion > before) S.se('doubt');
        return [said ? ['me', said] : ['', 'あなたは、答えなかった。'], ...T.ASKED[girl][c.id]];
      },
      onEnd: doomed,
    };
  }

  // 会話を始める。終わったら、手に入れたカードを見せて元の画面へ戻る。
  function startScene() {
    const { card, onEnd, ...play } = scene;
    scene = null;
    N.open({ ...play, onDone() {
      if (card) { modal = { title: E.isProof(D.CARDS[card]) ? '証言をおぼえた' : '心に残ったこと', card }; S.se('gain'); }
      if (onEnd) onEnd();
      render();
    } });
  }

  // 押す前と後をくらべて、鳴らす音を決める
  const SMASH = 560;   // Smash Cut で顔が出るまで（ミリ秒）
  const snap = () => s && { heart: s.heart, block: s.block || 0, suspicion: s.suspicion, phase: s.phase, ending: s.ending };
  function playSounds(act, before) {
    if (!s || !before) return;
    if (act === 'judge' && s.phase === 'end') S.se('door');
    else if (s.ending === 'witch' && !before.ending) S.se('bell');
    else if (s.phase === 'trial' && before.phase !== 'trial') S.se('bell');
    if (s.heart < before.heart) S.se('hurt');
    if (act === 'play') {
      const magic = D.CARDS[played.card].kind === '魔法';
      if (magic) S.se('magic');
      else if (!thrown) S.se('card');   // 飛ばしたときは、手を離れた瞬間に鳴らしてある
      if (played.broken && scene && M.isOn()) { S.se('hit'); S.hush(1500); setTimeout(() => S.se('break'), SMASH); }
      else if (played.broken) S.se('break');
      else if (played.damage) S.se('hit');
      if (s.phase === 'battle' && s.block > before.block) S.se('guard');
    }
    if (s.suspicion > before.suspicion && !(act === 'play' && D.CARDS[played.card].kind === '魔法')) S.se('doubt');
    if (act === 'relic' || act === 'polishReward') S.se('gain');
    if (raged) S.se('break');
    if (act === 'end' && s.phase === 'trial' && s.turn === R.midnight) S.se('bell');
    if ((modal && modal.card && act !== 'close') || (act === 'take' && before.phase === 'reward' && took)) S.se('gain');
  }

  // 魔法のカットインは、戦い・審問ごとに最初の1回だけ
  function showMagic(r) {
    if (D.CARDS[r.card].kind !== '魔法' || magicShown) return;
    cut = 'magic';
    magicShown = true;
  }

  function playInBattle(uid) {
    const before = s.heart, block = s.block, r = E.play(s, uid);
    if (!r) return;
    played = r;
    showMagic(r);
    message = `「${D.CARDS[r.card].name}」${r.combo ? '<b>組み合わせがそろった。</b>' : ''}${r.damage ? `影に${r.damage}の傷。` : E.describe(r.held, 'shadow', E.isProof(D.CARDS[r.card]) ? s : null)}${r.snared ? `<span class="warn">糸がからみ、心が${r.snared}削られた。</span>` : ''}`;
    if (r.damage) fx = { who: 'foe', n: '-' + r.damage };
    if (r.snared && !r.damage) fx = { who: 'me', n: '-' + r.snared };
    else if (s.heart < before && !r.damage) fx = { who: 'me' };
    if (s.phase === 'battle' && s.block > block) fx.guard = true;
  }

  function playInTrial(uid) {
    const r = E.play(s, uid, target);
    if (!r) return;
    played = r;
    showMagic(r);
    const name = D.CARDS[r.card].name;
    const note = `${r.lulled ? '<span class="warn">まぶたが重い。次のターン、集中-1。</span>' : ''}${r.halved ? '<span class="warn">急かされて、口が重い。半分しか崩せない。</span>' : ''}${r.pitied ? `<span class="warn">まわりが${D.GIRLS[target].name}をかばった。疑い+${r.pitied}。</span>` : ''}`;
    message = r.double ? `<b>矛盾が重なった。</b>「${name}」で一気に崩した。疑い${R.doubleSuspicion}。`
      : r.hit === true ? `矛盾を突いた。「${name}」で主張を${r.damage}崩した。`
      : r.hit === false ? `「${name}」は、この主張とは噛み合わない。疑い+${R.missSuspicion}。`
      : `「${name}」${r.combo ? '<b>組み合わせがそろった。</b>' : ''}${r.damage ? `主張を${r.damage}崩した。` : E.describe(r.held, 'trial')}`;
    if (r.card === 'lie') message = '嘘を、つきとおした。';
    message += note;
    if (r.damage) fx = { who: target, n: '-' + r.damage };
    if (r.broken) cut = cutTarget = target;
    if (r.broken && s.phase !== 'end') {
      const claim = D.GIRLS[target].claims.indexOf(r.broken);
      const steps = T.BREAKS[target][claim];
      // Smash Cut：打撃 → 真っ暗で無音 → 顔が全面に出る → 会話。長さは css の smash と合わせる
      scene = { steps, bg: 'bgTrial', smash: true, stands: [target, steps.find(x => x[0] === target)[2]], bond: s.bonds[target] || 0, wait: 1400, card: r.gain };
    }
  }

  const acts = {
    intro(n) { setNight(Number(n) || 1); s = null; modal = null; message = ''; intro = 0; judging = polishing = false; pick = { girl: null, proof: null }; target = 'ilse'; },
    title() { intro = -1; s = null; },
    resume() {
      const g = V.game();
      if (!g) return;
      setNight(g.night);
      s = g; intro = null; judging = polishing = false; pick = { girl: null, proof: null }; target = 'ilse'; message = '';
    },
    enter(i) {
      const n = i === 'side' ? E.enterSide(s) : E.enter(s, Number(i));
      if (!n) return;
      message = '';
      magicShown = false;
      const talk = T.TALKS[n.card];
      if (talk) scene = { ...talk, wait: 520, onChoose: c => E.remember(s, talk.girl, c), card: n.card };
      else if (n.card) modal = { title: n.label, text: D.FOUND[n.card], card: n.card };
      if (n.type === 'battle') { message = D.SHADOWS[n.shadow].words; helpOnce('battle'); }
      if (n.type === 'trial') {
        const won = s.deck.filter(h => !E.isProof(D.CARDS[h.id])).length - D.STARTER.length;
        message = `昼に集めた証拠と証言${s.found.length}枚${won > 0 ? `、戦いなどで得たカード${won}枚` : ''}が、山札に入っている。`;
        if (!coached()) coach = 0;
      }
    },
    deck() { modal = { title: '山札', wide: true, html: `<div class="row">${s.deck.map(h => `<div class="card tall ${kindClass(h.id)}">${cardFace(h, 'both')}</div>`).join('')}</div>` }; },
    take(id) { took = !!id; E.takeReward(s, id); },
    relic(id) { E.takeRelic(s, id); },
    relics() { modal = { title: '持っている遺物', html: `<div class="relics">${s.relics.map(id => `<div class="relic">${relicInfo(id)}</div>`).join('')}</div>` }; },
    polishReward(uid) { E.polishReward(s, Number(uid)); },
    sound() { S.toggle(); },
    motion() { M.toggle(); },
    polish() { polishing = !polishing; },
    rest(uid) { E.rest(s, uid === undefined ? undefined : Number(uid)); polishing = false; },
    helpBattle() { modal = HELP.battle; },
    helpTrial() { modal = HELP.trial; },
    coach() { modal = null; coach = 0; },
    coachNext() { if (++coach >= COACH.length) endCoach(); },
    close() { if (modal) modal = null; else if (coach !== null) endCoach(); },
    target(id) { target = id; },
    play(uid) { (s.phase === 'battle' ? playInBattle : playInTrial)(Number(uid)); },
    end() {
      const inBattle = s.phase === 'battle', liesHeld = s.hand.filter(h => h.id === 'lie').length, r = E.endTurn(s);
      if (inBattle) {
        message = `${r.burned ? `残り火が影を${r.burned}焼いた。` : ''}${r.move.text}。${r.lost ? `心が${r.lost}削られた。` : r.move.attack ? '守りきった。' : ''}${r.flared ? `<span class="warn">恐怖が燃えあがり、攻撃力+${r.flared}。</span>` : ''}${r.erased ? `<span class="warn">「${D.CARDS[r.erased].name}」が、黒く塗りつぶされた。</span>` : ''}${r.raged ? `<span class="warn">${r.raged}</span>` : ''}`;
        raged = !!r.raged;
        if (r.lost) fx = { who: 'me', n: '-' + r.lost };
      } else message = r ? `${D.GIRLS[r.girl].name}は${r.text}。${r.type === 'suspicion' ? 'あなたへの疑い' : '守り'}+${r.n}。` : '誰も、口をひらかない。';
      if (!inBattle) {
        if (liesHeld) message += `<span class="warn">ついたままの嘘が、あなたを疑わせる。疑い+${liesHeld}。</span>`;
        if (s.turn === R.midnight && s.phase === 'trial') message += '<span class="warn">真夜中の鐘が鳴った。少女たちの反応が強くなる。</span>';
      }
    },
    verdict() { judging = true; },
    back() { judging = false; },
    pickGirl(id) { pick.girl = id; },
    pickProof(id) { pick.proof = id; },
    judge() { if (pick.girl && pick.proof) { E.judge(s, pick.girl, pick.proof); cut = 'door'; } },
  };

  // 行動をゲームに反映する（ここまでで動きは終わっている）
  function apply(act, arg) {
    const ended = s && s.phase === 'end', before = snap();
    raged = false;
    acts[act](arg);
    playSounds(act, before);
    if (!ended && s && s.ending === 'witch') cut = 'witch';
    return before;
  }

  // 影の攻撃や、カードが飛ぶ動きを見せてから、行動を反映する
  async function perform(act, arg, b) {
    if (act === 'enter') {
      await M.walk(app.querySelector('.world'), arg);
      return M.door(() => { apply(act, arg); render(); });
    }
    const wasBattle = s && s.phase === 'battle', foe = app.querySelector('.foe .art');
    if (act === 'play' && b.classList.contains('card')) {
      const held = s.hand.find(h => h.uid === Number(arg)), c = held && D.CARDS[held.id];
      const aim = wasBattle ? /傷/.test(E.describe(held, 'shadow')) && foe : (E.isProof(c) || /崩す/.test(E.describe(held, 'trial'))) && app.querySelector(`.girl[data-arg=${target}] .art`);
      if (c.kind !== '魔法') S.se('card');
      thrown = true;
      await M.throwCard(b, aim || null);
    }
    if (act === 'end') {
      const strike = wasBattle && E.intent(s).attack, react = !wasBattle && s.reaction && app.querySelector(`.girl[data-arg=${s.reaction.girl}] .art`);
      await M.sweep(app);
      if (strike) await M.lunge(foe, -Math.min(260, innerWidth * .22));
      else await M.lean(wasBattle ? foe : react);
    }
    const from = lastView;
    apply(act, arg);
    thrown = false;
    if (wasBattle && s.phase === 'reward' && s.reward.won) {
      M.impact(foe, 14, ['#eaf4ff', '#cf4358', '#c2a463']);
      await M.vanish(foe);
    }
    render();
    if (cutTarget) { M.burst(app.querySelector(`.girl[data-arg=${cutTarget}] .art`), ['#eaf4ff', '#c2a463', '#cf4358'], 60); cutTarget = null; }
    if (raged) M.impact(app.querySelector('.foe .art'), 24, ['#cf4358', '#ff6b80', '#5e1722']);
    if (lastView !== from) M.appear(app);
  }

  // 動いている間に押されたぶんは、最後の1回だけ覚えておいて続けて行う
  let busy = false, waiting = null;
  async function handle(b) {
    if (busy) { waiting = { ...b.dataset }; return; }
    busy = true;
    try { await perform(b.dataset.act, b.dataset.arg, b); } finally { busy = false; }
    const w = waiting;
    waiting = null;
    if (!w) return;
    const again = [...document.querySelectorAll('button[data-act]')].find(x => x.dataset.act === w.act && x.dataset.arg === w.arg && !x.disabled && !x.closest('[inert]'));
    if (again && w.act !== 'enter') handle(again);
  }

  document.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    // 全画面と終了は、場面の動きに関わらずすぐ行う
    if (b.dataset.act === 'wide') { widened = true; widen(!document.fullscreenElement); return; }
    if (b.dataset.act === 'quit') { window.close(); return; }
    if (APP && !widened && b.dataset.act === 'intro') { widened = true; widen(true); }
    S.start();
    if (M.isOn()) { handle(b); return; }
    apply(b.dataset.act, b.dataset.arg);
    cutTarget = null;
    render();
  });
  // 地図の場所に触れると、そこで何が起こるかを下に出す
  const tell = ev => {
    const guide = app.querySelector('.guide');
    if (!guide) return;
    const b = ev.target.closest && ev.target.closest('.spot');
    const type = b && (b.className.match(/n-(\w+)/) || [])[1];
    const node = b && b.classList.contains('open') && type === 'battle' && (b.dataset.arg === 'side' ? E.sideOf(s) : D.MAP[s.row][b.dataset.arg]);
    guide.innerHTML = node ? foeText(node) : type ? ABOUT[type] : E.sideOf(s) ? sideText() : s.row < D.MAP.length - 1 ? LEAD : ABOUT.trial;
  };
  document.addEventListener('pointerover', tell);
  document.addEventListener('focusin', tell);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && (modal || coach !== null) && !busy) { acts.close(); render(); } });

  A.load(() => { if (!busy) render(); });
  render();
})();
