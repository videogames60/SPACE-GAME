// ============================================================
//  ENEMIES — spawning, AI, damage
//
//  ── HOW TO ADD A NEW ENEMY ──────────────────────────────
//  1. Add its tuning constants to config.js (HP, SIZE, etc.)
//  2. Write an update<Type>(e, dt, W, H) AI function below.
//  3. Write a draw<Type>(ctx, e, flash) function in renderer.js.
//  4. Add ONE entry to ENEMY_DEFS at the bottom of this file.
//  5. Add ONE row to SPAWN_TABLE in config.js (cost/minFloor/maxFloor).
//
//  That's it — spawnEnemy, updateEnemies, drawEnemy, spawn
//  distance, and death color all read from ENEMY_DEFS. There
//  is no switch statement to update and no way to half-wire a
//  type. (The boss is handled separately, further down.)
// ============================================================

function isSpawnClear(cx, cy, cr) {
  if (cx - cr < WALL_T || cx + cr > currentRoom.w - WALL_T) return false;
  if (cy - cr < WALL_T || cy + cr > currentRoom.h - WALL_T) return false;
  for (const o of currentRoom.obstacles) {
    if (circleRect(cx, cy, cr + 4, o.x, o.y, o.w, o.h)) return false;
  }
  return true;
}

function spawnEnemy(type) {
  const def = ENEMY_DEFS[type];
  if (!def) return;

  const W = currentRoom.w, H = currentRoom.h;
  const margin = 60;
  const size = def.size;
  const minDist = def.spawnDist;

  let ex, ey, attempts = 0;
  do {
    ex = margin + Math.random() * (W - margin * 2);
    ey = margin + Math.random() * (H - margin * 2);
    attempts++;
  } while (attempts < 100 && (
    Math.hypot(ex - ship.x, ey - ship.y) < minDist ||
    !isSpawnClear(ex, ey, size + 2)
  ));

  // Common fields every enemy has, plus any type-specific fields
  // contributed by the def's init() factory.
  const e = {
    id: nextEnemyId++,
    x: ex, y: ey, vx: 0, vy: 0,
    flashTimer: 0,
    angle: Math.random() * Math.PI * 2,
    type,
    hp: def.hp, maxHp: def.hp,
    size: def.size,
    ...(def.init ? def.init() : {}),
  };
  enemies.push(e);
}

function spawnBoss(bossIndex) {
  const W = currentRoom.w, H = currentRoom.h;

  // Which boss? Array position = boss floor order (0 → floor 10, 1 → floor 20...).
  // Past the end of the roster we loop back around with scaled-up HP so the
  // infinite stretch never runs out of bosses.
  const slot = bossIndex % BOSS_DEFS.length;
  const loop = Math.floor(bossIndex / BOSS_DEFS.length);
  const def = BOSS_DEFS[slot];

  const hp = Math.round(def.hp * Math.pow(BOSS_LOOP_HP_MULT, loop)) + bossIndex * 10;

  // Multi-entity bosses (e.g. the Twin Aces) provide their own spawn that
  // pushes several linked entities sharing an HP pool.
  if (def.spawn) { def.spawn(def, bossIndex, loop, hp, W, H); return; }

  enemies.push({
    id: nextEnemyId++,
    type: 'boss', bossType: def.key,
    x: W / 2, y: H / 3, vx: 0, vy: 0,
    hp, maxHp: hp,
    size: def.size, angle: Math.PI / 2,
    phase: 1, flashTimer: 0, isBoss: true,
    bossIndex, loop,
    ...(def.init ? def.init() : {}),
  });
}

// ============================================================
//  UPDATE
// ============================================================
function updateEnemies(dt) {
  const W = currentRoom.w, H = currentRoom.h;
  for (const e of enemies) {
    if (e.flashTimer > 0) e.flashTimer -= dt;
    // Chill/freeze: slowed enemies experience scaled time — movement, firing,
    // contact damage all slow together. slowFactor 0 = fully frozen.
    let edt = dt;
    if (e.slowTimer > 0) {
      e.slowTimer -= dt;
      edt = dt * (e.slowFactor != null ? e.slowFactor : 0.5);
      if (e.slowFactor === 0 && Math.random() < 0.12) {
        spawnParticles(e.x, e.y, 1, '#aaeeff', 20, 0.3);
      }
    }
    if (e.isBoss) {
      BOSS_DEFS_BY_KEY[e.bossType].update(e, edt, W, H);
    } else {
      ENEMY_DEFS[e.type].update(e, edt, W, H);
    }
  }
  separateEnemies();

  // Pool cleanup: linked bosses die together when their shared pool empties,
  // and phase-2 sacrifices flagged (_removeMe) by updateTwinBoss are removed
  // here — never mid-iteration.
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if ((e.hpPool && e.hpPool.hp <= 0) || e._removeMe) {
      spawnParticles(e.x, e.y, 30, '#ffaa33', 200, 0.6);
      spawnParticles(e.x, e.y, 18, e.twin === 'viper' ? '#ff5544' : '#aa66ff', 150, 0.5);
      enemies.splice(i, 1);
    }
  }
}

function separateEnemies() {
  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i], b = enemies[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.size + b.size + 2;
      if (dist < minDist && dist > 0.01) {
        const push = (minDist - dist) / 2;
        const nx = dx / dist, ny = dy / dist;
        if (a.isBoss)      { b.x += nx * push * 2; b.y += ny * push * 2; }
        else if (b.isBoss) { a.x -= nx * push * 2; a.y -= ny * push * 2; }
        else { a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; }
      }
    }
  }
}

// --- Shared helpers ---
function bounceWalls(e, W, H) {
  if (e.x < WALL_T + e.size)     { e.x = WALL_T + e.size;     e.vx *= -0.5; }
  if (e.x > W - WALL_T - e.size) { e.x = W - WALL_T - e.size; e.vx *= -0.5; }
  if (e.y < WALL_T + e.size)     { e.y = WALL_T + e.size;     e.vy *= -0.5; }
  if (e.y > H - WALL_T - e.size) { e.y = H - WALL_T - e.size; e.vy *= -0.5; }
}

function bounceObstacles(e) {
  for (const o of currentRoom.obstacles) {
    if (!circleRect(e.x, e.y, e.size, o.x, o.y, o.w, o.h)) continue;
    const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
    const dx = e.x - cx, dy = e.y - cy;
    const dist = Math.hypot(dx, dy) || 1;
    e.x += (dx / dist) * (e.size - dist + 1);
    e.y += (dy / dist) * (e.size - dist + 1);
  }
}

function capSpeed(e, max) {
  const spd = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
  if (spd > max) { e.vx = (e.vx / spd) * max; e.vy = (e.vy / spd) * max; }
}

function contactDamage(e, dmg) {
  if (Math.hypot(ship.x - e.x, ship.y - e.y) < e.size + SHIP_RADIUS) damageShip(dmg);
}

// ============================================================
//  ENEMY TYPES  (AI update functions)
// ============================================================

function updateDrone(e, dt, W, H) {
  const a = Math.atan2(ship.y - e.y, ship.x - e.x);
  e.angle = a;
  e.vx += Math.cos(a) * DRONE_SPEED * 2 * dt;
  e.vy += Math.sin(a) * DRONE_SPEED * 2 * dt;
  capSpeed(e, DRONE_SPEED);
  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);
  contactDamage(e, DRONE_DAMAGE);
}

// --- MEDIUM DRONE: yheftier drone — same chase behavior, own stats ---
function updateMediumDrone(e, dt, W, H) {
  const a = Math.atan2(ship.y - e.y, ship.x - e.x);
  e.angle = a;
  e.vx += Math.cos(a) * MEDIUMDRONE_SPEED * 2 * dt;
  e.vy += Math.sin(a) * MEDIUMDRONE_SPEED * 2 * dt;
  capSpeed(e, MEDIUMDRONE_SPEED);
  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);
  contactDamage(e, MEDIUMDRONE_DAMAGE);
}

function updateTurret(e, dt) {
  e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);
  e.fireTimer -= dt;
  if (e.fireTimer <= 0) {
    fireEnemyBullet(e);
    e.fireTimer = TURRET_FIRE_RATE * (0.8 + Math.random() * 0.4);
  }
}

