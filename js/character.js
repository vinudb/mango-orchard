// Cartoon kid characters, drawn like a normal 2D cartoon: smooth curved arms
// and legs (no visible joints), a painted body and head, and natural poses.
// The camera's joint data is only used in the background to decide what the
// character does (stand, walk, squat, jump, kick, lean, where the hands go).
const TAU = Math.PI * 2;
export const OUT = '#3a2312';
const SKIN = ['#ffe3c2', '#f5c896', '#d99d62'];

// sizes in screen units (screen is 1080 tall); the kid is ~400 tall
export const DIM = {
  hr: 50, torso: 118, shX: 38, hipX: 20, leg: 165, ankleLift: 14,
  arm: 160, legW: 32, armW: 23, ol: 5, jumpH: 120,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export const LOOKS = {
  boy: {
    name: 'Chintu',
    shirt: ['#ff9a62', '#ff5a3c', '#cf3a1f'], top: '#ff5a3c', cuff: '#ffd54f',
    shorts: ['#4a66d6', '#3550c0', '#23378f'], bottom: '#3550c0',
    legs: SKIN[1], socks: true,
    shoe: ['#ff6b5e', '#e53935', '#a82020'], toe: '#ffffff',
    hair: ['#4a2e1c', '#25150b'],
  },
  girl: {
    name: 'Pinky',
    dress: ['#ff9fd0', '#ff5fa2', '#d23b82'], top: '#ff5fa2', dots: 'rgba(255,255,255,0.85)', sash: '#ffca28',
    legs: '#8e5bd6', socks: false,
    shoe: ['#ffd54f', '#ffb300', '#c77c00'], toe: '#fff3c4',
    hair: ['#4a2e1c', '#25150b'], ribbon: '#ff4081',
  },
};

function layer(w, h, k) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * k));
  c.height = Math.max(1, Math.ceil(h * k));
  const g = c.getContext('2d');
  g.scale(k, k);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  return { c, g };
}
function hgrad(g, x0, x1, cols) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, cols[0]); gr.addColorStop(0.45, cols[1]); gr.addColorStop(1, cols[2]);
  return gr;
}

/* ---------------- painted parts ---------------- */

