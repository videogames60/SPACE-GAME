// ============================================================
//  INPUT — keyboard, mouse, gamepad
// ============================================================

window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  inputMode = 'keyboard';
  // Pause toggle (not on menu/death screens); Esc also backs out of
  // menu subscreens and returns from the death screen.
  if (e.key === 'Escape') {
    if (roomState === 'menu') {
      if (menuScreen !== 'main') menuScreen = 'main';
    } else if (roomState === 'dead') {
      if (deathTimer <= 3.2) goToMenu();
    } else {
      paused = !paused;
    }
    return;
  }
  // Menu: space/enter starts a run (only from the main screen)
  if (roomState === 'menu') {
    if (menuScreen === 'main' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault(); startRun();
    }
    if (menuScreen === 'main' && (e.key === 'h' || e.key === 'H')) {
      e.preventDefault(); startRun(true);   // hardcore shortcut
    }
    return;
  }
  // Death screen: space/enter = play again (after the button delay)
  if (roomState === 'dead') {
    if ((e.key === ' ' || e.key === 'Enter') && deathTimer <= 3.2) {
      e.preventDefault(); startRun(hardcoreMode);   // replay the same mode
    }
    return;
  }
  if (paused) return;
  if (e.key === ' ' || e.key === 'Shift') {
    e.preventDefault();
    tryDash();
  }
  // Zoom controls: + / = zoom in, - / _ zoom out, 0 reset to auto-fit
  if (e.key === '=' || e.key === '+') { e.preventDefault(); setZoom(+ZOOM_STEP); }
  else if (e.key === '-' || e.key === '_') { e.preventDefault(); setZoom(-ZOOM_STEP); }
  else if (e.key === '0') { e.preventDefault(); resetZoom(); }

  // --- DEBUG KEYS — dev conveniences; delete this block for release ---
  else if (e.key.toLowerCase() === 'f' && e.shiftKey) {
    // Shift+F: skip to the next floor
    floor++;
    loadRoom('south');
  }
  else if (e.key.toLowerCase() === 'b' && e.shiftKey) {
    // Shift+B: jump to the next boss floor (next multiple of 10)
    floor = (Math.floor(floor / 10) + 1) * 10;
    loadRoom('south');
  }
  else if (e.key.toLowerCase() === 'g' && e.shiftKey) {
    // Shift+G: toggle huge hull (999) on/off — effectively god mode
    if (ship.maxHp < 999) { ship.maxHp = 999; ship.hp = 999; }
    else { ship.maxHp = SHIP_MAX_HP; ship.hp = SHIP_MAX_HP; }
  }
  else if (e.key.toLowerCase() === 'k' && e.shiftKey) {
    // Shift+K: kill everything in the room
    for (const en of enemies) spawnParticles(en.x, en.y, 8, '#ffaa44', 80, 0.3);
    enemies.length = 0;
  }
  else if (e.key.toLowerCase() === 'n' && e.shiftKey) {
    // Shift+N: summon a NORMAL card choice (debug)
    drawRewardHand('normal');
    roomState = 'reward';
  }
  else if (e.key.toLowerCase() === 'm' && e.shiftKey) {
    // Shift+M: summon a SPECIAL card choice (debug)
    drawRewardHand('special');
    roomState = 'reward';
  }
  else if (e.key.toLowerCase() === 'h' && e.shiftKey) {
    // Shift+H: insane guns (fire rate + damage) to blast through floors
    ship.fireRate = 0.04;
    ship.damage = 10;
  }
});

window.addEventListener('keyup', e => {
  keys[e.key.toLowerCase()] = false;
});

window.addEventListener('mousemove', e => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  crosshairEl.style.left = mouseX + 'px';
  crosshairEl.style.top = mouseY + 'px';
  inputMode = 'keyboard';
  crosshairEl.style.display = 'block';
});

window.addEventListener('mousedown', e => { if (e.button === 0) mouseDown = true; });
window.addEventListener('mouseup',   e => { if (e.button === 0) mouseDown = false; });

function pollGamepad() {
  const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const g of gamepads) { if (g && g.connected) { gp = g; break; } }
  if (!gp) return;

  inputMode = 'gamepad';
  crosshairEl.style.display = 'none';

  // Left stick X → rotate
  keys['_gp_rotate'] = Math.abs(gp.axes[0]) > DEADZONE ? gp.axes[0] : 0;

  // Right stick → aim
  const rx = Math.abs(gp.axes[2]) > DEADZONE ? gp.axes[2] : 0;
  const ry = Math.abs(gp.axes[3]) > DEADZONE ? gp.axes[3] : 0;
  gpAimX = rx; gpAimY = ry;
  gpAiming = Math.sqrt(rx * rx + ry * ry) > DEADZONE;

  // Triggers / bumpers
  keys['_gp_thrust'] = gp.buttons[6]?.pressed || gp.buttons[4]?.pressed || false;
  keys['_gp_shoot']  = gp.buttons[7]?.pressed || gp.buttons[5]?.pressed || false;
  keys['_gp_brake']  = gp.buttons[1]?.pressed || false;

  // Start → pause (edge-triggered)
  if (gp.buttons[9]?.pressed) {
    if (!keys['_gp_start_held']) {
      keys['_gp_start_held'] = true;
      if (roomState !== 'menu' && roomState !== 'dead') paused = !paused;
    }
  } else {
    keys['_gp_start_held'] = false;
  }

  // Reward screen: left stick / d-pad moves the highlight
  if (roomState === 'reward') {
    const navX = (Math.abs(gp.axes[0]) > 0.5 ? Math.sign(gp.axes[0]) : 0) ||
                 (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0);
    if (navX !== 0) {
      if (!keys['_gp_nav_held']) {
        keys['_gp_nav_held'] = true;
        const n = rewardCards.length;
        rewardHover = ((rewardHover < 0 ? 0 : rewardHover) + navX + n) % n;
      }
    } else {
      keys['_gp_nav_held'] = false;
    }
  }

  // A → context action (edge-triggered): start / play again / pick card / dash
  if (gp.buttons[0]?.pressed) {
    if (!keys['_gp_dash_held']) {
      keys['_gp_dash_held'] = true;
      if (roomState === 'menu') {
        if (menuScreen === 'main') startRun();
        else menuScreen = 'main';                 // A backs out of subscreens
      }
      else if (roomState === 'dead') { if (deathTimer <= 3.2) startRun(hardcoreMode); }
      else if (roomState === 'reward') handleRewardClick();
      else if (!paused) tryDash();
    }
  } else {
    keys['_gp_dash_held'] = false;
  }

  // B on the death screen → back to the main menu (edge-triggered)
  if (gp.buttons[1]?.pressed && roomState === 'dead') {
    if (!keys['_gp_back_held']) {
      keys['_gp_back_held'] = true;
      if (deathTimer <= 3.2) goToMenu();
    }
  } else if (!gp.buttons[1]?.pressed) {
    keys['_gp_back_held'] = false;
  }
}
