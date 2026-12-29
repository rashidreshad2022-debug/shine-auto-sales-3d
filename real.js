// Shine Auto Sales: photographs of real cars, given real depth.
// Each cut-out photo is bent onto a car-shaped relief: the near wheel is closest, the body runs back from it,
// and every wheel stands on the same floor. So the car turns, casts a shadow and mirrors in the floor like an object.
import * as THREE from 'three';
// w/h of the picture, then the ground points: near wheel x, left x, left y, right x, right y (parts of the picture)
export const CUT = {
hero:[2.267,.594,.129,.031,.921,.113],
1:[1.734,.36,.188,.229,.571,.052],2:[1.668,.383,.07,.246,.614,.1],3:[1.585,.317,.149,.264,.531,.071],4:[1.622,.372,.063,.245,.547,.086],5:[1.602,.22,.039,.319,.427,.021],6:[.985,.206,.034,.243,.865,.054],7:[1.217,.349,.067,.238,.589,.07],8:[1.661,.304,.138,.313,.539,.054],9:[1.42,.34,.067,.207,.507,.059],
10:[1.769,.455,.091,.254,.869,.121],11:[1.646,.371,.203,.238,.535,.036],12:[1.825,.473,.089,.169,.888,.094],13:[1.853,.441,.271,.166,.644,.083],14:[1.478,.3,.068,.247,.545,.106],15:[1.86,.396,.069,.244,.595,.104],16:[2.026,.464,.085,.203,.643,.111],17:[1.667,.453,.083,.202,.662,.092],18:[1.723,.439,.267,.256,.634,.14],19:[1.678,.364,.07,.215,.554,.104],
20:[1.828,.41,.064,.163,.604,.08],21:[2.119,.422,.091,.215,.62,.106],22:[2.155,.463,.092,.177,.677,.094],23:[1.911,.425,.071,.229,.653,.089],24:[1.983,.438,.267,.231,.639,.071],25:[1.759,.392,.22,.225,.6,.08],26:[1.782,.283,.115,.235,.5,.006],27:[1.07,.284,.07,.247,.876,.091],28:[1.67,.392,.077,.175,.871,.066],29:[1.699,.397,.063,.2,.87,.088],
30:[1.802,.36,.192,.247,.532,.071],31:[1.983,.389,.078,.175,.862,.083],32:[2.192,.448,.081,.167,.683,.089],33:[1.676,.429,.1,.169,.878,.079],34:[1.796,.419,.085,.157,.871,.06],35:[1.859,.462,.092,.144,.88,.095],36:[1.78,.41,.067,.19,.872,.077],37:[1.887,.465,.082,.148,.879,.093],38:[2.113,.431,.077,.176,.735,.09],39:[1.781,.463,.106,.15,.863,.115],
40:[1.683,.395,.078,.215,.588,.102],41:[2.147,.485,.092,.176,.659,.104],42:[1.986,.509,.098,.189,.872,.09],43:[1.761,.479,.087,.153,.685,.092],44:[2.304,.483,.081,.175,.721,.091],45:[1.886,.471,.078,.163,.856,.111],46:[1.929,.477,.101,.136,.87,.075],47:[1.594,.355,.058,.229,.875,.081],48:[2.118,.474,.3,.181,.686,.081],49:[1.74,.562,.35,.043,.727,.286],
50:[1.475,.687,.419,.017,.852,.303],51:[1.621,.517,.304,.023,.689,.028],52:[1.483,.641,.347,.169,.807,.363],53:[1.65,.348,.18,.263,.609,.087],54:[1.488,.288,.06,.306,.493,.024],55:[1.401,.283,.057,.299,.558,.054]};
const TALL = { Sedan: 1.5, Coupe: 1.45, Convertible: 1.42, Hatchback: 1.55, SUV: 1.8, Truck: 1.95, Van: 1.95, Commercial: 2.55, Wagon: 1.6 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TILT = .2; // the photographer's camera looked down by about this much
const loader = new THREE.TextureLoader(); loader.crossOrigin = 'anonymous';
let blob; const soft = () => { if (blob) return blob; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(27, 27, 74, 74); x.filter = 'blur(5px)'; x.globalAlpha = .55; x.fillRect(31, 31, 66, 66); return blob = new THREE.CanvasTexture(c); };
export const glowTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.12, 'rgba(255,255,255,.75)'); g.addColorStop(.35, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return t = new THREE.CanvasTexture(c); }; })();

