// Shine Auto Sales: page behaviour and the CSS 3D pieces. The WebGL scenes are in scenes.js.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, CARS = window.CARS;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), money = n => '$' + Math.round(n).toLocaleString('en-CA'), num = n => n.toLocaleString('en-CA');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0'), name = c => `${c.year} ${c.make} ${c.model}`;

/* one clock for all CSS 3D motion; a piece only runs while it is on screen */
const parts = []; let raf = 0, last = 0, lastY = scrollY, scrollV = 0;
function moving(el, step) { const p = { on: false, step }; parts.push(p); new IntersectionObserver(e => { p.on = e[e.length - 1].isIntersecting; wake(); }, { rootMargin: '100px' }).observe(el); return p; }
function wake() { if (!raf) raf = requestAnimationFrame(tick); }
function tick(now) {
  raf = 0; const dt = clamp((now - (last || now - 16)) / 1000, .004, .04); last = now; scrollV += ((scrollY - lastY) / dt - scrollV) * Math.min(1, dt * 10); lastY = scrollY;
  let any = false; for (const p of parts) if (p.on) { any = p.step(dt, now / 1000) !== false || any; }
  if (any && !calm) wake(); else last = 0;
}
addEventListener('scroll', wake, { passive: true });

/* ---------- menu ---------- */
const top_ = $('#top'), burger = $('#burger'), menu = on => { top_.classList.toggle('menu', on); burger.setAttribute('aria-expanded', on); };
burger.onclick = () => menu(!top_.classList.contains('menu')); $('#nav').onclick = e => e.target.closest('a') && menu(false);
addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$('#nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50%' });
$$('main>section').forEach(s => spy.observe(s));

/* ---------- today, in the dealership's own time ---------- */
{ const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])), end = { Sun: 0, Sat: 17 }[p.weekday] ?? 19, h = +p.hour;
  $('#today').textContent = !end ? 'Closed today (Sunday)' : `${h >= 10 && h < end ? 'Open now, until' : 'Hours today: 10:00 AM –'} ${end - 12}:00 PM`; }

/* ---------- pickers ---------- */
const SHAPES = [['coupe', 'Coupe'], ['sedan', 'Sedan'], ['suv', 'SUV'], ['pickup', 'Truck'], ['hatch', 'Hatchback'], ['wagon', 'Wagon'], ['van', 'Van']];
const COLOURS = [['White', '#eceded'], ['Silver', '#b2b7bc'], ['Grey', '#656b72'], ['Black', '#0e0f11'], ['Red', '#b8151b'], ['Blue', '#17407e'], ['Green', '#24483a'], ['Brown', '#5b4030']];
function pick(box, items, dots, chosen, fn) {
  box.innerHTML = items.map(([a, b]) => dots ? `<button type="button" data-v="${b}" aria-label="${a}" title="${a}"><i style="--c:${b}"></i></button>` : `<button type="button" data-v="${a}">${b}</button>`).join('');
  const set = v => $$('button', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); set(chosen);
  box.onclick = e => { const b = e.target.closest('button'); if (b) { set(b.dataset.v); fn(b.dataset.v, b.getAttribute('aria-label') || b.textContent); } }; return set;
}
let S = {}; const later = {};
// a choice made before its scene has loaded is kept and applied once the scene is there
function call(k, f, v) { const id = k + f; clearTimeout(later[id]); if (S[k]?.api) S[k].api[f](v); else later[id] = setTimeout(call, 250, k, f, v); }

