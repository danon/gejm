// Typy wspólne dla rdzenia gry i obu widoków.
import type { ItemId } from './items';

// Opisy miejsc w tekstach — każdy widok ma swoje
export interface Places {
  meadow: string;
  gowno: string;
  oak: string;
  route: string;
  revealLog: string;
  ending: string;
}

// To, co dostarcza aktualny widok świata (z góry albo z boku)
export interface World {
  readonly places: Places;
  readonly gossip?: string[];                 // dodatkowe kwestie babki Haliny
  readonly mapSize: { w: number; h: number }; // rozmiar podglądu mapy
  drawMap(ctx: CanvasRenderingContext2D, w: number, h: number): void;
  revealPath(): void;                         // otwiera ukryte przejście po przeczytaniu mapy
  onModalOpen?(): void;                       // np. puszcza wciśnięte klawisze
}

// Postać, z którą można rozmawiać albo którą można opisać — tylko to, co potrzebne rdzeniowi gry
export type EntityRef =
  | { kind: 'npc'; id: string }
  | { kind: 'creature'; type: string }
  | { kind: 'frog' };

export interface DialogOption {
  label: string;
  action?: () => void;
  when?: () => boolean;    // opcja widoczna tylko, gdy warunek jest spełniony
  end?: boolean;           // kończy rozmowę (oznaczona), nawet jeśli ma akcję
  act?: boolean;           // czynność (daj, oddaj), a nie kwestia do powiedzenia
  price?: number;          // towar w sklepie
  icon?: string;
}

export type KeyHandler = (e: KeyboardEvent) => void;

export interface GameState {
  gold: number;
  inv: Partial<Record<ItemId, number>>;
  quests: { main: number; prezent: number };
  rumor: boolean;          // gracz usłyszał plotkę o mapie
  altRope: boolean;        // alternatywka chce linę za pogłoskę
  menelAsked: boolean;
  dug: boolean;
  mapRead: boolean;
  mopsFollowing: boolean;
  mopsWithKurt?: boolean;  // mops został u Kurta Cobaina
  lineIdx: Record<string, number>;   // która kwestia danej postaci jest następna
  taken: Set<string>;      // klucze podniesionych przedmiotów (wspólne dla obu widoków)
  kurtKnown: boolean;
  halinaLine: number;
  hundosTaken: number;
  gzgMade: number;
  firstGowno: boolean;
  modal: { keyHandler: KeyHandler } | null;
  hudDirty: boolean;
}

export interface QuestText { title: string; text: string; done: boolean }

// Widok świata (z góry albo z boku) — to, czego używa powłoka gry (main.ts)
export interface Mode extends World {
  readonly id: 'topdown' | 'platformer';
  readonly name: string;
  readonly canvasClass: string;
  readonly help: string;             // opis sterowania z klawiatury (HTML)
  keyDown(e: KeyboardEvent): void;
  keyUp(e: KeyboardEvent): void;
  mouseDown(e: PointerEvent | MouseEvent): void;
  mouseMove(e: PointerEvent | MouseEvent): void;
  mouseLeave(): void;
  mouseUp(e: PointerEvent | MouseEvent): void;
  releaseInput(): void;
  update(dt: number): void;
  render(): void;
  activate(): void;                  // po przełączeniu widoku: dogoń to, co działo się w drugim
  talkNearby(): boolean;             // rozmowa z postacią obok (podwójne kliknięcie); false, gdy nikogo nie ma
  readonly debug: object;            // konsola deweloperska
}

// Co dostaje każdy widok przy tworzeniu
export interface ModeDeps {
  game: import('./game').Game;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}
