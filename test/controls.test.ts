// Podpowiedzi sterowania: na telefonie zamiast klawiszy pokazujemy przyciski z ekranu.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { controls, hints, actionMark } from '../src/shared/controls';
import { newGame, choose, advance, dialogText, optionLabels, toastTexts } from './helpers';

afterEach(() => { controls.touch = false; vi.restoreAllMocks(); });

describe('podpowiedzi klawiszy', () => {
  it('z klawiaturą tekst zostaje bez zmian', () => {
    expect(hints('Połóż jedno na drugim [C].', false)).toBe('Połóż jedno na drugim [C].');
  });
  it('na telefonie klawisze zamieniają się na przyciski z ekranu', () => {
    expect(hints('Połóż jedno na drugim [C] i zanieś.', true)).toBe('Połóż jedno na drugim (🔨 Rzemiosło) i zanieś.');
    expect(hints('Dwa gówna [C — rzemiosło].', true)).toBe('Dwa gówna (🔨 Rzemiosło).');
    expect(hints('Przeczytaj ją [M].', true)).toBe('Przeczytaj ją (🗺️ Mapa).');
    expect(hints('Można się bujać [klik / F].', true)).toBe('Można się bujać (➰ Hak).');
    expect(hints('[E] porozmawiaj', true)).toBe('✋ porozmawiaj');
  });
  it('na telefonie nie ma „[C/Esc] zamknij” — jest przycisk ✕', () => {
    expect(hints('<p class="hint">„On żyje.” [M/Esc] zamknij</p>', true)).toBe('<p class="hint">„On żyje.”</p>');
    expect(hints('<p class="hint">[Esc] zamknij</p>', true)).toBe('<p class="hint"></p>');
  });
  it('znak nad postacią: E z klawiaturą, ✋ na telefonie', () => {
    expect(actionMark('E')).toBe('E');
    controls.touch = true;
    expect(actionMark('E')).toBe('✋');
  });
});

describe('gra na telefonie', () => {
  it('żaden tekst z rozmów, zadań i komunikatów nie pokazuje klawiszy', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    controls.touch = true;
    const { game } = newGame();
    game.S.rumor = true;
    game.talkTo({ kind: 'npc', id: 'foliarz' });
    for (const label of ['No dobra.', 'Mówią', 'Doda', 'Jaki problem?', 'To co ty mu dasz?', 'Gówno z gównem?']) choose(label);
    advance();
    expect(dialogText()).toContain('(🔨 Rzemiosło)');
    choose('Dobra.');
    game.updateHud();
    game.pickUp('lina');
    game.openQuests();
    const quests = document.getElementById('modal')!.textContent;
    expect(quests).toContain('Prezent urodzinowy');
    game.closeModal();
    game.openCrafting();
    const screen = [quests, document.getElementById('modal')!.textContent, ...toastTexts(), ...optionLabels()].join('\n');
    expect(screen).not.toMatch(/\[[A-Z]/);
  });
});

describe('dymki na telefonie', () => {
  it('najwyżej dwa naraz i po kilku sekundach znika także ostatni', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    try {
      controls.touch = true;
      const { game } = newGame();
      game.log('Pierwszy.'); game.log('Drugi.'); game.log('Trzeci.');
      expect(toastTexts()).toEqual(['Drugi.', 'Trzeci.']);
      vi.advanceTimersByTime(7000);
      expect(toastTexts()).toEqual([]);
    } finally { vi.useRealTimers(); }
  });
});
