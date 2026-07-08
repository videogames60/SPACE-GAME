// ============================================================
//  JUICE — game feel: screen shake, hit-stop, sound, muzzle
//  flash, damage vignette, low-HP heartbeat.
//
//  ✏️ ALL TUNING LIVES IN THE `JUICE` OBJECT BELOW.
//  Every feature has an `enabled` flag — flip any of them off if
//  it doesn't feel right. Numbers are safe to fiddle with.
// ============================================================

const JUICE = {
  shake: {
    enabled: true,
    shoot: 0,          // shake per shot — off (set >0 to bring it back)
    kill: 2.0,         // enemy killed
    dash: 1.4,         // small kick when you dash
    bossKill: 8.0,     // boss killed
    playerHit: 4.0,    // you take damage
    death: 10.0,       // you die
    decay: 8,          // how fast shake settles (higher = snappier)
    max: 12,           // hard cap so stacked kills can't go nauseating
  },

  hitstop: {
    enabled: true,     // ← set false to remove hit-stop entirely
    kill: 0.12,        // seconds frozen on an enemy kill
    bossKill: 0.28,    // boss kill — a real dramatic pause
    playerHit: 0.18,   // taking a hit
    // Note: hit-stop stacks are capped, rapid multikills won't chain-freeze.
    maxPending: 0.35,
  },

  audio: {
    enabled: true,
    masterVolume: 0.5,   // 0..1 overall loudness
    maxVoices: 8,        // hard cap on simultaneous synth voices
    shootCooldown: 0.045,// min seconds between shot sounds (kills machine-gun mush)
    killCooldown: 0.05,
    pitchJitter: 0.13,   // ±13% random pitch so repeats don't sound robotic
  },

  muzzleFlash: {
    enabled: true,
    duration: 0.05,      // seconds the flash quad lives
    size: 7,             // world px
  },

  vignette: {
    enabled: true,
    hitDuration: 0.45,   // seconds the red edge flash lasts after a hit
    hitStrength: 0.55,   // peak alpha of the hit flash
    lowHpStrength: 0.22, // max alpha of the persistent low-HP pulse (subtle!)
  },

  heartbeat: {
    enabled: true,
    hpThreshold: 2,      // heartbeat starts at or below this HP
    volume: 0.07,        // deliberately quiet — it's tension, not a metronome
    interval: 1.1,       // seconds between beats (speeds up slightly at 1 HP)
  },
};

// ============================================================
//  SCREEN SHAKE
// ============================================================
let shakeMag = 0;
let shakeOffX = 0, shakeOffY = 0;

function addShake(mag) {
  if (!JUICE.shake.enabled) return;
  shakeMag = Math.min(JUICE.shake.max, shakeMag + mag);
}

// ============================================================
//  HIT-STOP
// ============================================================
let hitStopTimer = 0;

function hitStop(sec) {
  if (!JUICE.hitstop.enabled) return;
  hitStopTimer = Math.min(JUICE.hitstop.maxPending, hitStopTimer + sec);
}

// Called by the main loop: returns the dt the game should actually use.
// Real dt keeps ticking juice timers so shake/audio never freeze with it.
function applyHitStop(dt) {
  if (hitStopTimer > 0) {
    hitStopTimer -= dt;
    return 0;
  }
  return dt;
}

// ============================================================
//  AUDIO — tiny Web Audio synth, no asset files.
//  Voice-limited + per-sound cooldowns so 20 enemies can never
//  turn it into a wall of noise (enemy shots have no sound at all;
//  only player-facing events do).
// ============================================================
let audioCtx = null;
let masterGain = null;
let activeVoices = 0;
const sfxLast = {};   // name -> last play time (for cooldowns)

function initAudio() {
  if (audioCtx || !JUICE.audio.enabled) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = JUICE.audio.masterVolume;
    masterGain.connect(audioCtx.destination);
  } catch (err) { audioCtx = null; }
}
// Browsers require a user gesture before audio can start.
window.addEventListener('pointerdown', initAudio, { once: false });
window.addEventListener('keydown', initAudio, { once: false });

function canPlay(name, cooldown) {
  if (!audioCtx || !JUICE.audio.enabled) return false;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  if (activeVoices >= JUICE.audio.maxVoices) return false;
  const now = audioCtx.currentTime;
  if (cooldown && sfxLast[name] && now - sfxLast[name] < cooldown) return false;
  sfxLast[name] = now;
  return true;
}