/* ---------- inventory: a row of cars you walk past ---------- */
const F = { q: $('#f-q'), make: $('#f-make'), body: $('#f-body'), drive: $('#f-drive'), trans: $('#f-trans'), max: $('#f-max'), km: $('#f-km'), sort: $('#f-sort') }, flow = $('#flow'), inv = $('#inventory');
const uniq = k => [...new Set(CARS.map(c => c[k]))].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })), opts = (l, any, f = x => x) => `<option value="">${any}</option>` + l.map(x => `<option value="${esc(x)}">${esc(f(x))}</option>`).join('');
F.make.innerHTML = opts(uniq('make'), 'Any'); F.body.innerHTML = opts(uniq('body'), 'Any'); F.drive.innerHTML = opts(uniq('drive'), 'Any'); F.trans.innerHTML = opts(uniq('trans'), 'Any');
F.max.innerHTML = opts([8000, 10000, 12000, 15000, 20000, 40000], 'Any', money); F.km.innerHTML = opts([100000, 150000, 200000, 250000], 'Any', x => num(x) + ' km');
let cards = [], shownIds = []; const live3d = () => inv.classList.contains('real') && !isGrid();
function list() {
  const w = F.q.value.toLowerCase().split(/\s+/).filter(Boolean), v = k => F[k].value;
  let l = CARS.filter(c => { const t = `${c.title} ${c.make} ${c.model} ${c.body} ${c.color} ${c.drive} ${c.trans} ${c.fuel}`.toLowerCase(); return w.every(x => t.includes(x)) && ['make', 'body', 'drive', 'trans'].every(k => !v(k) || c[k] === v(k)) && (!v('max') || c.price <= +v('max')) && (!v('km') || c.km <= +v('km')); });
  const by = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, km: (a, b) => a.km - b.km, year: (a, b) => b.year - a.year }[v('sort')]; if (by) l = [...l].sort(by);
  $('#count').textContent = l.length === 1 ? '1 vehicle' : l.length + ' vehicles';
  flow.innerHTML = l.map(c => `<button type="button" class="car" data-n="${c.n}"><span><i class="pic"><img src="img/lot/${pad(c.n)}-s.jpg" width="520" height="390" loading="lazy" alt="${esc(name(c))}, ${esc(c.color)}" draggable="false"></i><span class="lab"><b class="price">${money(c.price)}</b><span class="txt"><strong>${esc(name(c))}</strong><small><i>${num(c.km)} km</i><i>${esc(c.trans)}</i><i>${esc(c.drive)}</i></small></span></span></span></button>`).join('') || '<p class="none">No vehicle matches these filters. Try fewer filters, or call us at (416) 699-9444.</p>';
  cards = $$('.car', flow).map(el => ({ el, img: $('img', el), txt: $('.lab', el), a: 0, v: 0, d: 9, tip: 0, tv: 0 })); shownIds = l.map(c => c.n); S.row?.api?.list(shownIds); flow.scrollLeft = 0; measure(); layout(0); if (!calm && kick && !live3d()) { cards.slice(0, 5).forEach((c, i) => { c.tv = 90 + i * 35; }); } wake();
}
let mid = [], fw = 0, kick = false; const isGrid = () => flow.classList.contains('asgrid');
function measure() { fw = flow.clientWidth; mid = cards.map(c => c.el.offsetLeft + c.el.offsetWidth / 2 - flow.offsetLeft); }
let vx = 0, lx = 0;
function layout(dt) {
  if (isGrid()) { let live = false; for (const c of cards) { c.tv += (-90 * c.tip - 11 * c.tv) * dt; c.tip += c.tv * dt; const on = Math.abs(c.tip) > .05 || Math.abs(c.tv) > .5; live ||= on; c.el.style.transform = on ? `rotateX(${c.tip.toFixed(2)}deg)` : ''; c.img.style.transform = ''; } return live; }
  if (live3d() && S.row.api) return rowLayout(dt);
  const x = flow.scrollLeft; if (dt) { vx += ((x - lx) / dt - vx) * Math.min(1, dt * 9); } lx = x; const cx = x + fw / 2, W = cards[0]?.el.offsetWidth || 400, lean = clamp(vx * .004, -11, 11); let live = Math.abs(vx) > 2;
  cards.forEach((c, i) => {
    const d = (mid[i] - cx) / W, ad = Math.abs(d); if (ad > 5) return;
    c.tv += (-70 * c.tip - 7.5 * c.tv) * dt; c.tip += c.tv * dt; if (Math.abs(c.tip) > .05 || Math.abs(c.tv) > .5) live = true;
    const s = clamp(d, -1, 1), ry = -s * 38 - lean, z = -Math.min(ad, 1.6) * 130, tx = -Math.sign(d) * Math.max(0, ad - .5) * W * .13;
    c.el.style.transform = `perspective(1300px) translate3d(${tx.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${c.tip.toFixed(2)}deg)`; c.el.style.zIndex = 50 - Math.round(ad * 4); c.img.style.transform = `translate3d(${(s * 7).toFixed(2)}%,0,0)`;
  });
  const max = flow.scrollWidth - fw; $('#bar').style.transform = `translateX(${(max > 0 ? x / max : 0) * (100 / .12 - 100)}%)`; return live;
}
// the labels stand under the real cars of the 3D row
function rowLayout(dt) {
  const x = flow.scrollLeft; if (dt) vx += ((x - lx) / dt - vx) * Math.min(1, dt * 9); lx = x; const cx = x + fw / 2, W = mid.length > 1 ? mid[1] - mid[0] : 400, f = mid.length ? (cx - mid[0]) / W : 0, h = S.row.ch || 1, D = S.row.D || 13.2;
  S.row.api.at(f, clamp(vx / W, -6, 6));
  cards.forEach((c, i) => { const d = i - f, ad = Math.abs(d); if (ad > 4) { c.el.style.visibility = 'hidden'; return; } const p = S3.project(d, D, S.row.cw, h), o = clamp(1.25 - ad * .95, 0, 1); c.el.style.visibility = ''; c.el.style.zIndex = 50 - Math.round(ad * 4); c.el.style.transform = `translate3d(${(p.x - (mid[i] - cx)).toFixed(1)}px,0,0)`; c.txt.style.opacity = o.toFixed(2); c.txt.style.transform = `perspective(900px) translate3d(0,${(ad * 14).toFixed(1)}px,0) rotateY(${clamp(-d * 24, -40, 40).toFixed(1)}deg)`; });
  const max = flow.scrollWidth - fw; $('#bar').style.transform = `translateX(${(max > 0 ? x / max : 0) * (100 / .12 - 100)}%)`; return Math.abs(vx) > 2;
}
let S3 = null;
moving(flow, dt => layout(dt)); flow.addEventListener('scroll', wake, { passive: true }); new ResizeObserver(() => { measure(); layout(0); }).observe(flow);
$('#filters').addEventListener('input', list); $('#filters').addEventListener('submit', e => e.preventDefault()); $('#filters').addEventListener('reset', () => setTimeout(list));
const near = () => { const cx = flow.scrollLeft + fw / 2; let b = 0; mid.forEach((m, i) => { if (Math.abs(m - cx) < Math.abs(mid[b] - cx)) b = i; }); return b; };
const go = i => { i = clamp(i, 0, cards.length - 1); flow.scrollTo({ left: mid[i] - fw / 2, behavior: calm ? 'auto' : 'smooth' }); };
$('#prev').onclick = () => go(near() - 1); $('#next').onclick = () => go(near() + 1);
flow.addEventListener('keydown', e => { if (isGrid() || !cards.length) return; const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); go(near() + k); } });
$('#grid').onclick = e => { const on = flow.classList.toggle('asgrid'); inv.classList.toggle('grid-on', on); e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'Show as a row' : 'Show all as a grid'; cards.forEach((c, i) => { c.el.style.transform = c.el.style.zIndex = c.el.style.visibility = c.txt.style.transform = c.txt.style.opacity = ''; c.tip = calm ? 0 : -55; c.tv = -(i % 4) * 60; }); measure(); layout(0); wake(); if (!on) flow.scrollLeft = 0; };
flow.addEventListener('pointerover', e => { if (calm || e.pointerType !== 'mouse') return; const c = cards.find(k => k.el === e.target.closest('.car')); if (c && !c.el.contains(e.relatedTarget)) { c.tv -= 60; wake(); } });
flow.addEventListener('click', e => { const b = e.target.closest('.car'); if (!b) return; const i = cards.findIndex(c => c.el === b); if (!isGrid() && Math.abs(i - near()) > 0) return go(i); show(+b.dataset.n); });
{ const q = { make: $('#q-make'), body: $('#q-body'), max: $('#q-max') }; for (const k in q) q[k].innerHTML = F[k].innerHTML;
  const fit = () => CARS.filter(c => (!q.make.value || c.make === q.make.value) && (!q.body.value || c.body === q.body.value) && (!q.max.value || c.price <= +q.max.value)).length;
  $('#quick').addEventListener('input', () => { const n = fit(); $('#q-go').textContent = n ? `Show ${n} vehicle${n > 1 ? 's' : ''}` : 'No match, show all'; });
  $('#quick').addEventListener('submit', e => { e.preventDefault(); const n = fit(); $('#filters').reset(); setTimeout(() => { if (n) for (const k in q) F[k].value = q[k].value; list(); inv.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); }, 1); }); }
