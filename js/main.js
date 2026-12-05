import { Sfx } from './audio.js';
import * as Art from './art.js';
import * as Char from './character.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const video = $('cam');
const sfx = new Sfx();
const isTouch = matchMedia('(pointer: coarse)').matches;

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (x) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
const safeJSON = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- settings ---------------- */

const DEFAULTS = { name: 'Player 1', facing: 'environment', mirror: true, duration: 60, difficulty: 'normal', reach: 'normal', music: true, model: 'lite', character: 'boy', camView: true };
const settings = { ...DEFAULTS, ...safeJSON(localStorage.getItem('mango.settings'), {}) };
const saveSettings = () => localStorage.setItem('mango.settings', JSON.stringify(settings));
const DIFF = { easy: { g: 0.72, spawn: 1.25, bee: 0.6 }, normal: { g: 1, spawn: 1, bee: 1 }, hard: { g: 1.3, spawn: 0.8, bee: 1.4 } };
const REACH = { small: 1.5, normal: 1.25, big: 1.0 };

/* ---------------- world & state ---------------- */

const W = { VW: 1920, VH: 1080, k: 1, groundY: 930 };
const TL = Char.DIM.torso;
let charParts = null;
const rigSt = Char.newRigState();
const BODY_GAIN = { small: 4.2, normal: 3.3, big: 2.6 };   // how far the kid moves per step you take
const BS = 0.8;                                           // basket drawing scale
const HANDLE = 118 * BS;
let art = null;
let nowS = 0;

const G = {
  mode: 'menu', input: 'none', t: 0,
  score: 0, shownScore: 0, lives: 3, timeLeft: 60, combo: 0, bestCombo: 0,
  items: [], parts: [], texts: [], splats: [], pile: [],
  spawnT: 1, demoT: 1, lastX: 0, shake: 0, flash: 0, flashColor: '255,255,255',
  cd: 0, cdLast: 0, goT: 0, paused: false, endT: 0, endReason: '', lastTick: 0,
  stats: {}, gesture: 0, hurtT: 0, happyT: 0, heartHit: 0,
};
const basket = { x: 960, y: 700, tx: 960, ty: 700, vx: 0, tilt: 0, squash: 0, show: false };
const amb = { clouds: [], birds: [], bflies: [], leaves: [], birdT: 3, leafT: 1 };

/* ---------------- body tracking ---------------- */

let tracker = null;
const body = {
  seen: false, lastSeen: -10, raw: null, init: false, alpha: 0,
  tgt: Array.from({ length: 33 }, () => ({ x: 0, y: 0 })),
  disp: Array.from({ length: 33 }, () => ({ x: 0, y: 0 })),
  vis: new Float32Array(33),
  handL: { x: 0, y: 0 }, handR: { x: 0, y: 0 },
};
const cal = { cx: 640, footY: 700, S: 1, torso: 100, torsoLive: 100, hipY: 400, ok: false, frozen: false };

function calibrate(lm, smooth) {
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  if (Math.min(ls.v, rs.v, lh.v, rh.v) < 0.5) return false;
  const msx = (ls.x + rs.x) / 2, msy = (ls.y + rs.y) / 2;
  const mhx = (lh.x + rh.x) / 2, mhy = (lh.y + rh.y) / 2;
  const torso = Math.hypot(msx - mhx, msy - mhy);
  if (torso < 10) return false;
  const S = (W.VH * 0.52) / (torso * 3.2);
  const la = lm[27], ra = lm[28];
  const footY = la.v > 0.5 && ra.v > 0.5 ? Math.max(la.y, ra.y) : mhy + torso * 1.75;
  const a = smooth && cal.ok ? 0.08 : 1;
  cal.S += (S - cal.S) * a;
  cal.cx += (mhx - cal.cx) * a;
  cal.footY += (footY - cal.footY) * a;
  cal.torso += (torso - cal.torso) * a;
  cal.hipY += (mhy - cal.hipY) * a;
  if (a === 1) cal.torsoLive = torso;
  cal.ok = true;
  return true;
}

function mapPt(p, out) {
  const xg = REACH[settings.reach] || 1.25;
  out.x = W.VW / 2 + (p.x - cal.cx) * cal.S * xg;
  out.y = W.groundY - TL * 0.1 - (cal.footY - p.y) * cal.S;
}

function pollPose(nowMs) {
  if (!tracker) return;
  const lm = tracker.detect(nowMs);
  if (lm === undefined) return;
  if (lm === null) { body.seen = false; return; }
  body.seen = true;
  body.lastSeen = nowS;
  body.raw = lm;
  if (!cal.frozen) calibrate(lm, true);
  if (!cal.ok) return;
  for (let i = 0; i < 33; i++) {
    mapPt(lm[i], body.tgt[i]);
    body.vis[i] = lm[i].v;
    if (!body.init) { body.disp[i].x = body.tgt[i].x; body.disp[i].y = body.tgt[i].y; }
  }
  body.init = true;
}

function smoothBody(dt) {
  if (!body.init) return;
  const a = 1 - Math.exp(-dt * 32);
  for (let i = 0; i < 33; i++) {
    const d = body.disp[i], t = body.tgt[i];
    d.x += (t.x - d.x) * a; d.y += (t.y - d.y) * a;
  }
  const hand = (w, ix, o) => {
    const p = body.disp[w], q = body.disp[ix];
    if (body.vis[ix] > 0.35) { o.x = (p.x + q.x) / 2; o.y = (p.y + q.y) / 2; } else { o.x = p.x; o.y = p.y; }
  };
  hand(15, 19, body.handL);
  hand(16, 20, body.handR);
  const visible = nowS - body.lastSeen < 0.5;
  body.alpha += ((visible ? 1 : 0) - body.alpha) * (1 - Math.exp(-dt * 6));
}

function handsUp() {
  if (!body.seen || !body.raw) return false;
  const lm = body.raw, n = lm[0];
  return lm[15].v > 0.5 && lm[16].v > 0.5 && lm[15].y < n.y && lm[16].y < n.y;
}

/* ---------------- sizing ---------------- */

function resize() {
  const cssW = window.innerWidth, cssH = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.min(dpr, 2, 2400 / cssW, 1400 / cssH);
  canvas.width = Math.round(cssW * scale);
  canvas.height = Math.round(cssH * scale);
  W.k = canvas.height / 1080;
  W.VH = 1080;
  W.VW = canvas.width / W.k;
  W.groundY = Math.round(W.VH * 0.86);
  art = Art.buildAll(W);
  charParts = Char.buildParts(settings.character, W.k);
  initAmbient();
  $('rotate').classList.toggle('show', isTouch && cssH > cssW);
  if (cal.ok && body.raw) for (let i = 0; i < 33; i++) mapPt(body.raw[i], body.tgt[i]);
}

function initAmbient() {
  amb.clouds = [];
  for (let i = 0; i < 6; i++) {
    amb.clouds.push({ x: rand(0, W.VW), y: rand(300, 470), s: rand(0.5, 1.05), v: rand(8, 22), spr: art.clouds[i % art.clouds.length] });
  }
  const cols = [['#ff7043', '#ffca28'], ['#ab47bc', '#f48fb1'], ['#29b6f6', '#e1f5fe'], ['#ffee58', '#ff8f00']];
  amb.bflies = cols.map((c, i) => ({ x: rand(200, W.VW - 200), y: rand(W.groundY - 120, W.groundY + 60), tx: 0, ty: 0, ph: rand(0, 6), c, t: 0, s: rand(0.8, 1.1), i }));
  amb.bflies.forEach(newButterflyTarget);
  amb.birds = []; amb.leaves = [];
}
function newButterflyTarget(b) { b.tx = rand(160, W.VW - 160); b.ty = rand(W.groundY - 150, W.groundY + 80); }

