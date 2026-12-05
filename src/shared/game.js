// Wspólny rdzeń gry: stan, ekwipunek, dziennik, okna, rzemiosło, żaba, mapa i fabuła.
// Wersje gry (z góry, platformówka) dostarczają tylko świat: ruch, rysowanie i miejsca.

import { ITEMS, RECIPES } from './items.js';
import { NPCS, CHARACTER_TYPES, MAGICAL, FROG } from './characters.js';
import { createStory } from './story.js';
import { createStamina } from './stamina.js';
import { esc } from './util.js';

const TOAD_URL = new URL('./img/toad.webp', import.meta.url).href;

// Ikona przedmiotu jako HTML: własny obrazek albo emoji
export function itemIcon(id) {
  const it = ITEMS[id];
  return it.img ? `<img class="item-img" src="${it.img}" alt="${esc(it.name)}">` : it.icon;
}


/**
 * world — to, co dostarcza konkretna wersja gry:
 *   places:     { meadow, oak, route, revealLog, ending } — opisy miejsc w tekstach
 *   gossip:     dodatkowe kwestie babki Haliny (opcjonalne)
 *   mapSize:    { w, h } — rozmiar podglądu mapy
 *   drawMap(ctx, w, h) — rysuje podgląd mapy do Kurta
 *   revealPath()       — otwiera ukryte przejście po przeczytaniu mapy
 *   onModalOpen()      — np. puszcza wciśnięte klawisze
 */
