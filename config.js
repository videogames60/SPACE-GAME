// ============================================================
//  CONFIG — constants, room templates, encounter pools
// ============================================================

// --- Rendering ---
const BASE_PIXEL_SCALE = 3;

// Zoom: the game auto-fits so roughly this many world units are visible.
// LARGER values = more of the room on screen = zoomed OUT. Was 300/220 (very
// tight). Tune ZOOM_VIEW_W to taste, or use +/- in game to override live.
const ZOOM_VIEW_W = 520;   // target visible world width  (bigger = zoomed out)
const ZOOM_VIEW_H = 390;   // target visible world height (kept ~4:3 with width)
const ZOOM_MIN = 1;        // most zoomed-out scale allowed
const ZOOM_MAX = 3;        // most zoomed-in scale allowed
const ZOOM_STEP = 1;       // how much +/- changes zoom per press

// --- Ship physics ---
const THRUST        = 190;
const MAX_SPEED     = 170;
const DRAG          = 0.996;
const BRAKE_DRAG    = 0.945;
const ROTATION_SPEED = 5.0;
const AIM_SNAP_SPEED = 18;
const AIM_ROTATION_CARRY = 1;  // 0 = turret fully lags hull spin, 1 = rides it perfectly.
                                 // The aim smoother chases a moving target while rotating,
                                 // so it trails by ~rotSpeed/AIM_SNAP_SPEED radians; this
                                 // pre-adds a fraction of the hull's rotation to cancel
                                 // that fraction of the lag.
const DASH_SPEED    = 260;
const DASH_DURATION = 0.15;
const DASH_COOLDOWN = 1.5;
const BASE_AIM_ARC  = Math.PI / 180;  // start locked forward (~1°); cards widen it
const IFRAMES       = 0.8;
const SHIP_RADIUS   = 7;
const SHIP_MAX_HP   = 5;
const WALL_BOUNCE   = 0.65;

// --- Bullets ---
const BULLET_SPEED  = 400;
const BULLET_LIFE   = 1.1;
const BASE_FIRE_RATE = 0.33;
const BULLET_SIZE   = 2;             // drawn size (px) for normal player bullets
const RECOIL        = 7;

// Collision radii — these drive the actual HITBOX (independent of drawn size).
// PLAYER_BULLET_RADIUS 2 matches the old hardcoded value, so feel is unchanged.
// ENEMY_BULLET_RADIUS was effectively 0 before; 1.5 makes enemy shots land a
// touch more reliably (closer to how big they look). Set to 0 for old behavior.
const PLAYER_BULLET_RADIUS = 2;
const ENEMY_BULLET_RADIUS  = 1.5;

// How long (seconds) before a piercing/lingering/returning bullet may damage
// the SAME enemy again. Stops one target being re-hit every frame (which
// one-shots it); re-hits after the cooldown are allowed by design.
const BULLET_REHIT_CD = 0.15;

// --- Room ---
const WALL_T        = 12;
const STAR_COUNT    = 80;
const DOOR_DETECT   = 22;
const TRANSITION_TIME = 0.6;
const ROOM_W = 800;
const ROOM_H = 600;

// --- Enemy: Drone ---
const DRONE_SPEED   = 155;
const DRONE_HP      = 3;
const DRONE_DAMAGE  = 1;
const DRONE_SIZE    = 6;

// --- Enemy: Medium Drone (beefier drone — more HP, bigger, slower-dying) ---
const MEDIUMDRONE_SPEED  = 155; 
const MEDIUMDRONE_HP     = 7;
const MEDIUMDRONE_DAMAGE = 1;
const MEDIUMDRONE_SIZE   = 9;

// --- Enemy: Turret ---
const TURRET_HP     = 5;
const TURRET_SIZE   = 8;
const TURRET_FIRE_RATE    = 1.5;
const TURRET_BULLET_SPEED = 200;
const ENEMY_BULLET_LIFE   = 1.5;
const ENEMY_BULLET_SIZE   = 2;