/* ---------------- effects ---------------- */

function addText(text, x, y, color = '#fff', size = 54, stroke = '#5e3515', life = 1.1) {
  G.texts.push({ text, x, y, color, size, stroke, life, max: life });
}
function burst(x, y, color, n, spd = 320) {
  for (let i = 0; i < n && G.parts.length < 500; i++) {
    const a = rand(-Math.PI, 0), v = rand(0.3, 1) * spd;
    G.parts.push({ kind: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 1100, life: rand(0.4, 0.8), max: 0.8, size: rand(4, 10), color });
  }
}
function sparkle(x, y, n, spd = 380) {
  for (let i = 0; i < n && G.parts.length < 500; i++) {
    const a = rand(0, TAU), v = rand(0.2, 1) * spd;
    G.parts.push({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: rand(0.5, 1.0), max: 1, size: rand(8, 18), color: '#fff6b0', rot: rand(0, 6) });
  }
}
function leafBurst(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.parts.push({ kind: 'leaf', x, y, vx: rand(-200, 200), vy: rand(-200, 40), g: 260, life: rand(1, 1.6), max: 1.6, size: rand(14, 22), color: ['#43a047', '#66bb6a', '#7cb342'][i % 3], rot: rand(0, 6), vr: rand(-6, 6) });
  }
}

/* ---------------- spawning & items ---------------- */

function progress() { return G.mode === 'play' || G.mode === 'ending' ? clamp(1 - G.timeLeft / settings.duration, 0, 1) : 0; }

function pickX() {
  let x = 0;
  for (let i = 0; i < 8; i++) { x = rand(W.VW * 0.1, W.VW * 0.9); if (Math.abs(x - G.lastX) > W.VW * 0.14) break; }
  G.lastX = x;
  return x;
}

function spawnFruit(type) {
  G.items.push({ type, x: pickX(), y: rand(255, 292), r: 40, rot: rand(-0.3, 0.3), vr: 0, vy: 0, prevY: 0, state: 'grow', t: 0, growT: 0.75 });
}

function spawnOne(fruitOnly) {
  const p = progress(), d = DIFF[settings.difficulty] || DIFF.normal;
  const w = [['ripe', 52], ['green', 18], ['gold', 4 + 3 * p], ['rotten', 9 + 7 * p]];
  if (!fruitOnly) {
    w.push(['bee', (5 + 9 * p) * d.bee]);
    if (G.input === 'pose' && p > 0.08 && !G.items.some((i) => i.type === 'ball')) w.push(['ball', 6]);
  }
  let r = Math.random() * w.reduce((s, e) => s + e[1], 0);
  let type = 'ripe';
  for (const [t, v] of w) { r -= v; if (r <= 0) { type = t; break; } }
  if (type === 'bee') {
    const x = pickX();
    G.items.push({ type, x, baseX: x, y: -50, t: rand(0, 3), vy: rand(120, 170) * Math.sqrt(d.g), amp: rand(60, 150), freq: rand(1.8, 3.2), dir: 1, hit: false, leaving: false, r: 32 });
  } else if (type === 'ball') {
    const left = Math.random() < 0.5;
    G.items.push({ type, x: left ? -60 : W.VW + 60, y: rand(420, 560), vx: (left ? 1 : -1) * rand(280, 380), vy: rand(-520, -320), rot: 0, r: 38, kicked: false, bounces: 0 });
  } else spawnFruit(type);
}

function catchFruit(it, scoring) {
  basket.squash = 1;
  const px = it.x, py = basket.y - 20;
  if (it.type === 'rotten') {
    if (scoring) { G.score = Math.max(0, G.score - 15); G.combo = 0; G.stats.rotten++; G.hurtT = 0.8; }
    addText(scoring ? 'Yuck! -15' : 'Yuck!', px, py - 50, '#c8a25a', 56, '#3b2610');
    burst(px, py, '#6b5320', 16);
    sfx.splat();
    return;
  }
  if (scoring) { G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo); }
  const mult = 1 + Math.min(4, Math.floor(G.combo / 5));
  const base = { ripe: 10, green: 5, gold: 50 }[it.type];
  const pts = base * (scoring ? mult : 1);
  if (scoring) { G.score += pts; G.stats[it.type]++; }
  G.pile.push(it.type); if (G.pile.length > 9) G.pile.shift();
  const col = { ripe: '#ffd21f', green: '#b5e655', gold: '#fff59d' }[it.type];
  addText(scoring ? `+${pts}` : 'Nice!', px, py - 50, col, it.type === 'gold' ? 76 : 58);
  G.happyT = 0.7;
  if (it.type === 'gold') {
    sparkle(px, py - 10, 40); burst(px, py, '#ffd700', 14);
    G.flash = 0.5; G.flashColor = '255,246,180';
    sfx.gold();
    if (scoring) addText('GOLDEN!', W.VW / 2, W.VH * 0.42, '#fff176', 110, '#e65100', 1.4);
  } else {
    burst(px, py, it.type === 'ripe' ? '#ffb300' : '#9ccc3c', 12);
    sparkle(px, py - 10, 6, 220);
    sfx.pop(G.combo);
  }
  if (scoring && G.combo > 0 && G.combo % 5 === 0) {
    addText(`COMBO x${mult}!`, W.VW / 2, W.VH * 0.5, '#ffeb3b', 96, '#d84315', 1.3);
    sfx.combo();
  }
}

function missFruit(it, scoring) {
  const col = { ripe: '#ffb300', green: '#9ccc3c', gold: '#ffd700', rotten: '#6b5320' }[it.type];
  G.splats.push({ x: it.x, y: W.groundY + 22 + rand(-6, 10), color: col, life: 3, max: 3, s: rand(0.9, 1.2), seed: Math.random() * 100 });
  if (G.splats.length > 14) G.splats.shift();
  burst(it.x, W.groundY + 18, col, 10, 260);
  sfx.miss();
  if (scoring && (it.type === 'ripe' || it.type === 'gold')) G.combo = 0;
}

function sting(it, scoring) {
  it.hit = true;
  it.dir = it.x < basket.x ? -1 : 1;
  G.shake = 0.6; G.flash = 0.45; G.flashColor = '255,80,60';
  G.hurtT = 1.2;
  addText('OUCH!', it.x, it.y - 40, '#ff5252', 70, '#fff');
  sfx.sting();
  if (scoring) {
    G.lives--; G.combo = 0; G.stats.stings++; G.heartHit = 0.6;
    if (G.lives <= 0) finish('stung');
  }
}

function kickBall(it, foot, scoring) {
  it.kicked = true;
  const dir = it.x >= foot.x ? 1 : -1;
  it.vx = dir * rand(500, 800);
  it.vy = -rand(1400, 1650);
  sfx.kick();
  burst(it.x, it.y + 20, '#7cc456', 10, 300);
  sparkle(it.x, it.y, 14, 300);
  if (scoring) { G.score += 25; G.stats.kicks++; }
  addText(scoring ? 'KICK! +25' : 'KICK!', it.x, it.y - 70, '#80deea', 66, '#01579b');
}

