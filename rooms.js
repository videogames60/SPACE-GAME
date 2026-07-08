// ============================================================
//  ROOMS — procedural generation, doors, transitions
// ============================================================

function buildDoors(w, h) {
  return [
    { x: w/2 - 20, y: 0,          w: 40, h: WALL_T, dir: 'north', ix: w/2, iy: WALL_T },
    { x: w/2 - 20, y: h - WALL_T, w: 40, h: WALL_T, dir: 'south', ix: w/2, iy: h - WALL_T },
    { x: 0,          y: h/2 - 20, w: WALL_T, h: 40,  dir: 'west',  ix: WALL_T, iy: h/2 },
    { x: w - WALL_T, y: h/2 - 20, w: WALL_T, h: 40,  dir: 'east',  ix: w - WALL_T, iy: h/2 },
  ];
}

function buildStars(w, h) {
  const s = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    s.push({
      x: Math.random() * w, y: Math.random() * h,
      brightness: 0.15 + Math.random() * 0.4,
      size: Math.random() < 0.3 ? 2 : 1,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  return s;
}

// ============================================================
//  PROCEDURAL ROOM GENERATOR
// ============================================================

/** Door exclusion zones — obstacles can't block these areas */
function getDoorZones(w, h) {
  const pad = 50;
  return [
    { x: w/2 - pad, y: 0,         w: pad * 2, h: WALL_T + pad },  // north
    { x: w/2 - pad, y: h - WALL_T - pad, w: pad * 2, h: WALL_T + pad },  // south
    { x: 0,         y: h/2 - pad, w: WALL_T + pad, h: pad * 2 },  // west
    { x: w - WALL_T - pad, y: h/2 - pad, w: WALL_T + pad, h: pad * 2 },  // east
  ];
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Try to place an obstacle, avoiding doors and existing obstacles */
function tryPlace(obstacles, doorZones, ow, oh, margin) {
  margin = margin || WALL_T + 8;
  for (let attempt = 0; attempt < 60; attempt++) {
    const ox = margin + Math.random() * (ROOM_W - margin * 2 - ow);
    const oy = margin + Math.random() * (ROOM_H - margin * 2 - oh);
    const candidate = { x: ox, y: oy, w: ow, h: oh };

    // Check door zones
    let blocked = false;
    for (const dz of doorZones) {
      if (rectsOverlap(candidate, dz)) { blocked = true; break; }
    }
    if (blocked) continue;

    // Check existing obstacles (with spacing)
    for (const o of obstacles) {
      const spaced = { x: o.x - 10, y: o.y - 10, w: o.w + 20, h: o.h + 20 };
      if (rectsOverlap(candidate, spaced)) { blocked = true; break; }
    }
    if (blocked) continue;

    obstacles.push(candidate);
    return true;
  }
  return false;
}

/** Generate a room layout based on style */
function generateRoom(style) {
  const obstacles = [];
  const dz = getDoorZones(ROOM_W, ROOM_H);

  switch (style) {
    case 'pillars': {
      const count = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) {
        const s = 25 + Math.floor(Math.random() * 25);
        tryPlace(obstacles, dz, s, s);
      }
      break;
    }
    case 'walls': {
      const count = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        if (Math.random() < 0.5) {
          tryPlace(obstacles, dz, 20, 120 + Math.floor(Math.random() * 120));
        } else {
          tryPlace(obstacles, dz, 120 + Math.floor(Math.random() * 120), 20);
        }
      }
      break;
    }
    case 'fortress': {
      // Central structure with gaps
      const cx = ROOM_W / 2, cy = ROOM_H / 2;
      const size = 60 + Math.floor(Math.random() * 40);
      const wallThick = 16;
      // Four walls of the fortress, each with a chance to be placed
      const walls = [
        { x: cx - size, y: cy - size, w: size * 2, h: wallThick },  // top
        { x: cx - size, y: cy + size - wallThick, w: size * 2, h: wallThick },  // bottom
        { x: cx - size, y: cy - size, w: wallThick, h: size * 2 },  // left
        { x: cx + size - wallThick, y: cy - size, w: wallThick, h: size * 2 },  // right
      ];
      // Place 2-3 walls to create an open fortress
      const shuffledWalls = shuffled(walls);
      for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
        const w = shuffledWalls[i];
        let blocked = false;
        for (const d of dz) { if (rectsOverlap(w, d)) { blocked = true; break; } }
        if (!blocked) obstacles.push(w);
      }
      break;
    }
    case 'scatter': {
      const count = 5 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) {
        tryPlace(obstacles, dz, 20 + Math.floor(Math.random() * 15), 20 + Math.floor(Math.random() * 15));
      }
      break;
    }
    case 'corridors': {
      // 2-3 long walls creating lanes
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        if (Math.random() < 0.5) {
          tryPlace(obstacles, dz, 18, 160 + Math.floor(Math.random() * 160));
        } else {
          tryPlace(obstacles, dz, 160 + Math.floor(Math.random() * 160), 18);
        }
      }
      // Add a couple small pillars for cover
      for (let i = 0; i < 2; i++) {
        tryPlace(obstacles, dz, 25, 25);
      }
      break;
    }
    case 'mixed': {
      // Combination: a couple walls + a couple pillars
      for (let i = 0; i < 2; i++) {
        if (Math.random() < 0.5) {
          tryPlace(obstacles, dz, 18, 100 + Math.floor(Math.random() * 100));
        } else {
          tryPlace(obstacles, dz, 100 + Math.floor(Math.random() * 100), 18);
        }
      }
      for (let i = 0; i < 3; i++) {
        const s = 25 + Math.floor(Math.random() * 20);
        tryPlace(obstacles, dz, s, s);
      }
      break;
    }
  }

  return obstacles;
}

