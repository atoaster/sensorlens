"use strict";
/* Data and optics. Nothing here touches the page, so it also loads outside a browser. */

const SENSOR_PX = {w:3840, h:2160};
const STOCK = {f:2.8, N:2.0, k:-12, mp:8, defocus:0, circle:9.0};
// Camera modules use the published sensor and lens figures; their distortion and image circle are estimates, and so is lens resolution where the lens is built in.
// focus: where the lens is set when the camera is chosen. af: the lens is motorised and can focus itself.
// Generic formats have typical pixel counts and pitches (not specific products).
const SENSORS = {
  imx219:{g:'Camera modules', name:'IMX219 · Camera Module 2', short:'IMX219', w:3280, h:2464, pitch:1.12, focus:2,
    reference:{f:3.04, N:2.0, circle:4.8, k:-1, mp:8},
    note:'Raspberry Pi Camera Module 2: 3.04 mm f/2.0 lens, focus preset (2 m here).'},
  imx708:{g:'Camera modules', name:'IMX708 · Camera Module 3 (autofocus)', short:'IMX708', w:4608, h:2592, pitch:1.4, focus:300, af:true,
    reference:{f:4.74, N:1.8, circle:7.6, k:-1, mp:12},
    note:'Raspberry Pi Camera Module 3: 4.74 mm f/1.8 lens on a voice coil motor. Autofocus starts off, the lens resting at far focus.'},
  imx477:{g:'Camera modules', name:'IMX477 · HQ Camera + 6 mm lens', short:'IMX477', w:4056, h:3040, pitch:1.55,
    reference:{f:6, N:1.2, circle:8.0, k:-3, mp:3},
    note:'Raspberry Pi HQ Camera with the 6 mm f/1.2 CS-mount lens. The lens is rated 3 MP, so it limits the 12 MP sensor.'},
  imx296:{g:'Camera modules', name:'IMX296 · Global Shutter Camera + 6 mm lens', short:'IMX296', w:1456, h:1088, pitch:3.45,
    reference:{f:6, N:1.2, circle:8.0, k:-3, mp:3},
    note:'Raspberry Pi Global Shutter Camera with the same 6 mm lens. Large pixels, few of them.'},
  ov5647:{g:'Camera modules', name:'OV5647 · Camera Module 1', short:'OV5647', w:2592, h:1944, pitch:1.4, focus:2,
    reference:{f:3.6, N:2.9, circle:4.7, k:-1, mp:5},
    note:'Raspberry Pi Camera Module 1, widely cloned: 3.6 mm f/2.9 lens, fixed focus (2 m here).'},
  sc850sl:{g:'Camera modules', name:'SC850SL · reCamera Pro', short:'SC850SL', w:3840, h:2160, pitch:2.0, focus:2.7,
    reference:{f:2.75, N:2.4, circle:9.0, k:-12, mp:8},
    note:'reCamera Pro: 2.75 mm f/2.4 M12 lens, 123° field, focus set at 2.7 m.'},
  s14:{g:'Generic formats', name:'1/4" · 8 MP · 1.12 µm', short:'1/4" 8 MP', w:3280, h:2464, pitch:1.12,
    reference:{f:3.0, N:2.0, circle:4.6, k:-3, mp:8},
    def:{f:4.0, N:2.0, circle:4.6, k:-2, mp:8},
    note:'Phone-style. Fine detail, little light per pixel.'},
  s28:{g:'Generic formats', name:'1/2.8" · 2 MP · 2.9 µm', short:'1/2.8" 2 MP', w:1920, h:1080, pitch:2.9,
    reference:{f:2.8, N:1.6, circle:6.4, k:-12, mp:2},
    def:{f:6.0, N:1.6, circle:6.4, k:-2, mp:2},
    note:'1080p security. Good low light, few pixels.'},
  s23:{g:'Generic formats', name:'1/2.3" · 12 MP · 1.55 µm', short:'1/2.3" 12 MP', w:4000, h:3000, pitch:1.55,
    reference:{f:4.0, N:2.0, circle:7.8, k:-5, mp:12},
    def:{f:6.0, N:2.0, circle:7.8, k:-2, mp:12},
    note:'Compact / action camera, 4:3.'},
  s18:{g:'Generic formats', name:'1/1.8" · 8 MP · 2.0 µm', short:'1/1.8" 8 MP', w:3840, h:2160, pitch:2.0,
    reference:{f:2.8, N:2.0, circle:9.0, k:-12, mp:8},
    def:{f:6.0, N:2.4, circle:9.0, k:-1.5, mp:8},
    note:'4K embedded / machine vision.'},
  s1:{g:'Generic formats', name:'1" · 20 MP · 2.4 µm', short:'1" 20 MP', w:5472, h:3648, pitch:2.4,
    reference:{f:10, N:2.8, circle:16, k:-2, mp:20},
    def:{f:16, N:2.8, circle:16, k:-0.5, mp:20},
    note:'Large format. 9 mm-circle lenses vignette here.'}
};
const DEFAULT_SENSOR = 's18';
const DEF = {f:6.0, N:2.4, circle:9.0, k:-1.5, mp:8, defocus:0, pitch:2.0, resW:3840, resH:2160,
             dist:2.5, target:'face', objW:0.16, objH:0.23, focus:2.5, noLens:false};