function updateItems(dt, scoring) {
  const p = progress(), d = DIFF[settings.difficulty] || DIFF.normal;
  const g = 620 * d.g * (1 + 0.55 * p);
  const rimY = basket.y, hw = 94;
  const canCatch = basket.show;
  for (let i = G.items.length - 1; i >= 0; i--) {
    const it = G.items[i];
    it.t = (it.t || 0) + dt;
    if (it.type === 'bee') {
      if (it.hit) {
        it.y -= 380 * dt; it.x += it.dir * 320 * dt;
      } else {
        it.y += (it.leaving ? -Math.abs(it.vy) : it.vy) * dt;
        const nx = it.baseX + Math.sin(it.t * it.freq) * it.amp;
        it.dir = nx >= it.x ? 1 : -1;
        it.x = nx;
        if (!it.leaving && it.y > W.groundY - 60) it.leaving = true;
        if (canCatch && Math.abs(it.x - basket.x) < hw + 14 && it.y > rimY - 60 && it.y < rimY + 120) sting(it, scoring);
      }
      if (it.y < -120 || it.x < -150 || it.x > W.VW + 150) it.dead = true;
    } else if (it.type === 'ball') {
      it.vy += 1500 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += (it.vx * dt) / it.r;
      const floor = W.groundY + 14 - it.r;
      if (it.y > floor && !it.kicked) {
        it.y = floor;
        if (it.vy > 160) { it.vy = -it.vy * 0.66; it.bounces++; sfx.bounce(); } else it.vy = 0;
      }
      if (canCatch && !it.kicked && it.vy > 0 && Math.abs(it.x - basket.x) < hw && Math.abs(it.y - rimY) < it.r + 22) {
        it.vy = -Math.max(650, it.vy * 0.85); it.vx += basket.vx * 0.25;
        sfx.boing(); addText('Boing!', it.x, it.y - 60, '#fff', 46);
      }
      if (!it.kicked && G.input === 'pose' && body.alpha > 0.5) {
        for (let f = 0; f < 2 && G.rig; f++) {
          const fp = { x: G.rig.ankle[f].x, y: G.rig.ankle[f].y + 8 };
          if (Math.hypot(fp.x - it.x, fp.y - it.y) < it.r + 48) { kickBall(it, fp, scoring); break; }
        }
      }
      if (it.kicked && it.y < 300 && !it.leafed) { it.leafed = true; leafBurst(it.x, it.y, 10); }
      if (it.x < -160 || it.x > W.VW + 160 || it.y < -400) it.dead = true;
    } else {
      if (it.state === 'grow') {
        if (it.t >= it.growT) { it.state = 'fall'; it.vr = rand(-2.5, 2.5); it.vy = 30; }
      } else {
        it.prevY = it.y;
        it.vy = Math.min(it.vy + g * dt, 1150 * d.g);
        it.y += it.vy * dt;
        it.rot += it.vr * dt;
        const dx = Math.abs(it.x - basket.x);
        if (canCatch && ((it.prevY <= rimY && it.y >= rimY - 8 && dx < hw) || (it.y > rimY && it.y < rimY + 95 && dx < hw * 0.72))) {
          catchFruit(it, scoring); it.dead = true;
        } else if (it.y > W.groundY + 24) { missFruit(it, scoring); it.dead = true; }
      }
    }
    if (it.dead) G.items.splice(i, 1);
  }
}

/* ---------------- game flow ---------------- */

function resetRound() {
  Object.assign(G, {
    score: 0, shownScore: 0, lives: 3, timeLeft: settings.duration, combo: 0, bestCombo: 0,
    items: [], pile: [], spawnT: 0.4, paused: false, lastTick: 0, hurtT: 0, happyT: 0,
    stats: { ripe: 0, green: 0, gold: 0, rotten: 0, kicks: 0, stings: 0 },
  });
}

function beginCountdown() {
  if (G.input === 'pose' && body.raw) { calibrate(body.raw, false); cal.frozen = true; }
  resetRound();
  G.mode = 'countdown'; G.cd = 3; G.cdLast = 4; G.gesture = 0;
  basket.show = true;
  showScreen(null);
}

function finish(reason) {
  if (G.mode !== 'play') return;
  G.mode = 'ending'; G.endT = 1.6; G.endReason = reason;
  addText(reason === 'stung' ? 'Stung out!' : "Time's up!", W.VW / 2, W.VH * 0.45, '#fff', 130, '#d84315', 1.6);
  sfx.whistle();
}

function endRound() {
  G.mode = 'over';
  G.gesture = 0;
  cal.frozen = false;
  const entry = addScore(settings.name, G.score);
  $('overTitle').textContent = G.endReason === 'stung' ? 'Stung out!' : "Time's up!";
  $('overName').textContent = settings.name;
  $('overScore').textContent = G.score;
  const per = settings.duration / 60;
  const stars = [120, 300, 550].filter((v) => G.score >= v * per).length;
  $('stars').innerHTML = [0, 1, 2].map((i) => `<span class="star ${i < stars ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.25}s">★</span>`).join('');
  const s = G.stats;
  const chips = [
    [s.ripe + s.green + s.gold, 'mangoes'], [s.gold, 'golden'], [G.bestCombo, 'best combo'],
    ...(G.input === 'pose' ? [[s.kicks, 'kicks']] : []), [s.stings, 'stings'],
  ];
  $('overStats').innerHTML = chips.map(([n, l]) => `<div class="chip"><b>${n}</b><span>${l}</span></div>`).join('');
  $('newBest').classList.toggle('show', entry.rank === 0 && G.score > 0);
  renderBoard($('boardOver'), entry.rank);
  $('nextName').value = settings.name;
  $('overHint').style.display = G.input === 'pose' ? '' : 'none';
  showScreen('over');
  sfx.fanfare();
}

function playAgain() {
  const n = $('nextName').value.trim();
  if (n) { settings.name = n.slice(0, 16); saveSettings(); }
  beginCountdown();
}

function toMenu() {
  G.mode = 'menu';
  G.input = 'none';
  basket.show = false;
  if (tracker) tracker.stopCamera();
  body.init = false; body.seen = false; cal.ok = false; cal.frozen = false;
  renderBoard($('boardMenu'), -1);
  $('name').value = settings.name;
  showScreen('menu');
}

/* ---------------- high scores ---------------- */

function loadScores() { return safeJSON(localStorage.getItem('mango.scores'), []); }
function addScore(name, score) {
  const list = loadScores();
  const entry = { name, score, d: Date.now() };
  list.push(entry);
  list.sort((a, b) => b.score - a.score || a.d - b.d);
  const top = list.slice(0, 20);
  localStorage.setItem('mango.scores', JSON.stringify(top));
  return { rank: top.indexOf(entry) };
}
function renderBoard(el, highlight) {
  const list = loadScores().slice(0, 5);
  el.innerHTML = list.length
    ? list.map((s, i) => `<li class="${i === highlight ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="nm">${esc(s.name)}</span><span class="sc">${s.score}</span></li>`).join('')
    : '<li class="empty">No scores yet. Be the first!</li>';
}

/* ---------------- update ---------------- */