function torsoBoy(k, L) {
  const T = DIM.torso, W = 150, H = T + 70, oy = T + 20;
  const { c, g } = layer(W, H, k);
  g.translate(W / 2, oy);
  g.strokeStyle = OUT; g.lineWidth = 3.5;
  g.fillStyle = hgrad(g, -48, 48, L.shorts);
  g.beginPath();
  g.moveTo(-45, -18); g.lineTo(45, -18);
  g.quadraticCurveTo(50, 10, 47, 30);
  g.lineTo(6, 30); g.lineTo(0, 16); g.lineTo(-6, 30);
  g.lineTo(-47, 30); g.quadraticCurveTo(-50, 10, -45, -18);
  g.closePath(); g.fill(); g.stroke();
  const p = new Path2D();
  p.moveTo(-16, -T - 4);
  p.quadraticCurveTo(-40, -T - 2, -52, -T + 12);
  p.quadraticCurveTo(-58, -T + 24, -52, -T + 40);
  p.quadraticCurveTo(-46, -50, -48, -6);
  p.quadraticCurveTo(0, 4, 48, -6);
  p.quadraticCurveTo(46, -50, 52, -T + 40);
  p.quadraticCurveTo(58, -T + 24, 52, -T + 12);
  p.quadraticCurveTo(40, -T - 2, 16, -T - 4);
  p.quadraticCurveTo(0, -T + 10, -16, -T - 4);
  p.closePath();
  g.fillStyle = hgrad(g, -54, 54, L.shirt); g.fill(p);
  g.save(); g.clip(p);
  g.fillStyle = 'rgba(255,213,79,0.95)'; g.fillRect(-80, -T * 0.5, 160, 9);
  g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(-80, -T * 0.5 + 13, 160, 3);
  g.strokeStyle = 'rgba(120,20,0,0.25)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(-34, -22); g.quadraticCurveTo(-18, -28, -6, -18); g.stroke();
  g.beginPath(); g.moveTo(34, -24); g.quadraticCurveTo(20, -30, 8, -22); g.stroke();
  g.restore();
  g.strokeStyle = OUT; g.lineWidth = 3.5; g.stroke(p);
  g.strokeStyle = L.cuff; g.lineWidth = 6;
  g.beginPath(); g.moveTo(-14, -T - 2); g.quadraticCurveTo(0, -T + 10, 14, -T - 2); g.stroke();
  g.save(); g.translate(20, -T + 38); g.rotate(-0.3);
  g.fillStyle = '#ffd21f'; g.strokeStyle = OUT; g.lineWidth = 2;
  g.beginPath(); g.ellipse(0, 0, 8, 10, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ff7043'; g.beginPath(); g.ellipse(2, 3, 4, 5, 0, 0, TAU); g.fill();
  g.fillStyle = '#43a047'; g.beginPath(); g.ellipse(6, -11, 6, 2.5, -0.5, 0, TAU); g.fill();
  g.restore();
  return { c, w: W, h: H, ox: W / 2, oy };
}

function torsoGirl(k, L) {
  const T = DIM.torso, W = 150, H = T + 40, oy = T + 20;
  const { c, g } = layer(W, H, k);
  g.translate(W / 2, oy);
  const p = new Path2D();
  p.moveTo(-15, -T - 4);
  p.quadraticCurveTo(-36, -T - 2, -46, -T + 12);
  p.quadraticCurveTo(-52, -T + 26, -46, -T + 42);
  p.quadraticCurveTo(-40, -60, -40, -28);
  p.lineTo(40, -28);
  p.quadraticCurveTo(40, -60, 46, -T + 42);
  p.quadraticCurveTo(52, -T + 26, 46, -T + 12);
  p.quadraticCurveTo(36, -T - 2, 15, -T - 4);
  p.quadraticCurveTo(0, -T + 10, -15, -T - 4);
  p.closePath();
  g.fillStyle = hgrad(g, -50, 50, L.dress); g.fill(p);
  g.save(); g.clip(p);
  g.fillStyle = L.dots;
  for (let y = -T + 8; y < 0; y += 16) for (let x = -50; x < 50; x += 18) {
    g.beginPath(); g.arc(x + (Math.round(y / 16) % 2 ? 9 : 0), y, 2.6, 0, TAU); g.fill();
  }
  g.restore();
  g.strokeStyle = OUT; g.lineWidth = 3.5; g.stroke(p);
  g.fillStyle = '#ffffff';
  for (const s of [-1, 1]) {
    g.beginPath(); g.ellipse(s * 10, -T + 2, 12, 7, s * 0.3, 0, TAU); g.fill(); g.stroke();
  }
  return { c, w: W, h: H, ox: W / 2, oy };
}

function skirtGirl(k, L) {
  const W = 190, H = 130, oy = 44;
  const { c, g } = layer(W, H, k);
  g.translate(W / 2, oy);
  const p = new Path2D();
  p.moveTo(-41, -34);
  p.lineTo(41, -34);
  p.quadraticCurveTo(62, 10, 80, 58);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x0 = 80 - (160 / n) * i, x1 = x0 - 160 / n;
    p.quadraticCurveTo((x0 + x1) / 2, 74, x1, 58);
  }
  p.quadraticCurveTo(-62, 10, -41, -34);
  p.closePath();
  g.fillStyle = hgrad(g, -80, 80, L.dress); g.fill(p);
  g.save(); g.clip(p);
  g.fillStyle = L.dots;
  for (let y = -26; y < 70; y += 16) for (let x = -90; x < 90; x += 18) {
    g.beginPath(); g.arc(x + (Math.round(y / 16) % 2 ? 9 : 0), y, 2.8, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(140,20,80,0.3)'; g.lineWidth = 3;
  for (const x of [-30, -10, 10, 30]) { g.beginPath(); g.moveTo(x * 0.8, -30); g.lineTo(x * 2.2, 60); g.stroke(); }
  g.fillStyle = L.sash; g.fillRect(-90, -36, 180, 10);
  g.restore();
  g.strokeStyle = OUT; g.lineWidth = 3.5; g.stroke(p);
  g.fillStyle = L.sash; g.lineWidth = 2.5;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(22, -31); g.lineTo(22 + s * 13, -39); g.lineTo(22 + s * 13, -23); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath(); g.arc(22, -31, 4, 0, TAU); g.fill(); g.stroke();
  return { c, w: W, h: H, ox: W / 2, oy };
}

function headBase(k) {
  const r = DIM.hr, S = r * 2.8;
  const { c, g } = layer(S, S, k);
  g.translate(S / 2, S / 2);
  g.strokeStyle = OUT; g.lineWidth = 3.5;
  for (const s of [-1, 1]) {
    g.fillStyle = SKIN[1];
    g.beginPath(); g.arc(s * 0.95 * r, 0.12 * r, 0.21 * r, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(160,80,30,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.arc(s * 0.95 * r, 0.12 * r, 0.1 * r, 0, TAU); g.stroke();
    g.strokeStyle = OUT; g.lineWidth = 3.5;
  }
  const gr = g.createRadialGradient(-0.3 * r, -0.35 * r, 0.1 * r, 0, 0, 1.05 * r);
  gr.addColorStop(0, SKIN[0]); gr.addColorStop(0.7, SKIN[1]); gr.addColorStop(1, '#e8b27c');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(0, 0, r, r * 0.97, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,110,110,0.35)';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.55 * r, 0.32 * r, 0.17 * r, 0.11 * r, 0, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(150,80,30,0.8)'; g.lineWidth = 3;
  g.beginPath(); g.arc(0.02 * r, 0.18 * r, 0.09 * r, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  return { c, w: S, h: S, ox: S / 2, oy: S / 2 };
}

function hairFront(k, kind, L) {
  const r = DIM.hr, S = r * 3;
  const { c, g } = layer(S, S, k);
  g.translate(S / 2, S / 2);
  const p = new Path2D();
  if (kind === 'boy') {
    p.moveTo(-1.03 * r, 0.08 * r);
    p.bezierCurveTo(-1.14 * r, -0.78 * r, -0.6 * r, -1.13 * r, 0, -1.1 * r);
    p.bezierCurveTo(0.6 * r, -1.13 * r, 1.14 * r, -0.78 * r, 1.03 * r, 0.08 * r);
    p.lineTo(0.9 * r, 0.02 * r);
    p.quadraticCurveTo(0.9 * r, -0.3 * r, 0.72 * r, -0.42 * r);
    const pts = [[0.55, -0.3], [0.4, -0.56], [0.2, -0.34], [0.02, -0.6], [-0.18, -0.36], [-0.38, -0.58], [-0.58, -0.36], [-0.74, -0.5], [-0.9, -0.2]];
    let px = 0.72, py = -0.42;
    for (const [x, y] of pts) { p.quadraticCurveTo(((px + x) / 2 + 0.04) * r, (Math.min(py, y) - 0.08) * r, x * r, y * r); px = x; py = y; }
    p.lineTo(-0.9 * r, 0.02 * r);
    p.closePath();
  } else {
    p.moveTo(-1.04 * r, 0.6 * r);
    p.bezierCurveTo(-1.18 * r, -0.2 * r, -1.0 * r, -1.12 * r, 0, -1.1 * r);
    p.bezierCurveTo(1.0 * r, -1.12 * r, 1.18 * r, -0.2 * r, 1.04 * r, 0.6 * r);
    p.quadraticCurveTo(0.92 * r, 0.66 * r, 0.82 * r, 0.55 * r);
    p.lineTo(0.8 * r, -0.22 * r);
    const pts = [[0.48, -0.34], [0.16, -0.4], [-0.16, -0.34], [-0.48, -0.4], [-0.8, -0.22]];
    let px = 0.8;
    for (const [x, y] of pts) { p.quadraticCurveTo(((px + x) / 2) * r, (y + 0.1) * r, x * r, y * r); px = x; }
    p.lineTo(-0.82 * r, 0.55 * r);
    p.quadraticCurveTo(-0.92 * r, 0.66 * r, -1.04 * r, 0.6 * r);
    p.closePath();
  }
  const gr = g.createLinearGradient(0, -1.1 * r, 0, 0.6 * r);
  gr.addColorStop(0, L.hair[0]); gr.addColorStop(1, L.hair[1]);
  g.fillStyle = gr; g.fill(p);
  g.strokeStyle = OUT; g.lineWidth = 3.5; g.stroke(p);
  g.save(); g.clip(p);
  g.strokeStyle = 'rgba(255,220,180,0.28)'; g.lineWidth = 0.08 * r;
  g.beginPath(); g.arc(-0.1 * r, -0.2 * r, 0.75 * r, 1.15 * Math.PI, 1.45 * Math.PI); g.stroke();
  g.restore();
  if (kind === 'boy') {
    g.fillStyle = L.hair[1];
    g.beginPath(); g.moveTo(0.02 * r, -1.08 * r); g.quadraticCurveTo(0.15 * r, -1.42 * r, 0.42 * r, -1.36 * r); g.quadraticCurveTo(0.22 * r, -1.25 * r, 0.24 * r, -1.04 * r); g.closePath();
    g.fill(); g.stroke();
  } else {
    g.save(); g.translate(0.58 * r, -0.62 * r);
    g.fillStyle = '#fff59d'; g.strokeStyle = OUT; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.beginPath(); g.arc(Math.cos(a) * 0.1 * r, Math.sin(a) * 0.1 * r, 0.08 * r, 0, TAU); g.fill(); g.stroke(); }
    g.fillStyle = '#ff7043'; g.beginPath(); g.arc(0, 0, 0.06 * r, 0, TAU); g.fill();
    g.restore();
  }
  return { c, w: S, h: S, ox: S / 2, oy: S / 2 };
}

function pigtail(k, L) {
  const r = DIM.hr, W = r * 1.1, H = r * 1.6;
  const { c, g } = layer(W, H, k);
  const oy = 0.2 * r;
  g.translate(W / 2, oy);
  g.beginPath();
  g.moveTo(-0.12 * r, 0);
  g.bezierCurveTo(-0.42 * r, 0.3 * r, -0.36 * r, 0.95 * r, 0.05 * r, 1.25 * r);
  g.quadraticCurveTo(0.0, 0.95 * r, 0.22 * r, 0.7 * r);
  g.bezierCurveTo(0.36 * r, 0.4 * r, 0.25 * r, 0.1 * r, 0.12 * r, 0);
  g.closePath();
  const gr = g.createLinearGradient(-0.3 * r, 0, 0.3 * r, 0);
  gr.addColorStop(0, L.hair[0]); gr.addColorStop(1, L.hair[1]);
  g.fillStyle = gr; g.fill();
  g.strokeStyle = OUT; g.lineWidth = 3.5; g.stroke();
  g.fillStyle = L.ribbon; g.lineWidth = 2.5;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0.05 * r); g.lineTo(s * 0.3 * r, -0.1 * r); g.lineTo(s * 0.28 * r, 0.2 * r); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath(); g.arc(0, 0.05 * r, 0.08 * r, 0, TAU); g.fill(); g.stroke();
  return { c, w: W, h: H, ox: W / 2, oy };
}

function shoe(k, L, girl) {
  const w = 50, W = w + 14, H = 36;
  const { c, g } = layer(W, H, k);
  const oy = 8;
  g.translate(W / 2, oy);
  g.strokeStyle = OUT; g.lineWidth = 3;
  g.fillStyle = '#fafafa';
  g.beginPath(); g.ellipse(2, 18, w * 0.5, 7, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(2, 15, w * 0.46, 15, 0, Math.PI, TAU); g.closePath();
  g.fillStyle = hgrad(g, -w / 2, w / 2, L.shoe); g.fill(); g.stroke();
  g.fillStyle = L.toe;
  g.beginPath(); g.ellipse(10, 13, w * 0.2, 5, 0, Math.PI, TAU); g.closePath(); g.fill();
  if (girl) {
    g.strokeStyle = OUT; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(-12, 4); g.lineTo(12, 4); g.stroke();
  } else {
    g.strokeStyle = '#fff'; g.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(-6, 3 + i * 5); g.lineTo(6, 3 + i * 5); g.stroke(); }
  }
  return { c, w: W, h: H, ox: W / 2, oy };
}

function handSpr(k) {
  const r = 17, W = r * 3.4, H = r * 3.4;
  const { c, g } = layer(W, H, k);
  g.translate(W / 2, H / 2);
  g.strokeStyle = OUT; g.lineWidth = 3;
  g.fillStyle = SKIN[1];
  g.beginPath(); g.ellipse(r * 0.8, -r * 0.35, r * 0.32, r * 0.5, 0.5, 0, TAU); g.fill(); g.stroke();
  const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r * 1.1);
  gr.addColorStop(0, SKIN[0]); gr.addColorStop(1, SKIN[1]);
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(58,35,18,0.5)'; g.lineWidth = 2;
  for (const x of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(x * r, r * 0.45); g.lineTo(x * r, r * 0.85); g.stroke(); }
  return { c, w: W, h: H, ox: W / 2, oy: H / 2 };
}

export function buildParts(kind, k) {
  const L = LOOKS[kind] || LOOKS.boy;
  const girl = kind === 'girl';
  return {
    kind, L,
    torso: girl ? torsoGirl(k, L) : torsoBoy(k, L),
    skirt: girl ? skirtGirl(k, L) : null,
    tail: girl ? pigtail(k, L) : null,
    head: headBase(k),
    hair: hairFront(k, kind, L),
    shoe: shoe(k, L, girl),
    hand: handSpr(k),
  };
}

/* ---------------- motion ---------------- */

export function newRigState() {
  return { init: false, x: 0, lastX: 0, crouch: 0, jump: 0, lean: 0, tilt: 0, walk: 0, phase: 0, kick: [0, 0], tail: 0, tailV: 0 };
}

// A smooth curve from a to b whose length is about L, bowing toward (dx, dy).
function bow(a, b, L, dx, dy) {
  const vx = b.x - a.x, vy = b.y - a.y, d = Math.hypot(vx, vy) || 1;
  let px = -vy / d, py = vx / d;
  if (px * dx + py * dy < 0) { px = -px; py = -py; }
  const s = d < L ? Math.min(Math.sqrt((3 * d * (L - d)) / 8), L * 0.42) : 0;
  return { x: (a.x + b.x) / 2 + px * 2 * s, y: (a.y + b.y) / 2 + py * 2 * s };
}
function reach(a, t, L) {
  const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy);
  if (d <= L * 0.97) return { x: t.x, y: t.y };
  const f = (L * 0.97) / d;
  return { x: a.x + dx * f, y: a.y + dy * f };
}

// f: { x, crouch 0..1, jump 0..1, lean (rad), tilt (rad), kick:[0..1,0..1] }
export function solveBody(f, st, dt, groundY) {
  const a = (k) => 1 - Math.exp(-dt * k);
  if (!st.init) { st.x = st.lastX = f.x; st.init = true; }
  st.x += (f.x - st.x) * a(14);
  st.crouch += (clamp(f.crouch, 0, 1) - st.crouch) * a(12);
  st.jump += (clamp(f.jump, 0, 1) - st.jump) * a(16);
  st.lean += (clamp(f.lean, -0.3, 0.3) - st.lean) * a(10);
  st.tilt += (clamp(f.tilt, -0.3, 0.3) - st.tilt) * a(10);
  for (let i = 0; i < 2; i++) st.kick[i] += (clamp(f.kick[i], 0, 1) - st.kick[i]) * a(14);
  const vx = (st.x - st.lastX) / Math.max(dt, 1e-3);
  st.lastX = st.x;
  const wantWalk = clamp((Math.abs(vx) - 40) / 220, 0, 1) * (1 - st.crouch) * (1 - st.jump);
  st.walk += (wantWalk - st.walk) * a(8);
  st.phase += (dt * Math.min(Math.abs(vx), 700)) / 38;
  st.tailV += (-vx * 0.0009 - st.tail) * 60 * dt - st.tailV * 6 * dt;
  st.tail = clamp(st.tail + st.tailV * dt, -0.6, 0.6);

  const D = DIM;
  const ankleY0 = groundY - D.ankleLift;
  const hipY = ankleY0 - D.leg + st.crouch * 0.4 * D.leg - st.jump * D.jumpH - Math.abs(Math.sin(st.phase)) * 5 * st.walk;
  const ang = -Math.PI / 2 + st.lean;
  const up = { x: Math.cos(ang), y: Math.sin(ang) };
  const perp = { x: -up.y, y: up.x };
  const H = { x: st.x, y: hipY };
  const R = { H, up, ang, lean: st.lean, side: [-1, 1], hip: [], ankle: [], knee: [], sh: [], hand: [], elbow: [] };
  for (let i = 0; i < 2; i++) {
    const s = R.side[i];
    const hp = { x: H.x + perp.x * s * D.hipX, y: H.y + perp.y * s * D.hipX };
    let ax = H.x + s * (D.hipX + 4 + st.crouch * 22 + st.jump * 10);
    let ay = Math.min(ankleY0, hipY + D.leg * (1 - 0.32 * st.jump));
    const ph = st.phase + (i ? Math.PI : 0);
    ax += Math.sin(ph) * 20 * st.walk;
    ay -= Math.max(0, Math.cos(ph)) * 18 * st.walk;
    const kk = st.kick[i];
    ax = lerp(ax, hp.x + s * D.leg * 0.6, kk);
    ay = lerp(ay, hipY + D.leg * 0.5, kk);
    const an = reach(hp, { x: ax, y: ay }, D.leg);
    R.hip[i] = hp;
    R.ankle[i] = an;
    R.knee[i] = bow(hp, an, D.leg, s, -0.3);
    R.sh[i] = { x: H.x + up.x * D.torso * 0.86 + perp.x * s * D.shX, y: H.y + up.y * D.torso * 0.86 + perp.y * s * D.shX };
  }
  R.neck = { x: H.x + up.x * D.torso, y: H.y + up.y * D.torso };
  const ha = ang + st.tilt;
  R.headC = { x: R.neck.x + Math.cos(ha) * (D.hr * 0.92 + 4), y: R.neck.y + Math.sin(ha) * (D.hr * 0.92 + 4) };
  R.headTilt = st.lean + st.tilt;
  R.tail = st.tail;
  return R;
}

// Put the hands at the given targets (they stop at arm's length).
export function armsTo(R, targets) {
  for (let i = 0; i < 2; i++) {
    const s = R.side[i];
    R.hand[i] = reach(R.sh[i], targets[i], DIM.arm);
    R.elbow[i] = bow(R.sh[i], R.hand[i], DIM.arm, s, 0.7);
  }
}

/* ---------------- drawing ---------------- */

function qpt(a, c, b, t) {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}
function tube(ctx, a, c, b, t0, t1, w, col, cap = 'round') {
  const p0 = qpt(a, c, b, t0), p2 = qpt(a, c, b, t1);
  const m = (1 - t0) * t1 + t0 * (1 - t1);
  const cc = { x: (1 - t0) * (1 - t1) * a.x + m * c.x + t0 * t1 * b.x, y: (1 - t0) * (1 - t1) * a.y + m * c.y + t0 * t1 * b.y };
  ctx.lineCap = cap;
  ctx.strokeStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(cc.x, cc.y, p2.x, p2.y); ctx.stroke();
}
function spr(ctx, s, x, y, rot, sx = 1) {
  ctx.save(); ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (sx !== 1) ctx.scale(sx, 1);
  ctx.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
  ctx.restore();
}

export function drawShadow(ctx, R, groundY) {
  const lift = clamp((groundY - DIM.ankleLift - Math.max(R.ankle[0].y, R.ankle[1].y)) / 200, 0, 0.6);
  ctx.fillStyle = 'rgba(20,60,10,0.28)';
  ctx.beginPath(); ctx.ellipse(R.H.x, groundY + 10, 70 * (1 - lift * 0.5), 13 * (1 - lift * 0.5), 0, 0, TAU); ctx.fill();
}

// F: { t, look (-1..1), happy, hurt }
export function drawBody(ctx, R, P, F) {
  const D = DIM, L = P.L, girl = P.kind === 'girl';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const a = R.hip[i], c = R.knee[i], b = R.ankle[i];
    tube(ctx, a, c, b, 0, 1, D.legW + D.ol, OUT);
    if (!girl) tube(ctx, a, c, b, 0, 0.36, D.legW + 12 + D.ol, OUT, 'butt');
    tube(ctx, a, c, b, 0, 1, D.legW, L.legs);
    if (L.socks) {
      tube(ctx, a, c, b, 0.8, 1, D.legW, '#ffffff', 'butt');
      tube(ctx, a, c, b, 0.84, 0.87, D.legW, '#ff7043', 'butt');
    }
    if (!girl) tube(ctx, a, c, b, 0, 0.34, D.legW + 12, L.bottom, 'butt');
    const tilt = clamp(Math.atan2(b.y - c.y, b.x - c.x) - Math.PI / 2, -0.5, 0.5) * 0.4;
    spr(ctx, P.shoe, b.x + R.side[i] * 3, b.y - 6, tilt, R.side[i]);
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(R.neck.x, R.neck.y + 8); ctx.lineTo(R.headC.x, R.headC.y); ctx.stroke();
  ctx.strokeStyle = SKIN[1]; ctx.lineWidth = 19;
  ctx.beginPath(); ctx.moveTo(R.neck.x, R.neck.y + 8); ctx.lineTo(R.headC.x, R.headC.y); ctx.stroke();
  spr(ctx, P.torso, R.H.x, R.H.y, R.lean);
  if (P.skirt) spr(ctx, P.skirt, R.H.x, R.H.y, R.lean);
}

export function drawHead(ctx, R, P, F) {
  const r = DIM.hr;
  ctx.save();
  ctx.translate(R.headC.x, R.headC.y);
  ctx.rotate(R.headTilt);
  if (P.tail) {
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(s * 0.92 * r, -0.42 * r);
      ctx.rotate(-s * 0.5 + R.tail + Math.sin(F.t * 2 + s) * 0.04);
      ctx.scale(s, 1);
      ctx.drawImage(P.tail.c, -P.tail.ox, -P.tail.oy, P.tail.w, P.tail.h);
      ctx.restore();
    }
  }
  ctx.drawImage(P.head.c, -P.head.ox, -P.head.oy, P.head.w, P.head.h);
  drawFace(ctx, r, F, P.kind);
  ctx.drawImage(P.hair.c, -P.hair.ox, -P.hair.oy, P.hair.w, P.hair.h);
  ctx.restore();
}

