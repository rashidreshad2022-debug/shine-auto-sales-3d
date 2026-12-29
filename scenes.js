// Shine Auto Sales: the live 3D scenes. One WebGL renderer draws every scene and copies it to the section on screen.
import * as THREE from 'three';
import { buildCar, makeEnv, shadow, SPEC } from './car.js';
import { realCar, showroom, glowTex, TILT } from './real.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));

const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.setClearColor(0, 0); gl.autoClear = true;
const envs = {}, env = k => envs[k] ||= makeEnv(gl, k);

/* ---------- views ---------- */
const views = [];
let quality = 1, bufW = 0, bufH = 0;
function view(canvas, make) {
  const v = { canvas, ctx: canvas.getContext('2d'), on: false, w: 0, h: 0, dirty: true, make, px: 0, py: 0, tx: 0, ty: 0 };
  const size = () => { const r = canvas.getBoundingClientRect(); v.cw = r.width; v.ch = r.height; v.w = 0; v.dirty = true; kick(); };
  new ResizeObserver(size).observe(canvas); size();
  new IntersectionObserver(e => { v.on = e[e.length - 1].isIntersecting; v.dirty = true; kick(); }, { rootMargin: '60px' }).observe(canvas);
  if (!calm) (canvas.closest('section') || canvas).addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = canvas.getBoundingClientRect(); v.tx = clamp((e.clientX - r.left) / r.width - .5, -.6, .6); v.ty = clamp((e.clientY - r.top) / r.height - .5, -.6, .6); }, { passive: true });
  views.push(v); return v;
}
function draw(v, dt, t) {
  if (!v.scene) { Object.assign(v, v.make(v)); v.canvas.parentElement.classList.add('live'); }
  const dpr = Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.6 : 1.5) * quality, w = Math.max(2, Math.round(v.cw * dpr)), h = Math.max(2, Math.round(v.ch * dpr));
  if (v.w !== w || v.h !== h) { v.w = v.canvas.width = w; v.h = v.canvas.height = h; v.cam.aspect = w / h; v.fit?.(w / h, w, h); v.cam.updateProjectionMatrix(); }
  if (w > bufW || h > bufH) { bufW = Math.max(bufW, w); bufH = Math.max(bufH, h); gl.setSize(bufW, bufH, false); }
  v.px = damp(v.px, v.tx, 4, dt); v.py = damp(v.py, v.ty, 4, dt);
  v.update(dt, t);
  gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.setScissorTest(true);
  gl.render(v.scene, v.cam);
  v.ctx.clearRect(0, 0, w, h); v.ctx.drawImage(gl.domElement, 0, bufH - h, w, h, 0, 0, w, h);
}
let raf = 0, last = 0, slow = 0, fast = 0, T = 0;
function kick() { if (!raf) raf = requestAnimationFrame(loop); }
function loop(now) {
  raf = 0; const gap = last ? now - last : 16; last = now; const dt = clamp(gap / 1000, .001, .05); let busy = false; T += dt;
  for (const v of views) if (v.on && v.cw > 1 && (!calm || v.dirty)) { v.dirty = false; busy = true; draw(v, calm ? 1 : dt, T); }
  // ordinary phones: lower the sharpness a little instead of dropping frames
  if (busy && !calm && gap < 200) { if (gap > 26) slow++; else fast++; if (slow + fast > 70) { if (slow > 32 && quality > .56) quality *= .84; slow = fast = 0; } }
  if (busy && !calm) kick(); else last = 0;
}
document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) kick(); });
const redraw = v => { v.dirty = true; kick(); };

/* drag to turn, with weight: it keeps spinning a little and slows down by friction */
function turntable(el, v, yaw) {
  const s = { yaw, vel: 0, acc: 0, held: false, idle: 0 }; let x0 = 0, t0 = 0;
  el.addEventListener('pointerdown', e => { if (e.button) return; s.held = true; x0 = e.clientX; t0 = performance.now(); s.vel = 0; el.setPointerCapture(e.pointerId); el.classList.add('held'); });
  el.addEventListener('pointermove', e => { if (!s.held) return; const d = (e.clientX - x0) / Math.max(320, v.cw) * 5.2, n = performance.now(), h = Math.max(.004, (n - t0) / 1000); x0 = e.clientX; t0 = n; s.yaw += d; s.vel = mix(s.vel, clamp(d / h, -9, 9), .5); s.idle = 0; if (calm) { s.vel = 0; redraw(v); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { if (s.held && performance.now() - t0 > 90) s.vel = 0; s.held = false; el.classList.remove('held'); });
  el.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return; e.preventDefault(); if (calm) { s.yaw += k * .35; redraw(v); } else s.vel = clamp(s.vel + k * 1.5, -5, 5); s.idle = 0; });
  s.step = (dt, drift) => { const v0 = s.vel; if (!s.held) { s.idle += dt; s.vel = damp(s.vel, s.idle > 1.6 ? drift : 0, s.idle > 1.6 ? .8 : 2.1, dt); s.yaw += s.vel * dt; } s.acc = damp(s.acc, (s.vel - v0) / Math.max(dt, .004), 12, dt); };
  return s;
}
const sun = (s, i = 1.5, x = 3, y = 7, z = 4) => { const l = new THREE.DirectionalLight('#fff', i); l.position.set(x, y, z); s.add(l); return l; };
function addCar(scene, type, color, op) { const c = buildCar(type, color); c.sh = shadow(SPEC[type], op); c.sh.position.y = .012; c.root.add(c.sh); scene.add(c.root); return c; }