export function realCar(scene, n, { tall, wheels = [], lamps = [], ready } = {}) {
  const [asp, nx, lx, ly, rx, ry] = CUT[n], car = window.CARS?.find(c => c.n === n), H = tall || TALL[car?.body] || 1.6, W = H * asp;
  const rise = u => { // height of the ground line in the picture at column u
    const s = (a, x0, y0) => Math.min(y0 * 1.12, Math.max(0, (nx - a) / (nx - x0)) * y0); return u < nx ? s(u, lx, ly) : s(u, rx, Math.max(ry, .05)); };
  const avg = u => { let t = 0; for (let i = -6; i <= 6; i++) t += rise(Math.min(1, Math.max(0, u + i * .05))); return t / 13; }, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const lie = (u, v) => { const k = ss(.12, .62, v); return rise(u) * (1 - k) + avg(u) * k; }; // the upper body is rounder than the ground line
  const sx = 56, sy = 20, geo = new THREE.PlaneGeometry(1, 1, sx, sy), p = geo.attributes.position, v3 = [];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, v = p.getY(i) + .5, g = lie(u, v) * H, up = Math.max(0, v - .45) / .55; // glass and roof lean back
    v3.push([(u - .5) * W, v * H - g, -g / TILT - up * up * .42]);
  }
  let zc = 0; const dl = rise(0) * H / TILT, dr = rise(1) * H / TILT; zc = -(dl + dr) / 2;
  v3.forEach((q, i) => p.setXYZ(i, q[0], q[1], q[2] - zc)); geo.computeBoundingSphere();
  const U = { map: { value: null }, gain: { value: 1 }, sweep: { value: -1 }, tint: { value: new THREE.Color('#fff') }, spin: { value: 0 }, fade: { value: 0 }, wa: { value: new THREE.Vector4(...(wheels[0] || [9, 9, 1, 1])) }, wb: { value: new THREE.Vector4(...(wheels[1] || [9, 9, 1, 1])) }, mir: { value: 0 } };
  const mat = mir => new THREE.ShaderMaterial({ transparent: true, side: 2, toneMapped: false, uniforms: { ...U, mir: { value: mir } },
    vertexShader: 'varying vec2 q; varying float hy; void main(){ q=uv; hy=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float gain,sweep,spin,mir,fade; uniform vec3 tint; uniform vec4 wa,wb; varying vec2 q; varying float hy;
    vec4 wheel(vec4 c,vec4 w){ vec2 d=(q-w.xy)/w.zw; float r=length(d); if(r>1.||spin<.02) return c; vec4 s=vec4(0.); for(int i=0;i<14;i++){ float a=(float(i)-6.5)*.085*spin; s+=texture2D(map,w.xy+vec2(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a))*w.zw); } return mix(s/14.,c,smoothstep(.90,1.,r)); }
    void main(){ vec4 t=texture2D(map,q); t=wheel(t,wa); t=wheel(t,wb); if(t.a<.06) discard; vec3 c=pow(t.rgb,vec3(1.08));
      float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c*=mix(.62,1.,smoothstep(-.02,.30,q.y)); c*=tint*gain;
      float b=exp(-pow((q.x+q.y*.35-sweep)*6.5,2.)); c+=(pow(l,1.4)*.75+.05)*b*step(.32,q.y+b);
      float a=t.a*fade; if(mir>.5) a*=.62*smoothstep(1.35,.0,hy); gl_FragColor=vec4(c,a); }` });
  const root = new THREE.Group(), body = new THREE.Mesh(geo, mat(0)), refl = new THREE.Mesh(geo, mat(1)); refl.scale.y = -1; refl.renderOrder = -2; body.renderOrder = 5; root.add(refl, body);
  // contact shadow: the car's own footprint on the floor
  const L = [-W / 2, -dl], N = [(nx - .5) * W, 0], R = [W / 2, -dr], F = [L[0] + R[0] - N[0], L[1] + R[1]], sg = new THREE.BufferGeometry(), cx = (L[0] + R[0]) / 2, cz = (L[1] + R[1]) / 2, big = 1.42;
  sg.setAttribute('position', new THREE.Float32BufferAttribute([L, N, R, F].flatMap(([a, b]) => [cx + (a - cx) * big, .012, cz + (b - cz) * big - zc]), 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const sh = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: soft(), transparent: true, depthWrite: false, side: 2, toneMapped: false, opacity: 0 })); sh.renderOrder = 1; root.add(sh); scene.add(root);
  const at = (u, v) => { const g = lie(u, v) * H, up = Math.max(0, v - .45) / .55; return new THREE.Vector3((u - .5) * W, v * H - g, -g / TILT - up * up * .42 - zc + .06); };
  const lit = lamps.flatMap(([u, v, s]) => [0, 1].map(m => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false, color: '#dfeaff', opacity: 0 })); g.position.copy(at(u, v)); if (m) g.position.y *= -1; g.scale.setScalar(s * (m ? .8 : 1)); g.renderOrder = m ? -1 : 6; g.m = m; root.add(g); return g; }));
  const faceRight = nx < .5 || dl > dr, dir = new THREE.Vector2(faceRight ? N[0] - L[0] : N[0] - R[0], faceRight ? dl : dr).normalize();
  const o = { n, root, body, refl, sh, U, W, H, dir, y: 0, on: false, kick: 0, vy: 0,
    order(k) { body.renderOrder = 5 + k; }, lamps(k) { for (const g of lit) g.material.opacity = k * (g.m ? .35 : 1); },
    lift(y) { o.y = y; },
    step(dt) { if (dt > .2) o.vy = o.kick = 0; else { const h = dt / 2; for (let i = 0; i < 2; i++) { o.vy += (-150 * o.kick - 11 * o.vy) * h; o.kick += o.vy * h; } } if (o.on) U.fade.value = calm ? 1 : Math.min(1, U.fade.value + dt * 2.6); body.position.y = o.y + o.kick * .06; refl.position.y = -o.y - o.kick * .06; sh.material.opacity = .95 * U.fade.value * Math.exp(-o.y * .55); },
    load() { if (o.busy) return; o.busy = true; const tx = loader.load(`img/cut/car-${n === 'hero' ? n : String(n).padStart(2, '0')}.webp`, t => { t.anisotropy = 8; t.premultiplyAlpha = false; U.map.value = t; o.on = true; ready?.(); }); o.tex = tx; },
    drop() { o.tex?.dispose(); U.map.value = null; U.fade.value = 0; o.on = o.busy = false; } };
  return o;
}

/* the showroom: dark ribbed siding like the dealership's own building, a light line, a polished floor */
export function showroom(scene, long = 220, mid = 70, back = -6.4) {
  const V = 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', N = 'float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }';
  const U = { gap: { value: 28 }, red: { value: 1 } };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(long, 26), new THREE.ShaderMaterial({ toneMapped: false, uniforms: U, vertexShader: V, fragmentShader: `varying vec3 w; uniform float gap,red; ${N} void main(){ float y=abs(w.y), x=mod(w.x+gap*.5,gap)-gap*.5; float f=fract(w.x*1.9), rib=smoothstep(0.,.10,f)*smoothstep(1.,.80,f); vec3 c=vec3(.030,.031,.035)*(.55+.45*rib);
    float line=abs(y-4.15), pool=exp(-x*x*.028); c+=vec3(.86,.055,.075)*(.05+.40*pool)*exp(-line*.85)*(.45+.55*rib)*step(y,4.3); c+=vec3(.5,.52,.56)*.26*pool*exp(-pow((y-1.6)*.5,2.))*(.4+.6*rib);
    float core=smoothstep(.055,.03,line); c=mix(c,mix(vec3(1.,.16,.17),vec3(1.,.93,.90),pool),core*(.45+.55*pool)*(w.y>0.?1.:.22)); c+=(h(gl_FragCoord.xy)-.5)*.010; gl_FragColor=vec4(c,1.); }` }));
  wall.position.set(mid, 0, back); wall.renderOrder = -10; scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(long, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: U, vertexShader: V, fragmentShader: `varying vec3 w; uniform float gap; ${N} void main(){ vec3 e=normalize(cameraPosition-w); float x=mod(w.x+gap*.5,gap)-gap*.5, pool=exp(-(x*x*.05+w.z*w.z*.05)); vec3 c=vec3(.024,.025,.028)+vec3(.150,.146,.152)*pool+vec3(.09,.006,.01)*exp(-(x*x*.02+pow(w.z+5.5,2.)*.14)); c+=(h(floor(w.xz*90.))-.5)*.012*pool; float a=mix(.93,.60,pow(1.-e.y,3.)); gl_FragColor=vec4(c,a); }` }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(mid, 0, back + 20); floor.renderOrder = 0; scene.add(floor); return U;
}
