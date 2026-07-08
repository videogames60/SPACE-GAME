// ============================================================
//  GAME — main loop, state machine, init
// ============================================================

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  applyZoom();
}

// Compute pixelScale: auto-fit to ZOOM_VIEW_* unless the player set an override.
function applyZoom() {
  if (zoomOverride !== null) {
    pixelScale = zoomOverride;
    return;
  }
  const fit = Math.min(canvas.width / ZOOM_VIEW_W, canvas.height / ZOOM_VIEW_H);
  pixelScale = clamp(Math.floor(fit), ZOOM_MIN, ZOOM_MAX);
}

function setZoom(delta) {
  // First manual change seeds from the current auto value, then steps.
  const current = zoomOverride !== null ? zoomOverride : pixelScale;
  zoomOverride = clamp(current + delta, ZOOM_MIN, ZOOM_MAX);
  applyZoom();
}

function resetZoom() {
  zoomOverride = null;
  applyZoom();
}
window.addEventListener('resize', resize);
resize();
// Click handler for reward cards
window.addEventListener('click', e => {
  if (roomState === 'menu') { handleMenuClick(mouseX, mouseY); return; }
  if (roomState === 'dead') { handleDeathClick(mouseX, mouseY); return; }
  if (paused) return;
  if (roomState === 'reward') {
    handleRewardClick();
  }
});

// ============================================================
//  UPDATE
// ============================================================
function openNextReward() {
  const r = rewardQueue.shift();
  // Heal is an instant effect, not a card choice: pay HP and move on to the
  // next queued reward (or to 'cleared' if none remain).
  if (r === 'heal') {
    ship.hp = Math.min(ship.maxHp, ship.hp + 2);
    spawnParticles(ship.x, ship.y, 15, '#66ffaa', 100, 0.5);
    if (rewardQueue.length > 0) openNextReward();
    else roomState = 'cleared';
    return;
  }
  if (r === 'amplify') drawAmplifyHand();
  else drawRewardHand(r);
  roomState = 'reward';
}

function startRun(hardcore = false) {
  hardcoreMode = hardcore;
  resetShipForNewRun();
  runStats = { kills: 0, cards: [], newBest: false };
  floor = 0;
  paused = false;
  sectorBag.sector = -99;   // force a fresh bag roll
  pendingReward = null;
  rewardQueue.length = 0;
  loadRoom('');   // floor 0 opens with the starting card pick
}