function jitter() {
  return 1 + (Math.random() * 2 - 1) * JUICE.audio.pitchJitter;
}

// One synth voice: oscillator sweeping freq0→freq1 with a quick envelope.
function voice({ type = 'square', freq0 = 440, freq1 = 220, dur = 0.1,
                 gain = 0.15, attack = 0.002 }) {
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq0), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(masterGain);
  activeVoices++;
  osc.onended = () => { activeVoices--; };
  osc.start(t); osc.stop(t + dur + 0.02);
}

// Short filtered-noise burst (impacts, whooshes).
function noiseBurst({ dur = 0.15, gain = 0.12, freq = 1200, q = 1 }) {
  const t = audioCtx.currentTime;
  const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const filt = audioCtx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.value = freq; filt.Q.value = q;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filt); filt.connect(g); g.connect(masterGain);
  activeVoices++;
  src.onended = () => { activeVoices--; };
  src.start(t);
}

// --- The actual sound effects ---
function sfxShoot() {
  if (!canPlay('shoot', JUICE.audio.shootCooldown)) return;
  const j = jitter();
  voice({ type: 'square', freq0: 880 * j, freq1: 220 * j, dur: 0.07, gain: 0.10 });
}

function sfxKill(isBoss) {
  if (isBoss) {
    if (!canPlay('bossKill', 0.1)) return;
    voice({ type: 'sawtooth', freq0: 320, freq1: 40, dur: 0.6, gain: 0.22 });
    noiseBurst({ dur: 0.5, gain: 0.18, freq: 500, q: 0.7 });
    return;
  }
  if (!canPlay('kill', JUICE.audio.killCooldown)) return;
  const j = jitter();
  voice({ type: 'square', freq0: 420 * j, freq1: 70 * j, dur: 0.16, gain: 0.13 });
  noiseBurst({ dur: 0.12, gain: 0.07, freq: 1800 * j, q: 0.8 });
}

function sfxPlayerHit() {
  if (!canPlay('playerHit', 0.1)) return;
  voice({ type: 'sawtooth', freq0: 170, freq1: 55, dur: 0.22, gain: 0.2 });
  noiseBurst({ dur: 0.18, gain: 0.1, freq: 350, q: 0.6 });
}

function sfxDash() {
  if (!canPlay('dash', 0.15)) return;
  noiseBurst({ dur: 0.16, gain: 0.09, freq: 2200 * jitter(), q: 0.5 });
}

function sfxDeath() {
  if (!canPlay('death', 0.5)) return;
  voice({ type: 'sawtooth', freq0: 280, freq1: 30, dur: 1.0, gain: 0.25 });
  noiseBurst({ dur: 0.8, gain: 0.15, freq: 300, q: 0.5 });
}

function sfxHeartbeat(strong) {
  if (!audioCtx || !JUICE.audio.enabled) return;
  if (activeVoices >= JUICE.audio.maxVoices) return;
  // Classic lub-dub: two low sine thumps.
  const v = JUICE.heartbeat.volume * (strong ? 1.2 : 1);
  voice({ type: 'sine', freq0: 65, freq1: 40, dur: 0.1, gain: v });
  setTimeout(() => {
    if (audioCtx) voice({ type: 'sine', freq0: 55, freq1: 35, dur: 0.09, gain: v * 0.7 });
  }, 140);
}

// ============================================================
//  MUZZLE FLASH (world coords, drawn inside the camera transform)
// ============================================================
const muzzleFlashes = [];

function addMuzzleFlash(x, y, angle) {
  if (!JUICE.muzzleFlash.enabled) return;
  muzzleFlashes.push({ x, y, angle, life: JUICE.muzzleFlash.duration });
}