// ============================================================
//  ROOM LOADING
// ============================================================
function loadRoom(enterDir) {
  const floorType = getFloorType(floor);

  // Room kind is decided by the offer on the door we came through.
  // A boss-relic ('special') door leads into a harder room. Captured here,
  // before pendingReward is consumed below, so spawnEncounter can read it.
  // Floor progression is untouched — this only changes how the room plays.
  currentRoomKind = (pendingReward === 'special') ? 'special' : 'normal';

  // Roll this sector's offer bag the first time we enter it: one offer floor
  // per band (x1-x3, x4-x6, x7-x9) so rewards are paced but not scripted.
  if (floor >= 1) {
    const sec = Math.floor((floor - 1) / 10);
    if (sectorBag.sector !== sec) {
      const base = sec * 10;
      sectorBag.sector = sec;
      sectorBag.specialGiven = false;
      sectorBag.offerFloors = [
        base + 1 + Math.floor(Math.random() * 3),
        base + 4 + Math.floor(Math.random() * 3),
        base + 7 + Math.floor(Math.random() * 3),
      ];
    }
  }

  // Generate room layout
  let obstacles;
  if (floorType === 'boss') {
    obstacles = BOSS_ROOM_TEMPLATE.obstacles.map(o => ({ ...o }));
  } else if (floorType === 'empty') {
    obstacles = [];
  } else {
    const style = pickRandom(ROOM_STYLES);
    obstacles = generateRoom(style);
  }

  currentRoom = { w: ROOM_W, h: ROOM_H, obstacles };
  doors = buildDoors(ROOM_W, ROOM_H);
  stars = buildStars(ROOM_W, ROOM_H);

  // Clear pools
  bullets.length = 0;
  enemyBullets.length = 0;
  particles.length = 0;
  enemies.length = 0;
  oilPuddles.length = 0;
  ship.oilTimer = 0;

  // Position ship
  const W = currentRoom.w, H = currentRoom.h;
  switch (enterDir) {
    case 'north': ship.x = W/2; ship.y = H - WALL_T - 30; ship.angle = -Math.PI/2; break;
    case 'south': ship.x = W/2; ship.y = WALL_T + 30;     ship.angle =  Math.PI/2; break;
    case 'west':  ship.x = W - WALL_T - 30; ship.y = H/2; ship.angle =  Math.PI;   break;
    case 'east':  ship.x = WALL_T + 30;     ship.y = H/2; ship.angle =  0;          break;
    default:      ship.x = W/2; ship.y = H/2;              break;
  }
  ship.aimAngle = ship.angle;
  ship.vx = 0; ship.vy = 0;
  ship.dashing = false; ship.dashTimer = 0;
  ship.trail.length = 0;

  // Set up room based on floor type.
  // All door rewards (heal included) now pay out on room clear via the reward
  // queue — see openNextReward — so loadRoom no longer touches pendingReward.
  if (floorType === 'empty') {
    if (hardcoreMode) {
      // Hardcore: no starting card — the empty room is just a launch pad.
      roomState = 'cleared';
    } else {
      // Start-of-run perk: floor 0 greets you with a card choice.
      drawRewardHand('normal');
      roomState = 'reward';
    }
  } else if (floorType === 'boss') {
    spawnBoss(getBossIndex(floor));
    roomState = 'combat';
  } else {
    spawnEncounter();
    roomState = 'combat';
  }
}