// --- Enemy: Heavy ---
const HEAVY_SPEED   = 80;
const HEAVY_HP      = 10;
const HEAVY_SIZE    = 10;
const HEAVY_FIRE_RATE     = 2.1;
const HEAVY_BULLET_SPEED  = 190;
const HEAVY_BULLET_LIFE   = ENEMY_BULLET_LIFE * 1.6;  
const HEAVY_DAMAGE  = 2;

// --- Enemy: Dasher ---
const DASHER_ORBIT_SPEED  = 95;
const DASHER_CHARGE_SPEED = 420;
const DASHER_HP     = 3;
const DASHER_SIZE   = 5;
const DASHER_DAMAGE = 2;

// --- Enemy: Sniper ---
const SNIPER_HP     = 4;
const SNIPER_SIZE   = 7;
const SNIPER_CHARGE_TIME  = 2.5;   // seconds to charge before firing
const SNIPER_BULLET_SPEED = 310;
const SNIPER_BULLET_LIFE  = 5.0;  // long-range ricochet shot
const SNIPER_BOUNCES = 2;          // ricochet count

// --- Enemy: Missile Launcher ---
const MISSILE_LAUNCHER_HP   = 7;
const MISSILE_LAUNCHER_SPEED    = 20;   // drift acceleration
const MISSILE_LAUNCHER_MAXSPEED = 25;   // top drift speed (cap)
const MISSILE_LAUNCHER_SIZE = 9;
const MISSILE_FIRE_RATE     = 3.8;
const MISSILE_SPEED         = 120;  // slow but homing
const MISSILE_HOMING_RATE   = 2.5;  // rad/sec turn
const MISSILE_LIFE          = 4.5;  // long-lived

// --- Enemy: Bombard (stationary, fires one big slow shot) ---
const BOMBARD_HP           = 6;
const BOMBARD_SIZE         = 10;
const BOMBARD_FIRE_RATE    = 2.2;   // seconds between shots
const BOMBARD_BULLET_SPEED = 175;   // slow, telegraphed
const BOMBARD_BULLET_LIFE  = 3.0;
const BOMBARD_BULLET_RADIUS = 6;    // the big hitbox we want to test
const BOMBARD_DAMAGE       = 2;

// --- Enemy: Lancer (stationary beam turret — track → lock → fire) ---
// Reuses the VIPER Laser Lance grammar: the beam follows you (faint), then
// FREEZES and brightens (move now!), then fires along the frozen line.
// Deliberately more forgiving than the boss version: longer lock, shorter
// beam, lower damage.
const LANCER_HP          = 6;
const LANCER_SIZE        = 9;
const LANCER_BEAM_LEN    = 240;
const LANCER_BEAM_WIDTH  = 5;     // hitbox half-thickness
const LANCER_TRACK_TIME  = 1.0;   // beam visibly follows the player
const LANCER_LOCK_TIME   = 0.6;   // frozen white beam — the dodge window
const LANCER_FIRE_TIME   = 0.15;
const LANCER_COOLDOWN    = 2.2;   // idle between cycles
const LANCER_DAMAGE      = 1;
const LANCER_RANGE       = 270;   // won't start a cycle if you're beyond this

// --- Enemy: Deadeye (kiting marksman that leads its shots) ---
// Aims at where you're GOING, not where you are — punishes constant-velocity
// strafing, the pattern that beats everything else. A ghost reticle shows the
// predicted impact point, so the counter (change speed/direction) is readable.
const DEADEYE_HP           = 5;
const DEADEYE_SIZE         = 8;
const DEADEYE_SPEED        = 55;    // slow reposition drift
const DEADEYE_NEAR         = 160;   // backs off inside this range
const DEADEYE_FAR          = 280;   // closes in beyond this range
const DEADEYE_FIRE_RATE    = 2.9;   // seconds between shots
const DEADEYE_WINDUP       = 0.55;  // reticle brightens this long before firing
const DEADEYE_BULLET_SPEED = 245;
const DEADEYE_BULLET_LIFE  = 2.0;
const DEADEYE_LEAD         = 0.65;   // 1 = perfect intercept; <1 under-leads

