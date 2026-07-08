// ============================================================
//  UPGRADES — reward decks, card selection, upgrade application
//
//  TO ADD A NEW CARD: copy any card object below, change the
//  id/name/icon/desc/color, write your apply() and canTake(),
//  and drop it into NORMAL_DECK or SPECIAL_DECK. That's it.
// ============================================================

const NORMAL_DECK = [
  {
    id: 'wide_lens', name: 'Wide Lens', icon: '◎',
    desc: 'Aim arc +15°', color: '#ff4466',
    apply() { ship.aimArc = Math.min(Math.PI, ship.aimArc + Math.PI / 12); },
    canTake() { return ship.aimArc < Math.PI; },
  },
  {
    id: 'hull_plating', name: 'Hull Plating', icon: '▣',
    desc: '+2 max hull +1hp', color: '#44aaff',
    apply() { ship.maxHp += 2; ship.hp += 1; },
    canTake() { return ship.maxHp < 10; },
  },
  {
    id: 'rapid_fire', name: 'Rapid Fire', icon: '⚡',
    desc: 'Fire rate +20%', color: '#ffaa33',
    apply() { ship.fireRate *= 0.8; },
    canTake() { return ship.fireRate > 0.03; },
  },
  {
    id: 'overdrive', name: 'Overdrive', icon: '▲',
    desc: 'Thrust +20%', color: '#ff6633',
    apply() { ship.thrustPower *= 1.20; },
    canTake() { return true; },
  },
  {
    id: 'quick_turn', name: 'Quick Turn', icon: '↻',
    desc: 'Rotation +30%', color: '#33aaaa',
    apply() { ship.rotSpeed *= 1.30; },
    canTake() { return ship.rotSpeed < 12; },
  },
  {
    id: 'extended_range', name: 'Extended Range', icon: '—→',
    desc: 'Bullet range +20%', color: '#ff6688',
    apply() { ship.bulletLife *= 1.2; },
    canTake() { return true; },
  },
  {
    id: 'accelerator', name: 'Accelerator', icon: '»',
    desc: 'Bullet speed +25%', color: '#ffccdd',
    apply() { ship.bulletSpeed *= 1.25; },
    canTake() { return true; },
  },
  {
    id: 'stabilizer', name: 'Stabilizer', icon: '═',
    desc: 'Recoil -40%', color: '#aabbcc',
    apply() { ship.recoil *= 0.6; },
    canTake() { return ship.recoil > 1; },
  },
  {
    id: 'afterburner', name: 'Afterburner', icon: '⟫',
    desc: 'Max speed +20%', color: '#44aaff',
    apply() { ship.maxSpeed *= 1.20; },
    canTake() { return true; },
  },
  {
    id: 'flash_dash', name: 'Flash Dash', icon: '⟐',
    desc: 'Dash cooldown -25%', color: '#44aaff',
    apply() { ship.dashCD *= 0.75; },
    canTake() { return ship.dashCD > 0.2; },
  },
  {
    id: 'keen_optics', name: 'Keen Optics', icon: '✧',
    desc: 'Crit chance +10%\n(crits deal double)', color: '#ffee66',
    apply() { ship.critChance += 0.10; },
    canTake() { return ship.critChance < 1; },
  },
  {
    id: 'dash_thrusters', name: 'Dash Thrusters', icon: '⟐▲',
    desc: 'Dash speed +25%', color: '#66ccff',
    apply() { ship.dashSpeed *= 1.25; },
    canTake() { return ship.dashSpeed < 700; },
  },
  {
    id: 'phase_extender', name: 'Phase Extender', icon: '⟐—',
    desc: 'Dash duration +30%\n(longer + invulnerable)', color: '#66ccff',
    apply() { ship.dashDuration *= 1.30; },
    canTake() { return ship.dashDuration < 0.5; },
  },
  // --- COMBO CARDS ---
  {
    id: 'hot_shot', name: 'Hot Shot', icon: '⚡»',
    desc: 'Fire rate +10%\nBullet speed +10%', color: '#ff8844',
    apply() { ship.fireRate *= 0.9; ship.bulletSpeed *= 1.1; },
    canTake() { return ship.fireRate > 0.03; },
  },
  {
    id: 'momentum', name: 'Momentum', icon: '▲⟫',
    desc: 'Thrust +10%\nMax speed +10%', color: '#ff8866',
    apply() { ship.thrustPower *= 1.1; ship.maxSpeed *= 1.1; },
    canTake() { return true; },
  },
  {
    id: 'fortify', name: 'Fortify', icon: '▣═',
    desc: '+1 hull, recoil -20%', color: '#6688cc',
    apply() { ship.maxHp += 1; ship.hp += 1; ship.recoil *= 0.8; },
    canTake() { return ship.maxHp < 10; },
  },
  {
    id: 'marksman', name: 'Marksman', icon: '◎»',
    desc: 'Aim arc +10°\nBullet range +5%', color: '#ff6699',
    apply() { ship.aimArc = Math.min(Math.PI, ship.aimArc + Math.PI / 18); ship.bulletLife *= 1.05; },
    canTake() { return ship.aimArc < Math.PI; },
  },
];