function spawnEncounter() {
  const special = currentRoomKind === 'special';

  // Budget & cap come from the normal linear progression, then get scaled up
  // ONLY for special rooms. getFloorBudget(floor)/getAllowedSpawns(floor) are
  // untouched, so normal rooms behave exactly as before.
  let budget = getFloorBudget(floor);
  if (special) budget = Math.floor(budget * SPECIAL_ROOM_BUDGET_MULT);
  const cap = special ? SPECIAL_ROOM_MAX_ENEMIES : MAX_ENEMIES_PER_ROOM;

  const allowed = getAllowedSpawns(floor);
  if (allowed.length === 0) return;

  // The cheapest enemy sets when we can no longer afford anything.
  const minCost = Math.min(...allowed.map(s => s.cost));
  let spawned = 0;

  while (budget >= minCost && spawned < cap) {
    // Pick randomly among enemies we can currently afford.
    const affordable = allowed.filter(s => s.cost <= budget);
    const pick = pickRandom(affordable);
    spawnEnemy(pick.type);
    budget -= pick.cost;
    spawned++;
  }

  // Guarantee a non-empty room even if budget was tiny.
  if (spawned === 0) spawnEnemy(pickRandom(allowed).type);
}

function checkDoors() {
  if (roomState !== 'cleared') return;
  if (doorLockTimer > 0) return;             // grace period after clearing
  const hasOffers = doors.some(d => d.offer);
  for (const d of doors) {
    if (hasOffers && !d.offer) continue;     // offer floors: plain doors stay locked
    if (Math.hypot(ship.x - d.ix, ship.y - d.iy) < DOOR_DETECT) {
      pendingReward = d.offer || null;
      roomState = 'transition';
      transitionTimer = TRANSITION_TIME;
      transitionDir = d.dir;
      return;
    }
  }
}

// ============================================================
//  DOOR OFFERS — the decision layer
// ============================================================
function rollOfferTypes() {
  const missing = ship.maxHp - ship.hp;
  // Hardcore: healing is the ONLY thing a door may offer — never upgrades.
  if (hardcoreMode) {
    return missing > 0 ? ['heal'] : [];
  }
  // Pity: the sector's LAST offer floor heavily boosts special if none seen yet.
  const isLastOffer = floor === sectorBag.offerFloors[2];
  const cand = [{ t: 'normal', w: 10 }];
  if (getOwnedStackableCards().length > 0) cand.push({ t: 'amplify', w: 6 });
  if (missing > 0) cand.push({ t: 'heal', w: 3 + missing * 3 });
  if (!sectorBag.specialGiven && SPECIAL_DECK.some(c => c.canTake())) {
    cand.push({ t: 'special', w: isLastOffer ? 18 : 3 });
  }
  // Weighted draw of up to 2 DISTINCT types
  const picks = [];
  while (picks.length < 2 && cand.length > 0) {
    const total = cand.reduce((s, c) => s + c.w, 0);
    let roll = Math.random() * total, idx = 0;
    for (let k = 0; k < cand.length; k++) { roll -= cand[k].w; if (roll <= 0) { idx = k; break; } }
    picks.push(cand[idx].t);
    cand.splice(idx, 1);
  }
  if (picks.includes('special')) sectorBag.specialGiven = true;
  return picks;
}

/** If this is an offer floor, hang offers on 2 random doors (post-clear). */
function assignDoorOffers() {
  if (getFloorType(floor) !== 'combat') return;
  if (!sectorBag.offerFloors.includes(floor)) return;
  const types = rollOfferTypes();
  const shuffledDoors = shuffled(doors);
  for (let k = 0; k < types.length && k < shuffledDoors.length; k++) {
    shuffledDoors[k].offer = types[k];
  }
}
