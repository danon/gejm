'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height;
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const PLAYER_SPEED = 4.5;   // kafelki na sekundę
  const PLAYER_R = 0.3;       // promień ciała (w kafelkach)
  const NPC_R = 0.35;
  const CREATURE_R = 0.3;
  const TALK_RANGE = 1.4;
  const MAX_GOWNO_ON_MAP = 14;
  const FROG_RANGE = 1.6;     // żaba zaczepia, gdy przechodzisz tak blisko
  const FROG_COOLDOWN = 30;   // ta sama żaba odezwie się znowu po tylu sekundach
  const FROG_GAP = 4;         // przerwa między ofertami różnych żab

  const world = buildWorld();
  const S = {
    gold: 0,
    inv: {},
    quests: { main: 0, pokora: 0 },
    dug: false,
    mapRead: false,
    menelAsked: false,
    frogReadyAt: 3,
    hundosTaken: 0,
    modal: null,
    time: 0,
    hudDirty: true,
    halinaLine: 0,
    capTenMet: false,
    gzgMade: 0,
    firstGowno: true,
  };
  const player = { x: world.playerStart.x, y: world.playerStart.y, dir: { x: 0, y: 1 }, walking: false, face: 1, phase: 0 };
  const mops = world.entities.find(e => e.type === 'mops');
  const kurt = world.entities.find(e => e.id === 'kurt');

  // ===== Pomocnicze =====
  const idx = (x, y) => y * MAP_W + x;
  const tileAt = (x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) ? T.TREE : world.tiles[idx(x, y)];
  const solidAt = (x, y) => SOLID_TILES.has(tileAt(Math.floor(x), Math.floor(y)));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const count = id => S.inv[id] || 0;
  const has = (id, n = 1) => count(id) >= n;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const ctype = e => CREATURE_TYPES[e.type];

  function addItem(id, n = 1) { S.inv[id] = count(id) + n; S.hudDirty = true; }
  function takeItem(id, n = 1) { S.inv[id] = count(id) - n; if (S.inv[id] <= 0) delete S.inv[id]; S.hudDirty = true; }
  function addGold(n) { S.gold += n; S.hudDirty = true; }
  function setMain(n) { S.quests.main = n; S.hudDirty = true; }

  // ===== Ruch i kolizje =====
  function hitsTiles(x, y, r) {
    return solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r);
  }
  // Stojące postacie (NPC) blokują drogę; ruch, który oddala od nich, zawsze jest dozwolony
  function hitsNpc(body, x, y, r) {
    for (const o of world.entities) {
      if (o === body || o.kind !== 'npc') continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < r + NPC_R && d < dist(o, body)) return true;
    }
    return false;
  }
  // Przesuwa ciało o tyle, ile się da (dosuwa do ściany zamiast stawać przed nią)
  function moveBody(body, dx, dy, r, collideNpcs) {
    const free = (x, y) => !hitsTiles(x, y, r) && !(collideNpcs && hitsNpc(body, x, y, r));
    let moved = false;
    for (let i = 0; i < 4 && dx; i++, dx /= 2) {
      if (free(body.x + dx, body.y)) { body.x += dx; moved = true; break; }
    }
    for (let i = 0; i < 4 && dy; i++, dy /= 2) {
      if (free(body.x, body.y + dy)) { body.y += dy; moved = true; break; }
    }
    return moved;
  }

  // ===== Dziennik =====
  const logEl = document.getElementById('log');
  const logLines = [];
  function log(msg) {
    logLines.push(msg);
    if (logLines.length > 6) logLines.shift();
    logEl.innerHTML = logLines.map(l => `<div>${esc(l)}</div>`).join('');
  }

  // ===== Mapa (cache) =====
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = MAP_W * TILE;
  mapCanvas.height = MAP_H * TILE;
  const mctx = mapCanvas.getContext('2d');

  function hash(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function emoji(c, ch, x, y, size) {
    c.font = `${size}px ${EMOJI_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ch, x, y);
  }

  function renderMapCache() {
    const c = mctx;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const t = world.tiles[idx(x, y)];
      const px = x * TILE, py = y * TILE, h = hash(x, y);
      const cx = px + TILE / 2, cy = py + TILE / 2;
      c.fillStyle = h < 0.5 ? '#5da34e' : '#589c49';
      if (t === T.PATH) c.fillStyle = h < 0.5 ? '#c9a66b' : '#c4a065';
      if (t === T.WATER) c.fillStyle = '#3b7dd8';
      if (t === T.ROOF) c.fillStyle = '#a33d2f';
      if (t === T.WALL || t === T.DOOR) c.fillStyle = '#e0cfa8';
      c.fillRect(px, py, TILE, TILE);

      switch (t) {
        case T.TREE:
        case T.HIDDEN:
          emoji(c, h < 0.6 ? '🌲' : '🌳', cx, cy, 28);
          break;
        case T.FLOWER:
          emoji(c, ['🌼', '🌸', '🌷'][Math.floor(h * 3)], cx, cy, 14);
          break;
        case T.WATER:
          c.strokeStyle = 'rgba(255,255,255,0.25)';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(px + 8 + h * 16, py + 10 + h * 12, 5, 0.2, Math.PI - 0.2);
          c.stroke();
          break;
        case T.ROOF:
          c.fillStyle = '#8c3226';
          for (let i = 4; i < TILE; i += 8) c.fillRect(px, py + i, TILE, 2);
          break;
        case T.DOOR:
          c.fillStyle = '#6b4423';
          c.fillRect(px + 8, py + 6, 16, 26);
          break;
        case T.CABIN:
          emoji(c, '🏚️', cx, cy, 30);
          break;
        case T.FIRE:
          emoji(c, '🔥', cx, cy, 24);
          break;
      }
    }
    // Duże obiekty na wierzchu
    emoji(c, '🌳', 14 * TILE + 16, 5 * TILE + 12, 46);
    emoji(c, '⛪', 6 * TILE + 16, 12 * TILE + 16, 30);
    emoji(c, '🏪', 15 * TILE + 16, 12 * TILE + 16, 30);
  }

  // ===== Cel interakcji =====
  const INTERACTIVE_TILES = new Set([T.TREE, T.OAK, T.HIDDEN, T.CABIN, T.DOOR, T.FIRE, T.WATER]);

  function findTarget() {
    const ds = { x: world.digSpot.x + 0.5, y: world.digSpot.y + 0.5 };
    if (S.quests.main >= 2 && !S.dug && dist(player, ds) < 1.3) return { type: 'dig', x: ds.x, y: ds.y };

    let best = null, bestScore = Infinity;
    for (const e of world.entities) {
      if (e.kind === 'frog') continue; // żaba sama zaczepia, z nią się nie rozmawia
      const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
      if (d > TALK_RANGE) continue;
      const facing = d < 0.01 ? 1 : (dx * player.dir.x + dy * player.dir.y) / d;
      if (facing < -0.2) continue;
      const score = d - facing * 0.5;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) return { type: 'entity', e: best, x: best.x, y: best.y };

    const tx = Math.floor(player.x + player.dir.x * 0.75), ty = Math.floor(player.y + player.dir.y * 0.75);
    const t = tileAt(tx, ty);
    if (INTERACTIVE_TILES.has(t)) return { type: 'tile', t, tx, ty, x: tx + 0.5, y: ty + 0.5 };
    return null;
  }

  // ===== Rysowanie =====
  const cam = { x: 0, y: 0 };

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

  function render() {
    cam.x = Math.round(Math.max(0, Math.min(player.x * TILE - VIEW_W / 2, MAP_W * TILE - VIEW_W)));
    cam.y = Math.round(Math.max(0, Math.min(player.y * TILE - VIEW_H / 2, MAP_H * TILE - VIEW_H)));

    ctx.drawImage(mapCanvas, cam.x, cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // Znak X
    if (S.quests.main >= 2 && !S.dug) {
      const { x, y } = world.digSpot;
      emoji(ctx, '❌', x * TILE + 16, y * TILE + 16, 20 + Math.sin(S.time * 4) * 2);
    }

    // Przedmioty na ziemi
    for (const [k, id] of world.items) {
      const [x, y] = k.split(',').map(Number);
      emoji(ctx, ITEMS[id].icon, x * TILE + 16, y * TILE + 18, id === 'gowno' ? 18 : 16);
    }

    // Postacie (sortowane po y)
    const drawables = [...world.entities, player].sort((a, b) => a.y - b.y);
    for (const e of drawables) {
      const cx = e.x * TILE;
      let cy = e.y * TILE;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      const look = e === player ? LOOKS.player : e.kind === 'frog' ? LOOKS.frog : e.kind === 'creature' ? LOOKS[e.type] : LOOKS[e.id];
      if (e.kind === 'npc') {
        // Stojące postacie odwracają się w stronę gracza
        if (Math.abs(player.x - e.x) > 0.2 && dist(player, e) < 4) e.face = Math.sign(player.x - e.x);
      }
      Sprites.draw(ctx, look, cx, cy, {
        time: S.time, phase: e.phase || 0, walking: !!e.walking,
        face: e.face || 1, side: !!e.side, back: !!e.back,
      });
      if (e.kind === 'creature') {
        const t = ctype(e);
        if (t.rodzaj === MAGICAL && Math.sin(S.time * 5 + e.phase) > 0.6) emoji(ctx, '✨', cx + 12, cy - 16, 12);
        nameTag(t.name, cx, cy - 24, t.rodzaj === MAGICAL ? '#d1b3ff' : '#cfd3dc');
      } else if (e.kind === 'npc') {
        nameTag(e.name, cx, cy - 24, '#fff');
      }
    }

    // Podpowiedź interakcji
    const target = !S.modal && findTarget();
    if (target) {
      const px = target.x * TILE, py = target.y * TILE - 38;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(px - 7, py - 7, 14, 14);
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E', px, py);
    }
    ctx.restore();
  }

  // ===== HUD =====
  const goldEl = document.getElementById('gold');
  const questsEl = document.getElementById('quests');
  const invEl = document.getElementById('inventory');

  function mainQuestText() {
    switch (S.quests.main) {
      case 0: return S.capTenMet ? 'Cap Ten gada coś o mapie do Kurta Cobaina. Bzdury, ale Cap One (kościół) podobno wie więcej.' : 'Rozejrzyj się po wiosce.';
      case 1: return 'Cap One chce dowodu pokory, zanim zdradzi, gdzie jest mapa.';
      case 2: return 'Wykop mapę spod Starego Dębu (północ). Potrzebna łopata.';
      case 3:
        if (has('mapa')) return 'Mapa jest cała. Przeczytaj ją [M].';
        if (has('mapa2')) return 'Masz obie połówki. Złóż je [C].';
        if (S.menelAsked) return 'Menel odda drugą połówkę mapy za flaszkę.';
        return 'Pod dębem była tylko połowa mapy. Kto ma drugą?';
      case 4: return 'Podążaj za mapą: ukryta ścieżka na wschód od łąki.';
      case 5: return mops.following ? 'Zaprowadź mopsa do Kurta.' : 'Kurt nie zagra bez swojego mopsa. Mops uciekł do wioski.';
      default: return 'Kurt żyje. Cicho sza.';
    }
  }

  function questTexts() {
    const q = S.quests, out = [];
    out.push({ title: 'Mapa do Kurta', text: mainQuestText(), done: q.main >= 6 });
    if (q.pokora >= 1) {
      out.push({
        title: 'Dowód pokory',
        text: q.pokora >= 2 ? 'Cap One przyjął ofiarę.'
          : `Zbierz gówna na łące (${Math.min(count('gowno'), 2)}/2), połącz je [C] w gówno z gównem i zanieś Cap One.`,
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
    invEl.querySelectorAll('.slot').forEach(b => { b.onclick = () => showItem(b.dataset.id); });
    S.hudDirty = false;
  }

  // ===== Okna modalne =====
  const modalEl = document.getElementById('modal');

  function openModal(html, keyHandler) {
    modalEl.innerHTML = `<div class="box">${html}</div>`;
    modalEl.hidden = false;
    S.modal = { keyHandler };
    held.length = 0;
    mouse.down = false;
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

  // --- Rzemiosło ---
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
    } else if (r.out === 'mapa') {
      log('Połówki pasują. Prawie. Mapa do Kurta jest cała. Przeczytaj ją [M].');
    } else {
      log(`Tworzysz: ${ITEMS[r.out].name}.`);
    }
    openCrafting();
  }

  // --- Mapa do Kurta ---
  function openMap() {
    if (!has('mapa')) {
      log(has('mapa1') ? 'Połowa mapy pokazuje głównie... połowę. Potrzebna druga.' : 'Nie masz żadnej mapy.');
      return;
    }
    if (!S.mapRead) {
      S.mapRead = true;
      for (const i of world.hidden) world.tiles[i] = T.PATH;
      renderMapCache();
      if (S.quests.main < 4) setMain(4);
      log('Mapa pokazuje ukrytą ścieżkę przez wschodni las. Drzewa, których tam nie ma...');
    }
    const scale = 6;
    openModal(`<h2>🗺️ Mapa do Kurta</h2><canvas id="mapview" width="${MAP_W * scale}" height="${MAP_H * scale}"></canvas>
      <p class="hint">„On żyje.” — ktoś dopisał ołówkiem. [M/Esc] zamknij</p>`, e => {
      if (e.key === 'Escape' || e.code === 'KeyM') closeModal();
    });
    const mv = document.getElementById('mapview').getContext('2d');
    mv.filter = 'sepia(0.8)';
    mv.drawImage(mapCanvas, 0, 0, MAP_W * scale, MAP_H * scale);
    mv.filter = 'none';
    mv.strokeStyle = '#b71c1c';
    mv.lineWidth = 2;
    mv.setLineDash([4, 3]);
    mv.beginPath();
    mv.moveTo(36 * scale, 15.5 * scale);
    mv.lineTo(40.5 * scale, 15.5 * scale);
    mv.lineTo(40.5 * scale, 7 * scale);
    mv.stroke();
    mv.setLineDash([]);
    mv.font = 'bold 22px sans-serif';
    mv.fillStyle = '#b71c1c';
    mv.textAlign = 'center';
    mv.textBaseline = 'middle';
    mv.fillText('X', 43 * scale, 6 * scale);
    mv.fillStyle = '#1565c0';
    mv.beginPath();
    mv.arc(player.x * scale, player.y * scale, 4, 0, Math.PI * 2);
    mv.fill();
  }

  // --- Żaba ---
  function openFrogOffer() {
    const answer = yes => {
      closeModal();
      if (yes) {
        addGold(100);
        S.hundosTaken++;
        log('Żaba kiwa głową z aprobatą. +100g');
      } else {
        log('Żaba patrzy na ciebie z głębokim rozczarowaniem.');
      }
    };
    openModal(`<div class="frog">
        <img src="img/toad.webp" alt="Toad hands you a hundo. Do you accept?">
        <div class="options row"><button id="frog-yes">1. Tak</button><button id="frog-no">2. Nie</button></div>
      </div>`, e => {
      if (e.key === '1' || e.key === 'Enter' || e.code === 'KeyT') answer(true);
      else if (e.key === '2' || e.key === 'Escape' || e.code === 'KeyN') answer(false);
    });
    document.getElementById('frog-yes').onclick = () => answer(true);
    document.getElementById('frog-no').onclick = () => answer(false);
  }

  // Żaba sama ofiaruje hundo, gdy przechodzisz obok niej
  function checkFrogs() {
    if (S.time < S.frogReadyAt) return;
    for (const f of world.entities) {
      if (f.kind !== 'frog' || S.time < f.readyAt || dist(f, player) > FROG_RANGE) continue;
      f.readyAt = S.time + FROG_COOLDOWN;
      S.frogReadyAt = S.time + FROG_GAP;
      openFrogOffer();
      return;
    }
  }

  // ===== Rozmowy =====
  function talkCapOne() {
    const q = S.quests;
    const say = (text, opts) => showDialog('Cap One', '🧙', text, opts);
    if (q.main === 0) {
      if (!S.capTenMet) return say('Hm? Nie znamy się. Obcych przyjmuję tylko wtedy, gdy przyśle ich Cap Ten.');
      say('Witaj, wędrowcze. Jestem Cap One. Cap Ten mówił, że przyjdziesz.', [{
        label: 'Cap Ten gada coś o mapie do Kurta Cobaina.',
        action: () => say('Ciszej... To nie są bajki. Legendy i anegdoty mówią, że Kurt żyje. I tak — mapa istnieje. Wiem, gdzie jest.', [{
          label: 'Jasne. A Elvis sprzedaje frytki nad morzem.',
          action: () => say('Wierz, w co chcesz. Mapa i tak tam jest.\n\nAle nie powiem tego byle komu. Najpierw dowód pokory.', [{
          label: 'Niech będzie. Jaki dowód?',
          action: () => say('Przynieś mi gówno z gównem.\n\nCzarodziejskie istoty na łące na wschód stąd... zostawiają po sobie pewne rzeczy. Zbierz dwa gówna i połącz je ze sobą [C — rzemiosło]. To będzie twoja ofiara.', [{
            label: '...Dobra.',
            action: () => { q.main = 1; q.pokora = 1; S.hudDirty = true; log('Nowe zadanie: Dowód pokory.'); },
          }]),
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
              q.pokora = 2; setMain(2);
              log('Zadanie ukończone: Dowód pokory.');
              say('(Cap One ogląda dar z namaszczeniem.)\n\nTak... Bylejakość w najczystszej postaci. Gorzej już się nie dało. Test pokory zaliczony.\n\nMapa jest zakopana pod Starym Dębem, na północ od wioski. Szukaj znaku X. Potrzebna ci będzie łopata: zrób ją z kija i kamienia albo kup u Zenka.', [{ label: 'Dzięki, Cap One!' }]);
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
      say('Stary Dąb, północ. Znak X. Kop.');
    } else if (q.main === 3) {
      say(has('mapa') || has('mapa2')
        ? 'Obie połówki? Szybki jesteś. Złóż je i czytaj.'
        : 'Tylko połowa?\n\n...Ostatni, kto kręcił się pod dębem z łopatą, to ten spod sklepu. Mówił, że szuka skarbu. Znalazł, jak widać.');
    } else if (q.main <= 5) {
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
      { label: 'Jakieś plotki?', action: () => say('Plotki to u Haliny. U mnie się kupuje.', [back]) },
      { label: 'Do widzenia' },
    ]);
  }

  function talkCapTen(e) {
    const say = (text, opts) => showDialog('Cap Ten', '💂', text, opts);
    if (S.capTenMet) return say(pick(['Spokój w wiosce. Tak ma zostać.', 'Cap One jest w środku. Nie hałasuj.', 'Odmaszerować.']));
    const stepAside = () => {
      S.capTenMet = true;
      S.hudDirty = true;
      e.x = 8.3;
      e.y = 16.5;
      log('Cap Ten robi krok w bok.');
    };
    const sendToCapOne = () => say('Ja tam nic nie wiem, ja pilnuję. W takich sprawach tylko Cap One, tu za mną. Powiedz, że ja cię przysłałem.', [
      { label: 'Dobra. Zobaczę, co to za bajki.', action: stepAside },
    ]);
    say('Stój! Cap Ten, straż wiejska. Nie widziałem cię tu wcześniej.\n\n...Pewnie przyszedłeś po mapę, jak wszyscy.', [
      {
        label: 'Jaką mapę?',
        action: () => say('No, mapę do Kurta. Kurta Cobaina.\n\nPodobno żyje i siedzi gdzieś w lesie. A ktoś narysował mapę do jego kryjówki. Pół wioski jej szukało.', [
          { label: 'Kurt Cobain nie żyje. Od lat.', action: () => say('Tak mówią w telewizji.', [{ label: 'Bo to prawda.', action: sendToCapOne }]) },
          { label: 'I ty w to wierzysz?', action: () => say('Ja w nic nie wierzę. Ja pilnuję.', [{ label: 'No to kto w to wierzy?', action: sendToCapOne }]) },
        ]),
      },
      { label: 'Niczego, tylko przechodzę.', action: () => say('To przechodź. Wolnym krokiem.') },
    ]);
  }

  const HALINA_LINES = [
    'Jak potrzebujesz gałęzi, to szukaj w drzewach. Tylko nie w każdym siedzi gałęź.',
    'Cap One to dobry człowiek. Tylko te jego zachcianki...',
    'Cap Ten pilnuje wioski od trzydziestu lat. Wcześniej pływał. Albo latał. Nikt już nie pamięta.',
    'Te czarodziejskie istoty na łące są nawet milutkie. Tylko sprzątać po nich nikt nie chce.',
    'Mops się tu pałęta od paru dni. Nie wiadomo czyj. Na pewno nie wiejski, za mądrze patrzy.',
  ];
  function talkHalina() {
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      return showDialog('Babka Halina', '👵', 'Papier jakiś? Ten spod sklepu wszystko zbiera. Butelki, papiery, wspomnienia.');
    }
    showDialog('Babka Halina', '👵', HALINA_LINES[S.halinaLine++ % HALINA_LINES.length]);
  }

  function talkMenel() {
    const say = (text, opts) => showDialog('Menel', '🥴', text, opts);
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      if (has('jabol')) {
        return say('O... to jest to, o czym myślę?', [
          {
            label: 'Daj mu jabola',
            action: () => {
              takeItem('jabol');
              addItem('mapa2');
              log('Menel oddaje ci drugą połowę mapy.');
              say('(Menel wyciąga z kieszeni zmięty papier.)\n\nMasz. Trzymałem na czarną godzinę. Ale ta godzina właśnie wybiła.', [{ label: 'Dzięki.' }]);
            },
          },
          { label: 'Jeszcze nie' },
        ]);
      }
      S.menelAsked = true;
      S.hudDirty = true;
      return say('Mapa? Połowa? ...Może mam, może nie mam.\n\nZa darmo to nic nie ma. Flaszka. Wtedy pogadamy.', [
        { label: 'Skąd wezmę flaszkę?', action: () => say('U Zenka, a skąd. Jabol, pięć dych. Nie mów, że dla mnie.') },
        { label: 'Zobaczymy.' },
      ]);
    }
    say(pick(CREATURE_TYPES.menel.lines));
  }

  function talkMops(e) {
    if (S.quests.main === 5 && !e.following) {
      e.following = true;
      e.target = null;
      S.hudDirty = true;
      log('Słyszysz „Kurt” i mops od razu nadstawia uszu. Idzie za tobą.');
      return;
    }
    if (e.following) return log('Mops dyszy. Idzie za tobą. Jest zadowolony.');
    log(`Mops: ${pick(CREATURE_TYPES.mops.lines)}`);
  }

  function talkCreature(e) {
    if (e.type === 'menel') return talkMenel();
    if (e.type === 'mops') return talkMops(e);
    const t = ctype(e);
    log(`${t.name}${t.rodzaj ? ` (${t.rodzaj})` : ''}: ${pick(t.lines)}`);
  }

  function talkKurt(e) {
    const say = (text, opts) => showDialog(e.name, '👱', text, opts);
    const q = S.quests;
    if (q.main >= 6) return say('Cicho sza, pamiętasz? 🎸');

    const finale = () => say('Dobra. Zagram ci coś. Ale nikomu ani słowa, umowa?', [{
      label: 'Umowa.',
      action: () => { setMain(6); log('Zadanie ukończone: Mapa do Kurta.'); showEnding(); },
    }]);
    const wand = () => has('rozdzka')
      ? say('Czekaj... to różdżka bylejakości? Stary... to jest bardziej grunge niż wszystko, co kiedykolwiek nagrałem.', [{ label: 'Dzięki?', action: finale }])
      : finale();

    if (q.main === 5) {
      if (mops.following) {
        return say('(Mops rzuca się Kurtowi na kolana i chrząka jak lokomotywa.)\n\nStary... Przyprowadziłeś go. Nie wiem, co powiedzieć.', [{ label: 'Nie ma sprawy.', action: wand }]);
      }
      return say('Bez mopsa nie gram. Uciekł do wioski. Ma na obroży literkę K.');
    }

    const askMops = () => say('Słuchaj... chętnie bym ci coś zagrał, ale mam problem.\n\nMój mops uciekł. Trzy dni temu poszedł do wioski i nie wrócił. Bez niego nie gram.\n\nPrzyprowadź go, to pogadamy.', [{
      label: 'Przyprowadzę.',
      action: () => { setMain(5); log('Nowe zadanie: przyprowadź mopsa Kurta.'); },
    }]);

    say('...O kurczę. Ktoś mnie znalazł.', [{
      label: 'Kurt? Kurt Cobain?!',
      action: () => {
        e.name = 'Kurt';
        say('Ciii. Nie tak głośno. Tak, to ja.\n\nWszyscy myślą, że... no wiesz. A ja tu siedzę, stroję gitarę i karmię czarodziejskie istoty.', [
          { label: 'Ale jak to możliwe?', action: () => say('Legendy i anegdoty, stary. Ludzie wierzą w to, w co chcą. A Cap One trzyma gębę na kłódkę. Dobry chłop.', [{ label: 'Dalej', action: askMops }]) },
          { label: 'Mam mapę!', action: () => say('Widzę. Ta mapa miała zostać pod dębem na zawsze. Połowa, przynajmniej. No ale trudno.', [{ label: 'Dalej', action: askMops }]) },
        ]);
      },
    }]);
  }

  function showEnding() {
    openModal(`<div class="ending">
        <h2>🎸 KONIEC PROTOTYPU 🎸</h2>
        <p>Kurt żyje. Mapa nie kłamała.<br>Siedzicie przy ognisku, mops chrapie, a czarodziejskie istoty tańczą do przesteru.</p>
        <p>Złoto: <b>${S.gold}g</b><br>Przyjęte hundo od żab: <b>${S.hundosTaken}</b><br>Wyprodukowane gówna z gównem: <b>${S.gzgMade}</b></p>
        <div class="options"><button id="end-ok">Graj dalej</button></div>
      </div>`, e => { if (e.key === 'Enter' || e.key === 'Escape') closeModal(); });
    document.getElementById('end-ok').onclick = closeModal;
  }

  function talk(e) {
    if (e.id === 'capone') talkCapOne();
    else if (e.id === 'capten') talkCapTen(e);
    else if (e.id === 'zenek') talkZenek();
    else if (e.id === 'halina') talkHalina();
    else if (e.id === 'kurt') talkKurt(e);
  }

  // ===== Interakcje ze światem =====
  const EMPTY_TREE = ['Same liście.', 'Nic tu nie ma.', 'Wiewiórka patrzy na ciebie z wyrzutem.', 'To drzewo nie ma dla ciebie gałęzi.'];

  function dig() {
    if (!has('lopata')) { log('Ziemia jest tu miękka. Gdyby tylko mieć łopatę...'); return; }
    S.dug = true;
    addItem('mapa1');
    setMain(3);
    showDialog('Stary Dąb', '🌳', 'Kopiesz... Łopata (która jest kilofem) uderza w coś twardego.\n\nSkrzynka! W środku: mapa. A raczej jej połowa. Druga jest oderwana.\n\nKtoś tu już był przed tobą.');
  }

  function interact() {
    const target = findTarget();
    if (!target) return;
    if (target.type === 'dig') return dig();
    if (target.type === 'entity') {
      const e = target.e;
      if (e.kind === 'npc') talk(e);
      else if (e.kind === 'creature') talkCreature(e);
      return;
    }
    const i = idx(target.tx, target.ty);
    switch (target.t) {
      case T.TREE:
        if (world.branchTrees.has(i)) {
          world.branchTrees.delete(i);
          addItem('galez');
          log('Grzebiesz w koronie drzewa i znajdujesz gałęź.');
        } else log(pick(EMPTY_TREE));
        break;
      case T.HIDDEN: log('Te drzewa wyglądają dziwnie... jakby ktoś je tu namalował.'); break;
      case T.OAK: log('Stary Dąb. Pamięta czasy, kiedy grunge był nowy.'); break;
      case T.WATER: log('Woda. Mokra.'); break;
      case T.DOOR: log('Zamknięte. Na drzwiach kartka: „Zaraz wracam”.'); break;
      case T.CABIN: log('Chatka. Ze środka dochodzi cichy przester.'); break;
      case T.FIRE: log('Ognisko. Ciepłe i grunge’owe.'); break;
    }
  }

  function pickUpItems() {
    const k = Math.floor(player.x) + ',' + Math.floor(player.y);
    const it = world.items.get(k);
    if (!it) return;
    world.items.delete(k);
    addItem(it);
    if (it === 'gowno' && S.firstGowno) {
      S.firstGowno = false;
      log('Podnosisz gówno. Gołymi rękami. Szacunek.');
    } else log(`Podnosisz: ${ITEMS[it].name}.`);
  }

  // ===== Aktualizacja =====
  // Ustawia, w którą stronę patrzy postać, na podstawie kierunku ruchu
  function setFacing(e, vx, vy) {
    if (Math.abs(vx) > 0.15) e.face = Math.sign(vx);
    e.side = Math.abs(vx) > Math.abs(vy);
    e.back = vy < -0.6;
  }

  function updatePlayer(dt) {
    let vx = 0, vy = 0;
    for (const c of held) { vx += DIRS[c][0]; vy += DIRS[c][1]; }
    if (!vx && !vy && mouse.down) {
      // Przytrzymany przycisk myszy: idź w stronę kursora, w dowolnym kierunku
      vx = (cam.x + mouse.x) / TILE - player.x;
      vy = (cam.y + mouse.y) / TILE - player.y;
      if (Math.hypot(vx, vy) < 0.2) vx = vy = 0;
    }
    const len = Math.hypot(vx, vy);
    player.walking = len > 0;
    if (!len) return;
    vx /= len; vy /= len;
    player.dir = { x: vx, y: vy };
    setFacing(player, vx, vy);
    moveBody(player, vx * PLAYER_SPEED * dt, vy * PLAYER_SPEED * dt, PLAYER_R, true);
    pickUpItems();
    checkFrogs();
  }

  const randomPointIn = r => ({ x: r.x0 + 0.5 + Math.random() * (r.x1 - r.x0), y: r.y0 + 0.5 + Math.random() * (r.y1 - r.y0) });

  function followPlayer(e, dt) {
    const d = dist(e, player);
    e.walking = d > 1.1;
    if (d > 8) { e.x = player.x - player.dir.x; e.y = player.y - player.dir.y; return; }
    if (!e.walking) return;
    const step = Math.min(d - 1.1, 5 * dt);
    setFacing(e, player.x - e.x, player.y - e.y);
    e.x += (player.x - e.x) / d * step;
    e.y += (player.y - e.y) / d * step;
  }

  function dropGowno(e) {
    const tx = Math.floor(e.x), ty = Math.floor(e.y), k = tx + ',' + ty;
    const onMap = [...world.items.values()].filter(v => v === 'gowno').length;
    if (world.items.has(k) || solidAt(e.x, e.y) || onMap >= MAX_GOWNO_ON_MAP) return;
    world.items.set(k, 'gowno');
    if (dist(e, player) <= 10) log(`${ctype(e).name} zostawia po sobie... coś. 💩`);
  }

  function updateCreature(e, dt) {
    if (e.following) return followPlayer(e, dt);
    const t = ctype(e);
    if (t.rodzaj === MAGICAL) {
      e.poop -= dt;
      if (e.poop <= 0) { e.poop = 7 + Math.random() * 9; dropGowno(e); }
    }
    e.walking = false;
    if (e.wait > 0) { e.wait -= dt; return; }
    if (!e.target) e.target = randomPointIn(e.home);
    const dx = e.target.x - e.x, dy = e.target.y - e.y, d = Math.hypot(dx, dy);
    if (d < 0.1) { e.target = null; e.wait = 0.8 + Math.random() * 2; return; }
    const step = Math.min(d, t.speed * dt);
    setFacing(e, dx, dy);
    if (moveBody(e, dx / d * step, dy / d * step, CREATURE_R, false)) e.walking = true;
    else { e.target = null; e.wait = 0.4; }
  }

  function update(dt) {
    S.time += dt;
    if (S.modal) return;
    updatePlayer(dt);
    for (const e of world.entities) if (e.kind === 'creature') updateCreature(e, dt);
  }

  // ===== Wejście =====
  const DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  };
  const held = [];
  const mouse = { x: 0, y: 0, down: false };

  window.addEventListener('keydown', e => {
    if (DIRS[e.code] || e.code === 'Space') e.preventDefault();
    if (S.modal) { if (!e.repeat) S.modal.keyHandler(e); return; }
    if (DIRS[e.code]) { if (!held.includes(e.code)) held.push(e.code); return; }
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') interact();
    else if (e.code === 'KeyC') openCrafting();
    else if (e.code === 'KeyM') openMap();
  });
  window.addEventListener('keyup', e => {
    const i = held.indexOf(e.code);
    if (i >= 0) held.splice(i, 1);
  });
  const setMouse = e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);
    mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
  };
  canvas.addEventListener('mousedown', e => { if (e.button === 0 && !S.modal) { setMouse(e); mouse.down = true; } });
  window.addEventListener('mousemove', setMouse);
  window.addEventListener('mouseup', () => { mouse.down = false; });
  window.addEventListener('blur', () => { held.length = 0; mouse.down = false; });
  document.getElementById('btn-craft').onclick = () => { if (!S.modal) openCrafting(); };
  document.getElementById('btn-map').onclick = () => { if (!S.modal) openMap(); };

  // ===== Pętla =====
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    if (S.hudDirty) renderHud();
    requestAnimationFrame(frame);
  }

  // Konsola deweloperska (F12): debug.addItem('gowno', 2), debug.tp(15, 7), debug.S.gold = 500
  window.debug = {
    S, player, world, mops, kurt, addItem, addGold, interact, openFrogOffer, openMap, openCrafting, craft, closeModal, setMain,
    tp(x, y) { player.x = x + 0.5; player.y = y + 0.5; },
    face(dx, dy) { const l = Math.hypot(dx, dy) || 1; player.dir = { x: dx / l, y: dy / l }; },
    step: dt => update(dt),
    modalButtons: () => [...modalEl.querySelectorAll('button')].map(b => b.textContent.trim()),
    click: label => [...modalEl.querySelectorAll('button')].find(b => b.textContent.includes(label)).click(),
  };

  renderMapCache();
  renderHud();
  log('Sterowanie: WASD/strzałki (też po skosie) albo przytrzymaj mysz — ruch, E/Spacja — interakcja, C — rzemiosło, M — mapa.');
  showDialog('Wędrówka', '🎒',
    'Po długiej drodze docierasz do małej wioski na skraju lasu.\n\nKościół, sklep, staw. Nic ciekawego. Chyba.',
    [{ label: 'Rozejrzyj się' }]);
  requestAnimationFrame(frame);
})();
