// Sposób sterowania. Na telefonie nie ma klawiatury, więc skróty klawiszowe w tekstach
// ([C], [M], [E] itd.) zamieniamy na przyciski, które gracz faktycznie widzi na ekranie.
export const controls = { touch: false };

const TOUCH_HINTS: [RegExp, string][] = [
  [/\s*\[(?:[A-Z]\/)?Esc\] zamknij/g, ''],          // „[C/Esc] zamknij” — na telefonie jest przycisk ✕
  [/\[C — rzemiosło\]|\[C\]/g, '(🔨 Rzemiosło)'],
  [/\[M\]/g, '(🗺️ Mapa)'],
  [/\[H\]/g, '(❓ Pomoc)'],
  [/\[klik \/ F\]/g, '(➰ Hak)'],
  [/\[E\]/g, '✋'],
  [/\s*\[(?:[A-Z]|Shift|Tab|Esc|Enter|Spacja)\]/g, ''],   // pozostałe klawisze: bez podpowiedzi
];

// Tekst dla gracza z podpowiedziami dopasowanymi do sterowania
export function hints(text: string, touch = controls.touch): string {
  return touch ? TOUCH_HINTS.reduce((t, [re, to]) => t.replace(re, to), text) : text;
}

// Przybliżenie świata: na telefonie plansza jest mała, więc pokazujemy mniej, ale z bliska
export const viewZoom = (): number => (controls.touch ? 1.5 : 1);

// Znak w dymku nad postacią / miejscem: klawisz albo przycisk dotykowy
export const actionMark = (key: string): string => (controls.touch ? ({ E: '✋', W: '⬆' } as Record<string, string>)[key] ?? key : key);