// --- BOMBARD: stationary turret reskin that lobs one big, slow, fat shot ---
function updateBombard(e, dt) {
  e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);
  e.fireTimer -= dt;
  if (e.fireTimer <= 0) {
    const a = e.angle;
    const bx = e.x + Math.cos(a) * (e.size + 4);
    const by = e.y + Math.sin(a) * (e.size + 4);
    enemyBullets.push(makeBullet(bx, by,
      Math.cos(a) * BOMBARD_BULLET_SPEED,
      Math.sin(a) * BOMBARD_BULLET_SPEED,
      BOMBARD_BULLET_LIFE, 'enemy',
      { radius: BOMBARD_BULLET_RADIUS, heavy: true }
    ));
    spawnDirectionalParticles(bx, by, a, 0.6, 6, '#ffaa44', 70, 0.15);
    e.fireTimer = BOMBARD_FIRE_RATE * (0.85 + Math.random() * 0.3);
  }
  contactDamage(e, BOMBARD_DAMAGE);
}

function updateHeavy(e, dt, W, H) {
  const a = Math.atan2(ship.y - e.y, ship.x - e.x);
  e.angle = a;
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  if (dist > 140) {
    e.vx += Math.cos(a) * HEAVY_SPEED * 2 * dt;
    e.vy += Math.sin(a) * HEAVY_SPEED * 2 * dt;
  } else {
    e.vx *= 0.95; e.vy *= 0.95;
  }
  capSpeed(e, HEAVY_SPEED);
  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);
  e.fireTimer -= dt;
  if (e.fireTimer <= 0) {
    fireHeavyBullet(e);
    e.fireTimer = HEAVY_FIRE_RATE * (0.85 + Math.random() * 0.3);
  }
  contactDamage(e, HEAVY_DAMAGE);
}

function updateDasher(e, dt, W, H) {
  const toPlayer = Math.atan2(ship.y - e.y, ship.x - e.x);
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  e.stateTimer -= dt;

  if (e.state === 'orbit') {
    let moveAngle = toPlayer + Math.PI / 2;
    if (dist > 150) moveAngle = toPlayer;
    else if (dist < 80) moveAngle = toPlayer + Math.PI;
    e.vx += Math.cos(moveAngle) * DASHER_ORBIT_SPEED * 3 * dt;
    e.vy += Math.sin(moveAngle) * DASHER_ORBIT_SPEED * 3 * dt;
    capSpeed(e, DASHER_ORBIT_SPEED);
    e.angle = toPlayer;
    if (e.stateTimer <= 0) {
      e.state = 'charge';
      e.chargeAngle = toPlayer;
      e.stateTimer = 0.3;
      spawnParticles(e.x, e.y, 6, '#ff4466', 80, 0.15);
    }
  } else {
    e.vx = Math.cos(e.chargeAngle) * DASHER_CHARGE_SPEED;
    e.vy = Math.sin(e.chargeAngle) * DASHER_CHARGE_SPEED;
    e.angle = e.chargeAngle;
    spawnDirectionalParticles(e.x - Math.cos(e.chargeAngle) * 4, e.y - Math.sin(e.chargeAngle) * 4,
      e.chargeAngle + Math.PI, 0.5, 1, '#ff6688', 60, 0.12);
    contactDamage(e, DASHER_DAMAGE);
    if (e.stateTimer <= 0) {
      e.state = 'orbit';
      e.stateTimer = 2.0 + Math.random() * 1.5;
      e.vx *= 0.3; e.vy *= 0.3;
    }
  }

  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);
  if (e.state === 'orbit') contactDamage(e, 1);
}

// --- SNIPER: charges up, fires fast ricochet shot ---
function updateSniper(e, dt) {
  e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);

  e.chargeTimer -= dt;
  if (e.chargeTimer > 0) {
    // Charging — track player, build up charge indicator
    e.charging = true;
    e.chargeProgress = 1 - (e.chargeTimer / SNIPER_CHARGE_TIME);
  } else {
    // Fire!
    e.charging = false;
    e.chargeProgress = 0;

    const a = e.angle;
    const bx = e.x + Math.cos(a) * (e.size + 4);
    const by = e.y + Math.sin(a) * (e.size + 4);

    enemyBullets.push(makeBullet(bx, by,
      Math.cos(a) * SNIPER_BULLET_SPEED,
      Math.sin(a) * SNIPER_BULLET_SPEED,
      SNIPER_BULLET_LIFE, 'enemy',
      { bounces: SNIPER_BOUNCES }
    ));

    spawnDirectionalParticles(bx, by, a, 0.2, 5, '#44ffaa', 150, 0.15);
    spawnParticles(e.x, e.y, 4, '#44ffaa', 40, 0.1);

    // Reset charge
    e.chargeTimer = SNIPER_CHARGE_TIME * (0.8 + Math.random() * 0.4);
  }
}

// --- MISSILE LAUNCHER: slow-moving, fires homing missiles ---
function updateMissileLauncher(e, dt, W, H) {
  e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);

  // Very slow drift (uses MISSILE_LAUNCHER_SPEED / _MAXSPEED from config)
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  if (dist > 200) {
    e.vx += Math.cos(e.angle) * MISSILE_LAUNCHER_SPEED * dt;
    e.vy += Math.sin(e.angle) * MISSILE_LAUNCHER_SPEED * dt;
  } else {
    e.vx *= 0.97; e.vy *= 0.97;
  }
  capSpeed(e, MISSILE_LAUNCHER_MAXSPEED);
  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);

  // Fire homing missile
  e.fireTimer -= dt;
  if (e.fireTimer <= 0) {
    const a = e.angle;
    const bx = e.x + Math.cos(a) * (e.size + 3);
    const by = e.y + Math.sin(a) * (e.size + 3);

    enemyBullets.push(makeBullet(bx, by,
      Math.cos(a) * MISSILE_SPEED,
      Math.sin(a) * MISSILE_SPEED,
      MISSILE_LIFE, 'enemy',
      { homing: true, homingRate: MISSILE_HOMING_RATE, heavy: true }
    ));

    spawnDirectionalParticles(bx, by, a, 0.5, 4, '#ff8844', 60, 0.12);
    e.fireTimer = MISSILE_FIRE_RATE * (0.8 + Math.random() * 0.4);
  }

  contactDamage(e, 1);
}

// --- LANCER: stationary beam turret — track → lock → fire ---
// Same readable grammar as the VIPER's Laser Lance (floor-40 boss): the beam
// follows you faintly, then FREEZES and brightens (your cue to move), then
// fires along the frozen line. It punishes standing still, never reacting.
function updateLancer(e, dt) {
  const toPlayer = Math.atan2(ship.y - e.y, ship.x - e.x);
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  e.lanceTimer -= dt;

  switch (e.lanceState) {
    case 'idle':
      e.angle = toPlayer;
      // Only start a cycle when the player is close enough to be hittable.
      if (e.lanceTimer <= 0 && dist < LANCER_RANGE) {
        e.lanceState = 'track';
        e.lanceTimer = LANCER_TRACK_TIME;
      }
      break;
    case 'track':
      e.lanceAngle = toPlayer;          // beam follows the player (faint)
      e.angle = toPlayer;
      if (e.lanceTimer <= 0) {
        e.lanceState = 'lock';          // beam FREEZES — dodge window
        e.lanceTimer = LANCER_LOCK_TIME;
      }
      break;
    case 'lock':
      // Angle intentionally NOT updated — the frozen line is the promise.
      if (e.lanceTimer <= 0) {
        e.lanceState = 'fire';
        e.lanceTimer = LANCER_FIRE_TIME;
        e.lanceHit = false;
      }
      break;
    case 'fire': {
      if (!e.lanceHit) {
        // Sample points along the beam so the whole line connects.
        const samples = 10;
        for (let s = 1; s <= samples; s++) {
          const r = (LANCER_BEAM_LEN / samples) * s;
          const px = e.x + Math.cos(e.lanceAngle) * r;
          const py = e.y + Math.sin(e.lanceAngle) * r;
          if (Math.hypot(ship.x - px, ship.y - py) < LANCER_BEAM_WIDTH + SHIP_RADIUS) {
            damageShip(LANCER_DAMAGE);
            e.lanceHit = true;
            break;
          }
        }
      }
      if (Math.random() < 0.7) {
        const r = LANCER_BEAM_LEN * Math.random();
        spawnParticles(e.x + Math.cos(e.lanceAngle) * r,
                       e.y + Math.sin(e.lanceAngle) * r, 1, '#ff8899', 25, 0.1);
      }
      if (e.lanceTimer <= 0) {
        e.lanceState = 'idle';
        e.lanceTimer = LANCER_COOLDOWN * (0.85 + Math.random() * 0.3);
      }
      break;
    }
  }
}

