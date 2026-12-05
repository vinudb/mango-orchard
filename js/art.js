// Painted artwork. Everything is drawn once into off-screen canvases at the
// screen's real pixel density, so each frame only copies finished images.
const TAU = Math.PI * 2;
export const CANOPY_H = 340;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (R, arr) => arr[Math.floor(R() * arr.length)];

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

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function buildAll(W) {
  const { VW, VH, k, groundY } = W;
  const fruit = {
    ripe: buildMango('ripe', k),
    green: buildMango('green', k),
    gold: buildMango('gold', k),
    rotten: buildMango('rotten', k),
  };
  return {
    sky: buildSky(VW, VH, groundY, k),
    land: buildLand(VW, VH, groundY, k),
    canopyBack: buildCanopy(VW, k, 11, 'back', fruit),
    canopyFront: buildCanopy(VW, k, 23, 'front', fruit),
    canopyW: VW + 80,
    canopyH: CANOPY_H,
    clouds: [1, 2, 3, 4].map((s) => buildCloud(k, s)),
    fruit,
    ball: buildBall(k),
    basketBack: buildBasketBack(k),
    basketFront: buildBasketFront(k),
    plank: buildPlank(k),
    sun: buildSun(k),
  };
}

/* ---------------- sky & landscape ---------------- */

function buildSky(VW, VH, gy, k) {
  const { c, g } = layer(VW, VH, k);
  const gr = g.createLinearGradient(0, 0, 0, gy);
  gr.addColorStop(0, '#1e9be0');
  gr.addColorStop(0.32, '#5cc6f2');
  gr.addColorStop(0.58, '#b5e6f7');
  gr.addColorStop(0.78, '#fff1c9');
  gr.addColorStop(1, '#ffd88a');
  g.fillStyle = gr;
  g.fillRect(0, 0, VW, VH);
  return c;
}

function buildSun(k) {
  const S = 520;
  const { c, g } = layer(S, S, k);
  g.translate(S / 2, S / 2);
  let gr = g.createRadialGradient(0, 0, 40, 0, 0, S / 2);
  gr.addColorStop(0, 'rgba(255,244,190,0.85)');
  gr.addColorStop(0.35, 'rgba(255,230,150,0.35)');
  gr.addColorStop(1, 'rgba(255,230,150,0)');
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, S / 2, 0, TAU); g.fill();
  gr = g.createRadialGradient(-18, -18, 6, 0, 0, 66);
  gr.addColorStop(0, '#fffdf0');
  gr.addColorStop(0.6, '#ffe66b');
  gr.addColorStop(1, '#ffc531');
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fill();
  return { c, w: S, h: S, ox: S / 2, oy: S / 2 };
}

function hillFn(VW, base, amp, R) {
  const p1 = R() * 6, p2 = R() * 6, p3 = R() * 6;
  const f1 = ((1.2 + R()) / VW) * TAU, f2 = ((3 + R() * 2) / VW) * TAU, f3 = ((7 + R() * 4) / VW) * TAU;
  return (x) => base + amp * (Math.sin(x * f1 + p1) * 0.6 + Math.sin(x * f2 + p2) * 0.3 + Math.sin(x * f3 + p3) * 0.1);
}
function hillPath(g, VW, VH, fy) {
  g.beginPath();
  g.moveTo(-10, VH);
  for (let x = -10; x <= VW + 10; x += 8) g.lineTo(x, fy(x));
  g.lineTo(VW + 10, VH);
  g.closePath();
}
function ridge(g, VW, fy, off, color, lw) {
  g.strokeStyle = color; g.lineWidth = lw;
  g.beginPath();
  for (let x = -10; x <= VW + 10; x += 8) x === -10 ? g.moveTo(x, fy(x) + off) : g.lineTo(x, fy(x) + off);
  g.stroke();
}

