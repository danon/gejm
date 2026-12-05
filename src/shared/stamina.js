// Energia do biegania [Shift]. Bieg ją zużywa; kiedy się skończy, trzeba odsapnąć.
export function createStamina({ drain = 0.38, regen = 0.2, recoverAt = 0.35 } = {}) {
  const s = { value: 1, exhausted: false };
  // Zwraca true, jeśli w tej chwili postać biegnie
  s.update = (dt, wantsSprint) => {
    const active = wantsSprint && !s.exhausted;
    if (active) {
      s.value = Math.max(0, s.value - drain * dt);
      if (s.value === 0) s.exhausted = true;
    } else {
      s.value = Math.min(1, s.value + regen * dt);
      if (s.exhausted && s.value >= recoverAt) s.exhausted = false;
    }
    return active && !s.exhausted;
  };
  return s;
}
