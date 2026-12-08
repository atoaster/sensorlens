"use strict";
/* Controls, readouts and wiring: builds the wheels and presets, renders the cards and tables, and redraws the views in views.js on every change. */

const refs = {}, locks = {};   // locks: lens parameters the optimiser and presets leave alone

/* ---------- controls ---------- */
const IW = 60;   // wheel item width, px (matches .wheel CSS)
function addCtrl(parent,key,label,min,max,step,unit,opt={}){
  const log = !!opt.log, dp = opt.dp ?? 2, rnd = v => +(+v).toFixed(dp);
  let vals = [];
  if (log) for (let i=0;i<=240;i++) vals.push(rnd(min*Math.pow(max/min,i/240)));
  else { const st = Math.max(step, niceStep((max-min)/300)); for (let v=Math.ceil(min/st)*st; v<=max+1e-9; v+=st) vals.push(rnd(v)); }
  vals = [...new Set([rnd(min), ...vals, rnd(max), ...(opt.more || [])])].sort((x,y) => x-y);   // more: extra values past max
  const d = document.createElement('div'); d.className = 'ctrl';
  d.innerHTML = '<div class="lbl"><label id="l_'+key+'">'+label+' <span class="unit">'+unit+'</span></label>'+
    (opt.info ? '<span class="info" tabindex="0" role="note" aria-label="'+opt.info+'" data-tip="'+opt.info+'">i</span>' : '')+
    (opt.lock ? '<button type="button" class="lock optonly" aria-pressed="false" aria-label="Lock '+label+'" title="Lock"></button>' : '')+'</div>'+
    '<div class="wrow"><button type="button" aria-label="Decrease '+label+'">‹</button>'+
    '<div class="wheel" id="w_'+key+'" tabindex="0" role="spinbutton" aria-labelledby="l_'+key+'" aria-valuemin="'+min+'" aria-valuemax="'+vals.at(-1)+'"><div class="track"></div></div>'+
    '<button type="button" aria-label="Increase '+label+'">›</button></div>';
  parent.appendChild(d);
  const w = d.querySelector('.wheel'), tr = w.firstChild, [dec, inc] = d.querySelectorAll('.wrow button');
  const item = v => { const e = document.createElement('span'); e.textContent = v; return e; };
  tr.append(...vals.map(item));
  let shown = -1, t = 0;
  const mark = i => { tr.children[shown]?.classList.remove('on'); shown = i; tr.children[i].classList.add('on'); w.setAttribute('aria-valuenow', vals[i]); };
  const set = v => {   // preset values not on the wheel are inserted so the wheel always shows S exactly
    S[key] = v;
    let i = vals.findIndex(x => x >= v - 1e-9); if (i < 0) i = vals.length;   // past the end: append
    if (i === vals.length || Math.abs(vals[i]-v) > 1e-9){ vals.splice(i,0,v); tr.insertBefore(item(v), tr.children[i]); if (shown >= i) shown++; }
    mark(i); w.scrollLeft = i*IW;
  };
  w.addEventListener('scroll', () => {
    const i = Math.max(0, Math.min(vals.length-1, Math.round(w.scrollLeft/IW)));
    if (i !== shown){ mark(i); S[key] = vals[i]; w.dispatchEvent(new Event('input')); update(); }   // live: the views follow the wheel while it is still moving
    clearTimeout(t); t = setTimeout(() => { if (Math.abs(w.scrollLeft - i*IW) > 1) w.scrollTo({left:i*IW, behavior:'smooth'}); }, 80);   // never rest between values
  });
  // mouse users: vertical wheel steps one value; click a value to jump to it
  w.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)){ e.preventDefault(); w.scrollBy({left:Math.sign(e.deltaY)*IW}); } }, {passive:false});
  // tap/click a value to centre it; mouse can also drag (touch scrolls natively, which fires pointercancel)
  let drag = null;
  const go = i => w.scrollTo({left:Math.max(0, Math.min(vals.length-1, i))*IW, behavior:'smooth'});
  w.addEventListener('pointerdown', e => { if (e.button) return;
    drag = {x:e.clientX, l:w.scrollLeft, moved:false, mouse:e.pointerType === 'mouse'};
    if (drag.mouse) w.setPointerCapture(e.pointerId); });
  w.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4 && !drag.moved){ drag.moved = true; if (drag.mouse) w.style.scrollSnapType = 'none'; }
    if (drag.moved && drag.mouse) w.scrollLeft = drag.l - dx; });
  w.addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null;
    if (d.moved){ w.style.scrollSnapType = ''; return go(Math.round(w.scrollLeft/IW)); }
    const x = w.scrollLeft + e.clientX - w.getBoundingClientRect().left - w.clientLeft;   // tapped value from pointer position
    go(Math.round((x - w.clientWidth/2)/IW)); });
  w.addEventListener('pointercancel', () => { drag = null; w.style.scrollSnapType = ''; });
  dec.addEventListener('click', () => w.scrollBy({left:-IW, behavior:'smooth'}));
  inc.addEventListener('click', () => w.scrollBy({left:IW, behavior:'smooth'}));
  const lk = d.querySelector('.lock');
  if (lk){ const draw = () => { lk.innerHTML = LOCK_SVG(locks[key]); lk.setAttribute('aria-pressed', !!locks[key]); d.classList.toggle('locked', !!locks[key]); d.querySelector('.wrow').inert = !!locks[key]; };
    lk.addEventListener('click', () => { locks[key] = !locks[key]; draw(); update(); }); draw(); }
  set.vals = vals; refs[key] = set; set(S[key]);
}
const LOCK_SVG = on => '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="'+(on ? 'M5 7V5a3 3 0 0 1 6 0v2' : 'M5 7V5a3 3 0 0 1 5.8-1')+'" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const LENS_KEYS = ['f','N','circle','k','mp','defocus'];
const setLens = (k, v) => { if (!locks[k]) refs[k](v); };   // presets and cameras leave locked parameters in place
let optT = 0;
function optimise(){   // one parameter at a time, 2 s apart, so each change can be seen; then the locks and button go away
  afStop(); clearTimeout(optT); S.noLens = false;
  const o = optimiseLens(locks, Object.fromEntries(LENS_KEYS.map(k => [k, refs[k].vals.slice()])));
  const todo = ['focus', ...LENS_KEYS].filter(k => !locks[k] && o[k] !== S[k]);
  $('#optimise').disabled = true; document.querySelectorAll('.lock').forEach(b => b.disabled = true);
  const done = () => { document.body.classList.remove('opt'); $('#optimise').disabled = false; document.querySelectorAll('.lock').forEach(b => b.disabled = false); };
  const step = i => {
    document.querySelectorAll('.ctrl.changing').forEach(e => e.classList.remove('changing'));
    if (i === todo.length) return done();
    const k = todo[i]; refs[k](o[k]); $('#w_'+k).closest('.ctrl').classList.add('changing'); update();
    optT = setTimeout(() => step(i+1), 2000);
  };
  step(0);
}

