// Widok z góry: chodzenie postaci i rozmowa po podwójnym kliknięciu.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, modalOpen } from './helpers';
import { createTopdownMode } from '../src/topdown/mode';
import { HALINA_SPOT, HALINA_CLEAR, type CreatureEntity, type TopdownWorld } from '../src/topdown/world';

// jsdom nie rysuje: kontekst, który przyjmuje każde wywołanie i nic nie robi
function fakeCtx(): CanvasRenderingContext2D {
  const fn: unknown = new Proxy(function () {}, {
    get: (_t, k) => (k === 'width' ? 10 : fn),
    apply: () => fn,
    set: () => true,
  });
  return fn as CanvasRenderingContext2D;
}

function setup() {
  const { game } = newGame();
  const canvas = document.createElement('canvas');
  canvas.width = 800; canvas.height = 576;
  const mode = createTopdownMode({ game, canvas, ctx: fakeCtx() });
  const dbg = mode.debug as { world: TopdownWorld; player: { x: number; y: number }; update(dt: number): void; tp(x: number, y: number): void; face(dx: number, dy: number): void };
  return { game, mode, dbg };
}
const run = (dbg: { update(dt: number): void }, seconds: number, after?: () => void) => {
  for (let t = 0; t < seconds; t += 0.05) { dbg.update(0.05); after?.(); }
};

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => fakeCtx());
});

describe('postacie w widoku z góry', () => {
  it('postać staje, gdy gracz jest tak blisko, że można pogadać', () => {
    const { dbg } = setup();
    const c = dbg.world.entities.find((e): e is CreatureEntity => e.kind === 'creature' && e.type === 'kibol')!;
    c.wait = 0; c.target = { x: c.x + 3, y: c.y };
    dbg.player.x = c.x - 1; dbg.player.y = c.y;
    const before = { x: c.x, y: c.y };
    run(dbg, 2);
    expect(c.x).toBe(before.x);
    expect(c.y).toBe(before.y);
  });

  it('postacie się omijają, nie wchodzą jedna na drugą', () => {
    const { dbg } = setup();
    dbg.tp(42, 6);   // gracz daleko, u Kurta Cobaina
    const creatures = dbg.world.entities.filter((e): e is CreatureEntity => e.kind === 'creature');
    const [a, b] = creatures.filter(e => e.type === 'duch' || e.type === 'wampir');
    // Ustawione naprzeciw siebie: każda idzie dokładnie tam, gdzie stoi druga
    a.x = 25.5; a.y = 14.5; b.x = 29.5; b.y = 14.5;
    a.wait = b.wait = 0;
    a.target = { x: b.x, y: b.y }; b.target = { x: a.x, y: a.y };
    let closest = Infinity;
    run(dbg, 6, () => { closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y)); });
    expect(closest).toBeGreaterThan(0.7);
  });
});

describe('środek wioski i chodzenie', () => {
  it('babka Halina stoi na środku wioski, a inni obchodzą ją dookoła', () => {
    const { dbg } = setup();
    dbg.tp(42, 6);   // gracz daleko, żeby nikt nie stawał przy nim
    const halina = dbg.world.entities.find(e => e.kind === 'npc' && e.id === 'halina')!;
    expect([halina.x - 0.5, halina.y - 0.5]).toEqual([HALINA_SPOT.x, HALINA_SPOT.y]);
    const creatures = dbg.world.entities.filter((e): e is CreatureEntity => e.kind === 'creature');
    let closest = Infinity;
    run(dbg, 30, () => { for (const c of creatures) closest = Math.min(closest, Math.hypot(c.x - halina.x, c.y - halina.y)); });
    expect(closest).toBeGreaterThan(HALINA_CLEAR - 0.1);
  });

  it('kto ma animację chodzenia, ten naprawdę idzie (nikt nie drepcze w miejscu)', () => {
    const { dbg } = setup();
    dbg.tp(42, 6);
    const creatures = dbg.world.entities.filter((e): e is CreatureEntity => e.kind === 'creature');
    let walkingFrames = 0, inPlace = 0;
    for (let t = 0; t < 30; t += 0.05) {
      const before = creatures.map(c => ({ x: c.x, y: c.y }));
      dbg.update(0.05);
      creatures.forEach((c, i) => {
        if (!c.walking) return;
        walkingFrames++;
        if (Math.hypot(c.x - before[i].x, c.y - before[i].y) < 0.005) inPlace++;
      });
    }
    expect(walkingFrames).toBeGreaterThan(1000);
    expect(inPlace).toBe(0);
  });
});

describe('w trakcie rozmowy', () => {
  it('inne postacie chodzą dalej', () => {
    const { mode, dbg } = setup();
    const zabka = dbg.world.entities.find(e => e.kind === 'npc' && e.id === 'zabka')!;
    dbg.player.x = zabka.x; dbg.player.y = zabka.y + 1;
    dbg.face(0, -1);
    mode.talkNearby();
    expect(modalOpen()).toBe(true);
    const c = dbg.world.entities.find((e): e is CreatureEntity => e.kind === 'creature' && e.type === 'duch')!;
    c.wait = 0; c.target = { x: c.x + 2, y: c.y + 1 };
    const before = { x: c.x, y: c.y };
    run(dbg, 1);
    expect(Math.hypot(c.x - before.x, c.y - before.y)).toBeGreaterThan(0.5);
  });
});

describe('podwójne kliknięcie', () => {
  it('przy postaci zaczyna rozmowę, tak samo jak E', () => {
    const { mode, dbg } = setup();
    const zabka = dbg.world.entities.find(e => e.kind === 'npc' && e.id === 'zabka')!;
    dbg.player.x = zabka.x; dbg.player.y = zabka.y + 1;
    dbg.face(0, -1);   // przodem do postaci, jak przy E
    expect(mode.talkNearby()).toBe(true);
    expect(modalOpen()).toBe(true);
  });
  it('z dala od postaci nic nie robi', () => {
    const { mode, dbg } = setup();
    dbg.tp(3, 33);
    expect(mode.talkNearby()).toBe(false);
    expect(modalOpen()).toBe(false);
  });
});