// --- Enemy: Oiler (lobs a glob that bursts into a slippery oil slick) ---
// The glob detonates where you WERE (small AoE damage) and leaves a puddle.
// Touching oil kills your traction: thrust and brake do nothing for a moment
// (dash is unaffected — dashing across oil is always safe). Slip only, no
// damage from the puddle itself; the room just keeps getting smaller.
const OILER_HP            = 6;
const OILER_SIZE          = 9;
const OILER_FIRE_RATE     = 3.2;   // seconds between globs
const OIL_GLOB_SPEED      = 155;   // slow, watchable lob
const OIL_GLOB_RADIUS     = 5;
const OIL_GLOB_MAX_LIFE   = 3.0;   // hard cap on glob flight time
const OIL_SPLASH_RADIUS   = 32;    // AoE damage radius on burst

const OIL_SPLASH_DAMAGE   = 1;
const OIL_PUDDLE_RADIUS   = 30;    // slick left behind
const OIL_PUDDLE_LIFE     = 6.0;   // seconds before it dries up
const OIL_PUDDLE_DAMAGE   = 1;     // first touch of each puddle bites once;
                                   // after that it's slip-only for its life
const OIL_SLIP_LINGER     = 0.45;  // seconds of no-traction after leaving oil
const OIL_DRAG            = 0.9995; // near-frictionless drift while slipping
const MAX_OIL_PUDDLES     = 14;    // oldest puddle dries early past this

// --- Boss (shared) ---
const BOSS_BASE_HP  = 40;
const BOSS_SIZE     = 16;

// Past the last defined boss (infinite mode) the roster repeats; each full
// loop through it multiplies boss HP by this much.
const BOSS_LOOP_HP_MULT = 1.6;

// --- Boss: Sword "REAVER" (floor 20) — melee burst-dasher with a swinging blade ---
const SWORD_BOSS_HP        = 65;
const SWORD_BOSS_SIZE      = 14;
const SWORD_BLADE_LEN      = 58;   // reach of the blade from the boss center
const SWORD_BLADE_WIDTH    = 7;    // blade hitbox half-thickness
const SWORD_APPROACH_SPEED = 210;  // burst-dash speed while closing in
const SWORD_APPROACH_ACCEL = 850;  // acceleration toward the player
const SWORD_ENGAGE_RANGE   = 70;   // starts a swing once this close
const SWORD_CREEP_SPEED    = 110;  // forward drift while winding up (was ~156)
const SWORD_WINDUP_TIME    = 0.65; // telegraph before the swing (dodge cue)
const SWORD_SWING_TIME     = 0.30; // duration of the damaging sweep
const SWORD_LUNGE_SPEED    = 350;  // forward burst when the swing starts
                                   // (player max 190, dash 230 — dash escapes, walking doesn't)
const SWORD_RECOVER_TIME   = 0.65; // vulnerable pause after swinging
const SWORD_SWING_ARC      = Math.PI * 1.15; // total sweep angle
const SWORD_SWING_BACK     = 0.82; // fraction of the arc reared BEHIND the aim at
                                   // swing start (0.5 = symmetric). Higher = the
                                   // blade crosses the aim line later in the lunge,
                                   // so it connects against fleeing targets.
const SWORD_SWING_DAMAGE   = 2;    // hit by the blade
const SWORD_CONTACT_DAMAGE = 1;    // touching the body

// Tornado attack: spinning charge — crashing into a pillar stuns him.
const SWORD_TORNADO_CHANCE = 0.35; // roll instead of a normal swing (when far)
const SWORD_TORNADO_RANGE  = 110;  // only tornados from beyond this distance
const SWORD_TORNADO_WINDUP = 0.6;  // stationary spin-up telegraph
const SWORD_TORNADO_TIME   = 2.6;  // max charge duration (long enough to cross the arena)
const SWORD_TORNADO_SPEED  = 260;
const SWORD_TORNADO_SPIN   = 9;    // rad/s blade rotation while charging
const SWORD_TORNADO_TURN   = 1.6;  // rad/s homing — low enough to bait into pillars
const SWORD_STUN_TIME      = 2.0;  // free-damage window after a pillar crash

