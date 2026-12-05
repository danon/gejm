// Sterowanie dotykiem: gałka (ruch) i przyciski (akcja, skok, bieg, hak).
// Dotyk udaje klawiaturę — wysyła te same zdarzenia klawiszy, które obsługuje reszta gry,
// więc oba widoki działają na telefonie bez osobnej logiki.

import { qs } from './shared/util';

const press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code }));
const capture = (el: Element, id: number) => { try { el.setPointerCapture(id); } catch { /* wskaźnik już zniknął */ } };
const release = (code: string) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code }));

// Czy pokazać sterowanie dotykiem: urządzenie z palcem zamiast myszy albo ?touch w adresie
export const wantsTouch = (): boolean =>
  new URLSearchParams(location.search).has('touch') || matchMedia('(pointer: coarse)').matches;

export function setupTouch(root: HTMLElement): void {
  root.hidden = false;
  document.body.classList.add('touch');

  // ===== Pełny ekran =====
  // Przeglądarka pozwala na pełny ekran tylko po geście gracza, więc włączamy go przy dotknięciu
  // (także po wyjściu z niego). Potem próbujemy zablokować orientację poziomą — działa nie wszędzie.
  // iPhone nie ma pełnego ekranu dla stron; tam pomaga „Dodaj do ekranu początkowego”.
  const el = document.documentElement;
  window.addEventListener('pointerup', () => {
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
      .catch(() => { /* brak zgody albo brak obsługi — gramy bez pełnego ekranu */ });
  });

  // ===== Gałka: kierunek → klawisze WASD (po skosie dwa naraz) =====
  const stick = qs(root, '.stick'), knob = qs(stick, '.knob');
  let stickId: number | null = null;
  const held = new Set<string>();
  const setDir = (dx: number, dy: number) => {
    const want = new Set<string>();
    if (dx > 0.38) want.add('KeyD');
    if (dx < -0.38) want.add('KeyA');
    if (dy < -0.5) want.add('KeyW');      // w pionie trzeba wyraźniej, żeby bieg w bok nie wchodził na schody
    if (dy > 0.5) want.add('KeyS');
    for (const c of held) if (!want.has(c)) { held.delete(c); release(c); }
    for (const c of want) if (!held.has(c)) { held.add(c); press(c); }
  };
  const moveStick = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
    setDir(len < 0.25 ? 0 : dx, len < 0.25 ? 0 : dy);
  };
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    knob.style.transform = '';
    setDir(0, 0);
  };
  stick.addEventListener('pointerdown', e => {
    e.preventDefault();
    stickId = e.pointerId;
    capture(stick, e.pointerId);
    moveStick(e);
  });
  stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);

  // ===== Przyciski: przytrzymanie = wciśnięty klawisz =====
  for (const btn of root.querySelectorAll<HTMLElement>('[data-key]')) {
    const code = btn.dataset.key ?? '';
    let down = false;
    const up = () => { if (!down) return; down = false; btn.classList.remove('on'); release(code); };
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      capture(btn, e.pointerId);
      down = true; btn.classList.add('on'); press(code);
    });
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    // Przycisk może zniknąć pod palcem (np. otworzyła się rozmowa) — wtedy też go puszczamy
    btn.addEventListener('lostpointercapture', up);
    // Bez tego po puszczeniu palca przeglądarka „klika” to, co pojawiło się pod nim (np. opcję rozmowy)
    btn.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  }
}