function buildLand(VW, VH, gy, k) {
  const { c, g } = layer(VW, VH, k);
  const R = rng(42);

  // distant mountains
  const fy1 = hillFn(VW, gy - 335, 75, R);
  hillPath(g, VW, VH, fy1);
  let gr = g.createLinearGradient(0, gy - 430, 0, gy - 160);
  gr.addColorStop(0, '#86b3db'); gr.addColorStop(1, '#c6e2ef');
  g.fillStyle = gr; g.fill();
  ridge(g, VW, fy1, 3, 'rgba(255,255,255,0.5)', 5);

  // far hills with tiny trees
  const fy2 = hillFn(VW, gy - 235, 45, R);
  hillPath(g, VW, VH, fy2);
  gr = g.createLinearGradient(0, gy - 290, 0, gy - 120);
  gr.addColorStop(0, '#58b56c'); gr.addColorStop(1, '#9bd48a');
  g.fillStyle = gr; g.fill();
  ridge(g, VW, fy2, 2, 'rgba(255,255,255,0.25)', 4);
  for (let x = 6; x < VW; x += 16 + R() * 26) if (R() < 0.65) smallTree(g, x, fy2(x) + 8 + R() * 14, 8 + R() * 9, R);
  for (let i = 0; i < 6; i++) { const x = VW * (0.08 + R() * 0.84); palm(g, x, fy2(x) + 36, 0.55 + R() * 0.35, R); }

  // paddy fields
  const fy3 = hillFn(VW, gy - 125, 16, R);
  hillPath(g, VW, VH, fy3);
  gr = g.createLinearGradient(0, gy - 150, 0, gy);
  gr.addColorStop(0, '#9ad75c'); gr.addColorStop(1, '#7cc64a');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 12; i++) {
    const off = 6 + i * 13 + i * i * 0.6;
    g.fillStyle = i % 2 ? 'rgba(255,255,210,0.13)' : 'rgba(40,110,30,0.12)';
    g.beginPath();
    for (let x = -10; x <= VW + 10; x += 16) g.lineTo(x, fy3(x) + off);
    for (let x = VW + 10; x >= -10; x -= 16) g.lineTo(x, fy3(x) + off + 6 + i * 0.6);
    g.closePath(); g.fill();
  }
  g.restore();
  ridge(g, VW, fy3, 1, 'rgba(255,255,255,0.3)', 3);

  hut(g, VW * 0.27, fy3(VW * 0.27) + 52, 0.95);
  haystack(g, VW * 0.71, fy3(VW * 0.71) + 48, 1, R);
  haystack(g, VW * 0.77, fy3(VW * 0.77) + 62, 0.72, R);

  fence(g, VW, gy - 20);

  // ground
  const fy4 = hillFn(VW, gy - 6, 6, R);
  hillPath(g, VW, VH, fy4);
  gr = g.createLinearGradient(0, gy - 20, 0, VH);
  gr.addColorStop(0, '#74d652'); gr.addColorStop(0.45, '#4cb03a'); gr.addColorStop(1, '#2c7c25');
  g.fillStyle = gr; g.fill();
  const blades = ['#4caf50', '#66bb6a', '#388e3c', '#7cc456', '#2e7d32', '#8bd45e'];
  g.lineWidth = 2.6;
  for (let i = 0; i < 1500; i++) {
    const x = R() * VW;
    const by = fy4(x) + 4 + R() * R() * (VH - gy);
    const h = 10 + R() * 18;
    g.strokeStyle = pick(R, blades);
    g.beginPath(); g.moveTo(x, by);
    g.quadraticCurveTo(x + (R() - 0.5) * 8, by - h * 0.6, x + (R() - 0.5) * 16, by - h);
    g.stroke();
  }
  const petals = ['#ffffff', '#ff8fb1', '#ffd54f', '#ff7043', '#ce93d8'];
  for (let i = 0; i < 80; i++) flower(g, R() * VW, gy + 18 + R() * (VH - gy - 28), 3.5 + R() * 3.5, pick(R, petals));

  trunk(g, 80, gy + 34, 1, R);
  trunk(g, VW - 80, gy + 34, -1, R);
  // grass tufts over the roots
  for (const x0 of [80, VW - 80]) {
    for (let i = 0; i < 60; i++) {
      const x = x0 - 110 + R() * 220, by = gy + 30 + R() * 14, h = 12 + R() * 20;
      g.strokeStyle = pick(R, blades);
      g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x + (R() - 0.5) * 8, by - h * 0.6, x + (R() - 0.5) * 14, by - h); g.stroke();
    }
  }
  return c;
}

