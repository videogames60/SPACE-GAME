// ============================================================
//  COMBAT — unified bullet behavior system
//
//  Every bullet can have these optional properties:
//    homing:       bool   — curves toward target
//    homingRate:   number — turn rate in rad/sec (default 3.5)
//    bounces:      number — wall/obstacle bounces remaining
//    explodeRadius: number — AoE damage radius on death (0=none)
//    explodeDamage: number — damage dealt by AoE
//    splitCount:   number — child bullets on death (0=none)
//    splitSpread:  number — angle between child bullets
//    piercing:     bool   — passes through targets
//    owner:        string — 'player' or 'enemy'
//    heavy:        bool   — visual flag for big bullets
// ============================================================

function makeBullet(x, y, vx, vy, life, owner, opts) {
  const isPlayer = (owner || 'player') === 'player';
  return {
    x, y, vx, vy, life,
    owner: owner || 'player',
    radius: isPlayer ? PLAYER_BULLET_RADIUS : ENEMY_BULLET_RADIUS,
    homing: false,
    homingRate: 3.5,
    bounces: 0,
    explodeRadius: 0,
    explodeDamage: 1,
    splitCount: 0,
    splitSpread: 0.4,
    piercing: false,      // legacy flag: true = infinite pierce
    pierceLeft: 0,        // NUMBER of extra enemies this bullet can pass through
    seekBounces: 0,       // on hit, redirect toward another enemy this many times
    heavy: false,
    damage: 1,            // damage on direct hit (enemy bullets vs the player)
    chill: false,         // enemy bullets: slow the player on hit/blast (Cryo Bomb)
    oilPuddle: 0,         // >0: leave a slippery oil slick of this radius on death
    detonateOnExpiry: false, // run onBulletDeath when life runs out (lobbed shots
                             // that "land" at a target point, e.g. the oil glob)
    // Maps enemy id -> seconds until this bullet may damage that enemy again
    // (prevents piercing/returning bullets re-hitting one target every frame).
    hitCooldowns: {},
    ...opts,
  };
}

// ============================================================
//  PLAYER SHOOTING
// ============================================================
function firePlayerBullet() {
  const barrelLen = 11;

  // Build behavior opts from ship upgrades
  const opts = {
    homing: ship.homingBullets,
    homingRate: ship.homingRate,
    bounces: ship.bounceBullets,
    explodeRadius: ship.explodeRadius,
    explodeDamage: ship.explodeDamage,
    splitCount: ship.splitCount,
    splitSpread: ship.splitSpread,
    pierceLeft: ship.pierceCount,
    seekBounces: ship.seekBounce,
    radius: ship.bulletRadius,
  };

  function spawnShot(angle) {
    const bx = ship.x + Math.cos(angle) * barrelLen;
    const by = ship.y + Math.sin(angle) * barrelLen;
    const b = makeBullet(
      bx, by,
      Math.cos(angle) * ship.bulletSpeed + ship.vx * 0.3,
      Math.sin(angle) * ship.bulletSpeed + ship.vy * 0.3,
      ship.bulletLife, 'player', opts
    );
    bullets.push(b);
    fireHook('onShoot', { bullet: b });   // cards may modify b directly
    spawnDirectionalParticles(bx, by, angle, 0.3, 3, '#ffaa44', 120, 0.1);
  }

  // shotCount bullets fanned around the aim (1 = single straight shot)
  const n = Math.max(1, ship.shotCount);
  for (let i = 0; i < n; i++) {
    spawnShot(ship.aimAngle + (i - (n - 1) / 2) * 0.08);
  }

  // Juice: one flash + one sound per trigger pull (not per pellet)
  juiceShoot(
    ship.x + Math.cos(ship.aimAngle) * barrelLen,
    ship.y + Math.sin(ship.aimAngle) * barrelLen,
    ship.aimAngle
  );

  ship.vx -= Math.cos(ship.aimAngle) * ship.recoil;
  ship.vy -= Math.sin(ship.aimAngle) * ship.recoil;
}

