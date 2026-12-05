// Plansze platformówki: generator jest powtarzalny, plansze się łączą, a ważne miejsca są osiągalne.
import { describe, expect, it } from 'vitest';
import { LEVELS, FIRST_LEVEL, SOLID, ROW, jumpGap, jumpShortcuts, type Level } from '../src/platformer/levels';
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

  it('na wyższe piętro prowadzą tylko drabiny i schody (graf przejść nie zna skoków)', () => {
    for (const L of levels) {
      const g = L.graph!;
      g.edges.forEach((m, a) => m.forEach((kind, b) => {
        expect(['fall', 'climb', 'link'], `${L.id}: rodzaj przejścia`).toContain(kind);
        // w górę tylko drabiną/pniem albo schodami (i wypływając ze stawu)
        if (g.segs[b].y < g.segs[a].y) expect(kind, `${L.id}: w górę bez drabiny`).not.toBe('fall');
      }));
    }
  });

  it('skok nic nie skraca: z osiągalnej półki nie da się wskoczyć wyżej ani przeskoczyć na sąsiednią', () => {
    // piętra są dalej, niż sięga skok
    expect(jumpGap(ROW)).toBe(-1);
    // w rzędzie przeskoczy się najwyżej 7 kafelków — szersze przerwy zostają, węższe generator zamyka kładką
    expect(jumpGap(0)).toBe(7);
    // a sprawdzanie łapie typowy przeskok: półka wiersz wyżej, 3 kolumny obok
    const rows = ['            ', '            ', '       oooo ', 'oooo        ', '            '];
    const tiny = { grid: rows.map(r => [...r]), w: 12, h: rows.length };
    expect(jumpShortcuts(tiny).map(([a, b]) => `${a.y}→${b.y}`)).toEqual(['3→2']);
  });

  it('plansze są ciasne (piętra co ROW kafelków), a każda postać występuje tylko raz', () => {
    expect(ROW).toBe(3);
    const types = levels.flatMap(L => L.entities.filter(e => e.kind === 'creature').map(e => (e as { type: string }).type));
    expect(types.length).toBeGreaterThan(10);
    expect(types.filter((t, i) => types.indexOf(t) !== i)).toEqual([]);
    for (const L of levels) expect(L.graph?.hops, L.id).toEqual([]);
  });

  it('gra zaczyna się przy babce Halinie', () => {
    const L = byId.get('wioska')!;
    const h = L.entities.find(e => e.kind === 'npc' && e.id === 'halina')!;
    expect(Math.abs(L.playerStart!.tx - h.tx)).toBeLessThanOrEqual(3);
    expect(L.playerStart!.ty).toBe(h.ty);
  });

  it('schody prowadzą z dolnej półki na górną', () => {
    for (const L of levels) for (const s of L.stairs ?? []) {
      const g = L.graph!;
      const lo = g.at.get(where(s.xb, s.floor)), hi = g.at.get(where(s.xb + s.dir * s.rise, s.floor - s.rise));
      expect(lo, `${L.id}: schody bez dolnej półki`).toBeDefined();
      expect(hi, `${L.id}: schody bez górnej półki`).toBeDefined();
      for (let i = 0; i < s.rise; i++) expect(L.grid[s.floor - 1 - i][s.xb + s.dir * i], L.id).toBe(s.dir > 0 ? '/' : '\\');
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
