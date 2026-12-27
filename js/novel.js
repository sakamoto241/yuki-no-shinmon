// 会話の画面。立ち絵とセリフを1行ずつ見せ、選択肢を出す。台本は scenes.js。
(function () {
  const A = window.Art, D = window.GameData, M = window.Motion, S = window.Sound;
  const box = document.getElementById('scene'), SPEED = 32;
  const name = who => who === 'me' ? 'あなた' : who ? D.PEOPLE[who].name : '';
  let now = null, timer = null;

  // place: 場所の名前、bg: 背景（無ければ、後ろの画面が透ける）、bond: いまの親しさ、wait: 始まるまでの間
  // veil: 始まるまで後ろの画面を見せる、smash: 切り替えを急にする（Smash Cut の下で待つ）、stands: 話す前から立っている少女と表情
  function open(opt) {
    stop();
    now = Object.assign({ log: [], queue: opt.steps.slice(), girl: null }, opt);
    box.innerHTML = `<section class="scene${opt.bg ? '' : ' over'}" role="dialog" aria-modal="true" aria-label="会話">
      ${opt.bg ? `<div class="place" ${A.background(opt.bg)}></div>` : ''}<div class="stage"><div class="cast"></div></div>
      <header>${opt.place ? `<h2>${opt.place}</h2>` : ''}<nav><button type="button" class="plain" data-scene="log">記録</button><button type="button" class="plain" data-scene="skip">飛ばす</button></nav></header>
      <div class="options"></div>
      <button type="button" class="words" data-scene="next"><strong class="speaker"></strong><span class="line"></span><i class="more" aria-hidden="true">▼</i></button>
      <div class="log" hidden></div></section>`;
    if (opt.stands) { show(...opt.stands); show(null); }
    if (opt.wait && M.isOn()) {
      if (opt.smash) box.firstChild.animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1, offset: .61 }, { opacity: 1 }], { duration: opt.wait });
      else if (!opt.bg || opt.veil) box.firstChild.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: opt.wait });
      timer = setTimeout(() => { timer = null; next(); }, opt.wait);
    } else next();
    box.querySelector('.words').focus({ preventScroll: true });
  }

  const $ = q => box.querySelector(q);

  // Dolly In。少女が動揺しているあいだ、カメラがゆっくり寄る。立ち絵は大きく、背景は少しだけ動く（scale の値は css）
  function dolly(near, other) {
    const scene = box.firstChild;
    if (other) {   // 別の少女に替わったら、寄りを一度ほどいてからやり直す
      scene.classList.add('cutting');
      scene.classList.remove('near');
      void scene.offsetWidth;
      scene.classList.remove('cutting');
    }
    scene.classList.toggle('near', near);
  }

  // art は、少女の代わりに出す絵（past / picture）
  function show(girl, face, art) {
    const cast = $('.cast');
    if (art) girl = art;
    if (!girl) { cast.classList.add('quiet'); return; }
    cast.classList.remove('quiet');
    dolly(face === 'shaken', now.girl !== girl);
    const key = girl + face;
    if (cast.dataset.key === key) return;
    const other = now.girl !== girl;
    cast.dataset.key = key;
    now.girl = girl;
    cast.innerHTML = art === 'past' ? A.past() : art === 'picture' ? A.picture() : A.portrait(girl, face);
    if (!cast.firstChild) return;
    if (M.isOn()) cast.firstChild.animate(other ? [{ opacity: 0, translate: '40px 0' }, { opacity: 1, translate: '0 0' }] : [{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }], { duration: other ? 420 : 240, easing: 'ease-out' });
  }

  // 1文字ずつ出す。まだの文字も場所は取っておき、行が動かないようにする。
  function type(text) {
    const line = $('.line'), chars = [...text];
    let n = M.isOn() ? 0 : chars.length;
    const draw = () => {
      line.textContent = chars.slice(0, n).join('');
      const rest = document.createElement('span');
      rest.className = 'unsaid';
      rest.textContent = chars.slice(n).join('');
      line.append(rest);
      $('.words').classList.toggle('done', n >= chars.length);
    };
    draw();
    if (n >= chars.length) return;
    timer = setInterval(() => { n++; if (n >= chars.length) stop(); draw(); }, SPEED);
    now.finish = () => { stop(); n = chars.length; draw(); };
  }
  function stop() { clearInterval(timer); clearTimeout(timer); timer = null; }

  // 親しさで出し分ける行をほどいて、次の1つを取り出す
  function take() {
    while (now.queue.length) {
      const step = now.queue.shift();
      if (step.close) { if (now.bond > 0) return step.close; } else if (step.hurt) { if (now.bond < 0) return step.hurt; } else return step;
    }
    return null;
  }

  function next() {
    const step = take();
    if (!step) return close();
    if (step.choices) return ask(step.choices);
    if (step.bg) { scenery(step.bg); return next(); }
    say(step);
  }

  function scenery(bg) {
    const place = $('.place'), style = A.background(bg).match(/style="(.*)"/);
    if (style) place.style.cssText = style[1];
    if (M.isOn()) place.animate([{ filter: 'brightness(0)' }, { filter: 'none' }], { duration: 700, easing: 'ease-out' });
  }

  function say([who, text, face, art]) {
    show(who === 'me' ? null : who, face, art);
    $('.words').className = 'words ' + (who === 'me' ? 'mine' : who ? 'hers' : 'plainly');
    $('.speaker').textContent = name(who);
    const words = who && !text.startsWith('「') && !text.startsWith('『') && !text.startsWith('（') ? `「${text.replace(/。$/, '')}」` : text;
    now.log.push([who, words]);
    type(words);
  }

  function ask(choices) {
    now.asking = choices;
    $('.words').disabled = true;
    $('[data-scene=skip]').disabled = true;
    $('.options').innerHTML = choices.map((c, i) => `<button type="button" class="option" data-scene="choose" data-n="${i}">${c.label}${c.note ? `<small>${c.note}</small>` : ''}</button>`).join('');
    $('.option').focus({ preventScroll: true });
  }

  function choose(n) {
    const c = now.asking[n];
    now.asking = null;
    $('.options').innerHTML = '';
    $('.words').disabled = false;
    $('[data-scene=skip]').disabled = false;
    now.log.push(['me', c.label.startsWith('（') ? c.label : c.note ? `（${c.label}）` : `「${c.label}」`]);
    // onChoose は、続きの行を返してもよい
    const more = now.onChoose && now.onChoose(c, n);
    now.queue.unshift(...(c.steps || []), ...(more || []));
    S.se('card');
    next();
    if (now) $('.words').focus({ preventScroll: true });
  }

  // 次の選択肢か、終わりまで飛ばす。飛ばした行も記録には残す。
  function skip() {
    stop();
    let last = null;
    for (let step = take(); step; step = take()) {
      if (step.choices) {
        // 選ぶ手がかりになるよう、直前の行は見せる
        if (last) { now.log.pop(); say(last); if (timer) now.finish(); }
        return ask(step.choices);
      }
      if (step.bg) { scenery(step.bg); continue; }
      now.log.push([step[0], step[1]]);
      last = step;
    }
    close();
  }

  function toggleLog() {
    const log = $('.log');
    log.hidden = !log.hidden;
    $('[data-scene=log]').textContent = log.hidden ? '記録' : '閉じる';
    if (log.hidden) return;
    log.innerHTML = now.log.map(([who, text]) => `<p>${who ? `<b>${name(who)}</b>` : ''}<span>${text}</span></p>`).join('');
    log.scrollTop = log.scrollHeight;
  }

  function close() {
    stop();
    const done = now.onDone;
    now = null;
    box.innerHTML = '';
    if (done) done();
  }

  // Parallax。マウスの動きに合わせて、近い立ち絵は大きく、遠い背景は小さく動く（量は css）
  document.addEventListener('pointermove', ev => {
    if (!now || !M.isOn() || ev.pointerType !== 'mouse') return;
    box.style.setProperty('--px', (ev.clientX / innerWidth * 2 - 1).toFixed(3));
    box.style.setProperty('--py', (ev.clientY / innerHeight * 2 - 1).toFixed(3));
  });

  document.addEventListener('click', ev => {
    const b = now && ev.target.closest('[data-scene]');
    if (!b || b.disabled) return;
    const act = b.dataset.scene;
    // 進めたら、残っているカットインは片づける（始まる前の間に押したときは残す）
    const cut = document.querySelector('.cut');
    if (cut && (act !== 'next' || !timer || now.finish)) cut.remove();
    if (act === 'log') toggleLog();
    else if (act === 'skip') skip();
    else if (act === 'choose') choose(Number(b.dataset.n));
    else if (!$('.log').hidden) toggleLog();
    else if (timer) { if (now.finish) now.finish(); }
    else next();
  });
  document.addEventListener('keydown', ev => { if (now && ev.key === 'Escape' && !$('.log').hidden) toggleLog(); });

  window.Novel = { open, isOpen: () => !!now };
})();