const SPECIAL_DECK = [
  // --- WEAPON UPGRADES ---
  {
    id: 'twin_barrels', name: 'Extra Barrels', icon: '⟐⟐',
    desc: '+1 bullets per shot', color: '#ffaa33',
    apply() { ship.shotCount += 1; },
    canTake() { return ship.shotCount < 9; },
  },
  {
    id: 'piercing', name: 'Piercing Rounds', icon: '⟿',
    desc: 'Bullets pierce +2 enemies', color: '#ffcc44',
    apply() { ship.pierceCount += 2; },
    canTake() { return ship.pierceCount < 8; },
  },
  {
    id: 'bullet_storm', name: 'Bullet Storm', icon: '⚡⚡',
    desc: 'Fire rate doubled', color: '#ffaa33',
    apply() { ship.fireRate *= 0.5; },
    canTake() { return ship.fireRate > 0.03; },
  },
  // --- BULLET BEHAVIORS ---
  {
    id: 'homing_rounds', name: 'Homing Rounds', icon: '⌾',
    desc: 'Bullets track enemies', color: '#44ddaa',
    apply() { ship.homingBullets = true; },
    canTake() { return !ship.homingBullets; },
  },
  {
    id: 'ricochet', name: 'Ricochet', icon: '◇◇',
    desc: 'Bullets bounce twice', color: '#aaddff',
    apply() { ship.bounceBullets += 2; },
    canTake() { return ship.bounceBullets < 6; },
  },
  {
    id: 'shrapnel', name: 'Shrapnel', icon: '✸',
    desc: 'Bullets split into 3', color: '#ffcc44',
    apply() { ship.splitCount = 3; },
    canTake() { return ship.splitCount === 0; },
  },
  {
    id: 'explosive_rounds', name: 'Explosive Rounds', icon: '◉',
    desc: 'Bullets explode on hit', color: '#ff6644',
    apply() { ship.explodeRadius = 30; ship.explodeDamage = 1; },
    canTake() { return ship.explodeRadius === 0; },
  },
  {
    id: 'heavy_rounds', name: 'Heavy Rounds', icon: '⬤',
    desc: 'Bigger bullets\n+50% size & hitbox', color: '#ffbb44',
    apply() { ship.bulletRadius *= 1.5; },
    canTake() { return ship.bulletRadius < 8; },
  },
  {
    id: 'deadly_precision', name: 'Deadly Precision', icon: '✧✧',
    desc: 'Crit chance +20%\nCrit damage +1x', color: '#ffee66',
    apply() { ship.critChance += 0.20; ship.critMult += 1; },
    canTake() { return ship.critMult < 6; },
  },
  {
    id: 'thorns', name: 'Thorn Plating', icon: '✶',
    desc: 'Getting hit zaps\nnearby enemies', color: '#ff6644',
    apply() {
      addHook('onShipDamaged', () => {
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (Math.hypot(e.x - ship.x, e.y - ship.y) < 90) {
            if (damageEnemy(e, 3)) enemies.splice(i, 1);
            spawnParticles(e.x, e.y, 5, '#ff6644', 90, 0.2);
          }
        }
      });
      ship._hasThorns = true;
    },
    canTake() { return !ship._hasThorns; },
  },
  {
    id: 'chain_lightning', name: 'Chain Lightning', icon: '⌁',
    desc: 'Hits arc a spark to\nanother enemy', color: '#88ddff',
    apply() {
      addHook('onBulletHit', (ev) => {
        if (ev.bullet.chainSpark) return;          // sparks don't re-chain
        if (enemies.length < 2) return;
        const src = ev.enemy;
        const spark = makeBullet(src.x, src.y, 0, -180, 0.7, 'player', {
          homing: true, homingRate: 12, radius: 2,
          chainSpark: true,
          hitCooldowns: { [src.id]: 0.7 },         // can't hit its origin
        });
        bullets.push(spark);
        spawnParticles(src.x, src.y, 4, '#88ddff', 70, 0.15);
      });
      ship._hasChain = true;
    },
    canTake() { return !ship._hasChain; },
  },
  {
    id: 'second_wind', name: 'Second Wind', icon: '✚',
    desc: 'Cheat death once\n(revive at half hull)', color: '#66ffaa',
    apply() {
      ship.reviveCharges += 1;
      if (!ship._reviveHooked) {
        ship._reviveHooked = true;
        addHook('onShipDeath', (ev) => {
          if (ship.reviveCharges <= 0) return;
          ship.reviveCharges--;
          ev.prevented = true;
          ship.hp = Math.ceil(ship.maxHp / 2);
          ship.iframes = 2.0;
          spawnParticles(ship.x, ship.y, 30, '#66ffaa', 180, 0.6);
        });
      }
    },
    canTake() { return ship.reviveCharges < 2; },
  },
  {
    id: 'seeker_rounds', name: 'Seeker Rounds', icon: '⤳',
    desc: 'On hit, bullet veers\nto another enemy', color: '#aaffee',
    apply() { ship.seekBounce += 1; },
    canTake() { return ship.seekBounce < 3; },
  },
  {
    id: 'cryo_rounds', name: 'Cryo Rounds', icon: '❄',
    desc: 'Hits chill enemies\n5 stacks = frozen', color: '#aaeeff',
    apply() {
      addHook('onBulletHit', (ev) => {
        const e = ev.enemy;
        if (!e || e.hp <= 0) return;
        e.chill = (e.chill || 0) + 1;
        if (e.chill >= 5) {
          e.chill = 0;
          e.slowFactor = e.isBoss ? 0.4 : 0;   // bosses chug, mobs freeze solid
          e.slowTimer = e.isBoss ? 1.5 : 2.5;
          spawnParticles(e.x, e.y, 10, '#aaeeff', 100, 0.35);
        } else {
          e.slowFactor = 0.55;
          e.slowTimer = 1.2;
        }
      });
      ship._hasCryo = true;
    },
    canTake() { return !ship._hasCryo; },
  },
  {
    id: 'hunters_mark', name: "Hunter's Mark", icon: '◎✚',
    desc: 'Hits stack marks:\n+15% dmg per mark', color: '#ff8866',
    apply() { ship.markBonus = 0.15; },
    canTake() { return ship.markBonus === 0; },
  },
  {
    id: 'reflector', name: 'Reflector Plating', icon: '⛉',
    desc: 'Getting hit turns nearby\nenemy shots against them', color: '#ccddff',
    apply() {
      addHook('onShipDamaged', () => {
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
          const b = enemyBullets[i];
          if (Math.hypot(b.x - ship.x, b.y - ship.y) < 100) {
            enemyBullets.splice(i, 1);
            bullets.push(makeBullet(b.x, b.y, -b.vx, -b.vy, 1.0, 'player',
              { radius: b.radius, heavy: b.heavy }));
          }
        }
        spawnRingParticles(ship.x, ship.y, 100, 14, '#ccddff', 0.25);
      });
      ship._hasReflector = true;
    },
    canTake() { return !ship._hasReflector; },
  },
  {
    id: 'glass_cannon', name: 'Glass Cannon', icon: '✦▽',
    desc: '+2 damage\n-1 max hull', color: '#ff5577',
    apply() {
      ship.damage += 2;
      ship.maxHp = Math.max(1, ship.maxHp - 1);
      ship.hp = Math.min(ship.hp, ship.maxHp);
    },
    canTake() { return ship.maxHp > 1; },
  },
  {
    id: 'bigger_payload', name: 'Bigger Payload', icon: '◉+',
    desc: 'Explosion radius +40%', color: '#ff7744',
    apply() { ship.explodeRadius *= 1.4; },
    canTake() { return ship.explodeRadius > 0 && ship.explodeRadius < 130; },
  },
  {
    id: 'overcharge', name: 'Overcharge', icon: '✦',
    desc: '+1 bullet damage', color: '#ff5588',
    apply() { ship.damage += 1; },
    canTake() { return ship.damage < 3; },
  },
  // --- MOVEMENT / DEFENSE ---
  {
    id: 'shield_dash', name: 'Shield Dash', icon: '◆',
    desc: 'Dash deals +2 damage', color: '#44aaff',
    apply() { ship.dashDamage += 2; },
    canTake() { return ship.dashDamage < 10; },
  },
  {
    id: 'vampire_rounds', name: 'Vampire Rounds', icon: '♦',
    desc: 'Kills heal 1 HP (15%)', color: '#ff4466',
    apply() { ship.vampChance += 0.15; },
    canTake() { return ship.vampChance < 0.6; },
  },
  {
    id: 'rear_gun', name: 'Rear Gun', icon: '←⟫',
    desc: 'Auto-fire backward', color: '#ff6633',
    apply() { ship.rearGun = true; },
    canTake() { return !ship.rearGun; },
  },
  {
    id: 'full_sweep', name: 'Full Sweep', icon: '⟲',
    desc: 'Aim arc becomes ±180°', color: '#33aaaa',
    apply() { ship.aimArc = Math.PI / 2; },
    canTake() { return ship.aimArc < Math.PI / 2; },
  },
  {
    id: 'hull_fortress', name: 'Hull Fortress', icon: '▣▣',
    desc: '+3 max hull, full heal', color: '#44aaff',
    apply() { ship.maxHp += 3; ship.hp = ship.maxHp; },
    canTake() { return true; },
  },
  {
    id: 'handling', name: 'Handling', icon: '⊕',
    desc: 'Max Speed +20 Thrust +20%\nRotation +20%', color: '#66ccff',
    apply() {
      ship.thrustPower *= 1.20;
      ship.maxSpeed *= 1.20;
      ship.rotSpeed *= 1.20;
    },
    canTake() { return ship.rotSpeed < 15; },
  },
];