// --- DEADEYE: kiting marksman that leads its shots ---
// Every other enemy aims at where you ARE; the Deadeye solves an intercept
// and aims at where you're GOING — the counter is changing speed/direction,
// not just strafing. A ghost reticle at the predicted point telegraphs it.
function updateDeadeye(e, dt, W, H) {
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);

  // Keep a marksman's distance: back off when crowded, close when far,
  // otherwise drift a slow strafe so it isn't a free stationary target.
  let moveAngle = null;
  const toPlayer = Math.atan2(ship.y - e.y, ship.x - e.x);
  if (dist < DEADEYE_NEAR)      moveAngle = toPlayer + Math.PI;
  else if (dist > DEADEYE_FAR)  moveAngle = toPlayer;
  else                          moveAngle = toPlayer + Math.PI / 2 * e.strafeDir;
  e.vx += Math.cos(moveAngle) * DEADEYE_SPEED * 2 * dt;
  e.vy += Math.sin(moveAngle) * DEADEYE_SPEED * 2 * dt;
  capSpeed(e, DEADEYE_SPEED);
  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);
  e.strafeTimer -= dt;
  if (e.strafeTimer <= 0) { e.strafeDir *= -1; e.strafeTimer = 1.5 + Math.random() * 2; }

  // Two-pass intercept solve: where will the ship be when the bullet arrives?
  let t = dist / DEADEYE_BULLET_SPEED;
  let px = ship.x + ship.vx * t * DEADEYE_LEAD;
  let py = ship.y + ship.vy * t * DEADEYE_LEAD;
  t = Math.hypot(px - e.x, py - e.y) / DEADEYE_BULLET_SPEED;
  px = clamp(ship.x + ship.vx * t * DEADEYE_LEAD, WALL_T, W - WALL_T);
  py = clamp(ship.y + ship.vy * t * DEADEYE_LEAD, WALL_T, H - WALL_T);
  e.aimX = px; e.aimY = py;                     // renderer draws the reticle here
  e.angle = Math.atan2(py - e.y, px - e.x);

  e.fireTimer -= dt;
  e.windingUp = e.fireTimer < DEADEYE_WINDUP;   // reticle brightens (dodge cue)
  if (e.fireTimer <= 0) {
    const a = e.angle;
    const bx = e.x + Math.cos(a) * (e.size + 4);
    const by = e.y + Math.sin(a) * (e.size + 4);
    enemyBullets.push(makeBullet(bx, by,
      Math.cos(a) * DEADEYE_BULLET_SPEED,
      Math.sin(a) * DEADEYE_BULLET_SPEED,
      DEADEYE_BULLET_LIFE, 'enemy'
    ));
    spawnDirectionalParticles(bx, by, a, 0.25, 4, '#ffee66', 120, 0.12);
    e.fireTimer = DEADEYE_FIRE_RATE * (0.85 + Math.random() * 0.3);
  }

  contactDamage(e, 1);
}

// --- OILER: lobs a glob that bursts into a slippery oil slick ---
// The glob's fuse is set so it lands where you WERE at fire time: it bursts
// there (small AoE damage — see OIL_SPLASH_*) and leaves a puddle. The
// puddle itself only slips (ship.js); the room shrinks, it doesn't bite.
function updateOiler(e, dt) {
  e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);
  e.fireTimer -= dt;
  if (e.fireTimer <= 0) {
    const a = e.angle;
    const bx = e.x + Math.cos(a) * (e.size + 4);
    const by = e.y + Math.sin(a) * (e.size + 4);
    const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
    // Fuse = flight time to the player's current spot (capped).
    const fuse = Math.min(dist / OIL_GLOB_SPEED, OIL_GLOB_MAX_LIFE);
    enemyBullets.push(makeBullet(bx, by,
      Math.cos(a) * OIL_GLOB_SPEED,
      Math.sin(a) * OIL_GLOB_SPEED,
      fuse, 'enemy',
      {
        radius: OIL_GLOB_RADIUS, heavy: true, oilGlob: true,
        explodeRadius: OIL_SPLASH_RADIUS, explodeDamage: OIL_SPLASH_DAMAGE,
        oilPuddle: OIL_PUDDLE_RADIUS, detonateOnExpiry: true,
      }
    ));
    spawnDirectionalParticles(bx, by, a, 0.6, 5, '#8855cc', 60, 0.15);
    e.fireTimer = OILER_FIRE_RATE * (0.85 + Math.random() * 0.3);
  }
  contactDamage(e, 1);
}

// ============================================================
//  BOSSES
//
//  ── HOW TO ADD A NEW BOSS ───────────────────────────────
//  1. Add its tuning constants to config.js.
//  2. Write update<Name>Boss(e, dt, W, H) here and
//     draw<Name>Boss(ctx, e, flash) in renderer.js.
//  3. Add ONE entry to BOSS_DEFS in initBossDefs() below.
//  Array position = boss floor (index 0 → floor 10, index 1 →
//  floor 20...). Past the end, the roster loops with scaled HP.
// ============================================================

// --- Boss 0 "SENTINEL": the original — wanders and fires bullet bursts ---
function updateArtilleryBoss(e, dt, W, H) {
  e.angle = Math.atan2(ship.y - e.y, ship.x - e.x);

  if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
    e.phase = 2;
    spawnParticles(e.x, e.y, 20, '#ff4466', 150, 0.5);
    if (!e.addsSpawned) {
      e.addsSpawned = true;
      for (let i = 0; i < 2 + e.bossIndex; i++) spawnEnemy('drone');
    }
  }

  e.moveTimer -= dt;
  if (e.moveTimer <= 0) { e.moveAngle = Math.random() * Math.PI * 2; e.moveTimer = 2 + Math.random() * 2; }
  const ms = 30 + e.bossIndex * 10;
  e.vx += Math.cos(e.moveAngle) * ms * dt; e.vy += Math.sin(e.moveAngle) * ms * dt;
  e.vx *= 0.98; e.vy *= 0.98;
  e.x += e.vx * dt; e.y += e.vy * dt;
  const m = e.size + WALL_T + 20;
  e.x = clamp(e.x, m, W - m); e.y = clamp(e.y, m, H - m);

  const interval = e.phase === 1 ? 1.2 - e.bossIndex * 0.1 : 0.7 - e.bossIndex * 0.05;
  e.fireTimer -= dt;
  if (e.fireTimer <= 0) {
    e.burstCount++;
    if (e.burstCount <= 3) {
      fireEnemyBullet(e);
      e.fireTimer = 0.15;
    } else if (e.phase === 2 && e.burstCount <= 6) {
      for (let s = -2; s <= 2; s++) {
        const a = e.angle + s * 0.25;
        enemyBullets.push(makeBullet(
          e.x + Math.cos(a) * e.size, e.y + Math.sin(a) * e.size,
          Math.cos(a) * TURRET_BULLET_SPEED * 0.8, Math.sin(a) * TURRET_BULLET_SPEED * 0.8,
          ENEMY_BULLET_LIFE, 'enemy'
        ));
      }
      spawnDirectionalParticles(e.x, e.y, e.angle, 1.0, 5, '#ff6633', 80, 0.15);
      e.fireTimer = 0.3;
    } else {
      e.burstCount = 0;
      e.fireTimer = interval;
    }
  }
  contactDamage(e, 2);
}