function smallTree(g, x, y, r, R) {
  g.strokeStyle = '#6d4c2b'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - r * 1.2); g.stroke();
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 1.7, 1, x, y - r * 1.4, r);
  gr.addColorStop(0, R() < 0.5 ? '#6fc25a' : '#5db35a');
  gr.addColorStop(1, '#2f7d3a');
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, y - r * 1.4, r, 0, TAU); g.fill();
}

function palm(g, x, y, s, R) {
  const lean = (R() - 0.5) * 50 * s;
  const tx = x + lean, ty = y - 170 * s;
  g.strokeStyle = '#8d6e4a'; g.lineWidth = 9 * s;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.2, y - 90 * s, tx, ty); g.stroke();
  g.strokeStyle = 'rgba(70,45,20,0.4)'; g.lineWidth = 2;
  for (let i = 1; i < 9; i++) {
    const t = i / 9, px = x + (tx - x) * t * t, py = y + (ty - y) * t;
    g.beginPath(); g.moveTo(px - 4 * s, py); g.lineTo(px + 4 * s, py); g.stroke();
  }
  const greens = ['#2f8f3a', '#3fa046', '#277a33'];
  for (let j = 0; j < 8; j++) {
    const a = -Math.PI / 2 + (j - 3.5) * 0.42;
    const len = (70 + R() * 25) * s;
    const ex = tx + Math.cos(a) * len * 1.2, ey = ty + Math.sin(a) * len * 0.5 + len * 0.45;
    g.strokeStyle = pick(R, greens); g.lineWidth = 7 * s;
    g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * len * 0.7, ty + Math.sin(a) * len * 0.9, ex, ey); g.stroke();
  }
  g.fillStyle = '#6b4a2a';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(tx - 6 * s + i * 6 * s, ty + 8 * s, 5 * s, 0, TAU); g.fill(); }
}

function hut(g, x, by, s) {
  g.save(); g.translate(x, by); g.scale(s, s);
  g.fillStyle = 'rgba(30,60,10,0.22)';
  g.beginPath(); g.ellipse(6, 4, 135, 16, 0, 0, TAU); g.fill();
  let gr = g.createLinearGradient(-95, 0, 95, 0);
  gr.addColorStop(0, '#f4cb98'); gr.addColorStop(1, '#d39a62');
  g.fillStyle = gr;
  g.fillRect(-95, -115, 190, 115);
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 3; g.strokeRect(-95, -115, 190, 115);
  // painted border
  g.fillStyle = '#fff6e5'; g.fillRect(-95, -24, 190, 9);
  g.fillStyle = '#d84315';
  for (let i = -90; i < 90; i += 14) { g.beginPath(); g.moveTo(i, -15); g.lineTo(i + 7, -24); g.lineTo(i + 14, -15); g.fill(); }
  // door
  g.fillStyle = '#6b3e1e';
  g.beginPath(); g.moveTo(-26, 0); g.lineTo(-26, -62); g.arc(0, -62, 26, Math.PI, 0); g.lineTo(26, 0); g.closePath(); g.fill();
  g.strokeStyle = '#a0662e'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#ffcc66'; g.beginPath(); g.arc(14, -36, 3.5, 0, TAU); g.fill();
  // window
  g.fillStyle = '#4a2a12'; g.fillRect(44, -84, 34, 28);
  g.strokeStyle = '#a0662e'; g.lineWidth = 4; g.strokeRect(44, -84, 34, 28);
  g.beginPath(); g.moveTo(61, -84); g.lineTo(61, -56); g.stroke();
  // thatched roof
  g.beginPath(); g.moveTo(-132, -100); g.lineTo(0, -196); g.lineTo(132, -100); g.quadraticCurveTo(0, -88, -132, -100); g.closePath();
  gr = g.createLinearGradient(0, -196, 0, -92);
  gr.addColorStop(0, '#f2c65a'); gr.addColorStop(1, '#b9862c');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = '#8a6020'; g.lineWidth = 3; g.stroke();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(120,80,20,0.45)'; g.lineWidth = 2;
  for (let i = -130; i <= 130; i += 9) { g.beginPath(); g.moveTo(i * 0.15, -190); g.lineTo(i, -92); g.stroke(); }
  g.restore();
  g.strokeStyle = '#8a6020'; g.lineWidth = 3;
  for (let i = -128; i <= 128; i += 10) { g.beginPath(); g.moveTo(i, -97 + Math.abs(i) * -0.02); g.lineTo(i + 3, -86); g.stroke(); }
  g.restore();
}