export function createGame(world) {
  const S = {
    gold: 50,             // na start gracz ma 50g
    inv: {},
    quests: { main: 0, prezent: 0 },
    rumor: false,          // gracz usłyszał plotkę o mapie
    altRope: false,        // alternatywka chce linę za pogłoskę
    menelAsked: false,
    dug: false,
    mapRead: false,
    mopsFollowing: false,
    lineIdx: {},           // która kwestia danej postaci jest następna
    taken: new Set(),      // klucze podniesionych przedmiotów (wspólne dla obu widoków)
    kurtKnown: false,
    halinaLine: 0,
    hundosTaken: 0,
    gzgMade: 0,
    firstGowno: true,
    modal: null,
    hudDirty: true,
  };

  // ===== Ekwipunek =====
  const count = id => S.inv[id] || 0;
  const has = (id, n = 1) => count(id) >= n;
  // Przycisk opcji rozmowy. act — czynność (daj, oddaj), a nie kwestia do powiedzenia;
  // price — towar w sklepie (cena w kolorze złota); end/brak akcji — opcja kończy rozmowę.
  function optionButton(o, i) {
    const ends = o.end || !o.action;
    const cls = [ends && 'end', o.act && 'act', o.price != null && 'trade'].filter(Boolean).join(' ');
    const label = o.price != null
      ? `<span class="act-tag">${o.icon || '🛒'}</span>${esc(o.label)}<span class="price">${o.price}g</span>`
      : o.act ? `<span class="act-tag">✋</span>${esc(o.label)}` : esc(o.label);
    return `<button data-i="${i}" class="${cls}">${i + 1}. ${label}${ends ? '<span class="end-tag">✕ koniec rozmowy</span>' : ''}</button>`;
  }

  function addItem(id, n = 1) {
    S.inv[id] = count(id) + n;
    S.hudDirty = true;
    // Obie połówki mapy same się łączą
    if (has('mapa1') && has('mapa2')) {
      takeItem('mapa1'); takeItem('mapa2');
      S.inv.mapa = count('mapa') + 1;
      log('Połówki pasują. Prawie. Mapa do Kurta Cobaina jest cała. Przeczytaj ją [M].');
    }
  }
  function takeItem(id, n = 1) { S.inv[id] = count(id) - n; if (S.inv[id] <= 0) delete S.inv[id]; S.hudDirty = true; }
  function addGold(n) { S.gold += n; S.hudDirty = true; }
  function setMain(n) { S.quests.main = n; S.hudDirty = true; }

  // ===== Dziennik =====
  // Komunikaty jako dymki nad planszą. Ostatni widać zawsze, aż przyjdzie następny;
  // każdy wcześniejszy zostaje co najmniej 15 s, więc kilka naraz może być widocznych.
  const TOAST_MS = 15000;
  const toastEl = document.getElementById('toasts');
  const toasts = [];
  function renderToasts() {
    const now = performance.now();
    while (toasts.length > 1 && now - toasts[0].at >= TOAST_MS) toasts.shift();
    for (let i = toasts.length - 2; i >= 0; i--) if (now - toasts[i].at >= TOAST_MS) toasts.splice(i, 1);
    toastEl.innerHTML = toasts.map((t, i) => `<div class="toast${i === toasts.length - 1 ? ' last' : ''}">${esc(t.msg)}</div>`).join('');
  }
  function log(msg) {
    toasts.push({ msg, at: performance.now() });
    renderToasts();
    setTimeout(renderToasts, TOAST_MS + 50);
  }

  // ===== Okna modalne =====
  const modalEl = document.getElementById('modal');
  // close — przycisk ✕ do zamknięcia (na telefonie nie ma Esc)
  function openModal(html, keyHandler, { close = false } = {}) {
    modalEl.innerHTML = `<div class="box">${close ? '<button class="close" aria-label="Zamknij">✕</button>' : ''}${html}</div>`;
    if (close) modalEl.querySelector('.close').onclick = closeModal;
    modalEl.hidden = false;
    S.modal = { keyHandler };
    world.onModalOpen?.();
  }
  function closeModal() {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    S.modal = null;
    S.hudDirty = true;
  }

  // Linia w całości w nawiasie to didaskalia: bez nawiasu, kursywą, przygaszona
  const dialogLine = line => {
    const m = line.match(/^\((.*)\)$/s);
    return m ? `<span class="stage">${esc(m[1])}</span>` : esc(line);
  };

  // Rozmowa pokazuje jeden akapit (część tekstu między pustymi liniami) na raz.
  // Kolejny akapit po kliknięciu „Dalej”; wybór odpowiedzi dopiero przy ostatnim.
  // Opcja bez akcji (albo z end: true) kończy rozmowę i jest tak oznaczona
  function showDialog(speaker, portrait, text, options = [{ label: 'OK' }]) {
    const pages = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    const opts = options.filter(o => !o.when || o.when());
    const choose = i => { const o = opts[i]; if (!o) return; closeModal(); if (o.action) o.action(); };
    const show = page => {
      const last = page === pages.length - 1;
      const next = () => show(page + 1);
      openModal(`
        <div class="dialog${last ? '' : ' paged'}">
          <div class="portrait">${portrait}</div>
          <div class="body">
            <div class="speaker">${esc(speaker)}</div>
            <div class="text">${pages[page].split('\n').map(dialogLine).join('<br>')}</div>
            <div class="options">${last
              ? opts.map(optionButton).join('')
              : '<button class="next">Dalej ▸</button>'}</div>
          </div>
        </div>`, e => {
        const n = parseInt(e.key, 10);
        const go = e.key === 'Enter' || e.code === 'Space' || e.code === 'KeyE';
        if (e.key === 'Escape') closeModal();
        else if (!last) { if (go || n === 1) next(); }
        else if (n >= 1 && n <= opts.length) choose(n - 1);
        else if (go && opts.length === 1) choose(0);
      });
      if (last) modalEl.querySelectorAll('button[data-i]').forEach(b => { b.onclick = () => choose(+b.dataset.i); });
      else modalEl.querySelector('button.next').onclick = next;   // dalej tylko przyciskiem
    };
    show(0);
  }

  function showItem(id) {
    const it = ITEMS[id];
    const opts = [];
    if (id === 'mapa') opts.push({ label: 'Obejrzyj mapę', act: true, action: openMap });
    opts.push({ label: 'Zamknij' });
    showDialog(it.name, itemIcon(id), `${it.desc}\n(Masz: ${count(id)})`, opts);
  }

  // ===== Rzemiosło =====
  function openCrafting() {
    const rows = RECIPES.map((r, i) => {
      const ok = Object.entries(r.needs).every(([id, n]) => has(id, n));
      const needs = Object.entries(r.needs).map(([id, n]) =>
        Array.from({ length: n }, (_, k) =>
          `<span class="need ${k < count(id) ? 'have' : 'empty'}" title="${esc(ITEMS[id].name)}">${itemIcon(id)}</span>`).join('')
      ).join('<span class="plus">+</span>');
      return `<div class="recipe">
        <div class="out">${itemIcon(r.out)} <b>${esc(ITEMS[r.out].name)}</b><div class="note">${esc(r.note)}</div></div>
        <div class="needs">${needs}</div>
        <button data-i="${i}" ${ok ? '' : 'disabled'}>Zrób</button>
      </div>`;
    }).join('');
    openModal(`<h2>🔨 Rzemiosło</h2>${rows}<p class="hint">[C/Esc] zamknij</p>`, e => {
      if (e.key === 'Escape' || e.code === 'KeyC') closeModal();
    }, { close: true });
    modalEl.querySelectorAll('button[data-i]').forEach(b => { b.onclick = () => craft(+b.dataset.i); });
  }

  function craft(i) {
    const r = RECIPES[i];
    if (!Object.entries(r.needs).every(([id, n]) => has(id, n))) return;
    for (const [id, n] of Object.entries(r.needs)) takeItem(id, n);
    addItem(r.out);
    if (r.out === 'gzg') {
      S.gzgMade++;
      log('Jedno gówno na spód, drugie na wierzch. Gówno z gównem gotowe. Wygląda prawie jak tort.');
    } else {
      log(`Tworzysz: ${ITEMS[r.out].name}.`);
    }
    openCrafting();
  }

  // ===== Mapa do Kurta =====
  function openMap() {
    if (!has('mapa')) {
      log(has('mapa1') ? 'Połowa mapy pokazuje głównie... połowę. Potrzebna druga.' : 'Nie masz żadnej mapy.');
      return;
    }
    if (!S.mapRead) {
      S.mapRead = true;
      world.revealPath();
      if (S.quests.main < 4) setMain(4);
      log(world.places.revealLog);
    }
    const { w, h } = world.mapSize;
    openModal(`<h2>🗺️ Mapa do Kurta Cobaina</h2><canvas id="mapview" width="${w}" height="${h}"></canvas>
      <p class="hint">„On żyje.” — ktoś dopisał ołówkiem. [M/Esc] zamknij</p>`, e => {
      if (e.key === 'Escape' || e.code === 'KeyM') closeModal();
    }, { close: true });
    world.drawMap(document.getElementById('mapview').getContext('2d'), w, h);
  }

  // ===== Żaba: sama ofiaruje hundo, kiedy przechodzisz obok =====
  function offerHundo() {
    if (S.hundosTaken > 0) return;   // hundo od żaby jest tylko raz w całej grze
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
        <img src="${TOAD_URL}" alt="Toad hands you a hundo. Do you accept?">
        <div class="options row"><button id="frog-yes">1. Tak</button><button id="frog-no">2. Nie</button></div>
      </div>`, e => {
      if (e.key === '1' || e.key === 'Enter' || e.code === 'KeyT') answer(true);
      else if (e.key === '2' || e.key === 'Escape' || e.code === 'KeyN') answer(false);
    });
    document.getElementById('frog-yes').onclick = () => answer(true);
    document.getElementById('frog-no').onclick = () => answer(false);
  }

  function showEnding() {
    openModal(`<div class="ending">
        <h2>🎸 KONIEC PROTOTYPU 🎸</h2>
        <p>Kurt Cobain żyje. Mapa nie kłamała.<br>${esc(world.places.ending)}</p>
        <p>Złoto: <b>${S.gold}g</b><br>Przyjęte hundo od żab: <b>${S.hundosTaken}</b><br>Wyprodukowane gówna z gównem: <b>${S.gzgMade}</b></p>
        <div class="options"><button id="end-ok">Graj dalej</button></div>
      </div>`, e => { if (e.key === 'Enter' || e.key === 'Escape') closeModal(); });
    document.getElementById('end-ok').onclick = closeModal;
  }

  // ===== Podnoszenie i zostawianie przedmiotów =====
  // key — wspólny klucz przedmiotu leżącego w świecie; ten sam przedmiot jest w obu widokach
  function pickUp(id, key) {
    if (key) S.taken.add(key);
    addItem(id);
    if (id === 'gowno' && S.firstGowno) {
      S.firstGowno = false;
      log('Podnosisz gówno. Gołymi rękami. Szacunek.');
    } else if (id === 'kij') {
      log('Znajdujesz fajny kij. Naprawdę fajny.');
    } else if (id === 'patyk') {
      log('Znajdujesz patyk.');
    } else if (id === 'lina') {
      log('Znajdujesz linę z hakiem. Z boku można się na niej bujać [klik / F].');
    } else log(`Podnosisz: ${ITEMS[id].name}.`);
  }

  // Opis postaci do dymka po najechaniu myszą
  function describe(e) {
    if (e.kind === 'frog') return { name: FROG.name, rodzaj: FROG.rodzaj, magical: false, talk: false };
    if (e.kind === 'creature') {
      const t = CHARACTER_TYPES[e.type];
      return { name: t.name, rodzaj: t.rodzaj, magical: t.rodzaj === MAGICAL, talk: true };
    }
    return { name: nameOf(e), rodzaj: NPCS[e.id].rodzaj, magical: false, talk: true };
  }
  // Linijki dymka; inRange — czy gracz stoi dość blisko, żeby pogadać
  function describeLines(e, inRange) {
    const d = describe(e);
    return [
      { text: d.name, bold: true, color: '#ffd54f' },
      { text: d.rodzaj, color: d.magical ? '#d1b3ff' : '#cfd3dc' },
      d.talk
        ? (inRange ? { text: '[E] porozmawiaj', color: '#9ccc65' } : { text: 'Podejdź bliżej, żeby pogadać', color: '#9aa0ad' })
        : { text: 'Nie da się zagadać', color: '#ef9a9a' },
    ];
  }

  // ===== Bieganie [Shift] =====
  const stamina = createStamina();
  function sprint(dt, wants) {
    const wasExhausted = stamina.exhausted;
    const running = stamina.update(dt, wants);
    if (!wasExhausted && stamina.exhausted) log('Zadyszka. Musisz chwilę odsapnąć.');
    return running;
  }

  // Imię widoczne nad postacią
  function nameOf(e) {
    if (e.kind === 'creature') return CHARACTER_TYPES[e.type].name;
    const n = NPCS[e.id];
    return n.hiddenName && !S.kurtKnown ? n.hiddenName : n.name;
  }

  const game = {
    S, world, count, has, addItem, takeItem, addGold, setMain, log,
    openModal, closeModal, showDialog, showItem, openCrafting, craft, openMap, offerHundo, showEnding,
    pickUp, nameOf, describe, describeLines, sprint, stamina,
    isBusy: () => !!S.modal,
    onKey: e => S.modal.keyHandler(e),
  };
  const story = createStory(game);
  Object.assign(game, story);

  // ===== HUD =====
  const goldEl = document.getElementById('gold');
  const questsEl = document.getElementById('quests');
  const invEl = document.getElementById('inventory');
  const mapBtn = document.getElementById('btn-map');
  function renderHud() {
    goldEl.textContent = `${S.gold}g`;
    questsEl.innerHTML = story.questTexts().map(q =>
      `<li class="${q.done ? 'done' : ''}"><b>${esc(q.title)}</b><br>${esc(q.text)}</li>`).join('');
    const ids = Object.keys(S.inv);
    invEl.innerHTML = ids.length === 0 ? '<i>pusto</i>' : ids.map(id =>
      `<button class="slot" data-id="${id}" title="${esc(ITEMS[id].name)}">
         <span class="icon">${itemIcon(id)}</span>
         <span class="cnt">${S.inv[id]}</span></button>`).join('');
    invEl.querySelectorAll('.slot').forEach(b => { b.onclick = () => { if (!S.modal) showItem(b.dataset.id); }; });
    mapBtn.hidden = !has('mapa');   // przycisk mapy dopiero, gdy gracz ma całą mapę
    S.hudDirty = false;
  }
  const energyEl = document.querySelector('#energy .fill');
  game.updateHud = () => {
    if (S.hudDirty) renderHud();
    energyEl.style.width = `${Math.round(stamina.value * 100)}%`;
    energyEl.classList.toggle('tired', stamina.exhausted);
  };

  document.getElementById('btn-craft').onclick = () => { if (!S.modal) openCrafting(); };
  document.getElementById('btn-map').onclick = () => { if (!S.modal) openMap(); };

  game.start = helpText => {
    renderHud();
    log(helpText);
    showDialog('Wędrówka', '🎒',
      'Po długiej drodze docierasz do małej wioski na skraju lasu.\n\nKościół, sklep, staw. Nic ciekawego. Chyba.',
      [{ label: 'Rozejrzyj się' }]);
  };

  return game;
}
