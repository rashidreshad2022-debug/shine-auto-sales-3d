// Shine Auto Sales: the 3D vehicles. Each one is drawn from curves, so there is no model file to download.
// buildCar('suv', '#c4161c') -> { root, sprung, paint(hex), roll(metres), step(dt, forward, sideways), lamps(head, tail), steer(a) }
import * as THREE from 'three';

const mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const curve = p => x => {
  const n = p.length;
  if (x <= p[0][0]) return p[0][1];
  if (x >= p[n - 1][0]) return p[n - 1][1];
  let i = 0; while (x > p[i + 1][0]) i++;
  const sl = j => j < 0 || j > n - 2 ? null : (p[j + 1][1] - p[j][1]) / (p[j + 1][0] - p[j][0]);
  const tan = j => { const a = sl(j - 1), b = sl(j); return a === null ? b : b === null ? a : a * b <= 0 ? 0 : (a + b) / 2; };
  const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * tan(i) + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * tan(i + 1);
};

/* F/R axle, k wheel size, x0/x1 rear and front end, top/belt/wide/waist curves along the length,
   ga side windows, gb windscreen and rear glass, dl doors, rg tailgate glass, spokes = wheel design */
export const SPEC = {
  coupe: { F: 1.50, R: -1.38, k: 1.02, x0: -2.28, x1: 2.34, hub: [.80, .82], sill: .175, roof: .55, nose: .26, tail: .14, cy: [.60, .47], spokes: 5,
    top: [[-2.4, .97], [-2.2, 1.02], [-1.9, 1.035], [-1.5, 1.09], [-.95, 1.29], [-.5, 1.365], [-.1, 1.36], [.22, 1.265], [.78, 1.005], [1.2, .965], [1.8, .915], [2.4, .80]],
    belt: [[-2.4, .92], [-1.6, .975], [-.9, .93], [.2, .90], [.9, .90], [1.5, .875], [2, .82], [2.4, .72]],
    wide: [[-2.4, .85], [-2, .92], [-1.38, .965], [-.5, .915], [.3, .90], [1.1, .925], [1.5, .945], [2, .905], [2.4, .84]],
    waist: [[-2, 0], [-1.2, .01], [-.2, .03], [.6, .026], [1.2, .006], [2, 0]],
    ga: [-1.18, .66, .925, -9], gb: [.02, .80, -1.72, -.82], dl: [.78, -.56, -9, .25], yh: .70, yt: .87, clad: 0, bed: -9, tv: 0, rg: [0, 0, 0, 0], mir: [.58, .985, .985] },
  sedan: { F: 1.42, R: -1.38, k: .97, x0: -2.32, x1: 2.28, hub: [.765, .765], sill: .20, roof: .575, nose: .30, tail: .16, cy: [.55, .46], spokes: 10,
    top: [[-2.45, 1.0], [-2.25, 1.06], [-1.8, 1.10], [-1.5, 1.165], [-.9, 1.40], [-.35, 1.465], [.02, 1.45], [.38, 1.33], [.98, 1.035], [1.4, .985], [1.9, .91], [2.4, .775]],
    belt: [[-2.45, .93], [-1.5, .985], [-.5, .95], [.5, .93], [1, .92], [1.5, .885], [2, .81], [2.4, .69]],
    wide: [[-2.45, .81], [-2, .875], [-1.3, .915], [0, .905], [1.3, .915], [1.9, .875], [2.4, .80]], waist: [[-2, 0], [-1, .012], [.4, .018], [1.4, 0]],
    ga: [-1.42, .84, .965, -.20], gb: [.12, .965, -1.62, -.88], dl: [.84, -.20, -1.10, .275], yh: .675, yt: .885, clad: 0, bed: -9, tv: 0, rg: [0, 0, 0, 0], mir: [.70, 1.0, .965] },
  hatch: { F: 1.24, R: -1.24, k: .93, x0: -1.86, x1: 1.98, hub: [.735, .735], sill: .20, roof: .565, nose: .30, tail: .14, cy: [.70, .46], spokes: 5,
    top: [[-2.0, 1.36], [-1.75, 1.44], [-1.2, 1.51], [-.4, 1.54], [.02, 1.51], [.40, 1.37], [.96, 1.09], [1.3, 1.01], [1.7, .93], [2.1, .79]],
    belt: [[-2, 1.02], [-1.2, 1.02], [-.4, .975], [.5, .95], [1, .94], [1.4, .89], [1.8, .81], [2.1, .70]],
    wide: [[-2, .80], [-1.6, .855], [-1.2, .885], [0, .87], [1.2, .885], [1.7, .85], [2.1, .78]], waist: [[-2, 0], [-1, .012], [.4, .018], [1.2, 0]],
    ga: [-1.52, .82, .985, -.20], gb: [.12, .95, -9, -9], dl: [.80, -.20, -.98, .275], yh: .70, yt: .95, clad: 0, bed: -9, tv: 1, rg: [1.06, 1.36, .55, 1], mir: [.66, 1.02, .93] },
  wagon: { F: 1.42, R: -1.38, k: .98, x0: -2.36, x1: 2.28, hub: [.765, .765], sill: .21, roof: .585, nose: .30, tail: .12, cy: [.70, .46], spokes: 10, rails: 1,
    top: [[-2.5, 1.34], [-2.3, 1.41], [-1.7, 1.475], [-.7, 1.51], [-.05, 1.485], [.36, 1.35], [.98, 1.045], [1.4, .99], [1.9, .915], [2.4, .78]],
    belt: [[-2.5, .985], [-1.5, .985], [-.5, .955], [.5, .935], [1, .925], [1.5, .89], [2, .815], [2.4, .695]],
    wide: [[-2.5, .83], [-2, .885], [-1.3, .915], [0, .905], [1.3, .915], [1.9, .875], [2.4, .80]], waist: [[-2, 0], [-1, .012], [.4, .018], [1.4, 0]],
    ga: [-2.12, .84, .97, -.20], gb: [.10, .965, -9, -9], dl: [.84, -.20, -1.12, .28], yh: .68, yt: .92, clad: 0, bed: -9, tv: 0, rg: [1.03, 1.33, .56, 1], mir: [.70, 1.0, .965] },
  suv: { F: 1.40, R: -1.38, k: 1.10, x0: -2.22, x1: 2.24, hub: [.785, .785], sill: .29, roof: .65, nose: .22, tail: .10, cy: [.82, .63], spokes: 5, rails: 1,
    top: [[-2.35, 1.56], [-2.1, 1.65], [-1.5, 1.72], [-.5, 1.745], [.0, 1.715], [.36, 1.58], [.90, 1.25], [1.3, 1.195], [1.85, 1.135], [2.35, 1.02]],
    belt: [[-2.35, 1.14], [-1.4, 1.13], [-.4, 1.10], [.5, 1.09], [1, 1.09], [1.5, 1.065], [2, 1.0], [2.35, .91]],
    wide: [[-2.35, .88], [-1.9, .925], [-1.36, .955], [0, .935], [1.38, .955], [1.85, .925], [2.35, .87]], waist: [[-2, 0], [-1, .016], [.4, .022], [1.4, 0]],
    ga: [-1.96, .77, 1.115, -.22], gb: [.10, .90, -9, -9], dl: [.80, -.22, -1.08, .37], yh: .885, yt: 1.05, clad: 1, bed: -9, tv: 1, rg: [1.18, 1.54, .60, 1], mir: [.65, 1.17, 1.0] },
  van: { F: 1.52, R: -1.45, k: 1.0, x0: -2.42, x1: 2.32, hub: [.80, .80], sill: .21, roof: .68, nose: .32, tail: .08, cy: [.80, .52], spokes: 10, cargo: 1,
    top: [[-2.55, 1.78], [-2.3, 1.86], [-1.6, 1.90], [-.4, 1.91], [.22, 1.86], [.62, 1.66], [1.25, 1.19], [1.6, 1.06], [2.0, .95], [2.45, .80]],
    belt: [[-2.55, 1.08], [-1.4, 1.08], [-.4, 1.05], [.6, 1.0], [1.3, .96], [1.7, .89], [2.1, .81], [2.45, .70]],
    wide: [[-2.55, .92], [-2, .95], [-1.3, .96], [0, .955], [1.4, .955], [2, .90], [2.45, .82]], waist: [[-2, 0], [-1, .012], [.4, .014], [1.4, 0]],
    ga: [.0, 1.10, 1.05, -9], gb: [.30, 1.215, -9, -9], dl: [1.03, -.02, -1.02, .27], yh: .715, yt: 1.0, clad: 0, bed: -9, tv: 1, rg: [1.14, 1.60, .62, 1], mir: [.90, 1.11, 1.02] },
  pickup: { F: 1.52, R: -1.78, k: 1.14, x0: -2.72, x1: 2.38, hub: [.80, .80], sill: .32, roof: .64, nose: .20, tail: .06, cy: [.72, .68], spokes: 6,
    top: [[-2.85, 1.17], [-.98, 1.18], [-.86, 1.24], [-.70, 1.68], [-.45, 1.765], [.1, 1.775], [.36, 1.72], [.70, 1.52], [1.08, 1.27], [1.5, 1.225], [2.0, 1.17], [2.5, 1.04]],
    belt: [[-2.85, 1.12], [-1, 1.13], [-.4, 1.13], [.6, 1.12], [1.1, 1.13], [1.6, 1.11], [2.1, 1.05], [2.5, .94]],
    wide: [[-2.85, .93], [-2.2, .96], [0, .95], [1.5, .965], [2, .95], [2.5, .90]], waist: [[-2, 0], [-1, .01], [.4, .016], [1.4, 0]],
    ga: [-.66, .98, 1.145, .10], gb: [.32, 1.075, -9, -9], dl: [.98, .10, -.72, .39], yh: .92, yt: .98, clad: 1, bed: -.90, tv: 1, rg: [0, 0, 0, 0], mir: [.86, 1.21, 1.05] }
};