function haystack(g, x, y, s, R) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(30,60,10,0.22)';
  g.beginPath(); g.ellipse(4, 2, 78, 12, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-66, 0); g.bezierCurveTo(-70, -95, -25, -128, 0, -128); g.bezierCurveTo(25, -128, 70, -95, 66, 0); g.closePath();
  const gr = g.createLinearGradient(-60, -120, 60, 0);
  gr.addColorStop(0, '#fbe38a'); gr.addColorStop(1, '#c9952f');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = '#a77a22'; g.lineWidth = 3; g.stroke();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(150,100,25,0.6)'; g.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const px = -60 + R() * 120, py = -120 + R() * 118;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 18, py + 8 + R() * 10); g.stroke();
  }
  g.restore();
  g.strokeStyle = '#6d4c2b'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, -126); g.lineTo(2, -158); g.stroke();
  g.restore();
}

function fence(g, VW, y) {
  g.fillStyle = '#a8743f'; g.strokeStyle = '#6d4522'; g.lineWidth = 2;
  g.fillRect(0, y - 46, VW, 8); g.strokeRect(-2, y - 46, VW + 4, 8);
  g.fillRect(0, y - 25, VW, 8); g.strokeRect(-2, y - 25, VW + 4, 8);
  for (let x = 20; x < VW; x += 72) {
    g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x - 7, y - 58); g.lineTo(x, y - 68); g.lineTo(x + 7, y - 58); g.lineTo(x + 7, y); g.closePath();
    g.fillStyle = '#c08a55'; g.fill(); g.stroke();
  }
}

function flower(g, x, y, r, col) {
  g.fillStyle = col;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, TAU); g.fill();
  }
  g.fillStyle = '#ffb300'; g.beginPath(); g.arc(x, y, r * 0.6, 0, TAU); g.fill();
}

function branch(g, x1, y1, x2, y2, w) {
  const cx = x1 + (x2 - x1) * 0.35, cy = y2 + (y1 - y2) * 0.15;
  g.lineCap = 'round';
  g.strokeStyle = '#4e3017'; g.lineWidth = w + 5;
  g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
  g.strokeStyle = '#6e4524'; g.lineWidth = w;
  g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
  g.strokeStyle = 'rgba(255,210,160,0.18)'; g.lineWidth = w * 0.3;
  g.beginPath(); g.moveTo(x1, y1 - w * 0.2); g.quadraticCurveTo(cx, cy - w * 0.25, x2, y2 - w * 0.2); g.stroke();
}