function buildPresetButtons(){
  const pb = $('#presets'); pb.innerHTML = ''; let lastG = null;
  PRESETS.forEach((p,i) => {
    if (p.g !== lastG){ const h = document.createElement('div'); h.className = 'pg'; h.textContent = p.g; pb.appendChild(h); lastG = p.g; }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.dataset.i = i;
    b.addEventListener('click', () => applyPreset(i));
    pb.appendChild(b);
  });
  pb.insertAdjacentHTML('beforeend', '<div class="pg">Without a lens</div><button type="button" id="noLens">No lens</button>');
  $('#noLens').addEventListener('click', () => { S.noLens = !S.noLens; update(); });
}
/* One-shot autofocus: the motor drives the lens until the target is in focus. Lens travel is linear in 1/distance, so that is what is eased. */
let afRaf = 0;
const afStop = () => { cancelAnimationFrame(afRaf); afRaf = 0; };
function autofocus(){
  afStop();
  const a = 1/S.focus, b = 1/S.dist, t0 = performance.now(), ms = 1400;
  if (a === b || matchMedia('(prefers-reduced-motion: reduce)').matches){ refs.focus(S.dist); return update(); }
  const step = now => {
    const t = Math.min(1, Math.max(0, (now-t0)/ms)), e = t*t*(3-2*t);
    if (t < 1){ S.focus = 1/(a + (b-a)*e); afRaf = requestAnimationFrame(step); } else { afRaf = 0; refs.focus(S.dist); }
    update();
  };
  afRaf = requestAnimationFrame(step);
}
function applySensor(key){
  const sn = SENSORS[key]; if (!sn) return;
  afStop();
  refs.resW(sn.w); refs.resH(sn.h); refs.pitch(sn.pitch); setLens('focus', sn.focus ?? DEF.focus);
  Object.assign(STOCK, sn.reference);
  PRESETS[0] = Object.assign({g:'Reference lens', name:'Reference '+sn.reference.f+' mm f/'+sn.reference.N+' ('+sn.short+')', note:'Baseline for comparison.'}, sn.reference);
  buildPresetButtons();
  const l = sn.def || sn.reference; S.noLens = false;   // a camera module starts with its own lens
  setLens('f',l.f); setLens('N',l.N); setLens('circle',l.circle); setLens('k',l.k); setLens('mp',l.mp);
  $('#sensorSel').value = key; $('#sensorNote').textContent = sn.note + (sn.def ? '' : ' Distortion and image circle are estimates.');
  update();
}
function applyPreset(i){
  const p = PRESETS[i];
  S.noLens = false;   // choosing a lens puts one back
  setLens('f',p.f); setLens('N',p.N); setLens('circle',p.circle); setLens('k',p.k); setLens('mp',p.mp); update();
}
const isActive = p => !S.noLens && p.f===S.f && p.N===S.N && p.circle===S.circle && p.k===S.k && p.mp===S.mp;
function buildControls(){
  const L = $('#lensCtrls');
  addCtrl(L,'f','Focal length',F_MIN,F_MAX,0.05,'mm',{lock:1,info:'Lens-to-sensor distance at infinity focus. Longer = narrower view, bigger target.'});
  addCtrl(L,'N','F-number',0.5,8,0.1,'f/',{dp:1, lock:1, info:'Focal length / aperture diameter. Lower = more light, shallower depth of field.', more:[9,10,11,13,14,16,18,20,22,25,29,32,36,40,45,51,57,64,72,81,90,102,114,128,144,161,181,203,228,256]});   // third stops past f/8: openings small enough for a pinhole
  addCtrl(L,'circle','Image circle',3,20,0.1,'mm',{dp:1,lock:1,info:'Diameter of the image the lens projects. Must exceed the sensor diagonal or corners go dark.'});
  addCtrl(L,'k','Distortion',-25,5,0.05,'%',{lock:1,info:'Edge magnification error. Negative = barrel (bulges out), positive = pincushion.'});
  addCtrl(L,'mp','Lens resolution',1,24,0.5,'MP',{dp:1,lock:1,info:"Detail the lens can resolve. Below the sensor's MP, the lens limits sharpness."});
  addCtrl(L,'defocus','Blur',0,20,0.5,'µm',{dp:1,lock:1,info:'Extra blur spot size on the sensor, e.g. from focus error or tolerances.'});
  const SC = $('#sensorCtrls');
  addCtrl(SC,'resW','Resolution width',320,8192,1,'px',{dp:0});
  addCtrl(SC,'resH','Resolution height',240,6144,1,'px',{dp:0});
  addCtrl(SC,'pitch','Pixel pitch',0.8,5,0.01,'µm');
  ['resW','resH','pitch'].forEach(k => $('#w_'+k).addEventListener('input', () => { $('#sensorSel').value = 'custom'; $('#sensorNote').textContent = 'Custom.'; }));
  const ss = $('#sensorSel');
  const og = {};
  for (const k in SENSORS){
    const g = SENSORS[k].g, o = document.createElement('option'); o.value = k; o.textContent = SENSORS[k].name;
    if (!og[g]){ og[g] = document.createElement('optgroup'); og[g].label = g; ss.appendChild(og[g]); }
    og[g].appendChild(o);
  }
  const oc = document.createElement('option'); oc.value = 'custom'; oc.textContent = 'Custom'; ss.appendChild(oc);
  ss.addEventListener('change', () => { if (ss.value !== 'custom') applySensor(ss.value); });
  const sel = $('#target');
  for (const k in TARGETS){ const o = document.createElement('option'); o.value = k; o.textContent = TARGETS[k].label; sel.appendChild(o); }
  sel.value = S.target;
  sel.addEventListener('change', () => {
    const T = TARGETS[sel.value]; S.target = sel.value; refs.objW(T.w); refs.objH(T.h); update();
  });
  const T = $('#targetCtrls');
  addCtrl(T,'dist','Target distance',0.5,300,0.1,'m',{log:true,dp:1});
  addCtrl(T,'objW','Target width',0.05,6,0.01,'m');
  addCtrl(T,'objH','Target height',0.05,6,0.01,'m');
  addCtrl($('#focusCtrls'),'focus','Focus distance',0.5,300,0.1,'m',{log:true,dp:1,lock:1});
  $('#w_focus').addEventListener('input', afStop);   // focusing by hand takes over from the motor
  $('#optimise').addEventListener('click', optimise);
  $('#af').addEventListener('click', autofocus); $('#af2').addEventListener('click', autofocus);   // the same trigger beside the wheel and on the lens view
  buildPresetButtons();
  $('#cmp').addEventListener('click', e => { if (e.target.closest('a')) return; const tr = e.target.closest('tr[data-i]'); if (tr) applyPreset(+tr.dataset.i); });
  const fb = $('#fmtBtns'); fb.innerHTML = '<span>Set image circle to:</span>';
  FORMATS.forEach(([n,d]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = n+' ('+d+' mm)';
    b.addEventListener('click', () => { refs.circle(d); update(); });
    fb.appendChild(b);
  });
  $('#setRef').addEventListener('click', () => {
    for (const k of ['f','N','circle','k','mp']) STOCK[k] = S[k];
    Object.assign(PRESETS[0], {f:S.f, N:S.N, circle:S.circle, k:S.k, mp:S.mp, name:'Reference '+S.f+' mm f/'+S.N});
    buildPresetButtons(); update();
  });
  $('#reset').addEventListener('click', () => {
    Object.assign(S, DEF); for (const k in refs) refs[k](S[k]);
    $('#target').value = S.target; applySensor(DEFAULT_SENSOR);
  });
}

