"use strict";
/* Canvas drawing: top-down view, scene views, lens side view, sensor and image circle, target picture. Reads the state in model.js. */

const $ = s => document.querySelector(s);
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* ---------- top-down view ---------- */
let topDrag = null, topLayout = null;
const TOP_RANGE = 20;   // top-down view always shows 0 to 20 m
function drawTopFrame(c, A){   // A: animated geometry, eased toward c by topTick
  const cv = $('#top'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  const ink = css('--ink'), muted = css('--muted'), line = css('--line'), acc = css('--accent'), acc2 = css('--accent2'), good = css('--good');
  const x0 = 40, cy = H/2;
  const Dmax = TOP_RANGE;
  const sc = (W-x0-30)/Dmax;
  topLayout = {x0, sc};
  const X = d => x0 + d*sc, Y = m => cy - m*sc;
  ctx.font = '12px system-ui,sans-serif'; ctx.textBaseline = 'middle';
  const step = niceStep(Dmax/7);
  ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.fillStyle = muted; ctx.textAlign = 'center';
  for (let d=0; d<=Dmax+1e-9; d+=step){ ctx.beginPath(); ctx.moveTo(X(d),0); ctx.lineTo(X(d),H-18); ctx.stroke(); ctx.fillText((Math.round(d*100)/100)+' m', X(d), H-8); }
  if (!S.noLens && A.far > A.near){
    const fe = Math.min(A.far, Dmax), xa = X(A.near), xb = X(fe);
    ctx.fillStyle = good; ctx.globalAlpha = .13; ctx.fillRect(xa, 0, Math.max(2,xb-xa), H-18); ctx.globalAlpha = 1;
    ctx.fillStyle = good; ctx.textAlign = 'left';
    ctx.fillText('in focus '+fx(c.near,1)+' to '+fx(c.far,1)+' m', Math.min(Math.max(xa+4, x0+4), W-160), 14);
  }
  if (!S.noLens && A.focus <= Dmax){
    ctx.strokeStyle = good; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(A.focus),0); ctx.lineTo(X(A.focus),H-18); ctx.stroke();
  }
  const wedge = (hDeg, fill, stroke, dash) => {
    if (hDeg >= 179) return;
    const t = Math.tan(rad(hDeg/2));
    ctx.beginPath(); ctx.moveTo(x0,cy); ctx.lineTo(X(Dmax),Y(Dmax*t)); ctx.lineTo(X(Dmax),Y(-Dmax*t)); ctx.closePath();
    ctx.globalAlpha = .16; ctx.fillStyle = fill; ctx.fill(); ctx.globalAlpha = 1;
    ctx.setLineDash(dash); ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
  };
  wedge(A.stkH, muted, muted, [6,4]);
  wedge(A.selH, acc, acc, []);
  if (A.selH < 179){ const h = rad(A.selH/2); ctx.strokeStyle = acc; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x0, cy, 56, -h, h); ctx.stroke(); }   // field of view arc; its value sits under the camera label
  ctx.textAlign = 'center';
  DORI.forEach(([n,v,col],i) => {
    const d = A.dori[i]; if (d > Dmax) return;
    ctx.strokeStyle = css(col); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(d),cy-9); ctx.lineTo(X(d),cy+9); ctx.stroke();
    ctx.fillStyle = ink; ctx.fillText(n[0], X(d), cy-17);
  });
  ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(x0-12,cy-8); ctx.lineTo(x0,cy-4); ctx.lineTo(x0,cy+4); ctx.lineTo(x0-12,cy+8); ctx.closePath(); ctx.fill();
  ctx.textAlign = 'left'; ctx.fillStyle = muted; ctx.fillText('camera', 4, cy+22);
  ctx.save(); ctx.font = '600 12px system-ui,sans-serif'; ctx.strokeStyle = css('--bg'); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.fillStyle = ink;
  ctx.strokeText(fx(c.sel.h,1)+'° FOV', 4, cy+38); ctx.fillText(fx(c.sel.h,1)+'° FOV', 4, cy+38); ctx.restore();   // halo: the wedge edge can cross it
  const w = 2*A.dist*Math.tan(rad(A.selH/2)), off = A.dist > Dmax, hx = X(Math.min(A.dist, Dmax));
  ctx.strokeStyle = acc2; ctx.lineWidth = 2; ctx.setLineDash([5,3]);
  ctx.beginPath(); ctx.moveTo(hx,off?0:Y(w/2)); ctx.lineTo(hx,off?H-18:Y(-w/2)); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = acc2; ctx.beginPath(); ctx.roundRect(hx-15, cy-10, 30, 20, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath();
  ctx.moveTo(hx-10,cy); ctx.lineTo(hx-4,cy-5); ctx.lineTo(hx-4,cy+5); ctx.closePath();
  ctx.moveTo(hx+10,cy); ctx.lineTo(hx+4,cy-5); ctx.lineTo(hx+4,cy+5); ctx.closePath(); ctx.fill();
  const dl = fx(S.dist,1)+' m', dw = ctx.measureText(dl).width+14, px = Math.min(W-dw/2-2, Math.max(dw/2+2, hx));   // live distance pill
  ctx.fillStyle = acc2; ctx.beginPath(); ctx.roundRect(px-dw/2, 30, dw, 20, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(dl, px, 40);
  const nearL = hx < 330; ctx.textAlign = nearL ? 'left' : 'right'; const tx = nearL ? hx+22 : hx-8; ctx.fillText((off?S.dist+' m (off scale) ':'')+viewAt(c.sel,S.dist), tx, cy+34);
  ctx.fillText(TARGETS[S.target].label+' ('+fx(c.tgtSel.h,0)+' px tall)', tx, cy+50);
  if (!S.noLens && A.focus <= Dmax){   // focus label, vertical along its line, drawn last on a backing so nothing crosses it
    const fl = 'focus '+fx(S.focus,1)+' m', fw = ctx.measureText(fl).width;
    ctx.save(); ctx.translate(X(A.focus)+9, H-24); ctx.rotate(-Math.PI/2);
    ctx.fillStyle = css('--panel'); ctx.globalAlpha = .85; ctx.beginPath(); ctx.roundRect(-3, -8, fw+6, 16, 4); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = good; ctx.textAlign = 'left'; ctx.fillText(fl, 0, 0); ctx.restore();
  }
}
/* Eases numbers (and number arrays) in T toward their targets with a ~70 ms time constant, redrawing each frame. */
const tweens = {};
function tween(id, T, draw, snap){
  const s = tweens[id] ||= {raf:0};
  s.T = T; s.draw = draw;
  if (!s.A || matchMedia('(prefers-reduced-motion: reduce)').matches){ s.A = structuredClone(T); cancelAnimationFrame(s.raf); s.raf = 0; return draw(s.A); }
  for (const key of snap || []) s.A[key] = T[key];
  if (!s.raf){ s.last = performance.now(); s.raf = requestAnimationFrame(t => tweenTick(s, t)); }
}
function tweenTick(s, t){
  const k = 1 - Math.exp(-Math.max(0, t - s.last)/70); s.last = t; let moving = false;
  const ease = (a, b) => { const v = a + (b - a)*k; if (Math.abs(b - v) > 1e-3*Math.max(1, Math.abs(b))){ moving = true; return v; } return b; };
  for (const key in s.T) s.A[key] = Array.isArray(s.T[key]) ? s.T[key].map((b,i) => ease(s.A[key][i], b)) : ease(s.A[key], s.T[key]);
  s.draw(s.A);
  s.raf = moving ? requestAnimationFrame(t => tweenTick(s, t)) : 0;
}
function drawTop(c){
  const T = {selH:c.sel.h, stkH:c.stk.h, near:c.near, far:Math.min(c.far, 1e4), focus:S.focus, dist:S.dist, dori:DORI.map(([,v]) => S.f/(v*c.sd.p))};
  tween('top', T, A => drawTopFrame(c, A), topDrag ? ['dist'] : []);   // the dragged line tracks the pointer exactly
}

/* ---------- scene views ---------- */
function drawScene(cv, f, k, circle, sd){
  tween(cv.id, {f, k, circle, w:sd.w, h:sd.h, d:sd.d, dist:S.dist}, A => drawSceneFrame(cv, A));
}
function drawSceneFrame(cv, {f, k, circle, dist, ...sd}){
  cv.height = Math.round(cv.width*sd.h/sd.w);
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  const rmax = Math.hypot(sd.w/2, sd.h/2), sc = W/sd.w, camH = dist < 8 ? 1.7 : 3;
  const proj = (X,Y,Z) => {
    const x = f*X/Z, y = f*Y/Z, r = Math.hypot(x,y), g = 1 + k/100*(r/rmax)*(r/rmax);
    return [W/2 + x*g*sc, H/2 - y*g*sc];
  };
  const hy = H/2;
  const sky = ctx.createLinearGradient(0,0,0,hy); sky.addColorStop(0,'#5f9bd6'); sky.addColorStop(1,'#cfe3f3');
  ctx.fillStyle = sky; ctx.fillRect(0,0,W,hy);
  const gr = ctx.createLinearGradient(0,hy,0,H); gr.addColorStop(0,'#7c8a74'); gr.addColorStop(1,'#4d5a47');
  ctx.fillStyle = gr; ctx.fillRect(0,hy,W,H-hy);
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1;
  const poly = pts => { ctx.beginPath(); pts.forEach((q,i) => i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.stroke(); };
  const gs = dist < 8 ? 0.5 : 5;
  for (let X=-40; X<=40; X+=gs){
    const pts = []; for (let i=0;i<=60;i++){ const Z = 1*Math.pow(400, i/60); pts.push(proj(X,-camH,Z)); } poly(pts);
  }
  const zl = [1,2,3,4,5,6,8]; for (let Z=10; Z<=400; Z+=10) zl.push(Z);
  for (const Z of zl){
    const pts = []; for (let i=0;i<=40;i++){ pts.push(proj(-100+200*i/40,-camH,Z)); } poly(pts);
  }
  const people = [[10,-3],[18,2.5],[30,-4],[45,3],[70,-5],[100,4],[150,-6],[220,5]].map(p => ({Z:p[0],X:p[1],t:false}));
  people.push({Z:dist, X:0, t:true});
  people.sort((a,b) => b.Z-a.Z);
  const person = (X,Z,col,out) => {
    const foot = proj(X,-camH,Z), head = proj(X,-camH+1.7,Z), h = foot[1]-head[1];
    if (h < 0) return;
    const w = h*0.3, cx = foot[0];
    if (cx < -50 || cx > W+50 || foot[1] < -20 || foot[1] > H+20000) return;
    ctx.fillStyle = col;
    if (h < 2){ ctx.fillRect(cx-0.7, head[1], 1.4, Math.max(1.5,h)); }
    else {
      ctx.beginPath(); ctx.arc(cx, head[1]+0.07*h, 0.065*h, 0, 2*Math.PI); ctx.fill();
      ctx.beginPath(); ctx.roundRect(cx-w/2, head[1]+0.15*h, w, 0.4*h, w*0.3); ctx.fill();
      ctx.fillRect(cx-w*0.38, head[1]+0.54*h, w*0.34, 0.46*h);
      ctx.fillRect(cx+w*0.04, head[1]+0.54*h, w*0.34, 0.46*h);
    }
    if (out){ ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(cx-w/2-3, head[1]-3, w+6, h+6); }
    if (h > 9 && foot[1] < H-12 && cx>8 && cx<W-8){
      ctx.font = '11px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText((Z<10?Z.toFixed(1):Math.round(Z))+' m', cx, foot[1]+11);
    }
  };
  people.forEach(p => person(p.X, p.Z, p.t ? '#e03131' : '#23303f', p.t));
  const R = circle/2*sc;
  const g = ctx.createRadialGradient(W/2,H/2,R*0.98,W/2,H/2,R*1.03);   // dark only past the image circle, with a short soft edge: a circle that covers the sensor leaves clean corners
  g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,1)');
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  if (circle < sd.d - 0.15){
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(8,H-30,250,22);
    ctx.fillStyle = '#ff8787'; ctx.font = '12px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Image circle smaller than sensor: dark corners', 14, H-19);
  }
}