function trunk(g, x, botY, dir, R) {
  const topY = 40;
  branch(g, x + dir * 10, 340, x + dir * 360, 120, 34);
  branch(g, x + dir * 4, 250, x + dir * 180, 40, 26);
  branch(g, x + dir * 14, 430, x + dir * 520, 250, 22);
  g.beginPath();
  g.moveTo(x - 100, botY);
  g.quadraticCurveTo(x - 52, botY - 30, x - 50, botY - 130);
  g.bezierCurveTo(x - 58, botY - 400, x - 42 + dir * 20, topY + 220, x - 36 + dir * 40, topY);
  g.lineTo(x + 36 + dir * 40, topY);
  g.bezierCurveTo(x + 42 + dir * 20, topY + 220, x + 58, botY - 400, x + 50, botY - 130);
  g.quadraticCurveTo(x + 52, botY - 30, x + 100, botY);
  g.closePath();
  const gr = g.createLinearGradient(x - 60, 0, x + 60, 0);
  gr.addColorStop(0, '#3e2410'); gr.addColorStop(0.4, '#8a5a30'); gr.addColorStop(0.7, '#6b4423'); gr.addColorStop(1, '#3a210d');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = '#2a170a'; g.lineWidth = 3; g.stroke();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(35,18,5,0.4)'; g.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    let bx = x - 50 + R() * 100, yy = botY;
    g.beginPath(); g.moveTo(bx, yy);
    while (yy > topY) { yy -= 30 + R() * 45; bx += (R() - 0.5) * 8 + dir * 1.5; g.lineTo(bx, yy); }
    g.stroke();
  }
  g.fillStyle = 'rgba(35,18,5,0.5)';
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x - 20 + R() * 40, 300 + R() * 500, 6, 11, 0, 0, TAU); g.fill(); }
  g.restore();
}

/* ---------------- canopy ---------------- */

const PAL = {
  dark: { a: '#2f7d32', b: '#134019', leaves: ['#1b5e20', '#2e7d32', '#245c2a', '#33691e', '#1e4d22'] },
  mid: { a: '#4caf50', b: '#1d5c25', leaves: ['#2e7d32', '#43a047', '#388e3c', '#558b2f', '#2f6f2a'] },
  light: { a: '#86cc5a', b: '#2e7d32', leaves: ['#43a047', '#66bb6a', '#7cb342', '#8bc34a', '#9ccc65', '#4f9e3a'] },
};

function leaf(g, x, y, len, ang, col) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = col;
  g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.2, len, 0);
  g.quadraticCurveTo(len * 0.5, len * 0.2, 0, 0);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(len * 0.05, 0); g.lineTo(len * 0.9, 0); g.stroke();
  g.restore();
}

function cluster(g, cx, cy, r, pal, R) {
  const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
  gr.addColorStop(0, pal.a); gr.addColorStop(1, pal.b);
  g.fillStyle = gr;
  g.beginPath();
  for (let j = 0; j < 7; j++) {
    const a = (j / 7) * TAU + R();
    const px = cx + Math.cos(a) * r * 0.45, py = cy + Math.sin(a) * r * 0.32;
    g.moveTo(px + r * 0.6, py); g.arc(px, py, r * 0.6, 0, TAU);
  }
  g.fill();
  const n = Math.floor(r * 1.1);
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * r * 0.95;
    const px = cx + Math.cos(a) * d * 1.1, py = cy + Math.sin(a) * d * 0.8;
    const ang = a + (R() - 0.5) * 1.4 + (py > cy ? 0.6 : 0);
    leaf(g, px, py, 22 + R() * 18, ang, pick(R, pal.leaves));
  }
}

