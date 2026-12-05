import { describe, expect, it } from 'vitest';
import { createStamina } from '../src/shared/stamina';

describe('energia do biegania', () => {
  it('bieg zużywa energię, a odpoczynek ją odnawia', () => {
    const s = createStamina({ drain: 0.5, regen: 0.25 });
    expect(s.update(1, true)).toBe(true);
    expect(s.value).toBeCloseTo(0.5);
    expect(s.update(1, false)).toBe(false);
    expect(s.value).toBeCloseTo(0.75);
  });

  it('po wyczerpaniu nie da się biec, dopóki energia nie wróci do progu', () => {
    const s = createStamina({ drain: 1, regen: 0.1, recoverAt: 0.3 });
    expect(s.update(1, true)).toBe(false);   // energia spadła do zera właśnie teraz
    expect(s.exhausted).toBe(true);
    expect(s.update(2, true)).toBe(false);   // chce biec, ale odpoczywa
    expect(s.value).toBeCloseTo(0.2);
    expect(s.exhausted).toBe(true);
    s.update(1, false);
    expect(s.exhausted).toBe(false);
    expect(s.update(0.1, true)).toBe(true);
  });

  it('energia nie przekracza pełnej', () => {
    const s = createStamina();
    s.update(100, false);
    expect(s.value).toBe(1);
  });
});