/* drag to look around: the car follows the hand and swings back to rest like a weight on a spring */
function sway(el, v, lim) {
  const s = { a: 0, w: 0, held: false, goal: 0 }; let x0 = 0;
  el.addEventListener('pointerdown', e => { if (e.button) return; s.held = true; x0 = e.clientX - s.goal / lim * v.cw * .32; el.setPointerCapture(e.pointerId); el.classList.add('held'); });
  el.addEventListener('pointermove', e => { if (!s.held) return; s.goal = lim * Math.tanh((e.clientX - x0) / (v.cw * .32)); if (calm) { s.a = s.goal; redraw(v); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { s.held = false; el.classList.remove('held'); });
  el.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k) return; e.preventDefault(); s.goal = clamp(s.goal + k * lim * .5, -lim, lim); if (calm) { s.a = s.goal; redraw(v); } });
  s.step = dt => { if (!s.held) s.goal = damp(s.goal, 0, .55, dt); s.w += ((s.goal - s.a) * 26 - s.w * 6.2) * dt; s.a += s.w * dt; }; return s;
}

/* ================= hero: the red studio. The car is a Canva picture on a car-shaped relief ================= */
const RED = `vec3 studio(vec2 u,float asp,float on){ vec2 q=vec2((u.x-.5)*asp,u.y-.52); float l=exp(-dot(q*vec2(.60,1.15),q*vec2(.60,1.15))*1.9); vec3 c=mix(vec3(.150,.006,.012),vec3(.80,.060,.085),l*(.25+.75*on)); c*=1.-.45*smoothstep(.34,.0,u.y); return c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)*.012; }`;
export function hero(canvas, handle) {
  const v = view(canvas, () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(25, 2, .1, 80), res = { value: new THREE.Vector2(1, 1) }, on = { value: calm ? 1 : 0 };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { res, on }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: `uniform vec2 res; uniform float on; ${RED} void main(){ gl_FragColor=vec4(studio(gl_FragCoord.xy/res,res.x/res.y,on),1.); }` }));
    wall.renderOrder = -10; wall.frustumCulled = false; scene.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { res, on }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `uniform vec2 res; uniform float on; varying vec3 w; ${RED} void main(){ vec3 V=normalize(cameraPosition-w); float f=pow(1.-V.y,3.); vec3 c=studio(gl_FragCoord.xy/res,res.x/res.y,on)*.72+vec3(.30,.02,.03)*on*exp(-(w.x*w.x*.06+pow(w.z-.6,2.)*.35)); float far=smoothstep(-3.,-11.,w.z); c=mix(c,studio(gl_FragCoord.xy/res,res.x/res.y,on),far); gl_FragColor=vec4(c,mix(.93,.62,f)); }` }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    // the name, standing behind the car as solid letters
    const k = document.createElement('canvas'); k.width = 2048; k.height = 600; const x = k.getContext('2d');
    x.font = 'italic 800 700px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff';
    const wd = x.measureText('SHINE').width; x.setTransform(1880 / wd, 0, 0, 1, 1010, 0); x.fillText('SHINE', 0, 548);
    const tex = new THREE.CanvasTexture(k); tex.anisotropy = 8; const word = new THREE.Group(), pg = new THREE.PlaneGeometry(12.6, 3.69);
    const lm = z => new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { map: { value: tex }, on, sw: v.sw ||= { value: -1 }, z: { value: z } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D map; uniform float on,sw,z; varying vec2 q; void main(){ float a=texture2D(map,q).a; if(a<.5) discard; vec3 f=mix(vec3(.84,.76,.76),vec3(1.),smoothstep(.15,.95,q.y)); f+=.0; float b=exp(-pow((q.x-sw)*5.,2.)); vec3 c=z>.5?f*mix(.10,1.,clamp(on*.85+b,0.,1.)):mix(vec3(.10,.004,.008),vec3(.42,.02,.04),on)*(1.+b); gl_FragColor=vec4(c,1.); }` });
    const face = lm(1), side = lm(0); for (let i = 0; i < 17; i++) { const m = new THREE.Mesh(pg, i === 16 ? face : side); m.position.z = -.56 + i * .035; m.renderOrder = -4 + i * .01; word.add(m); }
    const flip = word.clone(); flip.children.forEach(m => { m.renderOrder = -7; }); scene.add(word, flip);
    // the long softbox above, and its mirror image
    const bar = new THREE.Group(), core = new THREE.Mesh(new THREE.PlaneGeometry(1, .075), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, transparent: true })), halo = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.1), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#ff5a5e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); bar.add(halo, core); scene.add(bar);
    const car = realCar(scene, 'hero', { tall: 2.42, ready: () => redraw(v), wheels: [[.625, .262, .055, .20], [.957, .325, .027, .17]], lamps: [[.055, .505, 1.9], [.452, .50, 2.3]] }); car.load();
    // dust in the light
    const DN = 90, dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: glowTex(), size: .05, color: '#ffb9b9', transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), dp = new Float32Array(DN * 3); for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - .5) * 11; dp[i * 3 + 1] = Math.random() * 4; dp[i * 3 + 2] = Math.random() * 6 - 2; } dust.geometry.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dust.renderOrder = 8; scene.add(dust);
    const spin = sway(handle, v, .46), H = { dist: 12, a: 2 }; let clock = 0, seen = 0, scroll = 0, sweepAt = 3.2;
    v.api = { scroll(p) { scroll = p; } };
    return {
      scene, cam, api: v.api,
      fit(a, w, h) { res.value.set(w, h); H.a = a; H.dist = a > 1.2 ? clamp(26 / a, 13.2, 19) : clamp(17 / a, 14, 27); const s = a < 1.2 ? .52 : Math.min(.88, .86 * a / 1.72), sy = a < 1.2 ? s * 1.5 : s; H.lift = a < 1.2 ? 1.5 : .12; word.scale.set(s, sy, s); flip.scale.set(s, -sy, s); bar.scale.x = a < 1.2 ? 5 : 10; },
      update(dt, t) {
        const now = performance.now(); if (car.on || calm) clock += Math.max(dt, Math.min(1.2, (now - (seen || now)) / 1000)); seen = now; if (calm) clock = 9;
        // lights first, then the car rolls in and settles on its brakes
        const L1 = clock > .15 && clock < .25 ? .6 : clock > .4 ? ease(.4, 1.5, clock) : 0; on.value = L1; core.material.opacity = L1; halo.material.opacity = L1 * .42;
        const T0 = .25, Td = 2.5, u = clamp((clock - T0) / Td, 0, 1), D = 5.2, off = D * Math.pow(1 - u, 2.4), sp = u < 1 ? 2.4 * D / Td * Math.pow(1 - u, 1.4) : 0;
        if (u >= 1 && !car.set) { car.set = true; car.vy -= 3.2; }
        const wide = H.a > 1.2, cx = wide ? 1.15 : 0; car.root.position.set(cx - car.dir.x * off, 0, .5 - car.dir.y * off * .8);
        car.U.spin.value = Math.min(1, sp / 2.5); car.U.gain.value = mix(.16, 1.08, L1); spin.step(dt);
        car.root.rotation.y = spin.a + v.px * .16 + (calm ? 0 : Math.sin(t * .5) * .035) - scroll * .35; car.step(dt); car.lamps(clamp(clock * 3, 0, 1) * (car.on ? .95 : 0) * (1 + (calm ? 0 : Math.sin(t * 2.1) * .03)));
        if (!calm) { if (clock > sweepAt) { const q = (clock - sweepAt) / 1.9; car.U.sweep.value = -.3 + q * 1.9; v.sw.value = -.3 + q * 1.7; if (q > 1.05) sweepAt = clock + 4.6; } for (let i = 0; i < DN; i++) { dp[i * 3] += Math.sin(t * .3 + i) * .0016; dp[i * 3 + 1] += .0012 + (i % 5) * .0004; if (dp[i * 3 + 1] > 4.2) dp[i * 3 + 1] = 0; } dust.geometry.attributes.position.needsUpdate = true; }
        const s = 1.66 * word.scale.y + H.lift; word.position.set(0, s, -3.6); flip.position.set(0, -s, -3.6); bar.position.set(0, wide ? 3.62 : 5.6, -2.4); bar.visible = true;
        const az = v.px * .12, r = H.dist - scroll * 3.4; cam.position.set(Math.sin(az) * r, (wide ? .98 : 1.45) + r * TILT * .85 - v.py * .7 + scroll * .5, Math.cos(az) * r); cam.lookAt(0, wide ? .98 - scroll * .2 : 1.45, 0);
      }
    };
  });
  return v;
}

/* ================= inventory: every car on the lot, standing in one long row ================= */
export function row(canvas) {
  const v = view(canvas, () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 2, .1, 90), R = showroom(scene, 160, 0, -7); R.gap.value = 400; let ids = [], pos = 0, vel = 0, shown = 0, D = 13; const pool = new Map();
    v.api = { list(l) { ids = l; for (const [n, c] of pool) c.root.visible = false; redraw(v); }, at(p, w) { pos = p; vel = w; if (calm) redraw(v); } };
    return {
      scene, cam, api: v.api, fit(a) { D = a > 1.3 ? 11.2 : clamp(9 / a, 11, 15); v.D = D; },
      update(dt, t) {
        shown = pos;
        for (let i = Math.max(0, Math.floor(shown) - 5); i <= Math.min(ids.length - 1, Math.ceil(shown) + 5); i++) if (!pool.has(ids[i])) pool.set(ids[i], realCar(scene, ids[i], { ready: () => redraw(v) }));
        for (const [n, c] of pool) {
          const i = ids.indexOf(n), d = i - shown, ad = Math.abs(d); if (i < 0 || ad > 5) { c.root.visible = false; if (c.on && (i < 0 || ad > 9)) c.drop(); continue; }
          if (!c.busy) c.load(); c.root.visible = true; const e = place(d); c.root.position.set(e.x, 0, e.z); c.root.rotation.y = clamp(-d * .24, -.42, .42) + clamp(vel * .05, -.16, .16) + v.px * .22 * Math.exp(-ad * 2);
          c.U.gain.value = mix(1.08, .34, Math.min(1, ad * .8)); c.U.sweep.value = ad < .5 && !calm ? -.4 + ((t * .42) % 2.4) : -1; c.order(-ad * .1); c.step(dt);
        }
        cam.position.set(v.px * .8, .40 + D * TILT * .93 - v.py * .5, D); cam.lookAt(0, .40, 0);
      }
    };
  });
  return v;
}
// where the car d places away from the middle stands; the page puts its label at the same spot
export const place = d => { const s = Math.sign(d), a = Math.abs(d); return { x: s * (Math.min(a, 1) * 3.55 + Math.max(0, a - 1) * 2.9), z: -Math.min(a, 1) * 2.3 - Math.max(0, a - 1) * 1.1 + .6 }; };
export const project = (d, D, w, h) => { const e = place(d), f = h / 2 / Math.tan(12 * Math.PI / 180); return { x: e.x * f / (D - e.z), k: (D - .6) / (D - e.z) }; };

/* ================= services: six bays of one showroom, with cars from the lot ================= */
const GAP = 28;
export function lot(canvas) {
  const v = view(canvas, () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1.6, .1, 120); scene.environment = env('day'); sun(scene, 1.4, 4, 8, 6); showroom(scene, 240, 70);
    const metal = new THREE.MeshStandardMaterial({ color: '#c4161c', roughness: .38, metalness: .1 }), steel = new THREE.MeshStandardMaterial({ color: '#d9dbde', roughness: .2, metalness: 1 }), ink = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .45 });
    const box = (g, x, y, z, w, h, d, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); return q; };
    const st = [], at = (i, pos, look, make) => { const X = i * GAP, cars = []; st[i] = { X, pos, look, cars, ...make(X, (n, o) => { const c = realCar(scene, n, { ready: () => redraw(v), ...o }); cars.push(c); return c; }) }; };
    const W8 = [[.274, .252, .036, .155], [.032, .497, .019, .115]], W1 = [[.332, .236, .038, .165], [.038, .424, .020, .135]];
    const sweep = (c, t, per = 6) => { c.U.sweep.value = calm ? -1 : -.4 + ((t / per) % 1) * per * .8; };

    // 0 financing: the key swings, the car answers with its lamps
    at(0, [0, 2.45, 8.7], [0, 1.0, 0], (X, add) => {
      const c = add(4); c.root.position.set(X, 0, 0);
      const key = new THREE.Group(), body = new THREE.Group(); scene.add(key); key.position.set(X + 1.02, 2.80, 1.7); key.add(body);
      const sh = new THREE.Shape(), w = .15, h = .29, r = .09; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w * .86, h - r); sh.quadraticCurveTo(w * .8, h, w * .8 - r, h); sh.lineTo(-w * .8 + r, h); sh.quadraticCurveTo(-w * .8, h, -w * .86, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
      const fob = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 5, curveSegments: 18 }), new THREE.MeshPhysicalMaterial({ color: '#c4161c', roughness: .3, clearcoat: 1 })); fob.position.set(0, -.74, -.025); body.add(fob);
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.052, 24, 12), i ? steel : ink); b.scale.set(1.5, .8, .3); b.position.set(0, -.60 - i * .13, .05); body.add(b); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.14, .012, 12, 48), steel); ring.position.y = -.30; body.add(ring); const r2 = new THREE.Mesh(new THREE.TorusGeometry(.05, .010, 10, 32), steel); r2.rotation.y = Math.PI / 2; r2.position.y = -.44; body.add(r2);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 3, 8), steel); cord.position.y = 1.34; body.add(cord); const s = { a: .5, w: 0 };
      return { step(dt, t) { const u = t % 5; if (u < dt && !calm) s.w += 1.5; s.w += (-9.8 / .9 * Math.sin(s.a) - .55 * s.w) * dt; s.a = clamp(s.a + s.w * dt, -.8, .8); if (calm) s.a = .08; body.rotation.z = s.a; body.rotation.y = Math.sin(t * 1.1) * .55 + .35; if (u > 1.1 && u < 1.1 + dt) c.vy -= 1.4; const f = (u > 1.1 && u < 1.3) || (u > 1.5 && u < 1.7); c.U.gain.value = damp(c.U.gain.value, f ? 1.45 : 1.02, 16, dt); c.root.rotation.y = Math.sin(t * .4) * .12; sweep(c, t); c.step(dt); } };
    });
    // 1 trade: one drives off into the dark, the next one drives in and brakes
    at(1, [0, 2.45, 9.4], [0, .88, 0], (X, add) => {
      const C = [add(1, { wheels: W1 }), add(8, { wheels: W8 })], T = 6.5;
      return { step(dt, t) { C.forEach((c, i) => {
        const u = calm ? (i ? 0 : 3) : (t + i * T) % (2 * T); let p, s; // comes in 0–2.2 s, stands, leaves from T on
        if (u < 2.4) { const q = u / 2.4; p = -9 * Math.pow(1 - q, 2.2); s = 8.2 * Math.pow(1 - q, 1.2); } else if (u < T) { p = 0; s = 0; } else { const q = u - T; p = 3.1 * q * q; s = 6.2 * q; }
        if (c.pu < 2.4 && u >= 2.4) c.vy -= 3; if (c.pu < T && u >= T) c.vy += 2.4; c.pu = u; c.root.visible = p < 16; const dz = p > 0 ? .35 : .8; c.root.position.set(X + c.dir.x * p * .92, 0, clamp(c.dir.y * p * dz, -5.6, 3.2)); c.U.gain.value = 1.04 * Math.exp(-p * p * .016); c.U.spin.value = clamp(s / 3, 0, 1); c.order(p * .05); c.U.sweep.value = -1; c.step(dt); }); } };
    });
    // 2 range: a van, a truck, an SUV, a MINI and a coupe under one passing light
    at(2, [0, 3.1, 14.6], [0, 1.0, 0], (X, add) => {
      const L = [[27, -3.5, -3.9], [12, -1.2, -3.0], [28, 1.25, -1.9], [13, 3.1, -.4], [21, .15, 1.3]].map(([n, x, z], i) => { const c = add(n); c.root.position.set(X + x, 0, z); c.order(i * .1); return c; });
      return { step(dt, t) { const s = calm ? 9 : (t * 3.2) % 16 - 7; L.forEach((c, i) => { const x = c.root.position.x - X, g = Math.exp(-Math.pow((x - s) * .5, 2)); c.U.gain.value = damp(c.U.gain.value, (i === 4 ? .98 : .74) + g * .45, 9, dt); c.U.sweep.value = calm ? -1 : (s - x) / c.W + .8; c.root.rotation.y = Math.sin(t * .35 + i) * .07; c.step(dt); }); } };
    });
    // 3 service: up on the lift
    at(3, [0, 2.3, 10.6], [0, 1.5, 0], (X, add) => {
      const c = add(39); c.root.position.set(X, 0, 0); const yaw = -.62; const lift = m => { const g = new THREE.Group(), arms = new THREE.Group(); g.position.set(X, 0, .1); g.rotation.y = yaw; if (m) g.scale.y = -1; scene.add(g); g.add(arms); for (const z of [-1.75, 1.75]) { box(g, 0, 1.9, z, .24, 3.8, .20, metal); box(g, 0, .03, z, .75, .06, .52, ink); box(arms, 0, .1, z * .93, .34, .4, .2, ink); box(arms, 0, -.02, z * .62, .16, .09, 1.0, steel); } return arms; };
      const A = [lift(0), lift(1)]; let y = 0, vy = 0;
      return { step(dt, t) { const u = calm ? 4 : t % 12, tgt = u < 8.4 && u > .8 ? 1.12 : 0; vy = damp(vy, clamp((tgt - y) * 2.4, -.55, .5), 4, dt); const p = y; y = calm ? 1.12 : Math.max(0, y + vy * dt); c.lift(y); for (const a of A) a.position.y = .16 + y; if (p > .004 && y <= .004) c.vy -= 2.6; c.U.gain.value = 1; sweep(c, t, 7); c.step(dt); } };
    });
    // 4 calculator: sixty months round a slowly turning floor
    at(4, [0, 3.0, 10.4], [0, .8, 0], (X, add) => {
      const c = add(44); c.root.position.set(X, .1, 0); const N = 60, im = new THREE.InstancedMesh(new THREE.BoxGeometry(.13, 1, .13), new THREE.MeshStandardMaterial({ roughness: .4 }), N), o = new THREE.Object3D(), on = new THREE.Color('#ec1c24'), off = new THREE.Color('#3a3d42'), hh = new Float32Array(N); scene.add(im); im.frustumCulled = false; for (let i = 0; i < N; i++) im.setColorAt(i, off);
      return { step(dt, t) { const u = calm ? 60 : clamp((t % 9) / 6.5, 0, 1) * N; for (let i = 0; i < N; i++) { hh[i] = damp(hh[i], i < u ? .16 + .42 * (1 - i / N) : .05, 7, dt); const a = i / N * Math.PI * 2 - 2.2 + (calm ? 0 : t * .05); o.position.set(X + Math.cos(a) * 3.0, hh[i] / 2, Math.sin(a) * 2.7); o.rotation.y = -a; o.scale.set(1, hh[i], 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, i < u ? on : off); } im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; c.root.rotation.y = Math.sin(t * .5) * .2; c.U.gain.value = 1; sweep(c, t, 5); c.step(dt); } };
    });
    // 5 test drive: the road runs under the car
    at(5, [0, 2.2, 8.4], [0, .86, 0], (X, add) => {
      const c = add(8, { wheels: W8 }); c.root.position.set(X, 0, 0); const hd = Math.atan2(c.dir.y, c.dir.x);
      const road = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { s: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 q; uniform float s; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } void main(){ vec2 p=vec2(q.x*26.+s,q.y*6.4); float a=smoothstep(0.,.28,q.x)*smoothstep(1.,.80,q.x)*smoothstep(0.,.05,q.y)*smoothstep(1.,.95,q.y); vec3 c=vec3(.085,.087,.094)+(h(floor(p*vec2(5.,34.)))-.5)*.035; float e=step(abs(p.y-.55),.06)+step(abs(p.y-5.85),.06); c=mix(c,vec3(.86),clamp(e,0.,1.)); c=mix(c,vec3(.95,.70,.16),step(fract(p.x/4.4),.5)*step(abs(p.y-1.25),.07)); gl_FragColor=vec4(c,a*.8); }` }));
      road.rotation.set(-Math.PI / 2, 0, -hd); road.position.set(X, .006, 0); road.renderOrder = .5; scene.add(road);
      // light streaks passing by
      const S = 26, sm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ff5b50', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: 2 }), S), o = new THREE.Object3D(), sd = [...Array(S)].map((_, i) => [Math.random() * 30, .25 + Math.random() * 2.6, -3.4 - Math.random() * 1.6, 1.4 + Math.random() * 2.6, .6 + Math.random()]); sm.frustumCulled = false; scene.add(sm); let sp = 12, run = 0;
      return { step(dt, t) { const g = 13 + 5 * Math.sin(t * .5); sp = calm ? 0 : g; run += sp * dt; road.material.uniforms.s.value = -run % 440 * 1; const z = calm ? 0 : Math.sin(t * .62) * .32; c.root.position.set(X + Math.sin(t * .5) * .25, 0, z); c.root.rotation.y = calm ? 0 : Math.cos(t * .62) * .06; if (!calm && Math.random() < dt * 6) c.vy += (Math.random() - .5) * 1.6; c.U.spin.value = calm ? 0 : 1; c.U.gain.value = 1.02; sweep(c, t, 2.2); c.step(dt);
        sd.forEach((d, i) => { const x = 13 - ((d[0] + run * d[4]) % 30); o.position.set(X + x, d[1], d[2]); o.scale.set(d[3] * (calm ? .2 : 1), .014, 1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); }); sm.instanceMatrix.needsUpdate = true; } };
    });

    let f = 0, goal = 0; const P = new THREE.Vector3(), Q = new THREE.Vector3(), clk = st.map(() => 0);
    v.api = { go(i) { goal = clamp(i, 0, st.length - 1); if (calm) { f = Math.round(goal); redraw(v); } } };
    let k = 1, wide = true; const NARROW = [.80, .92, 1.06, .88, .98, .84];
    return {
      scene, cam, api: v.api,
      fit(a, w, h) { wide = a > 1.25; k = wide ? 1.04 : clamp(1.42 / a, 1, 1.9); if (wide) cam.setViewOffset(w, h, -w * .19, 0, w, h); else cam.clearViewOffset(); },
      update(dt, t) {
        f = calm ? f : damp(f, goal, 3.2, dt); const i = clamp(Math.floor(f), 0, st.length - 1), j = Math.min(st.length - 1, i + 1), u = f - i, a = st[i], b = st[j];
        const al = (n, z) => mix(a[n][z], b[n][z], ease(0, 1, u)), X = mix(a.X, b.X, u);
        st.forEach((s, n) => { const d = Math.abs(n - f); if (d < 1.6) s.cars.forEach(c => c.load()); if (d < 1.15) { clk[n] += Math.min(dt, .05); s.step(Math.min(dt, .05), calm ? 2 : clk[n]); } });
        const arc = Math.sin(u * Math.PI), az = v.px * .42 + Math.sin(t * .33) * (calm ? 0 : .11), r = al('pos', 2) * k * (wide ? 1 : mix(NARROW[i], NARROW[j], ease(0, 1, u))) + arc * 1.6;
        P.set(X + Math.sin(az) * r + al('pos', 0), al('pos', 1) * Math.sqrt(k) - v.py * .9 + arc * .5, Math.cos(az) * r); Q.set(X + al('look', 0), al('look', 1), 0); cam.position.copy(P); cam.lookAt(Q);
      }
    };
  });
  return v;
}

