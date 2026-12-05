// Wspólne narzędzia testów: strona gry w jsdom, sztuczny świat i klikanie w okna rozmów.
import { vi } from 'vitest';
import indexHtml from '../index.html?raw';
import { createGame, type Game } from '../src/shared/game';
import type { World } from '../src/shared/types';

// Wstawia do dokumentu znaczniki z index.html (bez skryptu gry)
export function loadPage(): void {
  const body = indexHtml.slice(indexHtml.indexOf('<body>') + 6, indexHtml.indexOf('</body>'));
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');
}

// Świat bez rysowania: stałe opisy miejsc, mapa i ukryte przejście jako atrapy
export function fakeWorld() {
  const world = {
    places: { meadow: 'na łące', gowno: 'w rogach', oak: 'na północy', route: 'na wschód', revealLog: 'Ścieżka odsłonięta.', ending: 'Ognisko.' },
    gossip: ['Plotka ze świata.'],
    mapSize: { w: 100, h: 80 },
    drawMap: vi.fn<World['drawMap']>(),
    revealPath: vi.fn<World['revealPath']>(),
  };
  return world satisfies World;
}

export function newGame(): { game: Game; world: ReturnType<typeof fakeWorld> } {
  loadPage();
  const world = fakeWorld();
  return { game: createGame(world), world };
}

const modal = () => document.getElementById('modal') as HTMLElement;
export const modalOpen = (): boolean => !modal().hidden;
export const dialogText = (): string => modal().querySelector('.text')?.textContent ?? '';
export const toastTexts = (): string[] => [...document.querySelectorAll('#toasts .toast:not(.leaving)')].map(t => t.textContent ?? '');

// Etykiety przycisków w oknie (bez numeru i dopisku „koniec rozmowy”)
export function optionLabels(): string[] {
  return [...modal().querySelectorAll<HTMLButtonElement>('button[data-i]')].map(b =>
    (b.textContent ?? '').replace(/^\d+\.\s*/, '').replace('✕ koniec rozmowy', '').replace(/^[✋🛒💰]/u, '').replace(/\d+g$/, '').trim());
}

// Teksty widziane przez gracza w trakcie testu — do sprawdzenia reguł pisania
export const seenTexts: string[] = [];

// Klika „Dalej”, aż rozmowa dojdzie do wyboru odpowiedzi; zapisuje każdy akapit
export function advance(): void {
  for (let i = 0; i < 20; i++) {
    seenTexts.push(dialogText(), ...optionLabels());
    const next = modal().querySelector<HTMLButtonElement>('button.next');
    if (!next) return;
    next.click();
  }
  throw new Error('Rozmowa nie dochodzi do odpowiedzi');
}

// Przewija rozmowę do odpowiedzi i wybiera tę, której etykieta zawiera podany tekst
export function choose(label: string): void {
  advance();
  const btn = [...modal().querySelectorAll<HTMLButtonElement>('button[data-i]')].find(b => b.textContent?.includes(label));
  if (!btn) throw new Error(`Brak odpowiedzi „${label}”. Są: ${optionLabels().join(' | ')}`);
  btn.click();
}