/* ---------- target, lens and sensor: side view ---------- */
let lensC = null, lensPt = {u:.5, v:.5}, lensBoxes = [], lensGrab = null;   // latest calc; traced point (0..1 across the target); where the two pictures of it are drawn; where the lens can be grabbed
function drawLens(c){
  lensC = c;
  const spot = c.spotUm/S.pitch;   // blur spot on the sensor, px
  tween('lens', {f:S.f, N:S.N, h:c.sd.h, img:c.tgtSel.h*c.sd.p, spot:!S.noLens && S.dist < S.focus ? -spot : spot, lens:S.noLens ? 0 : 1}, drawLensFrame);   // spot < 0: the light would meet behind the sensor. lens: 1 present, 0 removed, in between while it fades
}
function drawLensFrame(A){
  const cv = $('#lens'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, c = lensC;
  ctx.clearRect(0,0,W,H);
  const ink = css('--ink'), muted = css('--muted'), acc = css('--accent'), acc2 = css('--accent2');
  const cy = 150, yd = H-34, BW = 160, BH = 230, bx = W-14-BW, xs = 250, BL = 24;   // same way round as the top-down view: sensor left, scene right. BL: length of each aperture blade
  const ap = A.f/A.N;   // lens opening, mm
  const sc = Math.min((bx-84-xs)/F_MAX, 172/Math.max(A.h, ap));   // px/mm on the sensor side: fixed, unless the sensor or lens is too tall to fit
  const L = A.f*sc, hs = A.h/2*sc, hl = ap/2*sc;   // L: the focal length, from the lens to where light from a far point meets
  // out of focus, the lens sits off its focused position by as much as the light meets off the sensor. That is microns, so it is drawn enlarged: 15 µm already shows as most of the travel
  const dir = Math.sign(A.spot), cmm = Math.abs(A.spot)*S.pitch/1000, den = ap + dir*cmm;   // cmm: blur spot, mm
  const off = dir*Math.min(36, .45*L)*(1 - Math.exp(-(den > 0 ? cmm*A.f/den : Infinity)/.015))*A.lens;   // px. Positive: the lens is too far out, and the light meets in front of the sensor
  const xl = xs + L + off, xc = xs + off, r = hl*Math.abs(off)/L;   // where the light meets, and the half-height of the blur spot it leaves on the sensor
  ctx.strokeStyle = css('--line'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xs,cy); ctx.lineTo(bx,cy); ctx.stroke();   // optical axis
  // two pictures of the target, centred on the axis: the real thing on the right, what the sensor records on the left
  const zr = Math.min(BW/S.objW, BH/S.objH), dw = S.objW*zr, dh = S.objH*zr, oy = cy-dh/2, oxR = bx+(BW-dw)/2, oxL = 14+(BW-dw)/2;
  lensBoxes = [oxR, oxL].map(x => ({x, y:oy, w:dw, h:dh}));
  ctx.fillStyle = '#cfd6df'; for (const x of [oxR, oxL]) ctx.fillRect(x-6,oy-6,dw+12,dh+12);
  ctx.save(); ctx.beginPath(); ctx.rect(oxR,oy,dw,dh); ctx.clip(); ctx.translate(oxR,oy); figure(ctx, S.target, dw, dh); ctx.restore();
  const t = targetImage(c.tgtSel.w, c.tgtSel.h, c.shSel.sigmaPx), zz = dw/c.tgtSel.w;   // zz: screen px per sensor px
  ctx.imageSmoothingEnabled = dw < t.rw; ctx.drawImage(t.img, t.pad, t.pad, t.rw, t.rh, oxL, oy, dw, dh);
  // light from the traced point fans out; the aperture stop blocks all but what fills the lens, which is bent toward the image point
  const px = oxR + lensPt.u*dw, py = oy + lensPt.v*dh;
  const yi = cy - (lensPt.v-.5)*A.img*sc;   // image point on the sensor: upside down, true scale
  const yc = cy + (yi-cy)*L/(L+off);   // the rays meet on the line from the lens centre to the image point: on the sensor when in focus, else in front of it or behind it
  const us = hl > 14 ? [-.85,-.42,0,.42,.85] : [-.85,0,.85];   // fewer rays through a small opening, so they stay separate lines
  ctx.strokeStyle = acc2; ctx.lineWidth = 1.5; ctx.beginPath();
  const hit = u => { const yl = cy+u*hl, st = yl + (yl-py)*(xl-xs)/(px-xl); return st + (yi-dir*u*r - st)*A.lens; };   // where a ray through the opening at u lands; with no lens nothing bends it, so it carries straight on
  const th = Math.asin(Math.min(1, hl/L)), sag = L - Math.sqrt(Math.max(0, L*L - hl*hl)), e = 1.5;   // f/0.5: the lens closes into a sphere
  const cR = xl+e+sag-L, cL = xl-e-sag+L;   // centres of the front (right) and back (left) surfaces
  const surf = (x0, y0, x1, y1, cx) => {   // where the line from (x0,y0) inside the glass toward (x1,y1) leaves the surface centred at cx
    const n = Math.hypot(x1-x0, y1-y0), ux = (x1-x0)/n, uy = (y1-y0)/n, qx = x0-cx, qy = y0-cy, b = ux*qx + uy*qy;
    const t = -b + Math.sqrt(Math.max(0, b*b - (qx*qx + qy*qy - L*L))); return [x0+ux*t, y0+uy*t];
  };
  // each ray bends where it enters the glass and again where it leaves; the thin-lens path in and out is kept, so the focus maths is unchanged
  for (const u of us){ const yl = cy+u*hl, yh = hit(u); ctx.moveTo(px,py); ctx.lineTo(...surf(xl,yl,px,py,cR)); ctx.lineTo(...surf(xl,yl,xs,yh,cL)); ctx.lineTo(xs,yh); }
  for (const d of [-BL*.75,-BL*.35,BL*.35,BL*.75]){ ctx.moveTo(px,py); ctx.lineTo(xl+3, cy+Math.sign(d)*hl+d); }   // stopped by the blades
  ctx.globalAlpha = .3; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.setLineDash([10,8]); ctx.lineDashOffset = -performance.now()/25 % 18; ctx.stroke(); ctx.setLineDash([]);   // dashes march toward the sensor
  const ax = 14+BW+14;   // tip of the arrow from the sensor to its picture
  if (dir < 0 && A.lens > .99){   // behind the sensor: where the rays would have met
    ctx.save(); ctx.beginPath(); ctx.rect(ax+8,0,xs-ax-8,H); ctx.clip();
    ctx.beginPath(); for (const u of us){ ctx.moveTo(xs, yi+u*r); ctx.lineTo(xc, yc); } ctx.globalAlpha = .3; ctx.stroke(); ctx.restore();
  }
  // the lens to scale: one symmetric element in n = 1.5 glass, whose surface radius equals the focal length (lensmaker's equation); e is half its edge thickness
  lensGrab = {x:xl, y:cy, w:Math.max(14, e+sag+6), r:hl+BL, k:Math.min((bx-84-xs)/F_MAX, 172/A.h)};   // k: px per mm of drag, the scale before a wide opening shrinks it
  ctx.beginPath(); ctx.arc(xl+e+sag-L, cy, L, -th, th); ctx.arc(xl-e-sag+L, cy, L, Math.PI-th, Math.PI+th); ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = acc; ctx.globalAlpha = .25*A.lens; ctx.fill(); ctx.globalAlpha = A.lens; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = ink; for (const g of [-1,1]) ctx.fillRect(xl-3, cy+g*hl, 6, g*BL);   // aperture stop: nothing passes outside the opening
  ctx.fillRect(xs-6, cy-hs, 6, 2*hs);   // sensor
  const fi = Math.max(1, Math.min(A.img*sc/2, hs));
  ctx.fillStyle = acc2; ctx.globalAlpha = .55; ctx.fillRect(xs-6, cy-fi, 6, 2*fi); ctx.globalAlpha = 1;   // the part of the sensor the target lands on
  const y0 = Math.min(hit(-1), hit(1)), y1 = Math.max(hit(-1), hit(1));
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(xs-3, y0-3, 6, y1-y0+6, 3); ctx.fill(); ctx.stroke();   // where the traced point's light lands
  const xm = (xl+bx)/2;
  ctx.strokeStyle = ctx.fillStyle = muted; ctx.beginPath();   // witness lines; the target distance is not to scale, so its line is broken
  ctx.moveTo(xs,cy+hs+4); ctx.lineTo(xs,yd+6); ctx.moveTo(xl,cy+hl+BL+4); ctx.lineTo(xl,yd+6); ctx.moveTo(xc,yd-6); ctx.lineTo(xc,yd+6);
  ctx.moveTo(xl,yd); ctx.lineTo(xm-7,yd); ctx.moveTo(xm+7,yd); ctx.lineTo(bx,yd); ctx.moveTo(bx,yd-6); ctx.lineTo(bx,yd+6);
  ctx.moveTo(xm-10,yd+5); ctx.lineTo(xm-4,yd-5); ctx.moveTo(xm+4,yd+5); ctx.lineTo(xm+10,yd-5);
  ctx.moveTo(xs-14,cy); ctx.lineTo(ax,cy);   // sensor to the picture it records
  ctx.stroke(); ctx.beginPath(); ctx.moveTo(ax-2,cy); ctx.lineTo(ax+6,cy-4); ctx.lineTo(ax+6,cy+4); ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xc,yd); ctx.lineTo(xl,yd); ctx.stroke();   // focal length: from the lens to where the light meets, which is off the sensor when out of focus
  for (const [x,d] of [[xc,7],[xl,-7]]){ ctx.beginPath(); ctx.moveTo(x,yd); ctx.lineTo(x+d,yd-4); ctx.lineTo(x+d,yd+4); ctx.fill(); }
  const xa = xl + e + sag + 12, a = Math.min(7, hl);   // aperture: the gap between the blades, measured beside the lens
  if (hl >= 3){   // a pinhole is too small to measure with an arrow; its label still gives the size
    ctx.beginPath(); ctx.moveTo(xa,cy-hl); ctx.lineTo(xa,cy+hl); ctx.stroke();
    for (const [y,d] of [[cy-hl,a],[cy+hl,-a]]){ ctx.beginPath(); ctx.moveTo(xa,y); ctx.lineTo(xa-4,y+d); ctx.lineTo(xa+4,y+d); ctx.fill(); }
  }
  const spot = c.spotUm/S.pitch, sgn = S.dist < S.focus ? -1 : 1, len = mm => mm < 1 ? fx(mm*1000, mm < .01 ? 1 : 0)+' µm' : fx(mm,2)+' mm';
  const cm = spot*S.pitch/1000, gap = cm*(S.f*S.focus*1000/(S.focus*1000-S.f))/(S.f/S.N + sgn*cm);   // mm from the sensor to where the rays meet: spot = aperture × gap ÷ (lens to meeting point)
  const gapTxt = gap > 0 && isFinite(gap) ? len(gap) : '';
  const ym = Math.max(yi+r, yc) + 14, meas = A.lens > .99 && dir > 0 && xc-xs > 3;   // drawn only when they meet in front of the sensor
  if (meas){ ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xs,ym); ctx.lineTo(xc,ym); ctx.moveTo(xs,ym-4); ctx.lineTo(xs,ym+4); ctx.moveTo(xc,yc+3); ctx.lineTo(xc,ym+4); ctx.stroke(); ctx.lineWidth = 1.5; }
  ctx.fillStyle = acc2; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(px,py,4.5,0,2*Math.PI); ctx.fill(); ctx.stroke();   // the traced point, and where it ends up in the recorded picture
  ctx.save(); ctx.beginPath(); ctx.rect(oxL-6,oy-6,dw+12,dh+12); ctx.clip();   // the ring is the spot's size in the picture, kept inside it
  ctx.beginPath(); ctx.arc(oxL + lensPt.u*dw, py, Math.max(4.5, Math.abs(A.spot)*zz/2), 0, 2*Math.PI); ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = acc2; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  ctx.font = '12px system-ui,sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.strokeStyle = css('--bg'); ctx.lineWidth = 4; ctx.lineJoin = 'round';
  const halo = (s, x, y) => { ctx.strokeText(s, x, y); ctx.fillText(s, x, y); };   // labels the rays can cross keep a background outline
  const out = !S.noLens && Math.abs(yi-cy) > hs, yc1 = cy+BH/2+18;
  const airy = c.shSel.airy/S.pitch, soft = airy > 4;   // diffraction alone spreads a point over more than four pixels
  ctx.fillStyle = spot < .05 && !out && !soft ? css('--good') : ink;
  ctx.fillText(S.noLens ? 'no lens: light from this point lands as a spot '+fx(spot,0)+' px wide ('+len(cm)+'): '+len(c.geoUm/1000)+' from the size of the opening, '+len(c.shSel.airy/1000)+' from diffraction' : out ? 'this point is out of frame: its light misses the sensor' : spot < .05 ? 'in focus: the rays meet on the sensor'+(soft ? ', but diffraction at f/'+S.N+' spreads the point over '+fx(airy,0)+' px' : '') : 'the rays '+(sgn < 0 ? 'would meet ' : 'meet ')+gapTxt+(sgn < 0 ? ' behind' : ' in front of')+' the sensor: blur spot '+fx(spot,1)+' px ('+fx(spot*S.pitch,1)+' µm), drawn enlarged', 8, 12);
  ctx.fillStyle = ink; ctx.fillText('what the sensor records', 8, yc1);
  ctx.fillStyle = muted; ctx.fillText(Math.round(c.tgtSel.w)+' × '+Math.round(c.tgtSel.h)+' px'+(zz > 1.05 ? ', magnified ×'+zz.toFixed(1) : zz < .95 ? ', shown at '+Math.round(zz*100)+'%' : ''), 8, yc1+15);
  halo(S.noLens ? 'no lens ↔' : 'lens ↔', xl+6, cy+hl+BL+12);   // ↔: it can be dragged
  if (meas){ ctx.fillStyle = ink; ctx.textAlign = 'center'; halo(gapTxt, Math.max((xs+xc)/2, xs+3+ctx.measureText(gapTxt).width/2), ym+11); ctx.fillStyle = muted; }
  ctx.textAlign = 'right'; halo('sensor', xs-8, cy+hs+12);
  ctx.fillText(TARGETS[S.target].label+', '+S.objW+' × '+S.objH+' m', W-8, yc1+15);
  ctx.fillStyle = ink; ctx.fillText('the real target', W-8, yc1);
  ctx.fillStyle = muted; ctx.textAlign = 'center'; ctx.fillText(S.dist+' m to target, not to scale', xm, yd+16);
  ctx.font = 'bold 13px system-ui,sans-serif'; ctx.fillStyle = ink;
  const lab = (S.noLens ? 'opening to sensor ' : 'focal length ')+S.f+' mm', labA = S.noLens ? 'opening '+fx(S.f/S.N,2)+' mm' : 'aperture '+fx(S.f/S.N,2)+' mm = f/'+fx(S.N,1), tw = ctx.measureText(labA).width/2;
  ctx.fillText(lab, Math.max((xc+xl)/2, xs+ctx.measureText(lab).width/2-60), yd+16);
  halo(labA, Math.min(Math.max(xl, xs+8+tw), bx-10-tw), cy-hl-BL-12);   // kept clear of the sensor and the target
}

