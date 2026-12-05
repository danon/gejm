// Wspólny rdzeń gry: stan, ekwipunek, dziennik, okna, rzemiosło, żaba, mapa i fabuła.
// Wersje gry (z góry, platformówka) dostarczają tylko świat: ruch, rysowanie i miejsca.

import { ITEMS, RECIPES, type ItemId } from './items';
import { NPCS, CHARACTER_TYPES, MAGICAL, FROG } from './characters';
import { createStory, type Story } from './story';
import { createStamina } from './stamina';
import { esc, byId, qs } from './util';
import { controls, hints } from './controls';
import type { DialogOption, EntityRef, GameState, KeyHandler, World } from './types';
import type { TooltipLine } from './draw';

const TOAD_URL = new URL('./img/toad.webp', import.meta.url).href;

// Ikona przedmiotu jako HTML: własny obrazek albo emoji
export function itemIcon(id: ItemId): string {
  const it = ITEMS[id];
  return 'img' in it ? `<img class="item-img" src="${it.img}" alt="${esc(it.name)}">` : it.icon;
}

export function createInitialState(): GameState {
  return {
    gold: 50,             // na start gracz ma 50g
    inv: {},
    quests: { main: 0, prezent: 0 },
    rumor: false,
    altRope: false,
    menelAsked: false,
    dug: false,
    mapRead: false,
    mopsFollowing: false,
    lineIdx: {},
    taken: new Set(),
    kurtKnown: false,
    halinaLine: 0,
    hundosTaken: 0,
    gzgMade: 0,
    firstGowno: true,
    modal: null,
    hudDirty: true,
  };
}

export type GameCore = ReturnType<typeof createCore>;
export type Game = GameCore & Story & {
  updateHud(): void;
  openQuests(): void;
  toggleInventory(open?: boolean): void;
  start(helpText: string): void;
};

