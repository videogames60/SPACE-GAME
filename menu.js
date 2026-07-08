// ============================================================
//  MENU — main menu screens (encyclopedia, settings) and the
//  death-screen buttons. Loaded after renderer.js so the enemy
//  draw functions exist, and before game.js which calls into it.
// ============================================================

// Which main-menu screen is showing: 'main' | 'encyclopedia' | 'settings'
let menuScreen = 'main';
let encycloScroll = 0;   // encyclopedia scroll offset (px)

// Buttons are rebuilt every frame by the draw functions, then the click
// handler hit-tests against them. {x, y, w, h, label, action}
let menuButtons = [];
let deathButtons = [];

// ============================================================
//  ENCYCLOPEDIA DATA
//  ✏️ EDIT THE DESCRIPTIONS HERE — each entry is { type, name, desc }.
//  `type` must match a key in ENEMY_DEFS (enemies.js) so the real
//  in-game sprite can be drawn next to the text. Bosses are listed
//  separately below and use their bar color as an icon.
// ============================================================
const ENCYCLOPEDIA_ENEMIES = [
  { type: 'drone',       name: 'DRONE',
    desc: 'Fast, fragile chaser. Beelines straight at you and deals contact damage. Harmless alone, deadly in swarms.' },
  { type: 'mediumdrone', name: 'MEDIUM DRONE',
    desc: 'A heftier drone. Same relentless chase, but tougher and hits harder on contact.' },
  { type: 'turret',      name: 'TURRET',
    desc: 'Stationary gun. Tracks you and fires single shots at a steady rate. Easy to dodge — until three of them cross streams.' },
  { type: 'heavy',       name: 'HEAVY',
    desc: 'Slow armored gunner. Lumbers toward you, parks at mid range, and fires heavy shots. Bulky enough to soak a lot of fire.' },
  { type: 'dasher',      name: 'DASHER',
    desc: 'Orbits at a distance, then telegraphs and charges straight through your position. Sidestep the charge and punish the recovery.' },
  { type: 'sniper',      name: 'SNIPER',
    desc: 'Charges up, then fires a very fast shot that ricochets off walls. Watch the charge glow and break line of sight.' },
  { type: 'missile',     name: 'MISSILE LAUNCHER',
    desc: 'Slow drifter that fires homing missiles. Missiles turn slowly — a sharp dash or tight turn shakes them off.' },
  { type: 'bombard',     name: 'BOMBARD',
    desc: 'Stationary mortar. Lobs one big, slow, fat shot at a time. Heavy hit if it lands, but easy to see coming.' },
  { type: 'lancer',      name: 'LANCER',
    desc: 'Stationary beam turret. Its lance tracks you faintly, then FREEZES and brightens — that\u2019s your cue to move before it fires along the locked line.' },
  { type: 'deadeye',     name: 'DEADEYE',
    desc: 'Kiting marksman that leads its shots, aiming where you\u2019re GOING. Change direction as it fires; flying in a straight line gets you hit.' },
  { type: 'oiler',       name: 'OILER',
    desc: 'Lobs globs that burst into slippery oil slicks. On oil your thrust and brakes die — but dashing still works.' },
];

// Bosses (drawn as a colored badge — their full sprites need live state).
// ✏️ EDIT BOSS DESCRIPTIONS HERE.
const ENCYCLOPEDIA_BOSSES = [
  { key: 'artillery', name: 'SENTINEL',   color: '#ff6633',
    desc: 'The original. Wanders the arena firing bullet bursts, and spawns adds. Phase 2: faster, angrier, more bullets.' },
  { key: 'sword',     name: 'THE BULL',     color: '#ffcc44',
    desc: 'Burst-dashes at you and swings a huge blade. The windup arc shows the sweep — dash through or past it. Phase 2 at half HP: faster everything.' },
  { key: 'warden',    name: 'WARDEN',     color: '#66ccff',
    desc: 'Frontal shield + greatsword juggernaut. The shield blocks your bullets and tracks slowly — circle behind him, or bait a swing (his shield locks mid-attack). Rear hits deal bonus damage.' },
  { key: 'twins',     name: 'TWIN ACES',  color: '#ff5544',
    desc: 'Two player-like ships sharing one HP pool. They fly, dash and shoot like you do — damage either one, the pool is shared.' },
];

// ============================================================
//  SHARED BUTTON HELPERS
// ============================================================
function drawButton(list, x, y, w, h, label, action, color) {
  const hover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
  ctx.fillStyle = hover ? 'rgba(68,170,255,0.18)' : 'rgba(255,255,255,0.05)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = hover ? (color || '#44aaff') : '#3a4a5a';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = hover ? '#ffffff' : (color || '#ccddee');
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 4);
  list.push({ x, y, w, h, label, action });
}