// --- Boss 1 "REAVER": burst-dashes at the player, then swings a big blade ---
//
//  State machine:  approach → windup → swing → recover → approach ...
//  From range he may instead TORNADO: tornado_windup → tornado (spinning
//  charge, soft homing) → recover on a miss/wall, or `stunned` if he slams
//  into a pillar — the big punish window, baited by cutting behind one.
//  The blade only damages during `swing`. We sample points ALONG the blade
//  (not just the tip) so the whole sweep connects. `bladeAngle` is the live
//  world-space angle of the sword; the renderer reads it so the stick is
//  drawn exactly where the hitbox is.
function updateSwordBoss(e, dt, W, H) {
  const toPlayer = Math.atan2(ship.y - e.y, ship.x - e.x);
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  e.stateTimer -= dt;

  // Phase 2 at half HP: faster approach and swings, shorter recovery.
  if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
    e.phase = 2;
    spawnParticles(e.x, e.y, 24, '#ffcc44', 160, 0.5);
  }
  const phaseMult = e.phase === 2 ? 1.25 : 1;

  switch (e.state) {
    case 'approach': {
      // Decide ONCE per approach whether this chase becomes a tornado.
      if (e.tornadoRoll == null) {
        e.tornadoRoll = Math.random() < SWORD_TORNADO_CHANCE * (e.phase === 2 ? 1.5 : 1);
      }
      e.vx += Math.cos(toPlayer) * SWORD_APPROACH_ACCEL * phaseMult * dt;
      e.vy += Math.sin(toPlayer) * SWORD_APPROACH_ACCEL * phaseMult * dt;
      capSpeed(e, SWORD_APPROACH_SPEED * phaseMult);
      e.angle = toPlayer;
      // TORNADO fires from range after a short beat of normal chasing
      // (0.4s, so it never spins up instantly out of recover).
      if (e.tornadoRoll && dist > SWORD_TORNADO_RANGE && e.stateTimer < 2.6) {
        e.state = 'tornado_windup';
        e.stateTimer = SWORD_TORNADO_WINDUP;
        e.tornadoRoll = null;
      }
      // Close enough (or chased too long) → wind up a normal swing.
      else if (dist < SWORD_ENGAGE_RANGE || e.stateTimer <= 0) {
        e.state = 'windup';
        e.stateTimer = SWORD_WINDUP_TIME / phaseMult;
        e.swingDir = Math.random() < 0.5 ? 1 : -1;      // sweep left or right
        e.bladeAngle = toPlayer - e.swingDir * SWORD_SWING_ARC * SWORD_SWING_BACK;
        e.aimAtWindup = toPlayer;
        e.tornadoRoll = null;
      }
      break;
    }
    case 'windup': {
      // Telegraph: keep CREEPING toward the player while charging (braking to
      // a stop made plain backpedaling a free dodge), sword held reared back.
      e.vx += Math.cos(toPlayer) * SWORD_APPROACH_ACCEL * 0.7 * dt;
      e.vy += Math.sin(toPlayer) * SWORD_APPROACH_ACCEL * 0.7 * dt;
      capSpeed(e, SWORD_CREEP_SPEED);
      e.aimAtWindup += angleDiff(toPlayer, e.aimAtWindup) * Math.min(1, 4 * dt);
      e.angle = e.aimAtWindup;
      e.bladeAngle = e.aimAtWindup - e.swingDir * SWORD_SWING_ARC * SWORD_SWING_BACK;
      // Warning sparks at the blade tip.
      if (Math.random() < 0.3) {
        const tx = e.x + Math.cos(e.bladeAngle) * SWORD_BLADE_LEN;
        const ty = e.y + Math.sin(e.bladeAngle) * SWORD_BLADE_LEN;
        spawnParticles(tx, ty, 2, '#ffdd66', 30, 0.15);
      }
      if (e.stateTimer <= 0) {
        e.state = 'swing';
        e.stateTimer = SWORD_SWING_TIME / phaseMult;
        e.swingLanded = false;   // the blade may hit the ship once per swing
        // LUNGE: burst forward along the locked windup aim. Deliberately NOT
        // scaled by phaseMult so a well-timed dash (230) can't be outrun... 
        // walking backward (max 190) can.
        e.vx = Math.cos(e.aimAtWindup) * SWORD_LUNGE_SPEED;
        e.vy = Math.sin(e.aimAtWindup) * SWORD_LUNGE_SPEED;
      }
      break;
    }
    case 'swing': {
      // Sweep the blade across the arc over the swing duration.
      const t = 1 - clamp(e.stateTimer / (SWORD_SWING_TIME / phaseMult), 0, 1);
      e.bladeAngle = e.aimAtWindup - e.swingDir * SWORD_SWING_ARC * SWORD_SWING_BACK
                     + e.swingDir * SWORD_SWING_ARC * t;
      // Keep a little forward push through the sweep; cap at lunge speed so
      // the initial burst carries instead of being clamped away.
      e.vx += Math.cos(e.angle) * 120 * dt;
      e.vy += Math.sin(e.angle) * 120 * dt;
      capSpeed(e, SWORD_LUNGE_SPEED);

      // BLADE HITBOX: sample points along the blade this frame.
      if (!e.swingLanded) {
        const samples = 6;
        for (let s = 1; s <= samples; s++) {
          const r = (SWORD_BLADE_LEN / samples) * s;
          const bx = e.x + Math.cos(e.bladeAngle) * r;
          const by = e.y + Math.sin(e.bladeAngle) * r;
          if (Math.hypot(ship.x - bx, ship.y - by) < SWORD_BLADE_WIDTH + SHIP_RADIUS) {
            damageShip(SWORD_SWING_DAMAGE);
            e.swingLanded = true;
            break;
          }
        }
      }
      // Motion trail along the blade.
      if (Math.random() < 0.8) {
        const r = SWORD_BLADE_LEN * (0.5 + Math.random() * 0.5);
        spawnParticles(e.x + Math.cos(e.bladeAngle) * r, e.y + Math.sin(e.bladeAngle) * r,
          1, '#ffee88', 20, 0.12);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = SWORD_RECOVER_TIME / phaseMult;
      }
      break;
    }
    case 'recover': {
      // Vulnerable pause — drift to a halt.
      e.vx *= 0.9; e.vy *= 0.9;
      e.angle = toPlayer;
      if (e.stateTimer <= 0) {
        e.state = 'approach';
        e.stateTimer = 3.0;   // max chase time before forcing a swing anyway
      }
      break;
    }
    case 'tornado_windup': {
      // Telegraph: plants his feet and spins the blade up. Dust = the tell.
      e.vx *= 0.85; e.vy *= 0.85;
      const rev = 1 - clamp(e.stateTimer / SWORD_TORNADO_WINDUP, 0, 1);
      e.bladeAngle += SWORD_TORNADO_SPIN * rev * 3 * dt;
      if (Math.random() < 0.5) spawnParticles(e.x, e.y, 1, '#ffcc44', 80, 0.2);
      if (e.stateTimer <= 0) {
        e.state = 'tornado';
        e.stateTimer = SWORD_TORNADO_TIME;
        e.tornadoHeading = toPlayer;
        e.spinHitCd = 0;
      }
      break;
    }
    case 'tornado': {
      // Spinning charge with SOFT homing: enough turn to track a straight
      // runner, slow enough that a late cut behind a pillar sends him into it.
      const turn = clamp(angleDiff(toPlayer, e.tornadoHeading),
                         -SWORD_TORNADO_TURN * dt, SWORD_TORNADO_TURN * dt);
      e.tornadoHeading += turn;
      e.vx = Math.cos(e.tornadoHeading) * SWORD_TORNADO_SPEED;
      e.vy = Math.sin(e.tornadoHeading) * SWORD_TORNADO_SPEED;
      e.angle = e.tornadoHeading;
      e.bladeAngle += SWORD_TORNADO_SPIN * dt;

      // Spinning blade hitbox — re-hit cooldown so one pass can't shred.
      e.spinHitCd -= dt;
      if (e.spinHitCd <= 0) {
        const samples = 6;
        for (let s = 1; s <= samples; s++) {
          const r = (SWORD_BLADE_LEN / samples) * s;
          const bx = e.x + Math.cos(e.bladeAngle) * r;
          const by = e.y + Math.sin(e.bladeAngle) * r;
          if (Math.hypot(ship.x - bx, ship.y - by) < SWORD_BLADE_WIDTH + SHIP_RADIUS) {
            damageShip(SWORD_SWING_DAMAGE);
            e.spinHitCd = 0.5;
            break;
          }
        }
      }
      // Blade blur trail.
      if (Math.random() < 0.8) {
        const r = SWORD_BLADE_LEN * (0.4 + Math.random() * 0.6);
        spawnParticles(e.x + Math.cos(e.bladeAngle) * r, e.y + Math.sin(e.bladeAngle) * r,
          1, '#ffee88', 25, 0.12);
      }

      // PILLAR CRASH → stunned. Body contact only (blade clips don't count),
      // slightly inflated so grazes register. The Bull skips bounceObstacles,
      // so nothing resolves the overlap before we can see it.
      for (const o of currentRoom.obstacles) {
        if (circleRect(e.x, e.y, e.size + 4, o.x, o.y, o.w, o.h)) {
          e.state = 'stunned';
          e.stateTimer = SWORD_STUN_TIME;
          e.vx = -Math.cos(e.tornadoHeading) * 140;   // bounce off the pillar
          e.vy = -Math.sin(e.tornadoHeading) * 140;
          spawnParticles(e.x, e.y, 28, '#ffcc44', 220, 0.5);
          spawnParticles(e.x, e.y, 10, '#ffffff', 120, 0.3);
          break;
        }
      }
      if (e.state !== 'tornado') break;

      // Arena wall = small opening (recover), pillar = the jackpot (stun).
      const wm = e.size + WALL_T + 5;
      const hitWall = e.x <= wm || e.x >= W - wm || e.y <= wm || e.y >= H - wm;
      if (hitWall || e.stateTimer <= 0) {
        e.state = 'recover';                          // tired even on a miss
        e.stateTimer = SWORD_RECOVER_TIME;
      }
      break;
    }
    case 'stunned': {
      // Dizzy: sword droops, sparks pop — THE window. Bigger than recover.
      e.vx *= 0.9; e.vy *= 0.9;
      e.bladeAngle += angleDiff(e.angle + Math.PI * 0.75, e.bladeAngle) * 3 * dt;
      if (Math.random() < 0.3) {
        spawnParticles(e.x + (Math.random() - 0.5) * e.size * 2,
                       e.y - e.size, 1, '#ffee88', 40, 0.4);
      }
      bounceObstacles(e);   // nudge out of the pillar he's embedded in
      if (e.stateTimer <= 0) {
        e.state = 'approach';
        e.stateTimer = 3.0;
      }
      break;
    }
  }

  e.x += e.vx * dt; e.y += e.vy * dt;
  const m = e.size + WALL_T + 4;
  e.x = clamp(e.x, m, W - m); e.y = clamp(e.y, m, H - m);

  // Body contact damage (separate from the blade; lighter).
  contactDamage(e, SWORD_CONTACT_DAMAGE);
}