// world — to, co dostarcza konkretna wersja gry (miejsca, mapa, ukryte przejście)
function createCore(world: World) {
  const S = createInitialState();

  // ===== Ekwipunek =====
  const count = (id: ItemId): number => S.inv[id] ?? 0;
  const has = (id: ItemId, n = 1): boolean => count(id) >= n;
  // Przycisk opcji rozmowy. act — czynność (daj, oddaj), a nie kwestia do powiedzenia;
  // price — towar w sklepie (cena w kolorze złota); end/brak akcji — opcja kończy rozmowę.
  function optionButton(o: DialogOption, i: number): string {
    const ends = o.end || !o.action;
    const cls = [ends && 'end', o.act && 'act', o.price != null && 'trade'].filter(Boolean).join(' ');
    const label = o.price != null
      ? `<span class="act-tag">${o.icon || '🛒'}</span>${esc(o.label)}<span class="price">${o.price}g</span>`
      : o.act ? `<span class="act-tag">✋</span>${esc(o.label)}` : esc(o.label);
    return `<button data-i="${i}" class="${cls}">${i + 1}. ${label}${ends ? '<span class="end-tag">✕ koniec rozmowy</span>' : ''}</button>`;
  }

  function addItem(id: ItemId, n = 1): void {
    S.inv[id] = count(id) + n;
    S.hudDirty = true;
    // Obie połówki mapy same się łączą
    if (has('mapa1') && has('mapa2')) {
      takeItem('mapa1'); takeItem('mapa2');
      S.inv.mapa = count('mapa') + 1;
      log('Połówki pasują. Prawie. Mapa do Kurta Cobaina jest cała. Przeczytaj ją [M].');
    }
  }
  function takeItem(id: ItemId, n = 1): void {
    const left = count(id) - n;
    if (left <= 0) delete S.inv[id]; else S.inv[id] = left;
    S.hudDirty = true;
  }
  function addGold(n: number): void { S.gold += n; S.hudDirty = true; }
  function setMain(n: number): void { S.quests.main = n; S.hudDirty = true; }

  // ===== Dziennik =====
  // Komunikaty jako dymki w lewym dolnym rogu planszy. Ostatni widać zawsze, aż przyjdzie następny;
  // każdy wcześniejszy zostaje co najmniej 15 s, więc kilka naraz może być widocznych.
  // Dymki są osobnymi elementami: nowy wjeżdża od dołu, stary odjeżdża — istniejące się nie przerysowują.
  // Naraz widać najwyżej 3. Mało ważny komunikat (minor, np. puste drzewo) pokazuje się tylko wtedy,
  // gdy byłby jedynym dymkiem, i znika, gdy przyjdzie jakikolwiek następny.
  // Na telefonie dymki zasłaniają grę: najwyżej 2, znikają po 6 s (także ostatni)
  const toastMs = () => (controls.touch ? 6000 : 15000);
  const toastMax = () => (controls.touch ? 2 : 3);
  const TOAST_LEAVE_MS = 350;   // czas animacji odjazdu (jak w style.css)
  const toastEl = byId('toasts');
  const toasts: { el: HTMLElement; at: number; minor: boolean }[] = [];
  function removeToast(i: number): void {
    const [t] = toasts.splice(i, 1);
    t.el.classList.add('leaving');
    setTimeout(() => t.el.remove(), TOAST_LEAVE_MS);
  }
  function dropOldToasts(): void {
    const now = performance.now();
    const keepLast = controls.touch ? 0 : 1;   // na komputerze ostatni dymek zostaje, aż przyjdzie następny
    for (let i = toasts.length - 1 - keepLast; i >= 0; i--) if (now - toasts[i].at >= toastMs()) removeToast(i);
  }
  function log(msg: string, { minor = false } = {}): void {
    for (let i = toasts.length - 1; i >= 0; i--) if (toasts[i].minor) removeToast(i);
    if (minor) {
      // Ważne dymki mają pierwszeństwo; te, które minęły 15 s i wiszą tylko jako ostatnie, ustępują
      const now = performance.now();
      if (toasts.some(t => now - t.at < toastMs())) return;
      while (toasts.length) removeToast(0);
    }
    while (toasts.length >= toastMax()) removeToast(0);
    toasts.at(-1)?.el.classList.remove('last');
    const el = document.createElement('div');
    el.className = 'toast last';
    el.textContent = hints(msg);
    toastEl.append(el);
    toasts.push({ el, at: performance.now(), minor });
    dropOldToasts();
    setTimeout(dropOldToasts, toastMs() + 50);
  }

  // ===== Okna modalne =====
  const modalEl = byId('modal');
  // Kliknięcie, które przyszło tuż po otwarciu okna, należy jeszcze do poprzedniego gestu
  // (np. palec na przycisku „Akcja”) — nie może od razu wybrać odpowiedzi
  const MODAL_CLICK_GUARD_MS = 350;
  let modalOpenedAt = -Infinity;
  modalEl.addEventListener('click', e => {
    if (e.isTrusted && performance.now() - modalOpenedAt < MODAL_CLICK_GUARD_MS) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  // close — przycisk ✕ do zamknięcia (na telefonie nie ma Esc)
  function openModal(html: string, keyHandler: KeyHandler, { close = false } = {}): void {
    modalEl.innerHTML = `<div class="box">${close ? '<button class="close" aria-label="Zamknij">✕</button>' : ''}${hints(html)}</div>`;
    if (close) qs(modalEl, '.close').onclick = closeModal;
    modalEl.hidden = false;
    if (!S.modal) modalOpenedAt = performance.now();   // tylko nowe okno, nie kolejna strona rozmowy
    S.modal = { keyHandler };
    world.onModalOpen?.();
  }
  function closeModal(): void {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    S.modal = null;
    S.hudDirty = true;
  }
  const buttons = (selector: string) => modalEl.querySelectorAll<HTMLButtonElement>(selector);

  // Linia w całości w nawiasie to didaskalia: bez nawiasu, przygaszona
  const dialogLine = (line: string): string => {
    const m = line.match(/^\((.*)\)$/s);
    return m ? `<span class="stage">${esc(m[1])}</span>` : esc(line);
  };

  // Rozmowa pokazuje jeden akapit (część tekstu między pustymi liniami) na raz.
  // Kolejny akapit po kliknięciu „Dalej”; wybór odpowiedzi dopiero przy ostatnim.
  // Opcja bez akcji (albo z end: true) kończy rozmowę i jest tak oznaczona
  function showDialog(speaker: string, portrait: string, text: string, options: DialogOption[] = [{ label: 'OK' }]): void {
    const pages = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    const opts = options.filter(o => !o.when || o.when());
    const choose = (i: number) => { const o = opts[i]; if (!o) return; closeModal(); o.action?.(); };
    const show = (page: number) => {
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
      if (last) buttons('button[data-i]').forEach(b => { b.onclick = () => choose(Number(b.dataset.i)); });
      else qs(modalEl, 'button.next').onclick = next;   // dalej tylko przyciskiem
    };
    show(0);
  }

  function showItem(id: ItemId): void {
    const it = ITEMS[id];
    const opts: DialogOption[] = [];
    if (id === 'mapa') opts.push({ label: 'Obejrzyj mapę', act: true, action: openMap });
    opts.push({ label: 'Zamknij' });
    showDialog(it.name, itemIcon(id), `${it.desc}\n(Masz: ${count(id)})`, opts);
  }

  // ===== Rzemiosło =====
  const needsOf = (r: (typeof RECIPES)[number]) => Object.entries(r.needs) as [ItemId, number][];
  const canCraft = (i: number): boolean => needsOf(RECIPES[i]).every(([id, n]) => has(id, n));

  function openCrafting(): void {
    const rows = RECIPES.map((r, i) => {
      const needs = needsOf(r).map(([id, n]) =>
        Array.from({ length: n }, (_, k) =>
          `<span class="need ${k < count(id) ? 'have' : 'empty'}" title="${esc(ITEMS[id].name)}">${itemIcon(id)}</span>`).join('')
      ).join('<span class="plus">+</span>');
      return `<div class="recipe">
        <div class="out">${itemIcon(r.out)} <b>${esc(ITEMS[r.out].name)}</b><div class="note">${esc(r.note)}</div></div>
        <div class="needs">${needs}</div>
        <button data-i="${i}" ${canCraft(i) ? '' : 'disabled'}>Zrób</button>
      </div>`;
    }).join('');
    openModal(`<h2>🔨 Rzemiosło</h2><div class="recipes">${rows}</div><p class="hint">[C/Esc] zamknij</p>`, e => {
      if (e.key === 'Escape' || e.code === 'KeyC') closeModal();
    }, { close: true });
    buttons('button[data-i]').forEach(b => { b.onclick = () => craft(Number(b.dataset.i)); });
  }

  function craft(i: number): void {
    const r = RECIPES[i];
    if (!canCraft(i)) return;
    for (const [id, n] of needsOf(r)) takeItem(id, n);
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
  function openMap(): void {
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
    const ctx = byId<HTMLCanvasElement>('mapview').getContext('2d');
    if (ctx) world.drawMap(ctx, w, h);
  }

  // ===== Żaba: sama ofiaruje hundo, kiedy przechodzisz obok =====
  function offerHundo(): void {
    if (S.hundosTaken > 0) return;   // hundo od żaby jest tylko raz w całej grze
    const answer = (yes: boolean) => {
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
    byId('frog-yes').onclick = () => answer(true);
    byId('frog-no').onclick = () => answer(false);
  }

  function showEnding(): void {
    openModal(`<div class="ending">
        <h2>🎸 KONIEC PROTOTYPU 🎸</h2>
        <p>Kurt Cobain żyje. Mapa nie kłamała.<br>${esc(world.places.ending)}</p>
        <p>Złoto: <b>${S.gold}g</b><br>Przyjęte hundo od żab: <b>${S.hundosTaken}</b><br>Wyprodukowane gówna z gównem: <b>${S.gzgMade}</b></p>
        <div class="options"><button id="end-ok">Graj dalej</button></div>
      </div>`, e => { if (e.key === 'Enter' || e.key === 'Escape') closeModal(); });
    byId('end-ok').onclick = closeModal;
  }

  // ===== Podnoszenie przedmiotów =====
  // key — wspólny klucz przedmiotu leżącego w świecie; ten sam przedmiot jest w obu widokach
  // Który widok jest na ekranie (część komunikatów dotyczy tylko jednego z nich)
  let view: 'topdown' | 'platformer' = 'topdown';

  function pickUp(id: ItemId, key?: string): void {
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
      // O bujaniu mówi tylko widok z boku — z góry lina się do tego nie nadaje
      log(view === 'platformer' ? 'Znajdujesz linę z hakiem. Można się na niej bujać [klik / F].' : 'Znajdujesz linę z hakiem.');
    } else log(`Podnosisz: ${ITEMS[id].name}.`);
  }

  // Opis postaci do dymka po najechaniu myszą
  function describe(e: EntityRef): { name: string; rodzaj: string; magical: boolean; talk: boolean } {
    if (e.kind === 'frog') return { name: FROG.name, rodzaj: FROG.rodzaj, magical: false, talk: false };
    if (e.kind === 'creature') {
      const t = CHARACTER_TYPES[e.type];
      return { name: t.name, rodzaj: t.rodzaj, magical: t.rodzaj === MAGICAL, talk: true };
    }
    return { name: nameOf(e), rodzaj: NPCS[e.id].rodzaj, magical: false, talk: true };
  }
  // Linijki dymka; inRange — czy gracz stoi dość blisko, żeby pogadać
  function describeLines(e: EntityRef, inRange: boolean): TooltipLine[] {
    const d = describe(e);
    return [
      { text: d.name, bold: true, color: '#ffd54f' },
      { text: d.rodzaj, color: d.magical ? '#d1b3ff' : '#cfd3dc' },
      d.talk
        ? (inRange ? { text: hints('[E] porozmawiaj'), color: '#9ccc65' } : { text: 'Podejdź bliżej, żeby pogadać', color: '#9aa0ad' })
        : { text: 'Nie da się zagadać', color: '#ef9a9a' },
    ];
  }

  // ===== Bieganie [Shift] =====
  const stamina = createStamina();
  function sprint(dt: number, wants: boolean): boolean {
    const wasExhausted = stamina.exhausted;
    const running = stamina.update(dt, wants);
    if (!wasExhausted && stamina.exhausted) log('Zadyszka. Musisz chwilę odsapnąć.', { minor: true });
    return running;
  }

  // Imię widoczne nad postacią
  function nameOf(e: EntityRef): string {
    if (e.kind === 'creature') return CHARACTER_TYPES[e.type].name;
    if (e.kind === 'frog') return FROG.name;
    const n = NPCS[e.id];
    return n.hiddenName && !S.kurtKnown ? n.hiddenName : n.name;
  }

  return {
    S, world, count, has, addItem, takeItem, addGold, setMain, log,
    openModal, closeModal, showDialog, showItem, openCrafting, craft, openMap, offerHundo, showEnding,
    pickUp, nameOf, describe, describeLines, sprint, stamina,
    setView(id: 'topdown' | 'platformer'): void { view = id; },   // który widok jest teraz na ekranie
    isBusy: (): boolean => !!S.modal,
    onKey: (e: KeyboardEvent): void => S.modal?.keyHandler(e),
  };
}

export function createGame(world: World): Game {
  const core = createCore(world);
  const { S, has, stamina, log, showDialog, showItem, openCrafting, openMap } = core;
  const story = createStory(core);

  // ===== HUD =====
  const goldEl = byId('gold');
  const invEl = byId('inventory');
  const mapBtn = byId('btn-map');
  function renderHud(): void {
    goldEl.textContent = `${S.gold}g`;
    // Ekwipunek: lista przedmiotów w wysuwanym panelu
    const ids = Object.keys(S.inv) as ItemId[];
    invEl.innerHTML = ids.length === 0 ? '<i>pusto</i>' : ids.map(id =>
      `<button class="slot" data-id="${id}" title="${esc(ITEMS[id].desc)}">
         <span class="icon">${itemIcon(id)}</span><span class="name">${esc(ITEMS[id].name)}</span>
         <span class="cnt">×${S.inv[id]}</span></button>`).join('');
    invEl.querySelectorAll<HTMLButtonElement>('.slot').forEach(b => {
      b.onclick = () => { if (!S.modal) showItem(b.dataset.id as ItemId); };
    });
    mapBtn.hidden = !has('mapa');   // przycisk mapy dopiero, gdy gracz ma całą mapę
    S.hudDirty = false;
  }
  const energyEl = qs(document, '#energy .fill');

  // Zadania w osobnym oknie (przycisk „Zadania” w górnym pasku)
  function openQuests(): void {
    const items = story.questTexts().map(q =>
      `<li class="${q.done ? 'done' : ''}"><b>${esc(q.title)}</b><br>${esc(hints(q.text))}</li>`).join('');
    core.openModal(`<h2>📜 Zadania</h2><ul class="quests">${items}</ul><p class="hint">[Esc] zamknij</p>`,
      e => { if (e.key === 'Escape') core.closeModal(); }, { close: true });
  }

  // Panel z ekwipunkiem: otwiera i chowa go przycisk „Ekwipunek” (albo [I]); można też ✕ w panelu
  const eqEl = byId('eq'), eqBtn = byId('btn-inventory');
  function toggleInventory(open: boolean = eqEl.hidden !== false): void {
    eqEl.hidden = !open;
    eqBtn.classList.toggle('on', open);
    eqBtn.setAttribute('aria-pressed', String(open));
  }
  eqBtn.onclick = () => { toggleInventory(); eqBtn.blur(); };
  qs(eqEl, '.close').onclick = () => toggleInventory(false);

  byId('btn-quests').onclick = () => { if (!S.modal) openQuests(); };
  byId('btn-craft').onclick = () => { if (!S.modal) openCrafting(); };
  mapBtn.onclick = () => { if (!S.modal) openMap(); };

  return {
    ...core,
    ...story,
    openQuests,
    toggleInventory,
    updateHud() {
      if (S.hudDirty) renderHud();
      energyEl.style.width = `${Math.round(stamina.value * 100)}%`;
      energyEl.classList.toggle('tired', stamina.exhausted);
    },
    start(helpText) {
      renderHud();
      log(helpText);
      showDialog('Wędrówka', '🎒',
        'Po długiej drodze docierasz do małej wioski na skraju lasu.\n\nKościół, sklep, staw. Nic ciekawego. Chyba.',
        [{ label: 'Rozejrzyj się' }]);
    },
  };
}