function hitButtons(list, mx, my) {
  for (const b of list) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      b.action();
      return true;
    }
  }
  return false;
}

function goToMenu() {
  roomState = 'menu';
  menuScreen = 'main';
  encycloScroll = 0;
}

// ============================================================
//  MAIN MENU SCREENS
// ============================================================
function drawMainMenuScreen() {
  const cx = canvas.width / 2, cy = canvas.height / 2;
  const t = performance.now() / 1000;
  ctx.textAlign = 'center';

  // --- Title block ---
  ctx.fillStyle = '#44aaff'; ctx.font = 'bold 34px monospace';
  ctx.fillText('VOID DRIFTER', cx, cy - 128);
  ctx.fillStyle = '#33aaaa'; ctx.font = '11px monospace';
  ctx.fillText('descend · upgrade · survive', cx, cy - 106);

  // --- Stats strip: both modes' bests, shared run count ---
  const best = saveData.bestFloor || 0;
  const bestHC = saveData.bestFloorHC || 0;
  const runs = saveData.runs || 0;
  ctx.font = '11px monospace';
  if (runs > 0) {
    ctx.fillStyle = '#556677';
    ctx.fillText(`BEST ${best}`, cx - 90, cy - 78);
    ctx.fillStyle = '#884455';
    ctx.fillText(`HC BEST ${bestHC}`, cx, cy - 78);
    ctx.fillStyle = '#556677';
    ctx.fillText(`${runs} RUNS`, cx + 90, cy - 78);
  } else {
    ctx.fillStyle = '#556677';
    ctx.fillText('no runs yet', cx, cy - 78);
  }

  // --- Launch buttons: normal + hardcore side by side ---
  const bw = 240, bh = 36, gap = 12;
  ctx.globalAlpha = 0.85 + Math.sin(t * 3) * 0.15;
  drawButton(menuButtons, cx - bw - 6, cy - 34, bw, bh, 'LAUNCH', () => startRun(), '#44ff88');
  drawButton(menuButtons, cx + 6, cy - 34, bw, bh, '☠ HARDCORE', () => startRun(true), '#ff3355');
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#663344'; ctx.font = '9px monospace';
  ctx.fillText('no upgrades. ever.', cx + 6 + bw / 2, cy + 14);

  // --- Secondary buttons stacked below ---
  drawButton(menuButtons, cx - bw / 2, cy - 34 + (bh + gap) + 14, bw, bh, 'ENCYCLOPEDIA',
    () => { menuScreen = 'encyclopedia'; encycloScroll = 0; });
  drawButton(menuButtons, cx - bw / 2, cy - 34 + (bh + gap) * 2 + 14, bw, bh, 'SETTINGS',
    () => { menuScreen = 'settings'; });

  ctx.fillStyle = '#3a4a5a'; ctx.font = '10px monospace';
  ctx.fillText('W thrust · A/D rotate · mouse aim · click shoot · space dash · esc pause', cx, cy + 130);
  ctx.fillStyle = '#556677'; ctx.font = '10px monospace';
  ctx.globalAlpha = 0.6 + Math.sin(t * 3) * 0.3;
  ctx.fillText('SPACE / ENTER / Ⓐ launches · H launches hardcore', cx, cy + 150);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// --- Encyclopedia: scrollable list of every enemy with its real sprite ---
function drawEncyclopediaScreen() {
  const cx = canvas.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#44aaff'; ctx.font = 'bold 22px monospace';
  ctx.fillText('ENCYCLOPEDIA', cx, 46);
  ctx.fillStyle = '#556677'; ctx.font = '10px monospace';
  ctx.fillText('scroll to browse · ESC to go back', cx, 64);

  const rowH = 74;
  const listX = Math.max(40, cx - 340);
  const listW = Math.min(680, canvas.width - 80);
  const topY = 90;
  const bottomY = canvas.height - 70;

  // Clip so rows scroll cleanly under the header/footer.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, topY, canvas.width, bottomY - topY);
  ctx.clip();

  let y = topY + 10 - encycloScroll;

  // --- Enemies ---
  ctx.textAlign = 'left';
  ctx.fillStyle = '#33aaaa'; ctx.font = 'bold 12px monospace';
  ctx.fillText('— ENEMIES —', listX, y + 8);
  y += 20;

  for (const entry of ENCYCLOPEDIA_ENEMIES) {
    drawEncycloRow(entry, listX, y, listW, rowH);
    y += rowH;
  }

  // --- Bosses ---
  y += 14;
  ctx.fillStyle = '#ff6633'; ctx.font = 'bold 12px monospace';
  ctx.fillText('— BOSSES —', listX, y + 8);
  y += 20;

  for (const b of ENCYCLOPEDIA_BOSSES) {
    drawBossRow(b, listX, y, listW, rowH);
    y += rowH;
  }

  ctx.restore();

  // Clamp scroll to content height.
  const contentH = 30 + ENCYCLOPEDIA_ENEMIES.length * rowH + 34 + ENCYCLOPEDIA_BOSSES.length * rowH;
  const maxScroll = Math.max(0, contentH - (bottomY - topY));
  encycloScroll = clamp(encycloScroll, 0, maxScroll);

  // Back button
  menuButtons.length = 0;
  drawButton(menuButtons, cx - 90, canvas.height - 54, 180, 32, 'BACK', () => { menuScreen = 'main'; });
  ctx.textAlign = 'left';
}

function drawEncycloRow(entry, x, y, w, h) {
  const def = ENEMY_DEFS[entry.type];
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(x, y, w, h - 8);
  ctx.strokeStyle = '#2a3a4a';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 9);

  // Sprite preview: fake enemy with the init() fields the draw fn expects.
  if (def && def.draw) {
    const fake = {
      x: 0, y: 0, size: def.size, angle: -0.4, flashTimer: 0,
      ...(def.init ? def.init() : {}),
    };
    ctx.save();
    ctx.translate(x + 36, y + (h - 8) / 2);
    ctx.scale(2.2, 2.2);
    try { def.draw(ctx, fake, false); } catch (err) { /* preview only — never crash the menu */ }
    ctx.restore();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ccddee'; ctx.font = 'bold 12px monospace';
  ctx.fillText(entry.name, x + 76, y + 20);
  ctx.fillStyle = '#7a8a9a'; ctx.font = '11px monospace';
  wrapText(entry.desc, x + 76, y + 36, w - 90, 14);
}

function drawBossRow(b, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(x, y, w, h - 8);
  ctx.strokeStyle = '#2a3a4a';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 9);

  // Badge icon in the boss's bar color.
  const bx = x + 36, by = y + (h - 8) / 2;
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(bx, by, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#08080f';
  ctx.beginPath();
  ctx.arc(bx, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(bx, by, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = b.color; ctx.font = 'bold 12px monospace';
  ctx.fillText(b.name, x + 76, y + 20);
  ctx.fillStyle = '#7a8a9a'; ctx.font = '11px monospace';
  wrapText(b.desc, x + 76, y + 36, w - 90, 14);
}

// Simple canvas word-wrap (max 2 lines-ish; keeps going if needed).
function wrapText(text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      y += lineH;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

// --- Settings: placeholder for now ---
function drawSettingsScreen() {
  const cx = canvas.width / 2, cy = canvas.height / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#44aaff'; ctx.font = 'bold 22px monospace';
  ctx.fillText('SETTINGS', cx, cy - 80);
  ctx.fillStyle = '#556677'; ctx.font = '12px monospace';
  ctx.fillText('nothing to configure yet — coming soon', cx, cy - 44);
  ctx.fillStyle = '#3a4a5a'; ctx.font = '10px monospace';
  ctx.fillText('(in-game: +/- to zoom, 0 to reset, ESC to pause)', cx, cy - 24);

  menuButtons.length = 0;
  drawButton(menuButtons, cx - 90, cy + 10, 180, 32, 'BACK', () => { menuScreen = 'main'; });
  ctx.textAlign = 'left';
}

// Dispatcher used by game.js
function drawMenu() {
  menuButtons.length = 0;
  if (menuScreen === 'encyclopedia') drawEncyclopediaScreen();
  else if (menuScreen === 'settings') drawSettingsScreen();
  else drawMainMenuScreen();
}

function handleMenuClick(mx, my) {
  hitButtons(menuButtons, mx, my);
}

// ============================================================
//  DEATH SCREEN BUTTONS
// ============================================================
function drawDeathButtons() {
  deathButtons.length = 0;
  const cx = canvas.width / 2, cy = canvas.height / 2;
  const bw = 160, bh = 34;
  drawButton(deathButtons, cx - bw - 10, cy + 68, bw, bh, 'PLAY AGAIN', () => startRun(hardcoreMode), hardcoreMode ? '#ff3355' : '#44ff88');
  drawButton(deathButtons, cx + 10, cy + 68, bw, bh, 'MAIN MENU', () => goToMenu());
}

function handleDeathClick(mx, my) {
  hitButtons(deathButtons, mx, my);
}

// Mouse wheel scrolls the encyclopedia.
window.addEventListener('wheel', e => {
  if (roomState === 'menu' && menuScreen === 'encyclopedia') {
    encycloScroll += e.deltaY;
  }
}, { passive: true });