const S = Object.assign({}, DEF);

const TARGETS = {
  person:{label:'Person (full body)', w:0.5, h:1.7},
  face:{label:'Face', w:0.16, h:0.23},
  plate:{label:'Licence plate', w:0.52, h:0.11},
  vehicle:{label:'Car (side view)', w:4.5, h:1.5}
};
const PRESETS = [
  {g:'Reference lens', name:'Reference lens', f:2.8, N:2.0, circle:9.0, k:-12, mp:8, note:''},
  {g:'Small-format lenses (9 mm image circle)', name:'2.1 mm f/2.0 ultra-wide', f:2.1, N:2.0, circle:9.0, k:-22, mp:5,
   note:'Strong barrel distortion.'},
  {g:'Small-format lenses (9 mm image circle)', name:'3.6 mm f/2.0 wide', f:3.6, N:2.0, circle:9.0, k:-8, mp:8,
   note:'General-purpose wide.'},
  {g:'Small-format lenses (9 mm image circle)', name:'4.5 mm f/1.6 fast wide', f:4.5, N:1.6, circle:9.0, k:-4, mp:8,
   note:'Bright, shallow focus.'},
  {g:'Small-format lenses (9 mm image circle)', name:'6 mm f/2.4 normal', f:6, N:2.4, circle:9.0, k:-1.5, mp:8,
   note:'Low distortion.'},
  {g:'Small-format lenses (9 mm image circle)', name:'8 mm f/2.8', f:8, N:2.8, circle:9.0, k:-1, mp:8,
   note:'Short telephoto.'},
  {g:'Small-format lenses (9 mm image circle)', name:'12 mm f/2.8', f:12, N:2.8, circle:9.0, k:-0.5, mp:8,
   note:'Faces or plates at range.'},
  {g:'Small-format lenses (9 mm image circle)', name:'16 mm f/2.8', f:16, N:2.8, circle:9.0, k:-0.2, mp:8,
   note:'Shallow focus up close.'},
  {g:'Small-format lenses (9 mm image circle)', name:'25 mm f/2.8', f:25, N:2.8, circle:9.0, k:-0.1, mp:8,
   note:'Long telephoto.'},
  {g:'Lenses for smaller sensors', name:'2.8 mm f/2.0 (1/3" circle)', f:2.8, N:2.0, circle:6.0, k:-12, mp:3,
   note:'Dark corners on larger sensors.'},
  {g:'Lenses for smaller sensors', name:'6 mm f/1.8 (1/2.7" circle)', f:6, N:1.8, circle:6.7, k:-2, mp:5,
   note:'Suits 1080p, not 4K.'},
  {g:'Large-format lenses (16 mm image circle)', name:'10 mm f/2.8 (1" circle)', f:10, N:2.8, circle:16, k:-2, mp:20,
   note:'Covers 1" sensors.'}
];
const FORMATS = [['1/4"',4.6],['1/2.9"',5.5],['1/3"',6.0],['1/2.7"',6.7],['1/2.3"',7.7],['1/2"',8.0],['1/1.8"',8.9],['1/1.2"',13.4]];
const DORI = [['Detect',25,'--d1'],['Observe',62.5,'--d2'],['Recognise',125,'--d3'],['Identify',250,'--d4']];