// --- Draw 3 random cards from a deck ---
function drawRewardHand(deckType) {
  const deck = deckType === 'special' ? SPECIAL_DECK : NORMAL_DECK;
  const available = deck.filter(c => c.canTake());
  rewardCards = shuffled(available).slice(0, Math.min(3, available.length));
  rewardDeck = deckType;
  // Gamepad players get a starting highlight; mouse players hover to select
  rewardHover = inputMode === 'gamepad' ? 0 : -1;
}

// --- Amplify: re-apply an upgrade you already own (and can still stack) ---
function getOwnedStackableCards() {
  const owned = new Set(runStats.cards);
  return [...NORMAL_DECK, ...SPECIAL_DECK].filter(c => owned.has(c.name) && c.canTake());
}

function drawAmplifyHand() {
  const pool = getOwnedStackableCards();
  rewardCards = shuffled(pool).slice(0, Math.min(3, pool.length));
  rewardDeck = 'amplify';
  rewardHover = inputMode === 'gamepad' ? 0 : -1;
}

const DECK_HEADERS = {
  normal:  { title: '▣ UPGRADE ▣',     color: '#33aaaa', tag: 'STANDARD' },
  special: { title: '◆ BOSS REWARD ◆', color: '#ffaa33', tag: 'SPECIAL'  },
  amplify: { title: '⟳ AMPLIFY ⟳',     color: '#cc88ff', tag: 'AMPLIFY'  },
};

