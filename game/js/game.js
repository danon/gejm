'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height;
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const PLAYER_SPEED = 7;   // kafelki na sekundę
  const ISTOTA_SPEED = 2.5;
  const MAX_GOWNO_ON_MAP = 14;
  const FROG_RANGE = 2;
  const FROG_CHANCE = 0.35;
  const FROG_COOLDOWN = 25;

  const world = buildWorld();
  const S = {
    gold: 0,
    inv: {},
    quests: { main: 0, pokora: 0 },
    dug: false,
    mapRead: false,
    frogCooldown: 6,
    modal: null,
    time: 0,
    hudDirty: true,
    halinaLine: 0,
    kurtMet: false,
    capTenMet: false,
    gzgMade: 0,
    firstGowno: true,
  };
  const player = {
    x: world.playerStart.x, y: world.playerStart.y,
    fromX: world.playerStart.x, fromY: world.playerStart.y,
    t: 1, moving: false, dir: { x: 0, y: 1 },
  };

  // ===== Pomocnicze =====
  const idx = (x, y) => y * MAP_W + x;
  const tileAt = (x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) ? T.TREE : world.tiles[idx(x, y)];
  const entityAt = (x, y) => world.entities.find(e => e.x === x && e.y === y);
  const isFree = (x, y) => !SOLID_TILES.has(tileAt(x, y)) && !entityAt(x, y) && !(player.x === x && player.y === y);
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const count = id => S.inv[id] || 0;
  const has = (id, n = 1) => count(id) >= n;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  function addItem(id, n = 1) { S.inv[id] = count(id) + n; S.hudDirty = true; }
  function takeItem(id, n = 1) { S.inv[id] = count(id) - n; if (S.inv[id] <= 0) delete S.inv[id]; S.hudDirty = true; }
  function addGold(n) { S.gold += n; S.hudDirty = true; }

  function startMove(e, nx, ny) {
    e.fromX = e.x; e.fromY = e.y; e.x = nx; e.y = ny; e.t = 0; e.moving = true;
  }
  const renderPos = e => ({
    x: (e.fromX + (e.x - e.fromX) * e.t) * TILE,
    y: (e.fromY + (e.y - e.fromY) * e.t) * TILE,
  });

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

  // ===== Rysowanie =====
  function interactableAt(x, y) {
    if (entityAt(x, y)) return true;
    if (S.quests.main >= 2 && !S.dug && x === world.digSpot.x && y === world.digSpot.y) return true;
    const t = tileAt(x, y);
    return t === T.TREE || t === T.OAK || t === T.HIDDEN || t === T.CABIN || t === T.DOOR || t === T.FIRE;
  }

  function render() {
    const pp = renderPos(player);
    const camX = Math.round(Math.max(0, Math.min(pp.x + TILE / 2 - VIEW_W / 2, MAP_W * TILE - VIEW_W)));
    const camY = Math.round(Math.max(0, Math.min(pp.y + TILE / 2 - VIEW_H / 2, MAP_H * TILE - VIEW_H)));

    ctx.drawImage(mapCanvas, camX, camY, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-camX, -camY);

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
    const drawables = [...world.entities, player].sort((a, b) => renderPos(a).y - renderPos(b).y);
    for (const e of drawables) {
      const p = renderPos(e);
      const cx = p.x + 16;
      let cy = p.y + 16;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, p.y + 28, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      if (e === player) {
        emoji(ctx, '🧑', cx, cy, 26);
      } else if (e.kind === 'istota') {
        cy -= 4 + Math.sin(S.time * 3 + e.phase) * 3;
        emoji(ctx, '🧚', cx, cy, 24);
        if (Math.sin(S.time * 5 + e.phase) > 0.6) emoji(ctx, '✨', cx + 12, cy - 12, 12);
      } else if (e.kind === 'frog') {
        const hop = Math.max(0, Math.sin(S.time * 2 + e.phase) - 0.85) * 40;
        emoji(ctx, '🐸', cx, cy - hop, 22);
      } else {
        emoji(ctx, e.icon, cx, cy, 26);
        if (e.id === 'kurt') emoji(ctx, '🎸', cx + 12, cy + 6, 16);
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.strokeText(e.name, cx, p.y - 4);
        ctx.fillStyle = '#fff';
        ctx.fillText(e.name, cx, p.y - 4);
      }
    }

    // Podpowiedź interakcji
    const fx = player.x + player.dir.x, fy = player.y + player.dir.y;
    if (!player.moving && interactableAt(fx, fy)) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(fx * TILE + 9, fy * TILE - 14, 14, 14);
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E', fx * TILE + 16, fy * TILE - 7);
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
      'Wykop mapę spod Starego Dębu (północ). Potrzebna łopata.',
      S.mapRead ? 'Podążaj za mapą: ukryta ścieżka na wschód od łąki.' : 'Przeczytaj mapę [M].',
      'Kurt żyje. Cicho sza.',
    ][q.main];
    out.push({ title: 'Mapa do Kurta', text: main, done: q.main >= 4 });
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
    } else {
      log(`Tworzysz: ${ITEMS[r.out].name}.`);
    }
    openCrafting();
  }

  // --- Mapa do Kurta ---
  function openMap() {
    if (!has('mapa')) { log('Nie masz żadnej mapy.'); return; }
    if (!S.mapRead) {
      S.mapRead = true;
      for (const i of world.hidden) world.tiles[i] = T.PATH;
      renderMapCache();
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
    mv.arc((player.x + 0.5) * scale, (player.y + 0.5) * scale, 4, 0, Math.PI * 2);
    mv.fill();
  }

  // --- Żaba ---
  function openFrogOffer() {
    const answer = yes => {
      closeModal();
      if (yes) {
        addGold(100);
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

  // ===== Rozmowy =====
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
      { label: 'Jakieś plotki?', action: () => say('Mówią, że żaby przy stawie rozdają hundo. Głupie żaby. Ja bym nie dał.', [back]) },
      { label: 'Do widzenia' },
    ]);
  }

  function talkCapTen(e) {
    const say = (text, opts) => showDialog('Cap Ten', '💂', text, opts);
    if (S.capTenMet) return say(pick(['Spokój w wiosce. Tak ma zostać.', 'Cap One jest w środku. Nie hałasuj.', 'Odmaszerować.']));
    say('Stój! Cap Ten, straż wiejska. Nie widziałem cię tu wcześniej. Czego szukasz?', [
      {
        label: 'Szukam Kurta Cobaina.',
        action: () => say('...Kurta. Hm.\n\nNie moja działka. W takich sprawach tylko Cap One, tu za mną. Powiedz, że ja cię przysłałem.', [{
          label: 'Dziękuję.',
          action: () => {
            S.capTenMet = true;
            S.hudDirty = true;
            e.x = e.fromX = 7;
            e.y = e.fromY = 16;
            log('Cap Ten robi krok w bok.');
          },
        }]),
      },
      { label: 'Niczego, tylko przechodzę.', action: () => say('To przechodź. Wolnym krokiem.') },
    ]);
  }

  const HALINA_LINES = [
    'Żaby przy stawie czasem oferują hundo. Bierz, dziecko, bierz. Za moich czasów żaba dawała najwyżej pięć dych.',
    'Jak potrzebujesz gałęzi, to szukaj w drzewach. Tylko nie w każdym siedzi gałęź.',
    'Cap One to dobry człowiek. Tylko te jego zachcianki...',
    'Cap Ten pilnuje wioski od trzydziestu lat. Wcześniej pływał. Albo latał. Nikt już nie pamięta.',
    'Te czarodziejskie istoty są śliczne. Tylko sprzątać po nich nikt nie chce.',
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
        <p>Kurt żyje. Mapa nie kłamała.<br>Siedzicie przy ognisku, a czarodziejskie istoty tańczą do przesteru.</p>
        <p>Złoto: <b>${S.gold}g</b><br>Wyprodukowane gówna z gównem: <b>${S.gzgMade}</b></p>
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
    addItem('mapa');
    S.quests.main = 3;
    showDialog('Stary Dąb', '🌳', 'Kopiesz... Łopata (która jest kilofem) uderza w coś twardego.\n\nSkrzynka! W środku: Mapa do Kurta.\n\nPrzeczytaj ją [M], żeby wiedzieć, dokąd iść.');
  }

  function interact() {
    const tx = player.x + player.dir.x, ty = player.y + player.dir.y;
    const ds = world.digSpot;
    if (S.quests.main >= 2 && !S.dug && ((tx === ds.x && ty === ds.y) || (player.x === ds.x && player.y === ds.y))) return dig();

    const e = entityAt(tx, ty);
    if (e) {
      if (e.kind === 'npc') talk(e);
      else if (e.kind === 'frog') log('Rech. (Żaba ocenia cię wzrokiem.)');
      else log('Czarodziejska istota patrzy na ciebie wielkimi, mokrymi oczami. W powietrzu czuć magię. Chyba magię.');
      return;
    }
    const i = idx(tx, ty);
    switch (tileAt(tx, ty)) {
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

  function onPlayerStep() {
    const k = player.x + ',' + player.y;
    const it = world.items.get(k);
    if (it) {
      world.items.delete(k);
      addItem(it);
      if (it === 'gowno' && S.firstGowno) {
        S.firstGowno = false;
        log('Podnosisz gówno. Gołymi rękami. Szacunek.');
      } else log(`Podnosisz: ${ITEMS[it].name}.`);
    }
    if (S.frogCooldown <= 0 && world.entities.some(e => e.kind === 'frog' && cheb(e, player) <= FROG_RANGE) && Math.random() < FROG_CHANCE) {
      S.frogCooldown = FROG_COOLDOWN;
      openFrogOffer();
    }
  }

  // ===== Aktualizacja =====
  function updatePlayer(dt) {
    if (player.moving) {
      player.t += dt * PLAYER_SPEED;
      if (player.t >= 1) { player.t = 1; player.moving = false; onPlayerStep(); }
    }
    if (!player.moving && !S.modal && held.length) {
      const [dx, dy] = DIRS[held[held.length - 1]];
      player.dir = { x: dx, y: dy };
      if (isFree(player.x + dx, player.y + dy)) startMove(player, player.x + dx, player.y + dy);
    }
  }

  const inMeadow = (x, y) => x >= MEADOW.x0 && x <= MEADOW.x1 && y >= MEADOW.y0 && y <= MEADOW.y1;
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function updateIstota(e, dt) {
    e.wait -= dt;
    e.poop -= dt;
    if (e.moving) {
      e.t += dt * ISTOTA_SPEED;
      if (e.t >= 1) { e.t = 1; e.moving = false; }
      return;
    }
    if (e.wait > 0) return;
    e.wait = 0.8 + Math.random() * 1.8;
    const [dx, dy] = pick(STEPS);
    const nx = e.x + dx, ny = e.y + dy;
    if (!inMeadow(nx, ny) || !isFree(nx, ny)) return;
    const ox = e.x, oy = e.y;
    startMove(e, nx, ny);
    if (e.poop <= 0) {
      e.poop = 7 + Math.random() * 9;
      const k = ox + ',' + oy;
      const onMap = [...world.items.values()].filter(v => v === 'gowno').length;
      if (!world.items.has(k) && onMap < MAX_GOWNO_ON_MAP) {
        world.items.set(k, 'gowno');
        if (cheb({ x: ox, y: oy }, player) <= 10) log('Czarodziejska istota zostawiła po sobie... coś. 💩');
      }
    }
  }

  function update(dt) {
    S.time += dt;
    if (S.frogCooldown > 0) S.frogCooldown -= dt;
    if (S.modal) return;
    updatePlayer(dt);
    for (const e of world.entities) if (e.kind === 'istota') updateIstota(e, dt);
  }

  // ===== Wejście =====
  const DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  };
  const held = [];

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
  window.addEventListener('blur', () => { held.length = 0; });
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
    S, player, world, addItem, addGold, interact, openFrogOffer, openMap, openCrafting, craft, closeModal,
    tp(x, y) { player.x = player.fromX = x; player.y = player.fromY = y; player.t = 1; player.moving = false; },
    face(dx, dy) { player.dir = { x: dx, y: dy }; },
    modalButtons: () => [...modalEl.querySelectorAll('button')].map(b => b.textContent.trim()),
    click: label => [...modalEl.querySelectorAll('button')].find(b => b.textContent.includes(label)).click(),
  };

  renderMapCache();
  renderHud();
  log('Sterowanie: WASD/strzałki — ruch, E/Spacja — interakcja, C — rzemiosło, M — mapa.');
  showDialog('Legenda', '📜',
    'Mówią, że Kurt Cobain żyje.\n\nLegendy, anegdoty, wpisy na forach... Ale ty wiesz swoje. Gdzieś istnieje mapa, która prowadzi do jego kryjówki.\n\nNajbliższa wioska jest tuż obok. Ktoś tam musi coś wiedzieć.',
    [{ label: 'Ruszajmy' }]);
  requestAnimationFrame(frame);
})();