// --- Boss 2 "WARDEN": frontal shield + greatsword juggernaut ---
//
//  Same approach → windup → swing → recover skeleton as REAVER, but the
//  fight is about the SHIELD (see inShieldArc in combat.js):
//   · approach — shield tracks the player SLOWLY; orbiting out-turns it,
//     so circling opens his back (rear hits get a damage bonus).
//   · windup/swing — shield angle LOCKS (he's committed): dash past the
//     lunge and you're behind both him and the shield.
//   · recover — long vulnerable pause, shield tracking at half rate.
//  Phase 2 (half HP): faster shield tracking, quicker swings, shorter
//  recovery — circling gets tight, baiting swings becomes the safer plan.
function updateWardenBoss(e, dt, W, H) {
  const toPlayer = Math.atan2(ship.y - e.y, ship.x - e.x);
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  e.stateTimer -= dt;
  if (e.shieldFlash > 0) e.shieldFlash -= dt;
  // Broken shield counts down, then comes back online with a flash.
  if (e.shieldDownTimer > 0) {
    e.shieldDownTimer -= dt;
    if (e.shieldDownTimer <= 0) {
      e.shieldHp = WARDEN_SHIELD_HP;
      e.shieldFlash = 0.25;
      spawnRingParticles(e.x, e.y, e.size + 10, 12, '#66ccff', 0.3);
    }
  }

  if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
    e.phase = 2;
    spawnParticles(e.x, e.y, 24, '#66ccff', 160, 0.5);
    spawnRingParticles(e.x, e.y, e.size + 8, 16, '#88ddff', 0.4);
  }
  const phaseMult = e.phase === 2 ? 1.25 : 1;
  const shieldTurn = e.phase === 2 ? WARDEN_SHIELD_TURN_P2 : WARDEN_SHIELD_TURN;

  // Shield tracking rate depends on state; 0 = locked.
  let track = shieldTurn;

  switch (e.state) {
    case 'approach': {
      e.vx += Math.cos(toPlayer) * WARDEN_APPROACH_ACCEL * phaseMult * dt;
      e.vy += Math.sin(toPlayer) * WARDEN_APPROACH_ACCEL * phaseMult * dt;
      capSpeed(e, WARDEN_APPROACH_SPEED * phaseMult);
      e.angle = toPlayer;
      // Sword rests low behind the shield while walking.
      e.bladeAngle = e.shieldAngle + Math.PI * 0.8;
      if (dist < WARDEN_ENGAGE_RANGE || e.stateTimer <= 0) {
        e.state = 'windup';
        e.stateTimer = WARDEN_WINDUP_TIME / phaseMult;
        e.swingDir = Math.random() < 0.5 ? 1 : -1;
        e.aimAtWindup = toPlayer;
        e.bladeAngle = toPlayer - e.swingDir * WARDEN_SWING_ARC * WARDEN_SWING_BACK;
      }
      break;
    }
    case 'windup': {
      track = 0;   // COMMITTED — shield frozen from here through the swing
      e.vx += Math.cos(toPlayer) * WARDEN_APPROACH_ACCEL * 0.5 * dt;
      e.vy += Math.sin(toPlayer) * WARDEN_APPROACH_ACCEL * 0.5 * dt;
      capSpeed(e, WARDEN_CREEP_SPEED);
      // Aim keeps adjusting (slower than REAVER — big sword, big commitment)
      e.aimAtWindup += angleDiff(toPlayer, e.aimAtWindup) * Math.min(1, 2.5 * dt);
      e.angle = e.aimAtWindup;
      e.bladeAngle = e.aimAtWindup - e.swingDir * WARDEN_SWING_ARC * WARDEN_SWING_BACK;
      if (Math.random() < 0.35) {
        const tx = e.x + Math.cos(e.bladeAngle) * WARDEN_BLADE_LEN;
        const ty = e.y + Math.sin(e.bladeAngle) * WARDEN_BLADE_LEN;
        spawnParticles(tx, ty, 2, '#aaddff', 30, 0.15);
      }
      if (e.stateTimer <= 0) {
        e.state = 'swing';
        e.stateTimer = WARDEN_SWING_TIME / phaseMult;
        e.swingLanded = false;
        // Lunge NOT phase-scaled: a timed dash always escapes.
        e.vx = Math.cos(e.aimAtWindup) * WARDEN_LUNGE_SPEED;
        e.vy = Math.sin(e.aimAtWindup) * WARDEN_LUNGE_SPEED;
      }
      break;
    }
    case 'swing': {
      track = 0;
      const t = 1 - clamp(e.stateTimer / (WARDEN_SWING_TIME / phaseMult), 0, 1);
      e.bladeAngle = e.aimAtWindup - e.swingDir * WARDEN_SWING_ARC * WARDEN_SWING_BACK
                     + e.swingDir * WARDEN_SWING_ARC * t;
      e.vx += Math.cos(e.angle) * 100 * dt;
      e.vy += Math.sin(e.angle) * 100 * dt;
      capSpeed(e, WARDEN_LUNGE_SPEED);

      if (!e.swingLanded) {
        const samples = 8;   // longer blade → more samples
        for (let s = 1; s <= samples; s++) {
          const r = (WARDEN_BLADE_LEN / samples) * s;
          const bx = e.x + Math.cos(e.bladeAngle) * r;
          const by = e.y + Math.sin(e.bladeAngle) * r;
          if (Math.hypot(ship.x - bx, ship.y - by) < WARDEN_BLADE_WIDTH + SHIP_RADIUS) {
            damageShip(WARDEN_SWING_DAMAGE);
            e.swingLanded = true;
            break;
          }
        }
      }
      if (Math.random() < 0.8) {
        const r = WARDEN_BLADE_LEN * (0.5 + Math.random() * 0.5);
        spawnParticles(e.x + Math.cos(e.bladeAngle) * r, e.y + Math.sin(e.bladeAngle) * r,
          1, '#cceeff', 20, 0.12);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = WARDEN_RECOVER_TIME / phaseMult;
      }
      break;
    }
    case 'recover': {
      track = shieldTurn * 0.5;   // shield lags — THE window
      e.vx *= 0.9; e.vy *= 0.9;
      e.angle = toPlayer;
      // Sword drags low after the big swing.
      e.bladeAngle += angleDiff(e.shieldAngle + Math.PI * 0.8, e.bladeAngle) * Math.min(1, 3 * dt);
      if (e.stateTimer <= 0) {
        e.state = 'approach';
        e.stateTimer = 4.0;   // max chase before forcing a swing anyway
      }
      break;
    }
  }

  // Shield tracks the player at the state's rate (rate-limited turn).
  if (track > 0) {
    const d = angleDiff(toPlayer, e.shieldAngle);
    const step = track * dt;
    e.shieldAngle += clamp(d, -step, step);
    while (e.shieldAngle > Math.PI)  e.shieldAngle -= Math.PI * 2;
    while (e.shieldAngle < -Math.PI) e.shieldAngle += Math.PI * 2;
  }

  e.x += e.vx * dt; e.y += e.vy * dt;
  const m = e.size + WALL_T + 4;
  e.x = clamp(e.x, m, W - m); e.y = clamp(e.y, m, H - m);

  contactDamage(e, WARDEN_CONTACT_DAMAGE);
}