// --- Boss: Shield "WARDEN" (floor 30) — slow juggernaut with a frontal
//     blocking shield and a huge, slow greatsword. You damage it by
//     out-circling the shield's slow tracking, or by unloading during the
//     long recovery after a swing. Rear hits deal bonus damage.
const WARDEN_BOSS_HP        = 85;
const WARDEN_BOSS_SIZE      = 26;
const WARDEN_SHIELD_ARC     = 1.22;  // HALF-angle of the block arc (±70°)
const WARDEN_SHIELD_TURN    = 1.3;   // rad/sec shield tracking (phase 1).
                                     // Player orbiting at ~100px moves ~1.9
                                     // rad/sec, so circling out-turns it.
const WARDEN_SHIELD_TURN_P2 = 2.0;   // phase 2 tracking — circling gets tight
const WARDEN_REAR_ARC       = 0.9;   // half-angle of the backstab zone
const WARDEN_REAR_MULT      = 1.5;   // damage multiplier for rear hits

// Shield break: blocked damage wears the shield down; breaking it opens
// a window where the WARDEN can be hit from any angle.
const WARDEN_SHIELD_HP      = 10;    // damage absorbed before the shield breaks
const WARDEN_SHIELD_DOWN    = 2.5;   // seconds the shield stays broken

// Twin cryo bomb leads the shot (Deadeye-style intercept). Kept well under
// the Deadeye's 0.80: the bomb is slow, full lead overshoots wildly.
const TWIN_CRYO_LEAD        = 0.55;
const WARDEN_EXPLODE_MULT   = 0.5;   // explosions leak through the shield at
                                     // half damage (min 1) — chosen so AoE
                                     // builds chip but don't trivialize
const WARDEN_BLADE_LEN      = 125;    // greatsword reach (REAVER is 58)
const WARDEN_BLADE_WIDTH    = 16;
const WARDEN_APPROACH_SPEED = 140;   // slow, inevitable advance
const WARDEN_APPROACH_ACCEL = 500;
const WARDEN_ENGAGE_RANGE   = 110;   // long blade = starts swings from afar
const WARDEN_CREEP_SPEED    = 80;    // slow forward drift during windup
const WARDEN_WINDUP_TIME    = 0.7;   // long, very readable telegraph
const WARDEN_SWING_TIME     = 0.35;
const WARDEN_LUNGE_SPEED    = 300;   // dash (230) + timing still escapes
const WARDEN_RECOVER_TIME   = 1.4;   // THE damage window — shield lags too
const WARDEN_SWING_ARC      = Math.PI * 1.3;
const WARDEN_SWING_BACK     = 0.7;   // fraction of arc reared behind the aim
const WARDEN_SWING_DAMAGE   = 2;
const WARDEN_CONTACT_DAMAGE = 1;

// --- Boss: Twin "ACES" (floor 40) — two player-like ships (VIPER, a
//     close-range harrier, and GHOST, a long-range sniper) sharing ONE HP
//     pool. Each cycles through a personal kit of weapon cards, one active
//     at a time, with a telegraphed swap. At half pool a RANDOM one of the
//     two explodes (dodgeable bullet ring) and the survivor rages with the
//     full merged kit.
const TWIN_BOSS_HP      = 90;    // the shared pool (per-fight, not per ship)
const TWIN_SIZE         = 9;
const TWIN_MAX_SPEED    = 160;   // a notch under the player's 190 — running away always works
const TWIN_ACCEL        = 550;
const TWIN_DASH_SPEED   = 215;   // just under the player's 230
const TWIN_DASH_TIME    = 0.22;
const TWIN_DASH_CD      = 4.0;   // seconds between dash-through passes
const TWIN_CONTACT_DAMAGE = 1;
const VIPER_ORBIT_DIST  = 90;    // harrier's orbit radius around the player
const GHOST_STANDOFF    = 220;   // sniper's preferred range (kites to keep it)
const TWIN_ROLE_SWAP    = 8.0;   // seconds between the two swapping roles
const TWIN_GEAR_SWAP    = 6.0;   // seconds between weapon-card swaps (phase 1)
const TWIN_GEAR_SWAP_P2 = 4.5;   // ... rage phase
const TWIN_TELEGRAPH    = 0.8;   // card icon flashes + holds fire before firing the new card
const TWIN_RAGE_MULT    = 1.25;  // survivor speed & fire-rate multiplier
const TWIN_DEATH_RING   = 12;    // bullets in the sacrifice explosion ring

