// Rdzeń gry: ekwipunek, rzemiosło, żaba, podnoszenie, okna i komunikaty.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../src/shared/game';
import { RECIPES } from '../src/shared/items';
import { newGame, modalOpen, toastTexts } from './helpers';

beforeEach(() => {
  // jsdom nie rysuje na canvasie; mapa i tak sprawdza, czy dostała kontekst
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('stan początkowy', () => {
  it('gracz zaczyna z 50g, pustym ekwipunkiem i na początku głównego zadania', () => {
    const S = createInitialState();
    expect(S.gold).toBe(50);
    expect(S.inv).toEqual({});
    expect(S.quests).toEqual({ main: 0, prezent: 0 });
    expect(S.modal).toBeNull();
  });
  it('każda gra ma osobny stan', () => {
    const a = createInitialState(), b = createInitialState();
    a.taken.add('lina');
    expect(b.taken.size).toBe(0);
  });
});

describe('ekwipunek', () => {
  it('dodaje i zabiera przedmioty; po ostatnim sztuce przedmiot znika', () => {
    const { game } = newGame();
    game.addItem('gowno', 2);
    expect(game.count('gowno')).toBe(2);
    expect(game.has('gowno', 2)).toBe(true);
    expect(game.has('gowno', 3)).toBe(false);
    game.takeItem('gowno');
    expect(game.count('gowno')).toBe(1);
    game.takeItem('gowno');
    expect(game.S.inv).not.toHaveProperty('gowno');
  });

  it('dwie połówki mapy same łączą się w całą mapę', () => {
    const { game } = newGame();
    game.addItem('mapa1');
    expect(game.has('mapa')).toBe(false);
    game.addItem('mapa2');
    expect(game.has('mapa')).toBe(true);
    expect(game.has('mapa1')).toBe(false);
    expect(game.has('mapa2')).toBe(false);
  });

  it('HUD pokazuje złoto, ekwipunek i przycisk mapy dopiero z całą mapą', () => {
    const { game } = newGame();
    game.updateHud();
    expect(document.getElementById('inventory')!.textContent).toBe('pusto');
    game.addItem('kamien');
    game.updateHud();
    expect(document.getElementById('gold')!.textContent).toBe('50g');
    expect(document.querySelectorAll('#inventory .slot')).toHaveLength(1);
    expect(document.querySelector('#inventory .slot')!.textContent).toContain('Kamień');
    expect(document.getElementById('btn-map')!.hidden).toBe(true);
    game.addItem('mapa1'); game.addItem('mapa2');
    game.updateHud();
    expect(document.getElementById('btn-map')!.hidden).toBe(false);
  });
});

describe('panel z ekwipunkiem', () => {
  it('przycisk otwiera i chowa panel; ✕ też go chowa', () => {
    const { game } = newGame();
    const eq = document.getElementById('eq')!, btn = document.getElementById('btn-inventory')!;
    expect(eq.hidden).toBe(true);
    btn.click();
    expect(eq.hidden).toBe(false);
    btn.click();
    expect(eq.hidden).toBe(true);
    game.toggleInventory();
    document.querySelector<HTMLButtonElement>('#eq .close')!.click();
    expect(eq.hidden).toBe(true);
  });
  it('kliknięcie przedmiotu pokazuje jego opis', () => {
    const { game } = newGame();
    game.addItem('patyk');
    game.updateHud();
    document.querySelector<HTMLButtonElement>('#inventory .slot')!.click();
    expect(document.querySelector('#modal .text')!.textContent).toContain('Taki se.');
  });
});

describe('rzemiosło', () => {
  const GZG = RECIPES.findIndex(r => r.out === 'gzg');

  it('z dwóch gówien robi gówno z gównem', () => {
    const { game } = newGame();
    game.addItem('gowno', 2);
    game.craft(GZG);
    expect(game.has('gzg')).toBe(true);
    expect(game.has('gowno')).toBe(false);
    expect(game.S.gzgMade).toBe(1);
  });

  it('bez składników nic nie robi', () => {
    const { game } = newGame();
    game.addItem('gowno');
    game.craft(GZG);
    expect(game.has('gzg')).toBe(false);
    expect(game.count('gowno')).toBe(1);
  });

  it('przycisk „Zrób” jest aktywny tylko, gdy są składniki', () => {
    const { game } = newGame();
    game.addItem('kij'); game.addItem('kamien');
    game.openCrafting();
    const enabled = [...document.querySelectorAll<HTMLButtonElement>('#modal button[data-i]')].filter(b => !b.disabled);
    expect(enabled.map(b => RECIPES[Number(b.dataset.i)].out)).toEqual(['lopata']);
    enabled[0].click();
    expect(game.has('lopata')).toBe(true);
  });
});

describe('żaba z hundo', () => {
  it('daje 100g tylko raz w całej grze', () => {
    const { game } = newGame();
    game.offerHundo();
    expect(modalOpen()).toBe(true);
    document.getElementById('frog-yes')!.click();
    expect(game.S.gold).toBe(150);
    expect(game.S.hundosTaken).toBe(1);
    game.offerHundo();
    expect(modalOpen()).toBe(false);
  });

  it('odmowa nic nie daje, a żaba może zapytać jeszcze raz', () => {
    const { game } = newGame();
    game.offerHundo();
    document.getElementById('frog-no')!.click();
    expect(game.S.gold).toBe(50);
    game.offerHundo();
    expect(modalOpen()).toBe(true);
  });
});

describe('podnoszenie', () => {
  it('zapamiętuje klucz przedmiotu, żeby zniknął też w drugim widoku', () => {
    const { game } = newGame();
    game.pickUp('lina', 'lina');
    expect(game.has('lina')).toBe(true);
    expect(game.S.taken.has('lina')).toBe(true);
  });
  it('lina z hakiem: o bujaniu mówi tylko widok z boku', () => {
    const { game } = newGame();
    game.pickUp('lina', 'lina');
    expect(toastTexts().join(' ')).toContain('Znajdujesz linę z hakiem.');
    expect(toastTexts().join(' ')).not.toMatch(/buja/);
    const side = newGame().game;
    side.setView('platformer');
    side.pickUp('lina', 'lina');
    expect(toastTexts().join(' ')).toMatch(/bujać/);
  });
  it('pierwsze gówno ma osobny komunikat', () => {
    const { game } = newGame();
    game.pickUp('gowno', 'gowno1');
    expect(toastTexts().at(-1)).toContain('Gołymi rękami');
    game.pickUp('gowno', 'gowno2');
    expect(toastTexts().at(-1)).toBe('Podnosisz: Gówno.');
  });
});

describe('postacie', () => {
  it('Kurt Cobain ma ukryte imię, dopóki go nie poznasz', () => {
    const { game } = newGame();
    const before = game.nameOf({ kind: 'npc', id: 'kurt' });
    game.S.kurtKnown = true;
    expect(game.nameOf({ kind: 'npc', id: 'kurt' })).toBe('Kurt Cobain');
    expect(before).not.toBe('Kurt Cobain');
  });
  it('z żabą nie da się zagadać', () => {
    const { game } = newGame();
    const lines = game.describeLines({ kind: 'frog' }, true);
    expect(lines.map(l => l.text)).toContain('Nie da się zagadać');
  });
  it('dymek mówi, czy postać jest dość blisko, żeby pogadać', () => {
    const { game } = newGame();
    const e = { kind: 'creature', type: 'menel' } as const;
    expect(game.describeLines(e, true)[2].text).toBe('[E] porozmawiaj');
    expect(game.describeLines(e, false)[2].text).toBe('Podejdź bliżej, żeby pogadać');
  });
});

describe('rozmowy', () => {
  it('pokazują jeden akapit na raz i odpowiedzi dopiero na końcu', () => {
    const { game } = newGame();
    game.showDialog('Ktoś', '🙂', 'Pierwszy.\n\nDrugi.', [{ label: 'A' }, { label: 'B', when: () => false }]);
    const modal = document.getElementById('modal')!;
    expect(modal.querySelector('.text')!.textContent).toBe('Pierwszy.');
    expect(modal.querySelector('button[data-i]')).toBeNull();
    modal.querySelector<HTMLButtonElement>('button.next')!.click();
    expect(modal.querySelector('.text')!.textContent).toBe('Drugi.');
    expect(modal.querySelectorAll('button[data-i]')).toHaveLength(1);   // opcja z niespełnionym warunkiem ukryta
  });

  it('kliknięcie w okno nie kończy rozmowy, tylko przyciski', () => {
    const { game } = newGame();
    game.showDialog('Ktoś', '🙂', 'Tekst.', [{ label: 'Koniec' }]);
    document.querySelector<HTMLElement>('#modal .box')!.click();
    expect(modalOpen()).toBe(true);
    document.querySelector<HTMLButtonElement>('#modal button[data-i]')!.click();
    expect(modalOpen()).toBe(false);
  });

  it('klawisze 1–9 wybierają odpowiedź, Esc zamyka', () => {
    const { game } = newGame();
    const picked = vi.fn();
    game.showDialog('Ktoś', '🙂', 'Tekst.', [{ label: 'A' }, { label: 'B', action: picked }]);
    game.onKey(new KeyboardEvent('keydown', { key: '2' }));
    expect(picked).toHaveBeenCalledOnce();
    game.showDialog('Ktoś', '🙂', 'Tekst.');
    game.onKey(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(game.isBusy()).toBe(false);
  });

  it('didaskalia (linia w nawiasie) są pokazane bez nawiasu', () => {
    const { game } = newGame();
    game.showDialog('Ktoś', '🙂', '(Drapie się.)');
    expect(document.querySelector('#modal .stage')!.textContent).toBe('Drapie się.');
  });
});

describe('komunikaty (dymki)', () => {
  it('ostatni zostaje zawsze, starsze znikają po 15 s', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const { game } = newGame();
    game.log('pierwszy');
    vi.advanceTimersByTime(5000);
    game.log('drugi');
    expect(toastTexts()).toEqual(['pierwszy', 'drugi']);
    vi.advanceTimersByTime(10100);
    expect(toastTexts()).toEqual(['drugi']);
    vi.advanceTimersByTime(60000);
    expect(toastTexts()).toEqual(['drugi']);
    // stary dymek po animacji odjazdu znika z dokumentu
    expect(document.querySelectorAll('#toasts .toast')).toHaveLength(1);
  });

  it('naraz widać najwyżej 3 dymki', () => {
    const { game } = newGame();
    for (const m of ['1', '2', '3', '4', '5']) game.log(m);
    expect(toastTexts()).toEqual(['3', '4', '5']);
  });

  it('mało ważny dymek pokazuje się tylko, gdy byłby jedynym', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const { game } = newGame();
    game.log('ważny');
    game.log('Same liście.', { minor: true });
    expect(toastTexts()).toEqual(['ważny']);          // ważny jeszcze nie minął — mało ważny się nie pokazuje
    vi.advanceTimersByTime(16000);
    game.log('Same liście.', { minor: true });
    expect(toastTexts()).toEqual(['Same liście.']);   // ważny wisiał już tylko jako ostatni — ustępuje
  });

  it('mało ważny dymek znika, gdy przyjdzie następny', () => {
    const { game } = newGame();
    game.log('Woda. Mokra.', { minor: true });
    game.log('Same liście.', { minor: true });
    expect(toastTexts()).toEqual(['Same liście.']);
    game.log('Podnosisz: Kamień.');
    expect(toastTexts()).toEqual(['Podnosisz: Kamień.']);
  });

  it('nowy dymek nie przerysowuje starych (nie migają)', () => {
    const { game } = newGame();
    game.log('pierwszy');
    const first = document.querySelector('#toasts .toast');
    game.log('drugi');
    expect(document.querySelector('#toasts .toast')).toBe(first);
    expect(first!.classList.contains('last')).toBe(false);
    expect(document.querySelector('#toasts .toast:last-child')!.classList.contains('last')).toBe(true);
  });
});

describe('mapa', () => {
  it('pierwsze czytanie odsłania ścieżkę i przesuwa zadanie', () => {
    const { game, world } = newGame();
    game.addItem('mapa1'); game.addItem('mapa2');
    game.openMap();
    expect(world.revealPath).toHaveBeenCalledOnce();
    expect(game.S.mapRead).toBe(true);
    expect(game.S.quests.main).toBe(4);
    game.closeModal();
    game.openMap();
    expect(world.revealPath).toHaveBeenCalledOnce();
  });
  it('bez mapy nic się nie otwiera', () => {
    const { game } = newGame();
    game.openMap();
    expect(modalOpen()).toBe(false);
  });
});