list(); kick = true; { const i = CARS.findIndex(c => c.n === 8); requestAnimationFrame(() => { measure(); flow.scrollTo({ left: mid[Math.max(0, Math.min(3, i))] - fw / 2, behavior: 'instant' }); }); }

/* ---------- one vehicle: walk around it ---------- */
const dlg = $('#car'), ready = $('#ready'); $$('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close()); for (const d of [dlg, ready]) d.addEventListener('click', e => { if (e.target === d) d.close(); });
let walk = 0;
function show(n) {
  const c = CARS.find(x => x.n === n);
  $('#car-body').innerHTML = `<div class="around" tabindex="0" role="group" aria-label="Six photos of this vehicle. Drag, or press the arrow keys, to walk around it."><div class="drum">${[1, 2, 3, 4, 5, 6].map(k => `<i role="img" aria-label="${esc(name(c))}, photo ${k} of 6" style="background-image:url(img/walk-${pad(c.n)}.jpg);background-position:${(k - 1) % 2 * 100}% ${((k - 1) >> 1) * 50}%"></i>`).join('')}</div><p><span>Drag to walk around</span></p></div>
  <div class="info"><div><h2 id="car-name">${esc(name(c))}</h2><p class="big">${money(c.price)}</p>${c.about.map(p => `<p>${esc(p)}</p>`).join('')}${c.uncert ? '<p class="note">The dealer’s listing says this vehicle is not certified.' + (c.cert ? ` Certification is available for ${esc(c.cert)}.` : '') + '</p>' : ''}</div>
  <div><dl>${[['Kilometres', num(c.km) + ' km'], ['Trim', c.title.replace(new RegExp(`^${c.year}\\s+${c.make}\\s+`), '')], ['Body', c.body], ['Drive', c.drive], ['Transmission', c.trans], ['Fuel', c.fuel], ['Outside', c.color], ['Inside', c.inside], ['VIN', c.vin]].filter(r => r[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
  <div class="row"><a class="btn" href="tel:+14166999444">Call (416) 699-9444</a><button class="btn dark" type="button" data-do="ask">Ask about it</button><button class="btn line" type="button" data-do="pay">Monthly payment</button></div></div></div>`;
  dlg.showModal(); dlg.scrollTop = 0; const box = $('.around', dlg), drum = $('.drum', dlg), id = ++walk; let w = 1, R = 1, a = calm ? 0 : -150, v = 0, held = null, was = 0;
  const size = () => { const h = box.clientHeight; w = Math.min(box.clientWidth * .80, h * 1.16); R = w * .5 / Math.tan(Math.PI / 6) + 14; box.style.setProperty('--w', w + 'px'); $$('i', drum).forEach((m, i) => m.style.transform = `rotateY(${i * 60}deg) translateZ(${R}px)`); put(); };
  const put = () => { drum.style.transform = `translateZ(${-R}px) rotateX(-3deg) rotateY(${a.toFixed(2)}deg)`; };
  const ro = new ResizeObserver(size); ro.observe(box); size(); let goal = 0;
  box.onpointerdown = e => { held = e.clientX; was = performance.now(); v = 0; box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => { if (held === null) return; const d = (e.clientX - held) / w * 58, n = performance.now(); a += d; v = v * .5 + d / Math.max(4, n - was) * 1000 * .5; held = e.clientX; was = n; if (calm) put(); };
  box.onpointerup = box.onpointercancel = () => { if (held === null) return; held = null; goal = Math.round((a + v * .22) / 60) * 60; if (calm) { a = goal; put(); } };
  box.onkeydown = e => { const k = { ArrowLeft: 60, ArrowRight: -60 }[e.key]; if (k) { e.preventDefault(); goal += k; if (calm) { a = goal; put(); } } };
  let t0 = 0; const run = t => { if (id !== walk || !dlg.open) { ro.disconnect(); return; } const dt = clamp((t - (t0 || t)) / 1000, 0, .04); t0 = t; if (held === null) { v += ((goal - a) * 34 - v * 9.5) * dt; a += v * dt; } put(); requestAnimationFrame(run); }; if (!calm) requestAnimationFrame(run);
  $('[data-do=ask]', dlg).onclick = () => { dlg.close(); const m = $('#msg-message'); if (m && !m.value.trim()) { m.value = `I am interested in the ${name(c)} (${money(c.price)}, VIN ${c.vin}). Is it still available?`; m.dispatchEvent(new Event('input', { bubbles: true })); } $('#msg').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); };
  $('[data-do=pay]', dlg).onclick = () => { dlg.close(); $('#k-price').value = c.price; $('#k-price').dispatchEvent(new Event('input', { bubbles: true })); $('#calculator').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
}

/* ---------- makes: keys on hooks. Each one is a real pendulum. ---------- */
const LOGO = { 'Mercedes-Benz': 'Mercedes-Logo.png', BMW: 'BMW.svg', Toyota: 'Toyota-logo-vector-01.svg', Honda: 'Honda-New-Logo.png', Mazda: 'Mazda.png' }, tally = {};
CARS.forEach(c => tally[c.make] = (tally[c.make] || 0) + 1);
const board = $('#board'); board.innerHTML = Object.entries(tally).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m, n]) => `<button type="button" class="key" data-m="${esc(m)}" aria-label="${esc(m)}, ${n} on the lot"><span class="swing"><img src="img/tag.png" width="184" height="540" alt="" loading="lazy" draggable="false"><span class="face-t">${LOGO[m] ? `<img src="img/brands/${LOGO[m]}" alt="">` : ''}<span>${esc(m.replace('-', '- '))}</span><b>${n}</b></span></span></button>`).join('');
const keys = $$('.key', board).map((el, i) => ({ el, s: $('.swing', el), a: 0, w: 0, y: 0, yw: 0, x: 0, xw: 0, l: 26 + (i * 7 % 5) * 1.6 }));
const drawKey = k => { k.s.style.transform = `rotateX(${k.x.toFixed(2)}deg) rotateZ(${k.a.toFixed(2)}deg) rotateY(${k.y.toFixed(2)}deg)`; };
moving(board, (dt, t) => { let live = false; keys.forEach((k, i) => {
  const wind = Math.sin(t * .9 + i * .55) * Math.sin(t * .23 + i * .2) * 9;
  k.w += (-k.l * k.a - .85 * k.w + wind + (i % 2 ? 1 : -1) * clamp(scrollV * .012, -26, 26)) * dt; k.a += k.w * dt; k.a = clamp(k.a, -42, 42);
  k.xw += (-k.l * 1.1 * k.x - 1.3 * k.xw + clamp(scrollV * .07, -190, 190)) * dt; k.x = clamp(k.x + k.xw * dt, -38, 38);
  k.yw += (-7 * k.y - 1.05 * k.yw + wind * 1.6 - k.w * 1.1) * dt; k.y += k.yw * dt; drawKey(k); live = true; }); return live; });
