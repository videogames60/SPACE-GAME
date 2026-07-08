// ============================================================
//  SHIP — movement, aim, dash, obstacle collision
// ============================================================

function tryDash() {
  if (roomState !== 'combat' && roomState !== 'cleared') return;
  if (paused || ship.dashCooldown > 0 || ship.dashing) return;
  ship.dashing = true;
  ship.dashTimer = ship.dashDuration;
  ship.dashCooldown = ship.dashCD;
  ship.dashAngle = ship.angle;
  ship._dashHitIds = {};   // enemies this dash has already damaged
  spawnParticles(ship.x, ship.y, 12, '#44aaff', 150, 0.3);
  juiceDash();
  fireHook('onDashStart', {});
}

function updateShip(dt) {
  const W = currentRoom.w, H = currentRoom.h;

  // --- CHILL (player slow — thrust & max speed only, dash unaffected) ---
  if (ship.chillTimer > 0) {
    ship.chillTimer -= dt;
    if (Math.random() < 0.15) spawnParticles(ship.x, ship.y, 1, '#aaeeff', 25, 0.3);
  }
  const chillMult = ship.chillTimer > 0 ? CHILL_FACTOR : 1;

  // --- OIL SLIP (no traction — thrust/brake dead; dash unaffected) ---
  // Standing in a puddle keeps refreshing the linger; dashing across is safe.
  if (!ship.dashing) {
    for (const p of oilPuddles) {
      if (Math.hypot(ship.x - p.x, ship.y - p.y) < p.r + SHIP_RADIUS * 0.5) {
        ship.oilTimer = OIL_SLIP_LINGER;
        // Each puddle bites ONCE — and only when the hit actually lands, so
        // i-frames don't quietly consume a puddle's charge for free. No break:
        // overlapping slicks are checked independently (damageShip grants
        // i-frames, so stacked puddles still can't multi-hit in one frame).
        if (!p.bitten && ship.iframes <= 0) {
          p.bitten = true;
          damageShip(OIL_PUDDLE_DAMAGE);
          spawnParticles(ship.x, ship.y, 6, '#8855cc', 70, 0.25);
        }
      }
    }
  }
  const slipping = ship.oilTimer > 0;
  if (slipping) {
    ship.oilTimer -= dt;
    if (Math.random() < 0.25) {
      spawnParticles(ship.x, ship.y, 1, '#6644aa', 20, 0.25);
    }
  }

  // --- ROTATION (A/D or left stick) ---
  let rotInput = 0;
  if (keys['a'] || keys['arrowleft'])  rotInput -= 1;
  if (keys['d'] || keys['arrowright']) rotInput += 1;
  if (keys['_gp_rotate']) rotInput += keys['_gp_rotate'];
  const rotDelta = clamp(rotInput, -1, 1) * ship.rotSpeed * dt;
  ship.angle += rotDelta;
  while (ship.angle > Math.PI)  ship.angle -= Math.PI * 2;
  while (ship.angle < -Math.PI) ship.angle += Math.PI * 2;

  // Carry a fraction of the hull's spin into the turret so it doesn't get
  // left behind while rotating (see AIM_ROTATION_CARRY in config.js).
  ship.aimAngle += rotDelta * AIM_ROTATION_CARRY;

  // --- AIM (mouse or right stick, clamped to arc) ---
  let desiredAim = ship.angle;
  if (inputMode === 'keyboard') {
    const wmx = mouseX / pixelScale + camera.x;
    const wmy = mouseY / pixelScale + camera.y;
    desiredAim = Math.atan2(wmy - ship.y, wmx - ship.x);
  } else if (inputMode === 'gamepad') {
    desiredAim = gpAiming ? Math.atan2(gpAimY, gpAimX) : ship.angle;
  }
  let aimOffset = angleDiff(desiredAim, ship.angle);
  aimOffset = clamp(aimOffset, -ship.aimArc, ship.aimArc);
  const clampedAim = ship.angle + aimOffset;
  const aimDelta = angleDiff(clampedAim, ship.aimAngle);
  ship.aimAngle += aimDelta * Math.min(1, AIM_SNAP_SPEED * dt);
  while (ship.aimAngle > Math.PI)  ship.aimAngle -= Math.PI * 2;
  while (ship.aimAngle < -Math.PI) ship.aimAngle += Math.PI * 2;

  // --- DASH ---
  if (ship.dashing) {
    ship.dashTimer -= dt;
    ship.vx = Math.cos(ship.dashAngle) * ship.dashSpeed;
    ship.vy = Math.sin(ship.dashAngle) * ship.dashSpeed;
    if (ship.dashTimer <= 0) ship.dashing = false;
    spawnDirectionalParticles(
      ship.x - Math.cos(ship.angle) * 6, ship.y - Math.sin(ship.angle) * 6,
      ship.angle + Math.PI, 0.8, 2, '#44aaff', 100, 0.2
    );

    // Shield dash — damage enemies on contact (dashDamage stacks)
    if (ship.dashDamage > 0) {
      const hitIds = ship._dashHitIds = ship._dashHitIds || {};
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (hitIds[e.id]) continue;   // one hit per enemy per dash
        if (Math.hypot(ship.x - e.x, ship.y - e.y) < e.size + SHIP_RADIUS + 4) {
          hitIds[e.id] = true;
          if (damageEnemy(e, ship.dashDamage)) {
            enemies.splice(i, 1);
          }
          spawnParticles(e.x, e.y, 6, '#44aaff', 100, 0.2);
        }
      }
    }
  } else {
    // --- THRUST / BRAKE ---
    const thrusting = keys['w'] || keys['arrowup'] || keys['_gp_thrust'];
    const braking   = keys['s'] || keys['arrowdown'] || keys['_gp_brake'];
    ship.braking = braking;

    if (thrusting) {
      // On oil the engine still fires (particles below) but grips nothing.
      const grip = slipping ? 0 : 1;
      ship.vx += Math.cos(ship.angle) * ship.thrustPower * chillMult * grip * dt;
      ship.vy += Math.sin(ship.angle) * ship.thrustPower * chillMult * grip * dt;
      spawnDirectionalParticles(
        ship.x - Math.cos(ship.angle) * 7, ship.y - Math.sin(ship.angle) * 7,
        ship.angle + Math.PI, 0.6, 1, '#ff6633', 80, 0.25
      );

      // Rear gun — auto-fire backward when thrusting
      if (ship.rearGun) {
        ship._rearTimer = (ship._rearTimer || 0) - dt;
        if (ship._rearTimer <= 0) {
          const rearAngle = ship.angle + Math.PI;
          const bx = ship.x + Math.cos(rearAngle) * 8;
          const by = ship.y + Math.sin(rearAngle) * 8;
          bullets.push(makeBullet(
            bx, by,
            Math.cos(rearAngle) * ship.bulletSpeed * 0.7,
            Math.sin(rearAngle) * ship.bulletSpeed * 0.7,
            ship.bulletLife * 0.6, 'player',
            { radius: ship.bulletRadius }
          ));
          spawnDirectionalParticles(bx, by, rearAngle, 0.3, 2, '#ff6633', 60, 0.08);
          ship._rearTimer = ship.fireRate * 3;
        }
      }
    } else if (!braking && Math.random() < 0.4) {
      // Idle exhaust — faint sputter so the thruster is always alive
      spawnDirectionalParticles(
        ship.x - Math.cos(ship.angle) * 7, ship.y - Math.sin(ship.angle) * 7,
        ship.angle + Math.PI, 0.5, 1, '#aa5533', 30, 0.18
      );
    }

    if (slipping) {
      // No traction: brake does nothing, drag nearly vanishes — you keep the
      // momentum you brought in. Steer your fate by how you entered.
      ship.vx *= Math.pow(OIL_DRAG, dt * 60);
      ship.vy *= Math.pow(OIL_DRAG, dt * 60);
    } else if (braking) {
      const spd = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      if (spd > 5 && Math.random() < 0.3) {
        spawnDirectionalParticles(
          ship.x + Math.cos(ship.angle) * 5, ship.y + Math.sin(ship.angle) * 5,
          ship.angle, 1.0, 1, '#ffaa33', 40, 0.15
        );
      }
      ship.vx *= Math.pow(BRAKE_DRAG, dt * 60);
      ship.vy *= Math.pow(BRAKE_DRAG, dt * 60);
    } else {
      ship.vx *= Math.pow(ship.drag, dt * 60);
      ship.vy *= Math.pow(ship.drag, dt * 60);
    }

    // Speed cap (chill lowers the cap; the dash branch above ignores it)
    const cap = ship.maxSpeed * chillMult;
    const spd = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (spd > cap) {
      ship.vx = (ship.vx / spd) * cap;
      ship.vy = (ship.vy / spd) * cap;
    }
  }

  // --- SHOOTING ---
  ship.shooting = mouseDown || keys['_gp_shoot'];
  ship.fireTimer -= dt;
  if (ship.shooting && ship.fireTimer <= 0 && !ship.dashing) {
    firePlayerBullet();
    ship.fireTimer = ship.fireRate;
  }

  // --- MOVEMENT ---
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Wall collision (uses WALL_BOUNCE constant)
  const margin = SHIP_RADIUS + 1;
  if (ship.x < WALL_T + margin) { ship.x = WALL_T + margin; ship.vx *= -WALL_BOUNCE; }
  if (ship.x > W - WALL_T - margin) { ship.x = W - WALL_T - margin; ship.vx *= -WALL_BOUNCE; }
  if (ship.y < WALL_T + margin) { ship.y = WALL_T + margin; ship.vy *= -WALL_BOUNCE; }
  if (ship.y > H - WALL_T - margin) { ship.y = H - WALL_T - margin; ship.vy *= -WALL_BOUNCE; }

  // Obstacle collision
  resolveShipObstacles();

  // Timers
  if (ship.iframes > 0)     ship.iframes -= dt;
  if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
  ship.thrusterFlicker += dt * 20;

  // Trail
  const isThrusting = keys['w'] || keys['arrowup'] || keys['_gp_thrust'];
  if (isThrusting || ship.dashing) {
    ship.trail.push({
      x: ship.x - Math.cos(ship.angle) * 6,
      y: ship.y - Math.sin(ship.angle) * 6,
      life: 0.35, maxLife: 0.35,
      color: ship.dashing ? '#44aaff' : '#ff6633',
    });
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
}