// --- Boss 3 "TWIN ACES": two player-like ships sharing one HP pool ---
//
//  VIPER (warm red) harries at close orbit with dash-through passes;
//  GHOST (violet) kites at long range. They swap roles every TWIN_ROLE_SWAP
//  seconds. Each cycles its own weapon-card kit (see VIPER_KIT / GHOST_KIT
//  in config.js) with a hold-fire icon telegraph before every swap.
//  At half pool one RANDOM ship explodes (dodgeable bullet ring) and the
//  survivor rages: merged 6-card kit, faster everything.
//
//  Pool-level logic (role swaps, phase flip) runs once per frame, driven by
//  whichever linked ship has the lowest id ("the leader").

function twinFireBullet(e, angle, opts) {
  enemyBullets.push(makeBullet(
    e.x + Math.cos(angle) * (e.size + 3),
    e.y + Math.sin(angle) * (e.size + 3),
    Math.cos(angle) * (opts._speed || TURRET_BULLET_SPEED),
    Math.sin(angle) * (opts._speed || TURRET_BULLET_SPEED),
    opts._life || ENEMY_BULLET_LIFE, 'enemy', opts
  ));
  spawnDirectionalParticles(e.x, e.y, angle, 0.4, 3, e.twin === 'viper' ? '#ff5544' : '#aa66ff', 70, 0.12);
}

// One weapon volley for the ship's ACTIVE card. Returns the cooldown until
// the next volley. The lance is stateful and handled separately.
function twinFireCard(e, toPlayer) {
  const rage = e.rage ? 1 / TWIN_RAGE_MULT : 1;   // rage = shorter cooldowns
  switch (e.card.mode) {
    case 'fan':
      for (let s = -1; s <= 1; s++) twinFireBullet(e, toPlayer + s * 0.22, {});
      return 1.7 * rage;
    case 'bounce':
      for (let s = 0; s < 2; s++) twinFireBullet(e, toPlayer + (s - 0.5) * 0.3, { bounces: 2, _life: ENEMY_BULLET_LIFE * 1.8 });
      return 1.4 * rage;
    case 'sniper':
      twinFireBullet(e, toPlayer, { damage: TWIN_SNIPER_DAMAGE, _speed: TWIN_SNIPER_SPEED, _life: 3.0 });
      spawnParticles(e.x + Math.cos(toPlayer) * e.size, e.y + Math.sin(toPlayer) * e.size, 5, '#44ffaa', 60, 0.15);
      return 2.2 * rage;
    case 'missiles':
      for (let s = 0; s < 2; s++) {
        twinFireBullet(e, toPlayer + (s - 0.5) * 1.2, {
          homing: true, homingRate: MISSILE_HOMING_RATE,
          _speed: MISSILE_SPEED, _life: MISSILE_LIFE,
        });
      }
      return 2.6 * rage;
    case 'cryo': {
      // Lead the bomb Deadeye-style: aim where the ship will be when the
      // slow shot arrives, cutting off the escape lane instead of the tail.
      let t = Math.hypot(ship.x - e.x, ship.y - e.y) / CRYO_BOMB_SPEED;
      let px = ship.x + ship.vx * t * TWIN_CRYO_LEAD;
      let py = ship.y + ship.vy * t * TWIN_CRYO_LEAD;
      t = Math.hypot(px - e.x, py - e.y) / CRYO_BOMB_SPEED;
      px = ship.x + ship.vx * t * TWIN_CRYO_LEAD;
      py = ship.y + ship.vy * t * TWIN_CRYO_LEAD;
      const aim = Math.atan2(py - e.y, px - e.x);
      twinFireBullet(e, aim, {
        chill: true, heavy: true, radius: CRYO_BOMB_RADIUS,
        explodeRadius: CRYO_EXPLODE_RADIUS, explodeDamage: CRYO_EXPLODE_DAMAGE,
        _speed: CRYO_BOMB_SPEED, _life: 3.0,
      });
      return 3.0 * rage;
    }
  }
  return 1.5;
}