// ============================================================
//  ENEMY SHOOTING
// ============================================================
function fireEnemyBullet(e, opts) {
  const a = Math.atan2(ship.y - e.y, ship.x - e.x);
  const bx = e.x + Math.cos(a) * e.size;
  const by = e.y + Math.sin(a) * e.size;

  enemyBullets.push(makeBullet(
    bx, by,
    Math.cos(a) * TURRET_BULLET_SPEED,
    Math.sin(a) * TURRET_BULLET_SPEED,
    ENEMY_BULLET_LIFE, 'enemy', opts || {}
  ));

  spawnDirectionalParticles(bx, by, a, 0.4, 2, '#ff6633', 60, 0.1);
}

/** Fire a heavy shot (used by heavy enemy) */
function fireHeavyBullet(e, opts) {
  const a = e.angle;
  const bx = e.x + Math.cos(a) * (e.size + 2);
  const by = e.y + Math.sin(a) * (e.size + 2);

  enemyBullets.push(makeBullet(
    bx, by,
    Math.cos(a) * HEAVY_BULLET_SPEED,
    Math.sin(a) * HEAVY_BULLET_SPEED,
    HEAVY_BULLET_LIFE, 'enemy',
    { heavy: true, ...opts }
  ));

  spawnDirectionalParticles(bx, by, a, 0.5, 4, '#ff4444', 80, 0.12);
}

// ============================================================
//  BULLET BEHAVIORS
// ============================================================

/** Curve bullet toward its target */
function applyHoming(b, dt) {
  let tx, ty;
  if (b.owner === 'player') {
    // Find nearest enemy
    let best = null, bestDist = Infinity;
    for (const e of enemies) {
      const d = Math.hypot(e.x - b.x, e.y - b.y);
      if (d < bestDist) { bestDist = d; best = e; }
    }
    if (!best) return;
    tx = best.x; ty = best.y;
  } else {
    tx = ship.x; ty = ship.y;
  }

  const targetAngle = Math.atan2(ty - b.y, tx - b.x);
  const currentAngle = Math.atan2(b.vy, b.vx);
  let diff = angleDiff(targetAngle, currentAngle);
  const rate = b.homingRate || 3.5;
  const turn = clamp(diff, -rate * dt, rate * dt);
  const newAngle = currentAngle + turn;
  const speed = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(newAngle) * speed;
  b.vy = Math.sin(newAngle) * speed;
}

/** Reflect bullet off walls, returns true if bounced */
function reflectWall(b) {
  const W = currentRoom.w, H = currentRoom.h;
  let bounced = false;
  if (b.x < WALL_T)       { b.vx = Math.abs(b.vx);  b.x = WALL_T + 1;     bounced = true; }
  if (b.x > W - WALL_T)   { b.vx = -Math.abs(b.vx); b.x = W - WALL_T - 1; bounced = true; }
  if (b.y < WALL_T)       { b.vy = Math.abs(b.vy);  b.y = WALL_T + 1;     bounced = true; }
  if (b.y > H - WALL_T)   { b.vy = -Math.abs(b.vy); b.y = H - WALL_T - 1; bounced = true; }
  if (bounced) spawnParticles(b.x, b.y, 2, '#ffaa33', 40, 0.08);
  return bounced;
}