if (!calm) board.addEventListener('pointermove', e => { const k = keys.find(q => q.el === e.target.closest('.key')); if (k) { k.w -= clamp(e.movementX, -14, 14) * 1.5; k.yw += clamp(e.movementX, -14, 14) * 7; } }, { passive: true });
board.onclick = e => { const b = e.target.closest('.key'); if (!b) return; $('#filters').reset(); setTimeout(() => { F.make.value = b.dataset.m; list(); inv.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); }, 1); };

/* ---------- calculator: a dashboard whose needle has weight ---------- */
const K = { price: $('#k-price'), down: $('#k-down'), rate: $('#k-rate'), term: $('#k-term') }, MAX = 1200, A0 = -128, A1 = 128;
{ const p = (a, r) => [200 + Math.sin(a * Math.PI / 180) * r, 200 - Math.cos(a * Math.PI / 180) * r].map(v => v.toFixed(1)); let s = '';
  for (let i = 0; i <= 60; i++) { const a = A0 + (A1 - A0) * i / 60, big = i % 10 === 0; s += `<line x1="${p(a, 178)[0]}" y1="${p(a, 178)[1]}" x2="${p(a, big ? 152 : 166)[0]}" y2="${p(a, big ? 152 : 166)[1]}" stroke="${i >= 50 ? '#ff4a50' : '#fff'}" stroke-width="${big ? 5 : 2}"/>`; if (big) { const [x, y] = p(a, 126); s += `<text x="${x}" y="${+y + 9}" fill="#fff" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-style="italic" font-size="29">${i * 20}</text>`; } }
  $('#face').innerHTML = s; }