/* ---------- sensor and image circle ---------- */
function drawSensor(c){
  const cv = $('#sensor'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, sd = c.sd;
  ctx.clearRect(0,0,W,H);
  const ink = css('--ink'), muted = css('--muted'), acc = css('--accent'), lit = css('--lit'), dark = css('--dark'), warn = css('--warn'), good = css('--good');
  const mx = Math.max(sd.w, S.circle), my = Math.max(sd.h, S.circle);
  const sc = Math.min((W-90)/mx, (H-70)/my), cx = W/2, cy = H/2 - 4, R = S.circle/2*sc;
  ctx.beginPath(); ctx.arc(cx,cy,R,0,2*Math.PI); ctx.globalAlpha = .35; ctx.fillStyle = lit; ctx.fill(); ctx.globalAlpha = 1;
  const sx = cx - sd.w/2*sc, sy = cy - sd.h/2*sc, sw = sd.w*sc, sh = sd.h*sc;
  ctx.fillStyle = dark; ctx.fillRect(sx,sy,sw,sh);
  ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,R,0,2*Math.PI); ctx.clip(); ctx.fillStyle = lit; ctx.fillRect(sx,sy,sw,sh); ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.strokeRect(sx,sy,sw,sh);
  const bad = S.circle < sd.d - 0.15;
  ctx.setLineDash([6,4]); ctx.strokeStyle = bad ? warn : good; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx,cy,R,0,2*Math.PI); ctx.stroke();
  ctx.strokeStyle = muted; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx,sy+sh); ctx.lineTo(sx+sw,sy); ctx.stroke(); ctx.setLineDash([]);
  ctx.font = '12px system-ui,sans-serif'; ctx.fillStyle = ink; ctx.textBaseline = 'middle';
  ctx.textAlign = 'center'; ctx.fillText(fx(sd.w,2)+' mm', cx, sy-10);
  ctx.fillStyle = ink; ctx.textAlign = 'right'; ctx.fillText(fx(sd.h,2)+' mm', sx+sw-6, cy-12);
  ctx.fillStyle = muted; ctx.textAlign = 'center'; ctx.fillText('diagonal '+fx(sd.d,2)+' mm', cx, sy+sh+14);
  ctx.fillStyle = bad ? warn : good;
  ctx.fillText('image circle '+fx(S.circle,1)+' mm'+(bad?': does not cover sensor':': covers sensor'), cx, H-12);
}