/* ---------- body shell: cross-sections lofted along the length ---------- */
function hull(c) {
  const top = curve(c.top), belt = curve(c.belt), wide = curve(c.wide), waist = curve(c.waist);
  const section = x => {
    const T = top(x), B = belt(x), w = wide(x), g = sm(.03, .26, T - B), ze = mix(w * .6, c.roof, g), ye = T - mix(.018, .05, g), s = waist(x), b = c.sill;
    return [[w * .84, b], [w * .965, b + .05], [w * .985 - s * .4, b + .175], [w * .985 - s, mix(b + .175, B - .1, .5)], [w, B - .1], [w * .95, B - .012],
      [mix(mix(w * .95, ze, .5), w * .86, g), mix(mix(B, ye, .62), mix(B, ye, .5), g)], [ze, ye], [ze * .55, T - .008], [0, T]];
  };
  const KN = 9, SUB = 6, M = KN * SUB * 2 + 1, rows = [];
  const ring = (x, scale, cx, cy) => {
    const s = section(x), f0 = [...s, ...s.slice(0, -1).reverse().map(([z, y]) => [-z, y])], n = f0.length, out = [];
    for (let i = 0; i < M; i++) {
      const f = Math.min(i / SUB, n - 1.0001), j = Math.floor(f), t = f - j, a = f0[Math.max(0, j - 1)], b = f0[j], d = f0[j + 1], e = f0[Math.min(n - 1, j + 2)];
      const cr = q => .5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t);
      const z = cr(0) * scale, yy = cr(1), y = yy < cy ? yy : cy + (yy - cy) * scale, q = Math.min(1, Math.abs(z) / .9);
      let X = x + cx;
      X -= c.nose * sm(c.x1 - .9, c.x1 + .1, x) * Math.pow(q, 2.4);
      X += c.tail * sm(c.x0 + .7, c.x0 - .1, x) * Math.pow(q, 2.6);
      out.push([X, y, z, f <= KN ? f : 2 * KN - f]);
    }
    return out;
  };
  const cap = 10, n = 170;
  for (let i = cap; i > 0; i--) { const t = i / cap * Math.PI / 2; rows.push(ring(c.x0, Math.pow(Math.cos(t), .30) || .001, -.09 * Math.sin(t), c.cy[0])); }
  for (let i = 0; i <= n; i++) rows.push(ring(c.x0 + (c.x1 - c.x0) * i / n, 1, 0, 0));
  for (let i = 1; i <= cap; i++) { const t = i / cap * Math.PI / 2; rows.push(ring(c.x1, Math.pow(Math.cos(t), .36) || .001, .13 * Math.sin(t), c.cy[1])); }
  const nR = rows.length, pos = new Float32Array(nR * M * 3), nor = new Float32Array(nR * M * 3), kk = new Float32Array(nR * M), idx = [];
  for (let i = 0; i < nR; i++) for (let j = 0; j < M; j++) {
    const p = rows[i][j], a = rows[Math.min(nR - 1, i + 1)][j], b = rows[Math.max(0, i - 1)][j], d = rows[i][Math.min(M - 1, j + 1)], e = rows[i][Math.max(0, j - 1)], q = i * M + j;
    const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [d[0] - e[0], d[1] - e[1], d[2] - e[2]];
    const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1;
    pos.set(p.slice(0, 3), q * 3); nor.set(N.map(h => h / l), q * 3); kk[q] = p[3];
    if (i < nR - 1 && j < M - 1) idx.push(q, q + M, q + 1, q + 1, q + M, q + M + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('k', new THREE.BufferAttribute(kk, 1)); g.setIndex(idx);
  return { g, top };
}

/* ---------- which part of the shell a point belongs to: paint, glass, lamp, grille, seam ---------- */
const ZONES = `
  float bx(float v,float a,float b,float e){ return smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v)); }
  float ln(float v,float w){ float f=fwidth(v); return (1.-smoothstep(w,w+f*1.4,abs(v)))*clamp(w*2.4/max(f,1e-5),.0,1.); }
  float zR,zM,zC; vec3 zE;`;
const ZMAIN = `
  { float az=abs(vOb.z), x=vOb.x, y=vOb.y, kk=vK;
    float wF=distance(vOb.xy,W0.xz), wR=distance(vOb.xy,W0.yz), wd=min(wF,wR);
    if(az>.5&&wd<W0.w) discard;
    zR=PR.x; zM=PR.y; zC=1.; zE=vec3(0.);
    float xF=x-FR.x, xR=x-FR.y;
    float dx=DL.x-.05*smoothstep(.62,.3,y), dr=DL.y, d2=DL.z+.30*smoothstep(.80,.42,y-DL.w+.27);
    float side=bx(kk,5.22,6.8,.02)*bx(x,GA.x,GA.y,.006)*step(GA.z,y);
    side*=1.-bx(x,GA.w-.04,GA.w+.03,.004); side*=1.-bx(x,DL.z-.04,DL.z+.03,.004);
    float ws=step(7.12,kk)*bx(x,GB.x,GB.y,.006)*step(az,.68), rw=step(7.12,kk)*bx(x,GB.z,GB.w,.006)*step(az,.62);
    float rg=RG.w*step(xR,-1.95)*bx(y,RG.x,RG.y,.004)*step(az,RG.z), rgt=RG.w*step(xR,-1.95)*bx(y,RG.x-.03,RG.y+.02,.004)*step(az,RG.z+.03);
    float glass=max(max(side,rg),max(ws,rw));
    float trim=max(max(bx(kk,5.12,6.9,.02)*bx(x,GA.x-.05,GA.y+.05,.006)*step(GA.z-.01,y),rgt),max(bx(kk,7.05,20.,.01)*bx(x,GB.x-.03,GB.y+.025,.006),bx(kk,7.05,20.,.01)*bx(x,GB.z-.03,GB.w+.03,.006)));
    float bright=bx(kk,5.02,5.13,.02)*bx(x,GA.x-.05,GA.y+.05,.006)*BR;
    float black=1.-smoothstep(DL.w-.05,DL.w-.04,y); if(az>.5) black=max(black,1.-smoothstep(W0.w+.012,W0.w+.016,wd));
    float e=y-FR.z, ga=az+(.02-e)*.35;
    float hl=step(1.72,xF)*bx(e,-.060+(az-.5)*.13,.058,.003)*bx(az-e*.5,.47,.95,.004);
    float grille=step(1.95,xF)*bx(e,-.150,.045,.003)*(1.-smoothstep(.435,.44,ga)), chrome=step(1.95,xF)*bx(e,-.162,.057,.003)*(1.-smoothstep(.449,.454,ga))*(1.-grille)*(1.-hl);
    float vent=step(1.9,xF)*bx(y,DL.w,DL.w+.12,.004)*(1.-smoothstep(.66,.665,az));
    float fog=step(1.75,xF)*bx(y,DL.w+.03,DL.w+.10,.004)*bx(az,.69,.80,.004);
    float diff=step(xR,-1.9)*(1.-smoothstep(DL.w+.10,DL.w+.105,y));
    float t=y-FR.w, tail=ST.w>.5?step(xR,-1.88)*bx(t,-.17,.10,.003)*step(.625,az+t*.12):step(xR,-1.88)*bx(t,-.075,.065,.003)*step(.40,az-t*.4);
    float tl=tail*(ST.w>.5?max(bx(t,.03,.075,.003),bx(az,.655,.675,.003)):max(bx(t,.015,.045,.003),bx(t,-.055,-.04,.003)));
    float bar=ST.w>.5?0.:step(xR,-1.95)*bx(t,.018,.040,.003)*step(az,.42);
    if(ST.y>.5){ black=max(black,1.-smoothstep(DL.w+.05,DL.w+.055,y)); if(az>.5) black=max(black,1.-smoothstep(W0.w+.05,W0.w+.054,wd)); black=max(black,step(1.8,xF)*(1.-smoothstep(DL.w+.13,DL.w+.135,y))); }
    float bed=x<ST.z?smoothstep(6.28,6.32,kk)*step(-2.12,xR):0.;
    black=max(black,max(bed,max(vent,max(diff,fog))));
    float L=0.;
    if(kk<5.3&&y>DL.w){ L=max(L,ln(x-dx,.0028)); L=max(L,ln(x-dr,.0028)); L=max(L,ln(x-d2,.0028)); }
    if(x<dx&&x>max(d2,-1.2)&&kk<4.) L=max(L,ln(y-DL.w,.0028));
    if(x>GB.y+.04&&xF<2.14) L=max(L,ln(kk-6.35,.014)); if(kk>6.35&&x>GB.y) L=max(L,ln(xF-2.14+az*az*.30,.003));
    if(x>1.&&kk<6.) L=max(L,ln(xF-1.80+(y-.5)*.12,.0025)*step(W0.w+.02,wF)*step(y,FR.z-.05));
    if(xR<-1.7&&kk<5.4) L=max(L,ln(xR+1.86,.0025)*step(W0.w+.02,wR)*step(y,FR.w-.12));
    if(xR<-1.86) L=max(L,ln(y-DL.w-.27,.0025)); if(RG.w>.5&&xR<-1.98) L=max(L,ln(az-.68,.0025)*step(DL.w+.27,y));
    if(ST.z>-5.&&kk<6.3) L=max(L,ln(x-ST.z+.02,.006));
    if(ST.z<-5.&&RG.w<.5&&xR<-1.75&&kk>6.3) L=max(L,ln(xR+1.78,.003));
    float hy=bx(y,GA.z-.125,GA.z-.098,.003)*step(kk,5.), h1=dr+.07, h2=DL.z+.07;
    float handle=hy*max(bx(x,h1,h1+.18,.004),bx(x,h2,h2+.18,.004));
    vec3 cc=diffuseColor.rgb;
    #define SET(m,col,r,me,co) { float q=m; cc=mix(cc,col,q); zR=mix(zR,r,q); zM=mix(zM,me,q); zC=mix(zC,co,q); }
    SET(L*.92,vec3(.004),.9,0.,0.)
    SET(black,vec3(.014),.62,0.,.0)
    SET(trim,vec3(.006),.18,0.,.6)
    SET(bright,vec3(.82),.16,1.,0.)
    SET(handle,cc*.85,.2,.4,1.)
    SET(glass,vec3(.030,.034,.040),.035,.72,1.)
    SET(tail,vec3(.23,.003,.005),.12,.0,1.)
    SET(bar,vec3(.16,.003,.005),.12,.0,1.)
    zE+=vec3(1.,.03,.018)*(tl+bar*.8)*LT.y*2.6*(1.-glass);
    if(grille>.001){ float g=e*30., m=smoothstep(.26,.36,abs(fract(g)-.5)); m=mix(.35,m,1.-smoothstep(.4,1.2,fwidth(g))); float gz=smoothstep(.40,.46,abs(fract(vOb.z*9.)-.5))*.5; SET(grille,mix(vec3(.004),vec3(.10),max(m,gz)),.35,.75,.3) }
    SET(chrome,vec3(.80,.81,.83),.10,1.,0.)
    if(hl>.001){ float lens=0.,rgm=0.; for(int i=0;i<2;i++){ vec2 q=vec2(az-(.60+float(i)*.125),e+.002-float(i)*.010); float d=length(q); lens+=exp(-d*d*3000.); rgm+=smoothstep(.050,.046,d)*smoothstep(.036,.041,d); }
      float drl=max(bx(e,.036,.050,.002),bx(az-e*.5,.478,.492,.002)*step(-.05,e));
      SET(hl,mix(vec3(.035,.037,.042),vec3(.75),clamp(rgm,0.,1.)),.10,.8*clamp(rgm,0.,1.)+.25,1.)
      zE+=vec3(.92,.96,1.)*(lens*1.7+drl*1.5)*LT.x*hl; }
    if(fog>.001){ float d=length(vec2(az-.745,y-DL.w-.065)); SET(fog*smoothstep(.030,.026,d),vec3(.6),.1,.6,1.) zE+=vec3(1.,.97,.9)*exp(-d*d*4000.)*LT.x*fog*.7; }
    cc*=mix(.30,1.,smoothstep(.10,.55,y));
    if(!gl_FrontFacing){ cc=vec3(.003); zR=1.; zM=0.; zC=0.; zE=vec3(0.); }
    diffuseColor.rgb=cc; }`;

// pressed lines in the metal: a shoulder line, a door line, bonnet ribs, lips round the wheels
const CREASE = `
  { float az=abs(vOb.z), x=vOb.x, y=vOb.y, sd=sign(vOb.z), wd=min(distance(vOb.xy,W0.xz),distance(vOb.xy,W0.yz));
    float open=smoothstep(W0.w+.02,W0.w+.09,wd), ends=bx(x,FR.y-2.1,FR.x+1.75,.12), low=1.-step(5.05,vK);
    float a=(y-(GA.z-.155-.022*x))/.030, b=(y-(DL.w+.155-.035*x))/.045;
    vec3 n=vUp*(.42*a*exp(-a*a)+.40*b*exp(-b*b)*bx(x,W0.y+.35,W0.x-.35,.12))*open*ends*low;
    float r=(wd-W0.w-.034)/.020; vec2 rd=normalize(vOb.xy-(distance(vOb.xy,W0.xz)<distance(vOb.xy,W0.yz)?W0.xz:W0.yz)+1e-4);
    if(az>.5) n+=(vFw*rd.x+vUp*rd.y)*.55*r*exp(-r*r)*step(vK,5.05);
    float h=(az-(.44+.05*(x-GB.y)))/.030; n+=vSd*sd*.34*h*exp(-h*h)*step(6.4,vK)*bx(x,GB.y+.12,FR.x+2.02,.10);
    float t=(y-(FR.z-.165))/.022; n+=vUp*.40*t*exp(-t*t)*step(1.95,x-FR.x)*low;
    normal=normalize(normal+n); }`;

function shellMaterial(c, color) {
  const m = new THREE.MeshPhysicalMaterial({ color, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: .03, roughness: .4, metalness: .3 });
  const V = (...a) => ({ value: new THREE.Vector4(...a) });
  const u = m.userData.u = { W0: V(c.F, c.R, .345 * c.k, .392 * c.k), GA: V(...c.ga), GB: V(...c.gb), DL: V(...c.dl), FR: V(c.x1 - 2.25, c.x0 + 2.2, c.yh, c.yt), ST: V(1, c.clad, c.bed, c.tv), RG: V(...c.rg),
    LT: { value: new THREE.Vector2(1, .35) }, PR: { value: new THREE.Vector2(.42, .35) }, BR: { value: c.clad ? 0 : 1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float k; varying float vK; varying vec3 vOb,vUp,vSd,vFw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=k; vOb=position; vUp=normalMatrix*vec3(0.,1.,0.); vSd=normalMatrix*vec3(0.,0.,1.); vFw=normalMatrix*vec3(1.,0.,0.);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vK; varying vec3 vOb,vUp,vSd,vFw; uniform vec4 W0,GA,GB,DL,FR,ST,RG; uniform vec2 LT,PR; uniform float BR;' + ZONES)
      .replace('#include <color_fragment>', '#include <color_fragment>' + ZMAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=zR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=zM;')
      .replace('#include <normal_fragment_maps>', CREASE).replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=zE;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=zC;');
  };
  m.customProgramCacheKey = () => 'shine-shell';
  return m;
}

/* ---------- wheels ---------- */
const M = {}, G = {};
function mats() {
  if (M.tyre) return M;
  M.tyre = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#0d0d0e', roughness: .82 });
  M.rim = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#c9ccd1', roughness: .22, metalness: 1 });
  M.dark = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#17181a', roughness: .28, metalness: .9 });
  M.disc = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#7b7e84', roughness: .38, metalness: 1 });
  M.red = new THREE.MeshStandardMaterial({ color: '#c4161c', roughness: .35 });
  M.black = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#070708', roughness: .9 });
  M.gloss = new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: .25, clearcoat: 1 });
  M.pipe = new THREE.MeshStandardMaterial({ color: '#d5d7da', roughness: .15, metalness: 1, side: THREE.DoubleSide });
  return M;
}
const lathe = (p, n) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n); g.rotateX(Math.PI / 2); return g; };
// a rim: hub, ring and swept spokes that dish outwards
function wheelGeo(n) {
  if (G['w' + n]) return G['w' + n];
  const v = [], N = 12, two = n === 5, arms = two ? 10 : n;
  const face = r => .044 + .060 * Math.pow(r / .262, 2.2) + .010 * sm(.09, .03, r);
  for (let i = 0; i < arms; i++) {
    const base = two ? (Math.floor(i / 2) + .5) / 5 * Math.PI * 2 : i / n * Math.PI * 2, sd = i % 2 ? 1 : -1;
    const ring = j => {
      const r = .034 + j / N * .226, u = j / N, off = two ? sd * mix(.10, .235, Math.pow(u, .8)) : 0, an = base + off, w = n === 6 ? mix(.024, .030, u) : two ? mix(.013, .0135, u) : mix(.011, .0135, u), z = face(r), d = mix(.030, .046, u);
      return [[-w * 1.25, z - d], [-w, z - .006], [-w * .55, z], [w * .55, z], [w, z - .006], [w * 1.25, z - d]].map(([o, zz]) => [r * Math.cos(an) - o * Math.sin(an), r * Math.sin(an) + o * Math.cos(an), zz]);
    };
    for (let j = 0; j < N; j++) { const p = ring(j), q = ring(j + 1); for (let k = 0; k < 5; k++) v.push(...p[k], ...q[k], ...q[k + 1], ...p[k], ...q[k + 1], ...p[k + 1]); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  const add = [g, lathe([[.0, .056], [.040, .056], [.050, .050], [.056, .036], [.058, .0]], 40), lathe([[.236, .070], [.240, .094], [.247, .103], [.260, .108], [.268, .112], [.271, .104]], 72)].map(h => h.index ? h.toNonIndexed() : h);
  const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = add.map(h => h.attributes[k].array), l = new Float32Array(a.reduce((t, x) => t + x.length, 0)); let o = 0; for (const x of a) { l.set(x, o); o += x.length; } out.setAttribute(k, new THREE.BufferAttribute(l, 3)); }
  return G['w' + n] = out;
}
function wheel(c) {
  mats();
  G.tyre ||= lathe([[.262, -.12], [.31, -.13], [.336, -.116], [.345, -.085], [.345, -.03], [.340, -.026], [.340, -.020], [.345, -.016], [.345, .016], [.340, .020], [.340, .026], [.345, .03], [.345, .085], [.337, .114], [.314, .128], [.300, .126], [.297, .129], [.276, .122], [.268, .108]], 64);
  G.barrel ||= lathe([[.272, .110], [.268, .117], [.258, .110], [.250, .07], [.244, -.05], [.24, -.11]], 56);
  G.disc ||= lathe([[.0, -.02], [.195, -.02], [.196, -.036], [.0, -.036]], 40);
  G.cap ||= lathe([[.0, .064], [.018, .063], [.024, .058], [.026, .04]], 24);
  G.back ||= lathe([[.0, -.10], [.262, -.10]], 24);
  const w = new THREE.Group(), spin = new THREE.Group(), rim = c.clad ? M.dark : M.rim;
  spin.add(new THREE.Mesh(G.tyre, M.tyre), new THREE.Mesh(wheelGeo(c.spokes), rim), new THREE.Mesh(G.disc, M.disc), new THREE.Mesh(G.cap, M.dark));
  const barrel = new THREE.Mesh(G.barrel, new THREE.MeshStandardMaterial({ color: '#55585e', roughness: .35, metalness: 1, side: THREE.DoubleSide })); spin.add(barrel);
  if (!G.cal) { const s = new THREE.Shape(); s.absarc(0, 0, .222, 2.45, 3.45, false); s.absarc(0, 0, .125, 3.45, 2.45, true); G.cal = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }); G.cal.translate(0, 0, -.035); }
  w.add(spin, new THREE.Mesh(G.cal, c.clad ? M.gloss : M.red), new THREE.Mesh(G.back, M.black));
  w.scale.setScalar(c.k); w.userData.spin = spin;
  return w;
}