/* ---------- readouts ---------- */
function card(k,v,s,cls){ return '<div class="card '+(cls||'')+'"><div class="k">'+k+'</div><div class="v">'+v+'</div><div class="s">'+s+'</div></div>'; }
function renderCards(c){
  const zoom = S.f/STOCK.f;
  const cls = doriClass(c.pxmSel);
  const clsCss = cls==='Below Detect' ? 'bad' : (cls==='Recognise'||cls==='Identify' ? 'ok' : '');
  const coverBad = S.circle < c.sd.d - 0.15;
  const html = [
    card('Field of view', fx(c.sel.h)+'° × '+fx(c.sel.v)+'°', 'Ref '+fx(c.stk.h)+'° × '+fx(c.stk.v)+'°'),
    card('Zoom', '×'+fx(zoom,2), fx(c.ppd,1)+' px/° (ref '+fx(c.ppdStk,1)+')'),
    card('Pixels on target', fx(c.tgtSel.w,0)+' × '+fx(c.tgtSel.h,0)+' px', 'Ref '+fx(c.tgtStk.w,0)+' × '+fx(c.tgtStk.h,0)+' px · '+fx(c.mmPerPx,1)+' mm/px'),
    card('Density', fx(c.pxmSel,0)+' px/m', cls+' (ref '+doriClass(c.pxmStk)+')', clsCss),
    card('View at '+S.dist+' m', viewAt(c.sel,S.dist), 'Ref '+viewAt(c.stk,S.dist)),
    card('Aperture', 'f/'+fx(S.N,1), c.light < .1 ? '1/'+Math.round(1/c.light)+' of the light vs ref' : '×'+fx(c.light,2)+' light vs ref'),
    S.noLens ? card('Depth of field', 'None', 'No lens: every distance is blurred alike', 'bad') : card('Depth of field', fx(c.near,1)+' to '+fx(c.far,1)+' m', 'Hyperfocal '+fx(c.hyper,0)+' m'),
    card('Effective resolution', '≈ '+fx(c.shSel.effMP,1)+' MP', 'MTF at Nyquist '+fx(c.shSel.mN*100,0)+'%', c.shSel.effMP<0.6*SENSOR_PX.w*SENSOR_PX.h/1e6?'bad':''),
    card('Coverage', fx(c.cov*100,0)+'%', fx(c.usableMP,1)+' of '+fx(SENSOR_PX.w*SENSOR_PX.h/1e6,1)+' MP lit', coverBad?'bad':'ok')
  ];
  $('#cards').innerHTML = html.join('');
  $('#sensorCards').innerHTML =
    card('Sensor size', fx(c.sd.w,2)+' × '+fx(c.sd.h,2)+' mm', fx(c.sd.d,2)+' mm diagonal')+
    card('Image circle', fx(S.circle,1)+' mm', (coverBad?'−':'+')+fx(Math.abs(S.circle-c.sd.d),1)+' mm vs diagonal', coverBad?'bad':'ok')+
    card('Lit pixels', fx(c.usableMP,1)+' MP', fx(c.cov*100,0)+'% of sensor');
  $('#sensorInfo').textContent = fx(c.sd.w,2)+' × '+fx(c.sd.h,2)+' mm, '+fx(c.sd.d,2)+' mm diag.';
  $('#capSel').textContent = 'Camera frame, '+fx(S.f,2)+' mm, '+fx(c.sel.h)+'°';
  let rows = '<tr><th>Level</th><th>Needs</th><th>Selected</th><th>Reference</th></tr>';
  for (const [n,v,col] of DORI){
    rows += '<tr><td><i class="sw" style="background:var('+col+')"></i>'+n+'</td><td>'+v+' px/m</td><td>'+fx(S.f/(v*c.sd.p),0)+' m</td><td>'+fx(STOCK.f/(v*c.sd.p),0)+' m</td></tr>';
  }
  $('#dori').innerHTML = rows;
  const nPin = Math.sqrt(S.f*1000/airyUm(1));   // opening = Airy disc: the sharpest a hole can be
  let note = S.noLens ? 'Only the opening is left: nothing bends the light. F-number sets its size. A pinhole camera is sharpest near f/'+Math.round(nPin)+' ('+fx(1000*S.f/nPin,0)+' µm opening); smaller still, and diffraction spreads the light again.' : '';
  $('#noLens').classList.toggle('active', S.noLens); $('#noLens').setAttribute('aria-pressed', S.noLens);
  document.querySelectorAll('#presets button[data-i]').forEach(b => {
    const p = PRESETS[b.dataset.i], on = isActive(p);
    b.classList.toggle('active', on); if (on) note = p.note;
  });
  $('#presetNote').innerHTML = note;
  renderCompare(c);
}
function renderCompare(c){
  const sd = c.sd, sM = S.focus;
  let h = '<tr><th>Lens</th><th>FOV</th><th>View</th><th>Target</th><th>DORI</th><th>In focus</th><th>Lit</th><th>Eff. MP</th></tr>';
  PRESETS.forEach((p,i) => {
    const fo = fov(p.f, sd), pxm = p.f/(S.dist*sd.p), d = dof(p.f, p.N, sd, sM), cov = coverage(sd, p.circle), sh = sharpness(p.N, p.mp, blurUm(p.f, p.N, sM, S.dist), sd, p.circle);
    const cls = doriClass(pxm), full = cov > 0.995;
    h += '<tr data-i="'+i+'"'+(isActive(p)?' class="act"':'')+'><td>'+p.name+'</td><td>'+fovTxt(fo)+'</td><td>'+viewAt(fo,S.dist)+'</td><td>'+
      fx(S.objW*pxm,0)+' × '+fx(S.objH*pxm,0)+' px</td><td>'+cls+'</td><td>'+fx(d.near,1)+' to '+fx(d.far,1)+' m</td>'+
      '<td style="color:'+(full?'var(--good)':'var(--warn)')+'">'+(full?'':'⚠ ')+fx(cov*100,0)+'%</td><td>'+fx(sh.effMP,1)+'</td></tr>';
  });
  $('#cmp').innerHTML = h;
}