function update(dt) {
  pollGamepad();
  if (roomState === 'menu' || paused) return;

  // --- TRANSITION ---
  if (roomState === 'transition') {
    transitionTimer -= dt;
    if (transitionTimer <= 0) {
      floor++;
      loadRoom(transitionDir);
    }
    return;
  }

  // --- DEATH ---
  if (roomState === 'dead') {
    // No auto-restart: the player picks PLAY AGAIN or MAIN MENU on the
    // death screen. deathTimer just delays the buttons for a beat.
    if (deathTimer > 0) deathTimer -= dt;
    updateParticles(dt);
    return;
  }

  // --- REWARD SCREEN ---
  if (roomState === 'reward') {
    updateRewardHover();
    return;
  }

  // --- LIVE GAMEPLAY ---
  updateShip(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updateOilPuddles(dt);
  if (doorLockTimer > 0) doorLockTimer -= dt;
  checkDoors();

  // Check room cleared
  if (roomState === 'combat' && enemies.length === 0) {
    // Queue every reward owed here: a door promise, then a boss reward.
    if (pendingReward) { rewardQueue.push(pendingReward); pendingReward = null; }
    if (getFloorType(floor) === 'boss' && !hardcoreMode) rewardQueue.push('special');
    if (rewardQueue.length > 0) {
      openNextReward();
    } else {
      roomState = 'cleared';
    }
    doorLockTimer = 0.4;
    assignDoorOffers();   // offer floors light up 2 doors for the NEXT choice
    fireHook('onRoomClear', { floor });
    spawnParticles(ship.x, ship.y, 15, '#33aaaa', 80, 0.5);
  }

  updateParticles(dt);

  // Camera
  const leadX = ship.vx * 0.15;
  const leadY = ship.vy * 0.15;
  const camTargetX = ship.x + leadX - (canvas.width / pixelScale) / 2;
  const camTargetY = ship.y + leadY - (canvas.height / pixelScale) / 2;
  camera.x += (camTargetX - camera.x) * 4 * dt;
  camera.y += (camTargetY - camera.y) * 4 * dt;
}

// ============================================================
//  DRAW
// ============================================================
// drawMenu now lives in menu.js (main screen + encyclopedia + settings).

function draw() {
  ctx.fillStyle = '#08080f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (roomState === 'menu') { drawMenu(); return; }

  // --- Transition ---
  if (roomState === 'transition') {
    const t = 1 - (transitionTimer / TRANSITION_TIME);
    ctx.fillStyle = '#08080f';
    ctx.globalAlpha = t;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;

    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.sin(t * Math.PI);

    const nextFloor = floor + 1;
    const nextType = getFloorType(nextFloor);
    if (nextType === 'boss') {
      ctx.fillStyle = '#ff4444';
      ctx.fillText(`⚠ BOSS — FLOOR ${nextFloor} ⚠`, canvas.width / 2, canvas.height / 2);
    } else if (nextType === 'reward') {
      ctx.fillStyle = '#33aaaa';
      ctx.fillText(`▣ UPGRADE — FLOOR ${nextFloor}`, canvas.width / 2, canvas.height / 2);
    } else {
      ctx.fillStyle = '#33aaaa';
      ctx.fillText(`FLOOR ${nextFloor}`, canvas.width / 2, canvas.height / 2);
    }

    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    return;
  }

  // --- Death ---
  if (roomState === 'dead') {
    ctx.save();
    ctx.scale(pixelScale, pixelScale);
    ctx.translate(-Math.floor(camera.x), -Math.floor(camera.y));
    drawParticlesAndTrail();
    ctx.restore();

    const cx = canvas.width / 2, cy = canvas.height / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4466'; ctx.font = '20px monospace';
    ctx.fillText('HULL BREACH', cx, cy - 44);
    if (hardcoreMode) {
      ctx.fillStyle = '#ff3355'; ctx.font = 'bold 10px monospace';
      ctx.fillText('— HARDCORE —', cx, cy - 62);
    }
    if (runStats.newBest) {
      ctx.fillStyle = '#ffee66'; ctx.font = 'bold 12px monospace';
      ctx.fillText('★ NEW BEST ★', cx, cy - 24);
    }
    ctx.fillStyle = '#ccddee'; ctx.font = '13px monospace';
    const midLine = hardcoreMode
      ? `floor ${floor}   ·   ${runStats.kills} kills`
      : `floor ${floor}   ·   ${runStats.kills} kills   ·   ${runStats.cards.length} upgrades`;
    ctx.fillText(midLine, cx, cy);
    ctx.fillStyle = '#556677'; ctx.font = '11px monospace';
    const lastCards = hardcoreMode
      ? 'bare hull · no upgrades'
      : (runStats.cards.slice(-4).join(' · ') || 'no upgrades taken');
    ctx.fillText(lastCards, cx, cy + 20);
    const bestShown = hardcoreMode ? (saveData.bestFloorHC || 0) : (saveData.bestFloor || 0);
    ctx.fillText(`best floor ${bestShown}${hardcoreMode ? ' (hardcore)' : ''}`, cx, cy + 42);
    // Buttons appear after a short beat so a panicked click during the
    // death explosion doesn't instantly restart the run.
    if (deathTimer <= 3.2) drawDeathButtons();
    ctx.textAlign = 'left';
    return;
  }

  // --- Live gameplay + reward overlay ---
  ctx.save();
  ctx.scale(pixelScale, pixelScale);
  ctx.translate(-Math.floor(camera.x - shakeOffX), -Math.floor(camera.y - shakeOffY));

  drawWorld();
  drawOilPuddles();
  drawParticlesAndTrail();
  drawBullets();
  for (const e of enemies) drawEnemy(e);
  drawShip(ship.x, ship.y);
  drawMuzzleFlashes();
  drawVelocityIndicator();

  ctx.restore();

  drawHUD();

  // Damage vignette + low-HP pulse (over the world, under overlays)
  drawVignette();

  // Boss HP bar
  if (roomState === 'combat') drawBossBar();

  // Reward card overlay
  if (roomState === 'reward') drawRewardScreen();

  // Pause overlay (on top of everything)
  if (paused) {
    ctx.fillStyle = 'rgba(8, 8, 15, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ccddee'; ctx.font = 'bold 22px monospace';
    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2 - 8);
    ctx.fillStyle = '#556677'; ctx.font = '11px monospace';
    ctx.fillText('ESC / START to resume', canvas.width / 2, canvas.height / 2 + 16);
    ctx.textAlign = 'left';
  }
}