/* ---------- target at pixel level ---------- */
function figure(ctx, type, w, h){
  if (type === 'person'){
    ctx.fillStyle = '#22303f';
    ctx.beginPath(); ctx.arc(w/2, 0.075*h, Math.min(0.065*h, w*0.45), 0, 2*Math.PI); ctx.fill();
    ctx.beginPath(); ctx.roundRect(0, 0.16*h, w, 0.4*h, w*0.25); ctx.fill();
    ctx.fillRect(w*0.12, 0.55*h, w*0.36, 0.45*h); ctx.fillRect(w*0.52, 0.55*h, w*0.36, 0.45*h);
  } else if (type === 'face'){
    const skin = '#e2b597', hair = '#4a3426', lw = v => Math.max(v, 0.3), H = h;
    h *= 0.78;   // head uses the top 78% of the box so it isn't stretched; neck and shoulders fill the rest
    ctx.fillStyle = '#d6a88a'; ctx.fillRect(.36*w, .7*h, .28*w, H-.7*h);                                       // neck
    ctx.fillStyle = '#3d5a80'; ctx.beginPath(); ctx.ellipse(.5*w, 1.12*H, .62*w, .26*H, 0, 0, 2*Math.PI); ctx.fill();  // shoulders
    const ell = (x,y,rx,ry,c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x*w,y*h,rx*w,ry*h,0,0,2*Math.PI); ctx.fill(); };
    const P = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0]*w, pts[0][1]*h);
      for (const q of pts.slice(1)) q.length === 4 ? ctx.quadraticCurveTo(q[0]*w,q[1]*h,q[2]*w,q[3]*h) : q.length === 6 ? ctx.bezierCurveTo(q[0]*w,q[1]*h,q[2]*w,q[3]*h,q[4]*w,q[5]*h) : ctx.lineTo(q[0]*w,q[1]*h);
      ctx.closePath(); ctx.fill(); };
    ell(.08,.5,.055,.085,'#d3a383'); ell(.92,.5,.055,.085,'#d3a383'); // ears
    P([[.12,.42],[.06,.0,.94,.0,.88,.42],[.87,.62],[.86,.8,.7,.89],[.6,.95],[.5,.99,.4,.95],[.3,.89],[.14,.8,.13,.62]], skin);  // face, defined jaw
    P([[.1,.44],[-.02,-.12,1.02,-.12,.9,.44],[.88,.34],[.74,.22,.42,.27],[.24,.27,.12,.35]], hair);  // short cut, side-swept
    ctx.strokeStyle = hair; ctx.lineCap = 'round'; ctx.lineWidth = lw(.022*h);
    ctx.beginPath(); ctx.moveTo(.25*w,.4*h); ctx.quadraticCurveTo(.33*w,.375*h,.42*w,.39*h);
    ctx.moveTo(.58*w,.39*h); ctx.quadraticCurveTo(.67*w,.375*h,.75*w,.4*h); ctx.stroke();  // brows
    for (const x of [.33,.67]){   // relaxed eyes: iris tucked under the upper lid, small catch-light
      ctx.save(); ctx.beginPath(); ctx.ellipse(x*w,.475*h,.075*w,.026*h,0,0,2*Math.PI); ctx.clip();
      ctx.fillStyle = '#f6f1ea'; ctx.fill();
      ctx.fillStyle = '#6b4e3a'; ctx.beginPath(); ctx.arc(x*w,.482*h,Math.min(.036*w,.028*h),0,2*Math.PI); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(x*w,.482*h,Math.min(.016*w,.012*h),0,2*Math.PI); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc((x+.012)*w,.474*h,Math.min(.007*w,.005*h),0,2*Math.PI); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#6e4a38'; ctx.lineWidth = lw(.012*h); ctx.beginPath();
      ctx.ellipse(x*w,.475*h,.077*w,.028*h,0,Math.PI*1.05,Math.PI*1.95); ctx.stroke();   // upper lid
    }
    ctx.strokeStyle = 'rgba(140,80,55,.55)'; ctx.lineWidth = lw(.014*h);
    ctx.beginPath(); ctx.moveTo(.5*w,.5*h); ctx.quadraticCurveTo(.45*w,.6*h,.47*w,.63*h); ctx.lineTo(.54*w,.63*h); ctx.stroke();  // nose
    ctx.fillStyle = '#b8675b'; ctx.beginPath(); ctx.moveTo(.36*w,.72*h);
    ctx.quadraticCurveTo(.5*w,.74*h,.64*w,.72*h); ctx.quadraticCurveTo(.5*w,.81*h,.36*w,.72*h); ctx.fill();  // lips
  } else if (type === 'plate'){
    ctx.fillStyle = '#f4f4f0'; ctx.beginPath(); ctx.roundRect(0,0,w,h,h*0.12); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = Math.max(h*0.04,0.3); ctx.stroke();
    ctx.font = 'bold '+(h*0.7)+'px sans-serif'; const tw = ctx.measureText('ABC 123').width;
    ctx.save(); ctx.translate(w/2,h/2); ctx.scale(w*0.88/tw,1); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ABC 123',0,h*0.03); ctx.restore();
  } else {
    ctx.fillStyle = '#8a2b2b'; ctx.beginPath(); ctx.roundRect(0,h*0.42,w,h*0.43,h*0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w*0.2,h*0.45); ctx.lineTo(w*0.3,0); ctx.lineTo(w*0.72,0); ctx.lineTo(w*0.84,h*0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bcd3e6'; ctx.beginPath(); ctx.moveTo(w*0.25,h*0.4); ctx.lineTo(w*0.33,h*0.08); ctx.lineTo(w*0.5,h*0.08); ctx.lineTo(w*0.5,h*0.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w*0.54,h*0.4); ctx.lineTo(w*0.54,h*0.08); ctx.lineTo(w*0.7,h*0.08); ctx.lineTo(w*0.8,h*0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(w*0.22,h*0.85,h*0.15,0,2*Math.PI); ctx.arc(w*0.78,h*0.85,h*0.15,0,2*Math.PI); ctx.fill();
  }
}
let tgtCache = {};
function targetImage(pw, ph, sigma){   // the target at its sensor pixel count with the modelled blur; cached, as the lens view redraws every frame
  const key = [S.target, pw, ph, sigma].join();
  if (tgtCache.key === key) return tgtCache;
  const k = Math.min(1, 700/Math.max(pw,ph));
  const rw = Math.max(1,Math.round(pw*k)), rh = Math.max(1,Math.round(ph*k)), sig = Math.min(sigma*k, 40);   // past 40 px nothing is left to see
  const pad = Math.ceil(sig*3)+2;
  const A = document.createElement('canvas'); A.width = rw+2*pad; A.height = rh+2*pad;
  const a = A.getContext('2d'); a.fillStyle = '#cfd6df'; a.fillRect(0,0,A.width,A.height);
  a.save(); a.translate(pad,pad); figure(a, S.target, rw, rh); a.restore();
  let B = A;
  if (sig > 0.05 && 'filter' in a){
    B = document.createElement('canvas'); B.width = A.width; B.height = A.height;
    const b = B.getContext('2d'); b.filter = 'blur('+sig+'px)'; b.drawImage(A,0,0);
  }
  return tgtCache = {key, img:B, pad, rw, rh};
}
