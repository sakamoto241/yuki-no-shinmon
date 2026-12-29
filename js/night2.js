// 第2夜の物語・証拠・影・数値。書き方は data.js（第1夜）と同じ。結末のネタバレを含む。
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.GameData;

  Object.assign(D.ART, {
    rine: { calm: 'assets/rine_calm', shaken: 'assets/rine_shaken', smile: 'assets/rine_smile', sad: 'assets/rine_sad' },
    vigil: 'assets/shadow_vigil',
    scribe: 'assets/shadow_scribe',
    bgLibrary: 'assets/bg_library',
    bgCell: 'assets/bg_cell',
    bgEmpty: 'assets/bg_empty',
    veil: 'assets/event_veil',
  });

  const GIRLS = {
    ilse: {
      name: 'イルゼ', magic: '灯の魔法', about: '見える場所にだけ、火をともせる。けれど、自分の恐怖は消せない。',
      quirk: D.GIRLS.ilse.quirk,
      claims: [
        { text: '書庫には近づいていないわ。昨夜の火の番は、食堂だけ。あの暖炉のことなんて、知らない。', guard: 14, weak: ['hearth', 'warmth'],
          hint: '「知らない」と、早口で言った。あの暖炉の火は、いつから燃えていたのだろう。', gain: 't_keyhole' },
        { text: '火が消えていたから、凍えたのよ。わたしが、もう少し早くともしていたら……。', guard: 14, weak: ['ink', 'wet'],
          hint: 'また、自分を責めている。火が消えただけで、部屋はあそこまで冷えるだろうか。' },
      ],
      reactions: [{ type: 'suspicion', n: 1, text: '声を荒げる' }, { type: 'guard', n: 3, text: '唇をかむ' }],
    },
    vera: {
      name: 'ヴェラ', magic: '糸の魔法', about: '離れた場所からでも、糸は届く。けれど、人とのつながりは思いどおりにならない。',
      quirk: D.GIRLS.vera.quirk,
      claims: [
        { text: '昨夜は、部屋で縫い物をしていた。雪の夜に、外へ出る用はない。', guard: 15, weak: ['tracks', 'thimble'],
          hint: '前の審問でも、同じ言葉を聞いた。書庫の外に、何か残っていなかったか。' },
        { text: '……窓の下までは行った。灯りが見えたから。でも、窓は閉まっていた。触ってもいない。', guard: 15, weak: ['ink', 'wet', 'thimble', 'page'],
          hint: '窓が一晩じゅう閉まっていたなら、部屋の中は、どうなっていたはずだろう。' },
        { text: '……欲しいものが、あっただけだ。ベルタは眠っていた。朝になれば、起きると思っていた。', guard: 15, weak: ['tracks', 't_wake'],
          hint: '「朝になれば」と言った。彼女は、窓の下へ何度行ったのだろう。', gain: 't_late' },
      ],
      reactions: [{ type: 'guard', n: 3, text: '目をそらす' }, { type: 'suspicion', n: 2, text: '「あんたは、どうなんだ」と問う' }],
    },
    rine: {
      name: 'リーネ', magic: '眠りの魔法', about: '誰でも眠らせられる。けれど、自分だけは眠れない。',
      quirk: { type: 'lull', n: 1, limit: 2, name: '眠りの気配', text: '1ターンに2枚で崩そうとすると眠くなり、次のターンの集中-1。' },
      claims: [
        { text: 'わたし、昨夜はひさしぶりの寝台で……朝まで、ぐっすり眠りました。何も、聞いていません。', guard: 14, weak: ['nosleep', 'diary'],
          hint: '目の下に、濃いくまがある。ほんとうに、眠れたのだろうか。', gain: 't_lull' },
        { text: 'わたしが眠らせたから、寒くても起きられなかったんです。……わたしが、殺したんです。', guard: 14, weak: ['ink', 'wet', 't_keyhole'],
          hint: '眠っただけで、人は凍えない。部屋を冷やしたのは、別のものだ。', gain: 't_wake' },
      ],
      reactions: [{ type: 'suspicion', n: 1, text: 'ふるえて、うつむく' }, { type: 'guard', n: 4, text: '耳をふさぐ' }],
    },
  };

  Object.assign(D.CARDS, {
    callname: { name: '名を呼ぶ', kind: '記憶', cost: 1, trial: { damage: 4, combo: { when: 'proof', damage: 4 } }, shadow: { damage: 7, combo: { when: 'proof', damage: 5 } }, up: { trial: { damage: 6 }, shadow: { damage: 10 } } },
    lullaby:  { name: '子守唄', kind: '魔法', cost: 1, trial: { stop: true, draw: 2, suspicion: 1 }, shadow: { bind: true, draw: 2, suspicion: 1 }, up: { trial: { draw: 3 }, shadow: { draw: 3 } } },
    keyhole:  { name: '鍵穴', kind: '問い', cost: 0, trial: { reveal: true, draw: 1 }, shadow: { damage: 3, draw: 1 }, up: { trial: { damage: 3 }, shadow: { damage: 6 } } },
    drift:    { name: '吹きだまり', kind: '記憶', cost: 2, trial: { damage: 6, combo: { when: 'memory', damage: 6 } }, shadow: { block: 11, bind: true }, up: { trial: { damage: 9 }, shadow: { block: 16 } } },

    ink:     { name: '凍ったインク', kind: '証拠', cost: 1, text: 'ベルタの机のインク壺。底まで凍って、割れている。' },
    wet:     { name: '濡れた本', kind: '証拠', cost: 1, text: '書庫の窓ぎわの本だけが、雪の水を吸ってふくらんでいる。' },
    hearth:  { name: '一本の薪', kind: '証拠', cost: 1, text: '書庫の暖炉。焦げた薪は一本だけ。火がついて、間もなかった。' },
    tracks:  { name: '二度の足あと', kind: '証拠', cost: 1, text: '書庫の窓の下。行って戻って、それが二度。雪が止む三時より前のもの。' },
    thimble: { name: '銀の指ぬき', kind: '証拠', cost: 1, text: '書庫の窓枠の、内側に落ちていた。縫い物をする人の持ち物。' },
    diary:   { name: 'ベルタの手帳', kind: '証拠', cost: 1, text: '「十時、今夜もあの子に眠らせてもらう」。毎日、同じ一行がある。' },
    page:    { name: '縫いこまれた頁', kind: '証拠', cost: 1, text: 'ヴェールの裏に縫いこまれた審問録の頁。昨夕まで、ベルタの机にあった。' },
    warmth:  { name: '見える場所の火', kind: '証言', cost: 1, text: 'イルゼの話。「見える場所になら、離れていても火をともせるの」' },
    nosleep: { name: '眠れない子', kind: '証言', cost: 1, text: 'リーネの話。「わたしだけは、眠れないんです。もう、ずっと」' },
    t_keyhole: { name: '鍵穴の灯', kind: '証言', cost: 1, text: '五時、イルゼは鍵穴から見た。暖炉は消え、ベルタは机に伏していた。' },
    t_lull:  { name: '十時の眠り', kind: '証言', cost: 1, text: '十時、リーネがベルタを眠らせた。鍵はベルタが内側からかけた。' },
    t_wake:  { name: 'ゆすれば覚める', kind: '証言', cost: 1, text: 'リーネの眠りは、肩をゆするか、声をかければ覚める。' },
    t_late:  { name: 'ヴェラの告白', kind: '証言', cost: 1, text: '眠っていると知りながら、窓を開けたまま立ち去った。' },
  });

  Object.assign(D.SHADOWS, {
    vigil: { name: '眠れぬ目', of: 'リーネの夜', look: 'ember', hp: 52, quirk: { type: 'stare', name: '見つめ返す目', text: '同じ種類のカードを続けると、つける傷が半分になる' }, evidence: ['tracks', 'diary'],
      words: '「ねえ、まだ起きてる？　ねえ、まだ？」',
      moves: [{ text: 'じっと見つめる', attack: 10 }, { text: 'いくつもまばたく', attack: 4, times: 3 }, { text: 'まぶたを閉じる', block: 8, power: 1 }],
      rage: { text: '壁という壁に、目がひらいた。', moves: [{ text: 'いっせいに見つめる', attack: 3, times: 4 }, { text: '夜を引きのばす', attack: 8, power: 1 }, { text: 'まぶたを閉じる', block: 10 }] } },
    scribe: { name: '名を消す手', of: '書庫の沈黙', look: 'web', hp: 58, quirk: { type: 'erase', n: 1, name: '塗りつぶす指', text: '使わずに残した手札が1枚、この戦いのあいだ消える' }, evidence: ['tracks', 'hearth'],
      words: '「この名は、はじめから無かった」',
      moves: [{ text: '墨をこぼす', attack: 10, knot: 1 }, { text: '線を引いて消す', attack: 14 }, { text: '頁をめくる', attack: 7, block: 8 }],
      rage: { text: '頁が破れ、名前があふれだした。', moves: [{ text: '線を引いて消す', attack: 15 }, { text: '黒く塗りつぶす', attack: 5, times: 2, knot: 1 }, { text: '頁をめくる', attack: 6, block: 10 }] } },
  });

  Object.assign(D.FOUND, {
    ink: ['インク壺が、割れている。中身は、底まで黒い氷だ。', 'すぐ横で、暖炉が赤々と燃えているのに。'],
    wet: ['棚の本は、どれも乾いている。窓ぎわの一列をのぞいて。', '指で押すと、頁のあいだから水がしみ出した。雪の匂いがする。'],
    thimble: ['窓枠の内側に、小さな光るものがある。銀の指ぬきだ。', 'ベルタは、針を持たない人だった。'],
    tracks: ['影が消えると、割れた闇の向こうに、書庫の窓の下が見えた。', '半分雪に埋もれた足あとが、行って、戻っている。……それが、二度。'],
    diary: ['影の消えた床に、小さな手帳が落ちていた。ベルタの字だ。', '『十時、今夜もあの子に眠らせてもらう』。どの日にも、同じ一行がある。'],
    hearth: ['影がほどけると、書庫の暖炉が見えた。火は、まだ赤い。', 'けれど、焦げた薪は一本だけ。一晩じゅう燃えていたのなら、灰の山があるはずだ。'],
  });

  const MAP = [
    [{ type: 'look', card: 'ink', label: '書庫：ベルタの机' }, { type: 'look', card: 'wet', label: '書庫：窓ぎわの本' }],
    [{ type: 'battle', shadow: 'vigil', label: '反省室：眠れぬ目' }, { type: 'battle', shadow: 'scribe', label: '書庫の奥：名を消す手' }],
    [{ type: 'talk', card: 'warmth', label: 'イルゼと話す' }, { type: 'talk', card: 'nosleep', label: 'リーネと話す' }],
    [{ type: 'look', card: 'thimble', label: '書庫：窓枠' }, { type: 'talk', card: 'callname', label: 'ヴェラと話す' }, { type: 'rest', label: '祈りの部屋' }],
    [{ type: 'battle', shadow: 'vigil', strong: true, bg: 'bgBattleHall', label: '長い廊下：眠れぬ目' }, { type: 'battle', shadow: 'scribe', strong: true, label: '記録室：名を消す手' }],
    [{ type: 'rest', label: '祈りの部屋' }, { type: 'event', label: '片づけられた部屋' }],
    [{ type: 'trial', label: '審問' }],
  ];
  const SIDES = {
    2: { type: 'battle', shadow: 'frost', bg: 'bgBattleForest', label: '井戸のそば：凍えた灯', prize: { cards: 3, polish: 1 } },
    3: { type: 'battle', shadow: 'crave', label: '鐘楼の階段：光をねだる影', prize: { relics: 2, cards: 3 } },
    5: { type: 'battle', shadow: 'crave', strong: true, bg: 'bgBattleLava', label: '黒い扉の前：光をねだる影', prize: { relics: 3, polish: 1 } },
  };

  const EVENT = {
    title: '片づけられた部屋', bg: 'bgEmpty', picture: 'veil',
    text: ['名札は、もう外されていた。\n昨日まで、コレットの部屋だった場所だ。', '寝台も、机も、運び出されている。\n残っているのは、床に落ちた黒いヴェールだけ。', '拾いあげると、布が妙に重い。\n裏地に、細かな縫い目が走っている。'],
    choices: [
      { label: '縫い目をほどく', note: '証拠を得る。疑い+1', card: 'page', suspicion: 1, result: ['裏地のあいだから、折りたたまれた紙が出てきた。\n審問録の頁だ。いくつもの名前が並んでいる。', 'いちばん下は、コレット。\nその上の名前は、黒く塗りつぶされていた。'] },
      { label: '床板の下を探る', note: '遺物をひとつ得る。疑い+2', relic: true, suspicion: 2, result: ['ゆるんだ床板の下に、小さなものが隠されていた。', '開いたままの扉の向こうを、誰かの影が横切った。'] },
      { label: 'ヴェールをたたんで、祈る', note: '疑い-1', suspicion: -1, result: ['ヴェールをたたみ、窓辺に置いた。', '彼女のために祈る人が、ほかにいるのかは分からない。'] },
    ],
  };

  const ASKED = {
    ilse: ['「昨日の審問のこと、おぼえてる？ ……ほんとうに？ あなた、ときどき、知らない人みたいな顔をするわ」', '「また、指が光ってた。見まちがいじゃないわ。わたし、火のことなら分かるもの」'],
    vera: ['「……あんた、昨日より、髪が白くないか」', '「記録に、名前のない審問官がいた。……黒い髪の。あんた、何か知ってるんじゃないのか」'],
    rine: ['「あの……審問官さまも、眠れないんですか？ 夜、廊下を歩いているのを、見ました」', '「反省室の壁に、字が彫ってあるんです。……審問官さまの字に、そっくりなんです」'],
  };

  const ENDINGS = {
    truth: { title: '閉めなかった窓', good: true },
    doubt: { title: '語られなかった夜', good: true, motion: 'doubt', tip: 'ヴェラの主張をすべて崩し、「知っていて立ち去った」と示すものを決め手に選ぶと、真実に届く。' },
    ilse: { title: '最後の火', motion: 'ilse', tip: '暖炉に火をともした人は、凍えさせたかったのだろうか。温めたかったのだろうか。' },
    rine: { title: '眠れない子', motion: 'vera', tip: '眠らせた人と、部屋を冷やした人は、同じだろうか。' },
    witch: { title: '魔女と呼ばれて', tip: '魔法と、的外れな証拠は疑いを招く。「沈黙」で下げられる。' },
  };

  D.NIGHTS[2] = {
    GIRLS, MAP, SIDES, EVENT, ASKED, ENDINGS,
    STARTER: D.STARTER.concat('keyhole'),
    REWARDS: D.REWARDS.filter(id => !['breath', 'embers', 'stoke'].includes(id)).concat('callname', 'lullaby', 'drift'),
    RELIC_TEXT: { start: ['小箱は、また机の上に置かれていた。', '昨夜の遺物のうち、手もとに残せるのは、ひとつだけ。'], won: D.RELIC_TEXT.won },
    TRUE_PROOFS: ['tracks', 't_wake', 't_late'], CULPRIT: 'vera',
  };
  Object.assign(D.PEOPLE, { rine: GIRLS.rine });
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