// ============================================================
//  LOOP
// ============================================================
function loop(now) {
  const realDt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  updateJuice(realDt);              // juice runs on real time (shake, audio)
  const dt = applyHitStop(realDt);  // game time freezes briefly on big hits
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Init
// Sanity check: if any required piece is missing (e.g. a file wasn't copied
// during an update), say so LOUDLY instead of silently blank-screening.
// NOTE: uses direct typeof because const/let declarations don't attach to window.
(function sanityCheck() {
  const missing = [];
  if (typeof initEnemyDefs !== 'function') missing.push('initEnemyDefs (enemies.js)');
  if (typeof initBossDefs !== 'function') missing.push('initBossDefs (enemies.js)');
  if (typeof updateSwordBoss !== 'function') missing.push('updateSwordBoss (enemies.js)');
  if (typeof drawSwordBoss !== 'function') missing.push('drawSwordBoss (renderer.js)');
  if (typeof updateArtilleryBoss !== 'function') missing.push('updateArtilleryBoss (enemies.js)');
  if (typeof drawArtilleryBoss !== 'function') missing.push('drawArtilleryBoss (renderer.js)');
  if (typeof SWORD_BOSS_HP === 'undefined') missing.push('SWORD_BOSS_HP (config.js)');
  if (typeof updateWardenBoss !== 'function') missing.push('updateWardenBoss (enemies.js)');
  if (typeof drawWardenBoss !== 'function') missing.push('drawWardenBoss (renderer.js)');
  if (typeof WARDEN_BOSS_HP === 'undefined') missing.push('WARDEN_BOSS_HP (config.js)');
  if (typeof inShieldArc !== 'function') missing.push('inShieldArc (combat.js)');
  if (typeof updateTwinBoss !== 'function') missing.push('updateTwinBoss (enemies.js)');
  if (typeof drawTwinBoss !== 'function') missing.push('drawTwinBoss (renderer.js)');
  if (typeof TWIN_BOSS_HP === 'undefined') missing.push('TWIN_BOSS_HP (config.js)');
  if (typeof VIPER_KIT === 'undefined') missing.push('VIPER_KIT (config.js)');
  if (typeof chillShip !== 'function') missing.push('chillShip (ship.js)');
  if (typeof ship === 'undefined' || ship.chillTimer === undefined) missing.push('ship.chillTimer (state.js)');
  if (typeof BOSS_LOOP_HP_MULT === 'undefined') missing.push('BOSS_LOOP_HP_MULT (config.js)');
  if (typeof addHook !== 'function') missing.push('addHook (utils.js)');
  if (typeof BULLET_REHIT_CD === 'undefined') missing.push('BULLET_REHIT_CD (config.js)');
  if (typeof ship === 'undefined' || ship.shotCount === undefined) missing.push('ship.shotCount (state.js)');
  if (typeof drawMenu !== 'function') missing.push('drawMenu (menu.js)');
  if (typeof drawDeathButtons !== 'function') missing.push('drawDeathButtons (menu.js)');
  if (typeof JUICE === 'undefined') missing.push('JUICE (juice.js)');
  if (typeof juiceKill !== 'function') missing.push('juiceKill (juice.js)');
  if (missing.length) {
    const msg = 'GAME FILE MISMATCH — missing: ' + missing.join(', ') +
      '\n\nSome files are out of date. Re-copy ALL updated files (config.js, enemies.js, renderer.js, game.js, input.js).';
    console.error(msg);
    alert(msg);
  }
})();
initEnemyDefs();   // wire the enemy table now that all files are loaded
initBossDefs();    // wire the boss table (same load-order reason)
roomState = 'menu';
requestAnimationFrame(loop);
