// 物語・カード・数値はすべてこのファイルにある。文章や強さを変えたいときはここだけ直せばよい。
(function (root) {
  const RULES = {
    heart: 32,          // 心（影との戦いの体力）
    faintHeart: 12,     // 心が折れたあとに残る心
    faintSuspicion: 2,  // 心が折れたときに増える疑い
    restHeart: 12, restSuspicion: -2,
    proofBlock: 5,      // 影との戦いで、証拠カードが与える守り
    turns: 8,           // 審問のターン数
    energy: 3,          // 1ターンに使える集中
    handSize: 5, handMax: 10,
    doubtful: 5,        // 「疑いが深いなら」のカードが強くなる疑い
    maxSuspicion: 10,   // ここまで疑われると、自分が魔女にされる
    hitDamage: 9,       // 矛盾を突いた証拠
    missDamage: 2,      // 的外れな証拠
    missSuspicion: 1,
    askAt: [4, 7],      // 審問で、あなたが逆に問われる疑い
    doubleSuspicion: -2, // 証拠を重ねて崩したときの疑い
    bondGuard: 2,       // 昼の会話で親しくなった子は守りが下がり、傷つけた子は上がる
    midnight: 5,        // このターンから、少女の反応が1ずつ強くなる
  };

  // assets の画像の名前（拡張子なし）。.png を先に探し、無ければ .webp、どちらも無ければ仮の絵を出す。
  const ART = {
    ilse: { calm: 'assets/ilse_calm', shaken: 'assets/ilse_shaken', smile: 'assets/ilse_smile', sad: 'assets/ilse_sad' },
    vera: { calm: 'assets/vera_calm', shaken: 'assets/vera_shaken', smile: 'assets/vera_smile', sad: 'assets/vera_sad' },
    colette: { calm: 'assets/colette_calm', shaken: 'assets/colette_shaken', smile: 'assets/colette_smile', sad: 'assets/colette_sad' },
    player: 'assets/player',
    past: 'assets/past',   // 主人公が忘れた、昔の自分
    ember: 'assets/shadow_ember',
    web: 'assets/shadow_web',
    crave: 'assets/shadow_crave',   // 無ければ、SHADOWS の look の絵を色ちがいで使う
    frost: 'assets/shadow_frost',
    bgDay: 'assets/bg_abbey',
    bgMap: 'assets/bg_map',     // 地図の絵。無ければ bgDay を使う
    bgBattle: 'assets/bg_battle',
    // 戦う場所の背景。MAP と SIDES の戦いに bg: で書く。書かなければ bgBattle
    bgBattleHall: 'assets/bg_battle_hall',
    bgBattleForest: 'assets/bg_battle_forest',
    bgBattleLava: 'assets/bg_battle_lava',
    bgTrial: 'assets/bg_trial',
    // 会話の場所。無ければ、上の背景で代用する（art.js の INSTEAD）
    bgHall: 'assets/bg_hall',
    bgChapel: 'assets/bg_chapel',
    bgRoom: 'assets/bg_room',
  };

  const GIRLS = {
    ilse: {
      name: 'イルゼ', magic: '灯の魔法', about: '火はともせる。けれど、自分の恐怖は消せない。',
      quirk: { type: 'proud', n: 3, name: '強がり', text: '崩しきれないままターンを終えると、守りが3戻る。一気に崩す。' },
      claims: [
        { text: '食堂の暖炉は、夜どおし燃えていたわ。わたしがずっと起きて、見ていたもの。', guard: 10, weak: ['ash'],
          hint: '火の番を「一度も」離れなかったと言いたいらしい。暖炉そのものは、何と言っている？', gain: 't_sleep' },
        { text: 'でも、コレットは食堂にいたはずよ。外になんて、出ていないと思う。', guard: 10, weak: ['shoes', 't_sleep'],
          hint: '「はず」と言った。眠っていた人に、それが分かるだろうか。' },
      ],
      reactions: [{ type: 'suspicion', n: 1, text: '声を荒げる' }, { type: 'guard', n: 3, text: '口をつぐむ' }],
    },
    vera: {
      name: 'ヴェラ', magic: '糸の魔法', about: '糸は操れる。けれど、人とのつながりは思いどおりにならない。',
      quirk: { type: 'rushed', name: '急かすと黙る', text: '同じターンの2枚目からは、崩す量が半分。1枚ずつ、待つ。' },
      claims: [
        { text: '昨夜は部屋で縫い物をしていた。鐘楼には、行っていない。', guard: 10, weak: ['thread'],
          hint: '指先をしきりに隠している。彼女の持ち物が、行ってはいない場所に残っていないか。' },
        { text: '生きていたのかもしれない。わたしが、逃げたりしなければ……。', guard: 10, weak: ['snow', 'candle'],
          hint: '自分を責めている。アガーテがいつ倒れたか分かれば、彼女は救われる。', gain: 't_cold' },
      ],
      reactions: [{ type: 'guard', n: 3, text: '目をそらす' }, { type: 'suspicion', n: 1, text: 'にらみ返す' }],
    },
    colette: {
      name: 'コレット', magic: '声の魔法', about: '誰の声でも真似られる。けれど、自分の言葉は信じてもらえない。',
      quirk: { type: 'pitied', n: 1, name: 'かばわれる子', text: '証拠・証言なしで崩すと、疑い+1（1ターンに1度）。' },
      claims: [
        { text: '真夜中に、アガーテさまの祈りが聞こえました。あのときは、まだ生きていらしたんです。', guard: 12, weak: ['snow', 'candle', 't_cold'],
          hint: '「真夜中まで生きていた」ことに、こだわっている。本当の時刻を示すものは？' },
        { text: '疑うのですか？ わたしは声を真似るだけ。いない場所に声を残すなんて、できません。', guard: 12, weak: ['bell', 'shell', 'prayer'],
          hint: '魔法の「限界」を語っている。声が、物の中に残っていたことはないか。' },
        { text: '……それでも、わたしはイルゼとずっと一緒でした。ひとりの時間なんて、ありません。', guard: 12, weak: ['t_sleep', 'shoes'],
          hint: '最後の支えは、イルゼの証言だけ。', gain: 't_confess' },
      ],
      reactions: [{ type: 'suspicion', n: 2, text: '涙で訴える' }, { type: 'guard', n: 3, text: '静かに微笑む' }],
    },
  };

  // trial = 審問での効果、shadow = 影との戦いでの効果、up = 磨いたときに変わる分。
  // 効果の説明文は engine.js の describe が数値から作るので、数字だけ直せばよい。
  const CARDS = {
    ask:     { name: '問いかけ', kind: '問い', cost: 1, trial: { damage: 3 }, shadow: { damage: 6 }, up: { trial: { damage: 5 }, shadow: { damage: 9 } } },
    gaze:    { name: '見つめる', kind: '問い', cost: 1, trial: { damage: 1, reveal: true, draw: 1 }, shadow: { block: 5, draw: 1 }, up: { trial: { damage: 3 }, shadow: { block: 8 } } },
    silence: { name: '沈黙', kind: '問い', cost: 1, trial: { suspicion: -2 }, shadow: { block: 8 }, up: { trial: { suspicion: -3 }, shadow: { block: 12 } } },
    thaw:    { name: '雪解け', kind: '魔法', cost: 1, trial: { damage: 8, suspicion: 3 }, shadow: { damage: 14, suspicion: 1 }, up: { trial: { damage: 11 }, shadow: { damage: 19 } } },
    rewind:  { name: '砂時計', kind: '魔法', cost: 0, trial: { draw: 3, suspicion: 2 }, shadow: { draw: 3, suspicion: 1 }, up: { trial: { suspicion: 1 }, shadow: { draw: 4 } } },
    listen:  { name: '耳をすます', kind: '問い', cost: 1, trial: { damage: 5 }, shadow: { damage: 4, block: 5 }, up: { trial: { damage: 7 }, shadow: { damage: 6, block: 7 } } },

    // 影を倒すと、REWARDS の中から3枚が示される
    press:   { name: '詰問', kind: '問い', cost: 2, trial: { damage: 8 }, shadow: { damage: 15 }, up: { trial: { damage: 11 }, shadow: { damage: 20 } } },
    psalm:   { name: '祈りの言葉', kind: '問い', cost: 1, trial: { suspicion: -1, draw: 1 }, shadow: { block: 9 }, up: { trial: { suspicion: -2 }, shadow: { block: 13 } } },
    breath:  { name: '白い息', kind: '問い', cost: 0, trial: { damage: 1, draw: 1 }, shadow: { block: 3, draw: 1 }, up: { trial: { damage: 2 }, shadow: { block: 6 } } },
    embers:  { name: '残り火', kind: '記憶', cost: 1, trial: { damage: 4 }, shadow: { burn: 4 }, up: { trial: { damage: 6 }, shadow: { burn: 6 } } },
    tether:  { name: '結び目', kind: '記憶', cost: 1, trial: { damage: 2, stop: true }, shadow: { damage: 2, bind: true }, up: { trial: { damage: 4 }, shadow: { damage: 6 } } },
    flood:   { name: '雪崩', kind: '魔法', cost: 2, trial: { damage: 14, suspicion: 4 }, shadow: { damage: 24, suspicion: 2 }, up: { trial: { suspicion: 3 }, shadow: { damage: 30 } } },
    nameless:{ name: '名のない記憶', kind: '記憶', cost: 1, trial: { damage: 6 }, shadow: { damage: 10 }, up: { trial: { damage: 8 }, shadow: { damage: 14 } } },
    // 組み合わせカード。combo は、when の条件がそろったときに足される分。
    chase:   { name: '追及', kind: '問い', cost: 1, trial: { damage: 3, combo: { when: 'proof', damage: 4 } }, shadow: { damage: 5, combo: { when: 'proof', damage: 7 } }, up: { trial: { damage: 5 }, shadow: { damage: 8 } } },
    stoke:   { name: '薪をくべる', kind: '記憶', cost: 1, trial: { damage: 3, combo: { when: 'memory', damage: 5 } }, shadow: { burn: 2, kindle: true }, up: { trial: { damage: 5 }, shadow: { burn: 4 } } },
    icicle:  { name: '氷の鏡', kind: '記憶', cost: 1, trial: { damage: 3, combo: { when: 'doubt', damage: 6 } }, shadow: { fromBlock: true }, up: { trial: { damage: 5 }, shadow: { block: 4 } } },
    refrain: { name: 'くりかえす声', kind: '問い', cost: 1, trial: { perCard: 3 }, shadow: { perCard: 5 }, up: { trial: { perCard: 4 }, shadow: { perCard: 7 } } },
    tighten: { name: '糸を引く', kind: '記憶', cost: 1, trial: { damage: 3, combo: { when: 'bound', damage: 7 } }, shadow: { damage: 6, combo: { when: 'bound', damage: 12 } }, up: { trial: { damage: 5 }, shadow: { damage: 10 } } },
    snowlight: { name: '雪明かり', kind: '問い', cost: 0, trial: { damage: 1, combo: { when: 'magic', suspicion: -2 } }, shadow: { block: 3, combo: { when: 'magic', block: 4, suspicion: -1 } }, up: { trial: { damage: 3 }, shadow: { block: 6 } } },
    lie:     { name: '嘘', kind: '嘘', cost: 1, exhaust: true, text: '使うと消える。手札に残してターンを終えると、疑い+1。', trial: {}, shadow: {} },
    knot:    { name: 'もつれ', kind: '邪魔', cost: 0, unplayable: true, trial: {}, shadow: {} },

    snow:   { name: '積もった雪', kind: '証拠', cost: 1, text: '遺体に雪が積もっていた。雪は十一時に止んでいる。' },
    thread: { name: '赤い糸', kind: '証拠', cost: 1, text: '鐘楼の内側の閂に、赤い糸がからんでいた。' },
    bell:   { name: '銀の鈴', kind: '証拠', cost: 1, text: '鐘楼の床にあった。耳に当てると、かすかに祈りが聞こえる。' },
    ash:    { name: '冷えた灰', kind: '証拠', cost: 1, text: '暖炉の灰の底が冷えきっていた。火は一度、長く消えている。' },
    shoes:  { name: '濡れた靴', kind: '証拠', cost: 1, text: '布にくるんで隠されていた。内側に「コレット」の刺繍。' },
    candle: { name: '時の蝋燭', kind: '証拠', cost: 1, text: 'アガーテが持ち歩く蝋燭。十時の目盛りで、折れて消えている。' },
    shell:  { name: '歌う貝殻', kind: '証言', cost: 1, text: 'イルゼの話。「コレットがくれた貝殻から、あの子の歌が聞こえるの」' },
    prayer: { name: '同じ祈り', kind: '証言', cost: 1, text: 'コレットの話。「祈りは三度。息つぎまで、まったく同じでした」' },

    t_sleep:   { name: 'イルゼの居眠り', kind: '証言', cost: 1, text: '九時半から十一時まで、イルゼは眠っていた。' },
    t_cold:    { name: '凍った手', kind: '証言', cost: 1, text: '十一時半、アガーテの手はもう凍っていた。' },
    t_confess: { name: 'コレットの告白', kind: '証言', cost: 1, text: '十時に、鐘楼でアガーテと会っていた。' },
  };

  const STARTER = ['ask', 'ask', 'ask', 'chase', 'gaze', 'gaze', 'silence', 'thaw', 'rewind'];
  const REWARDS = ['press', 'psalm', 'breath', 'embers', 'tether', 'flood', 'chase', 'stoke', 'icicle', 'refrain', 'tighten', 'snowlight'];

  // 遺物。持っているだけで、戦いと審問の両方で働く。効果の中身は engine.js の has(...) を見る。
  const RELICS = {
    candlestick: { name: '銀の燭台', text: '戦いと審問の最初のターン、集中+1。', lore: '蝋は減っていない。誰も、これを灯したことがない。' },
    wax:     { name: '赤い封蝋', text: '戦いと審問の最初のターン、カードを2枚多く引く。', lore: '封は切られている。手紙のほうは、どこにもない。' },
    tear:    { name: '凍った涙', text: '戦いの始めに守り+8。審問の始めに疑い-1。', lore: '手のひらにのせても、とけない。' },
    flint:   { name: '火打ち石', text: '戦いの始めに、影へ残り火3。審問の始めに、全員の守り-2。', lore: '食堂の棚の奥に、隠すように置かれていた。' },
    chalice: { name: '欠けた聖杯', text: '影を倒すと心+8。主張を崩すと疑い-1。', lore: '欠けたふちに、小さな歯の跡がある。' },
    ribbon:  { name: '黒いリボン', text: '魔法を使うたび、カードを1枚引く。', lore: '結び方を、指がおぼえている。' },
    mirror:  { name: '割れた手鏡', text: '戦いと審問のたび、最初に使う魔法では疑いが増えない。', lore: 'どの角度から覗いても、顔が映らない。' },
    journal: { name: '古い審問録', text: '証拠カードの守り+2。審問で矛盾を突くと、1枚引く。', lore: '最後のページだけ、切り取られている。' },
    rosary:  { name: '千切れた数珠', text: '1ターンに3枚目のカードを使うと、戦いでは守り+4、審問では1枚引く。', lore: '珠がひとつ、足りない。' },
  };
  const RELIC_TEXT = {
    start: ['審問官に選ばれた者には、小箱がひとつ渡される。', '前の審問官の持ち物だという。持っていけるのは、ひとつだけ。'],
    won: ['影のいた場所に、何かが残っている。'],
  };

  // 影は、少女の弱さが形になったもの。倒すと evidence の中で、まだ持っていないものを落とす。
  const SHADOWS = {
    ember: { name: '消えない灯', of: 'イルゼの恐怖', hp: 50, quirk: { type: 'flare', n: 2, name: '燃えあがる恐怖', text: '傷つけずにターンを終えると、攻撃力+2' }, evidence: ['ash', 'shoes'],
      words: '「火を消したのは、わたしじゃない。わたしじゃない」',
      moves: [{ text: '燃えさかる', attack: 11 }, { text: '火の粉を散らす', attack: 4, times: 3 }, { text: '恐怖をくべる', block: 8, power: 1 }],
      rage: { text: '火が、天井まで燃えあがった。', moves: [{ text: '火柱を立てる', attack: 12 }, { text: '火の粉を散らす', attack: 3, times: 3 }, { text: '息をひそめる', block: 10 }] } },
    web: { name: 'ほどけぬ糸', of: 'ヴェラの孤独', hp: 56, quirk: { type: 'snare', n: 2, limit: 3, name: 'からみつく糸', text: '1ターンに4枚目から、カードを使うたび心-2' }, evidence: ['thread', 'shoes'],
      words: '「行かないで。ほどけないで」',
      moves: [{ text: '糸を張る', attack: 8, block: 6 }, { text: '締めあげる', attack: 14 }, { text: 'もつれさせる', attack: 7, knot: 1 }],
      rage: { text: '糸がほどけ、部屋じゅうに広がった。', moves: [{ text: '幾重にも縛る', attack: 4, times: 3, knot: 1 }, { text: '締めあげる', attack: 15 }, { text: '糸にくるまる', attack: 5, block: 10 }] } },
    // 寄り道の影。証拠は落とさない。誰の弱さだったのかは、記録に残っていない。
    crave: { name: '光をねだる影', of: '名のない渇き', look: 'web', hp: 68, quirk: { type: 'crave', n: 2, name: '光への渇き', text: '魔法でつける傷が2倍になる' }, evidence: [],
      words: '「ちょうだい。その光を、ちょうだい」',
      moves: [{ text: 'まとわりつく', attack: 9 }, { text: '光をねだる', attack: 6, power: 2 }, { text: '奪い取る', attack: 13 }],
      rage: { text: '影が、あなたの指先の光に気づいた。', moves: [{ text: '奪い取る', attack: 14 }, { text: 'まとわりつく', attack: 5, times: 2 }, { text: '光をねだる', block: 8, power: 2 }] } },
    frost: { name: '凍えた灯', of: '名のない寒さ', look: 'ember', hp: 54, quirk: { type: 'ice', limit: 12, name: '厚い氷', text: '1ターンに、カードで受ける傷は12まで' }, evidence: [],
      words: '「さむい。だれか、火を」',
      moves: [{ text: '霜を降らせる', attack: 5, times: 2 }, { text: '凍てつかせる', attack: 10, block: 5 }, { text: '氷柱を落とす', attack: 15 }] },
  };

  const FOUND = {
    snow: ['彼女の肩にも、胸の上にも、雪が積もっている。', '見張りの日誌によれば、雪は十一時に止んだ。'],
    candle: ['アガーテがいつも持っていた、時をはかる蝋燭だ。', '十時の目盛りのところで、折れて消えている。'],
    bell: ['小さな銀の鈴が落ちている。けれど、振っても鳴らない。', '耳に当てると……誰かが、祈っている。'],
    thread: ['影がほどけると、鐘楼の扉が見えた。内側から閂がかかっている。', '木のささくれに、赤い糸がからみついている。'],
    ash: ['影が燃えつきると、食堂の暖炉が見えた。', '表の薪は赤い。けれど灰の底は冷えきっている。火は一度、長く消えていた。'],
    shoes: ['影の消えた床に、布にくるまれた靴が残されていた。革が、雪の水を吸っている。', '内側に、小さな刺繍。——コレット。'],
  };

  // 列ごとに、どれかひとつを選んで進む。どの道でも、犯人の主張を崩せる証拠がそろう（tests/sim.js で確認）。
  const MAP = [
    [{ type: 'look', card: 'snow', label: '鐘楼：遺体のまわり' }, { type: 'look', card: 'candle', label: '回廊：折れた蝋燭' }],
    [{ type: 'battle', shadow: 'ember', bg: 'bgBattleHall', label: '食堂：消えない灯' }, { type: 'battle', shadow: 'web', label: '鐘楼：ほどけぬ糸' }],
    [{ type: 'talk', card: 'shell', label: 'イルゼと話す' }, { type: 'talk', card: 'prayer', label: 'コレットと話す' }],
    [{ type: 'look', card: 'bell', label: '鐘楼：床の隅' }, { type: 'talk', card: 'listen', label: 'ヴェラと話す' }, { type: 'rest', label: '祈りの部屋' }],
    [{ type: 'battle', shadow: 'ember', strong: true, bg: 'bgBattleLava', label: '食堂：消えない灯' }, { type: 'battle', shadow: 'web', strong: true, label: '回廊：ほどけぬ糸' }],
    [{ type: 'rest', label: '祈りの部屋' }, { type: 'event', label: '肖像画の間' }],
    [{ type: 'trial', label: '審問' }],
  ];
  // 寄り道。数字の列へ進む前に、寄ってもよい場所。寄らずに進むと消える。
  // prize = 勝ったときの報酬。relics と cards は選べる数、polish は磨ける枚数。
  const PRIZE = { relics: 2, cards: 3 };
  const SIDES = {
    2: { type: 'battle', shadow: 'crave', label: '地下の物置：光をねだる影', prize: { cards: 3, polish: 1 } },
    3: { type: 'battle', shadow: 'frost', bg: 'bgBattleForest', label: '中庭：凍えた灯', prize: { relics: 2, cards: 3 } },
    5: { type: 'battle', shadow: 'crave', strong: true, label: '閉ざされた書庫：光をねだる影', prize: { relics: 3, polish: 1 } },
  };
  const STRONG = { hp: 1.2, attack: 1 };   // 強い影は、体力が半分になると rage の行動に変わる

  const EVENT = {
    title: '肖像画の間', bg: 'bgBattle', picture: 'nameless',
    text: ['壁に、少女たちの肖像画が並んでいる。', '一枚だけ、顔が削られていた。残っているのは、黒い髪だけ。審問の記録にも、その子の名前はない。', 'なのに、あなたの唇は、その名前の形を知っている。'],
    choices: [
      { label: '名前を口にする', note: '「名のない記憶」を得る。疑い+1', card: 'nameless', suspicion: 1, result: ['声に出したとたん、廊下の修道女たちが、いっせいに黙った。', '手のなかに、覚えのない記憶が残っている。'] },
      { label: '額縁の裏を探る', note: '遺物をひとつ得る。疑い+2', relic: true, suspicion: 2, result: ['額縁の裏に、小さなものが隠されていた。', '廊下で足音が止まり、しばらくして、また遠ざかっていった。'] },
      { label: '黙って布をかける', note: '疑い-1', suspicion: -1, result: ['白い布をかけて、部屋を出た。', '背中に、誰かの視線を感じた。'] },
    ],
  };

  // 審問で疑いが深まると、少女があなたを問いつめる。askAt の順に2つずつ。
  const ASKED = {
    ilse: ['「ねえ。どうして、そんなに詳しいの？ あなた、昨夜はどこにいたの」', '「あなたの手、どうしてそんなに冷たいの。……わたしたちと、同じなんじゃないの？」'],
    vera: ['「……あんた、見てきたみたいに話すんだな」', '「あんたも、何か隠してる。その顔は、毎朝、鏡で見てる」'],
    colette: ['「審問官さまは、昨夜、祈りの声をお聞きになりましたか？」', '「ふしぎです。昔のあなたを知っている人が、ここには、ひとりもいないんです」'],
  };
  const ANSWERS = {
    lie: { label: '嘘をつく', note: '疑い-2。「嘘」のカードが山札にまじる', suspicion: -2 },
    honest: { label: '正直に答える', note: '疑い+1。全員の主張の守り-4', suspicion: 1, soften: 4 },
    silent: { label: '黙りとおす', note: '次の反応を止める。次のターン、集中-1', tire: 1, stop: true },
  };

  const ENDINGS = {
    truth: { title: '真実の審問', good: true },
    doubt: { title: '残された疑い', good: true, tip: 'コレットの主張をすべて崩し、声の秘密を示すものを決め手に選ぶと、真実に届く。' },
    ilse: { title: '消えた灯', tip: '嘘をついた理由と、罪を犯した理由は、同じとは限らない。' },
    vera: { title: '切れた糸', tip: '閂をかけた人と、アガーテを死なせた人は、同じだろうか。' },
    witch: { title: '魔女と呼ばれて', tip: '魔法と、的外れな証拠は疑いを招く。「沈黙」で下げられる。' },
  };

  const TRUE_PROOFS = ['bell', 'shell', 'prayer', 't_confess'];
  const CULPRIT = 'colette';

  // 夜ごとに入れかわるもの。use(n) で、D.GIRLS や D.MAP がその夜のものになる。第2夜は night2.js
  const NIGHTS = { 1: { GIRLS, STARTER, REWARDS, RELIC_TEXT, MAP, SIDES, EVENT, ASKED, ENDINGS, TRUE_PROOFS, CULPRIT } };
  const PEOPLE = Object.assign({}, GIRLS);   // 夜に関わらず、名前を引くため
  const use = n => Object.assign(api, NIGHTS[n], { NIGHT: n });

  const api = { NIGHTS, PEOPLE, use, NIGHT: 1, RULES, ART, GIRLS, CARDS, STARTER, REWARDS, RELICS, RELIC_TEXT, SHADOWS, STRONG, FOUND, MAP, SIDES, PRIZE, EVENT, ASKED, ANSWERS, ENDINGS, TRUE_PROOFS, CULPRIT };
  if (typeof module !== 'undefined') module.exports = api; else root.GameData = api;
})(typeof window !== 'undefined' ? window : globalThis);