function buildCanopy(VW, k, seed, kind, fruit) {
  const w = VW + 80, h = CANOPY_H;
  const { c, g } = layer(w, h, k);
  const R = rng(seed);
  if (kind === 'back') {
    g.fillStyle = '#123d17';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0);
    for (let x = w; x >= 0; x -= 20) g.lineTo(x, 120 + Math.sin(x * 0.013 + 1) * 25 + Math.sin(x * 0.041) * 12);
    g.closePath(); g.fill();
    for (let x = -20; x < w + 20; x += 55 + R() * 35) cluster(g, x, 60 + R() * 110, 70 + R() * 55, PAL.dark, R);
    for (let x = -20; x < w + 20; x += 70 + R() * 50) cluster(g, x, 150 + R() * 75, 50 + R() * 40, PAL.mid, R);
  } else {
    const kinds = ['ripe', 'ripe', 'green', 'ripe'];
    for (let i = 0; i < 7; i++) {
      const x = 140 + R() * (w - 280), y = 185 + R() * 40, s = fruit[pick(R, kinds)];
      g.strokeStyle = '#5d4027'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x + 2, y - 70); g.stroke();
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.5); g.scale(0.62, 0.62);
      g.drawImage(s.c, -s.ox, -s.oy, s.w, s.h); g.restore();
    }
    for (let x = 0; x < w; x += 80 + R() * 90) cluster(g, x, 35 + R() * 80, 45 + R() * 40, PAL.light, R);
    for (let x = 0; x < w; x += 60 + R() * 70) if (R() < 0.7) cluster(g, x, 185 + R() * 55, 30 + R() * 28, PAL.light, R);
  }
  return c;
}

/* ---------------- sprites ---------------- */

const MANGO_COLORS = {
  ripe: { stops: ['#fff7a1', '#ffd21f', '#ffa000', '#f06a00'], blush: 'rgba(255,60,40,0.6)', line: 'rgba(120,50,0,0.6)' },
  green: { stops: ['#f1ffb0', '#b5e655', '#7cc23a', '#4f8f1e'], blush: 'rgba(255,230,90,0.35)', line: 'rgba(40,80,10,0.6)' },
  gold: { stops: ['#ffffff', '#fff07a', '#ffcc00', '#e09a00'], blush: 'rgba(255,255,255,0.25)', line: 'rgba(150,90,0,0.7)' },
  rotten: { stops: ['#c4ae78', '#9c7f45', '#76592b', '#4a3416'], blush: 'rgba(60,40,10,0.35)', line: '#3b2610' },
};