let nd = A0, nv = 0, want = A0;
function pay() {
  K.down.max = Math.min(30000, +K.price.value); const P = Math.max(0, K.price.value - K.down.value), r = K.rate.value / 1200, n = +K.term.value, m = r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n, f = x => '$' + x.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  $('#o-price').textContent = money(+K.price.value); $('#o-down').textContent = money(+K.down.value); $('#o-rate').textContent = +K.rate.value + '%'; $('#o-term').textContent = n + ' months'; $('#pay').textContent = f(m); $('#t-int').textContent = f(m * n - P); $('#t-all').textContent = f(m * n);
  for (const k in K) K[k].style.setProperty('--v', (K[k].value - K[k].min) / Math.max(1, K[k].max - K[k].min) * 100 + '%');
  want = A0 + (A1 - A0) * clamp(m / MAX, 0, 1.03); if (calm) { nd = want; $('#needle').setAttribute('transform', `rotate(${nd} 200 200)`); } wake();
}
$('#calc').addEventListener('input', pay); $('#calc').addEventListener('submit', e => e.preventDefault()); pay();
const tilt = { x: 0, y: 0, tx: 0, ty: 0 }, clus = $('#cluster');
if (!calm) $('#calculator').addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; tilt.tx = (e.clientX / innerWidth - .5) * 34; tilt.ty = -((e.clientY - clus.getBoundingClientRect().top) / clus.clientHeight - .5) * 22; }, { passive: true });
clus.style.transform = 'rotateX(14deg) rotateY(-16deg)';
moving(clus, (dt, t) => { if (calm) return false; for (let i = 0; i < 3; i++) { const h = dt / 3; nv += ((want - nd) * 75 - nv * 9.5) * h; nd += nv * h; } const r = clus.getBoundingClientRect(), p = clamp((r.top + r.height / 2) / innerHeight - .5, -1, 1); tilt.x += (tilt.tx - tilt.x) * dt * 4; tilt.y += (tilt.ty - tilt.y) * dt * 4; $('#needle').setAttribute('transform', `rotate(${(nd + Math.sin(t * 23) * .12).toFixed(2)} 200 200)`); clus.style.transform = `rotateX(${(10 + p * 26 + tilt.y).toFixed(2)}deg) rotateY(${(-13 + tilt.x + Math.sin(t * .6) * 4 - nv * .012).toFixed(2)}deg)`; });

