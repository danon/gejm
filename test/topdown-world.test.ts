// Świat z góry: generator jest powtarzalny, a postacie i przedmioty da się osiągnąć.
import { describe, expect, it } from 'vitest';
import { buildWorld, mulberry32, MAP_W, MAP_H, SOLID_TILES, T, GOWNO_SPOTS } from '../src/topdown/world';

const solid = (w: ReturnType<typeof buildWorld>, x: number, y: number) => SOLID_TILES.has(w.tiles[Math.floor(y) * MAP_W + Math.floor(x)]);

// Kafelki osiągalne pieszo ze startu (bez ukrytej ścieżki)
function reachable(w: ReturnType<typeof buildWorld>): Set<number> {
  const start = Math.floor(w.playerStart.y) * MAP_W + Math.floor(w.playerStart.x);
  const seen = new Set([start]), queue = [start];
  while (queue.length) {
    const i = queue.shift()!;
    const x = i % MAP_W, y = Math.floor(i / MAP_W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, j = ny * MAP_W + nx;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || seen.has(j) || SOLID_TILES.has(w.tiles[j])) continue;
      seen.add(j); queue.push(j);
    }
  }
  return seen;
}

describe('generator liczb', () => {
  it('ten sam zarodek daje te same liczby z przedziału [0, 1)', () => {
    const a = mulberry32(7), b = mulberry32(7);
    const xs = Array.from({ length: 50 }, a);
    expect(Array.from({ length: 50 }, b)).toEqual(xs);
    for (const x of xs) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
  });
});

describe('świat z góry', () => {
  const w = buildWorld();

  it('jest taki sam przy każdym starcie', () => {
    const again = buildWorld();
    expect(again.tiles).toEqual(w.tiles);
    expect([...again.branchTrees]).toEqual([...w.branchTrees]);
  });

  it('gracz, postacie i przedmioty nie stoją w ścianach ani drzewach', () => {
    expect(solid(w, w.playerStart.x, w.playerStart.y)).toBe(false);
    for (const e of w.entities) expect(solid(w, e.x, e.y), JSON.stringify(e)).toBe(false);
    for (const k of w.items.keys()) {
      const [x, y] = k.split(',').map(Number);
      expect(solid(w, x, y), k).toBe(false);
    }
  });

  it('gówna leżą tam, gdzie mówi foliarz, i każde ma własny klucz', () => {
    const keys = GOWNO_SPOTS.map(([x, y]) => w.items.get(`${x},${y}`));
    expect(keys.every(it => it?.id === 'gowno')).toBe(true);
    expect(new Set(keys.map(it => it?.key)).size).toBe(GOWNO_SPOTS.length);
  });

  it('gracz zaczyna tuż przy babce Halinie', () => {
    const h = w.entities.find(e => e.kind === 'npc' && e.id === 'halina')!;
    expect(Math.hypot(w.playerStart.x - h.x, w.playerStart.y - h.y)).toBeLessThan(3);
  });

  it('furtki do wioski mają po trzy kafelki szerokości', () => {
    for (const [x, y] of [[10, 9], [11, 9], [12, 9], [10, 24], [11, 24], [12, 24], [21, 16], [21, 17], [21, 18]]) {
      expect(solid(w, x, y), `${x},${y}`).toBe(false);
    }
  });

  it('jest dokładnie jedna gałąź i jedna lina', () => {
    const ids = [...w.items.values()].map(it => it.id);
    expect(ids.filter(id => id === 'galez')).toHaveLength(1);
    expect(ids.filter(id => id === 'lina')).toHaveLength(1);
  });

  it('do przedmiotów i postaci we wsi da się dojść ze startu', () => {
    const r = reachable(w);
    for (const k of w.items.keys()) {
      const [x, y] = k.split(',').map(Number);
      expect(r.has(y * MAP_W + x), k).toBe(true);
    }
    const idx = (p: { x: number; y: number }) => Math.floor(p.y) * MAP_W + Math.floor(p.x);
    for (const e of w.entities) if (!(e.kind === 'npc' && e.id === 'kurt')) expect(r.has(idx(e)), JSON.stringify(e)).toBe(true);
    // Miejsce kopania pod Starym Dębem
    expect(r.has(w.digSpot.y * MAP_W + w.digSpot.x)).toBe(true);
  });

  it('do Kurta Cobaina prowadzi dopiero ukryta ścieżka z mapy', () => {
    const kurt = w.entities.find(e => e.kind === 'npc' && e.id === 'kurt')!;
    const at = Math.floor(kurt.y) * MAP_W + Math.floor(kurt.x);
    expect(reachable(w).has(at)).toBe(false);
    const opened = buildWorld();
    for (const i of opened.hidden) opened.tiles[i] = T.PATH;
    expect(reachable(opened).has(at)).toBe(true);
  });
});