const CARD_W = 110;
const CARD_H = 140;
const CARD_GAP = 20;
const CARD_Y_OFFSET = -30;

function getCardRects() {
  const totalW = rewardCards.length * CARD_W + (rewardCards.length - 1) * CARD_GAP;
  const startX = (canvas.width - totalW) / 2;
  const startY = canvas.height / 2 + CARD_Y_OFFSET;
  const rects = [];
  for (let i = 0; i < rewardCards.length; i++) {
    rects.push({ x: startX + i * (CARD_W + CARD_GAP), y: startY, w: CARD_W, h: CARD_H });
  }
  return rects;
}

function updateRewardHover() {
  if (inputMode === 'gamepad') return;   // gamepad nav owns the highlight
  const rects = getCardRects();
  rewardHover = -1;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h) {
      rewardHover = i; break;
    }
  }
}

function handleRewardClick() {
  if (rewardHover < 0 || rewardHover >= rewardCards.length) return;
  runStats.cards.push(rewardCards[rewardHover].name);
  rewardCards[rewardHover].apply();
  spawnParticles(ship.x, ship.y, 20, (DECK_HEADERS[rewardDeck] || DECK_HEADERS.normal).color, 100, 0.5);
  rewardCards = [];
  if (rewardQueue.length > 0) { openNextReward(); return; }
  roomState = enemies.length > 0 ? 'combat' : 'cleared';
  if (roomState === 'cleared') doorLockTimer = 0.4;
}