/* ---------- helpers ---------- */
const rad = d => d*Math.PI/180, deg = r => r*180/Math.PI;
const fx = (v,dp=1) => (v===Infinity ? '∞' : Number(v).toFixed(dp));
const fl = m => (m>=10 ? m.toFixed(1) : m.toFixed(2));
const viewAt = (fo,d) => fl(2*d*Math.tan(rad(fo.h/2)))+' × '+fl(2*d*Math.tan(rad(fo.v/2)))+' m';
const fovTxt = fo => fx(fo.h)+'° × '+fx(fo.v)+'° ('+fx(fo.d)+'° diag)';
const F_MIN = 2, F_MAX = 25;   // focal lengths on the wheel; the lens view's scale is fixed to fit the longest
function niceStep(x){ const p = Math.pow(10,Math.floor(Math.log10(x))), n = x/p; return (n<1.5?1:n<3.5?2:n<7.5?5:10)*p; }

/* ---------- optics model ---------- */
function sensorDims(){
  const p = S.pitch/1000;
  const w = SENSOR_PX.w*p, h = SENSOR_PX.h*p;
  return {p, w, h, d:Math.hypot(w,h)};
}
function fov(f, sd){
  return {h:deg(2*Math.atan(sd.w/2/f)), v:deg(2*Math.atan(sd.h/2/f)), d:deg(2*Math.atan(sd.d/2/f))};
}
const airyUm = N => 2.44*0.55*N;   // Airy disc diameter, µm: what diffraction at the opening spreads a point into (green light)
function sharpness(N, mp, defocusUm, sd, circle){
  const nyq = 1/(2*sd.p), lam = 0.00055;
  const mDiff = v => { const x = v*lam*N; return x>=1 ? 0 : 2/Math.PI*(Math.acos(x)-x*Math.sqrt(1-x*x)); };
  const pl = Math.sqrt(0.4267*circle*circle/(mp*1e6)), nl = 1/(2*pl);
  const mLens = v => Math.pow(0.5, (v/nl)*(v/nl));
  const dd = defocusUm/1000;
  const mDef = v => Math.exp(-Math.PI*Math.PI*dd*dd*v*v/8);
  const tot = v => mDiff(v)*mLens(v)*mDef(v);
  const mN = tot(nyq);
  let eff = nyq;
  if (mN < 0.3){ let lo = 0, hi = nyq; for (let i=0;i<40;i++){ const m=(lo+hi)/2; if (tot(m)>0.3) lo=m; else hi=m; } eff = lo; }
  const sensorMP = SENSOR_PX.w*SENSOR_PX.h/1e6;
  const mB = mDiff(nyq)*mLens(nyq);   // defocus is a Gaussian of σ = spot/4, added directly so heavy blur is not capped by the MTF floor; past the diffraction cutoff the Airy disc takes over the same way
  const sigmaPx = Math.hypot(Math.max(mB>0.999 ? 0 : Math.sqrt(-Math.log(Math.max(mB,1e-4))/(2*Math.PI*Math.PI))/nyq/sd.p, airyUm(N)/4000/sd.p), dd/4/sd.p);
  return {mN, mDiff:mDiff(nyq), mLens:mLens(nyq), mDef:mDef(nyq), effMP:sensorMP*(eff/nyq)*(eff/nyq), sigmaPx,
          airy:airyUm(N)};
}
function blurUm(f, N, focusM, distM){
  const s = focusM*1000, d = distM*1000;
  if (s <= f || d <= 0) return 0;
  return 1000*f*f*Math.abs(d - s)/(N*d*(s - f));
}
function dof(f, N, sd, sMetres){
  const Hh = f*f/(N*2*sd.p) + f, s = sMetres*1000;
  return {Hh:Hh/1000, near:s*(Hh-f)/(Hh+s-2*f)/1000, far:s>=Hh ? Infinity : s*(Hh-f)/(Hh-s)/1000};
}
function coverage(sd, circle){
  let n = 0, tot = 0; const R = circle/2;
  for (let i=0;i<160;i++) for (let j=0;j<90;j++){
    const x = ((i+.5)/160-.5)*sd.w, y = ((j+.5)/90-.5)*sd.h;
    tot++; if (Math.hypot(x,y) <= R) n++;
  }
  return n/tot;
}
function calc(){
  const sd = sensorDims(), p = sd.p;
  const sel = fov(S.f, sd), stk = fov(STOCK.f, sd);
  const pxm = f => f/(S.dist*p);               // pixels per metre at target distance
  const D = dof(S.f, S.N, sd, S.focus);
  const geoUm = S.noLens ? 1000*(S.f/S.N)*(1 + S.f/(S.dist*1000))   // no lens: light from a point crosses the opening and lands as a spot of about its size
    : Math.hypot(S.defocus, blurUm(S.f, S.N, S.focus, S.dist));
  const spotUm = S.noLens ? Math.hypot(geoUm, airyUm(S.N)) : geoUm;   // a small opening also spreads the light by diffraction: together they make a pinhole camera's blur
  const cov = coverage(sd, S.circle);
  return {
    sd, sel, stk,
    pxmSel:pxm(S.f), pxmStk:pxm(STOCK.f),
    tgtSel:{w:S.objW*pxm(S.f), h:S.objH*pxm(S.f)},
    tgtStk:{w:S.objW*pxm(STOCK.f), h:S.objH*pxm(STOCK.f)},
    mmPerPx:S.dist*1000*p/S.f,
    ppd:(Math.PI/180)*S.f/p, ppdStk:(Math.PI/180)*STOCK.f/p,
    pupil:S.f/S.N, stops:2*Math.log2(S.N/STOCK.N), light:Math.pow(STOCK.N/S.N,2),
    hyper:D.Hh, near:D.near, far:D.far,
    spotUm, geoUm,
    shSel:sharpness(S.N, S.noLens ? Infinity : S.mp, geoUm, sd, S.circle),   // diffraction enters through N
    cov, usableMP:cov*SENSOR_PX.w*SENSOR_PX.h/1e6
  };
}
/* Best lens for the target: unlocked parameters move to give the most resolved detail across it (pixels on it × how much of each pixel's detail survives), while it still fits the frame.
   cand: each parameter's wheel values. Among near-equal results the widest aperture wins, for the most light. */