function resolveShipObstacles() {
  for (const o of currentRoom.obstacles) {
    if (!circleRect(ship.x, ship.y, SHIP_RADIUS, o.x, o.y, o.w, o.h)) continue;
    const cx = clamp(ship.x, o.x, o.x + o.w);
    const cy = clamp(ship.y, o.y, o.y + o.h);
    const dx = ship.x - cx;
    const dy = ship.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01) { ship.x += SHIP_RADIUS; continue; }
    const overlap = SHIP_RADIUS - dist;
    ship.x += (dx / dist) * overlap;
    ship.y += (dy / dist) * overlap;
    const nx = dx / dist, ny = dy / dist;
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot < 0) {
      ship.vx -= 1.4 * dot * nx;
      ship.vy -= 1.4 * dot * ny;
    }
  }
}

/** Apply the player slow (Cryo Bomb etc.). Applies even during iframes —
 *  the bullet connected; chill is a debuff, not damage. */
function chillShip() {
  const fresh = ship.chillTimer <= 0;
  ship.chillTimer = CHILL_DURATION;
  if (fresh) spawnParticles(ship.x, ship.y, 8, '#aaeeff', 70, 0.35);
}

function damageShip(amount) {
  if (ship.iframes > 0 || ship.dashing) return;
  ship.hp -= amount;
  ship.iframes = IFRAMES;
  spawnParticles(ship.x, ship.y, 8, '#ff4466', 100, 0.3);
  juicePlayerHit();   // shake + hit-stop + vignette + sound
  fireHook('onShipDamaged', { amount });
  if (ship.hp <= 0) {
    // A card may prevent death (e.g. a one-time revive) by setting prevented.
    const ev = { prevented: false };
    fireHook('onShipDeath', ev);
    if (ev.prevented) return;
    ship.hp = 0;
    juicePlayerDeath();
    // Record the run before showing the summary
    // Hardcore keeps its own leaderboard entry — the run counter is shared.
    const bestKey = hardcoreMode ? 'bestFloorHC' : 'bestFloor';
    runStats.newBest = floor > (saveData[bestKey] || 0);
    saveData[bestKey] = Math.max(saveData[bestKey] || 0, floor);
    saveData.runs = (saveData.runs || 0) + 1;
    writeSave(saveData);
    roomState = 'dead';
    deathTimer = 4.0;
    spawnParticles(ship.x, ship.y, 30, '#ff6633', 200, 0.6);
    spawnParticles(ship.x, ship.y, 20, '#ffaa33', 150, 0.5);
  }
}