/* ---------- update ---------- */
function update(){
  SENSOR_PX.w = S.resW; SENSOR_PX.h = S.resH;
  $('#afRow').hidden = $('#af2').hidden = !SENSORS[$('#sensorSel').value]?.af; $('#af').disabled = $('#af2').disabled = S.noLens || !!locks.focus;
  $('#afNote').textContent = afRaf ? 'Focusing: the motor is moving the lens.' : S.focus === S.dist ? 'Focused on the target. Autofocus is off, so the lens stays there if the target moves.'
    : 'Autofocus is off: the lens stays focused at '+S.focus+' m until triggered.';
  document.querySelectorAll('.referenceName').forEach(e => { e.textContent = STOCK.f+' mm f/'+STOCK.N; });
  const c = calc();
  renderCards(c);
  drawTop(c);
  drawScene($('#sceneSel'), S.f, S.k, S.circle, c.sd);
  drawLens(c);
  drawSensor(c);
}
buildControls();
applySensor(DEFAULT_SENSOR);
(function(){
  const cv = $('#top');
  let raf = 0; const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); };
  const toX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left)*cv.width/r.width; };
  const onHandle = e => topLayout && Math.abs(toX(e) - (topLayout.x0 + Math.min(S.dist, TOP_RANGE)*topLayout.sc)) <= 18;
  cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', e => {
    if (!onHandle(e)) return;
    topDrag = {L:TOP_RANGE};
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault(); cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', e => {
    if (!topDrag){ cv.style.cursor = onHandle(e) ? 'ew-resize' : 'default'; return; }
    const px = Math.min(cv.width-10, Math.max(topLayout.x0, toX(e)));
    const d = Math.min(300, topDrag.L, Math.max(0.5, Math.round((px - topLayout.x0)/topLayout.sc*10)/10));
    if (d !== S.dist){ refs.dist(d); if (!$('#optimise').disabled) document.body.classList.add('opt'); schedule(); }   // moving the target turns on the lens optimiser
  });
  const end = () => { if (!topDrag) return; topDrag = null; cv.style.cursor = 'default'; update(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
})();
update();
(function(){   // lens view: drag the lens to change the focal length, trace light from the point under the pointer or tour the target when nothing points at it, and keep the rays flowing while on screen
  const cv = $('#lens'); cv.style.touchAction = 'pan-y';
  let drag = null, upd = 0, held = false;   // held: the pointer is on a picture and places the traced point
  const end = () => { if (drag){ drag = null; cv.style.cursor = 'default'; } };
  const move = e => {
    const q = cv.getBoundingClientRect(), k = cv.width/q.width, x = (e.clientX-q.left)*k, y = (e.clientY-q.top)*k, g = lensGrab;
    if (drag && !e.buttons) end();   // the release was missed, e.g. outside the window
    if (drag && e.type === 'pointermove'){   // the lens follows the pointer at the diagram's scale, in wheel steps
      const f = Math.min(F_MAX, Math.max(F_MIN, Math.round((drag.f + (x-drag.x)/g.k)*10)/10));
      if (f !== S.f){ refs.f(f); if (!upd) upd = requestAnimationFrame(() => { upd = 0; update(); }); }
      return;
    }
    const onLens = Math.abs(x-g.x) <= g.w && Math.abs(y-g.y) <= g.r;
    if (onLens && e.type === 'pointerdown' && !e.button && !locks.f){
      drag = {x, f:S.f}; try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault(); cv.style.cursor = 'grabbing'; return;
    }
    const b = lensBoxes.find(b => x >= b.x && x <= b.x+b.w && y >= b.y && y <= b.y+b.h);   // either picture of the target sets the traced point
    cv.style.cursor = onLens ? 'ew-resize' : b ? 'crosshair' : 'default'; held = !!b;
    if (b){ lensPt = {u:(x-b.x)/b.w, v:(y-b.y)/b.h}; drawLensFrame(tweens.lens.A); }
  };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, end);
  cv.addEventListener('pointerleave', () => { held = false; });
  let raf = 0, last = 0;
  const flow = now => {
    if (!held){   // nobody is pointing: the traced point wanders over the whole target, easing away from wherever the pointer left it
      const t = now/1000, k = 1 - Math.exp(-Math.min(.05, (now-last)/1000)/.5);
      lensPt = {u:lensPt.u + (.5 + .48*Math.sin(t/1.9) - lensPt.u)*k, v:lensPt.v + (.5 + .48*Math.sin(t/2.9) - lensPt.v)*k};   // two unrelated periods, so the path never repeats
    }
    last = now; drawLensFrame(tweens.lens.A); raf = requestAnimationFrame(flow);
  };
  new IntersectionObserver(es => {
    cancelAnimationFrame(raf);
    if (es.at(-1).isIntersecting && !matchMedia('(prefers-reduced-motion: reduce)').matches) flow(performance.now());
  }).observe($('#lens'));
})();