/* ---------- forms ---------- */
const PROV = 'Alberta|British Columbia|Manitoba|New Brunswick|Newfoundland|Northwest Territories|Nova Scotia|Nunavut|Ontario|Prince Edward Island|Quebec|Saskatchewan|Yukon';
const WISH = CARS.map(c => `${name(c)} – ${money(c.price)}`).join('|');
// label ; type (t text, e email, p phone, n number, s select) ; choices ; autocomplete. A star means required.
const field = (pre, f) => { const [lab, ty = 't', ch = '', ac = ''] = f.split(';'), req = lab.endsWith('*'), L = lab.replace(/\*$/, ''), id = (pre + '-' + L).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), nm = (/^(home|work|trade)$/.test(pre.split('-')[1]) ? { home: 'Home: ', work: 'Work: ', trade: 'Trade-in: ' }[pre.split('-')[1]] : '') + L, at = `id="${id}" name="${esc(nm)}"${req ? ' required aria-required="true"' : ''}${ac ? ` autocomplete="${ac}"` : ''}`;
  return `<label${ty === 'a' ? ' class="full"' : ''}>${esc(L)}${req ? ' *' : ''}${ty === 's' ? `<select ${at}><option value="">Select</option>${ch.split('|').map(o => `<option>${esc(o)}</option>`).join('')}</select>` : ty === 'a' ? `<textarea ${at} rows="5"></textarea>` : `<input ${at} type="${{ t: 'text', e: 'email', p: 'tel', n: 'number' }[ty]}"${ty === 'n' ? ' min="0" inputmode="decimal"' : ''}>`}</label>`; };
const set = (pre, title, l, extra = '') => `<fieldset><legend>${title}</legend>${l.map(f => field(pre, f)).join('')}${extra}</fieldset>`;
const ADDR = ['Address type;s;Street|Rural Route|Postal Box', 'Unit number', 'Street number', 'Street name', 'City', 'Province;s;' + PROV, 'Postal code'];
const TERMS = 'By checking this box, I consent to the collection, use and disclosure of my personal information as described in this paragraph. I agree that the personal information provided above may be used and disclosed by Shine Auto Sales Ltd and/or its agents or service providers (collectively, the "Dealer") as necessary to obtain credit, financial and related personal information (including a credit or consumer information report) about me from any credit bureau or credit reporting agency, and to advise me on credit availability in connection with product and/or service purchase financing. I further agree that the personal information provided above may be disclosed to the provider of Dealer\'s website hosting or related services for the purpose of enabling Dealer to access my personal information for marketing purposes. Personal information I provide and credit information obtained may also be retained by Dealer and used to facilitate the application process should I subsequently choose to apply for credit through Dealer.';
const STEPS = [['You', set('fin', 'Contact information', ['First name*;t;;given-name', 'Middle name', 'Last name*;t;;family-name', 'Email*;e;;email', 'Phone number*;p;;tel', 'Cell phone;p', 'Marital status;s;Single|Married|Divorced', 'Gender;s;Male|Female|Prefer not to say'], '<p class="note full">We will ask for your date of birth and SIN (optional) by phone or in person. Please never send them by email.</p>') + set('fin-home', 'Current home address', [...ADDR, 'Years at address;n', 'Months at address;n'])],
  ['Home and work', set('fin', 'Housing', ['Home status;s;Own with Mortgage|Own Free & Clear|Own Mobile Home|Rent|With Parents|Reserve Housing|Other', 'Mortgage holder', 'Monthly housing payment ($);n', 'Market value ($);n', 'Mortgage amount ($);n']) + set('fin', 'Current employment', ['Employment status;s;Full Time|Full Time (Probation)|Part Time (Regular)|Part Time (Casual)|Retired|Seasonal Summer|Seasonal Winter|Self Employed', 'Employment type;s;At Home|Executive|Labourer|Management|Office Staff|Production|Professional|Retired|Sales|Self-Employed|Service|Student|Trades|Unemployed|Other', 'Employer', 'Occupation', 'Work phone;p', 'Extension', 'Years employed;n', 'Months employed;n']) + set('fin-work', 'Work address', ADDR) + set('fin', 'Current income', ['Income ($);n', 'Income frequency', 'Other income type', 'Other income description', 'Other income amount ($);n', 'Other income frequency'])],
  ['Loan and vehicle', set('fin', 'Financing', ['Finance amount ($);n', 'Cash down ($);n', 'Term (months);n', 'Monthly payment ($);n']) + set('fin', 'Desired purchase', ['First choice;s;' + WISH, 'Second choice;s;' + WISH, 'Third choice;s;' + WISH]) + set('fin-trade', 'I have a trade-in', ['Make', 'Model', 'Year;n', 'Odometer (km);n']) + `<fieldset><legend>Disclosure and privacy notice</legend><p class="note full terms" tabindex="0">${esc(TERMS)}</p><label class="check full"><input type="checkbox" id="fin-consent" name="Consent" value="Read and agreed" required> I have read and agree to the terms above *</label></fieldset>`]];