// VIPER's Laser Lance — three readable stages:
//  track (beam follows you) → lock (beam FREEZES + brightens: move now!)
//  → fire (line hitbox). Locks BEFORE firing, so a reacting player is never
//  hit — it punishes standing still, not existing.
const LANCE_TRACK_TIME  = 0.6;
const LANCE_LOCK_TIME   = 0.4;
const LANCE_FIRE_TIME   = 0.15;
const LANCE_LEN         = 260;
const LANCE_WIDTH       = 6;     // hitbox half-thickness
const LANCE_DAMAGE      = 2;
const LANCE_COOLDOWN    = 2.4;   // between lance cycles while the card is active

// GHOST's Sniper Lance shot & Cryo Bomb
const TWIN_SNIPER_SPEED  = 300;
const TWIN_SNIPER_DAMAGE = 2;
const CRYO_BOMB_SPEED    = 160;  // big, slow, telegraphed — the threat is the chill
const CRYO_BOMB_RADIUS   = 6;
const CRYO_EXPLODE_RADIUS = 45;
const CRYO_EXPLODE_DAMAGE = 1;

// --- Player chill (applied by chill-flagged enemy bullets, e.g. Cryo Bomb) ---
// Slows THRUST and MAX SPEED only. The dash is deliberately unaffected: a
// chilled player always keeps their escape button — they just can't cruise.
const CHILL_DURATION = 1.5;
const CHILL_FACTOR   = 0.65;   // multiplier on thrust + max speed while chilled

// --- Twin weapon kits: DISJOINT by design so the worst active pair is
//     curated, never random-stacked (e.g. never double homing).
//     `mode` keys into the fire switch in updateTwinBoss (enemies.js).
//     Icons echo the player's upgrade decks so veterans read them instantly.
const VIPER_KIT = [
  { id: 'fan',    name: 'Fan Shot',    icon: '⟐⟐', color: '#ffaa33', mode: 'fan' },
  { id: 'bounce', name: 'Bouncers',    icon: '⟲',  color: '#66ffcc', mode: 'bounce' },
  { id: 'lance',  name: 'Laser Lance', icon: '━',  color: '#ff4466', mode: 'lance' },
];
const GHOST_KIT = [
  { id: 'sniper',   name: 'Sniper Lance',   icon: '✛', color: '#44ffaa', mode: 'sniper' },
  { id: 'missiles', name: 'Homing Salvo',   icon: '➤', color: '#ff6633', mode: 'missiles' },
  { id: 'cryo',     name: 'Cryo Bomb',      icon: '❄', color: '#aaeeff', mode: 'cryo' },
];

// --- Input ---
const DEADZONE = 0.2;

// --- Floor structure ---
const MAX_FLOOR = 50;

function getFloorType(f) {
  if (f === 0) return 'empty';
  if (f % 10 === 0) return 'boss';
  return 'combat';   // rewards now come from door offers (sector bag system)
}

function getBossIndex(f) {
  return Math.floor(f / 10) - 1;
}

// ============================================================
//  ROOM GENERATION STYLES
//  Used by generateRoom() in rooms.js
// ============================================================
const ROOM_STYLES = ['pillars', 'walls', 'fortress', 'scatter', 'corridors', 'mixed'];

