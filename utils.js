// ============================================================
//  UTILS — math helpers, collision, particles
// ============================================================

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI)  d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function randRange(lo, hi) {
  return lo + Math.random() * (hi - lo);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Return a new array with the elements shuffled (Fisher-Yates, unbiased).
 *  Does not mutate the input. */
function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --- Collision ---

function rectContains(rx, ry, rw, rh, px, py) {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

function circleRect(cx, cy, cr, rx, ry, rw, rh) {
  const nearX = Math.max(rx, Math.min(cx, rx + rw));
  const nearY = Math.max(ry, Math.min(cy, ry + rh));
  return Math.hypot(cx - nearX, cy - nearY) < cr;
}

function pointInWall(px, py) {
  return (px < WALL_T || px > currentRoom.w - WALL_T ||
          py < WALL_T || py > currentRoom.h - WALL_T);
}

function pointInObstacle(px, py) {
  for (const o of currentRoom.obstacles) {
    if (rectContains(o.x, o.y, o.w, o.h, px, py)) return true;
  }
  return false;
}

// --- Particles ---

function spawnParticles(x, y, count, color, speed, life) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (0.5 + Math.random() * 0.5),
      maxLife: life, color, size: 1 + Math.random() * 2,
    });
  }
}

// Particles arranged ON a circle's edge — reads as a blast-radius shockwave.
function spawnRingParticles(x, y, radius, count, color, life) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    particles.push({
      x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius,
      vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
      life: life, maxLife: life, color, size: 2,
    });
  }
}

function spawnDirectionalParticles(x, y, angle, spread, count, color, speed, life) {
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const s = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (0.5 + Math.random() * 0.5),
      maxLife: life, color, size: 1 + Math.random() * 1.5,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.95;
    p.vy *= 0.95;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// --- Upgrade hooks -------------------------------------------
// Cards subscribe functions to named events; the game fires them with ONE
// event object containing the LIVE things involved. Cards may modify those
// objects directly (e.g. ev.bullet.explodeRadius = 30). Hooks run in the
// order cards were picked up, each seeing the previous card's changes.
function addHook(name, fn) {
  (ship.hooks[name] = ship.hooks[name] || []).push(fn);
}
function fireHook(name, ev) {
  const list = ship.hooks[name];
  if (!list) return;
  for (const fn of list) fn(ev);
}

// --- Persistence (localStorage; degrades gracefully if blocked) ----------
function loadSave() {
  try { return JSON.parse(localStorage.getItem('voidDrifterSave')) || {}; }
  catch (err) { return {}; }
}
function writeSave(d) {
  try { localStorage.setItem('voidDrifterSave', JSON.stringify(d)); }
  catch (err) { /* private mode / blocked storage: play on without saves */ }
}
let saveData = loadSave();          // { bestFloor, runs }
let runStats = { kills: 0, cards: [], newBest: false };