function drawMuzzleFlashes() {
  for (const f of muzzleFlashes) {
    const a = f.life / JUICE.muzzleFlash.duration;
    const s = JUICE.muzzleFlash.size * (0.6 + a * 0.4);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, -1.5, s, 3);            // hot core
    ctx.globalAlpha = a * 0.6;
    ctx.fillStyle = '#ffcc66';
    ctx.fillRect(-1, -3, s * 1.4, 6);       // warm glow
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ============================================================
//  DAMAGE VIGNETTE + LOW-HP PULSE (screen coords, drawn over HUD)
// ============================================================
let vignetteTimer = 0;

function triggerHitVignette() {
  if (!JUICE.vignette.enabled) return;
  vignetteTimer = JUICE.vignette.hitDuration;
}

function drawVignette() {
  if (!JUICE.vignette.enabled) return;
  const inGame = roomState === 'combat' || roomState === 'cleared' || roomState === 'reward';
  let alpha = 0;
  // Hit flash
  if (vignetteTimer > 0) {
    alpha = JUICE.vignette.hitStrength * (vignetteTimer / JUICE.vignette.hitDuration);
  }
  // Low-HP pulse (only while actually playing)
  if (inGame && ship.hp > 0 && ship.hp <= JUICE.heartbeat.hpThreshold) {
    const pulse = 0.5 + Math.sin(performance.now() / 350) * 0.5;
    alpha = Math.max(alpha, JUICE.vignette.lowHpStrength * (0.4 + pulse * 0.6));
  }
  if (alpha <= 0.01) return;

  const w = canvas.width, h = canvas.height;
  // Inner radius = where the red starts fading IN from; bigger number =
  // thinner border hugging the screen edges. (Was 0.38 — reached too far in.)
  const grad = ctx.createRadialGradient(
    w / 2, h / 2, Math.min(w, h) * 0.55,
    w / 2, h / 2, Math.max(w, h) * 0.78
  );
  grad.addColorStop(0, 'rgba(255,40,70,0)');
  grad.addColorStop(1, `rgba(255,40,70,${alpha.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

// ============================================================
//  EVENT ENTRY POINTS — call these from game code
// ============================================================
function juiceShoot(x, y, angle) {
  addShake(JUICE.shake.shoot);
  addMuzzleFlash(x, y, angle);
  sfxShoot();
}

function juiceKill(e) {
  const boss = !!e.isBoss;
  addShake(boss ? JUICE.shake.bossKill : JUICE.shake.kill);
  hitStop(boss ? JUICE.hitstop.bossKill : JUICE.hitstop.kill);
  sfxKill(boss);
}

function juicePlayerHit() {
  addShake(JUICE.shake.playerHit);
  hitStop(JUICE.hitstop.playerHit);
  triggerHitVignette();
  sfxPlayerHit();
}

function juicePlayerDeath() {
  addShake(JUICE.shake.death);
  sfxDeath();
}

function juiceDash() {
  addShake(JUICE.shake.dash);
  sfxDash();
}

// ============================================================
//  PER-FRAME UPDATE — runs on REAL dt (never hit-stopped),
//  so shake decays and heartbeats keep time during freezes.
// ============================================================
let heartbeatTimer = 0;

function updateJuice(realDt) {
  // Shake: random offset each frame, magnitude decays exponentially.
  if (shakeMag > 0.05) {
    shakeOffX = (Math.random() * 2 - 1) * shakeMag;
    shakeOffY = (Math.random() * 2 - 1) * shakeMag;
    shakeMag *= Math.pow(0.001, realDt * JUICE.shake.decay / 8);
    shakeMag -= JUICE.shake.decay * realDt * 0.5;
    if (shakeMag < 0) shakeMag = 0;
  } else {
    shakeMag = 0; shakeOffX = 0; shakeOffY = 0;
  }

  // Muzzle flashes
  for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
    muzzleFlashes[i].life -= realDt;
    if (muzzleFlashes[i].life <= 0) muzzleFlashes.splice(i, 1);
  }

  // Vignette
  if (vignetteTimer > 0) vignetteTimer -= realDt;

  // Heartbeat: only while playing, HP low, not paused.
  const playing = (roomState === 'combat' || roomState === 'cleared') && !paused;
  if (JUICE.heartbeat.enabled && playing &&
      ship.hp > 0 && ship.hp <= JUICE.heartbeat.hpThreshold) {
    heartbeatTimer -= realDt;
    if (heartbeatTimer <= 0) {
      const desperate = ship.hp <= 1;
      sfxHeartbeat(desperate);
      heartbeatTimer = JUICE.heartbeat.interval * (desperate ? 0.8 : 1);
    }
  } else {
    heartbeatTimer = 0;   // first beat fires immediately when HP drops low
  }
}
