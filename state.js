// ============================================================
//  STATE — all mutable game data lives here
// ============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const uiEl = document.getElementById('ui');
const crosshairEl = document.getElementById('crosshair');

let floor = 0;
let roomState = 'combat';
let transitionTimer = 0;
let transitionDir = '';
let deathTimer = 0;

const ship = {
  x: 400, y: 300,
  vx: 0, vy: 0,
  angle: -Math.PI / 2,
  aimAngle: -Math.PI / 2,
  aimArc: BASE_AIM_ARC,
  dashing: false, dashTimer: 0, dashCooldown: 0, dashAngle: 0,
  thrusterFlicker: 0,
  trail: [],
  hp: SHIP_MAX_HP, maxHp: SHIP_MAX_HP,
  braking: false,
  fireTimer: 0, shooting: false,
  iframes: 0,
  chillTimer: 0,   // >0 = player is chilled (Cryo Bomb etc.) — see CHILL_FACTOR
  oilTimer: 0,     // >0 = slipping on oil — thrust/brake dead, dash still works
  // Tuneable stats
  fireRate: BASE_FIRE_RATE,
  damage: 1,
  recoil: RECOIL,
  bulletSpeed: BULLET_SPEED,
  bulletLife: BULLET_LIFE,
  thrustPower: THRUST,
  maxSpeed: MAX_SPEED,
  rotSpeed: ROTATION_SPEED,
  drag: DRAG,
  dashCD: DASH_COOLDOWN,
  // Special upgrade stats (numbers so they can stack)
  shotCount: 1,          // bullets per trigger pull (fanned)
  pierceCount: 0,        // enemies each bullet can pass through
  vampChance: 0,         // chance a kill heals 1 hp
  dashDamage: 0,         // contact damage dealt while dashing (0 = off)
  rearGun: false,
  seekBounce: 0,         // on-hit redirects toward another enemy (times per bullet)
  markBonus: 0,          // damage bonus per mark stack on the target (0 = off)
  critChance: 0,         // chance a bullet hit crits
  critMult: 2,           // crit damage multiplier
  // Dash stats (upgradeable)
  dashSpeed: DASH_SPEED,
  dashDuration: DASH_DURATION,
  // Card event hooks: name -> array of functions (see utils.js)
  hooks: {},
  // One-time revive charges (consumed by the onShipDeath hook card)
  reviveCharges: 0,
  // Bullet behavior flags (applied to every bullet fired)
  homingBullets: false,
  homingRate: 3.5,          // radians/sec turn rate
  bounceBullets: 0,         // number of bounces (0 = none)
  explodeRadius: 0,         // AoE radius on impact (0 = none)
  explodeDamage: 1,         // damage dealt by explosion
  splitCount: 0,            // child bullets spawned on impact
  splitSpread: 0.4,         // angle spread for splits
  bulletRadius: PLAYER_BULLET_RADIUS,  // hitbox+visual radius of player bullets
};

const camera = { x: 0, y: 0 };

const bullets = [];
const enemyBullets = [];
const oilPuddles = [];   // slippery ground slicks left by Oiler globs
const particles = [];
const enemies = [];
let nextEnemyId = 1;   // stable ids so bullets can track who they've hit

let currentRoom = { w: ROOM_W, h: ROOM_H, obstacles: [] };
let doors = [];
let stars = [];

let rewardCards = [];
let rewardDeck = 'normal';
let rewardHover = -1;
// Door-offer system: each 10-floor sector guarantees 3 offer floors
// (one per band 1-3 / 4-6 / 7-9), rolled fresh when a sector begins.
let sectorBag = { sector: -99, offerFloors: [], specialGiven: false };
let pendingReward = null;   // offer carried through the door you chose
let currentRoomKind = 'normal'; // 'normal' | 'special' — special = boss-relic room, harder encounter
let doorLockTimer = 0;      // brief lock after clear to prevent accidental entry
let rewardQueue = [];       // hands to show after the current room clears

const keys = {};
let mouseX = 0, mouseY = 0;
let mouseDown = false;
let inputMode = 'keyboard';
let paused = false;
let hardcoreMode = false;   // true = no upgrades at all (no cards, no relics)
let gpAimX = 0, gpAimY = 0;
let gpAiming = false;

let pixelScale = BASE_PIXEL_SCALE;
let zoomOverride = null;   // null = auto-fit; number = manual scale set via +/-
let lastTime = performance.now();

function resetShipForNewRun() {
  ship.hp = SHIP_MAX_HP;
  ship.maxHp = SHIP_MAX_HP;
  ship.aimArc = BASE_AIM_ARC;
  ship.fireRate = BASE_FIRE_RATE;
  ship.damage = 1;
  ship.recoil = RECOIL;
  ship.bulletSpeed = BULLET_SPEED;
  ship.bulletLife = BULLET_LIFE;
  ship.thrustPower = THRUST;
  ship.maxSpeed = MAX_SPEED;
  ship.rotSpeed = ROTATION_SPEED;
  ship.drag = DRAG;
  ship.dashCD = DASH_COOLDOWN;
  ship.shotCount = 1;
  ship.pierceCount = 0;
  ship.vampChance = 0;
  ship.dashDamage = 0;
  ship.rearGun = false;
  ship.seekBounce = 0;
  ship.markBonus = 0;
  ship.critChance = 0;
  ship.critMult = 2;
  ship.dashSpeed = DASH_SPEED;
  ship.dashDuration = DASH_DURATION;
  ship.hooks = {};
  ship.reviveCharges = 0;
  // Clear one-time card flags (any ad-hoc _field set by an apply())
  for (const k in ship) { if (k[0] === '_') delete ship[k]; }
  ship.homingBullets = false;
  ship.homingRate = 3.5;
  ship.bounceBullets = 0;
  ship.explodeRadius = 0;
  ship.explodeDamage = 1;
  ship.splitCount = 0;
  ship.splitSpread = 0.4;
  ship.bulletRadius = PLAYER_BULLET_RADIUS;
  ship.chillTimer = 0;
  ship.oilTimer = 0;
  ship.iframes = 1;
}
