// Plansze platformówki: generator jest powtarzalny, plansze się łączą, a ważne miejsca są osiągalne.
import { describe, expect, it } from 'vitest';
import { LEVELS, FIRST_LEVEL, SOLID, type Level } from '../src/platformer/levels';
import { NPCS, CHARACTER_TYPES } from '../src/shared/characters';
import { buildWorld } from '../src/topdown/world';

const levels: Level[] = LEVELS.map(f => f());
const byId = new Map(levels.map(L => [L.id, L]));
const OPPOSITE = { left: 'right', right: 'left' } as const;
const where = (x: number, y: number) => `${x},${y}`;

describe('plansze platformówki', () => {
  it('mają unikalne identyfikatory i istnieje plansza startowa z miejscem startu', () => {
    expect(byId.size).toBe(levels.length);
    expect(byId.get(FIRST_LEVEL)?.playerStart).toBeDefined();
  });

  it('są takie same przy każdym starcie', () => {
    for (const f of LEVELS) expect(f().grid).toEqual(f().grid);
  });

  it('siatka ma wymiary planszy', () => {
    for (const L of levels) {
      expect(L.grid, L.id).toHaveLength(L.h);
      for (const row of L.grid) expect(row, L.id).toHaveLength(L.w);
    }
  });

  it('wyjścia prowadzą w obie strony i mają wiersz wejścia', () => {
    for (const L of levels) {
      for (const [side, to] of Object.entries(L.exits) as ['left' | 'right', string][]) {
        const other = byId.get(to);
        expect(other, `${L.id} → ${to}`).toBeDefined();
        expect(other!.exits[OPPOSITE[side]], `${to} wraca do ${L.id}`).toBe(L.id);
        expect(L.entry[side], `${L.id}: wejście ${side}`).toBeTypeOf('number');
      }
    }
  });

  it('z planszy startowej da się dojść do każdej planszy', () => {
    const seen = new Set([FIRST_LEVEL]), queue = [FIRST_LEVEL];
    while (queue.length) for (const to of Object.values(byId.get(queue.shift()!)!.exits)) if (to && !seen.has(to)) { seen.add(to); queue.push(to); }
    expect([...seen].sort()).toEqual([...byId.keys()].sort());
  });

  it('generator nie zgłasza nieosiągalnych ważnych miejsc ani pułapek bez wyjścia', () => {
    for (const L of levels) {
      expect(L.problems, L.id).toBeUndefined();
      expect(L.graph?.stuck ?? [], L.id).toEqual([]);
    }
  });

  it('przedmioty leżą na osiągalnych półkach, nie w ścianie', () => {
    for (const L of levels) {
      const g = L.graph;
      if (!g) continue;
      const unreachable = new Set(g.unreachable ?? []);
      for (const it of L.items) {
        expect(SOLID.has(L.grid[it.ty][it.tx]), `${L.id}: ${it.id} w ścianie`).toBe(false);
        const seg = g.at.get(where(it.tx, it.ty + 1));
        expect(seg, `${L.id}: ${it.id} nie leży na półce`).toBeDefined();
        expect(unreachable.has(seg!), `${L.id}: ${it.id} nieosiągalny`).toBe(false);
      }
    }
  });

  it('postacie istnieją w spisie postaci; każda ważna postać jest dokładnie raz', () => {
    const npcCount = new Map<string, number>();
    for (const L of levels) for (const e of L.entities) {
      if (e.kind === 'npc') { expect(NPCS, e.id).toHaveProperty(e.id); npcCount.set(e.id, (npcCount.get(e.id) ?? 0) + 1); }
      if (e.kind === 'creature') expect(CHARACTER_TYPES, e.type).toHaveProperty(e.type);
    }
    for (const id of Object.keys(NPCS)) expect(npcCount.get(id), id).toBe(1);
  });

  it('przedmioty z kluczem są te same co w widoku z góry (podniesione znikają w obu)', () => {
    const keysOf = (items: Iterable<{ id: string; key?: string }>) =>
      [...items].filter(i => i.key).map(i => `${i.key}:${i.id}`).sort();
    expect(keysOf(levels.flatMap(L => L.items))).toEqual(keysOf(buildWorld().items.values()));
  });
});