let plateTex;
function plate() {
  if (!plateTex) {
    const k = document.createElement('canvas'); k.width = 512; k.height = 256; const x = k.getContext('2d');
    x.fillStyle = '#f7f7f5'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#c4161c'; x.lineWidth = 12; x.strokeRect(12, 12, 488, 232);
    x.fillStyle = '#c4161c'; x.font = 'italic 800 138px "Barlow Condensed", Arial Narrow, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SHINE', 252, 136);
    plateTex = new THREE.CanvasTexture(k); plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 4;
  }
  return new THREE.Mesh(G.plate ||= new THREE.PlaneGeometry(.31, .155), M.plate ||= new THREE.MeshStandardMaterial({ map: plateTex, roughness: .5 }));
}

const shells = {};
export { wheel };
export function buildCar(type, color = '#e9eaec') {
  mats();
  const c = SPEC[type], sh = shells[type] ||= hull(c), root = new THREE.Group(), sprung = new THREE.Group(), mat = shellMaterial(c, color), WY = .345 * c.k;
  const shell = new THREE.Mesh(sh.g, mat); sprung.add(shell);
  // dark inner tub so nothing shows through the wheel arches
  const tub = (x0, x1, y0, y1, z) => { const m = new THREE.Mesh(G.box ||= new THREE.BoxGeometry(1, 1, 1), M.black); m.scale.set(x1 - x0, y1 - y0, z * 2); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); sprung.add(m); };
  const b = c.sill; tub(c.R - .56, c.R + .56, b, c.yh - .06, .55); tub(c.F - .54, c.F + .5, b, c.yh - .10, .55); tub(c.R + .42, c.F - .42, b - .02, b + .22, .74);
  // mirrors
  G.mirror ||= (() => { const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x < -.35) p.setX(i, -.35 + (x + .35) * .12); } g.scale(.10, .068, .115); g.computeVertexNormals(); return g; })();
  const mm = new THREE.MeshPhysicalMaterial({ color, roughness: .35, metalness: .3, clearcoat: 1, clearcoatRoughness: .03 }), mk = c.clad ? 1.18 : 1;
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(G.mirror, c.clad ? M.gloss : mm); m.position.set(c.mir[0], c.mir[1], s * c.mir[2]); m.scale.setScalar(mk); sprung.add(m);
    const a = new THREE.Mesh(G.box, M.gloss); a.scale.set(.06, .022, .16); a.position.set(c.mir[0] + .005, c.mir[1] - .052, s * (c.mir[2] - .12)); a.rotation.x = s * -.25; sprung.add(a);
  }
  if (c.rails) for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 20; i++) { const x = mix(c.x0 + .4, .02, i / 20); pts.push(new THREE.Vector3(x, sh.top(x) - .035 + .06 * Math.sin(Math.min(1, Math.min(i, 20 - i) / 3) * Math.PI / 2), s * c.roof * .92)); } sprung.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .015, 8), M.gloss)); }
  // plates and exhaust tips
  const rx = c.x0 - .092 + (c.tail ? 0 : 0), pr = plate(); pr.rotation.y = -Math.PI / 2; pr.position.set(rx - .012, c.yt - (c.tv ? .23 : .165), 0); sprung.add(pr);
  const pf = plate(); pf.rotation.y = Math.PI / 2; pf.position.set(c.x1 + .138, Math.max(c.sill + .16, c.yh - .245), 0); sprung.add(pf);
  G.pipe ||= new THREE.CylinderGeometry(.042, .042, .12, 24, 1, true);
  if (type !== 'van') for (const s of [1, -1]) { const p = new THREE.Mesh(G.pipe, M.pipe); p.rotation.z = Math.PI / 2; p.scale.set(1, 1, 1.5); p.position.set(c.x0 - .045, c.sill + .055, s * .52); sprung.add(p); }
  const wheels = [];
  for (const [x, s] of [[c.F, 1], [c.F, -1], [c.R, 1], [c.R, -1]]) { const w = wheel(c); w.position.set(x, WY, s * (x > 0 ? c.hub[0] : c.hub[1])); w.userData.side = s; if (s < 0) w.rotation.y = Math.PI; root.add(w); wheels.push(w); }
  root.add(sprung);

  // springs: the body leans, dives and settles, the wheels stay on the ground
  const st = { p: 0, vp: 0, r: 0, vr: 0, h: 0, vh: 0, ang: 0 };
  const L = c.F - c.R;
  return {
    root, sprung, wheels, spec: c, type, mat, L,
    paint(h) { mat.color.set(h); mm.color.set(h); },
    finish(rough, metal) { mat.userData.u.PR.value.set(rough, metal); },
    lamps(head, tail) { mat.userData.u.LT.value.set(head, tail); },
    roll(d) { st.ang -= d / WY; for (const w of wheels) w.userData.spin.rotation.z = st.ang * w.userData.side; },
    steer(a) { for (let i = 0; i < 2; i++) wheels[i].rotation.y = a + (wheels[i].userData.side < 0 ? Math.PI : 0); },
    droop(y) { for (const w of wheels) w.position.y = WY - y; },
    kick(v) { st.vh += v; },
    step(dt, fwd = 0, lat = 0) {
      const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
      for (let i = 0; i < n; i++) {
        st.vp += (fwd * .42 - 95 * st.p - 8.5 * st.vp) * h; st.p += st.vp * h;
        st.vr += (lat * .55 - 80 * st.r - 7.5 * st.vr) * h; st.r += st.vr * h;
        st.vh += (-130 * st.h - 10 * st.vh) * h; st.h += st.vh * h;
      }
      sprung.rotation.z = Math.max(-.05, Math.min(.05, st.p)); sprung.rotation.x = Math.max(-.06, Math.min(.06, st.r)); sprung.position.y = Math.max(-.05, Math.min(.05, st.h));
    }
  };
}