const fin = $('#fin'), pages = $('#pages'); let step = 0, turning = false;
$('#tabs').innerHTML = STEPS.map(([t], i) => `<li><button type="button" data-i="${i}">${t}</button></li>`).join('');
pages.innerHTML = STEPS.map(([, h], i) => `<div class="sheet" data-i="${i}"${i ? ' hidden' : ''}>${h}<p class="err" role="alert"></p><div class="row">${i ? '<button type="button" class="btn line" data-go="-1">Back</button>' : ''}${i < 2 ? '<button type="button" class="btn" data-go="1">Next step</button>' : '<button type="submit" class="btn">Prepare my application</button>'}</div></div>`).join('');
const sheets = $$('.sheet', pages), tabs = $$('#tabs button'), mark = () => tabs.forEach((b, i) => i === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); mark();
function turn(to) { // the sheet turns over like paper: slow start, falls, settles
  if (to === step || turning) return; const a = sheets[step], b = sheets[to], f = to > step; step = to; mark();
  let over = false; const done = () => { if (over) return; over = true; a.hidden = true; for (const s of [a, b]) s.style.cssText = ''; turning = false; }; b.hidden = false;
  const r = $('.book').getBoundingClientRect().top; if (r < 0) $('#finance').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); if (calm) return done(); turning = true;
  const leaf = f ? a : b, under = f ? b : a; leaf.style.cssText = 'position:absolute;inset:0 0 auto;z-index:2;overflow:hidden'; leaf.style.maxHeight = under.offsetHeight + 'px';
  let x = f ? 0 : -116, v = 0, t0 = 0; const goal = f ? -116 : 0; setTimeout(done, 2200); const run = t => { if (over) return; const dt = clamp((t - (t0 || t)) / 1000, 0, .033); t0 = t; v += ((goal - x) * 30 - v * 9.8) * dt; x += v * dt; leaf.style.transform = `rotateY(${x.toFixed(2)}deg) rotateZ(${(Math.sin(x / 116 * Math.PI) * 1.6).toFixed(2)}deg)`; leaf.style.opacity = clamp((116 + x) / 22, 0, 1); under.style.transform = `translateZ(${(-60 * (1 + x / 116)).toFixed(1)}px)`; if (Math.abs(goal - x) > .4 || Math.abs(v) > 3) requestAnimationFrame(run); else done(); }; requestAnimationFrame(run);
}
function check(box) { let first; $$('[required]', box).forEach(i => { const bad = i.type === 'checkbox' ? !i.checked : !i.value.trim() || !i.checkValidity(); i.classList.toggle('bad', bad); i.setAttribute('aria-invalid', bad); if (bad) first ||= i; }); const e = $('.err', box); if (e) e.textContent = first ? (first.type === 'checkbox' ? 'Please read the terms and check the box.' : first.type === 'email' && first.value ? 'Please check the email address.' : 'Please fill in the fields marked with a star.') : ''; first?.focus(); return !first; }
pages.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (!g) return; if (+g.dataset.go < 0 || check(sheets[step])) turn(step + +g.dataset.go); });
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (i <= step || check(sheets[step])) turn(i > step + 1 ? step + 1 : i); };