const BOSS_ROOM_TEMPLATE = {
  name: 'boss_arena',
  obstacles: [
    { x: 150, y: 150, w: 30, h: 30 },
    { x: 620, y: 150, w: 30, h: 30 },
    { x: 150, y: 420, w: 30, h: 30 },
    { x: 620, y: 420, w: 30, h: 30 },
  ],
};

// ============================================================
//  BUDGET-BASED SPAWNING  (replaces ENCOUNTER_POOLS)
//
//  Each floor has a POINTS BUDGET. The spawner repeatedly buys
//  random affordable enemies until the budget runs out. Which
//  enemies are *allowed* is gated by each enemy's minFloor, so
//  the roster grows as you descend — but the budget keeps
//  climbing forever, so late floors just get denser.
//
//  TO TUNE: change an enemy's `cost` (how expensive) or
//  `minFloor` / `maxFloor` (the depth band it appears in).
//  Omit `maxFloor` for "appears forever after minFloor". Give
//  a maxFloor to retire an enemy at depth (Hades-style biomes,
//  where early types phase out as new ones phase in). Change
//  BASE_BUDGET / BUDGET_PER_FLOOR to reshape the difficulty.
//
//  MULTIPLE BANDS: for an enemy that appears in more than one
//  depth window (e.g. floors 6–9, then again 50+), give it a
//  `bands` array of [min, max] pairs instead of minFloor/maxFloor.
//  Use Infinity for an open-ended upper end. If `bands` is
//  present it takes precedence; minFloor/maxFloor is ignored.
//    bands: [[6, 9], [50, Infinity]]
// ============================================================
const SPAWN_TABLE = [
  { type: 'drone',       cost: 1, minFloor: 1 },
  { type: 'turret',      cost: 2, minFloor: 1 },
  { type: 'dasher',      cost: 2, minFloor: 1 },
  { type: 'heavy',       cost: 4, minFloor: 3 },
  { type: 'sniper',      cost: 3, minFloor: 3 },
  { type: 'missile',     cost: 4, minFloor: 6 },
  { type: 'bombard',     cost: 4, minFloor: 6 },
  { type: 'mediumdrone', cost: 2, bands: [[6, 9], [50, Infinity]] },
  { type: 'deadeye',     cost: 3, minFloor: 4 },
  { type: 'lancer',      cost: 4, minFloor: 8 },
  { type: 'oiler',       cost: 4, minFloor: 8 },
];

// Budget scales linearly with depth: floor 1 starts at BASE_BUDGET and each
// floor adds BUDGET_PER_FLOOR. Simple and endless — no bands, no special cases.
// Raise BUDGET_PER_FLOOR for a steeper difficulty climb.
const BASE_BUDGET          = 4;    // point pool on floor 1
const BUDGET_PER_FLOOR     = 0.5;  // extra points added per floor descended
const MAX_ENEMIES_PER_ROOM = 30;   // safety cap so a room can't overflow

// Boss-relic ('special') rooms: harder because the reward is bigger.
// Applied on top of the normal floor budget — floor progression itself is
// unchanged, we just spend more of it in these rooms.
const SPECIAL_ROOM_BUDGET_MULT = 1.5;  // extra enemy budget in special rooms
const SPECIAL_ROOM_MAX_ENEMIES = 40;   // higher cap so the extra budget can spend

/** Points available to spend on a given combat floor. */
function getFloorBudget(f) {
  return Math.floor(BASE_BUDGET + (f - 1) * BUDGET_PER_FLOOR);
}

/** Enemies whose depth band(s) include this floor. */
function getAllowedSpawns(f) {
  return SPAWN_TABLE.filter(s => {
    // Multi-band form wins if present: appears if f falls in ANY [min,max] pair.
    if (s.bands) return s.bands.some(([lo, hi]) => f >= lo && f <= hi);
    // Otherwise the single min/max form (maxFloor optional).
    return f >= s.minFloor && f <= (s.maxFloor ?? Infinity);
  });
}