/** Reflect bullet off an obstacle, returns true if bounced */
function reflectObstacle(b) {
  for (const o of currentRoom.obstacles) {
    if (!rectContains(o.x, o.y, o.w, o.h, b.x, b.y)) continue;

    // Find nearest edge to determine reflection axis
    const dLeft   = b.x - o.x;
    const dRight  = (o.x + o.w) - b.x;
    const dTop    = b.y - o.y;
    const dBottom = (o.y + o.h) - b.y;
    const minD    = Math.min(dLeft, dRight, dTop, dBottom);

    if (minD === dLeft)       { b.vx = -Math.abs(b.vx); b.x = o.x - 1; }
    else if (minD === dRight) { b.vx =  Math.abs(b.vx); b.x = o.x + o.w + 1; }
    else if (minD === dTop)   { b.vy = -Math.abs(b.vy); b.y = o.y - 1; }
    else                      { b.vy =  Math.abs(b.vy); b.y = o.y + o.h + 1; }

    spawnParticles(b.x, b.y, 2, '#ffaa33', 40, 0.08);
    return true;
  }
  return false;
}

/** Directional shield check: true if the point (x,y) lands inside an enemy's
 *  frontal block arc. Generic — any enemy with blockArc + shieldAngle set
 *  (currently the WARDEN boss) blocks bullets from that direction. */
function inShieldArc(e, x, y) {
  if (!e.blockArc || e.shieldDownTimer > 0) return false;   // broken shield blocks nothing
  const impact = Math.atan2(y - e.y, x - e.x);
  return Math.abs(angleDiff(impact, e.shieldAngle)) < e.blockArc;
}

// ============================================================
//  OIL PUDDLES — slippery ground slicks (Oiler enemy)
//  Spawned by oil-flagged bullets on death; the ship-side slip
//  effect lives in updateShip (ship.js). Puddles are hazard
//  terrain, not entities: they don't block bullets or enemies.
// ============================================================
function spawnOilPuddle(x, y, r) {
  // Clamp fully inside the walls so slicks never hide under them.
  const W = currentRoom.w, H = currentRoom.h;
  x = clamp(x, WALL_T + r * 0.5, W - WALL_T - r * 0.5);
  y = clamp(y, WALL_T + r * 0.5, H - WALL_T - r * 0.5);
  oilPuddles.push({ x, y, r, life: OIL_PUDDLE_LIFE, maxLife: OIL_PUDDLE_LIFE,
                    bitten: false,   // each puddle damages the ship at most once
                    wobble: Math.random() * Math.PI * 2 });
  if (oilPuddles.length > MAX_OIL_PUDDLES) oilPuddles.shift();
  spawnParticles(x, y, 8, '#7755bb', r * 1.6, 0.3);
}

function updateOilPuddles(dt) {
  for (let i = oilPuddles.length - 1; i >= 0; i--) {
    oilPuddles[i].life -= dt;
    if (oilPuddles[i].life <= 0) oilPuddles.splice(i, 1);
  }
}

/** Handle bullet death effects (explode, split) */
function onBulletDeath(b) {
  const isPlayer = b.owner === 'player';

  // --- OIL SLICK ---
  if (b.oilPuddle > 0) spawnOilPuddle(b.x, b.y, b.oilPuddle);

  // --- EXPLODE ---
  if (b.explodeRadius > 0) {
    if (isPlayer) {
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (Math.hypot(e.x - b.x, e.y - b.y) < b.explodeRadius) {
          // Shielded (WARDEN): blasts leak through at reduced damage (min 1)
          let xDmg = b.explodeDamage;
          if (inShieldArc(e, b.x, b.y)) {
            xDmg = Math.max(1, Math.floor(xDmg * WARDEN_EXPLODE_MULT));
            e.shieldFlash = 0.12;
          }
          if (damageEnemy(e, xDmg)) {
            enemies.splice(i, 1);
            if (ship.vampireRounds && Math.random() < 0.3) {
              ship.hp = Math.min(ship.hp + 1, ship.maxHp);
            }
          }
        }
      }
    } else {
      if (Math.hypot(ship.x - b.x, ship.y - b.y) < b.explodeRadius) {
        damageShip(b.explodeDamage);
        if (b.chill) chillShip();
      }
    }
    // Explosion visual: burst + a ring at the ACTUAL damage radius
    spawnParticles(b.x, b.y, 12,
      isPlayer ? '#ffcc44' : '#ff4444',
      b.explodeRadius * 2, 0.25);
    spawnRingParticles(b.x, b.y, b.explodeRadius, 18,
      isPlayer ? '#ffaa33' : '#ff6644', 0.3);
  }

  // --- SPLIT ---
  if (b.splitCount > 0) {
    const baseAngle = Math.atan2(b.vy, b.vx);
    const speed = Math.hypot(b.vx, b.vy) * 0.7;
    const spread = b.splitSpread || 0.4;

    // Children spawn inside whatever the parent just hit — seed those enemies
    // onto their cooldown maps so fragments fan out instead of re-detonating.
    const seedCd = { ...b.hitCooldowns };
    if (isPlayer) {
      for (const e of enemies) {
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.size + (b.radius || 2)) seedCd[e.id] = BULLET_REHIT_CD;
      }
    }

    for (let i = 0; i < b.splitCount; i++) {
      const a = baseAngle + (i - (b.splitCount - 1) / 2) * spread;
      const child = makeBullet(
        b.x, b.y,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        0.5, b.owner,
        // Children are simple — no recursive split/explode
        { heavy: b.heavy, hitCooldowns: { ...seedCd } }
      );
      if (isPlayer) bullets.push(child);
      else enemyBullets.push(child);
    }
    spawnParticles(b.x, b.y, 6,
      isPlayer ? '#ffaa44' : '#ff6633', 80, 0.15);
  }
}