function updateTwinBoss(e, dt, W, H) {
  const pool = e.hpPool;
  const toPlayer = Math.atan2(ship.y - e.y, ship.x - e.x);
  const dist = Math.hypot(ship.x - e.x, ship.y - e.y);
  const partners = enemies.filter(o => o.hpPool === pool);
  const isLeader = partners[0] === e;

  // --- POOL-LEVEL LOGIC (leader only, once per frame) ---
  if (isLeader) {
    // Role swap: harrier <-> sniper. Skipped once solo (roles are moot).
    pool.roleSwapTimer -= dt;
    if (pool.roleSwapTimer <= 0 && partners.length > 1) {
      for (const o of partners) o.role = o.role === 'harrier' ? 'sniper' : 'harrier';
      pool.roleSwapTimer = TWIN_ROLE_SWAP;
      for (const o of partners) spawnParticles(o.x, o.y, 6, '#ffffff', 60, 0.25);
    }
    // Phase 2: RANDOM sacrifice explodes in a bullet ring; survivor rages.
    if (pool.phase === 1 && pool.hp <= pool.maxHp * 0.5 && partners.length > 1) {
      pool.phase = 2;
      const sac = partners[Math.floor(Math.random() * partners.length)];
      const survivor = partners.find(o => o !== sac);
      sac._removeMe = true;   // swept safely after the update loop
      // The death ring: dodgeable — even spacing, standard speed.
      for (let i = 0; i < TWIN_DEATH_RING; i++) {
        const a = (i / TWIN_DEATH_RING) * Math.PI * 2;
        enemyBullets.push(makeBullet(
          sac.x + Math.cos(a) * sac.size, sac.y + Math.sin(a) * sac.size,
          Math.cos(a) * TURRET_BULLET_SPEED, Math.sin(a) * TURRET_BULLET_SPEED,
          ENEMY_BULLET_LIFE, 'enemy'
        ));
      }
      spawnParticles(sac.x, sac.y, 40, '#ffaa33', 220, 0.7);
      spawnRingParticles(sac.x, sac.y, 20, 20, sac.twin === 'viper' ? '#ff5544' : '#aa66ff', 0.5);
      // RAGE: merged kit, faster swaps, speed & cadence up, dashes more.
      survivor.rage = true;
      survivor.kit = VIPER_KIT.concat(GHOST_KIT);
      survivor.gearTimer = Math.min(survivor.gearTimer, 1.5);
      survivor.phase = 2;
    }
    for (const o of partners) o.phase = pool.phase;   // bar color mirror
  }

  const speedMult = e.rage ? TWIN_RAGE_MULT : 1;

  // --- MOVEMENT ---
  if (e.dashTimer > 0) {
    // Mid dash-through: velocity is locked in, leave the blue player-style trail.
    e.dashTimer -= dt;
    spawnDirectionalParticles(e.x, e.y, Math.atan2(-e.vy, -e.vx), 0.8, 2, '#44aaff', 100, 0.2);
  } else if (e.role === 'harrier') {
    // Orbit the player; the orbit point itself circles so the strafe is alive.
    e.orbitPhase += 1.6 * speedMult * dt * e.orbitDir;
    const tx = ship.x + Math.cos(e.orbitPhase) * VIPER_ORBIT_DIST;
    const ty = ship.y + Math.sin(e.orbitPhase) * VIPER_ORBIT_DIST;
    const ta = Math.atan2(ty - e.y, tx - e.x);
    e.vx += Math.cos(ta) * TWIN_ACCEL * dt;
    e.vy += Math.sin(ta) * TWIN_ACCEL * dt;
    // Dash-through pass: burst straight across the player's position.
    e.dashCd -= dt * (e.rage ? 1.5 : 1);
    if (e.dashCd <= 0 && dist < 170) {
      e.dashTimer = TWIN_DASH_TIME;
      e.dashCd = TWIN_DASH_CD;
      e.vx = Math.cos(toPlayer) * TWIN_DASH_SPEED;
      e.vy = Math.sin(toPlayer) * TWIN_DASH_SPEED;
      spawnParticles(e.x, e.y, 10, '#44aaff', 130, 0.3);
    }
  } else {
    // Sniper: hold standoff range, kite away, strafe laterally in bursts.
    const err = dist - GHOST_STANDOFF;
    const away = toPlayer + Math.PI;
    const dir = err > 0 ? toPlayer : away;              // close in / back off
    const pull = clamp(Math.abs(err) / 60, 0, 1);
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) { e.strafeDir *= -1; e.strafeTimer = 1.2 + Math.random() * 1.2; }
    const lat = toPlayer + Math.PI / 2 * e.strafeDir;
    e.vx += (Math.cos(dir) * pull + Math.cos(lat) * 0.6) * TWIN_ACCEL * dt;
    e.vy += (Math.sin(dir) * pull + Math.sin(lat) * 0.6) * TWIN_ACCEL * dt;
    // Raging ghost also dashes (laterally) to stay slippery.
    if (e.rage) {
      e.dashCd -= dt;
      if (e.dashCd <= 0) {
        e.dashTimer = TWIN_DASH_TIME;
        e.dashCd = TWIN_DASH_CD * 0.8;
        e.vx = Math.cos(lat) * TWIN_DASH_SPEED;
        e.vy = Math.sin(lat) * TWIN_DASH_SPEED;
      }
    }
  }
  if (e.dashTimer <= 0) capSpeed(e, TWIN_MAX_SPEED * speedMult);
  e.angle = toPlayer;
  e.x += e.vx * dt; e.y += e.vy * dt;
  bounceWalls(e, W, H); bounceObstacles(e);

  // Engine trail (identity-colored) so they read as ships, not blobs.
  if (Math.random() < 0.5) {
    spawnDirectionalParticles(
      e.x - Math.cos(e.angle) * 7, e.y - Math.sin(e.angle) * 7,
      e.angle + Math.PI, 0.5, 1, e.twin === 'viper' ? '#ff5544' : '#aa66ff', 60, 0.2
    );
  }

  // --- GEAR CYCLING ---
  if (e.telegraph > 0) {
    // Holding fire, flashing the incoming card's icon (renderer draws it).
    e.telegraph -= dt;
    if (e.telegraph <= 0) {
      e.card = e.nextCard;
      e.fireTimer = 0.3;   // brief settle, then the new card opens up
    }
  } else {
    e.gearTimer -= dt;
    if (e.gearTimer <= 0) {
      // Pick a DIFFERENT card from this ship's kit; telegraph it.
      const others = e.kit.filter(c => c !== e.card);
      e.nextCard = others[Math.floor(Math.random() * others.length)];
      e.telegraph = TWIN_TELEGRAPH;
      e.gearTimer = (e.rage ? TWIN_GEAR_SWAP_P2 : TWIN_GEAR_SWAP) * (0.9 + Math.random() * 0.2);
      // Abort any lance mid-cycle so the beam never outlives its card.
      e.lanceState = 'idle';
    }

    // --- FIRING (active card) ---
    if (e.card.mode === 'lance') {
      // Stateful beam: track (follows you) → lock (frozen, MOVE) → fire.
      e.lanceTimer -= dt;
      switch (e.lanceState) {
        case 'idle':
          if (e.lanceTimer <= 0) { e.lanceState = 'track'; e.lanceTimer = LANCE_TRACK_TIME; e.lanceAngle = toPlayer; }
          break;
        case 'track':
          e.lanceAngle += angleDiff(toPlayer, e.lanceAngle) * Math.min(1, 6 * dt);
          if (e.lanceTimer <= 0) { e.lanceState = 'lock'; e.lanceTimer = LANCE_LOCK_TIME; }
          break;
        case 'lock':   // beam frozen — the dodge cue
          if (e.lanceTimer <= 0) { e.lanceState = 'fire'; e.lanceTimer = LANCE_FIRE_TIME; e.lanceHit = false; }
          break;
        case 'fire': {
          if (!e.lanceHit) {
            const samples = 10;
            for (let s = 1; s <= samples; s++) {
              const r = (LANCE_LEN / samples) * s;
              const px = e.x + Math.cos(e.lanceAngle) * r;
              const py = e.y + Math.sin(e.lanceAngle) * r;
              if (Math.hypot(ship.x - px, ship.y - py) < LANCE_WIDTH + SHIP_RADIUS) {
                damageShip(LANCE_DAMAGE);
                e.lanceHit = true;
                break;
              }
            }
          }
          if (Math.random() < 0.8) {
            const r = LANCE_LEN * Math.random();
            spawnParticles(e.x + Math.cos(e.lanceAngle) * r, e.y + Math.sin(e.lanceAngle) * r, 1, '#ff8899', 25, 0.1);
          }
          if (e.lanceTimer <= 0) { e.lanceState = 'idle'; e.lanceTimer = LANCE_COOLDOWN * (e.rage ? 0.7 : 1); }
          break;
        }
      }
    } else {
      e.lanceState = 'idle';
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) e.fireTimer = twinFireCard(e, toPlayer);
    }
  }

  contactDamage(e, TWIN_CONTACT_DAMAGE);
}

// Custom spawn: pushes BOTH ships sharing one HP pool at mirrored positions.
function spawnTwinBoss(def, bossIndex, loop, hp, W, H) {
  const pool = { hp, maxHp: hp, phase: 1, roleSwapTimer: TWIN_ROLE_SWAP };
  const mk = (twin, kit, role, x) => ({
    id: nextEnemyId++,
    type: 'boss', bossType: def.key,
    x, y: H / 3, vx: 0, vy: 0,
    hp, maxHp: hp,             // mirrors of the pool (boss bar reads these)
    hpPool: pool,
    size: def.size, angle: Math.PI / 2,
    phase: 1, flashTimer: 0, isBoss: true,
    bossIndex, loop,
    twin, kit, role, rage: false,
    card: kit[0], nextCard: null, telegraph: 0,
    gearTimer: TWIN_GEAR_SWAP * (twin === 'viper' ? 0.5 : 1),  // STAGGERED swaps
    fireTimer: 1.5,
    dashTimer: 0, dashCd: TWIN_DASH_CD,
    orbitPhase: Math.random() * Math.PI * 2, orbitDir: Math.random() < 0.5 ? 1 : -1,
    strafeTimer: 0, strafeDir: 1,
    lanceState: 'idle', lanceTimer: 1.5, lanceAngle: 0, lanceHit: false,
  });
  enemies.push(mk('viper', VIPER_KIT, 'harrier', W / 2 - 80));
  enemies.push(mk('ghost', GHOST_KIT, 'sniper',  W / 2 + 80));
}

// ============================================================
//  BOSS DEFINITIONS — one entry per boss, like ENEMY_DEFS.
//  Built on init (same load-order reason as the enemy table):
//  the draw* functions live in renderer.js which loads later.
// ============================================================
let BOSS_DEFS = [];
let BOSS_DEFS_BY_KEY = {};