function drawRewardScreen() {
  ctx.fillStyle = 'rgba(8, 8, 15, 0.85)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const hdr = DECK_HEADERS[rewardDeck] || DECK_HEADERS.normal;
  ctx.fillStyle = hdr.color;
  ctx.font = '18px monospace'; ctx.textAlign = 'center';
  ctx.fillText(hdr.title, canvas.width / 2, canvas.height / 2 + CARD_Y_OFFSET - 30);
  ctx.fillStyle = '#556677'; ctx.font = '11px monospace';
  ctx.fillText('Choose one', canvas.width / 2, canvas.height / 2 + CARD_Y_OFFSET - 12);

  const rects = getCardRects();
  for (let i = 0; i < rewardCards.length; i++) {
    const card = rewardCards[i];
    const r = rects[i];
    const hover = i === rewardHover;
    const lift = hover ? -4 : 0;

    ctx.fillStyle = hover ? '#1a2a3a' : '#0f1a24';
    ctx.fillRect(r.x, r.y + lift, r.w, r.h);
    ctx.strokeStyle = hover ? card.color : '#2a3a4a';
    ctx.lineWidth = hover ? 2 : 1;
    ctx.strokeRect(r.x, r.y + lift, r.w, r.h);
    ctx.fillStyle = card.color;
    ctx.fillRect(r.x + 1, r.y + lift + 1, r.w - 2, 3);

    ctx.fillStyle = card.color; ctx.font = '20px monospace';
    ctx.fillText(card.icon, r.x + r.w / 2, r.y + lift + 40);
    ctx.fillStyle = hover ? '#ffffff' : '#ccddee'; ctx.font = 'bold 11px monospace';
    ctx.fillText(card.name, r.x + r.w / 2, r.y + lift + 70);
    ctx.fillStyle = '#7a8a9a'; ctx.font = '10px monospace';
    const lines = card.desc.split('\n');
    for (let l = 0; l < lines.length; l++) {
      ctx.fillText(lines[l], r.x + r.w / 2, r.y + lift + 90 + l * 14);
    }
    ctx.fillStyle = '#334455'; ctx.font = '9px monospace';
    ctx.fillText((DECK_HEADERS[rewardDeck] || DECK_HEADERS.normal).tag, r.x + r.w / 2, r.y + lift + r.h - 10);
  }
  ctx.textAlign = 'left';
}