export function drawArms(ctx, R, P) {
  const D = DIM, L = P.L, girl = P.kind === 'girl';
  const sleeveW = girl ? D.armW + 20 : D.armW + 12, sleeveTo = girl ? 0.28 : 0.38;
  for (let i = 0; i < 2; i++) {
    const a = R.sh[i], c = R.elbow[i], b = R.hand[i];
    tube(ctx, a, c, b, 0.2, 1, D.armW + D.ol, OUT, 'butt');
    tube(ctx, a, c, b, 0.12, sleeveTo + 0.025, sleeveW + D.ol, OUT, 'butt');
    tube(ctx, a, c, b, 0.05, 1, D.armW, SKIN[1]);
    tube(ctx, a, c, b, 0, sleeveTo, sleeveW, L.top, 'butt');
    ctx.fillStyle = L.top;
    ctx.beginPath(); ctx.arc(a.x, a.y, sleeveW / 2, 0, TAU); ctx.fill();
    if (L.cuff) tube(ctx, a, c, b, sleeveTo - 0.05, sleeveTo, sleeveW, L.cuff, 'butt');
  }
}

export function drawHands(ctx, R, P) {
  for (let i = 0; i < 2; i++) {
    const b = R.hand[i], c = R.elbow[i];
    const rot = Math.atan2(b.y - c.y, b.x - c.x) - Math.PI / 2;
    spr(ctx, P.hand, b.x, b.y, rot, R.side[i] > 0 ? -1 : 1);
  }
}