const err = '<p class="err" role="alert"></p>';
$('#sellform').innerHTML = set('sell', 'Your car', ['Make*', 'Model*', 'Year;n', 'Trim', 'Kilometres;n', 'Body style;s;' + SHAPES.map(s => s[1]).join('|'), 'Colour', 'Transmission;s;Automatic|Manual|Other', 'Drivetrain;s;FWD|RWD|AWD|4WD', 'Fuel type;s;Gasoline|Diesel|Electric|Hybrid', 'Condition;s;Excellent|Good|Fair|Poor', 'VIN']) + set('sell', 'About you', ['First name*;t;;given-name', 'Last name;t;;family-name', 'Email*;e;;email', 'Phone;p;;tel', 'Additional information;a']) + err + '<p class="note">Have photos? Attach up to 6 to the email that opens.</p><p></p><button class="btn" type="submit">Prepare my car’s details</button>';
$('#msg').innerHTML = set('msg', 'Send us a message', ['First name*;t;;given-name', 'Last name;t;;family-name', 'Email*;e;;email', 'Phone;p;;tel', 'Preferred contact method;s;Call|Text|Email', 'Best time to call;s;Anytime|Morning|Afternoon|Evening', 'Inquiry about;s;General|Finance|After Sales|Trade-In', 'Message*;a']) + err + '<button class="btn" type="submit">Prepare my message</button>';
$$('form[data-form]').forEach(f => f.addEventListener('submit', e => {
  e.preventDefault(); if (f === fin) { const i = sheets.findIndex(s => $$('[required]', s).some(x => x.type === 'checkbox' ? !x.checked : !x.value.trim() || !x.checkValidity())); if (i >= 0) { if (i !== step) { turn(i); setTimeout(() => check(sheets[i]), calm ? 0 : 900); } else check(sheets[i]); return; } } else if (!check(f)) return;
  const text = [...new FormData(f)].filter(([, v]) => String(v).trim()).map(([k, v]) => `${k}: ${v}`).join('\n'), sub = f.dataset.form;
  $('#ready-text').textContent = sub + '\n\n' + text; $('#ready-mail').href = `mailto:info@shineautosales.net?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(text)}`; $('#ready-copy').textContent = 'Copy the text'; ready.showModal();
}));
$('#ready-copy').onclick = async e => { try { await navigator.clipboard.writeText($('#ready-text').textContent); e.target.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#ready-text')); getSelection().removeAllRanges(); getSelection().addRange(r); e.target.textContent = 'Selected, now copy it'; } };
document.addEventListener('input', e => { if (e.target.classList?.contains('bad') && (e.target.type === 'checkbox' ? e.target.checked : e.target.checkValidity())) { e.target.classList.remove('bad'); e.target.removeAttribute('aria-invalid'); } });
const sBody = $('#sell-body-style'), sCol = $('#sell-colour');
const put = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
const setBody = pick($('#s-body'), SHAPES, false, 'suv', (v, t) => put(sBody, t)), setCol = pick($('#s-colour'), COLOURS, true, '', (v, t) => put(sCol, t));
sBody.addEventListener('input', () => { const s = SHAPES.find(x => x[1] === sBody.value); if (s) { setBody(s[0]); call('sell', 'body', s[0]); } });
sCol.addEventListener('input', () => { const c = COLOURS.find(x => x[0].toLowerCase() === sCol.value.trim().toLowerCase().replace('gray', 'grey')); if (c) { setCol(c[1]); call('sell', 'paint', c[1]); } });

/* ---------- about: photos at real depths, a wheel that rolls as far as you scroll ---------- */
const dio = $('#dio'), cam = $('.cam', dio), wh = $('#wheel'), D = { x: 0, y: 0, tx: 0, ty: 0, r: 0 };
if (!calm) $('#about').addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { D.tx = (e.clientX / innerWidth - .5) * 22; D.ty = -(e.clientY / innerHeight - .5) * 12; } }, { passive: true });
moving(dio, (dt, t) => { if (calm) return false; const r = dio.getBoundingClientRect(), p = clamp((r.top + r.height / 2) / innerHeight - .5, -1, 1); D.x += (D.tx - D.x) * dt * 3; D.y += (D.ty - D.y) * dt * 3; const x = (.5 - p) * r.width * .62 - r.width * .10; D.r += (x - D.r) * dt * 6; const w = wh.offsetWidth || 90; wh.parentNode.style.transform = `translate3d(${D.r.toFixed(1)}px,0,190px)`; wh.style.transform = `rotate(${(D.r / (Math.PI * w) * 360).toFixed(1)}deg)`; cam.style.transform = `rotateX(${(D.y - p * 13).toFixed(2)}deg) rotateY(${(D.x + Math.sin(t * .45) * 7).toFixed(2)}deg)`; });
const plate = $('#fplate'); moving(plate, (dt, t) => { if (calm) return false; plate.style.transform = `perspective(600px) rotateY(${(Math.sin(t * .8) * 16).toFixed(2)}deg) rotateX(${(Math.sin(t * .53) * 6).toFixed(2)}deg)`; plate.style.setProperty('--s', (Math.sin(t * .8) * 60).toFixed(1) + '%'); });

/* ---------- live 3D. Without WebGL the still pictures stay. ---------- */
const posters = () => $$('[data-poster]').forEach(s => { s.style.backgroundImage = `url(img/poster-${s.dataset.poster}.webp)`; });
const glOK = (() => { try { const c = document.createElement('canvas').getContext('webgl2'); c?.getExtension('WEBGL_lose_context')?.loseContext(); return !!c; } catch { return false; } })();
if (!glOK) { posters(); document.documentElement.classList.add('flat'); }
else {
  try { await Promise.race([document.fonts.load('italic 800 100px "Barlow Condensed"', 'SHINE'), new Promise(r => setTimeout(r, 1500))]); } catch {}
  import('./scenes.js').then(m => {
    S.hero = m.hero($('#c-hero'), $('#hero-grab')); S3 = m; S.row = m.row($('#c-row')); inv.classList.add('real'); const rowOn = () => { if (!S.row.api) return setTimeout(rowOn, 60); S.row.api.list(shownIds); measure(); layout(0); wake(); }; measure(); flow.scrollTo({ left: mid[3] - fw / 2, behavior: 'instant' }); rowOn(); S.lot = m.lot($('#c-lot')); S.sell = m.sell($('#c-sell'), $('#sell-grab')); S.road = m.road($('#c-road')); window.shine3d = m;
    const arts = $$('#steps article'), h = $('#hero');
    const pos = () => { call('hero', 'scroll', clamp(scrollY / h.offsetHeight, 0, 1)); const line = innerWidth < 861 ? innerHeight * .74 : innerHeight * .55; let f = 0; arts.forEach((a, i) => { const r = a.getBoundingClientRect(), u = (line - r.top) / r.height; if (u >= 0) f = i + clamp((u - .72) / .28, 0, 1) * (i < arts.length - 1 ? 1 : 0); }); call('lot', 'go', calm ? Math.round(f) : f); };
    addEventListener('scroll', pos, { passive: true }); addEventListener('resize', pos); pos(); const lotSeen = new IntersectionObserver(() => pos()); lotSeen.observe($('#c-lot'));
  }).catch(e => { console.warn('3D scenes are off:', e.message); posters(); });
}
