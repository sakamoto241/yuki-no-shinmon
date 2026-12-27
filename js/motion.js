// 動き。カードが飛ぶ・影が踏み込む・雪が降る・扉が開く、など見た目だけを受け持つ。
// 「動き：なし」のときは、どの関数も何もせずにすぐ終わる。
(function () {
  const KEY = 'yuki-no-shinmon-motion';
  let on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* 保存できなくても動く */ }
  const mark = () => document.body.classList.toggle('still', !on);

  const run = (el, frames, opt) => el && on ? el.animate(frames, opt).finished.catch(() => {}) : Promise.resolve();
  const wait = ms => new Promise(r => setTimeout(r, on ? ms : 0));
  const middle = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };

  // ---- 雪・火の粉・飛び散るかけら ----
  const canvas = document.getElementById('air'), g = canvas.getContext('2d');
  const AIR = {
    snow: { color: '235,242,250', size: [1, 3.2], fall: [35, 95], drift: 26, alpha: .75 },
    ember: { color: '255,140,60', size: [1, 2.6], fall: [-70, -25], drift: 30, alpha: .85 },
    dust: { color: '225,200,160', size: [.8, 1.8], fall: [-9, 9], drift: 10, alpha: .45 },
  };
  let air = null, count = 0, motes = [], sparks = [], last = 0, frame = 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const mote = anywhere => {
    const k = AIR[air], v = rand(...k.fall);
    return { x: rand(0, innerWidth), y: anywhere ? rand(0, innerHeight) : v > 0 ? -5 : innerHeight + 5, v, r: rand(...k.size), p: rand(0, 6.3), a: rand(.3, 1) * k.alpha };
  };
  function fit() { canvas.width = innerWidth; canvas.height = innerHeight; }
  function draw(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (air) {
      const k = AIR[air];
      while (motes.length < count) motes.push(mote(true));
      motes.length = Math.min(motes.length, count);
      motes.forEach((m, i) => {
        m.p += dt; m.y += m.v * dt; m.x += Math.sin(m.p) * k.drift * dt;
        if (m.y > innerHeight + 8 || m.y < -8) motes[i] = mote(false);
        g.fillStyle = `rgba(${k.color},${m.a})`;
        g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.3); g.fill();
      });
    }
    sparks = sparks.filter(p => (p.t += dt) < p.life);
    for (const p of sparks) {
      p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.color;
      g.beginPath(); g.moveTo(0, -p.r); g.lineTo(p.r * .5, p.r); g.lineTo(-p.r * .6, p.r * .5); g.fill(); g.restore();
    }
    frame = on && (air || sparks.length) ? requestAnimationFrame(draw) : 0;
    if (!frame) g.clearRect(0, 0, canvas.width, canvas.height);
  }
  const wake = () => { if (on && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };
  function ambient(kind, n) {
    if (air !== kind) motes = [];
    air = kind; count = n;
    wake();
  }
  function burst(el, colors, n) {
    if (!on || !el) return;
    const c = middle(el);
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.3), v = rand(90, 480);
      sparks.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: rand(3, 9), a, spin: rand(-9, 9), t: 0, life: rand(.4, .95), color: colors[i % colors.length] });
    }
    wake();
  }

  // ---- 戦いと審問 ----
  // カードが相手（守りや引くカードなら手前）へ飛ぶ
  async function throwCard(card, target) {
    if (!on || !card) return;
    const a = card.getBoundingClientRect(), from = middle(card), to = target ? middle(target) : { x: from.x, y: from.y - 170 };
    const ghost = card.cloneNode(true);
    ghost.className += ' ghost';
    ghost.style.cssText = `left:${from.x - card.offsetWidth / 2}px;top:${from.y - card.offsetHeight / 2}px;width:${card.offsetWidth}px`;
    document.body.append(ghost);
    card.style.visibility = 'hidden';
    const dx = to.x - from.x, dy = to.y - from.y;
    await run(ghost, target
      ? [{ transform: 'none' }, { transform: `translate(${dx * .12}px,${dy * .35 - 40}px) scale(1.12) rotate(-4deg)`, offset: .38 }, { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(${dx > 0 ? 28 : -28}deg)`, opacity: .85 }]
      : [{ transform: 'none' }, { transform: `translate(0,${dy}px) scale(1.12)`, opacity: 1, offset: .55 }, { transform: `translate(0,${dy - 20}px) scale(1.25)`, opacity: 0 }],
      { duration: target ? 330 : 360, easing: 'cubic-bezier(.45,.05,.7,.6)', fill: 'forwards' });
    ghost.remove();
  }

  function impact(el, power, colors) {
    if (!on || !el) return;
    burst(el, colors, Math.min(46, 10 + power * 3));
    const c = middle(el), slash = document.createElement('i');
    slash.className = 'slash';
    slash.style.cssText = `left:${c.x}px;top:${c.y}px;--c:${colors[0]}`;
    document.body.append(slash);
    run(slash, [{ transform: 'translate(-50%,-50%) rotate(-32deg) scaleX(0)', opacity: 1 }, { transform: 'translate(-50%,-50%) rotate(-32deg) scaleX(1)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) rotate(-32deg) scale(1.15,.1)', opacity: 0 }], { duration: 300, easing: 'ease-out' }).then(() => slash.remove());
    if (power >= 8) shake(Math.min(14, power));
  }
  const shake = n => run(document.querySelector('#app > section'), [0, 1, -.8, .55, -.3, 0].map((k, i) => ({ transform: `translate(${k * n}px,${(i % 2 ? .5 : -.4) * k * n}px)` })), { duration: 320 });

  const lunge = (el, dx) => run(el, [{ transform: 'none' }, { transform: `translateX(${-dx * .18}px) scale(1.04)`, offset: .45, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: `translateX(${dx}px) scale(1.12)` }], { duration: 380 });
  const lean = el => run(el, [{ transform: 'none' }, { transform: 'scale(1.09) translateY(-5px)', offset: .5 }, { transform: 'none' }], { duration: 380 });
  const vanish = el => run(el, [{ filter: 'brightness(2.4)', opacity: 1, transform: 'none' }, { filter: 'brightness(1.4) blur(3px)', opacity: .8, transform: 'scale(1.04,1.08)', offset: .4 }, { filter: 'brightness(.2) blur(16px)', opacity: 0, transform: 'scale(1.25,1.5) translateY(-40px)' }], { duration: 780, easing: 'ease-in', fill: 'forwards' });
  function guard(el) {
    if (!on || !el) return;
    const c = middle(el), ring = document.createElement('i');
    ring.className = 'ring';
    ring.style.cssText = `left:${c.x}px;top:${c.y}px`;
    document.body.append(ring);
    run(ring, [{ transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.96)', opacity: 1, offset: .4 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 560, easing: 'ease-out' }).then(() => ring.remove());
  }

  // 手札：残ったカードは詰め、新しいカードは山札から配る
  const handSpots = root => new Map([...root.querySelectorAll('.hand .card')].map(c => [c.dataset.arg, c.offsetLeft]));
  function deal(root, old) {
    if (!on) return;
    const pile = root.querySelector('.pile, .status');
    let i = 0;
    root.querySelectorAll('.hand .card').forEach(c => {
      if (old.has(c.dataset.arg)) {
        const dx = old.get(c.dataset.arg) - c.offsetLeft;
        if (dx) run(c, [{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 220, easing: 'ease-out' });
      } else {
        const a = middle(c), b = middle(pile);
        run(c, [{ translate: `${b.x - a.x}px ${b.y - a.y}px`, scale: '.2', rotate: '-24deg', opacity: 0 }, { opacity: 1, offset: .35 }, { translate: '0 0', scale: '1', rotate: '0deg', opacity: 1 }], { duration: 340, delay: i++ * 65, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      }
    });
  }
  const sweep = root => Promise.all([...root.querySelectorAll('.hand .card')].map((c, i) => run(c, [{ translate: '0 0', opacity: 1 }, { translate: '40px 130px', opacity: 0 }], { duration: 200, delay: i * 25, easing: 'ease-in', fill: 'both' })));

  const barWidths = root => [...root.querySelectorAll('.bar > i')].map(b => b.style.width);
  function slideBars(root, old) {
    const bars = root.querySelectorAll('.bar > i');
    if (bars.length === old.length) bars.forEach((b, i) => { if (b.style.width !== old[i]) run(b, [{ width: old[i] }, { width: b.style.width }], { duration: 450, easing: 'ease-out' }); });
  }

  // ---- 地図と場面の切り替わり ----
  async function walk(world, index) {
    if (!on || !world) return;
    const walker = world.querySelector('.walker'), tall = matchMedia('(max-width: 720px)').matches;
    const path = world.querySelector(`.${tall ? 'tall' : 'wide'} [data-to="${index}"]`);
    if (!walker || !path) return;
    const long = path.getTotalLength(), steps = 24;
    world.classList.add('walking');
    const frames = Array.from({ length: steps + 1 }, (_, i) => {
      const p = path.getPointAtLength(long * i / steps);
      return { left: p.x + '%', top: p.y + '%' };
    });
    run(walker.firstElementChild, [{ transform: 'none' }, { transform: 'translateY(-7px) rotate(2.5deg)' }, { transform: 'none' }, { transform: 'translateY(-7px) rotate(-2.5deg)' }, { transform: 'none' }], { duration: 460, iterations: 2.5 });
    const dusk = world.querySelector('.dusk');
    if (dusk && index !== 'side') run(dusk, [{ background: dusk.style.background }, { background: dusk.dataset.next }], { duration: 1100, fill: 'forwards' });
    await run(walker, frames, { duration: 1100, easing: 'ease-in-out', fill: 'forwards' });
  }

  // 扉が閉まり、change で画面を替え、また開く
  async function door(change) {
    if (!on) return change();
    const box = document.createElement('div');
    box.className = 'doors';
    box.innerHTML = '<i></i><i></i>';
    document.body.append(box);
    const [l, r] = box.children, shut = { duration: 300, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' };
    await Promise.all([run(l, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], shut), run(r, [{ transform: 'translateX(100%)' }, { transform: 'none' }], shut)]);
    change();
    await wait(130);
    const open = { duration: 480, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' };
    Promise.all([run(l, [{ transform: 'none' }, { transform: 'translateX(-100%)' }], open), run(r, [{ transform: 'none' }, { transform: 'translateX(100%)' }], open)]).then(() => box.remove());
  }
  const appear = root => run(root.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });

  // Kinetic Typography。題名を1文字ずつ、結末ごとのリズムで出す。続く文は、そのあとに出す。
  const TITLES = {
    truth: [130, 900, [{ opacity: 0, filter: 'blur(14px)', scale: '1.5' }, { opacity: 1, filter: 'blur(0)', scale: '1' }]],
    doubt: [170, 1100, [{ opacity: 0, translate: '-26px 0', rotate: '-9deg' }, { opacity: 1, translate: '9px 0', rotate: '5deg', offset: .45 }, { translate: '-4px 0', rotate: '-2deg', offset: .75 }, { translate: '0 0', rotate: '0deg' }]],
    ilse: [190, 1500, [{ opacity: 0, color: '#ffb35c' }, { opacity: 1, color: '#ffb35c', offset: .3 }, { opacity: .3, color: '#cf6a35', offset: .65 }, { opacity: 1 }]],
    vera: [150, 850, [{ opacity: 0, translate: '0 -90px' }, { opacity: 1, translate: '0 12px', offset: .6 }, { translate: '0 -5px', offset: .8 }, { translate: '0 0' }]],
    witch: [260, 320, [{ opacity: 0, scale: '3.2' }, { opacity: 1, scale: '.92', offset: .7 }, { scale: '1' }]],
  };
  function title(h, kind) {
    if (!on || !h) return;
    const [gap, duration, frames] = TITLES[kind] || TITLES.truth, text = h.textContent;
    h.setAttribute('aria-label', text);
    h.innerHTML = [...text].map(c => `<span aria-hidden="true">${c}</span>`).join('');
    [...h.children].forEach((c, i) => run(c, frames, { duration, delay: 250 + i * gap, easing: 'ease-out', fill: 'backwards' }));
    let el = h, delay = 250 + (text.length - 1) * gap + duration;
    while ((el = el.nextElementSibling)) { run(el, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 600, delay, easing: 'ease-out', fill: 'backwards' }); delay += 350; }
  }

  function toggle() {
    on = !on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* 同上 */ }
    mark();
    wake();
  }
  addEventListener('resize', fit);
  fit();
  mark();
  window.Motion = { isOn: () => on, toggle, wait, ambient, burst, throwCard, impact, shake, lunge, lean, vanish, guard, handSpots, deal, sweep, barWidths, slideBars, walk, door, appear, title };
})();
