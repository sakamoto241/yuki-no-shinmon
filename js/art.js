// 仮の絵（SVG）。assets に本番の画像があれば、そちらを使う。
(function () {
  const ART = window.GameData.ART;
  const loaded = {};
  const FRAME = 'assets/card_frame', BACK = 'assets/card_back';
  const CUTS = ['ilse', 'vera', 'colette', 'rine', 'magic', 'witch', 'door'];

  const BADGES = ['look', 'battle', 'talk', 'rest', 'event', 'trial'], APP_ICON = 'assets/icon_app';

  function load(onReady) {
    const paths = Object.values(ART).flatMap(v => typeof v === 'string' ? [v] : Object.values(v))
      .concat(Object.keys(window.GameData.CARDS).map(id => 'assets/card_' + id), Object.keys(window.GameData.RELICS).map(id => 'assets/relic_' + id), CUTS.map(id => 'assets/cut_' + id), BADGES.map(id => 'assets/icon_' + id), APP_ICON, FRAME, BACK);
    paths.forEach(path => {
      const attempt = ([ext, ...rest]) => {
        const img = new Image();
        img.onload = () => { loaded[path] = path + ext;
          if (path === FRAME) {
            document.body.classList.add('framed');
            document.body.style.setProperty('--frame', `url('${new URL(path + ext, location.href)}')`);
          }
          if (path === APP_ICON) document.querySelector('link[rel=icon]').href = path + ext;
          onReady(); };
        img.onerror = () => { if (rest.length) attempt(rest); };
        img.src = path + ext;
      };
      attempt(['.webp', '.png']);
    });
  }

  const LOOK = {
    ilse: { hair: '#8e4a35', back: 'M92 128 Q84 260 104 300 L196 300 Q216 260 208 128Z', mark: '<path d="M150 318q-15 18-6 32 2-8 7-11 0 10 6 14 12-14-7-35z"/>' },
    vera: { hair: '#30333f', back: 'M94 126 Q86 180 100 206 L200 206 Q214 180 206 126Z', mark: '<path d="M138 324h24M138 350h24M142 324v26M158 324v26M142 331l16 5M142 338l16 5" fill="none"/>' },
    colette: { hair: '#c9b78f', back: 'M90 128 Q66 270 78 350 L222 350 Q234 270 210 128Z', mark: '<path d="M138 346q3-24 12-24t12 24zM150 322v-7M146 351h8"/>' },
  };

  // face は表情の名前。true / false でも呼べる（動揺しているか）。絵が無い表情は、近いもので代用する。
  function portrait(id, face) {
    if (typeof face !== 'string') face = face ? 'shaken' : 'calm';
    const path = loaded[ART[id][face]] ? ART[id][face] : ART[id][face === 'sad' || face === 'shaken' ? 'shaken' : 'calm'], shaken = path === ART[id].shaken;
    if (loaded[path]) return `<img class="figure" src="${loaded[path]}" alt="">`;
    // まだ絵の無い少女は、顔の見えない影で出す
    if (!LOOK[id] && loaded[ART.colette.calm]) return `<img class="figure unseen" src="${loaded[ART.colette.calm]}" alt="">`;
    const look = LOOK[id] || LOOK.colette;
    const eyes = shaken
      ? '<ellipse cx="132" cy="142" rx="6" ry="8" fill="#eee5d6"/><ellipse cx="168" cy="142" rx="6" ry="8" fill="#eee5d6"/><circle cx="132" cy="143" r="2.6" fill="#7d1f2c"/><circle cx="168" cy="143" r="2.6" fill="#7d1f2c"/><path d="M144 170q6-6 12 0" fill="none" stroke="#6d3a35" stroke-width="2"/>'
      : '<path d="M124 143q8 6 16 0M160 143q8 6 16 0" fill="none" stroke="#2a1c1f" stroke-width="3"/><path d="M144 168h12" stroke="#6d3a35" stroke-width="2"/>';
    return `<svg class="figure" viewBox="0 0 300 420" aria-hidden="true">
      <path d="${look.back}" fill="${look.hair}"/>
      <path d="M40 420Q52 262 122 226L178 226Q248 262 260 420Z" fill="#191419" stroke="#6b5a35" stroke-width="1.5"/>
      <path d="M116 228L150 292L184 228L172 214H128Z" fill="#5e1722" stroke="#a88d52" stroke-width="1.5"/>
      <rect x="138" y="190" width="24" height="34" fill="#c9b4a5"/>
      <ellipse cx="150" cy="142" rx="42" ry="54" fill="#dccabb"/>
      <path d="M104 142Q100 78 150 76Q200 78 196 142Q186 108 164 98Q142 118 110 120Z" fill="${look.hair}"/>
      <path d="M96 150Q80 54 150 48Q220 54 204 150Q206 86 150 78Q94 86 96 150Z" fill="#120f13" stroke="#a88d52" stroke-width="1.5"/>
      ${eyes}
      <g fill="#a88d52" stroke="#a88d52" stroke-width="2">${look.mark}</g>
    </svg>`;
  }

  const BODIES = {
    player: `<path d="M70 420Q78 210 128 176L176 176Q228 220 236 420Z" fill="#191419" stroke="#a88d52" stroke-width="2"/>
      <path d="M176 210Q226 226 248 262" stroke="#191419" stroke-width="24" stroke-linecap="round" fill="none"/>
      <circle cx="256" cy="264" r="26" fill="#9fc6dc" opacity=".18"/><circle cx="256" cy="264" r="8" fill="#cfe6f2"/>
      <path d="M112 196Q92 84 154 78Q212 82 196 196Q154 214 112 196Z" fill="#c8cbd3"/><path d="M130 100Q118 150 126 196M156 92Q150 150 156 202M180 104Q188 150 182 196" stroke="#979ba8" stroke-width="2" fill="none"/>`,
    ember: `<path d="M52 420Q30 230 96 150Q150 70 204 150Q270 230 248 420Q224 384 204 420Q178 380 150 420Q124 380 100 420Q78 384 52 420Z" fill="#1d1216" stroke="#cf4358" stroke-width="2"/>
      <path d="M150 380Q78 320 118 244Q124 280 142 272Q128 216 166 180Q160 232 186 254Q194 240 190 226Q234 316 150 380Z" fill="#a52f40"/><path d="M150 366Q112 326 140 284Q146 304 158 290Q184 330 150 366Z" fill="#dba54b"/>
      <rect x="142" y="112" width="16" height="50" fill="#dccabb"/><path d="M150 108Q136 90 150 66Q164 90 150 108Z" fill="#f0c766"/>`,
    web: `<path d="M150 60Q104 74 118 130Q86 170 100 260Q92 350 78 420M150 60Q196 74 182 130Q214 170 200 260Q208 350 222 420M118 130Q150 160 182 130M100 200Q150 240 200 200M98 270Q150 310 202 270M90 340Q150 380 210 340M118 90L190 240L100 320L206 400M182 90L106 230L204 330L92 400" stroke="#a52f40" stroke-width="5" fill="none"/>
      <path d="M150 62Q108 78 122 130Q92 180 106 270Q96 350 90 420H210Q204 350 194 270Q208 180 178 130Q192 78 150 62Z" fill="#1d1216" opacity=".72"/>
      <path d="M106 180Q40 200 34 290M194 180Q256 210 262 300M34 290v90M42 280v110M26 284v70M262 300v80M254 292v104" stroke="#cf4358" stroke-width="3" fill="none"/>`,
  };
  function body(id) {
    // 専用の絵が無い影は、look の影を色ちがいで出す
    const foe = window.GameData.SHADOWS[id], tint = !loaded[ART[id]] && foe && foe.look, from = tint || id;
    const cls = 'body is-' + id + (tint ? ' tint-' + id : '');
    return loaded[ART[from]] ? `<img class="${cls}" src="${loaded[ART[from]]}" alt="">` : `<svg class="${cls}" viewBox="0 0 300 420" aria-hidden="true">${BODIES[from]}</svg>`;
  }

  const past = () => loaded[ART.past] ? `<img class="past" src="${loaded[ART.past]}" alt="">` : '';

  const ICONS = {
    press: 'M12 52L44 20M38 12l14 14M44 20l6-6M12 52l12-4-8-8z', psalm: 'M12 14q12-4 20 4 8-8 20-4v36q-12-4-20 4-8-8-20-4zM32 18v36',
    breath: 'M10 24h30q8 0 8-7t-8-6M10 34h40M10 44h26q8 0 8 6t-8 5', embers: 'M32 10q-4 14-12 20-6 14 12 24 18-10 12-24-4 4-6 8 2-16-6-28z',
    tether: 'M10 40q14-24 26-10t-8 12-4-20 30 2M46 24l10-2', flood: 'M8 50L26 18l10 14 6-8 14 26zM20 30l6 4 5-6', nameless: 'M18 10h28v44H18zM26 26q6-10 12 0t0 12-12 0 0-12M22 22l20 20', knot: 'M14 18q36 4 36 28M50 18Q14 22 14 46M14 32h36',
    look: 'M28 12a16 16 0 1 0 .1 0M40 40l12 12', battle: 'M14 12l32 36M50 12L18 48M12 42l12 12M52 42L40 54', talk: 'M10 14h44v28H30L18 52V42h-8zM20 24h24M20 32h16', rest: 'M26 26h12v28H26zM32 26v-5M32 20q-5-5 0-11 5 6 0 11', event: 'M14 10h36v44H14zM20 16h24v32H20zM26 42q6-10 12 0M32 24a5 5 0 1 0 .1 0', trial: 'M32 10v42M20 52h24M12 20h40M12 20l-6 16h12zM52 20l-6 16h12z',
    ask: 'M20 24q0-10 12-10t12 10-12 12v6M32 49v2', listen: 'M22 30q0-16 12-16t12 14c0 10-10 10-10 18s-10 8-10 0M28 30q0-9 6-9t6 8',
    gaze: 'M10 32q22-22 44 0-22 22-44 0zM32 25a7 7 0 1 0 .1 0', silence: 'M32 10v12M32 42v12M20 32h24M14 20l6 5M50 20l-6 5',
    thaw: 'M32 10q-16 22-16 30a16 14 0 0 0 32 0q0-8-16-30zM25 42q2 6 8 6', rewind: 'M20 10h24M20 54h24M22 10q0 14 10 22-10 8-10 22M42 10q0 14-10 22 10 8 10 22',
    snow: 'M32 10v44M13 21l38 22M51 21L13 43M27 14l5 5 5-5M27 50l5-5 5 5', thread: 'M22 12h20M22 52h20M25 12v40M39 12v40M25 22l14 5M25 30l14 5M25 38l14 5M39 43q14 0 12 9',
    bell: 'M16 44q5-4 5-16 0-12 11-12t11 12q0 12 5 16zM32 16v-6M28 50h8', ash: 'M10 50q8-16 22-16t22 16zM24 28q-4-6 0-12M34 26q-4-7 0-14M43 29q-3-5 0-9',
    shoes: 'M16 14v24q0 8 8 8h26q0-10-14-12l-6-6V14zM16 51h34', candle: 'M26 26h12v28H26zM32 26v-5M32 20q-5-5 0-11 5 6 0 11M26 36h5M26 44h5',
    shell: 'M32 52Q8 40 12 26 18 12 32 12t20 14Q56 40 32 52zM32 52V12M32 52L20 17M32 52l12-35', prayer: 'M31 12L18 38v14h13zM33 12l13 26v14H33z',
    t_sleep: 'M40 12a20 20 0 1 0 12 30 18 18 0 0 1-12-30z', t_cold: 'M22 54V30M22 34V18M28 32V13M34 32V12M40 34V17M40 30l8-5M22 54h16q8-8 10-29', t_confess: 'M32 52Q8 36 12 22t20-2q16-12 20 2T32 52zM34 20l-6 12 8 4-5 10',
  };
  Object.assign(ICONS, {
    callname: 'M12 14h40v28H34L24 52V42H12zM20 24h24M20 32h10', lullaby: 'M40 10a20 20 0 1 0 12 30 18 18 0 0 1-12-30zM14 12h10l-10 10h10M46 14h7l-7 7h7', keyhole: 'M32 14a10 10 0 0 1 5 19l5 19H22l5-19a10 10 0 0 1 5-19z', drift: 'M6 46q12-16 24-4 10-18 28 4zM14 18v8M10 22h8M34 10v8M30 14h8M50 20v8M46 24h8',
    ink: 'M20 26h24l6 24q0 6-6 6H20q-6 0-6-6zM26 26v-8h12v8M32 30l-5 10 8 4-5 12', wet: 'M12 14q12-4 20 4 8-8 20-4v30q-12-4-20 4-8-8-20-4zM22 54q-4 5 0 6 4-1 0-6M42 54q-4 5 0 6 4-1 0-6', hearth: 'M8 54V14h48v40M18 54V28q14-12 28 0v26M22 48h20M32 44q-6-7 0-13 6 6 0 13', tracks: 'M20 12q7 0 6 9t-5 9-6-9 5-9M19 33q5 0 4 5t-6 3M44 30q7 0 6 9t-5 9-6-9 5-9M43 51q5 0 4 5t-6 3', thimble: 'M20 50l4-32q8-8 16 0l4 32zM18 50h28M28 24h1M34 24h1M27 32h1M35 32h1M31 28h1M31 38h1', diary: 'M16 10h32v44H16zM22 10v44M28 20h14M28 28h14M28 36h8', page: 'M18 8h22l8 8v40H18zM24 22h16M24 30h16M24 38h16M22 46h20v5H22z', warmth: 'M10 32q22-22 44 0-22 22-44 0zM32 22q-9 10 0 19 9-9 0-19', nosleep: 'M8 28q24 18 48 0M14 36l-4 6M26 41l-2 8M38 41l2 8M50 36l4 6M42 8a8 8 0 1 0 6 12 8 8 0 0 1-6-12',
    t_keyhole: 'M32 10a12 12 0 0 1 6 22l6 22H20l6-22a12 12 0 0 1 6-22zM32 18q-5 6 0 10 5-4 0-10', t_lull: 'M32 10a22 22 0 1 0 .1 0M32 18v14l-10 8', t_wake: 'M12 46V26h40v20M12 40h40M20 26v-6h10v6M44 8v8M52 12l-5 5', t_late: 'M12 10h40v44H12zM32 10v44M12 32h40M40 18l6 6M40 40l6 6',
    lie: 'M12 24q20-12 40 0 0 28-20 30-20-2-20-30zM20 32q5-4 9 0M35 32q4-4 9 0M24 44q8-6 16 0M46 12l-6 8',
    chase: 'M10 46l16-14-6-6 24-14M34 10l12 2-4 12M10 56h22M40 56h14', stoke: 'M32 8q-3 10-9 15-4 11 9 17 13-6 9-17-3 3-5 6 2-11-4-21zM12 44l40 12M52 44L12 56',
    icicle: 'M32 8l16 14v20L32 56 16 42V22zM32 8v48M16 22l32 20M48 22L16 42', refrain: 'M20 32a4 4 0 1 0 .1 0M28 24q8 10 0 20M36 18q14 16 0 32M44 12q20 22 0 44',
    tighten: 'M8 32h14M42 32h14M22 32q10-18 20 0M22 32q10 18 20 0M14 26l-6 6 6 6M50 26l6 6-6 6', snowlight: 'M26 30h12v24H26zM32 30v-5M32 24q-4-4 0-9 4 5 0 9M12 16v8M8 20h8M52 16v8M48 20h8M14 40v6M11 43h6M50 40v6M47 43h6',
    candlestick: 'M28 20h8v18h-8zM32 20v-4M32 15q-4-4 0-8 4 4 0 8M18 38h28l-5 6H23zM32 44v8M20 54h24', wax: 'M32 14a18 18 0 1 0 .1 0M32 22a10 10 0 1 0 .1 0M26 36l12-8M26 28l12 8',
    tear: 'M32 8q-16 24-16 32a16 15 0 0 0 32 0q0-8-16-32zM24 40l8-10 8 10-8 8z', flint: 'M12 40l10-18 16 2 6 14-14 12zM22 22l8 16M44 12l4 8M54 16l-6 6M56 28l-8-2',
    chalice: 'M18 10h12l3 6 4-6h9q2 22-14 24-16-2-14-24zM32 34v14M20 54h24M32 48l-10 6M32 48l10 6', ribbon: 'M32 26q-20-18-22-2 0 14 22 4 22 10 22-4-2-16-22 2zM30 30L18 54M34 30l12 24',
    mirror: 'M32 8a16 18 0 1 0 .1 0M28 44h8v14h-8zM32 9l-4 14 8 6-6 14', journal: 'M14 12h30q6 0 6 6v36H20q-6 0-6-6zM14 48q0-6 6-6h30M24 20h16M24 28h10',
    rosary: 'M32 10a4 4 0 1 0 .1 0M20 15a4 4 0 1 0 .1 0M44 15a4 4 0 1 0 .1 0M14 27a4 4 0 1 0 .1 0M50 27a4 4 0 1 0 .1 0M20 38a4 4 0 1 0 .1 0M32 42v14M26 48h12',
  });
  const relic = id => loaded['assets/relic_' + id] ? `<img src="${loaded['assets/relic_' + id]}" alt="">` : icon(id);
  // カードの挿絵。画像が無ければ線の絵を出す。
  const cardArt = id => loaded['assets/card_' + id] ? `<img class="card-art" src="${loaded['assets/card_' + id]}" alt="">` : icon(id);
  // 出来事の場面の絵。無ければ、絵なしで進む
  const picture = () => window.GameData.EVENT.picture === 'nameless' ? cardArt('nameless') : loaded[ART.veil] ? `<img class="card-art" src="${loaded[ART.veil]}" alt="">` : loaded[ART.bgEmpty] ? `<img class="card-art veil" src="${loaded[ART.bgEmpty]}" alt="">` : '';
  const cardBack = () => loaded[BACK] ? `<img class="pile" src="${loaded[BACK]}" alt="">` : '';
  // カットイン。専用の画像が無い少女は「動揺」の立ち絵で代用する。
  // 平静なまま崩れる主張では、平静の顔を使う。
  // コレットの専用の絵は、もともと静かな顔なので、そのまま使う。
  const cutIn = (id, face) => (face === 'calm' && id !== 'colette' && ART[id] && loaded[ART[id].calm]) || loaded['assets/cut_' + id] || (ART[id] && loaded[ART[id].shaken]) || (ART[id] && !LOOK[id] && loaded[ART.colette.shaken]) || null;
  // まだ絵の無い少女のカットインは、影にする
  const isUnseen = id => !!ART[id] && !LOOK[id] && !loaded[ART[id].shaken] && !loaded['assets/cut_' + id];
  const icon = id => `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;
  // 地図の目印の小さな印。画像があれば使う
  const badge = type => loaded['assets/icon_' + type] ? `<img src="${loaded['assets/icon_' + type]}" alt="">` : icon(type);
  // 文字を読めるように、場面ごとに背景を暗くする
  const SHADE = {
    talk: 'linear-gradient(#0c0a0d59,#0c0a0d1a 30%,#0c0a0d40 65%,#0c0a0db3)',
    bgDay: 'linear-gradient(#0c0a0d99,#0c0a0d99)',
    bgMap: 'linear-gradient(#0c0a0dd9,#0c0a0d73 18%,#0c0a0d73 78%,#0c0a0dd9)',
    bgBattle: 'linear-gradient(#0c0a0d66,#0c0a0d26 30%,#0c0a0d26 70%,#0c0a0dd9 88%)',
    bgTrial: 'linear-gradient(#0c0a0d73,#0c0a0dbf 55%)',
  };
  const INSTEAD = { bgMap: 'bgDay', bgHall: 'bgBattle', bgChapel: 'bgTrial', bgRoom: 'bgBattle', bgLibrary: 'bgBattle', bgCell: 'bgTrial', bgEmpty: 'bgBattle', bgBattleHall: 'bgBattle', bgBattleForest: 'bgBattle', bgBattleLava: 'bgBattle' };
  // dark：文字を真ん中に置く画面では、もっと暗くする
  const background = (key, dark) => {
    const src = loaded[ART[key]] || loaded[ART[INSTEAD[key]]];
    return src ? `style="background-image:${dark ? SHADE.bgTrial : SHADE[key] || (key.startsWith('bgBattle') ? SHADE.bgBattle : SHADE.talk)},url('${src}')"` : '';
  };
  // 地図の目印に入れる絵。何が見つかるかは、着くまで分からない絵にする。
  const FACES = { shell: 'ilse', prayer: 'colette', listen: 'vera', warmth: 'ilse', nosleep: 'rine', callname: 'vera' };
  function spot(node) {
    const look = node.type === 'battle' && !loaded[ART[node.shadow]] && window.GameData.SHADOWS[node.shadow].look;
    const [path, cls] = look ? [ART[look], 'shadow tint-' + node.shadow] : node.type === 'battle' ? [ART[node.shadow], 'shadow is-' + node.shadow]
      : node.type === 'talk' ? [loaded[ART[FACES[node.card]].calm] ? ART[FACES[node.card]].calm : ART.colette.calm, loaded[ART[FACES[node.card]].calm] ? 'face' : 'face unseen']
      : node.type === 'event' ? [window.GameData.EVENT.picture === 'nameless' ? 'assets/card_nameless' : loaded[ART.veil] ? ART.veil : loaded[ART.bgEmpty] ? ART.bgEmpty : ART.bgBattle, 'wide']
      : node.label.startsWith('書庫') && loaded[ART.bgLibrary] ? [ART.bgLibrary, 'wide']
      : node.type === 'trial' ? ['assets/card_ask', 'wide']
      : node.type === 'rest' ? (loaded[ART.bgChapel] ? [ART.bgChapel, 'altar'] : [ART.bgTrial, 'candles'])
      : node.label.startsWith('鐘楼') ? [ART.bgDay, 'tower'] : [ART.bgBattle, 'wide'];
    return loaded[path] ? `<img class="${cls}" src="${loaded[path]}" alt="">` : icon(node.type);
  }

  window.Art = { load, portrait, body, past, icon, badge, cardArt, cardBack, cutIn, isUnseen, picture, background, spot, relic };
})();