function update(dt) {
  G.t += dt;
  updateAmbient(dt);
  if (G.input === 'pose') smoothBody(dt);
  computeRig(dt);

  // basket target
  if (G.input === 'pose' && G.rig) {
    const R = G.rig, off = G.feat.handOff, rch = Char.DIM.arm * 0.97;
    const hp = [0, 1].map((i) => {
      const dx = off[i].x, dy = off[i].y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, rch / d);
      return { x: R.sh[i].x + dx * f, y: R.sh[i].y + dy * f };
    });
    basket.tx = (hp[0].x + hp[1].x) / 2;
    basket.ty = (hp[0].y + hp[1].y) / 2;
  }
  basket.tx = clamp(basket.tx, 70, W.VW - 70);
  basket.ty = clamp(basket.ty, G.input === 'mouse' ? mouseTopY() : 300, W.groundY - 40);
  const a = 1 - Math.exp(-dt * (G.input === 'pose' ? 60 : 24));
  const nx = basket.x + (basket.tx - basket.x) * a;
  basket.vx = (nx - basket.x) / Math.max(dt, 1e-3);
  basket.x = nx;
  basket.y += (basket.ty - basket.y) * a;
  basket.tilt += (clamp(basket.vx * 0.00032, -0.3, 0.3) - basket.tilt) * (1 - Math.exp(-dt * 10));
  basket.squash = Math.max(0, basket.squash - dt * 4);
  if (G.rig) {
    const c = Math.cos(basket.tilt), sn = Math.sin(basket.tilt);
    Char.armsTo(G.rig, [-1, 1].map((sx) => ({ x: basket.x + c * sx * HANDLE - sn * 8, y: basket.y + sn * sx * HANDLE + c * 8 })));
  }

  // start / play-again gesture
  if (G.input === 'pose' && (G.mode === 'setup' || G.mode === 'over')) {
    G.gesture = handsUp() ? G.gesture + dt : Math.max(0, G.gesture - dt * 2);
    const ringP = clamp(G.gesture / 1.0, 0, 1);
    document.documentElement.style.setProperty('--hold', ringP.toFixed(3));
    if (G.gesture >= 1.0) {
      G.gesture = 0;
      sfx.go();
      if (G.mode === 'over') playAgain(); else beginCountdown();
    }
  }
  if (G.mode === 'setup') updateSetupStatus();
  updateCamCorner();

  switch (G.mode) {
    case 'menu': case 'setup': case 'over':
      G.demoT -= dt;
      if (G.demoT <= 0) { spawnFruit(Math.random() < 0.8 ? 'ripe' : 'green'); G.demoT = rand(1.2, 2.0); }
      updateItems(dt, false);
      break;
    case 'countdown': {
      G.cd -= dt;
      const n = Math.ceil(G.cd);
      if (n !== G.cdLast && n > 0) { sfx.tick(true); G.cdLast = n; }
      if (G.cd <= 0) { G.mode = 'play'; G.goT = 0.8; sfx.go(); }
      updateItems(dt, false);
      break;
    }
    case 'play': updatePlay(dt); break;
    case 'ending':
      G.endT -= dt;
      updateItems(dt, false);
      if (G.endT <= 0) endRound();
      break;
  }

  G.goT = Math.max(0, G.goT - dt);
  G.hurtT = Math.max(0, G.hurtT - dt);
  G.happyT = Math.max(0, G.happyT - dt);
  G.heartHit = Math.max(0, G.heartHit - dt);
  G.shake = Math.max(0, G.shake - dt * 1.6);
  G.flash = Math.max(0, G.flash - dt * 1.8);
  G.shownScore += (G.score - G.shownScore) * (1 - Math.exp(-dt * 10));
  if (Math.abs(G.score - G.shownScore) < 0.5) G.shownScore = G.score;

  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.life -= dt;
    if (p.life <= 0) { G.parts.splice(i, 1); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'leaf') { p.vx *= 1 - dt * 1.5; p.vy = Math.min(p.vy, 120); p.rot += p.vr * dt; }
    if (p.kind === 'star') p.rot += dt * 4;
  }
  for (let i = G.texts.length - 1; i >= 0; i--) {
    const t = G.texts[i];
    t.life -= dt; t.y -= 60 * dt;
    if (t.life <= 0) G.texts.splice(i, 1);
  }
  for (let i = G.splats.length - 1; i >= 0; i--) {
    G.splats[i].life -= dt;
    if (G.splats[i].life <= 0) G.splats.splice(i, 1);
  }
}

function updatePlay(dt) {
  if (G.input === 'pose') {
    const lost = nowS - body.lastSeen > 0.8;
    if (lost !== G.paused) G.paused = lost;
    if (G.paused) return;
  }
  G.timeLeft -= dt;
  const sec = Math.ceil(G.timeLeft);
  if (G.timeLeft <= 5 && sec !== G.lastTick && sec > 0) { G.lastTick = sec; sfx.tick(); }
  if (G.timeLeft <= 0) { G.timeLeft = 0; finish('time'); return; }
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    const p = progress(), d = DIFF[settings.difficulty] || DIFF.normal;
    spawnOne(false);
    if (p > 0.4 && Math.random() < 0.2) spawnOne(true);
    G.spawnT = lerp(1.35, 0.6, p) * d.spawn * rand(0.85, 1.15);
  }
  updateItems(dt, true);
}

function updateAmbient(dt) {
  for (const c of amb.clouds) {
    c.x += c.v * dt;
    if (c.x - 200 * c.s > W.VW) { c.x = -200 * c.s; c.y = rand(300, 470); }
  }
  amb.birdT -= dt;
  if (amb.birdT <= 0) {
    amb.birdT = rand(7, 14);
    const y = rand(330, 450), dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
      amb.birds.push({ x: dir > 0 ? -40 - i * 50 : W.VW + 40 + i * 50, y: y + (i % 2) * 22 + i * 6, v: dir * rand(110, 140), ph: rand(0, 6), s: rand(0.8, 1.1) });
    }
  }
  for (let i = amb.birds.length - 1; i >= 0; i--) {
    const b = amb.birds[i];
    b.x += b.v * dt; b.ph += dt * 9;
    if (b.x < -300 || b.x > W.VW + 300) amb.birds.splice(i, 1);
  }
  for (const b of amb.bflies) {
    b.t += dt;
    const dx = b.tx - b.x, dy = b.ty - b.y, dd = Math.hypot(dx, dy);
    if (dd < 30) newButterflyTarget(b);
    b.x += (dx / (dd || 1)) * 70 * dt + Math.sin(b.t * 3 + b.ph) * 30 * dt;
    b.y += (dy / (dd || 1)) * 70 * dt + Math.sin(b.t * 5 + b.ph) * 40 * dt;
  }
  amb.leafT -= dt;
  if (amb.leafT <= 0 && amb.leaves.length < 10) {
    amb.leafT = rand(0.6, 1.6);
    amb.leaves.push({ x: rand(0, W.VW), y: rand(200, 280), vy: rand(40, 70), ph: rand(0, 6), rot: rand(0, 6), vr: rand(-2, 2), s: rand(0.7, 1.1), c: ['#43a047', '#7cb342', '#9ccc65', '#c0ca33'][Math.floor(Math.random() * 4)] });
  }
  for (let i = amb.leaves.length - 1; i >= 0; i--) {
    const l = amb.leaves[i];
    l.ph += dt; l.y += l.vy * dt; l.x += Math.sin(l.ph * 1.6) * 50 * dt; l.rot += l.vr * dt;
    if (l.y > W.groundY + 40) amb.leaves.splice(i, 1);
  }
}

/* ---------------- render ---------------- */

function drawSprite(s, x, y, sc = 1, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (sc !== 1) ctx.scale(sc, sc);
  ctx.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
  ctx.restore();
}