/* ================= sell: your own vehicle, drawn as you describe it ================= */
export function sell(canvas, handle) {
  const v = view(canvas, () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1.3, .1, 60); scene.environment = env('day'); sun(scene, 1.7, 4, 7, 5);
    const spin = turntable(handle, v, -.6), pool = {}; let color = '#8a9097', cur, next = null, y = 0, vy = 0, dist = 11;
    const get = n => pool[n] ||= addCar(scene, n, color);
    cur = get('suv');
    v.api = { body(n) { if (!SPEC[n] || (next || cur).type === n) return; for (const q in pool) if (pool[q] !== cur) pool[q].root.visible = false; next = get(n); next.paint(color); next.root.visible = false; if (calm) { cur.root.visible = false; cur = next; next = null; cur.root.visible = true; } redraw(v); }, paint(h) { color = h; cur.paint(h); if (next) next.paint(h); redraw(v); } };
    let swap = 0;
    return {
      scene, cam, api: v.api, fit(a) { dist = clamp(15 / a, 10, 19); },
      update(dt) {
        spin.step(dt, .14);
        // the old one is lifted away, the new one is set down on its springs
        if (next) { swap += dt; y += swap * swap * 60 * dt; if (y > 5) { cur.root.visible = false; cur.root.position.y = 0; cur = next; next = null; cur.root.visible = true; y = 1.5; vy = 0; swap = 0; } }
        else if (y > 0) { vy -= 9.8 * dt; y += vy * dt; if (y <= 0) { y = 0; cur.kick(clamp(vy * .16, -.8, 0)); vy = 0; } }
        cur.root.position.y = y; cur.sh.position.y = .012 - y; cur.sh.material.opacity = .85 * Math.exp(-y * .9); cur.droop(Math.min(.09, y * .5));
        cur.root.rotation.y = spin.yaw; cur.steer(clamp(spin.vel * .2, -.4, .4) + .12); cur.step(Math.min(dt, .05), 0, clamp(-spin.acc * .8, -5, 5)); cur.lamps(.8, .3);
        cam.position.set(v.px * 2.4, 2.0 - v.py * .9, dist); cam.lookAt(0, .74, 0);
      }
    };
  });
  return v;
}

