'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height;
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  // ===== Fizyka =====
  const PHYS_DT = 1 / 120;
  const GRAVITY = 1900;
  const JUMP_V = 660;          // ok. 3,6 kafelka w górę
  const RUN = 210;
  const ACCEL_GROUND = 2400;
  const ACCEL_AIR = 1400;
  const AIR_DRAG = 300;        // wytracanie rozpędu po bujaniu
  const MAX_FALL = 900;
  const CLIMB_SPEED = 150;
  const COYOTE = 0.1;
  const JUMP_BUFFER = 0.12;
  const STEP_UP = 12;
  const SWIM_GRAVITY = 500;
  const SWIM_STROKE = 320;
  const SWIM_MAX_FALL = 120;
  const HOOK_SPEED = 1500;
  const ROPE_MAX = 340;
  const ROPE_MIN = 28;
  const REEL_SPEED = 220;
  const SWING_ACCEL = 700;
  const FROG_RANGE = 2.5 * TILE;
  const FROG_CHANCE = 0.5;
  const FROG_COOLDOWN = 25;
  const MAX_GOWNO = 10;

  const level = buildLevel();
  const grid = level.grid;

  const S = {
    gold: 0,
    inv: {},
    quests: { main: 0, pokora: 0 },
    dug: false,
    mapRead: false,
    capTenMet: false,
    frogCooldown: 5,
    nearFrog: false,
    modal: null,
    time: 0,
    hudDirty: true,
    halinaLine: 0,
    gzgMade: 0,
    firstGowno: true,
  };

  // ===== Kafelki =====
  const ftile = v => Math.floor(v / TILE);
  const tileAt = (tx, ty) => {
    if (tx < 0 || tx >= LEVEL_W || ty < 0) return 'B';
    if (ty >= LEVEL_H) return ' ';
    return grid[ty][tx];
  };
  const solidAt = (tx, ty) => SOLID.has(tileAt(tx, ty));
  const climbAt = (tx, ty) => CLIMB.has(tileAt(tx, ty));
  // Górna krawędź platformy przenikalnej od dołu (kładka, liście, szczyt drabiny) albo null
  function platformTop(tx, ty) {
    const c = tileAt(tx, ty);
    if (ONE_WAY.has(c)) return ty * TILE + (c === 'p' ? 26 : 0);
    if (CLIMB.has(c) && !climbAt(tx, ty - 1)) return ty * TILE;
    return null;
  }
  function overlapsSolid(x, y, w, h) {
    for (let ty = ftile(y); ty <= ftile(y + h - 0.001); ty++)
      for (let tx = ftile(x); tx <= ftile(x + w - 0.001); tx++)
        if (solidAt(tx, ty)) return true;
    return false;
  }

  // ===== Gracz =====
  const P = {
    x: 0, y: 0, w: 20, h: 28, vx: 0, vy: 0, facing: 1,
    onGround: false, wasGround: false, climbing: false, inWater: false,
    coyote: 0, jumpBuf: 0, dropTimer: 0, lastSafe: null,
  };
  function placePlayer(tx, ty) {
    P.x = tx * TILE + 16 - P.w / 2;
    P.y = (ty + 1) * TILE - P.h;
    P.vx = P.vy = 0;
    P.climbing = false;
    hook = null;
  }
  const pcx = () => P.x + P.w / 2;
  const pcy = () => P.y + P.h / 2;
  const pfeet = () => P.y + P.h;

  let hook = null; // { state: 'fly'|'attached', x, y, dx, dy, traveled, len }

  // ===== Postacie i przedmioty =====
  function groundBelow(px, feet) {
    for (let ty = ftile(feet - 1); ty < LEVEL_H; ty++) if (solidAt(ftile(px), ty)) return ty * TILE;
    return LEVEL_H * TILE;
  }
  const entities = level.entities.map(e => {
    const x = e.tx * TILE + 16;
    const feet = e.feet ?? (e.ty + 1) * TILE;
    const o = { ...e, x, feet, phase: Math.random() * 6 };
    if (e.kind === 'creature') {
      Object.assign(o, { baseFeet: feet, ground: groundBelow(x, feet), dir: 0, face: 1, turn: Math.random() * 2, poop: 3 + Math.random() * 8, hop: Math.random(), air: false, vx: 0, vy: 0 });
    }
    return o;
  });
  const items = level.items.map(i => ({ id: i.id, x: i.tx * TILE + 16, feet: (i.ty + 1) * TILE }));

  const count = id => S.inv[id] || 0;
  const has = (id, n = 1) => count(id) >= n;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const approach = (v, target, d) => v < target ? Math.min(v + d, target) : Math.max(v - d, target);
  function addItem(id, n = 1) { S.inv[id] = count(id) + n; S.hudDirty = true; }
  function takeItem(id, n = 1) { S.inv[id] = count(id) - n; if (S.inv[id] <= 0) delete S.inv[id]; S.hudDirty = true; }
  function addGold(n) { S.gold += n; S.hudDirty = true; }

  // ===== Wejście =====
  const keys = new Set();
  let forcedInput = null; // do testów
  const readInput = () => forcedInput || {
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    up: keys.has('ArrowUp') || keys.has('KeyW'),
    down: keys.has('ArrowDown') || keys.has('KeyS'),
  };
  const mouse = { x: 0, y: 0, inside: false };
  let cam = { x: 0, y: 0 };

  function pressJump() { P.jumpBuf = JUMP_BUFFER; }
  function releaseJump() {
    if (P.vy < 0 && !P.inWater && !P.climbing && !(hook && hook.state === 'attached')) P.vy *= 0.5;
  }

  // ===== Hak z liną =====
  function fireHook(wx, wy) {
    if (hook) { hook = null; return; }
    const dx = wx - pcx(), dy = wy - pcy(), d = Math.hypot(dx, dy);
    if (d < 1) return;
    hook = { state: 'fly', x: pcx(), y: pcy(), dx: dx / d, dy: dy / d, traveled: 0, len: 0 };
  }
  function fireHookDefault() {
    if (mouse.inside) fireHook(mouse.x + cam.x, mouse.y + cam.y);
    else fireHook(pcx() + P.facing * 60, pcy() - 100);
  }
  function stepHook(dt) {
    if (!hook || hook.state !== 'fly') return;
    let dist = HOOK_SPEED * dt;
    while (dist > 0) {
      const s = Math.min(6, dist);
      dist -= s;
      hook.x += hook.dx * s;
      hook.y += hook.dy * s;
      hook.traveled += s;
      const ty = ftile(hook.y);
      if (ty >= 0 && HOOKABLE.has(tileAt(ftile(hook.x), ty))) {
        hook.state = 'attached';
        hook.len = Math.max(ROPE_MIN, Math.min(ROPE_MAX, Math.hypot(pcx() - hook.x, pcy() - hook.y)));
        P.climbing = false;
        return;
      }
      if (hook.traveled > ROPE_MAX || ty < 0) { hook = null; return; }
    }
  }
  function constrainRope() {
    const dx = pcx() - hook.x, dy = pcy() - hook.y, d = Math.hypot(dx, dy);
    if (d <= hook.len || d === 0) return;
    const nx = dx / d, ny = dy / d;
    const tx = hook.x + nx * hook.len - P.w / 2, ty = hook.y + ny * hook.len - P.h / 2;
    if (!overlapsSolid(tx, ty, P.w, P.h)) { P.x = tx; P.y = ty; }
    const vr = P.vx * nx + P.vy * ny;
    if (vr > 0) { P.vx -= vr * nx; P.vy -= vr * ny; }
  }

  // ===== Ruch z kolizjami =====
  function moveX(dx) {
    if (!dx) return;
    P.x += dx;
    const tx = dx > 0 ? ftile(P.x + P.w - 0.001) : ftile(P.x);
    for (let ty = ftile(P.y); ty <= ftile(P.y + P.h - 0.001); ty++) {
      if (!solidAt(tx, ty)) continue;
      const top = ty * TILE, rise = pfeet() - top;
      // Wejście na niski stopień (np. koniec schodów)
      if (P.wasGround && !P.climbing && rise > 0 && rise <= STEP_UP && !overlapsSolid(P.x, top - P.h, P.w, P.h)) {
        P.y = top - P.h;
        return;
      }
      P.x = dx > 0 ? tx * TILE - P.w : (tx + 1) * TILE;
      P.vx = 0;
      return;
    }
  }
  function moveY(dy) {
    if (!dy) return;
    const prevFeet = pfeet();
    P.y += dy;
    const x0 = ftile(P.x), x1 = ftile(P.x + P.w - 0.001);
    if (dy > 0) {
      const feet = pfeet(), ty = ftile(feet - 0.001);
      let land = null;
      for (let tx = x0; tx <= x1; tx++) {
        let top = null;
        if (solidAt(tx, ty)) top = ty * TILE;
        else if (!P.climbing && P.dropTimer <= 0) {
          const pt = platformTop(tx, ty);
          if (pt !== null && prevFeet <= pt + 0.01 && feet > pt) top = pt;
        }
        if (top !== null && (land === null || top < land)) land = top;
      }
      if (land !== null) {
        P.y = land - P.h;
        P.vy = 0;
        P.onGround = true;
        P.climbing = false;
      }
    } else {
      const ty = ftile(P.y);
      for (let tx = x0; tx <= x1; tx++) {
        if (solidAt(tx, ty)) { P.y = (ty + 1) * TILE; P.vy = 0; break; }
      }
    }
  }
  // Schody działają jak pochylnia: stopy „przyklejają się” do powierzchni
  function snapSlope() {
    const cx = pcx(), tx = ftile(cx), feet = pfeet();
    for (let ty = ftile(feet - 24); ty <= ftile(feet + 24); ty++) {
      const c = tileAt(tx, ty);
      if (!SLOPES.has(c)) continue;
      const lx = cx - tx * TILE;
      const s = c === '/' ? (ty + 1) * TILE - lx : ty * TILE + lx;
      const ok = (feet >= s - 0.01 && feet <= s + 24) || (P.wasGround && feet < s && s - feet <= 24);
      if (!ok || overlapsSolid(P.x, s - P.h, P.w, P.h)) continue;
      P.y = s - P.h;
      P.vy = 0;
      P.onGround = true;
      return;
    }
  }
  function standingOnOneWay() {
    const feet = pfeet();
    for (let tx = ftile(P.x); tx <= ftile(P.x + P.w - 0.001); tx++) {
      if (solidAt(tx, ftile(feet + 1))) return false;
    }
    for (let tx = ftile(P.x); tx <= ftile(P.x + P.w - 0.001); tx++) {
      const pt = platformTop(tx, ftile(feet + 1));
      if (pt !== null && Math.abs(pt - feet) < 1) return true;
    }
    return false;
  }
  function startClimb() {
    P.climbing = true;
    P.onGround = false;
    P.vx = P.vy = 0;
    const nx = ftile(pcx()) * TILE + 16 - P.w / 2;
    if (!overlapsSolid(nx, P.y, P.w, P.h)) P.x = nx;
  }

  function stepPlayer(dt, inp) {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir) P.facing = dir;
    P.jumpBuf = Math.max(0, P.jumpBuf - dt);
    P.dropTimer = Math.max(0, P.dropTimer - dt);
    P.coyote = P.onGround ? COYOTE : Math.max(0, P.coyote - dt);
    const tx = ftile(pcx());
    P.inWater = tileAt(tx, ftile(pcy())) === '~' || tileAt(tx, ftile(pfeet() - 4)) === '~';
    const hooked = hook && hook.state === 'attached';

    // Drabiny i pnie
    if (!P.climbing && !hooked) {
      const onLadder = climbAt(tx, ftile(pfeet() - 1)) || climbAt(tx, ftile(pcy()));
      if (inp.up && onLadder) startClimb();
      else if (inp.down && P.onGround && climbAt(tx, ftile(pfeet() + 1))) startClimb();
    }

    if (P.climbing) {
      P.vx = dir * 70;
      P.vy = ((inp.down ? 1 : 0) - (inp.up ? 1 : 0)) * CLIMB_SPEED;
      if (P.jumpBuf > 0) {
        P.climbing = false;
        P.jumpBuf = 0;
        P.vy = -JUMP_V * 0.75;
        P.vx = dir * RUN;
      }
    } else if (hooked && !P.onGround) {
      // Bujanie na linie
      P.vx = P.vx * 0.999 + dir * SWING_ACCEL * dt;
      P.vy = Math.min(P.vy + GRAVITY * dt, MAX_FALL);
      if (P.jumpBuf > 0) { hook = null; P.jumpBuf = 0; P.vy -= 180; }
    } else {
      const target = dir * RUN * (P.inWater ? 0.6 : 1);
      if (!P.onGround && Math.abs(P.vx) > RUN && Math.sign(P.vx) === Math.sign(target || P.vx)) P.vx = approach(P.vx, target, AIR_DRAG * dt);
      else P.vx = approach(P.vx, target, (P.onGround ? ACCEL_GROUND : ACCEL_AIR) * dt);

      if (P.inWater) {
        P.vy = Math.min(P.vy + SWIM_GRAVITY * dt, SWIM_MAX_FALL);
        if (P.jumpBuf > 0) { P.jumpBuf = 0; P.vy = -SWIM_STROKE; }
      } else {
        P.vy = Math.min(P.vy + GRAVITY * dt, MAX_FALL);
        if (P.jumpBuf > 0 && P.coyote > 0) {
          P.jumpBuf = 0;
          P.coyote = 0;
          if (inp.down && standingOnOneWay()) P.dropTimer = 0.25;
          else P.vy = -JUMP_V;
        }
      }
    }

    if (hook && hook.state === 'attached') {
      if (inp.up) hook.len = Math.max(ROPE_MIN, hook.len - REEL_SPEED * dt);
      if (inp.down) hook.len = Math.min(ROPE_MAX, hook.len + REEL_SPEED * dt);
    }

    P.wasGround = P.onGround;
    P.onGround = false;
    moveX(P.vx * dt);
    moveY(P.vy * dt);
    if (!P.climbing && P.vy >= 0) snapSlope();
    if (hook && hook.state === 'attached') constrainRope();

    // Zejście z drabiny górą lub bokiem
    if (P.climbing) {
      const t2 = ftile(pcx());
      if (!climbAt(t2, ftile(pfeet() - 1)) && !climbAt(t2, ftile(pcy()))) {
        P.climbing = false;
        if (P.vy < 0) P.vy = 0;
      }
    }

    if (P.onGround && solidAt(ftile(pcx()), ftile(pfeet() + 1))) P.lastSafe = { x: P.x, y: P.y };
    if (P.y > LEVEL_H * TILE + 64) {
      hook = null;
      P.x = P.lastSafe.x; P.y = P.lastSafe.y; P.vx = P.vy = 0;
      log('Auć. Spróbuj jeszcze raz.');
    }
  }

  // ===== Postacie =====
  function dropGowno(e) {
    if (items.filter(i => i.id === 'gowno').length >= MAX_GOWNO) return;
    items.push({ id: 'gowno', x: e.x, feet: e.ground });
    if (Math.abs(e.x - pcx()) < 450) log(`${CREATURE_TYPES[e.type].name} zostawia po sobie... coś. 💩`);
  }
  function updateCreature(e, dt) {
    const t = CREATURE_TYPES[e.type];
    const minX = t.home[0] * TILE + 16, maxX = t.home[1] * TILE + 16;
    e.turn -= dt;
    if (e.turn <= 0) {
      e.turn = 2 + Math.random() * 4;
      e.dir = Math.random() < 0.25 ? 0 : (Math.random() < 0.5 ? -1 : 1);
    }
    if (t.motion === 'hop') {
      if (e.air) {
        e.vy += GRAVITY * dt;
        e.x += e.vx * dt;
        e.feet += e.vy * dt;
        if (e.feet >= e.ground) { e.feet = e.ground; e.air = false; }
      } else {
        e.hop -= dt;
        if (e.hop <= 0) {
          e.hop = 0.6 + Math.random() * 1.2;
          const d = e.dir || (Math.random() < 0.5 ? -1 : 1);
          e.air = true;
          e.vy = -(300 + Math.random() * 200);
          e.vx = d * t.speed * 1.5;
          e.face = d;
        }
      }
    } else {
      e.x += e.dir * t.speed * dt;
      if (e.dir) e.face = e.dir;
      if (t.motion === 'float') e.feet = e.baseFeet + Math.sin(S.time * 1.5 + e.phase) * 14;
    }
    if (e.x < minX) { e.x = minX; e.dir = 1; e.vx = Math.abs(e.vx); }
    if (e.x > maxX) { e.x = maxX; e.dir = -1; e.vx = -Math.abs(e.vx); }
    if (t.rodzaj === MAGICAL) {
      e.poop -= dt;
      if (e.poop <= 0) { e.poop = 7 + Math.random() * 9; dropGowno(e); }
    }
  }

  function pickupItems() {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (Math.abs(it.x - pcx()) < P.w / 2 + 8 && Math.abs((it.feet - 10) - pcy()) < P.h / 2 + 8) {
        items.splice(i, 1);
        addItem(it.id);
        if (it.id === 'gowno' && S.firstGowno) {
          S.firstGowno = false;
          log('Podnosisz gówno. Gołymi rękami. Szacunek.');
        } else log(`Podnosisz: ${ITEMS[it.id].name}.`);
      }
    }
  }

  function checkFrogs() {
    const near = entities.some(e => e.kind === 'frog' && Math.abs(e.x - pcx()) < FROG_RANGE && Math.abs(e.feet - pfeet()) < FROG_RANGE);
    if (near && !S.nearFrog && S.frogCooldown <= 0 && Math.random() < FROG_CHANCE) {
      S.frogCooldown = FROG_COOLDOWN;
      openFrogOffer();
    }
    S.nearFrog = near;
  }

  // ===== Dziennik =====
  const logEl = document.getElementById('log');
  const logLines = [];
  function log(msg) {
    logLines.push(msg);
    if (logLines.length > 6) logLines.shift();
    logEl.innerHTML = logLines.map(l => `<div>${esc(l)}</div>`).join('');
  }

  // ===== Rysowanie poziomu (cache) =====
  const levelCanvas = document.createElement('canvas');
  levelCanvas.width = LEVEL_W * TILE;
  levelCanvas.height = LEVEL_H * TILE;
  const lctx = levelCanvas.getContext('2d');

  function emoji(c, ch, x, y, size) {
    c.font = `${size}px ${EMOJI_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ch, x, y);
  }
  function hash(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function dirt(c, x, y, w, h, grass) {
    c.fillStyle = '#7a5230';
    c.fillRect(x, y, w, h);
    if (grass) { c.fillStyle = '#5da34e'; c.fillRect(x, y, w, 6); }
  }

  function renderLevelCache() {
    const c = lctx;
    c.clearRect(0, 0, levelCanvas.width, levelCanvas.height);
    for (let ty = 0; ty < LEVEL_H; ty++) for (let tx = 0; tx < LEVEL_W; tx++) {
      const ch = grid[ty][tx], px = tx * TILE, py = ty * TILE, h = hash(tx, ty);
      const above = tileAt(tx, ty - 1);
      switch (ch) {
        case '#':
          dirt(c, px, py, TILE, TILE, !SOLID.has(above) && !SLOPES.has(above) && above !== '%');
          if (h < 0.3) { c.fillStyle = '#6a4628'; c.fillRect(px + h * 60, py + 14 + h * 20, 4, 3); }
          break;
        case '%':
          dirt(c, px, py, TILE, TILE, false);
          break;
        case 'B': case 'W':
          c.fillStyle = '#6e7480';
          c.fillRect(px, py, TILE, TILE);
          c.strokeStyle = '#596070';
          c.lineWidth = 2;
          c.strokeRect(px + 1, py + 1, 15, 14);
          c.strokeRect(px + 16, py + 1, 15, 14);
          c.strokeRect(px + 8, py + 17, 16, 14);
          break;
        case '/': case '\\':
          for (let k = 0; k < 4; k++) {
            const hgt = (ch === '/' ? k + 1 : 4 - k) * 8;
            dirt(c, px + k * 8, py + TILE - hgt, 8, hgt, true);
          }
          break;
        case '=':
          c.fillStyle = '#9c6b3c';
          c.fillRect(px, py, TILE, 8);
          c.fillStyle = '#6b4423';
          c.fillRect(px, py + 6, TILE, 2);
          c.fillRect(px + 4, py + 8, 3, 6);
          c.fillRect(px + 25, py + 8, 3, 6);
          break;
        case 'p':
          c.fillStyle = '#3f9b4a';
          c.beginPath();
          c.ellipse(px + 16, py + 28, 16, 5, 0, 0.3, Math.PI * 2);
          c.lineTo(px + 16, py + 28);
          c.fill();
          break;
        case 'L':
          c.fillStyle = h < 0.5 ? '#2e7d32' : '#388e3c';
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.arc(px + 8 + (k % 2) * 16, py + 8 + Math.floor(k / 2) * 16, 11, 0, Math.PI * 2);
            c.fill();
          }
          break;
        case 'I':
          c.fillStyle = '#6d4c2f';
          c.fillRect(px + 10, py, 12, TILE);
          c.fillStyle = '#5a3d25';
          c.fillRect(px + 14, py + 6 + h * 16, 3, 8);
          break;
        case 'H':
          c.fillStyle = '#a0713f';
          c.fillRect(px + 5, py, 4, TILE);
          c.fillRect(px + 23, py, 4, TILE);
          for (let k = 4; k < TILE; k += 9) c.fillRect(px + 5, py + k, 22, 3);
          break;
        case 'w': case 'd':
          c.fillStyle = '#e8d9b5';
          c.fillRect(px, py, TILE, TILE);
          c.fillStyle = '#8d6e4a';
          c.fillRect(px, py + TILE - 3, TILE, 3);
          if (ch === 'd') { c.fillStyle = '#6b4423'; c.fillRect(px + 4, py + (above === 'd' ? 4 : 0), 24, TILE); }
          break;
        case '^': case '1': case '2':
          c.fillStyle = '#a33d2f';
          c.fillRect(px, py, TILE, TILE);
          c.fillStyle = '#8c3226';
          for (let k = 4; k < TILE; k += 8) c.fillRect(px, py + k, TILE, 2);
          if (ch === '1') emoji(c, '⛪', px + 16, py + 6, 30);
          if (ch === '2') emoji(c, '🏪', px + 16, py + 6, 30);
          break;
        case '*':
          emoji(c, ['🌼', '🌸', '🌷'][Math.floor(h * 3)], px + 16, py + 24, 16);
          break;
      }
    }
    const { oak, cabin, fire } = level;
    emoji(c, '🌳', oak.tx * TILE + 16, (oak.ty + 1) * TILE - 56, 120);
    emoji(c, '🏚️', cabin.tx * TILE + 16, (cabin.ty + 1) * TILE - 30, 64);
    emoji(c, '🔥', fire.tx * TILE + 16, (fire.ty + 1) * TILE - 14, 28);
  }

  function revealPassage() {
    for (let ty = 0; ty < LEVEL_H; ty++) for (let tx = 0; tx < LEVEL_W; tx++) if (grid[ty][tx] === 'W') grid[ty][tx] = ' ';
    renderLevelCache();
  }

  // ===== Rysowanie klatki =====
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#7ec8f0');
    g.addColorStop(1, '#cfeefa');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const layers = [[0.15, '#a8d5a2', 340, 120], [0.3, '#8cc084', 400, 90]];
    for (const [par, color, base, amp] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, VIEW_H);
      for (let x = 0; x <= VIEW_W; x += 16) {
        const wx = x + cam.x * par;
        ctx.lineTo(x, base - cam.y * par + Math.sin(wx / 180) * amp * 0.5 + Math.sin(wx / 67) * amp * 0.15);
      }
      ctx.lineTo(VIEW_W, VIEW_H);
      ctx.fill();
    }
  }

  function nameTag(text, x, y, color) {
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function nearestInteractable() {
    let best = null, bestD = 44;
    for (const e of entities) {
      if (e.kind === 'frog') continue;
      const d = Math.max(Math.abs(e.x - pcx()), Math.abs((e.feet - 14) - pcy()));
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }
  const nearDigSpot = () => {
    const d = level.digSpot;
    return S.quests.main >= 2 && !S.dug && Math.abs(d.tx * TILE + 16 - pcx()) < 40 && Math.abs((d.ty + 1) * TILE - pfeet()) < 24;
  };

  function render() {
    cam.x = Math.round(Math.max(0, Math.min(pcx() - VIEW_W / 2, LEVEL_W * TILE - VIEW_W)));
    cam.y = Math.round(Math.max(0, Math.min(pcy() - VIEW_H / 2 + 40, LEVEL_H * TILE - VIEW_H)));
    drawBackground();
    ctx.drawImage(levelCanvas, cam.x, cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    if (S.quests.main >= 2 && !S.dug) {
      const d = level.digSpot;
      emoji(ctx, '❌', d.tx * TILE + 16, (d.ty + 1) * TILE - 8, 18 + Math.sin(S.time * 4) * 2);
    }
    for (const it of items) emoji(ctx, ITEMS[it.id].icon, it.x, it.feet - 10, it.id === 'galez' ? 20 : 18);

    for (const e of entities) {
      if (e.kind === 'frog') {
        const hop = Math.max(0, Math.sin(S.time * 2 + e.phase) - 0.85) * 40;
        emoji(ctx, '🐸', e.x, e.feet - 11 - hop, 22);
      } else if (e.kind === 'creature') {
        const t = CREATURE_TYPES[e.type];
        const y = e.feet - 14;
        ctx.save();
        ctx.translate(e.x, y);
        if (e.face > 0) ctx.scale(-1, 1);
        emoji(ctx, t.icon, 0, 0, 26);
        ctx.restore();
        if (t.extra) emoji(ctx, t.extra, e.x + 12, y + 6, 13);
        if (t.rodzaj === MAGICAL && Math.sin(S.time * 5 + e.phase) > 0.6) emoji(ctx, '✨', e.x + 12, y - 12, 12);
        nameTag(t.name, e.x, e.feet - 32, t.rodzaj === MAGICAL ? '#d1b3ff' : '#e8eaf0');
      } else {
        emoji(ctx, e.icon, e.x, e.feet - 14, 28);
        if (e.id === 'kurt') emoji(ctx, '🎸', e.x + 13, e.feet - 8, 16);
        nameTag(e.name, e.x, e.feet - 32, '#fff');
      }
    }

    // Lina
    if (hook) {
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pcx(), pcy());
      ctx.lineTo(hook.x, hook.y);
      ctx.stroke();
      ctx.fillStyle = '#9e9e9e';
      ctx.beginPath();
      ctx.arc(hook.x, hook.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gracz
    const icon = P.climbing ? '🧗' : P.inWater ? '🏊' : '🧑';
    ctx.save();
    ctx.translate(pcx(), pcy() - 1);
    if (P.facing > 0 && icon !== '🧑') ctx.scale(-1, 1);
    emoji(ctx, icon, 0, 0, 28);
    ctx.restore();

    // Woda na wierzchu (gracz jest „w” wodzie)
    const tx0 = ftile(cam.x), tx1 = ftile(cam.x + VIEW_W), ty0 = ftile(cam.y), ty1 = ftile(cam.y + VIEW_H);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (tileAt(tx, ty) !== '~') continue;
      ctx.fillStyle = 'rgba(40,110,210,0.6)';
      ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      if (tileAt(tx, ty - 1) !== '~') {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(tx * TILE, ty * TILE + Math.sin(S.time * 2 + tx) * 1.5, TILE, 2);
      }
    }

    // Podpowiedź [E]
    const near = nearestInteractable();
    const hintAt = near ? { x: near.x, y: near.feet - 50 } : nearDigSpot() ? { x: level.digSpot.tx * TILE + 16, y: (level.digSpot.ty + 1) * TILE - 40 } : null;
    if (hintAt) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(hintAt.x - 8, hintAt.y - 8, 16, 16);
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E', hintAt.x, hintAt.y + 1);
    }

    // Celownik haka
    if (mouse.inside && !hook) {
      const wx = mouse.x + cam.x, wy = mouse.y + cam.y;
      const inRange = Math.hypot(wx - pcx(), wy - pcy()) <= ROPE_MAX;
      ctx.strokeStyle = inRange ? 'rgba(255,255,255,0.8)' : 'rgba(255,80,80,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy, 7, 0, Math.PI * 2);
      ctx.moveTo(wx - 11, wy); ctx.lineTo(wx - 4, wy);
      ctx.moveTo(wx + 4, wy); ctx.lineTo(wx + 11, wy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ===== HUD =====
  const goldEl = document.getElementById('gold');
  const questsEl = document.getElementById('quests');
  const invEl = document.getElementById('inventory');

  function questTexts() {
    const q = S.quests, out = [];
    const main = [
      S.capTenMet ? 'Porozmawiaj z Cap One (kościół w wiosce).' : 'Rozpytaj w wiosce o Kurta.',
      'Cap One chce dowodu pokory, zanim zdradzi, gdzie jest mapa.',
      'Wykop mapę spod Starego Dębu (na klifie za stawem). Potrzebna łopata.',
      S.mapRead ? 'Idź za mapą: przez skałę za Starym Dębem, potem nad przepaścią.' : 'Przeczytaj mapę [M].',
      'Kurt żyje. Cicho sza.',
    ][q.main];
    out.push({ title: 'Mapa do Kurta', text: main, done: q.main >= 4 });
    if (q.pokora >= 1) {
      out.push({
        title: 'Dowód pokory',
        text: q.pokora >= 2 ? 'Cap One przyjął ofiarę.'
          : `Zbierz gówna po czarodziejskich istotach na łące (${Math.min(count('gowno'), 2)}/2), połącz je [C] i zanieś Cap One.`,
        done: q.pokora >= 2,
      });
    }
    return out;
  }

  function renderHud() {
    goldEl.textContent = `${S.gold}g`;
    questsEl.innerHTML = questTexts().map(q =>
      `<li class="${q.done ? 'done' : ''}"><b>${esc(q.title)}</b><br>${esc(q.text)}</li>`).join('');
    const ids = Object.keys(S.inv);
    invEl.innerHTML = ids.length === 0 ? '<i>pusto</i>' : ids.map(id =>
      `<button class="slot" data-id="${id}" title="${esc(ITEMS[id].name)}">
         <span class="icon ${ITEMS[id].icon.length > 2 ? 'small' : ''}">${ITEMS[id].icon}</span>
         <span class="cnt">${S.inv[id]}</span></button>`).join('');
    invEl.querySelectorAll('.slot').forEach(b => { b.onclick = () => { if (!S.modal) showItem(b.dataset.id); }; });
    S.hudDirty = false;
  }

  // ===== Okna modalne =====
  const modalEl = document.getElementById('modal');
  function openModal(html, keyHandler) {
    modalEl.innerHTML = `<div class="box">${html}</div>`;
    modalEl.hidden = false;
    S.modal = { keyHandler };
    keys.clear();
  }
  function closeModal() {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    S.modal = null;
    S.hudDirty = true;
  }

  function showDialog(speaker, portrait, text, options = [{ label: 'Dalej' }]) {
    const opts = options.filter(o => !o.when || o.when());
    const choose = i => { const o = opts[i]; if (!o) return; closeModal(); if (o.action) o.action(); };
    openModal(`
      <div class="dialog">
        <div class="portrait">${portrait}</div>
        <div class="body">
          <div class="speaker">${esc(speaker)}</div>
          <div class="text">${esc(text).replace(/\n/g, '<br>')}</div>
          <div class="options">${opts.map((o, i) => `<button data-i="${i}">${i + 1}. ${esc(o.label)}</button>`).join('')}</div>
        </div>
      </div>`, e => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= opts.length) choose(n - 1);
      else if ((e.key === 'Enter' || e.code === 'Space' || e.code === 'KeyE') && opts.length === 1) choose(0);
      else if (e.key === 'Escape') closeModal();
    });
    modalEl.querySelectorAll('button[data-i]').forEach(b => { b.onclick = () => choose(+b.dataset.i); });
  }

  function showItem(id) {
    const it = ITEMS[id];
    const opts = [];
    if (id === 'mapa') opts.push({ label: 'Obejrzyj mapę', action: openMap });
    opts.push({ label: 'Zamknij' });
    showDialog(it.name, it.icon, `${it.desc}\n\nMasz: ${count(id)}`, opts);
  }

  function openCrafting() {
    const rows = RECIPES.map((r, i) => {
      const ok = Object.entries(r.needs).every(([id, n]) => has(id, n));
      const needs = Object.entries(r.needs).map(([id, n]) =>
        `<span class="${has(id, n) ? 'ok' : 'missing'}">${ITEMS[id].icon} ${esc(ITEMS[id].name)} ${count(id)}/${n}</span>`).join(' + ');
      return `<div class="recipe">
        <div class="out">${ITEMS[r.out].icon} <b>${esc(ITEMS[r.out].name)}</b><div class="note">${esc(r.note)}</div></div>
        <div class="needs">${needs}</div>
        <button data-i="${i}" ${ok ? '' : 'disabled'}>${i + 1}. Zrób</button>
      </div>`;
    }).join('');
    openModal(`<h2>🔨 Rzemiosło</h2>${rows}<p class="hint">[1-${RECIPES.length}] zrób · [C/Esc] zamknij</p>`, e => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= RECIPES.length) craft(n - 1);
      else if (e.key === 'Escape' || e.code === 'KeyC') closeModal();
    });
    modalEl.querySelectorAll('button[data-i]').forEach(b => { b.onclick = () => craft(+b.dataset.i); });
  }

  function craft(i) {
    const r = RECIPES[i];
    if (!Object.entries(r.needs).every(([id, n]) => has(id, n))) return;
    for (const [id, n] of Object.entries(r.needs)) takeItem(id, n);
    addItem(r.out);
    if (r.out === 'gzg') {
      S.gzgMade++;
      log('Tworzysz gówno z gównem. Jakość: tragiczna. Dokładnie tak, jak miało być.');
    } else log(`Tworzysz: ${ITEMS[r.out].name}.`);
    openCrafting();
  }

  function openMap() {
    if (!has('mapa')) { log('Nie masz żadnej mapy.'); return; }
    if (!S.mapRead) {
      S.mapRead = true;
      S.hudDirty = true;
      revealPassage();
      log('Na mapie skała za Starym Dębem jest narysowana przerywaną linią.');
    }
    const W = 600, H = Math.round(W * LEVEL_H / LEVEL_W), sc = W / (LEVEL_W * TILE);
    openModal(`<h2>🗺️ Mapa do Kurta</h2><canvas id="mapview" width="${W}" height="${H}"></canvas>
      <p class="hint">„On żyje.” — ktoś dopisał ołówkiem. [M/Esc] zamknij</p>`, e => {
      if (e.key === 'Escape' || e.code === 'KeyM') closeModal();
    });
    const mv = document.getElementById('mapview').getContext('2d');
    mv.fillStyle = '#e9dcb8';
    mv.fillRect(0, 0, W, H);
    mv.filter = 'sepia(0.8)';
    mv.drawImage(levelCanvas, 0, 0, W, H);
    mv.filter = 'none';
    const d = level.digSpot, k = entities.find(e => e.id === 'kurt');
    mv.strokeStyle = '#b71c1c';
    mv.lineWidth = 2;
    mv.setLineDash([4, 3]);
    mv.beginPath();
    mv.moveTo((d.tx * TILE + 16) * sc, (d.ty + 0.5) * TILE * sc);
    mv.lineTo(131 * TILE * sc, (d.ty + 0.5) * TILE * sc);
    mv.quadraticCurveTo(141 * TILE * sc, 14 * TILE * sc, 150 * TILE * sc, (d.ty + 0.5) * TILE * sc);
    mv.lineTo(k.x * sc, (d.ty + 0.5) * TILE * sc);
    mv.stroke();
    mv.setLineDash([]);
    mv.font = 'bold 18px sans-serif';
    mv.fillStyle = '#b71c1c';
    mv.textAlign = 'center';
    mv.textBaseline = 'middle';
    mv.fillText('X', k.x * sc, (k.feet - 30) * sc);
    mv.fillStyle = '#1565c0';
    mv.beginPath();
    mv.arc(pcx() * sc, pcy() * sc, 3, 0, Math.PI * 2);
    mv.fill();
  }

  // --- Żaba: sama oferuje hundo, kiedy przechodzisz obok ---
  function openFrogOffer() {
    const answer = yes => {
      closeModal();
      if (yes) { addGold(100); log('Żaba kiwa głową z aprobatą. +100g'); }
      else log('Żaba patrzy na ciebie z głębokim rozczarowaniem.');
    };
    openModal(`<div class="frog">
        <img src="../game/img/toad.webp" alt="Toad hands you a hundo. Do you accept?">
        <div class="options row"><button id="frog-yes">1. Tak</button><button id="frog-no">2. Nie</button></div>
      </div>`, e => {
      if (e.key === '1' || e.key === 'Enter' || e.code === 'KeyT') answer(true);
      else if (e.key === '2' || e.key === 'Escape' || e.code === 'KeyN') answer(false);
    });
    document.getElementById('frog-yes').onclick = () => answer(true);
    document.getElementById('frog-no').onclick = () => answer(false);
  }

  // ===== Rozmowy =====
  function talkCapTen(e) {
    const say = (text, opts) => showDialog('Cap Ten', '💂', text, opts);
    if (S.capTenMet) return say(pick(['Spokój w wiosce. Tak ma zostać.', 'Cap One jest w środku. Nie hałasuj.', 'Odmaszerować.']));
    say('Stój! Cap Ten, straż wiejska. Nie widziałem cię tu wcześniej. Czego szukasz?', [
      {
        label: 'Szukam Kurta Cobaina.',
        action: () => say('...Kurta. Hm.\n\nNie moja działka. W takich sprawach tylko Cap One, tu za mną. Powiedz, że ja cię przysłałem.', [{
          label: 'Dziękuję.',
          action: () => { S.capTenMet = true; S.hudDirty = true; e.x -= 24; log('Cap Ten robi krok w bok.'); },
        }]),
      },
      { label: 'Niczego, tylko przechodzę.', action: () => say('To przechodź. Wolnym krokiem.') },
    ]);
  }

  function talkCapOne() {
    const q = S.quests;
    const say = (text, opts) => showDialog('Cap One', '🧙', text, opts);
    if (q.main === 0) {
      if (!S.capTenMet) return say('Hm? Nie znamy się. Obcych przyjmuję tylko wtedy, gdy przyśle ich Cap Ten.');
      say('Witaj, wędrowcze. Jestem Cap One. Cap Ten mówił, że przyjdziesz.', [{
        label: 'Szukam Kurta Cobaina.',
        action: () => say('Ciszej... Tak. Legendy i anegdoty mówią, że żyje. I tak — istnieje mapa. Wiem, gdzie jest.\n\nAle nie powiem tego byle komu. Najpierw dowód pokory.', [{
          label: 'Jaki dowód?',
          action: () => say('Przynieś mi gówno z gównem.\n\nCzarodziejskie istoty na łące na wschód stąd... zostawiają po sobie pewne rzeczy. Zbierz dwa gówna i połącz je ze sobą [C — rzemiosło]. To będzie twoja ofiara.', [{
            label: '...Dobra.',
            action: () => { q.main = 1; q.pokora = 1; S.hudDirty = true; log('Nowe zadanie: Dowód pokory.'); },
          }]),
        }]),
      }]);
    } else if (q.main === 1) {
      if (has('gzg')) {
        say('Czy to jest to, o czym myślę?', [
          {
            label: 'Oddaj gówno z gównem',
            action: () => {
              takeItem('gzg');
              q.pokora = 2; q.main = 2; S.hudDirty = true;
              log('Zadanie ukończone: Dowód pokory.');
              say('(Cap One ogląda dar z namaszczeniem.)\n\nTak... Bylejakość w najczystszej postaci. Gorzej już się nie dało. Test pokory zaliczony.\n\nMapa jest zakopana pod Starym Dębem, na szczycie klifu za stawem. Szukaj znaku X. Potrzebna ci będzie łopata: zrób ją z kija i kamienia albo kup u Zenka.', [{ label: 'Dzięki, Cap One!' }]);
            },
          },
          { label: 'Jeszcze nie teraz' },
        ]);
      } else if (has('gowno', 2)) {
        say('Masz dwa gówna, ale osobno. Połącz je [C]. Gówno Z gównem. To ważne.');
      } else {
        say('Dwa gówna. Połączone. Gówno z gównem. Nie komplikuj tego.\n\nIstoty są na łące na wschód od wioski.');
      }
    } else if (q.main === 2) {
      say('Stary Dąb, klif za stawem. Znak X. Kop.');
    } else if (q.main === 3) {
      say('Masz mapę? Niech cię prowadzi. Pozdrów go ode mnie... jeśli żyje.');
    } else {
      say('Więc to prawda... Nie mów nikomu. Ja też nie powiem. Tajemnica spowiedzi.');
    }
  }

  function talkZenek() {
    const say = (text, opts) => showDialog('Zenek', '🧔', text, opts);
    const back = { label: 'Wróć', action: talkZenek };
    const buy = (id, price) => {
      if (S.gold < price) return say('Za darmo to w kościele. U Cap One.', [back]);
      addGold(-price); addItem(id);
      log(`Kupujesz: ${ITEMS[id].name} (-${price}g).`);
      talkZenek();
    };
    const sell = (id, price) => {
      takeItem(id); addGold(price);
      log(`Sprzedajesz: ${ITEMS[id].name} (+${price}g).`);
      talkZenek();
    };
    say(`Zenek, handel i usługi. Czego?\n\n(Masz ${S.gold}g)`, [
      ...SHOP.buy.map(o => ({ label: `Kup: ${ITEMS[o.item].name} (${o.price}g)`, action: () => buy(o.item, o.price) })),
      ...SHOP.sell.map(o => ({ label: `Sprzedaj: ${ITEMS[o.item].name} (${o.price}g)`, when: () => has(o.item), action: () => sell(o.item, o.price) })),
      {
        label: 'Sprzedaj: Gówno z gównem', when: () => has('gzg'),
        action: () => say('Gówno z gównem? Nie. Nawet ja mam jakieś standardy. To najgorszej jakości towar, jaki w życiu widziałem.', [back]),
      },
      { label: 'Jakieś plotki?', action: () => say(pick([
        'Mówią, że żaby przy stawie rozdają hundo. Głupie żaby. Ja bym nie dał.',
        'Za stawem jest klif. Kto ma hak z liną, ten ma wszędzie blisko.',
      ]), [back]) },
      { label: 'Do widzenia' },
    ]);
  }

  const HALINA_LINES = [
    'Żaby przy stawie czasem oferują hundo. Bierz, dziecko, bierz. Za moich czasów żaba dawała najwyżej pięć dych.',
    'Jak potrzebujesz gałęzi, to szukaj w koronach drzew. Na drzewo się wchodzi po pniu, dziecko.',
    'Cap One to dobry człowiek. Tylko te jego zachcianki...',
    'Cap Ten pilnuje wioski od trzydziestu lat. Wcześniej pływał. Albo latał. Nikt już nie pamięta.',
    'Masz hak z liną? To rzucaj w skały albo w gałęzie i się bujaj. Ja w twoim wieku tak do sklepu chodziłam.',
  ];
  function talkHalina() {
    showDialog('Babka Halina', '👵', HALINA_LINES[S.halinaLine++ % HALINA_LINES.length]);
  }

  function talkKurt(e) {
    const say = (text, opts) => showDialog(e.name, '👱', text, opts);
    if (S.quests.main >= 4) return say('Cicho sza, pamiętasz? 🎸');
    const finale = () => say('Dobra. Zagram ci coś. Ale nikomu ani słowa, umowa?', [{
      label: 'Umowa.',
      action: () => { S.quests.main = 4; S.hudDirty = true; log('Zadanie ukończone: Mapa do Kurta.'); showEnding(); },
    }]);
    const wand = () => has('rozdzka')
      ? say('Czekaj... to różdżka bylejakości? Stary... to jest bardziej grunge niż wszystko, co kiedykolwiek nagrałem.', [{ label: 'Dzięki?', action: finale }])
      : finale();
    say('...O kurczę. Ktoś mnie znalazł.', [{
      label: 'Kurt? Kurt Cobain?!',
      action: () => {
        e.name = 'Kurt';
        say('Ciii. Nie tak głośno. Tak, to ja.\n\nWszyscy myślą, że... no wiesz. A ja tu siedzę, stroję gitarę i karmię czarodziejskie istoty.', [
          { label: 'Ale jak to możliwe?', action: () => say('Legendy i anegdoty, stary. Ludzie wierzą w to, w co chcą. A Cap One trzyma gębę na kłódkę. Dobry chłop.', [{ label: 'Dalej', action: wand }]) },
          { label: 'Mam mapę!', action: () => say('Widzę. Ta mapa miała zostać pod dębem na zawsze. No ale trudno.', [{ label: 'Dalej', action: wand }]) },
        ]);
      },
    }]);
  }

  function showEnding() {
    openModal(`<div class="ending">
        <h2>🎸 KONIEC PROTOTYPU 🎸</h2>
        <p>Kurt żyje. Mapa nie kłamała.<br>Siedzicie przy ognisku na skraju przepaści, a czarodziejskie istoty tańczą do przesteru.</p>
        <p>Złoto: <b>${S.gold}g</b><br>Wyprodukowane gówna z gównem: <b>${S.gzgMade}</b></p>
        <div class="options"><button id="end-ok">Graj dalej</button></div>
      </div>`, e => { if (e.key === 'Enter' || e.key === 'Escape') closeModal(); });
    document.getElementById('end-ok').onclick = closeModal;
  }

  // ===== Interakcja [E] =====
  function interact() {
    if (nearDigSpot()) return dig();
    const e = nearestInteractable();
    if (e) {
      if (e.kind === 'creature') {
        const t = CREATURE_TYPES[e.type];
        return log(`${t.name}${t.rodzaj ? ` (${t.rodzaj})` : ''}: ${pick(t.lines)}`);
      }
      if (e.id === 'capone') return talkCapOne();
      if (e.id === 'capten') return talkCapTen(e);
      if (e.id === 'zenek') return talkZenek();
      if (e.id === 'halina') return talkHalina();
      if (e.id === 'kurt') return talkKurt(e);
    }
    const tx = ftile(pcx() + P.facing * 20), ty = ftile(pcy());
    if (tileAt(tx, ty) === 'W') return log('Ta skała brzmi dziwnie pusto.');
    const { oak } = level;
    if (Math.abs(oak.tx * TILE + 16 - pcx()) < 64 && Math.abs((oak.ty + 1) * TILE - pfeet()) < 24) return log('Stary Dąb. Pamięta czasy, kiedy grunge był nowy.');
  }

  function dig() {
    if (!has('lopata')) { log('Ziemia jest tu miękka. Gdyby tylko mieć łopatę...'); return; }
    S.dug = true;
    addItem('mapa');
    S.quests.main = 3;
    showDialog('Stary Dąb', '🌳', 'Kopiesz... Łopata (która jest kilofem) uderza w coś twardego.\n\nSkrzynka! W środku: Mapa do Kurta.\n\nPrzeczytaj ją [M], żeby wiedzieć, dokąd iść.');
  }

  // ===== Pętla =====
  let acc = 0;
  function update(dt) {
    S.time += dt;
    if (S.frogCooldown > 0) S.frogCooldown -= dt;
    if (S.modal) return;
    acc += dt;
    const inp = readInput();
    while (acc >= PHYS_DT) {
      stepHook(PHYS_DT);
      stepPlayer(PHYS_DT, inp);
      acc -= PHYS_DT;
    }
    for (const e of entities) if (e.kind === 'creature') updateCreature(e, dt);
    pickupItems();
    checkFrogs();
  }

  // ===== Klawiatura i mysz =====
  const JUMP_KEYS = new Set(['Space', 'KeyZ']);
  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  window.addEventListener('keydown', e => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (S.modal) { if (!e.repeat) S.modal.keyHandler(e); return; }
    keys.add(e.code);
    if (e.repeat) return;
    if (JUMP_KEYS.has(e.code)) pressJump();
    else if (e.code === 'KeyE') interact();
    else if (e.code === 'KeyF') fireHookDefault();
    else if (e.code === 'KeyC') openCrafting();
    else if (e.code === 'KeyM') openMap();
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (JUMP_KEYS.has(e.code)) releaseJump();
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('mousedown', e => {
    if (S.modal) return;
    if (e.button === 2) { hook = null; return; }
    if (e.button === 0) fireHook(mouse.x + cam.x, mouse.y + cam.y);
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  document.getElementById('btn-craft').onclick = () => { if (!S.modal) openCrafting(); };
  document.getElementById('btn-map').onclick = () => { if (!S.modal) openMap(); };

  // Konsola deweloperska (F12): debug.addItem('gowno', 2), debug.tp(110, 20), debug.S.gold = 500
  window.debug = {
    S, P, level, entities, items, addItem, addGold, interact, openFrogOffer, openMap, openCrafting, craft, closeModal, fireHook,
    get hook() { return hook; },
    tp(tx, ty) { placePlayer(tx, ty); },
    // Symulacja fizyki bez renderowania: debug.sim(1.5, { right: true }, { jump: true })
    sim(seconds, inp = {}, { jump = false } = {}) {
      forcedInput = { left: false, right: false, up: false, down: false, ...inp };
      if (jump) pressJump();
      for (let t = 0; t < seconds; t += PHYS_DT) { stepHook(PHYS_DT); stepPlayer(PHYS_DT, forcedInput); pickupItems(); }
      forcedInput = null;
      return { tx: +(pcx() / TILE).toFixed(2), feetTy: +(pfeet() / TILE).toFixed(2), onGround: P.onGround, climbing: P.climbing };
    },
    modalButtons: () => [...modalEl.querySelectorAll('button')].map(b => b.textContent.trim()),
    click: label => [...modalEl.querySelectorAll('button')].find(b => b.textContent.includes(label)).click(),
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    if (S.hudDirty) renderHud();
    requestAnimationFrame(frame);
  }

  placePlayer(level.playerStart.tx, level.playerStart.ty);
  P.lastSafe = { x: P.x, y: P.y };
  renderLevelCache();
  renderHud();
  log('A/D — ruch, Spacja — skok, W/S — drabiny, mysz/F — hak z liną, E — rozmowa, C — rzemiosło, M — mapa.');
  showDialog('Legenda', '📜',
    'Mówią, że Kurt Cobain żyje.\n\nLegendy, anegdoty, wpisy na forach... Ale ty wiesz swoje. Gdzieś istnieje mapa, która prowadzi do jego kryjówki.\n\nNajbliższa wioska jest tuż obok. Ktoś tam musi coś wiedzieć.',
    [{ label: 'Ruszajmy' }]);
  requestAnimationFrame(frame);
})();