function txt(s, x, y, size, fill, stroke, align = 'center') {
  ctx.font = `${size}px "Lilita One", "Fredoka", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, size * 0.17); ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

function render(t) {
  const k = W.k;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const sh = G.shake > 0 ? G.shake * G.shake * 22 : 0;
  ctx.setTransform(k, 0, 0, k, rand(-sh, sh) * k, rand(-sh, sh) * k);

  ctx.drawImage(art.sky, -30, -30, W.VW + 60, W.VH + 60);
  drawSun(t);
  for (const c of amb.clouds) drawSprite(c.spr, c.x, c.y, c.s);
  drawBirds();
  ctx.drawImage(art.land, 0, 0, W.VW, W.VH);
  drawSplats();
  drawButterflies(t);
  ctx.drawImage(art.canopyBack, -40 + Math.sin(t * 0.5) * 5, Math.sin(t * 0.4) * 2, art.canopyW, art.canopyH);

  const showAvatar = !!G.rig && basket.show;
  const charAlpha = G.input === 'pose' ? body.alpha : 1;
  const liftHigh = showAvatar && basket.y < G.rig.headC.y + 55;
  if (showAvatar && charAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = charAlpha;
    Char.drawShadow(ctx, G.rig, W.groundY);
    Char.drawBody(ctx, G.rig, charParts, faceState(t));
    if (!liftHigh) { Char.drawHead(ctx, G.rig, charParts, faceState(t)); Char.drawArms(ctx, G.rig, charParts); }
    ctx.restore();
  }
  drawShadows();
  if (basket.show) { drawBasketBack(); }
  drawItems(t);
  if (basket.show) drawBasketFront();
  if (showAvatar && charAlpha > 0.02) {
    ctx.save(); ctx.globalAlpha = charAlpha;
    if (liftHigh) {
      Char.drawArms(ctx, G.rig, charParts);
      Char.drawHands(ctx, G.rig, charParts);
      Char.drawHead(ctx, G.rig, charParts, faceState(t));
    } else Char.drawHands(ctx, G.rig, charParts);
    ctx.restore();
  }

  ctx.drawImage(art.canopyFront, -40 + Math.sin(t * 0.7 + 1) * 8, Math.sin(t * 0.6) * 3, art.canopyW, art.canopyH);
  drawLeaves();
  drawParticles();
  drawTexts();

  ctx.setTransform(k, 0, 0, k, 0, 0);
  if (G.mode === 'play' || G.mode === 'countdown' || G.mode === 'ending') drawHUD(t);
  if (G.mode === 'countdown' || G.goT > 0) drawCountdown();
  if (G.mode === 'play' && G.paused) drawPaused(t);
  if (G.input === 'pose' && (G.mode === 'setup' || G.mode === 'over') && G.gesture > 0.05) drawGestureRing();
  if (G.flash > 0) { ctx.fillStyle = `rgba(${G.flashColor},${G.flash * 0.6})`; ctx.fillRect(0, 0, W.VW, W.VH); }
}

function drawSun(t) {
  const sx = W.VW * 0.64, sy = W.groundY - 440;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.04);
  ctx.fillStyle = 'rgba(255,246,200,0.16)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-26, -420); ctx.lineTo(26, -420); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  drawSprite(art.sun, sx, sy, 1 + Math.sin(t * 1.5) * 0.015);
}

function drawBirds() {
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const b of amb.birds) {
    const f = Math.sin(b.ph) * 10 * b.s;
    ctx.beginPath();
    ctx.moveTo(b.x - 16 * b.s, b.y - f);
    ctx.quadraticCurveTo(b.x - 7 * b.s, b.y - 4, b.x, b.y + 2);
    ctx.quadraticCurveTo(b.x + 7 * b.s, b.y - 4, b.x + 16 * b.s, b.y - f);
    ctx.stroke();
  }
}

function drawButterflies() {
  for (const b of amb.bflies) {
    const f = Math.abs(Math.sin(b.t * 14 + b.ph));
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.sin(b.t * 2 + b.ph) * 0.3);
    ctx.scale(b.s, b.s);
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side * (0.25 + 0.75 * f), 1);
      ctx.fillStyle = b.c[0];
      ctx.beginPath(); ctx.ellipse(10, -8, 13, 10, -0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = b.c[1];
      ctx.beginPath(); ctx.ellipse(8, 7, 8, 7, 0.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#3e2723';
    ctx.beginPath(); ctx.ellipse(0, 0, 2.5, 11, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawSplats() {
  for (const s of G.splats) {
    const a = Math.min(1, s.life / 1.2) * 0.85;
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 44 * s.s, 12 * s.s, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const ang = s.seed + i * 1.1, d = 50 + ((s.seed * (i + 3)) % 25);
      ctx.beginPath(); ctx.ellipse(s.x + Math.cos(ang) * d * s.s, s.y + Math.sin(ang) * 9, 7, 4, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(s.x - 12, s.y - 3, 14, 4, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShadows() {
  ctx.fillStyle = 'rgba(20,60,10,0.25)';
  for (const it of G.items) {
    if (it.type === 'bee' || it.state === 'grow') continue;
    const h = clamp((W.groundY - it.y) / 700, 0, 1);
    const w = 34 * (1 - h * 0.6);
    ctx.globalAlpha = 1 - h * 0.7;
    ctx.beginPath(); ctx.ellipse(it.x, W.groundY + 16, w, w * 0.28, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawItems(t) {
  for (const it of G.items) {
    if (it.type === 'bee') { drawBee(it, t); continue; }
    if (it.type === 'ball') { drawSprite(art.ball, it.x, it.y, 1, it.rot); continue; }
    let s = 1, rot = it.rot;
    if (it.state === 'grow') {
      s = easeOutBack(Math.min(1, it.t / 0.35));
      rot += Math.sin(it.t * 30) * 0.14 * Math.min(1, it.t / it.growT);
      ctx.strokeStyle = '#5d4027'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(it.x, it.y - 36 * s); ctx.lineTo(it.x + 2, it.y - 85); ctx.stroke();
    }
    if (it.type === 'gold') drawGlint(it.x, it.y, t);
    drawSprite(art.fruit[it.type], it.x, it.y, s, rot);
    if (it.type === 'rotten') drawFlies(it.x, it.y, t);
  }
}

function drawGlint(x, y, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 10, x, y, 90);
  g.addColorStop(0, 'rgba(255,240,150,0.55)'); g.addColorStop(1, 'rgba(255,240,150,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 90, 0, TAU); ctx.fill();
  ctx.translate(x + 26, y - 30);
  ctx.rotate(t * 2);
  star(0, 0, 14 + Math.sin(t * 8) * 4, '#fffde7');
  ctx.restore();
}

function star(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, rr = i % 2 ? r * 0.3 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

function drawFlies(x, y, t) {
  ctx.fillStyle = '#212121';
  for (let i = 0; i < 3; i++) {
    const a = t * (4 + i) + i * 2.1;
    const fx = x + Math.cos(a) * (42 + i * 6), fy = y - 20 + Math.sin(a * 1.3) * 26;
    ctx.beginPath(); ctx.arc(fx, fy, 3.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(fx - 2, fy - 4, 3, 2, 0, 0, TAU); ctx.ellipse(fx + 2, fy - 4, 3, 2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#212121';
  }
}

function drawBee(it, t) {
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.scale(it.dir, 1);
  if (it.hit) ctx.rotate(t * 14);
  const f = Math.abs(Math.sin(t * 48));
  ctx.fillStyle = 'rgba(230,245,255,0.8)'; ctx.strokeStyle = 'rgba(110,140,170,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(-6, -22, 13, 22 * (0.35 + 0.65 * f), -0.4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(8, -20, 11, 17 * (0.35 + 0.65 * f), 0.4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.moveTo(-28, -4); ctx.lineTo(-44, 0); ctx.lineTo(-28, 5); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, 31, 22, 0, 0, TAU); ctx.clip();
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 32);
  g.addColorStop(0, '#fff59d'); g.addColorStop(1, '#ffb300');
  ctx.fillStyle = g; ctx.fillRect(-32, -24, 64, 48);
  ctx.fillStyle = '#2b2b2b';
  for (const sx of [-18, -3, 12]) ctx.fillRect(sx, -24, 8, 48);
  ctx.restore();
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 31, 22, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath(); ctx.arc(30, -3, 14, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(34, -7, 5.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d32f2f';
  ctx.beginPath(); ctx.arc(35.5, -6, 2.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(28, -15); ctx.lineTo(40, -11); ctx.stroke();
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(32, -15); ctx.quadraticCurveTo(36, -30, 44, -30); ctx.stroke();
  ctx.restore();
}

function withBasket(fn) {
  ctx.save();
  ctx.translate(basket.x, basket.y);
  ctx.rotate(basket.tilt);
  const q = Math.sin(basket.squash * Math.PI) * basket.squash;
  ctx.scale(BS * (1 + 0.08 * q), BS * (1 - 0.1 * q));
  fn();
  ctx.restore();
}

const PILE = [[-50, -4, -0.3], [0, -10, 0.2], [48, -4, 0.5], [-25, -22, 0.1], [26, -24, -0.4], [-74, 4, 0.6], [72, 4, -0.2], [0, -34, 0.3], [-48, -32, -0.5]];
function drawBasketBack() {
  withBasket(() => {
    const s = art.basketBack;
    ctx.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
    G.pile.forEach((type, i) => {
      const [px, py, r] = PILE[i];
      const f = art.fruit[type];
      ctx.save(); ctx.translate(px, py); ctx.rotate(r); ctx.scale(0.6, 0.6);
      ctx.drawImage(f.c, -f.ox, -f.oy, f.w, f.h);
      ctx.restore();
    });
  });
}
function drawBasketFront() {
  withBasket(() => {
    const s = art.basketFront;
    ctx.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
  });
}

/* ---- the player's cartoon character ----
   Camera joints are read here (never drawn) and turned into simple actions:
   where to stand, squat, jump, lean, kick, and where the hands should go. */

const SETS = [{ sh: 11, w: 15, ix: 19, an: 27 }, { sh: 12, w: 16, ix: 20, an: 28 }];

function poseFeatures() {
  const lm = body.raw, D = Char.DIM;
  const ok = (i) => lm[i].v > 0.4;
  const msx = (lm[11].x + lm[12].x) / 2, msy = (lm[11].y + lm[12].y) / 2;
  const mhx = (lm[23].x + lm[24].x) / 2, mhy = (lm[23].y + lm[24].y) / 2;
  const torso = Math.hypot(msx - mhx, msy - mhy);
  if (torso > 10) cal.torsoLive += (torso - cal.torsoLive) * 0.1;
  const T = cal.torsoLive;
  const x = W.VW / 2 + ((mhx - cal.cx) / T) * D.torso * (BODY_GAIN[settings.reach] || 3.3);
  const crouch = clamp((mhy - cal.hipY) / (T * 0.55), 0, 1);
  const jump = clamp(((cal.hipY - mhy) / T - 0.08) / 0.3, 0, 1);
  if (crouch < 0.08 && jump === 0) cal.hipY += (mhy - cal.hipY) * 0.004;
  const lean = Math.atan2(msx - mhx, mhy - msy);
  let tilt = 0;
  if (ok(2) && ok(5)) {
    const [a, b] = lm[2].x < lm[5].x ? [lm[2], lm[5]] : [lm[5], lm[2]];
    tilt = Math.atan2(b.y - a.y, b.x - a.x) - lean;
  }
  const scr = lm[11].x <= lm[12].x ? [SETS[0], SETS[1]] : [SETS[1], SETS[0]];
  const K = (D.torso / T) * 1.1;
  const handOff = scr.map((S, i) => {
    if (!ok(S.w)) return { x: (i ? 1 : -1) * 14, y: D.arm * 0.9 };
    const hx = ok(S.ix) ? (lm[S.w].x + lm[S.ix].x) / 2 : lm[S.w].x;
    const hy = ok(S.ix) ? (lm[S.w].y + lm[S.ix].y) / 2 : lm[S.w].y;
    return { x: (hx - lm[S.sh].x) * K, y: (hy - lm[S.sh].y) * K };
  });
  const kick = [0, 0];
  if (ok(27) && ok(28)) {
    for (let i = 0; i < 2; i++) {
      const me = lm[scr[i].an], other = lm[scr[1 - i].an];
      kick[i] = clamp(((other.y - me.y) / T - 0.3) / 0.4, 0, 1) * (1 - jump);
    }
  }
  return { x, crouch, jump, lean, tilt, kick, handOff };
}

function standShoulderY() { const D = Char.DIM; return W.groundY - D.ankleLift - D.leg - D.torso * 0.86; }
function mouseTopY() { return standShoulderY() - Char.DIM.arm * 0.9; }

function mouseFeatures() {
  const D = Char.DIM;
  const crouch = clamp((basket.y - (standShoulderY() + D.arm * 0.75)) / (D.leg * 0.4), 0, 1);
  const lean = clamp((basket.x - (rigSt.init ? rigSt.x : basket.x)) / 320, -0.3, 0.3);
  return { x: basket.x, crouch, jump: 0, lean, tilt: lean * 0.4, kick: [0, 0] };
}

function computeRig(dt) {
  let f = null;
  if (G.input === 'pose' && body.init && body.raw) f = poseFeatures();
  else if (G.input === 'mouse' && basket.show) f = mouseFeatures();
  if (!f) { G.rig = null; return; }
  G.feat = f;
  G.rig = Char.solveBody(f, rigSt, dt, W.groundY);
  Char.armsTo(G.rig, [{ x: basket.x - HANDLE, y: basket.y + 8 }, { x: basket.x + HANDLE, y: basket.y + 8 }]);
}

function faceState(t) {
  const look = G.rig ? (basket.x - G.rig.H.x) / 200 : 0;
  return { t, look, happy: G.happyT > 0, hurt: G.hurtT > 0 };
}

function setCharacter(kind) {
  settings.character = kind;
  saveSettings();
  charParts = Char.buildParts(kind, W.k);
  document.querySelectorAll('.pick-opt').forEach((b) => b.classList.toggle('on', b.dataset.char === kind));
}

function renderPreviews() {
  document.querySelectorAll('.pick-opt').forEach((btn) => {
    const cv = btn.querySelector('canvas');
    const box = cv.getBoundingClientRect();
    if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.height * dpr);
    const g = cv.getContext('2d');
    const sc = cv.height / 450;
    const parts = Char.buildParts(btn.dataset.char, sc);
    g.setTransform(sc, 0, 0, sc, 0, 0);
    const x0 = cv.width / sc / 2;
    const R = Char.solveBody({ x: x0, crouch: 0, jump: 0, lean: 0, tilt: 0.1, kick: [0, 0] }, Char.newRigState(), 1 / 60, 436);
    Char.armsTo(R, [{ x: R.sh[0].x - 28, y: R.sh[0].y + 125 }, { x: R.sh[1].x + 75, y: R.sh[1].y - 95 }]);
    const F = { t: 1, look: 0.3, happy: true, hurt: false };
    Char.drawBody(g, R, parts, F); Char.drawHead(g, R, parts, F); Char.drawArms(g, R, parts);
    Char.drawHands(g, R, parts);
  });
}

function drawLeaves() {
  for (const l of amb.leaves) {
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.scale(l.s, l.s);
    ctx.fillStyle = l.c;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(0, -8, 14, 0); ctx.quadraticCurveTo(0, 8, -14, 0); ctx.fill();
    ctx.restore();
  }
}

function drawParticles() {
  for (const p of G.parts) {
    const a = clamp(p.life / (p.max * 0.6), 0, 1);
    ctx.globalAlpha = a;
    if (p.kind === 'drop') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, TAU); ctx.fill();
    } else if (p.kind === 'star') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      star(0, 0, p.size * a, p.color);
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-p.size / 2, 0); ctx.quadraticCurveTo(0, -p.size / 3, p.size / 2, 0); ctx.quadraticCurveTo(0, p.size / 3, -p.size / 2, 0); ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function drawTexts() {
  for (const t of G.texts) {
    const age = t.max - t.life;
    const pop = age < 0.15 ? easeOutBack(age / 0.15) : 1;
    ctx.globalAlpha = clamp(t.life / 0.35, 0, 1);
    txt(t.text, t.x, t.y, t.size * pop, t.color, t.stroke);
  }
  ctx.globalAlpha = 1;
}

function heart(x, y, s, fill, line) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-24, -6, -14, -26, 0, -14);
  ctx.bezierCurveTo(14, -26, 24, -6, 0, 10);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = line; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-8, -12, 4, 2.6, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawHUD(t) {
  const pl = art.plank;
  ctx.drawImage(pl.c, 24, 18, pl.w, pl.h);
  txt('SCORE', 24 + pl.w / 2, 46, 26, '#fff3d6', '#5e3515');
  txt(String(Math.round(G.shownScore)), 24 + pl.w / 2, 88, 54, '#ffffff', '#5e3515');
  if (G.combo >= 3) {
    const mult = 1 + Math.min(4, Math.floor(G.combo / 5));
    const pulse = 1 + Math.sin(t * 8) * 0.04;
    ctx.save(); ctx.translate(24 + pl.w / 2, 158); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ff7043'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    Art.rr(ctx, -110, -26, 220, 52, 26); ctx.fill(); ctx.stroke();
    txt(`Combo ${G.combo}  x${mult}`, 0, 1, 32, '#fff', '#bf360c');
    ctx.restore();
  }
  // timer
  const cx = W.VW / 2, cy = 84, r = 60;
  const frac = clamp(G.timeLeft / settings.duration, 0, 1);
  const low = G.timeLeft <= 10 && G.mode === 'play';
  const pulse = low ? 1 + Math.max(0, Math.sin(t * 10)) * 0.07 : 1;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(3, 6, r + 8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#5e3515'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = 'rgba(94,53,21,0.15)'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, TAU); ctx.stroke();
  ctx.strokeStyle = low ? '#e53935' : '#ff9800'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, r - 6, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
  txt(String(Math.ceil(G.timeLeft)), 0, 3, 52, low ? '#e53935' : '#5e3515', null);
  ctx.restore();
  // lives
  for (let i = 0; i < 3; i++) {
    const x = W.VW - 66 - i * 78, y = 76;
    const full = i < G.lives;
    const jig = !full && i === G.lives && G.heartHit > 0 ? Math.sin(G.heartHit * 40) * 6 : 0;
    heart(x + jig, y, 2.1, full ? '#ff3d57' : 'rgba(255,255,255,0.35)', full ? '#8e0016' : 'rgba(94,53,21,0.5)');
  }
  txt(settings.name, W.VW - 30, 140, 34, '#fff', '#5e3515', 'right');
}

function drawCountdown() {
  ctx.save();
  if (G.mode === 'countdown') {
    const n = Math.max(1, Math.ceil(G.cd));
    const frac = G.cd - (n - 1);
    const s = 1 + Math.pow(frac, 3) * 0.8;
    ctx.globalAlpha = clamp(frac * 3, 0, 1);
    txt(String(n), W.VW / 2, W.VH * 0.48, 240 * s, '#fff', '#e65100');
    ctx.globalAlpha = 1;
    txt(G.input === 'pose' ? 'Hold your basket ready!' : 'Move the basket with your mouse or finger', W.VW / 2, W.VH * 0.67, 48, '#fff', '#5e3515');
  } else {
    const a = G.goT / 0.8;
    ctx.globalAlpha = clamp(a * 2, 0, 1);
    txt('GO!', W.VW / 2, W.VH * 0.48, 220 * (1 + (1 - a) * 0.5), '#ffeb3b', '#d84315');
  }
  ctx.restore();
}

function drawPaused(t) {
  ctx.fillStyle = 'rgba(20,40,10,0.45)';
  ctx.fillRect(0, 0, W.VW, W.VH);
  const b = 1 + Math.sin(t * 4) * 0.03;
  ctx.save(); ctx.translate(W.VW / 2, W.VH / 2); ctx.scale(b, b);
  txt("Can't see you!", 0, -40, 110, '#fff', '#d84315');
  txt('Step back into view to continue', 0, 60, 52, '#fff3d6', '#5e3515');
  ctx.restore();
}

function drawGestureRing() {
  const p = clamp(G.gesture, 0, 1);
  if (!G.rig) return;
  const hd = G.rig.headC;
  const x = hd.x, y = Math.max(140, hd.y - 220);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.arc(x, y, 60, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.arc(x, y, 60, -Math.PI / 2, -Math.PI / 2 + TAU * p); ctx.stroke();
  txt('Hold!', x, y + 2, 38, '#fff', '#e65100');
  ctx.restore();
}

/* ---------------- DOM screens ---------------- */

function showScreen(id) {
  for (const s of ['menu', 'setup', 'over']) $(s).classList.toggle('hidden', s !== id);
}

let lastStatus = '';
function updateSetupStatus() {
  let title, hint, good = false;
  if (!tracker || !tracker.stream) { title = 'Starting camera…'; hint = ''; }
  else if (!body.seen) { title = 'Looking for you…'; hint = 'Stand 2 to 3 metres in front of the phone'; }
  else {
    const lm = body.raw;
    const upper = [0, 11, 12, 23, 24].every((i) => lm[i].v > 0.6);
    const feet = lm[27].v > 0.5 && lm[28].v > 0.5;
    if (!upper) { title = 'Almost there…'; hint = 'Show your head, shoulders and hips to the camera'; }
    else if (!feet) { title = 'Step back a little'; hint = 'Feet should be visible for kicks. Or raise both hands to start anyway.'; good = true; }
    else { title = 'We can see you!'; hint = 'Raise BOTH hands above your head to start'; good = true; }
  }
  const key = title + hint;
  if (key !== lastStatus) {
    lastStatus = key;
    $('setupTitle').textContent = title;
    $('setupHint').textContent = hint;
    $('setup').classList.toggle('good', good);
  }
  drawPreviewOverlay($('previewOverlay'));
}

// Is the player fully inside the camera frame? Used by the in-game corner view.
function frameStatus() {
  if (!tracker || !tracker.stream) return { level: 'bad', msg: 'Camera off' };
  if (!body.seen || !body.raw || nowS - body.lastSeen > 0.4) return { level: 'bad', msg: "Can't see you!" };
  const lm = body.raw, { w, h } = tracker.size;
  if (![0, 11, 12, 23, 24].every((i) => lm[i].v > 0.5)) return { level: 'bad', msg: 'Show your whole body' };
  const mx = w * 0.04;
  const nearSide = [0, 11, 12, 15, 16, 23, 24].some((i) => lm[i].v > 0.4 && (lm[i].x < mx || lm[i].x > w - mx));
  if (nearSide) return { level: 'warn', msg: 'Move to the middle' };
  const topOut = lm[0].y < h * 0.04 || (lm[15].v > 0.4 && lm[15].y < 0) || (lm[16].v > 0.4 && lm[16].y < 0);
  const feetOut = lm[27].v < 0.5 || lm[28].v < 0.5 || lm[27].y > h * 0.98 || lm[28].y > h * 0.98;
  if (topOut || feetOut) return { level: 'warn', msg: 'Step back a little' };
  return { level: 'ok', msg: 'In view' };
}

let camCornerKey = '';
function updateCamCorner() {
  const el = $('camCorner');
  const show = G.input === 'pose' && G.mode !== 'menu' && G.mode !== 'setup' && !!(tracker && tracker.stream);
  const st = show ? frameStatus() : null;
  const key = show ? `${st.level}|${st.msg}|${settings.camView}` : 'off';
  if (key !== camCornerKey) {
    camCornerKey = key;
    el.classList.toggle('hidden', !show);
    if (show) {
      el.classList.toggle('collapsed', !settings.camView);
      el.classList.toggle('warn', st.level === 'warn');
      el.classList.toggle('bad', st.level === 'bad');
      $('camMsg').textContent = settings.camView ? st.msg : `${st.msg} · show camera`;
    }
  }
  if (show && settings.camView) drawPreviewOverlay($('cornerOverlay'));
}

function toggleCamView() {
  settings.camView = !settings.camView;
  $('optCamView').checked = settings.camView;
  saveSettings();
}

function drawPreviewOverlay(c) {
  const box = c.getBoundingClientRect();
  if (!box.width) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (!body.seen || !body.raw || !tracker) return;
  const { w: vw, h: vh } = tracker.size;
  const sx = w / vw, sy = h / vh, lm = body.raw;
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  g.lineWidth = 3 * dpr; g.strokeStyle = '#ffeb3b'; g.lineCap = 'round';
  g.beginPath();
  for (const [a, b] of BONES) if (lm[a].v > 0.4 && lm[b].v > 0.4) { g.moveTo(lm[a].x * sx, lm[a].y * sy); g.lineTo(lm[b].x * sx, lm[b].y * sy); }
  g.stroke();
  g.fillStyle = '#ff5722';
  for (const i of [0, 15, 16, 27, 28]) if (lm[i].v > 0.4) { g.beginPath(); g.arc(lm[i].x * sx, lm[i].y * sy, 5 * dpr, 0, TAU); g.fill(); }
}

function showLoading(msg) { $('loading').classList.add('show'); $('loadingMsg').textContent = msg; }
function hideLoading() { $('loading').classList.remove('show'); }
function showError(msg) { $('menuError').textContent = msg; $('menuError').classList.add('show'); }

function prepAudioAndScreen() {
  sfx.init();
  sfx.setMusic(settings.music);
  if (isTouch && !document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}))
      .catch(() => {});
  }
  if ('wakeLock' in navigator) navigator.wakeLock.request('screen').catch(() => {});
}

async function startCameraMode() {
  $('menuError').classList.remove('show');
  settings.name = $('name').value.trim().slice(0, 16) || 'Player 1';
  saveSettings();
  prepAudioAndScreen();
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showError('The camera only works on a secure page (https:// or localhost). See README for how to open it on your phone.');
    return;
  }
  showLoading('Loading the body tracker…');
  try {
    if (!tracker) { const mod = await import('./pose.js'); tracker = new mod.PoseTracker(video); }
    await tracker.load(settings.model);
    tracker.mirror = settings.mirror;
    showLoading('Starting the camera…');
    await tracker.startCamera(settings.facing);
  } catch (e) {
    hideLoading();
    console.error(e);
    const name = e && e.name;
    showError(name === 'NotAllowedError' ? 'Camera permission was blocked. Allow camera access for this site and try again.'
      : name === 'NotFoundError' ? 'No camera found on this device.'
      : `Could not start: ${e && e.message ? e.message : e}`);
    return;
  }
  hideLoading();
  const pv = $('preview');
  pv.srcObject = tracker.stream;
  pv.play().catch(() => {});
  pv.style.transform = settings.mirror ? 'scaleX(-1)' : 'none';
  const cv = $('cornerVideo');
  cv.srcObject = tracker.stream;
  cv.play().catch(() => {});
  cv.style.transform = pv.style.transform;
  const { w, h } = tracker.size;
  $('previewWrap').style.aspectRatio = `${w} / ${h}`;
  rigSt.init = false;
  G.input = 'pose';
  cal.ok = false; cal.frozen = false; body.init = false; body.lastSeen = -10;
  basket.show = true;
  basket.x = basket.tx = W.VW / 2; basket.y = basket.ty = W.VH * 0.6;
  G.mode = 'setup';
  lastStatus = '';
  showScreen('setup');
}

function startMouseMode() {
  $('menuError').classList.remove('show');
  settings.name = $('name').value.trim().slice(0, 16) || 'Player 1';
  saveSettings();
  prepAudioAndScreen();
  rigSt.init = false;
  G.input = 'mouse';
  basket.x = basket.tx = W.VW / 2; basket.y = basket.ty = W.VH * 0.65;
  beginCountdown();
}

function bindSetting(id, key, parse = (v) => v) {
  const el = $(id);
  if (el.type === 'checkbox') { el.checked = !!settings[key]; el.addEventListener('change', () => { settings[key] = el.checked; saveSettings(); onSettingChange(key); }); }
  else { el.value = String(settings[key]); el.addEventListener('change', () => { settings[key] = parse(el.value); saveSettings(); onSettingChange(key); }); }
}
function onSettingChange(key) {
  if (key === 'music') sfx.setMusic(settings.music);
  if (key === 'mirror' && tracker) { tracker.mirror = settings.mirror; tracker.resetFilters(); }
  if (key === 'mirror') { const t = settings.mirror ? 'scaleX(-1)' : 'none'; $('preview').style.transform = t; $('cornerVideo').style.transform = t; }
}

function initUI() {
  $('name').value = settings.name;
  bindSetting('optCamera', 'facing');
  bindSetting('optMirror', 'mirror');
  bindSetting('optDuration', 'duration', Number);
  bindSetting('optDifficulty', 'difficulty');
  bindSetting('optReach', 'reach');
  bindSetting('optMusic', 'music');
  bindSetting('optCamView', 'camView');
  $('camToggle').addEventListener('click', toggleCamView);
  bindSetting('optModel', 'model');
  document.querySelectorAll('.pick-opt').forEach((b) => b.addEventListener('click', () => setCharacter(b.dataset.char)));
  setCharacter(settings.character in Char.LOOKS ? settings.character : 'boy');
  renderPreviews();
  $('btnCam').addEventListener('click', startCameraMode);
  $('btnMouse').addEventListener('click', startMouseMode);
  $('btnSetupStart').addEventListener('click', () => beginCountdown());
  $('btnSetupBack').addEventListener('click', toMenu);
  $('btnAgain').addEventListener('click', playAgain);
  $('btnMenu').addEventListener('click', toMenu);
  $('btnFull').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  });
  renderBoard($('boardMenu'), -1);

  const setPointer = (e) => {
    if (G.input !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    basket.tx = ((e.clientX - rect.left) / rect.width) * W.VW;
    basket.ty = ((e.clientY - rect.top) / rect.height) * W.VH;
  };
  canvas.addEventListener('pointermove', setPointer);
  canvas.addEventListener('pointerdown', setPointer);

  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (G.mode === 'setup') beginCountdown();
      else if (G.mode === 'over') playAgain();
      else if (G.mode === 'menu') startMouseMode();
      e.preventDefault();
    }
    if (e.key === 'Escape' && G.mode !== 'menu') toMenu();
    if (e.key === 'c' || e.key === 'C') toggleCamView();
    if (e.key === 'm' || e.key === 'M') { settings.music = !settings.music; $('optMusic').checked = settings.music; saveSettings(); sfx.setMusic(settings.music); }
  });
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && 'wakeLock' in navigator && G.mode !== 'menu') navigator.wakeLock.request('screen').catch(() => {}); });
}

/* ---------------- main loop ---------------- */

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (window.__mango && window.__mango.freeze) { last = now; return; }
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  nowS = now / 1000;
  if (G.input === 'pose') pollPose(now);
  update(dt);
  render(nowS);
}

async function boot() {
  try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch { /* fonts optional */ }
  resize();
  initUI();
  showScreen('menu');
  requestAnimationFrame(frame);
  // debug hook for testing in a browser without a camera
  window.__mango = {
    G, basket, settings, body,
    step(seconds, fps = 60) {
      for (let i = 0; i < seconds * fps; i++) { nowS += 1 / fps; update(1 / fps); }
      render(nowS);
    },
    // stand-in tracker so camera-only UI can be tested without a camera
    fakeTracker(t) { tracker = t; },
    // feed synthetic landmarks (video px) to test the character without a camera
    fakePose(lm) {
      G.input = 'pose';
      basket.show = true;
      body.seen = true; body.lastSeen = nowS; body.raw = lm;
      if (!cal.frozen) calibrate(lm, false);
      for (let i = 0; i < 33; i++) { mapPt(lm[i], body.tgt[i]); body.vis[i] = lm[i].v; }
      if (!body.init) for (let i = 0; i < 33; i++) Object.assign(body.disp[i], body.tgt[i]);
      body.init = true;
    },
  };
}
boot();