function buildMango(type, k) {
  const S = 130;
  const { c, g } = layer(S, S, k);
  const col = MANGO_COLORS[type];
  const R = rng(type.length * 31);
  g.translate(S / 2, S / 2 + 6);
  g.rotate(-0.35);
  const w = 66, h = 86;
  const p = new Path2D();
  p.moveTo(4, -h * 0.5);
  p.bezierCurveTo(w * 0.62, -h * 0.48, w * 0.64, h * 0.12, w * 0.2, h * 0.42);
  p.bezierCurveTo(0, h * 0.56, -w * 0.5, h * 0.5, -w * 0.52, h * 0.08);
  p.bezierCurveTo(-w * 0.54, -h * 0.3, -w * 0.3, -h * 0.52, 4, -h * 0.5);

  if (type === 'gold') {
    g.save(); g.shadowColor = 'rgba(255,240,120,0.95)'; g.shadowBlur = 26 * k;
    g.fillStyle = '#ffe14a'; g.fill(p); g.restore();
  }
  let gr = g.createRadialGradient(-12, -16, 3, 0, 0, 62);
  col.stops.forEach((s, i) => gr.addColorStop([0, 0.35, 0.75, 1][i], s));
  g.fillStyle = gr; g.fill(p);
  g.save(); g.clip(p);
  gr = g.createRadialGradient(18, 20, 2, 18, 20, 44);
  gr.addColorStop(0, col.blush); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-60, -60, 120, 120);
  if (type === 'rotten') {
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(50,30,10,${0.45 + R() * 0.35})`;
      g.beginPath(); g.ellipse(-25 + R() * 50, -30 + R() * 60, 4 + R() * 8, 3 + R() * 6, R() * 3, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(235,235,215,0.55)';
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-20 + R() * 40, -20 + R() * 40, 4 + R() * 5, 0, TAU); g.fill(); }
  }
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.ellipse(-15, -17, 8, 17, 0.45, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.arc(-9, -32, 3.5, 0, TAU); g.fill();
  g.restore();
  g.strokeStyle = col.line; g.lineWidth = 3; g.stroke(p);
  // stem + leaf
  g.strokeStyle = '#6d4c2b'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(4, -h * 0.5 + 2); g.quadraticCurveTo(2, -h * 0.5 - 8, 7, -h * 0.5 - 14); g.stroke();
  const lc = type === 'rotten' ? ['#8a7a3a', '#5e5020'] : ['#7fd04f', '#2e8b34'];
  g.save(); g.translate(7, -h * 0.5 - 12); g.rotate(-0.25);
  gr = g.createLinearGradient(0, -8, 44, 8);
  gr.addColorStop(0, lc[0]); gr.addColorStop(1, lc[1]);
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(22, -16, 46, -2); g.quadraticCurveTo(22, 10, 0, 0); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.moveTo(3, 0); g.lineTo(40, -2); g.stroke();
  g.restore();
  return { c, w: S, h: S, ox: S / 2, oy: S / 2 };
}

function pent(g, cx, cy, r, rot) {
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath(); g.fill();
}

function buildBall(k) {
  const S = 96, r = 38;
  const { c, g } = layer(S, S, k);
  g.translate(S / 2, S / 2);
  const gr = g.createRadialGradient(-12, -14, 4, 0, 0, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#eef2f5'); gr.addColorStop(1, '#aab4be');
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.save(); g.clip();
  g.fillStyle = '#23272b';
  pent(g, 0, 0, 12, -Math.PI / 2);
  g.strokeStyle = '#4a5056'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    const b = a + Math.PI / 5;
    pent(g, Math.cos(b) * 33, Math.sin(b) * 33, 12, b);
    g.beginPath(); g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); g.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); g.stroke();
  }
  g.restore();
  g.strokeStyle = '#59636c'; g.lineWidth = 2.5;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.beginPath(); g.ellipse(-13, -18, 9, 5, -0.6, 0, TAU); g.fill();
  return { c, w: S, h: S, ox: S / 2, oy: S / 2 };
}

function buildCloud(k, seed) {
  const R = rng(seed * 97);
  const w = 340, h = 160;
  const { c, g } = layer(w, h, k);
  const path = new Path2D();
  let x = 60;
  while (x < 280) {
    const r = 30 + R() * 34;
    const py = 108 - r * 0.6 - R() * 14;
    path.moveTo(x + r, py); path.arc(x, py, r, 0, TAU);
    x += r * 0.95;
  }
  path.moveTo(170 + 56, 72); path.arc(170, 72, 56, 0, TAU);
  path.moveTo(170 + 125, 112); path.ellipse(170, 112, 125, 22, 0, 0, TAU);
  g.save(); g.translate(4, 12); g.fillStyle = 'rgba(120,160,205,0.35)'; g.fill(path); g.restore();
  const gr = g.createLinearGradient(0, 20, 0, 135);
  gr.addColorStop(0.35, '#ffffff'); gr.addColorStop(1, '#d6e8f6');
  g.fillStyle = gr; g.fill(path);
  return { c, w, h, ox: w / 2, oy: h / 2 };
}

function buildBasketBack(k) {
  const w = 290, h = 80;
  const { c, g } = layer(w, h, k);
  g.translate(w / 2, 40);
  const gr = g.createLinearGradient(0, -24, 0, 24);
  gr.addColorStop(0, '#2e180a'); gr.addColorStop(1, '#6e4320');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(0, 0, 118, 24, 0, 0, TAU); g.fill();
  g.strokeStyle = '#7a4418'; g.lineWidth = 15;
  g.beginPath(); g.ellipse(0, 0, 118, 24, 0, Math.PI, TAU); g.stroke();
  g.strokeStyle = '#d99a52'; g.lineWidth = 8;
  g.beginPath(); g.ellipse(0, 0, 118, 24, 0, Math.PI, TAU); g.stroke();
  return { c, w, h, ox: w / 2, oy: 40 };
}

function buildBasketFront(k) {
  const w = 300, h = 200;
  const { c, g } = layer(w, h, k);
  g.translate(w / 2, 40);
  const body = new Path2D();
  body.moveTo(-118, 0);
  body.bezierCurveTo(-112, 60, -96, 110, -80, 122);
  body.quadraticCurveTo(0, 144, 80, 122);
  body.bezierCurveTo(96, 110, 112, 60, 118, 0);
  body.ellipse(0, 0, 118, 24, 0, 0, Math.PI, false);
  body.closePath();
  g.save(); g.clip(body);
  let gr = g.createLinearGradient(-118, 0, 118, 0);
  gr.addColorStop(0, '#7e4a1c'); gr.addColorStop(0.35, '#cf8e4a'); gr.addColorStop(0.5, '#e6ad66'); gr.addColorStop(0.7, '#c4864a'); gr.addColorStop(1, '#6e3f16');
  g.fillStyle = gr; g.fillRect(-130, -30, 260, 180);
  for (let row = 0; row < 10; row++) {
    const y = 8 + row * 14;
    for (let col = -10; col <= 10; col++) {
      const x = col * 24 + (row % 2 ? 12 : 0);
      g.fillStyle = (row + col) % 2 ? 'rgba(255,225,170,0.3)' : 'rgba(70,35,8,0.28)';
      rr(g, x - 10, y, 20, 10, 5); g.fill();
    }
  }
  g.strokeStyle = 'rgba(60,30,8,0.45)'; g.lineWidth = 3;
  for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 27, 18); g.lineTo(i * 19, 138); g.stroke(); }
  gr = g.createLinearGradient(0, 0, 0, 140);
  gr.addColorStop(0.35, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,15,0,0.38)');
  g.fillStyle = gr; g.fillRect(-130, -30, 260, 180);
  g.restore();
  g.strokeStyle = '#4e2a0e'; g.lineWidth = 3; g.stroke(body);
  const rim = () => { g.beginPath(); g.ellipse(0, 0, 118, 24, 0, 0, Math.PI); g.stroke(); };
  g.strokeStyle = '#6e3c14'; g.lineWidth = 17; rim();
  g.strokeStyle = '#e3a65e'; g.lineWidth = 9; rim();
  g.setLineDash([9, 7]); g.strokeStyle = '#9a5f26'; g.lineWidth = 4; rim(); g.setLineDash([]);
  for (const s of [-1, 1]) {
    g.strokeStyle = '#6e3c14'; g.lineWidth = 10;
    g.beginPath(); g.ellipse(s * 130, 10, 13, 18, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#d99a52'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(s * 130, 10, 13, 18, 0, 0, TAU); g.stroke();
  }
  return { c, w, h, ox: w / 2, oy: 40 };
}

function buildPlank(k) {
  const w = 300, h = 112;
  const { c, g } = layer(w, h, k);
  g.translate(6, 6);
  const W2 = w - 12, H2 = h - 12;
  g.fillStyle = 'rgba(0,0,0,0.25)'; rr(g, 3, 6, W2, H2, 20); g.fill();
  const gr = g.createLinearGradient(0, 0, 0, H2);
  gr.addColorStop(0, '#dca063'); gr.addColorStop(1, '#a5652d');
  g.fillStyle = gr; rr(g, 0, 0, W2, H2, 20); g.fill();
  g.save(); g.clip();
  g.strokeStyle = 'rgba(94,53,21,0.25)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = 16 + i * 18;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(W2 * 0.3, y - 6, W2 * 0.6, y + 7, W2, y - 2); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, W2, 10);
  g.restore();
  g.strokeStyle = '#5e3515'; g.lineWidth = 5; rr(g, 0, 0, W2, H2, 20); g.stroke();
  g.fillStyle = '#5e3515';
  for (const [x, y] of [[16, 16], [W2 - 16, 16], [16, H2 - 16], [W2 - 16, H2 - 16]]) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
  return { c, w, h };
}