function optimiseLens(locked, cand){
  const sd = sensorDims(), sensorMP = SENSOR_PX.w*SENSOR_PX.h/1e6, o = {f:S.f, N:S.N, circle:S.circle, k:S.k, mp:S.mp, defocus:S.defocus, focus:locked.focus ? S.focus : S.dist};   // unlocked focus goes to the target
  if (!locked.k) o.k = 0;
  if (!locked.defocus) o.defocus = 0;
  if (!locked.mp) o.mp = Math.max(...cand.mp);
  if (!locked.circle) o.circle = cand.circle.find(c => c >= sd.d) ?? Math.max(...cand.circle);   // just covering the sensor: a bigger circle spreads the same lens resolution thinner
  const fits = f => { const s = f/S.dist; return S.objW*s <= .9*sd.w && S.objH*s <= .9*sd.h && Math.hypot(S.objW, S.objH)*s <= .9*o.circle; };   // target size on the sensor, mm
  const score = (f, N) => S.objH*f/(S.dist*sd.p) * Math.sqrt(sharpness(N, o.mp, Math.hypot(o.defocus, blurUm(f, N, o.focus, S.dist)), sd, o.circle).effMP/sensorMP);
  let fs = locked.f ? [o.f] : cand.f.filter(fits); if (!fs.length) fs = [Math.min(...cand.f)];   // nothing fits: as wide as it goes
  const Ns = locked.N ? [o.N] : cand.N, all = [];
  for (const f of fs) for (const N of Ns) all.push({f, N, s:score(f, N)});
  const top = Math.max(...all.map(a => a.s)), near = all.filter(a => a.s >= .99*top), Nmin = Math.min(...near.map(a => a.N));
  const best = near.filter(a => a.N === Nmin).reduce((a, b) => b.s > a.s ? b : a);
  return Object.assign(o, {f:best.f, N:best.N});
}
const doriClass = v => { let c = 'Below Detect'; for (const [n,x] of DORI) if (v>=x) c = n; return c; };
