// ルールだけを扱う。画面には触らないので、Node からも動かせる（tests/sim.js）。
// 流れ： relic → map → (battle → reward | rest | event) → map … → trial → verdict → end
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.GameData;
  const R = D.RULES;

  function shuffle(list, rng) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const isProof = card => card.kind === '証拠' || card.kind === '証言';
  const makeCard = (s, id) => ({ uid: s.nextUid++, id, plus: false });

  // 磨いた分をふくめた、その場面での効果
  function effect(held, mode) {
    const card = D.CARDS[held.id];
    if (isProof(card)) return mode === 'shadow' ? { block: R.proofBlock } : {};
    return Object.assign({}, card[mode], held.plus && card.up ? card.up[mode] : null);
  }

  const has = (s, id) => s.relics.includes(id);

  // 組み合わせの条件。このターンに、先に何をしたかで決まる。
  const WHEN = {
    proof: { text: '証拠のあと', on: s => s.played.some(k => k === '証拠' || k === '証言') },
    magic: { text: '魔法のあと', on: s => s.played.includes('魔法') },
    memory: { text: '記憶のあと', on: s => s.played.includes('記憶') },
    bound: { text: { shadow: 'しばった影には', trial: '反応を止めたあと' }, on: s => s.phase === 'battle' ? s.foe.bound : s.stopped },
    doubt: { text: `疑い${R.doubtful}以上なら`, on: s => s.suspicion >= R.doubtful },
  };

  // クセ：光をねだる影は、魔法に弱い
  const craves = s => s.phase === 'battle' && D.SHADOWS[s.foe.id].quirk.type === 'crave';

  // クセ：見つめ返す目は、同じ種類のカードが続くと効きにくい
  const stared = (s, held) => s.phase === 'battle' && D.SHADOWS[s.foe.id].quirk.type === 'stare' && s.played[s.played.length - 1] === D.CARDS[held.id].kind;

  // いま使ったときの、組み合わせと遺物をふくめた効果。lit = 組み合わせがそろっている。
  function resolve(s, held) {
    const mode = s.phase === 'battle' ? 'shadow' : 'trial', e = effect(held, mode);
    e.lit = false;
    if (e.combo && WHEN[e.combo.when].on(s)) {
      for (const k of ['damage', 'block', 'suspicion']) if (e.combo[k]) e[k] = (e[k] || 0) + e.combo[k];
      e.lit = true;
    }
    if (e.perCard) { e.damage = e.perCard * s.played.length; e.lit = s.played.length >= 2; }
    if (e.fromBlock) { e.damage = s.block + (e.block || 0); e.lit = e.damage >= 10; }
    if (e.kindle) { e.burn += s.foe.burn * 2; e.lit = s.foe.burn > 0; }
    if (mode === 'shadow' && isProof(D.CARDS[held.id]) && has(s, 'journal')) e.block += 2;
    if (D.CARDS[held.id].kind === '魔法') {
      if (has(s, 'mirror') && !s.mirrored) e.suspicion = 0;
      if (has(s, 'ribbon')) e.draw = (e.draw || 0) + 1;
      if (craves(s) && e.damage) { e.damage *= D.SHADOWS[s.foe.id].quirk.n; e.lit = true; }
    }
    if (stared(s, held) && e.damage) e.damage = Math.ceil(e.damage / 2);
    return e;
  }

  // s を渡すと、いまの場面での数字も書く
  function describe(held, mode, s) {
    const card = D.CARDS[held.id];
    if (card.unplayable) return '使えない。戦いが終わると消える。';
    if (card.exhaust) return card.text;
    if (mode === 'trial' && isProof(card)) return card.text;
    const e = effect(held, mode), trial = mode === 'trial', out = [], now = s && (e.perCard || e.fromBlock) ? `（いま${resolve(s, held).damage}）` : '';
    if (s && !trial && isProof(card) && has(s, 'journal')) e.block += 2;
    if (s && !trial && card.kind === '魔法' && craves(s) && e.damage) e.damage *= D.SHADOWS[s.foe.id].quirk.n;
    if (s && !trial && e.damage && stared(s, held)) e.damage = Math.ceil(e.damage / 2);
    if (e.damage) out.push(mode === 'trial' ? `主張を${e.damage}崩す。` : `影に${e.damage}の傷。`);
    if (e.perCard) out.push(`先に使ったカード1枚につき${trial ? `主張を${e.perCard}崩す` : `${e.perCard}の傷`}${now}。`);
    if (e.block) out.push(`守り+${e.block}。`);
    if (e.fromBlock) out.push(`守りと同じだけ影に傷${now}。`);
    if (e.kindle) out.push('影の残り火を2倍にする。さらに');
    if (e.burn) out.push(`残り火${e.kindle ? '+' : ''}${e.burn}。${e.kindle ? '' : '毎ターン傷を与え、1ずつ弱まる。'}`);
    if (e.bind) out.push('このターン、影の攻撃を半分にする。');
    if (e.stop) out.push('次の反応を止める。');
    if (e.reveal) out.push('ほころびを見抜く。');
    if (e.draw) out.push(`${e.draw}枚引く。`);
    if (e.suspicion) out.push(e.suspicion > 0 ? `疑い+${e.suspicion}。` : `疑いを${-e.suspicion}下げる。`);
    if (e.combo) {
      const c = e.combo, w = WHEN[c.when].text, more = [];
      if (c.damage) more.push(`+${c.damage}`);
      if (c.block) more.push(`守り+${c.block}`);
      if (c.suspicion) more.push(`疑い${c.suspicion}`);
      out.push(`<b>${w.shadow ? w[mode] : w} ${more.join('・')}</b>。`);
    }
    return out.join('');
  }

  // carry = 前の夜から持ちこすもの（ending, relics, bonds）
  function newGame(rng, night = 1, carry = null) {
    D.use(night);
    const s = { night, phase: 'relic', rng: rng || Math.random, relics: [], bonds: {}, echoes: {}, sides: [], aside: false, played: [], row: 0, path: [], heart: R.heart, suspicion: 0, found: [], magic: {}, nextUid: 1 };
    s.deck = D.STARTER.map(id => makeCard(s, id));
    s.offer = carry && carry.relics.length ? shuffle(carry.relics.slice(), s.rng).slice(0, 3) : relicsLeft(s).slice(0, 3);
    if (carry) {
      for (const id of Object.keys(D.GIRLS)) if (carry.bonds[id]) s.bonds[id] = carry.bonds[id];
      if (carry.ending === 'doubt') s.suspicion = 1;   // 示しきれなかった審問は、あなたへの疑いになる
    }
    return s;
  }

  function gain(s, id) {
    const held = makeCard(s, id);
    s.deck.push(held);
    if (isProof(D.CARDS[id])) s.found.push(id);
    return held;
  }

  function addSuspicion(s, n) {
    s.suspicion = Math.max(0, s.suspicion + n);
    if (s.suspicion >= R.maxSuspicion) {
      s.suspicion = R.maxSuspicion;
      s.phase = 'end';
      s.ending = 'witch';
    }
  }

  // ---- 遺物 ----
  const relicsLeft = s => shuffle(Object.keys(D.RELICS).filter(id => !has(s, id)), s.rng);

  // 始まりの小箱と、影を倒したあとの両方で使う
  function takeRelic(s, id) {
    if (!['relic', 'reward'].includes(s.phase) || !s.offer.includes(id)) return false;
    s.relics.push(id);
    s.offer = [];
    if (s.phase === 'relic') s.phase = 'map';
    return true;
  }

  // ---- 地図 ----
  // いま寄れる寄り道（一度寄ったら、もう無い）
  const sideOf = s => s.phase === 'map' && !s.sides.includes(s.row) && D.SIDES[s.row] || null;

  // 寄り道は、列を進めない
  function enterSide(s) {
    const node = sideOf(s);
    if (!node) return null;
    s.sides.push(s.row);
    s.aside = true;
    startBattle(s, node);
    return node;
  }

  const shadowHp = node => Math.round(D.SHADOWS[node.shadow].hp * (node.strong ? D.STRONG.hp : 1));

  function enter(s, index) {
    const node = s.phase === 'map' && D.MAP[s.row] && D.MAP[s.row][index];
    if (!node) return null;
    s.path.push(index);
    s.aside = false;
    s.row++;
    if (node.card) gain(s, node.card);
    else if (node.type === 'battle') startBattle(s, node);
    else if (node.type === 'trial') startTrial(s);
    else s.phase = node.type; // rest, event
    return node;
  }

  const canUpgrade = held => !held.plus && !!D.CARDS[held.id].up;

  function rest(s, uid) {
    if (s.phase !== 'rest') return false;
    if (uid === undefined) {
      s.heart = Math.min(R.heart, s.heart + R.restHeart);
      addSuspicion(s, R.restSuspicion);
    } else {
      const held = s.deck.find(c => c.uid === uid);
      if (!held || !canUpgrade(held)) return false;
      held.plus = true;
    }
    s.phase = 'map';
    return true;
  }

  function chooseEvent(s, index) {
    const choice = s.phase === 'event' && D.EVENT.choices[index];
    if (!choice) return null;
    s.phase = 'map';
    if (choice.card) gain(s, choice.card);
    const relic = choice.relic ? relicsLeft(s)[0] : null;
    if (relic) s.relics.push(relic);
    if (choice.suspicion) addSuspicion(s, choice.suspicion);
    return Object.assign({}, choice, { relic });
  }

  // ---- 山札 ----
  function dealFrom(s) {
    s.draw = shuffle(s.deck.slice(), s.rng);
    s.discard = [];
    s.hand = [];
    s.turn = 1;
    s.played = [];
    s.stopped = s.mirrored = false;
    s.energy = R.energy + (has(s, 'candlestick') ? 1 : 0);
    drawCards(s, R.handSize + (has(s, 'wax') ? 2 : 0));
  }

  function drawCards(s, n) {
    for (let i = 0; i < n && s.hand.length < R.handMax; i++) {
      if (!s.draw.length) {
        if (!s.discard.length) return;
        s.draw = shuffle(s.discard, s.rng);
        s.discard = [];
      }
      s.hand.push(s.draw.pop());
    }
  }

  function nextTurn(s) {
    s.discard.push(...s.hand);
    s.hand = [];
    s.turn++;
    s.played = [];
    s.stopped = false;
    s.energy = R.energy - (s.tired || 0);
    s.tired = 0;
    drawCards(s, R.handSize);
  }

  // ---- 影との戦い ----
  function startBattle(s, node) {
    const hp = shadowHp(node);
    s.foe = { id: node.shadow, hp, maxHp: hp, block: 0, burn: has(s, 'flint') ? 3 : 0, power: node.strong ? D.STRONG.attack : 0, strong: !!node.strong, raging: false, hurt: false, taken: 0, prize: node.prize || D.PRIZE, bound: false, step: 0 };
    s.block = has(s, 'tear') ? 8 : 0;
    s.phase = 'battle';
    dealFrom(s);
  }

  // 影の次の行動。画面にはこの数字がそのまま出る。
  function intent(s) {
    const info = D.SHADOWS[s.foe.id], moves = s.foe.raging ? info.rage.moves : info.moves;
    const m = Object.assign({ times: 1 }, moves[s.foe.step % moves.length]);
    if (m.attack) {
      m.attack += s.foe.power;
      if (s.foe.bound) m.attack = Math.floor(m.attack / 2);
    }
    return m;
  }

  function hurtFoe(s, n) {
    // クセ：厚い氷は、1ターンに受ける傷に限りがある
    const quirk = D.SHADOWS[s.foe.id].quirk;
    if (quirk.type === 'ice') { n = Math.min(n, quirk.limit - s.foe.taken); s.foe.taken += n; }
    const blocked = Math.min(s.foe.block, n);
    s.foe.block -= blocked;
    s.foe.hp = Math.max(0, s.foe.hp - (n - blocked));
    if (n > blocked) s.foe.hurt = true;
    return n - blocked;
  }

  function finishBattle(s, won) {
    const drop = D.SHADOWS[s.foe.id].evidence.find(id => !s.found.includes(id));
    if (drop) gain(s, drop);
    const prize = won ? s.foe.prize : {};
    s.reward = { won, evidence: drop || null, cards: shuffle(D.REWARDS.slice(), s.rng).slice(0, prize.cards || 0), polish: !!prize.polish };
    s.offer = relicsLeft(s).slice(0, prize.relics || 0);
    s.phase = 'reward';
    if (won && has(s, 'chalice')) s.heart = Math.min(R.heart, s.heart + 8);
    if (!won) {
      s.heart = R.faintHeart;
      addSuspicion(s, R.faintSuspicion);
    }
  }

  function takeReward(s, id) {
    if (s.phase !== 'reward' || s.offer.length) return false;
    if (id !== undefined) {
      if (!s.reward.cards.includes(id)) return false;
      gain(s, id);
    }
    const more = s.reward.cards.length && s.reward.polish && s.deck.some(canUpgrade);
    s.reward.cards = [];
    if (!more) s.phase = 'map';
    return true;
  }

  // 報酬の「磨く」。カードを選び終えてから。
  function polishReward(s, uid) {
    if (s.phase !== 'reward' || s.offer.length || s.reward.cards.length || !s.reward.polish) return false;
    const held = s.deck.find(c => c.uid === uid);
    if (!held || !canUpgrade(held)) return false;
    held.plus = true;
    s.phase = 'map';
    return true;
  }

  function endBattleTurn(s) {
    const foe = s.foe, m = intent(s), result = { move: m, lost: 0, burned: 0, flared: 0, raged: null }, info = D.SHADOWS[foe.id];
    if (foe.burn) {
      result.burned = foe.burn;
      foe.hp = Math.max(0, foe.hp - foe.burn);
      foe.burn--;
      foe.hurt = true;
      if (!foe.hp) { finishBattle(s, true); return result; }
    }
    foe.block = m.block || 0;
    for (let i = 0; m.attack && i < m.times; i++) {
      const blocked = Math.min(s.block, m.attack);
      s.block -= blocked;
      result.lost += m.attack - blocked;
    }
    s.heart -= result.lost;
    if (s.heart <= 0) { finishBattle(s, false); return result; }
    if (m.power) foe.power += m.power;
    // クセ：名を消す手は、残した手札を1枚消す。山札が尽きないよう、残りが少ないときは消さない
    if (info.quirk.type === 'erase' && s.hand.length && s.hand.length + s.draw.length + s.discard.length > R.handSize) {
      result.erased = s.hand.splice(Math.floor(s.rng() * s.hand.length), 1)[0].id;
    }
    for (let i = 0; i < (m.knot || 0); i++) s.discard.push(makeCard(s, 'knot'));
    // クセ：火の影は、傷つかなかったターンに勢いを増す
    if (info.quirk.type === 'flare' && !foe.hurt) { foe.power += info.quirk.n; result.flared = info.quirk.n; }
    foe.taken = 0;
    foe.hurt = foe.bound = false;
    foe.step++;
    if (foe.strong && !foe.raging && foe.hp <= foe.maxHp / 2) { foe.raging = true; foe.step = 0; result.raged = info.rage.text; }
    s.block = 0;
    nextTurn(s);
    return result;
  }

  // ---- 審問 ----
  function startTrial(s) {
    s.phase = 'trial';
    s.girls = {};
    for (const id of Object.keys(D.GIRLS)) {
      s.girls[id] = { claim: 0, guard: guardOf(s, id, D.GIRLS[id].claims[0]), revealed: false, reacts: 0, cards: 0, pitied: false, hits: [] };
      if (has(s, 'flint')) s.girls[id].guard -= 2;
    }
    if (has(s, 'tear')) addSuspicion(s, -1);
    s.asked = [];
    s.ask = null;
    s.lies = 0;
    dealFrom(s);
    chooseReaction(s);
    checkAsk(s);
  }

  // 疑いが深まると、少女のひとりがあなたを問いつめる。答えるまで、審問は進まない。
  function checkAsk(s, girlId) {
    if (s.phase !== 'trial' || s.ask) return;
    const level = R.askAt.filter(n => s.suspicion >= n && !s.asked.includes(n)).pop();
    if (!level) return;
    s.asked = R.askAt.filter(n => n <= level);
    s.ask = { girl: girlId || (s.reaction ? s.reaction.girl : D.CULPRIT), step: R.askAt.indexOf(level) };
    // 昼に話した子は、そのときの返事を問い返す（一度だけ）
    const echo = s.echoes[s.ask.girl];
    s.ask.text = echo || D.ASKED[s.ask.girl][s.ask.step];
    if (echo) delete s.echoes[s.ask.girl];
  }

  function answer(s, id) {
    const a = s.phase === 'trial' && s.ask && D.ANSWERS[id];
    if (!a) return null;
    s.ask = null;
    if (a.suspicion) addSuspicion(s, a.suspicion);
    if (a.soften) for (const g of openGirls(s)) s.girls[g].guard = Math.max(1, s.girls[g].guard - a.soften);
    if (a.tire) s.tired = a.tire;
    if (a.stop) { s.reaction = null; s.stopped = true; }
    if (id === 'lie') { s.lies++; s.draw.splice(Math.floor(s.rng() * (s.draw.length + 1)), 0, makeCard(s, 'lie')); }
    checkAsk(s);
    return a;
  }

  // 昼の会話での返事をおぼえておく。親しさと、夜に問い返される言葉になる。
  function remember(s, girlId, choice) {
    s.bonds[girlId] = Math.max(-2, Math.min(2, (s.bonds[girlId] || 0) + choice.bond));   // 前の夜の親しさに足す
    s.echoes[girlId] = choice.echo;
  }
  const guardOf = (s, girlId, claim) => claim.guard - (s.bonds[girlId] || 0) * R.bondGuard;

  const claimOf = (s, girlId) => D.GIRLS[girlId].claims[s.girls[girlId].claim] || null;
  const openGirls = s => Object.keys(s.girls).filter(id => claimOf(s, id));

  // 次に反応する少女は先に見せる。その子の主張を崩せば止められる。
  function chooseReaction(s) {
    const open = openGirls(s);
    if (!open.length) { s.reaction = null; return; }
    const girl = open[(s.turn - 1) % open.length];
    const list = D.GIRLS[girl].reactions;
    s.reaction = Object.assign({ girl }, list[s.girls[girl].reacts++ % list.length]);
    if (s.turn >= R.midnight) s.reaction.n++;
  }

  function endTrialTurn(s) {
    const reaction = s.reaction;
    if (reaction) {
      if (reaction.type === 'suspicion') addSuspicion(s, reaction.n);
      else {
        const girl = s.girls[reaction.girl];
        girl.guard = Math.min(guardOf(s, reaction.girl, claimOf(s, reaction.girl)), girl.guard + reaction.n);
      }
    }
    if (s.phase === 'end') return reaction;
    // ついたままの嘘は、疑いになる
    const lies = s.hand.filter(c => c.id === 'lie').length;
    if (lies) addSuspicion(s, lies);
    if (s.phase === 'end') return reaction;
    for (const id of openGirls(s)) {
      const girl = s.girls[id], quirk = D.GIRLS[id].quirk;
      if (quirk.type === 'proud' && girl.cards) girl.guard = Math.min(guardOf(s, id, claimOf(s, id)), girl.guard + quirk.n);
      girl.cards = 0;
      girl.pitied = false;
      girl.hits = [];
    }
    if (s.turn >= R.turns) { s.phase = 'verdict'; s.reaction = null; return reaction; }
    nextTurn(s);
    chooseReaction(s);
    checkAsk(s);
    return reaction;
  }

  // ---- カードを使う（戦いと審問で共通） ----
  const hitsClaim = held => { const e = effect(held, 'trial'); return !!(e.damage || e.perCard); };

  function canPlay(s, uid, girlId) {
    const held = (s.phase === 'battle' || s.phase === 'trial') && s.hand.find(c => c.uid === uid);
    if (!held || (s.phase === 'trial' && s.ask)) return false;
    const card = D.CARDS[held.id];
    if (card.unplayable || card.cost > s.energy) return false;
    return s.phase === 'battle' || !(isProof(card) || hitsClaim(held)) || !!claimOf(s, girlId);
  }

  function play(s, uid, girlId) {
    if (!canPlay(s, uid, girlId)) return null;
    const inBattle = s.phase === 'battle';
    const held = s.hand.splice(s.hand.findIndex(c => c.uid === uid), 1)[0];
    const card = D.CARDS[held.id], e = resolve(s, held);
    const result = { card: held.id, held, girl: girlId, damage: e.damage || 0, hit: null, broken: null, gain: null, combo: e.lit, snared: 0, double: false, halved: false, pitied: 0, lulled: false };
    s.energy -= card.cost;
    if (card.kind === '魔法') { s.magic[held.id] = (s.magic[held.id] || 0) + 1; s.mirrored = true; }
    s.played.push(card.kind);
    if (s.played.length === 3 && has(s, 'rosary')) {
      if (inBattle) e.block = (e.block || 0) + 4; else e.draw = (e.draw || 0) + 1;
    }

    if (inBattle) {
      if (e.block) s.block += e.block;
      if (e.burn) s.foe.burn = e.kindle ? e.burn : s.foe.burn + e.burn;
      if (e.bind) s.foe.bound = true;
      if (e.damage) result.damage = hurtFoe(s, e.damage);
      if (e.suspicion) addSuspicion(s, e.suspicion);
      if (s.phase === 'end') return result;
      if (!s.foe.hp) { finishBattle(s, true); return result; }
      // クセ：糸の影は、カードを使いすぎると締めつける
      const quirk = D.SHADOWS[s.foe.id].quirk;
      if (quirk.type === 'snare' && s.played.length > quirk.limit) {
        result.snared = quirk.n;
        s.heart -= quirk.n;
        if (s.heart <= 0) { finishBattle(s, false); return result; }
      }
      if (e.draw) drawCards(s, e.draw);
      s.discard.push(held);   // 引いたあとに捨てる。自分自身を引き直して終わらなくなるのを防ぐ
      return result;
    }

    if (card.exhaust) return result;
    const girl = s.girls[girlId], claim = claimOf(s, girlId), quirk = girlId && D.GIRLS[girlId].quirk;
    if (isProof(card)) {
      result.hit = claim.weak.includes(held.id);
      result.damage = result.hit ? R.hitDamage : R.missDamage;
      if (!result.hit) addSuspicion(s, R.missSuspicion);
      else {
        if (has(s, 'journal')) e.draw = (e.draw || 0) + 1;
        // 同じターンに、別の証拠で同じ主張の矛盾を突くと、一気に崩れる
        if (girl.hits.length && !girl.hits.includes(held.id)) { result.double = true; addSuspicion(s, R.doubleSuspicion); }
        girl.hits.push(held.id);
      }
    }
    if (result.damage) {
      if (quirk.type === 'rushed' && girl.cards) { result.damage = Math.floor(result.damage / 2); result.halved = true; }
      if (quirk.type === 'pitied' && !isProof(card) && !girl.pitied) { girl.pitied = true; result.pitied = quirk.n; addSuspicion(s, quirk.n); }
      if (result.double) { result.damage = girl.guard; result.halved = false; }
      girl.cards++;
      if (quirk.type === 'lull' && girl.cards === quirk.limit && result.damage < girl.guard) { s.tired = quirk.n; result.lulled = true; }
    }
    if (e.reveal) girl.revealed = true;
    if (e.suspicion) addSuspicion(s, e.suspicion);
    if (s.phase === 'end') return result;
    if (e.stop) { s.reaction = null; s.stopped = true; }
    if (e.draw) drawCards(s, e.draw);
    s.discard.push(held);
    if (!result.damage) { checkAsk(s, girlId); return result; }

    girl.guard -= result.damage;
    if (girl.guard > 0) { checkAsk(s, girlId); return result; }
    result.broken = claim;
    girl.claim++;
    girl.hits = [];
    if (has(s, 'chalice')) addSuspicion(s, -1);
    girl.revealed = false;
    const next = claimOf(s, girlId);
    girl.guard = next ? guardOf(s, girlId, next) : 0;
    if (claim.gain) {
      result.gain = claim.gain;
      s.hand.push(gain(s, claim.gain));
    }
    if (s.reaction && s.reaction.girl === girlId) { s.reaction = null; s.stopped = true; }
    checkAsk(s, girlId);
    return result;
  }

  function endTurn(s) {
    if (s.phase === 'trial' && s.ask) return null;
    if (s.phase === 'battle') return endBattleTurn(s);
    if (s.phase === 'trial') return endTrialTurn(s);
    return null;
  }

  const proofs = s => s.found;

  function judge(s, girlId, proofId) {
    if (s.phase !== 'trial' && s.phase !== 'verdict') return null;
    s.phase = 'end';
    if (girlId !== D.CULPRIT) s.ending = girlId;
    else s.ending = !claimOf(s, girlId) && D.TRUE_PROOFS.includes(proofId) ? 'truth' : 'doubt';
    return s.ending;
  }

  const api = { newGame, remember, guardOf, answer, sideOf, enterSide, shadowHp, polishReward, takeRelic, resolve, enter, rest, canUpgrade, chooseEvent, takeReward, intent, effect, describe, play, canPlay, endTurn, judge, proofs, claimOf, openGirls, isProof };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