function initBossDefs() {
  BOSS_DEFS = [
    {
      key: 'artillery', name: 'SENTINEL',
      hp: BOSS_BASE_HP, size: BOSS_SIZE,
      barColor: '#ff6633', phase2Color: '#ff3344',
      init: () => ({ fireTimer: 2, burstCount: 0, moveTimer: 0, moveAngle: 0, addsSpawned: false }),
      update: updateArtilleryBoss, draw: drawArtilleryBoss,
    },
    {
      key: 'sword', name: 'THE BULL',
      hp: SWORD_BOSS_HP, size: SWORD_BOSS_SIZE,
      barColor: '#ffcc44', phase2Color: '#ffaa22',
      init: () => ({ state: 'approach', stateTimer: 3.0, bladeAngle: 0,
                     swingDir: 1, swingLanded: false, aimAtWindup: 0,
                     tornadoHeading: 0, spinHitCd: 0 }),
      update: updateSwordBoss, draw: drawSwordBoss,
    },
    {
      key: 'warden', name: 'WARDEN',
      hp: WARDEN_BOSS_HP, size: WARDEN_BOSS_SIZE,
      barColor: '#66ccff', phase2Color: '#4499ff',
      init: () => ({ state: 'approach', stateTimer: 4.0, bladeAngle: 0,
                     swingDir: 1, swingLanded: false, aimAtWindup: 0,
                     shieldAngle: Math.PI / 2,          // starts facing down (toward spawn-side player)
                     blockArc: WARDEN_SHIELD_ARC,       // combat.js reads this to block bullets
                     shieldHp: WARDEN_SHIELD_HP,        // damage absorbed before breaking
                     shieldDownTimer: 0,                // >0 = shield broken (inShieldArc returns false)
                     shieldFlash: 0 }),
      update: updateWardenBoss, draw: drawWardenBoss,
    },
    {
      key: 'twins', name: 'TWIN ACES',
      hp: TWIN_BOSS_HP, size: TWIN_SIZE,
      barColor: '#ff5544', phase2Color: '#aa66ff',
      spawn: spawnTwinBoss,             // multi-entity: pushes both ships
      update: updateTwinBoss, draw: drawTwinBoss,
    },
  ];
  BOSS_DEFS_BY_KEY = {};
  for (const b of BOSS_DEFS) BOSS_DEFS_BY_KEY[b.key] = b;
}

// ============================================================
//  DAMAGE
// ============================================================
function damageEnemy(e, amount) {
  // --- SHARED HP POOL (linked bosses like the Twin Aces) ---
  // Damage goes to the common pool; pool.hp is mirrored onto every linked
  // entity so the boss bar and phase checks keep working untouched. When the
  // pool empties, THIS entity dies via the normal return-true path and any
  // partners are removed by the pool-cleanup sweep in updateEnemies.
  if (e.hpPool) {
    const pool = e.hpPool;
    pool.hp -= amount;
    e.flashTimer = 0.08;
    for (const o of enemies) if (o.hpPool === pool) o.hp = pool.hp;
    if (pool.hp <= 0) {
      runStats.kills++;
      juiceKill(e);
      fireHook('onKill', { enemy: e });
      spawnParticles(e.x, e.y, 30, '#ffaa33', 200, 0.6);
      return true;
    }
    return false;
  }
  e.hp -= amount;
  e.flashTimer = 0.08;
  if (e.hp <= 0) {
    runStats.kills++;
    juiceKill(e);
    fireHook('onKill', { enemy: e });   // fires for every kill path
    const color = e.isBoss ? '#ffaa33' : (ENEMY_DEFS[e.type].deathColor || '#ffaa44');
    spawnParticles(e.x, e.y, e.isBoss ? 30 : 10, color,
      e.isBoss ? 200 : 120, e.isBoss ? 0.6 : 0.3);
    return true;
  }
  return false;
}

// ============================================================
//  ENEMY DEFINITIONS  ← the single place that wires everything
//
//  Each entry ties together an enemy's stats, spawn behavior,
//  AI, rendering, and death effect. cost / minFloor / maxFloor
//  live in SPAWN_TABLE (config.js) and drive when/how often
//  each spawns.
//
//    hp, size    — pulled from config constants
//    spawnDist   — min distance from the player at spawn
//    deathColor  — particle color on death
//    init()      — returns any extra per-spawn fields (timers,
//                  state machines) unique to this enemy
//    update      — AI function (e, dt, W, H)
//    draw        — render function (ctx, e, flash) in renderer.js
//
//  Built via initEnemyDefs() (called once at startup from
//  game.js) rather than at load time, because the draw*
//  functions live in renderer.js, which loads after this file.
//  Building on init means every referenced function already
//  exists no matter the <script> order.
// ============================================================
let ENEMY_DEFS = {};

function initEnemyDefs() {
  ENEMY_DEFS = {
    drone: {
      hp: DRONE_HP, size: DRONE_SIZE, spawnDist: 120, deathColor: '#66ddff',
      update: updateDrone, draw: drawDrone,
    },
    mediumdrone: {
      hp: MEDIUMDRONE_HP, size: MEDIUMDRONE_SIZE, spawnDist: 130, deathColor: '#ffcc66',
      update: updateMediumDrone, draw: drawMediumDrone,
    },
    turret: {
      hp: TURRET_HP, size: TURRET_SIZE, spawnDist: 150, deathColor: '#ffaa44',
      init: () => ({ angle: 0, fireTimer: 1 + Math.random() * TURRET_FIRE_RATE }),
      update: updateTurret, draw: drawTurret,
    },
    heavy: {
      hp: HEAVY_HP, size: HEAVY_SIZE, spawnDist: 150, deathColor: '#ffaa44',
      init: () => ({ angle: 0, fireTimer: 1 + Math.random() * HEAVY_FIRE_RATE }),
      update: updateHeavy, draw: drawHeavy,
    },
    dasher: {
      hp: DASHER_HP, size: DASHER_SIZE, spawnDist: 120, deathColor: '#ff88aa',
      init: () => ({ state: 'orbit', stateTimer: 1.5 + Math.random() * 1.5, chargeAngle: 0 }),
      update: updateDasher, draw: drawDasher,
    },
    sniper: {
      hp: SNIPER_HP, size: SNIPER_SIZE, spawnDist: 150, deathColor: '#44ffaa',
      init: () => ({ angle: 0, chargeTimer: SNIPER_CHARGE_TIME * (0.5 + Math.random() * 0.5),
                     charging: false, chargeProgress: 0 }),
      update: updateSniper, draw: drawSniper,
    },
    missile: {
      hp: MISSILE_LAUNCHER_HP, size: MISSILE_LAUNCHER_SIZE, spawnDist: 150, deathColor: '#ff8844',
      init: () => ({ angle: 0, fireTimer: MISSILE_FIRE_RATE * (0.3 + Math.random() * 0.5) }),
      update: updateMissileLauncher, draw: drawMissile,
    },
    bombard: {
      hp: BOMBARD_HP, size: BOMBARD_SIZE, spawnDist: 150, deathColor: '#ffaa44',
      init: () => ({ angle: 0, fireTimer: 1 + Math.random() * BOMBARD_FIRE_RATE }),
      update: updateBombard, draw: drawBombard,
    },
    lancer: {
      hp: LANCER_HP, size: LANCER_SIZE, spawnDist: 180, deathColor: '#ff6688',
      init: () => ({ angle: 0, lanceState: 'idle', lanceAngle: 0, lanceHit: false,
                     lanceTimer: 0.8 + Math.random() * LANCER_COOLDOWN }),
      update: updateLancer, draw: drawLancer,
    },
    deadeye: {
      hp: DEADEYE_HP, size: DEADEYE_SIZE, spawnDist: 170, deathColor: '#ffee66',
      init: () => ({ angle: 0, fireTimer: 1 + Math.random() * DEADEYE_FIRE_RATE,
                     aimX: 0, aimY: 0, windingUp: false,
                     strafeDir: Math.random() < 0.5 ? 1 : -1,
                     strafeTimer: 1 + Math.random() * 2 }),
      update: updateDeadeye, draw: drawDeadeye,
    },
    oiler: {
      hp: OILER_HP, size: OILER_SIZE, spawnDist: 160, deathColor: '#9966cc',
      init: () => ({ angle: 0, fireTimer: 1.2 + Math.random() * OILER_FIRE_RATE }),
      update: updateOiler, draw: drawOiler,
    },
  };
}