function drawFace(ctx, r, F, kind) {
  const look = clamp(F.look || 0, -1, 1) * r * 0.08;
  const blink = (F.t % 3.7) < 0.12;
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT; ctx.lineWidth = r * 0.07;
  for (const s of [-1, 1]) {
    const x = s * 0.36 * r + look, y = F.hurt ? -0.3 * r : F.happy ? -0.42 * r : -0.36 * r;
    ctx.beginPath();
    if (F.hurt) { ctx.moveTo(x - s * 0.14 * r, y - 0.06 * r); ctx.lineTo(x + s * 0.12 * r, y + 0.04 * r); }
    else ctx.arc(x, y + 0.12 * r, 0.15 * r, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  }
  for (const s of [-1, 1]) {
    const x = s * 0.35 * r + look, y = -0.04 * r;
    if (F.hurt) {
      ctx.strokeStyle = OUT; ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.11 * r, y - 0.08 * r); ctx.lineTo(x + s * 0.11 * r, y); ctx.lineTo(x - s * 0.11 * r, y + 0.08 * r);
      ctx.stroke();
    } else if (blink || F.happy) {
      ctx.strokeStyle = OUT; ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      if (F.happy) ctx.arc(x, y + 0.06 * r, 0.12 * r, 1.15 * Math.PI, 1.85 * Math.PI);
      else { ctx.moveTo(x - 0.12 * r, y); ctx.quadraticCurveTo(x, y + 0.05 * r, x + 0.12 * r, y); }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(x, y, 0.15 * r, 0.19 * r, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5a3418';
      ctx.beginPath(); ctx.arc(x + look * 0.5, y + 0.03 * r, 0.11 * r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a0f08';
      ctx.beginPath(); ctx.arc(x + look * 0.5, y + 0.03 * r, 0.06 * r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x + look * 0.5 + 0.04 * r, y - 0.02 * r, 0.035 * r, 0, TAU); ctx.fill();
      if (kind === 'girl') {
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
        for (let j = 0; j < 3; j++) {
          const an = -Math.PI / 2 + s * (0.5 + j * 0.3);
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(an) * 0.15 * r, y + Math.sin(an) * 0.19 * r);
          ctx.lineTo(x + Math.cos(an) * 0.24 * r, y + Math.sin(an) * 0.27 * r);
          ctx.stroke();
        }
      }
    }
  }
  const mx = look * 0.6, my = 0.42 * r;
  ctx.strokeStyle = OUT; ctx.lineWidth = r * 0.06;
  if (F.hurt) {
    ctx.fillStyle = '#7a2b1a';
    ctx.beginPath(); ctx.ellipse(mx, my + 0.02 * r, 0.11 * r, 0.09 * r, 0, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (F.happy) {
    ctx.fillStyle = '#8e1f1f';
    ctx.beginPath(); ctx.moveTo(mx - 0.22 * r, my - 0.04 * r); ctx.quadraticCurveTo(mx, my + 0.36 * r, mx + 0.22 * r, my - 0.04 * r); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#ff7a7a'; ctx.beginPath(); ctx.ellipse(mx, my + 0.2 * r, 0.12 * r, 0.08 * r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(mx - 0.2 * r, my - 0.06 * r, 0.4 * r, 0.07 * r);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.moveTo(mx - 0.16 * r, my); ctx.quadraticCurveTo(mx, my + 0.14 * r, mx + 0.16 * r, my); ctx.stroke();
  }
}