/* ---------- light the paint reflects: a real room of soft boxes, baked once ---------- */
export function makeEnv(renderer, kind) {
  const s = new THREE.Scene(), box = (col, i, x, y, z, w, h, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(...(look || [0, 0, 0])); s.add(m); };
  const K = { red: ['#e8575a', '#b3141a', '#8d0d12'], day: ['#cfe0f2', '#f3f1ec', '#7f7d7a'], dusk: ['#3a2f45', '#ff8a52', '#1d1615'] }[kind].map(h => new THREE.Color(h));
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: K[0] }, b: { value: K[1] }, c: { value: K[2] }, e: { value: kind === 'dusk' ? .10 : .25 } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; uniform vec3 a,b,c; uniform float e; void main(){ float y=normalize(d).y; vec3 k=mix(b,a,smoothstep(0.,e*2.,y)); k=mix(c*.55,k,smoothstep(-.03,.03,y)); gl_FragColor=vec4(k,1.); }' })));
  if (kind === 'dusk') { box('#ffb27a', 5, 26, 1.6, 0, 26, 2.6); box('#8d7fa8', 1.2, 0, 14, 0, 22, 5, [0, 0, .01]); }
  else {
    const w = kind === 'red' ? 7 : 4.5;
    box('#fff8f2', w, 0, 9, 3.4, 17, 1.7); box('#fff8f2', w, 0, 9, -3.4, 17, 1.7);
    box('#ffffff', w * .55, 3, 4.6, 12, 20, 2.2); box('#ffffff', w * .55, -3, 4.6, -12, 20, 2.2);
    box('#ffffff', w * .6, 14, 4, 0, 11, 3); box('#ffffff', w * .4, -14, 4, 0, 11, 3);
  }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, kind === 'day' ? .012 : .008, .1, 100).texture; p.dispose();
  return t;
}
let blob;
export function shadow(c, op = .85) {
  if (!blob) { const k = document.createElement('canvas'); k.width = 256; k.height = 128; const x = k.getContext('2d'), im = x.createImageData(256, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 256; i++) { const dx = Math.max(0, Math.abs(i - 127.5) - 86) / 40, dy = Math.max(0, Math.abs(j - 63.5) - 34) / 29, d = Math.hypot(dx, dy); im.data[(j * 256 + i) * 4 + 3] = 255 * Math.pow(Math.max(0, 1 - d), 1.9); }
    x.putImageData(im, 0, 0); blob = new THREE.CanvasTexture(k); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob, color: 0, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set((c.x1 - c.x0) * 1.42, 2.95, 1); m.position.set((c.x0 + c.x1) / 2, .012, 0); m.renderOrder = 1;
  return m;
}