/* ================= visit: the drive up Highway 35 ================= */
export function road(canvas) {
  const v = view(canvas, () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 2, .1, 260); scene.environment = env('dusk'); sun(scene, 1.1, 8, 2.5, .5).color.set('#ffb184');
    const load = new THREE.TextureLoader(), done = () => redraw(v), sky = load.load('img/road.jpg', done); sky.colorSpace = THREE.SRGBColorSpace; sky.repeat.set(1, .475); sky.offset.set(0, .525);
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(262, 70), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false })); bg.rotation.y = -Math.PI / 2; bg.position.set(170, 33.6, 0); scene.add(bg);
    const U = { s: { value: 0 } };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 240), new THREE.ShaderMaterial({ toneMapped: false, uniforms: U, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 w; uniform float s; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float x=w.x+s, z=w.z, d=length(w.xz-cameraPosition.xz), az=abs(z); vec3 V=normalize(w-cameraPosition); float g=pow(1.-abs(V.y),7.);
        vec3 grass=mix(vec3(.17,.12,.075),vec3(.30,.22,.10),n(vec2(x*.35,z*.7))*.7+n(vec2(x*2.,z*3.))*.3); grass=mix(grass,vec3(.15,.17,.07),smoothstep(9.,5.,az)*.6);
        float k=n(vec2(x*1.2,z*5.))*.5+n(vec2(x*9.,z*22.))*.5; vec3 tar=vec3(.105,.085,.095)*(.75+k*.5); float wet=smoothstep(.35,.75,n(vec2(x*.22,z*.9))); tar+=vec3(.80,.33,.22)*g*(.40+.45*wet)*exp(-z*z*.02)+vec3(.30,.13,.16)*g*.5;
        float dash=smoothstep(.09,.07,abs(z+.0))*step(fract(x/9.),.42), ed=smoothstep(.08,.06,abs(az-3.75)); tar=mix(tar,vec3(.98,.70,.14),dash); tar=mix(tar,vec3(.90,.84,.82),ed*.9);
        vec3 c=mix(tar,mix(vec3(.24,.20,.18)*(.6+n(vec2(x*6.,z*6.))*.8),grass,smoothstep(5.2,6.2,az)),smoothstep(4.3,4.5,az)); vec3 fog=mix(vec3(.56,.30,.27),vec3(.98,.55,.24),exp(-V.z*V.z*60.)); c=mix(c,fog,1.-exp(-pow(d/88.,1.6))); gl_FragColor=vec4(c,1.); }` }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(88, 0, 0); scene.add(ground);
    const tt = load.load('img/tree.png', done); tt.colorSpace = THREE.SRGBColorSpace; const LEN = 150, things = [];
    for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, h = 5.5 + (i * 7 % 5) * .9, m = new THREE.Mesh(new THREE.PlaneGeometry(h * .98, h), new THREE.MeshBasicMaterial({ map: tt, transparent: true, alphaTest: .25, toneMapped: false, color: new THREE.Color().setHSL(.03, .25, .55 + (i * 3 % 4) * .06) })); m.rotation.y = -Math.PI / 2; if (i % 3) m.scale.x = -1; scene.add(m); things.push({ m, x: i * LEN / 16 + (i * 5 % 4), z: s * (10 + (i * 11 % 7) * 1.7), y: h / 2 - .12, tree: 1 }); }
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, .95, .11), new THREE.MeshBasicMaterial({ color: '#d9c6be', toneMapped: false }), 30), cat = new THREE.InstancedMesh(new THREE.PlaneGeometry(.07, .13), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false, side: 2 }), 30), o = new THREE.Object3D(); post.frustumCulled = cat.frustumCulled = false; scene.add(post, cat);
    // the highway sign with the real address
    const k = document.createElement('canvas'); k.width = 1024; k.height = 512; const c2 = k.getContext('2d'); c2.fillStyle = '#0b5a34'; c2.fillRect(0, 0, 1024, 512); c2.strokeStyle = '#fff'; c2.lineWidth = 12; c2.beginPath(); c2.roundRect(20, 20, 984, 472, 40); c2.stroke(); c2.fillStyle = '#fff'; c2.textAlign = 'center'; c2.font = '700 150px "Barlow Condensed","Arial Narrow",sans-serif'; c2.fillText('Hwy 35 N', 512, 190); c2.font = '600 92px "Barlow Condensed","Arial Narrow",sans-serif'; c2.fillText('at Hwy 115 N', 512, 300); c2.fillText('3341 · Shine Auto Sales', 512, 420);
    const st = new THREE.CanvasTexture(k); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8; const sign = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: '#8d8f93', roughness: .4, metalness: 1 }); const pl = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshBasicMaterial({ map: st, toneMapped: false, color: '#e6dcd6' })); pl.rotation.y = -Math.PI / 2; pl.position.y = 4.1; sign.add(pl); for (const z of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 5.2, 12), pm); p.position.set(.08, 2.6, z); sign.add(p); } scene.add(sign);
    const c = addCar(scene, 'suv', '#e6e7e9', .9), rig = { z: 1.9, pz: 1.9 }; let s = 0, a = 2;
    return {
      scene, cam, fit(q) { a = q; if (q > 1.2) cam.setViewOffset(q, 1, -q * .16, 0, q, 1); else cam.clearViewOffset(); cam.fov = q > 1.2 ? 34 : 44; },
      update(dt, t) {
        const sp = calm ? 0 : 19; s += sp * dt; if (calm) s = 60; U.s.value = s % 9000;
        for (const q of things) { const x = ((q.x - s) % LEN + LEN) % LEN - 14; q.m.position.set(x, q.y, q.z); q.m.rotation.z = Math.sin(t * 1.1 + q.x) * .012; }
        for (let i = 0; i < 30; i++) { const x = ((Math.floor(i / 2) * 11 - s) % 165 + 165) % 165 - 10; o.position.set(x, .47, i % 2 ? 5 : -5); o.rotation.set(0, 0, 0); o.updateMatrix(); post.setMatrixAt(i, o.matrix); o.position.set(x - .04, .74, i % 2 ? 5 : -5); o.rotation.y = -Math.PI / 2; o.updateMatrix(); cat.setMatrixAt(i, o.matrix); } post.instanceMatrix.needsUpdate = cat.instanceMatrix.needsUpdate = true;
        const sx = ((60 - s) % 230 + 230) % 230 - 14; sign.position.set(calm ? 30 : sx, 0, a > 1.2 ? 7.4 : 6.6); sign.visible = calm || sx < 150;
        rig.z = 1.9 + Math.sin(t * .4) * .28; const vz = (rig.z - rig.pz) / dt; rig.pz = rig.z; c.root.position.set(0, 0, rig.z); c.root.rotation.y = calm ? 0 : clamp(-vz / 19, -.05, .05); c.roll(sp * dt); if (!calm && Math.random() < dt * 6) c.kick((Math.random() - .5) * .15); c.step(Math.min(dt, .05), Math.sin(t * .7) * .6, -Math.sin(t * .4) * 1.4); c.lamps(1.4, .75);
        cam.position.set(-9.4, 2.15 - v.py * .5 + (calm ? 0 : Math.sin(t * 1.7) * .012), rig.z * .35 + v.px * 1.6); cam.lookAt(14, 1.35, rig.z * .55);
      }
    };
  });
  return v;
}
export const refresh = () => { for (const v of views) v.dirty = true; kick(); };
// runs the scenes on screen forward by hand, for checking
export function advance(sec) { for (let i = 0; i < sec * 60; i++) { T += 1 / 60; for (const v of views) if (v.on) draw(v, 1 / 60, T); } }
export const stats = () => ({ quality, calls: gl.info.render.calls, tris: gl.info.render.triangles });
