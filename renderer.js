// ============================================================
//  RENDERER — all drawing
// ============================================================

function drawShip(x, y) {
  ctx.save();
  ctx.translate(Math.floor(x), Math.floor(y));

  if (ship.iframes > 0 && Math.sin(ship.iframes * 30) > 0) {
    ctx.globalAlpha = 0.3;
  }

  // Chilled: icy tint box (same language as the enemy freeze overlay) so you
  // always know why the ship feels sluggish. Dash is unaffected by design.
  if (ship.chillTimer > 0) {
    ctx.globalAlpha = Math.min(0.35, ship.chillTimer * 0.4);
    ctx.fillStyle = '#aaeeff';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.globalAlpha = ship.iframes > 0 && Math.sin(ship.iframes * 30) > 0 ? 0.3 : 1;
  }

  // Hull
  ctx.save();
  ctx.rotate(ship.angle);

  ctx.fillStyle = ship.dashing ? '#88ccff' : '#c8d0d8';
  ctx.fillRect(-6, -3, 12, 6);
  ctx.fillStyle = '#889098';
  ctx.fillRect(6, -2, 3, 4);
  ctx.fillStyle = '#6a7a8a';
  ctx.fillRect(-4, -7, 7, 3);
  ctx.fillRect(-4, 4, 7, 3);
  ctx.fillStyle = '#ff4466';
  ctx.fillRect(-4, -7, 2, 2);
  ctx.fillRect(-4, 5, 2, 2);
  ctx.fillStyle = '#3a4a5a';
  ctx.fillRect(-7, -2, 2, 4);

  // Always-on thruster pilot light (so rear is visible even when coasting)
  ctx.fillStyle = '#aa4422';
  ctx.fillRect(-8, -1, 1, 2);

  const thrusting = keys['w'] || keys['arrowup'] || keys['_gp_thrust'];
  if (thrusting && !ship.dashing) {
    const flicker = Math.sin(ship.thrusterFlicker) * 0.5 + 0.5;
    const len = 3 + flicker * 5;
    ctx.fillStyle = '#ff6633';
    ctx.fillRect(-7 - len, -2, len, 4);
    ctx.fillStyle = '#ffcc33';
    ctx.fillRect(-7 - len + 1, -1, len - 2, 2);
  }

  if (ship.braking && !ship.dashing) {
    ctx.fillStyle = '#ffaa33'; ctx.globalAlpha = 0.6;
    ctx.fillRect(8, -1, 2, 2);
    ctx.fillRect(4, -6, 2, 2);
    ctx.fillRect(4, 4, 2, 2);
    ctx.globalAlpha = 1;
  }

  if (ship.dashing) {
    ctx.globalAlpha = 0.25; ctx.fillStyle = ship.shieldDash ? '#66ffaa' : '#44aaff';
    ctx.fillRect(-12, -6, 22, 12); ctx.globalAlpha = 1;
  }

  ctx.restore(); // end hull

  // Aim arc
  const isFullArc = ship.aimArc >= Math.PI - 0.001;
  const isTinyArc = ship.aimArc <= 0.03;   // locked-forward start: no arc clutter
  const arcLen = 46;
  const savedAlpha = ctx.globalAlpha;

  if (!isFullArc && !isTinyArc) {
    // Arc outline (only meaningful when the arc is limited)
    ctx.globalAlpha = savedAlpha * 0.15;
    ctx.strokeStyle = '#44ff88'; ctx.lineWidth = 0.5;
    for (const sign of [-1, 1]) {
      const edge = ship.angle + ship.aimArc * sign;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(edge) * arcLen, Math.sin(edge) * arcLen);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, arcLen, ship.angle - ship.aimArc, ship.angle + ship.aimArc);
    ctx.stroke();
    ctx.globalAlpha = savedAlpha;
  }

  // Aim reticle riding along the arc: a solid dot with a faint ring.
  // Rotation-invariant, so it never looks misaligned with the ship or screen.
  const lx = Math.cos(ship.aimAngle) * arcLen;
  const ly = Math.sin(ship.aimAngle) * arcLen;
  ctx.globalAlpha = savedAlpha * 0.9;
  ctx.fillStyle = '#44ff88';
  ctx.beginPath();
  ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = savedAlpha * 0.1;
  ctx.strokeStyle = '#44ff88';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = savedAlpha;

  // Turret
  ctx.save();
  ctx.rotate(ship.aimAngle);
  ctx.fillStyle = '#ff4466'; ctx.fillRect(4, -1, 7, 2);
  ctx.fillStyle = '#aabbcc'; ctx.fillRect(-2, -2, 6, 4);
  ctx.restore();

  // Orientation triangle — centered on the hull, blue to match the dash UI,
  // and only shown while the dash is off cooldown (it doubles as a
  // "dash ready" indicator).
  if (ship.dashCooldown <= 0 && !ship.dashing) {
    ctx.save();
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#44aaff';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3, -3.5);
    ctx.lineTo(-3, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
// --- Per-type sprite functions --------------------------------
// Each is called with the canvas already translated to the enemy's
// position; (ctx, e, flash) where flash=true means it just took a hit.
// Referenced from ENEMY_DEFS in enemies.js.

function drawDrone(ctx, e, flash) {
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#44ddff';
  ctx.fillRect(-5, -4, 10, 8);
  ctx.fillStyle = flash ? '#ffffff' : '#2299bb';
  ctx.fillRect(5, -2, 3, 4);
  ctx.fillStyle = '#115577';
  ctx.fillRect(-3, -6, 4, 2);
  ctx.fillRect(-3, 4, 4, 2);
}

function drawMediumDrone(ctx, e, flash) {
  // Beefier drone — same silhouette as drone, scaled up, amber palette
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#ddaa44';
  ctx.fillRect(-7, -6, 14, 12);
  ctx.fillStyle = flash ? '#ffffff' : '#bb8822';
  ctx.fillRect(7, -3, 4, 6);
  ctx.fillStyle = '#775511';
  ctx.fillRect(-5, -9, 6, 3);
  ctx.fillRect(-5, 6, 6, 3);
  // Core light so it reads as a tougher variant
  ctx.fillStyle = flash ? '#ffffff' : '#ffdd88';
  ctx.fillRect(-2, -2, 4, 4);
}

function drawTurret(ctx, e, flash) {
  ctx.fillStyle = flash ? '#ffffff' : '#aa7744';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = flash ? '#ffffff' : '#886633';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#ff6633';
  ctx.fillRect(4, -2, 8, 4);
  ctx.fillStyle = '#cc4422';
  ctx.fillRect(4, -1, 8, 2);
}

function drawBombard(ctx, e, flash) {
  // Chunky stationary mortar — bigger and oranger than a turret
  ctx.fillStyle = flash ? '#ffffff' : '#aa6622';
  ctx.fillRect(-10, -10, 20, 20);
  ctx.fillStyle = flash ? '#ffffff' : '#884411';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = flash ? '#ffffff' : '#663311';
  ctx.fillRect(-4, -4, 8, 8);
  // Wide muzzle aimed at player
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#ff8844';
  ctx.fillRect(5, -4, 9, 8);
  ctx.fillStyle = '#cc5522';
  ctx.fillRect(12, -3, 3, 6);
}

function drawHeavy(ctx, e, flash) {
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#8855aa';
  ctx.fillRect(-9, -8, 18, 16);
  ctx.fillStyle = flash ? '#ffffff' : '#6633aa';
  ctx.fillRect(-7, -6, 14, 12);
  ctx.fillStyle = flash ? '#ffffff' : '#553399';
  ctx.fillRect(-9, -3, 3, 6);
  ctx.fillRect(6, -3, 3, 6);
  ctx.fillStyle = flash ? '#ffffff' : '#ff4444';
  ctx.fillRect(6, -3, 8, 6);
  ctx.fillStyle = '#cc2222';
  ctx.fillRect(6, -2, 8, 4);
  ctx.fillStyle = '#ff6666';
  ctx.fillRect(12, -2, 2, 4);
}

function drawDasher(ctx, e, flash) {
  // Pre-dash warning flash — pulses when about to charge (orbit ending soon)
  if (e.state === 'orbit' && e.stateTimer < 0.6) {
    const pulse = Math.sin(performance.now() / 40) * 0.5 + 0.5;
    ctx.globalAlpha = pulse * 0.7;
    ctx.strokeStyle = '#ff4466';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, e.size + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : (e.state === 'charge' ? '#ff4466' : '#ff6688');
  ctx.fillRect(-2, -4, 7, 8);
  ctx.fillRect(-4, -3, 3, 6);
  ctx.fillStyle = flash ? '#ffffff' : '#ff2244';
  ctx.fillRect(5, -2, 3, 4);
  ctx.fillStyle = flash ? '#ffffff' : '#cc3355';
  ctx.fillRect(-5, -5, 3, 2);
  ctx.fillRect(-5, 3, 3, 2);
  if (e.state === 'charge') {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#ff4466';
    ctx.fillRect(-6, -5, 14, 10);
    ctx.globalAlpha = 1;
  }
}

function drawSniper(ctx, e, flash) {
  // Base
  ctx.fillStyle = flash ? '#ffffff' : '#226644';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = flash ? '#ffffff' : '#115533';
  ctx.fillRect(-4, -4, 8, 8);
  // Long barrel (rotates toward player)
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#44ffaa';
  ctx.fillRect(4, -1, 12, 2);
  ctx.fillStyle = '#22cc88';
  ctx.fillRect(4, -1, 12, 1);
  // Scope dot
  ctx.fillStyle = '#88ffcc';
  ctx.fillRect(14, -1, 2, 2);
}

function drawMissile(ctx, e, flash) {
  // Boxy launcher body
  ctx.fillStyle = flash ? '#ffffff' : '#885522';
  ctx.fillRect(-8, -7, 16, 14);
  ctx.fillStyle = flash ? '#ffffff' : '#664411';
  ctx.fillRect(-6, -5, 12, 10);
  // Launch tubes (rotates toward player)
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#ff8844';
  ctx.fillRect(4, -4, 8, 3);
  ctx.fillRect(4, 1, 8, 3);
  ctx.fillStyle = '#cc6622';
  ctx.fillRect(10, -3, 2, 2);
  ctx.fillRect(10, 1, 2, 2);
}

function drawArtilleryBoss(ctx, e, flash) {
  ctx.save();
  const spinAngle = performance.now() / 1000 * (e.phase === 2 ? 2 : 0.5);
  ctx.rotate(spinAngle);
  ctx.fillStyle = flash ? '#ffffff' : (e.phase === 2 ? '#cc3344' : '#aa5533');
  ctx.fillRect(-14, -14, 28, 28);
  ctx.fillStyle = flash ? '#ffffff' : (e.phase === 2 ? '#aa2233' : '#884422');
  ctx.fillRect(-11, -11, 22, 22);
  ctx.fillStyle = flash ? '#ffffff' : '#ff6633';
  ctx.fillRect(-16, -3, 4, 6);
  ctx.fillRect(12, -3, 4, 6);
  ctx.fillRect(-3, -16, 6, 4);
  ctx.fillRect(-3, 12, 6, 4);
  ctx.restore();
  ctx.fillStyle = flash ? '#ffffff' : '#ffaa33';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#ff4444';
  ctx.fillRect(8, -3, 10, 6);
  ctx.fillStyle = '#cc2222';
  ctx.fillRect(8, -2, 10, 4);
  if (e.phase === 2) {
    ctx.globalAlpha = 0.15 + Math.sin(performance.now() / 100) * 0.1;
    ctx.fillStyle = '#ff4444';
    ctx.fillRect(-20, -20, 40, 40);
    ctx.globalAlpha = 1;
  }
}

// --- Boss 1 "REAVER": circle body + a big stick drawn at the live blade
// angle, so the visible stick always matches the hitbox. The blade color
// shifts by state so windup reads as a clear "about to swing" telegraph.
function drawSwordBoss(ctx, e, flash) {
  const state = e.state;
  const bladeAngle = e.bladeAngle || 0;
  const tipX = Math.cos(bladeAngle) * SWORD_BLADE_LEN;
  const tipY = Math.sin(bladeAngle) * SWORD_BLADE_LEN;

  // Windup warning arc showing the coming sweep path.
  if (state === 'windup') {
    ctx.globalAlpha = 0.25 + Math.sin(performance.now() / 50) * 0.15;
    ctx.strokeStyle = '#ffdd66';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (e.swingDir > 0) {
      ctx.arc(0, 0, SWORD_BLADE_LEN, bladeAngle, bladeAngle + SWORD_SWING_ARC);
    } else {
      ctx.arc(0, 0, SWORD_BLADE_LEN, bladeAngle - SWORD_SWING_ARC, bladeAngle);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // --- The stick (drawn first so the body sits on its base) ---
  let bladeCol = '#8899aa';                        // idle steel
  if (state === 'windup') bladeCol = '#ffdd66';    // charging
  else if (state === 'swing') bladeCol = '#ffffff';// hot sweep
  if (flash) bladeCol = '#ffffff';

  ctx.strokeStyle = bladeCol;
  ctx.lineWidth = SWORD_BLADE_WIDTH;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * (e.size - 2), Math.sin(bladeAngle) * (e.size - 2));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  // Bright core line down the blade.
  ctx.strokeStyle = state === 'swing' ? '#ffffcc' : '#cceeff';
  ctx.lineWidth = Math.max(1, SWORD_BLADE_WIDTH - 4);
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * (e.size - 2), Math.sin(bladeAngle) * (e.size - 2));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Tip accent.
  ctx.fillStyle = state === 'swing' ? '#ffffff' : '#ffcc66';
  ctx.fillRect(Math.floor(tipX) - 2, Math.floor(tipY) - 2, 4, 4);

  // --- The body (circle + inner core + facing dot) ---
  ctx.fillStyle = flash ? '#ffffff' : (e.phase === 2 ? '#cc6644' : '#aa7755');
  ctx.beginPath();
  ctx.arc(0, 0, e.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : (e.phase === 2 ? '#ffaa44' : '#ddaa66');
  ctx.beginPath();
  ctx.arc(0, 0, e.size - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#442211';
  ctx.beginPath();
  ctx.arc(Math.cos(e.angle) * (e.size - 5), Math.sin(e.angle) * (e.size - 5), 2.5, 0, Math.PI * 2);
  ctx.fill();
}

// --- Boss 2 "WARDEN": armored circle + a thick cyan shield arc drawn at the
// live shieldAngle (exactly matching the block hitbox in combat.js), plus a
// REAVER-style greatsword at bladeAngle. The shield flashes white on block
// and dims while locked mid-swing so its state is always readable.
function drawWardenBoss(ctx, e, flash) {
  const state = e.state;
  const bladeAngle = e.bladeAngle || 0;
  const tipX = Math.cos(bladeAngle) * WARDEN_BLADE_LEN;
  const tipY = Math.sin(bladeAngle) * WARDEN_BLADE_LEN;

  // Windup warning arc showing the coming sweep path.
  if (state === 'windup') {
    ctx.globalAlpha = 0.25 + Math.sin(performance.now() / 50) * 0.15;
    ctx.strokeStyle = '#88ddff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (e.swingDir > 0) {
      ctx.arc(0, 0, WARDEN_BLADE_LEN, bladeAngle, bladeAngle + WARDEN_SWING_ARC);
    } else {
      ctx.arc(0, 0, WARDEN_BLADE_LEN, bladeAngle - WARDEN_SWING_ARC, bladeAngle);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // --- Greatsword (behind the body) ---
  let bladeCol = '#7788aa';
  if (state === 'windup') bladeCol = '#aaddff';
  else if (state === 'swing') bladeCol = '#ffffff';
  if (flash) bladeCol = '#ffffff';
  ctx.strokeStyle = bladeCol;
  ctx.lineWidth = WARDEN_BLADE_WIDTH;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * (e.size - 2), Math.sin(bladeAngle) * (e.size - 2));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = state === 'swing' ? '#eeffff' : '#bbddee';
  ctx.lineWidth = Math.max(1, WARDEN_BLADE_WIDTH - 4);
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * (e.size - 2), Math.sin(bladeAngle) * (e.size - 2));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = state === 'swing' ? '#ffffff' : '#88bbdd';
  ctx.fillRect(Math.floor(tipX) - 2, Math.floor(tipY) - 2, 4, 4);

  // --- Body: armored disc, cool steel-blue ---
  ctx.fillStyle = flash ? '#ffffff' : (e.phase === 2 ? '#446688' : '#556677');
  ctx.beginPath();
  ctx.arc(0, 0, e.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : (e.phase === 2 ? '#6699cc' : '#7799aa');
  ctx.beginPath();
  ctx.arc(0, 0, e.size - 4, 0, Math.PI * 2);
  ctx.fill();
  // Facing dot.
  ctx.fillStyle = '#112233';
  ctx.beginPath();
  ctx.arc(Math.cos(e.angle) * (e.size - 5), Math.sin(e.angle) * (e.size - 5), 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Exposed rear seam: a warm glowing notch opposite the shield — the "shoot
  // me here" cue for the backstab bonus.
  const rearA = e.shieldAngle + Math.PI;
  ctx.globalAlpha = 0.7 + Math.sin(performance.now() / 200) * 0.3;
  ctx.fillStyle = '#ffcc66';
  ctx.beginPath();
  ctx.arc(Math.cos(rearA) * (e.size - 3), Math.sin(rearA) * (e.size - 3), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // --- The shield arc (matches WARDEN_SHIELD_ARC hitbox exactly) ---
  if (e.shieldDownTimer > 0) {
    // BROKEN: faint flickering fragments — reads as "shoot him now".
    // Flicker quickens as the shield nears coming back online (get-out cue).
    const urgency = e.shieldDownTimer < 1.2 ? 60 : 160;
    ctx.strokeStyle = '#335566';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.25 + (Math.sin(performance.now() / urgency) > 0 ? 0.15 : 0);
    for (let f = -1; f <= 1; f++) {
      const a = e.shieldAngle + f * WARDEN_SHIELD_ARC * 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, e.size + 5, a - 0.15, a + 0.15);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return;
  }
  const locked = state === 'windup' || state === 'swing';
  const blocked = e.shieldFlash > 0;
  ctx.strokeStyle = blocked ? '#ffffff' : (locked ? '#4477aa' : '#66ccff');
  ctx.lineWidth = 4;
  ctx.globalAlpha = blocked ? 1 : (locked ? 0.55 : 0.9);
  ctx.beginPath();
  ctx.arc(0, 0, e.size + 5, e.shieldAngle - WARDEN_SHIELD_ARC, e.shieldAngle + WARDEN_SHIELD_ARC);
  ctx.stroke();
  // Thin outer glow line.
  ctx.strokeStyle = blocked ? '#ffffff' : '#aaeeff';
  ctx.lineWidth = 1;
  ctx.globalAlpha = blocked ? 1 : 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, e.size + 8, e.shieldAngle - WARDEN_SHIELD_ARC, e.shieldAngle + WARDEN_SHIELD_ARC);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// --- Boss 3 "TWIN ACES": player-style ship silhouettes, identity-tinted
// (VIPER warm red / GHOST cold violet). Draws the lance beam through its
// track/lock/fire stages and the card icon telegraph above the hull.
function drawTwinBoss(ctx, e, flash) {
  // Lance beam (under the hull). track = faint & following, lock = frozen
  // bright white (the MOVE cue), fire = hot flash.
  if (e.card && e.card.mode === 'lance' && e.lanceState !== 'idle') {
    const lx = Math.cos(e.lanceAngle) * LANCE_LEN;
    const ly = Math.sin(e.lanceAngle) * LANCE_LEN;
    if (e.lanceState === 'track') {
      ctx.globalAlpha = 0.3; ctx.strokeStyle = '#ff4466'; ctx.lineWidth = 0.5;
    } else if (e.lanceState === 'lock') {
      ctx.globalAlpha = 0.7 + Math.sin(performance.now() / 40) * 0.3;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    } else { // fire
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ff8899'; ctx.lineWidth = LANCE_WIDTH;
    }
    ctx.beginPath();
    ctx.moveTo(Math.cos(e.lanceAngle) * e.size, Math.sin(e.lanceAngle) * e.size);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    if (e.lanceState === 'fire') {   // hot core
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(e.lanceAngle) * e.size, Math.sin(e.lanceAngle) * e.size);
      ctx.lineTo(lx, ly);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Hull — the player's silhouette, scaled up a touch and tinted.
  const viper = e.twin === 'viper';
  const hull   = flash ? '#ffffff' : (viper ? '#dd5544' : '#9966cc');
  const hullDk = flash ? '#ffffff' : (viper ? '#993322' : '#664488');
  const wing   = flash ? '#ffffff' : (viper ? '#772211' : '#442266');
  ctx.save();
  ctx.rotate(e.angle);
  const s = 1.3;   // slightly bigger than the player
  ctx.scale(s, s);
  ctx.fillStyle = hull;
  ctx.fillRect(-6, -3, 12, 6);
  ctx.fillStyle = hullDk;
  ctx.fillRect(6, -2, 3, 4);
  ctx.fillStyle = wing;
  ctx.fillRect(-4, -7, 7, 3);
  ctx.fillRect(-4, 4, 7, 3);
  ctx.fillStyle = e.rage ? '#ffee66' : '#ffffff';   // rage = gold running lights
  ctx.fillRect(-4, -7, 2, 2);
  ctx.fillRect(-4, 5, 2, 2);
  ctx.fillStyle = '#221122';
  ctx.fillRect(-7, -2, 2, 4);
  ctx.restore();

  // Dash glow (matches the player's dash so the move reads as "like you").
  if (e.dashTimer > 0) {
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#44aaff';
    ctx.fillRect(-14, -8, 28, 16); ctx.globalAlpha = 1;
  }
  // Rage aura.
  if (e.rage) {
    ctx.globalAlpha = 0.12 + Math.sin(performance.now() / 120) * 0.08;
    ctx.fillStyle = viper ? '#ff5544' : '#aa66ff';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.globalAlpha = 1;
  }

  // Card telegraph: incoming card's icon flashes above the hull, hold-fire.
  if (e.telegraph > 0 && e.nextCard) {
    ctx.globalAlpha = 0.5 + Math.sin(performance.now() / 60) * 0.5;
    ctx.fillStyle = e.nextCard.color;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(e.nextCard.icon, 0, -e.size - 8);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  } else if (e.card) {
    // Steady small icon of the ACTIVE card so you always know the threat.
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = e.card.color;
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(e.card.icon, 0, -e.size - 6);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

// --- LANCER: crystalline emitter + its beam (track/lock/fire stages) ---
// The beam is drawn here (ctx already translated to the enemy) using the same
// visual grammar as the VIPER lance: faint red follow → frozen bright white
// (MOVE cue) → hot flash. lanceAngle IS the hitbox line, drawn exactly.
function drawLancer(ctx, e, flash) {
  // Beam under the body
  if (e.lanceState && e.lanceState !== 'idle') {
    const lx = Math.cos(e.lanceAngle) * LANCER_BEAM_LEN;
    const ly = Math.sin(e.lanceAngle) * LANCER_BEAM_LEN;
    if (e.lanceState === 'track') {
      ctx.globalAlpha = 0.3; ctx.strokeStyle = '#ff4466'; ctx.lineWidth = 0.5;
    } else if (e.lanceState === 'lock') {
      ctx.globalAlpha = 0.7 + Math.sin(performance.now() / 40) * 0.3;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    } else { // fire
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ff8899'; ctx.lineWidth = LANCER_BEAM_WIDTH;
    }
    ctx.beginPath();
    ctx.moveTo(Math.cos(e.lanceAngle) * e.size, Math.sin(e.lanceAngle) * e.size);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    if (e.lanceState === 'fire') {   // hot core
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(e.lanceAngle) * e.size, Math.sin(e.lanceAngle) * e.size);
      ctx.lineTo(lx, ly);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Body: diamond housing with a glowing focus crystal
  const charging = e.lanceState === 'track' || e.lanceState === 'lock';
  ctx.save();
  ctx.rotate(Math.PI / 4);   // square → diamond
  ctx.fillStyle = flash ? '#ffffff' : '#883355';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = flash ? '#ffffff' : '#66284a';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
  // Emitter barrel toward the beam
  ctx.rotate(e.lanceState === 'idle' ? e.angle : e.lanceAngle);
  ctx.fillStyle = flash ? '#ffffff' : '#ff4466';
  ctx.fillRect(4, -2, 7, 4);
  // Focus crystal — pulses while charging, blazes on lock
  const pulse = charging ? (Math.sin(performance.now() / 60) * 0.5 + 0.5) : 0.3;
  ctx.rotate(-(e.lanceState === 'idle' ? e.angle : e.lanceAngle));
  ctx.fillStyle = e.lanceState === 'lock' ? '#ffffff' : `rgba(255,${100 + pulse * 80},${130 + pulse * 60},1)`;
  ctx.fillRect(-2, -2, 4, 4);
}

// --- DEADEYE: hooded marksman silhouette; its ghost reticle is drawn in
// drawEnemy (world coords) at the predicted intercept point ---
function drawDeadeye(ctx, e, flash) {
  ctx.rotate(e.angle);
  // Long slim body — reads "rifle"
  ctx.fillStyle = flash ? '#ffffff' : '#aa9933';
  ctx.fillRect(-6, -4, 12, 8);
  ctx.fillStyle = flash ? '#ffffff' : '#887722';
  ctx.fillRect(-4, -3, 8, 6);
  // Extended barrel
  ctx.fillStyle = flash ? '#ffffff' : (e.windingUp ? '#ffee66' : '#ccaa44');
  ctx.fillRect(6, -1, 8, 2);
  // Scope eye
  ctx.fillStyle = flash ? '#ffffff' : '#ffee66';
  ctx.fillRect(-1, -1, 3, 2);
  // Stabilizer fins
  ctx.fillStyle = '#665511';
  ctx.fillRect(-6, -6, 4, 2);
  ctx.fillRect(-6, 4, 4, 2);
}

// --- OILER: squat barrel-bodied lobber, drippy purple palette ---
function drawOiler(ctx, e, flash) {
  // Round tank body
  ctx.fillStyle = flash ? '#ffffff' : '#553377';
  ctx.beginPath(); ctx.arc(0, 0, e.size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : '#442266';
  ctx.beginPath(); ctx.arc(0, 0, e.size - 3, 0, Math.PI * 2); ctx.fill();
  // Sloshing oil window
  const slosh = Math.sin(performance.now() / 300) * 1.5;
  ctx.fillStyle = flash ? '#ffffff' : '#8855cc';
  ctx.fillRect(-4, -1 + slosh * 0.5, 8, 4);
  // Lobber spout aimed at the player
  ctx.rotate(e.angle);
  ctx.fillStyle = flash ? '#ffffff' : '#7744aa';
  ctx.fillRect(5, -3, 7, 6);
  ctx.fillStyle = '#9966cc';
  ctx.fillRect(10, -2, 3, 4);
}

// --- OIL PUDDLES: ground-layer slicks (called from render(), world coords,
// after drawWorld and before entities so everything sits on top) ---
function drawOilPuddles() {
  const time = performance.now() / 1000;
  for (const p of oilPuddles) {
    // Fade in fast, dry out over the last 1.2s
    const fadeIn  = Math.min(1, (p.maxLife - p.life) * 5);
    const fadeOut = Math.min(1, p.life / 1.2);
    const a = fadeIn * fadeOut;
    const wob = Math.sin(time * 2 + p.wobble) * 1.5;

    // Dark base slick (slightly squashed = lying on the floor)
    ctx.globalAlpha = 0.55 * a;
    ctx.fillStyle = '#160f24';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r + wob, (p.r + wob) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Iridescent rim
    ctx.globalAlpha = 0.5 * a;
    ctx.strokeStyle = '#6644aa';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r + wob, (p.r + wob) * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Moving sheen highlight
    const shx = Math.cos(time * 0.8 + p.wobble) * p.r * 0.4;
    const shy = Math.sin(time * 0.6 + p.wobble) * p.r * 0.3;
    ctx.globalAlpha = 0.22 * a;
    ctx.fillStyle = '#aa88dd';
    ctx.beginPath();
    ctx.ellipse(p.x + shx, p.y + shy, p.r * 0.3, p.r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- Dispatcher: shared setup, then the type's sprite fn ---
function drawEnemy(e) {
  ctx.save();
  ctx.translate(Math.floor(e.x), Math.floor(e.y));
  const flash = e.flashTimer > 0;

  if (e.isBoss) {
    BOSS_DEFS_BY_KEY[e.bossType].draw(ctx, e, flash);
  } else {
    ENEMY_DEFS[e.type].draw(ctx, e, flash);
  }

  ctx.restore();

  // Chill/freeze overlay (world coords; drawn after the rotated sprite so it
  // reads as a clean icy box regardless of the enemy's facing)
  if (e.slowTimer > 0) {
    const frozen = e.slowFactor === 0;
    const s = e.size + 3;
    ctx.globalAlpha = frozen ? 0.5 : 0.28;
    ctx.fillStyle = '#aaeeff';
    ctx.fillRect(Math.floor(e.x) - s, Math.floor(e.y) - s, s * 2, s * 2);
    if (frozen) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#e0ffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.floor(e.x) - s, Math.floor(e.y) - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
  }

  // Deadeye ghost reticle at the predicted intercept point (world coords).
  // Faint while cycling; brightens + tightens during windup — the dodge cue
  // is "change your velocity", and the reticle shows exactly why.
  if (e.type === 'deadeye') {
    const wind = e.windingUp;
    const rx = Math.floor(e.aimX), ry = Math.floor(e.aimY);
    const rr = wind ? 5 : 7;
    ctx.globalAlpha = wind ? 0.5 + Math.sin(performance.now() / 50) * 0.3 : 0.18;
    ctx.strokeStyle = wind ? '#ffee66' : '#aa9944';
    ctx.lineWidth = wind ? 1 : 0.5;
    ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.stroke();
    // Crosshair ticks
    ctx.beginPath();
    ctx.moveTo(rx - rr - 2, ry); ctx.lineTo(rx - rr + 2, ry);
    ctx.moveTo(rx + rr - 2, ry); ctx.lineTo(rx + rr + 2, ry);
    ctx.moveTo(rx, ry - rr - 2); ctx.lineTo(rx, ry - rr + 2);
    ctx.moveTo(rx, ry + rr - 2); ctx.lineTo(rx, ry + rr + 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Sniper charge beam (drawn OUTSIDE the rotated context so it aims at player)
  if (e.type === 'sniper' && e.charging && e.chargeProgress > 0.2) {
    const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
    const beamLen = Math.min(dist, 60 + e.chargeProgress * 120);
    ctx.globalAlpha = e.chargeProgress * 0.4;
    ctx.strokeStyle = '#44ffaa';
    ctx.lineWidth = e.chargeProgress < 0.8 ? 0.5 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.floor(e.x), Math.floor(e.y));
    ctx.lineTo(
      Math.floor(e.x + Math.cos(e.angle) * beamLen),
      Math.floor(e.y + Math.sin(e.angle) * beamLen)
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // HP bar (non-boss)
  if (!e.isBoss && e.hp < e.maxHp) {
    const barW = e.size * 2, barH = 2;
    const bx = Math.floor(e.x - barW / 2);
    const by = Math.floor(e.y - e.size - 6);
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = '#ff4466';
    ctx.fillRect(bx, by, Math.floor(barW * (e.hp / e.maxHp)), barH);
  }
}

function drawWorld() {
  const W = currentRoom.w, H = currentRoom.h;
  const time = performance.now() / 1000;

  for (const s of stars) {
    const twinkle = Math.sin(time * 1.5 + s.twinkle) * 0.15 + s.brightness;
    const v = Math.floor(twinkle * 255);
    ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v + 30)})`;
    ctx.fillRect(Math.floor(s.x), Math.floor(s.y), s.size, s.size);
  }

  ctx.globalAlpha = 0.04; ctx.strokeStyle = '#4466aa'; ctx.lineWidth = 1;
  for (let gx = WALL_T; gx < W - WALL_T; gx += 32) {
    ctx.beginPath(); ctx.moveTo(gx, WALL_T); ctx.lineTo(gx, H - WALL_T); ctx.stroke();
  }
  for (let gy = WALL_T; gy < H - WALL_T; gy += 32) {
    ctx.beginPath(); ctx.moveTo(WALL_T, gy); ctx.lineTo(W - WALL_T, gy); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, W, WALL_T);
  ctx.fillRect(0, H - WALL_T, W, WALL_T);
  ctx.fillRect(0, 0, WALL_T, H);
  ctx.fillRect(W - WALL_T, 0, WALL_T, H);
  ctx.fillStyle = '#2a2a4e';
  ctx.fillRect(WALL_T, WALL_T, W - WALL_T * 2, 1);
  ctx.fillRect(WALL_T, H - WALL_T - 1, W - WALL_T * 2, 1);
  ctx.fillRect(WALL_T, WALL_T, 1, H - WALL_T * 2);
  ctx.fillRect(W - WALL_T - 1, WALL_T, 1, H - WALL_T * 2);

  for (const o of currentRoom.obstacles) {
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = '#2a2a4e';
    ctx.fillRect(o.x, o.y, o.w, 1);
    ctx.fillRect(o.x, o.y, 1, o.h);
    ctx.fillRect(o.x + o.w - 1, o.y, 1, o.h);
    ctx.fillRect(o.x, o.y + o.h - 1, o.w, 1);
  }

  const OFFER_STYLE = {
    normal:  { icon: '▣', color: '#33dddd' },
    special: { icon: '◆', color: '#ffaa33' },
    heal:    { icon: '✚', color: '#66ffaa' },
    amplify: { icon: '⟳', color: '#cc88ff' },
  };
  const doorActive = roomState === 'cleared';
  const hasOffers = doors.some(dd => dd.offer);
  const doorPulse = Math.sin(time * 4) * 0.3 + 0.7;
  for (const d of doors) {
    // On offer floors, only reward doors are usable; plain ones stay locked.
    const active = doorActive && (!hasOffers || d.offer);
    ctx.fillStyle = active ? '#223344' : '#111822';
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = active ? `rgba(51,170,170,${doorPulse})` : '#1a2233';
    if (d.dir === 'north' || d.dir === 'south') {
      ctx.fillRect(d.x + 2, d.y + (d.dir === 'north' ? d.h - 2 : 0), d.w - 4, 2);
    } else {
      ctx.fillRect(d.x + (d.dir === 'west' ? d.w - 2 : 0), d.y + 2, 2, d.h - 4);
    }
    // Offer icon floating just inside the door, Hades-style
    if (d.offer && doorActive) {
      const st = OFFER_STYLE[d.offer];
      if (st) {
        const off = 16;
        const tx = d.ix + (d.dir === 'west' ? off : d.dir === 'east' ? -off : 0);
        const ty = d.iy + (d.dir === 'north' ? off : d.dir === 'south' ? -off : 0);
        ctx.globalAlpha = 0.55 + doorPulse * 0.45;
        ctx.fillStyle = st.color;
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(st.icon, Math.floor(tx), Math.floor(ty) + 4);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }
    }
  }
}

function drawBullets() {
  for (const b of bullets) {
    const alpha = Math.min(1, b.life / (BULLET_LIFE * 0.3));
    ctx.globalAlpha = alpha;
    // Drawn size tracks the hitbox radius (min 2px so normal bullets look the same)
    const d = Math.max(2, Math.round(b.radius * 2));
    const off = Math.floor(d / 2);
    ctx.fillStyle = '#ff6688';
    ctx.fillRect(Math.floor(b.x) - off, Math.floor(b.y) - off, d, d);
    ctx.fillStyle = '#ffccdd';
    const hi = Math.max(1, d - 2);
    ctx.fillRect(Math.floor(b.x) - Math.floor(hi / 2), Math.floor(b.y) - Math.floor(hi / 2), hi, hi);
  }
  ctx.globalAlpha = 1;

  for (const b of enemyBullets) {
    const alpha = Math.min(1, b.life / (ENEMY_BULLET_LIFE * 0.3));
    ctx.globalAlpha = alpha;
    // Color-code by behavior so threats read at a glance
    let core, hi, bump = 0;
    if (b.oilGlob) {
      core = '#8855cc'; hi = '#bb99ee'; bump = 1;  // oil glob — purple
    } else if (b.homing) {
      core = '#ff44dd'; hi = '#ffaaf0'; bump = 1;  // homing missiles — magenta
    } else if (b.bounces > 0) {
      core = '#33ddff'; hi = '#aaf0ff';            // sniper/ricochet — cyan
    } else if (b.heavy) {
      core = '#ff8844'; hi = '#ffcc88'; bump = 1;  // heavy shells — orange
    } else {
      core = '#ff6633'; hi = '#ffaa66';            // standard
    }
    // Drawn size tracks hitbox radius (min 2px), plus a small bump for big shots
    const d = Math.max(2, Math.round(b.radius * 2)) + bump;
    const off = Math.floor(d / 2);
    ctx.fillStyle = core;
    ctx.fillRect(Math.floor(b.x) - off, Math.floor(b.y) - off, d, d);
    ctx.fillStyle = hi;
    const hd = Math.max(1, d - 2);
    ctx.fillRect(Math.floor(b.x) - Math.floor(hd / 2), Math.floor(b.y) - Math.floor(hd / 2), hd, hd);
  }
  ctx.globalAlpha = 1;
}

function drawParticlesAndTrail() {
  for (const t of ship.trail) {
    const alpha = t.life / t.maxLife;
    ctx.globalAlpha = alpha * 0.6; ctx.fillStyle = t.color;
    const s = 1 + alpha * 2;
    ctx.fillRect(Math.floor(t.x - s/2), Math.floor(t.y - s/2), s, s);
  }
  ctx.globalAlpha = 1;
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha; ctx.fillStyle = p.color;
    ctx.fillRect(Math.floor(p.x), Math.floor(p.y),
      Math.ceil(p.size * alpha), Math.ceil(p.size * alpha));
  }
  ctx.globalAlpha = 1;
}

function drawVelocityIndicator() {
  const spd = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (spd > 15) {
    const vAngle = Math.atan2(ship.vy, ship.vx);
    ctx.globalAlpha = Math.min(1, spd / ship.maxSpeed) * 0.4;
    ctx.fillStyle = '#44aaff';
    for (let i = 1; i <= 3; i++) {
      const d = 12 + i * 4;
      ctx.fillRect(
        Math.floor(ship.x + Math.cos(vAngle) * d),
        Math.floor(ship.y + Math.sin(vAngle) * d), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}

function drawBossBar() {
  const boss = enemies.find(e => e.isBoss);
  if (!boss) return;

  const barW = 300;
  const barH = 8;
  const bx = (canvas.width - barW) / 2;
  const by = 30;

  // Background
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(bx, by, barW, barH);

  // HP fill — colors come from the boss's table entry
  const def = BOSS_DEFS_BY_KEY[boss.bossType];
  const hpRatio = boss.hp / boss.maxHp;
  const barColor = boss.phase === 2 ? def.phase2Color : def.barColor;
  ctx.fillStyle = barColor;
  ctx.fillRect(bx, by, Math.floor(barW * hpRatio), barH);

  // Phase 2 indicator
  ctx.fillStyle = '#556677';
  ctx.fillRect(bx + Math.floor(barW * 0.5), by, 1, barH);

  // Label — name from the def, with a numeral on repeat visits (REAVER II...)
  ctx.fillStyle = def.barColor;
  ctx.font = '10px monospace';
  ctx.textAlign = 'center';
  const numeral = ['', ' II', ' III', ' IV', ' V', ' VI'][boss.loop] || ' +';
  ctx.fillText(def.name + (boss.loop ? numeral : ''), canvas.width / 2, by - 6);
  ctx.textAlign = 'left';
}

function drawHUD() {
  const spd = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  const hudY = canvas.height - 40;
  const hudX = 16;
  ctx.font = '10px monospace';

  ctx.fillStyle = '#33aaaa';
  ctx.fillText(`FLOOR ${floor}`, hudX, hudY - 16);
  if (hardcoreMode) {
    ctx.fillStyle = '#ff3355';
    ctx.fillText('☠ HC', hudX, hudY - 30);
  }

  if (roomState === 'combat') {
    const boss = enemies.find(e => e.isBoss);
    if (boss) {
      ctx.fillStyle = '#ffaa33';
      ctx.fillText('⚠ BOSS', hudX + 70, hudY - 16);
    } else {
      ctx.fillStyle = '#ff6633';
      ctx.fillText(`HOSTILES ${enemies.length}`, hudX + 70, hudY - 16);
    }
  } else if (roomState === 'cleared') {
    ctx.fillStyle = '#33aa66';
    ctx.fillText('CLEARED', hudX + 70, hudY - 16);
  }

  ctx.fillStyle = '#556677';
  ctx.fillText('HULL', hudX, hudY);
  for (let i = 0; i < ship.maxHp; i++) {
    ctx.fillStyle = i < ship.hp ? '#ff4466' : '#1a1a2e';
    ctx.fillRect(hudX + 32 + i * 14, hudY - 8, 10, 10);
    ctx.strokeStyle = '#334455';
    ctx.strokeRect(hudX + 32 + i * 14, hudY - 8, 10, 10);
  }

  const dashReady = ship.dashCooldown <= 0;
  ctx.fillStyle = dashReady ? '#44aaff' : '#223344';
  ctx.fillText(dashReady ? 'DASH ▣' : `DASH ${ship.dashCooldown.toFixed(1)}`, hudX + 120, hudY);

  ctx.fillStyle = '#556677';
  ctx.fillText(`SPD ${Math.floor((spd / ship.maxSpeed) * 100)}%`, hudX + 210, hudY);

  const headingDeg = Math.floor(((ship.angle * 180 / Math.PI) + 360) % 360);
  ctx.fillText(`HDG ${headingDeg}°`, hudX + 290, hudY);

  ctx.fillStyle = '#ff4466';
  ctx.fillText(`ARC ±${Math.floor(ship.aimArc * 180 / Math.PI)}°`, hudX + 370, hudY);

  const controlsText = inputMode === 'gamepad'
    ? `L-STICK <span style="color:#4a5a6a">rotate</span> &nbsp; LT <span style="color:#4a5a6a">thrust</span> &nbsp; R-STICK <span style="color:#4a5a6a">aim</span> &nbsp; RT <span style="color:#4a5a6a">shoot</span> &nbsp; A <span style="color:#4a5a6a">dash</span> &nbsp; B <span style="color:#4a5a6a">brake</span>`
    : `W <span style="color:#4a5a6a">thrust</span> &nbsp; A/D <span style="color:#4a5a6a">rotate</span> &nbsp; S <span style="color:#4a5a6a">brake</span> &nbsp; MOUSE <span style="color:#4a5a6a">aim</span> &nbsp; CLICK <span style="color:#4a5a6a">shoot</span> &nbsp; SPACE <span style="color:#4a5a6a">dash</span> &nbsp; +/- <span style="color:#4a5a6a">zoom</span>`;
  uiEl.innerHTML = controlsText;
}