// ============================================================
//  MAIN BULLET UPDATE
// ============================================================
function updateBullets(dt) {
  updateBulletArray(bullets, true, dt);
  updateBulletArray(enemyBullets, false, dt);
}

function updateBulletArray(arr, isPlayer, dt) {
  for (let i = arr.length - 1; i >= 0; i--) {
    const b = arr[i];

    // --- HOMING ---
    if (b.homing) applyHoming(b, dt);

    // --- MOVE ---
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    // --- TICK RE-HIT COOLDOWNS ---
    for (const id in b.hitCooldowns) {
      if ((b.hitCooldowns[id] -= dt) <= 0) delete b.hitCooldowns[id];
    }

    // --- WALL HIT ---
    if (pointInWall(b.x, b.y)) {
      if (b.bounces > 0) {
        reflectWall(b);
        b.bounces--;
      } else {
        onBulletDeath(b);
        spawnParticles(b.x, b.y, 3, isPlayer ? '#ffaa33' : '#ff6633', 50, 0.12);
        arr.splice(i, 1);
        continue;
      }
    }

    // --- OBSTACLE HIT ---
    if (pointInObstacle(b.x, b.y)) {
      if (b.bounces > 0) {
        reflectObstacle(b);
        b.bounces--;
      } else {
        onBulletDeath(b);
        spawnParticles(b.x, b.y, 3, isPlayer ? '#ffaa33' : '#ff6633', 50, 0.12);
        arr.splice(i, 1);
        continue;
      }
    }

    // --- ENTITY HIT ---
    if (isPlayer) {
      let consumed = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (b.hitCooldowns[e.id] > 0) continue;          // re-hit cooldown
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.size + b.radius) {
          // --- DIRECTIONAL SHIELD (WARDEN): frontal-arc hits are BLOCKED ---
          // The bullet dies with a clink: no damage, no pierce-through, no
          // seek bounce. onBulletDeath still runs, so explosive rounds still
          // detonate at the shield face (leaking reduced damage — see above).
          if (inShieldArc(e, b.x, b.y)) {
            e.shieldFlash = 0.12;
            spawnParticles(b.x, b.y, 4, '#88ddff', 70, 0.15);
            // Blocked damage wears the shield down. Damage-based (not
            // per-bullet) so Heavy Rounds crack it faster than pellet spam.
            e.shieldHp -= ship.damage;
            if (e.shieldHp <= 0) {
              e.shieldDownTimer = WARDEN_SHIELD_DOWN;   // SHATTER — open season
              spawnParticles(e.x, e.y, 30, '#66ccff', 220, 0.5);
              spawnParticles(e.x, e.y, 10, '#ffffff', 120, 0.3);
            }
            consumed = true;   // onBulletDeath fires below via the consumed path
            break;
          }
          b.hitCooldowns[e.id] = BULLET_REHIT_CD;

          // Damage with crit roll and mark amplification
          let dmg = ship.damage;
          // Backstab bonus on shielded enemies: reward getting fully behind
          if (e.blockArc) {
            const impact = Math.atan2(b.y - e.y, b.x - e.x);
            if (Math.abs(angleDiff(impact, e.shieldAngle + Math.PI)) < WARDEN_REAR_ARC) {
              dmg = Math.round(dmg * WARDEN_REAR_MULT);
              spawnParticles(b.x, b.y, 5, '#ffee88', 110, 0.2);
            }
          }
          if (ship.critChance > 0 && Math.random() < ship.critChance) {
            dmg = Math.round(dmg * ship.critMult);
            // Crit indicator: bright starburst + extended white flash on the target
            spawnParticles(b.x, b.y, 10, '#ffee66', 170, 0.3);
            spawnParticles(b.x, b.y, 4, '#ffffff', 90, 0.35);
            e.flashTimer = 0.2;
          }
          if (ship.markBonus > 0 && e.marks) {
            dmg = Math.round(dmg * (1 + ship.markBonus * Math.min(e.marks, 6)));
          }
          const killed = damageEnemy(e, dmg);
          fireHook('onBulletHit', { bullet: b, enemy: e, damage: dmg, killed });
          if (killed) {
            enemies.splice(j, 1);
            if (ship.vampChance > 0 && Math.random() < ship.vampChance) {
              ship.hp = Math.min(ship.hp + 1, ship.maxHp);
              spawnParticles(ship.x, ship.y, 6, '#ff4466', 60, 0.3);
            }
          }
          spawnParticles(b.x, b.y, 3, '#ffcc44', 80, 0.12);
          if (ship.markBonus > 0) e.marks = (e.marks || 0) + 1;

          // Pierce budget: pass through if any pierce remains (or legacy flag)
          if (b.piercing) continue;
          if (b.pierceLeft > 0) { b.pierceLeft--; continue; }

          // Seek bounce: redirect toward the nearest OTHER enemy instead of dying
          if (b.seekBounces > 0) {
            let best = null, bd = Infinity;
            for (const o of enemies) {
              if (o === e || b.hitCooldowns[o.id] > 0) continue;
              const d = Math.hypot(o.x - b.x, o.y - b.y);
              if (d < bd) { bd = d; best = o; }
            }
            if (best) {
              b.seekBounces--;
              const a = Math.atan2(best.y - b.y, best.x - b.x);
              const spd = Math.hypot(b.vx, b.vy);
              b.vx = Math.cos(a) * spd; b.vy = Math.sin(a) * spd;
              spawnParticles(b.x, b.y, 3, '#aaffee', 70, 0.12);
              continue;
            }
          }
          consumed = true;
          break;
        }
      }
      if (consumed) {
        onBulletDeath(b);
        arr.splice(i, 1);
        continue;
      }
    } else {
      // Enemy bullet → hit player
      if (Math.hypot(b.x - ship.x, b.y - ship.y) < SHIP_RADIUS + b.radius) {
        damageShip(b.damage);
        if (b.chill) chillShip();
        onBulletDeath(b);
        spawnParticles(b.x, b.y, 4, '#ff4466', 60, 0.15);
        arr.splice(i, 1);
        continue;
      }
    }

    // --- EXPIRE ---
    if (b.life <= 0) {
      // Lobbed shots (oil glob) "land": detonate at the point they ran out.
      if (b.detonateOnExpiry) onBulletDeath(b);
      arr.splice(i, 1);
    }
  }
}
