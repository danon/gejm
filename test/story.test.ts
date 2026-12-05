// Fabuła: kolejność kwestii, sklep i całe główne zadanie od początku do końca.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextLine } from '../src/shared/story';
import { RECIPES } from '../src/shared/items';
import { newGame, choose, advance, dialogText, modalOpen, optionLabels, seenTexts, toastTexts } from './helpers';
import type { Game } from '../src/shared/game';

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  seenTexts.length = 0;
});
afterEach(() => { vi.restoreAllMocks(); });

const npc = (id: string) => ({ kind: 'npc', id } as const);
const creature = (type: string) => ({ kind: 'creature', type } as const);

describe('kolejność kwestii', () => {
  it('zaczyna od pierwszej, idzie po kolei i się zapętla', () => {
    const idx: Record<string, number> = {};
    const lines = ['a', 'b', 'c'];
    expect([1, 2, 3, 4, 5].map(() => nextLine(idx, 'x', lines))).toEqual(['a', 'b', 'c', 'a', 'b']);
  });
  it('każda postać ma własny licznik', () => {
    const idx: Record<string, number> = {};
    nextLine(idx, 'x', ['a', 'b']);
    expect(nextLine(idx, 'y', ['a', 'b'])).toBe('a');
  });
  it('po nowym starcie gry postacie mówią to samo w tej samej kolejności', () => {
    const say = (game: Game) => [1, 2, 3].map(() => { game.talkTo(npc('capten')); const t = dialogText(); game.closeModal(); return t; });
    const first = say(newGame().game);
    expect(say(newGame().game)).toEqual(first);
    expect(new Set(first).size).toBe(3);
  });
  it('zwykła postać zaczyna od swojej pierwszej kwestii', () => {
    const { game } = newGame();
    game.talkTo(creature('gejmer'));
    expect(toastTexts().at(-1)).toMatch(/grafika jest słaba/i);
  });
});

describe('Żabka', () => {
  it('kupno odejmuje złoto i daje towar', () => {
    const { game } = newGame();
    game.talkTo(npc('zabka'));
    choose('Kup: Małpka');
    expect(game.has('malpka')).toBe(true);
    expect(game.S.gold).toBe(0);
    expect(dialogText()).toContain('Jesteś biedakiem');
  });
  it('bez pieniędzy nic nie sprzeda', () => {
    const { game } = newGame();
    game.talkTo(npc('zabka'));
    choose('Kup: Łopata');
    expect(game.has('lopata')).toBe(false);
    expect(game.S.gold).toBe(50);
    expect(dialogText()).toContain('Za darmo to w kościele');
  });
  it('nie kupi gówna z gównem', () => {
    const { game } = newGame();
    game.addItem('gzg');
    game.talkTo(npc('zabka'));
    choose('Sprzedaj: Gówno z gównem');
    expect(game.has('gzg')).toBe(true);
  });
});

describe('babka Halina', () => {
  it('o alternatywce mówi na dwie strony', () => {
    const { game } = newGame();
    game.talkTo(npc('halina'));
    expect(dialogText()).toBe('Ta czarna od Nowaków znowu siedzi na ławce w samograjach.');
    advance();
    expect(dialogText()).toBe('Całymi dniami słucha tej szatańskiej muzyki.');
  });
});

describe('alternatywka', () => {
  it('„Nic, nic.” od razu kończy rozmowę', () => {
    const { game } = newGame();
    game.talkTo(npc('alternatywka'));
    choose('Nic, nic.');
    expect(modalOpen()).toBe(false);
  });
});

describe('główne zadanie „Pogłoska”', () => {
  it('da się przejść od początku do końca', () => {
    const { game, world } = newGame();
    const { S } = game;
    const quest = () => game.questTexts()[0];
    expect(quest().title).toBe('Pogłoska');

    // Alternatywka chce linę za pogłoskę
    game.talkTo(npc('alternatywka'));
    choose('Co tu robisz?');
    choose('To możemy się całować');
    expect(S.altRope).toBe(true);
    expect(optionLabels()).not.toContain('Daj linę');   // bez liny nie ma czego dać
    choose('Zobaczę');
    game.pickUp('lina', 'lina');
    game.talkTo(npc('alternatywka'));
    choose('Daj linę');
    expect(S.rumor).toBe(true);
    expect(game.has('lina')).toBe(false);
    choose('Co za scam');
    choose('Żal.');
    expect(modalOpen()).toBe(false);

    // Foliarz wie o mapie, ale chce prezent dla kolegi z pracy
    game.talkTo(npc('foliarz'));
    choose('No dobra.');
    expect(dialogText()).toBe('Czego?');
    choose('Mówią, że wiesz coś o mapie');
    choose('Doda');
    choose('Jaki problem?');
    choose('To co ty mu dasz?');
    choose('Gówno z gównem?');
    choose('Dobra.');
    expect(S.quests).toEqual({ main: 1, prezent: 1 });
    expect(game.questTexts().map(q => q.title)).toContain('Prezent urodzinowy');

    game.pickUp('gowno', 'gowno1');
    game.pickUp('gowno', 'gowno2');
    game.craft(RECIPES.findIndex(r => r.out === 'gzg'));
    game.closeModal();
    game.talkTo(npc('foliarz'));
    choose('Oddaj gówno z gównem');
    expect(S.quests.prezent).toBe(2);
    expect(S.quests.main).toBe(2);
    choose('Dzięki!');

    // Kopanie pod Starym Dębem
    expect(game.canDig()).toBe(true);
    game.dig();
    expect(game.has('mapa1')).toBe(false);   // bez łopaty się nie da
    game.addItem('lopata');
    game.dig();
    expect(game.has('mapa1')).toBe(true);
    expect(game.canDig()).toBe(false);
    choose('Ktoś tu był przede mną.');
    expect(S.quests.main).toBe(3);

    // Menel oddaje drugą połowę za małpkę
    game.talkTo(creature('menel'));
    expect(S.menelAsked).toBe(true);
    choose('Zobaczymy.');
    game.talkTo(npc('zabka'));
    choose('Kup: Małpka');
    choose('Do widzenia');
    game.talkTo(creature('menel'));
    choose('Daj mu małpkę');
    expect(game.has('mapa')).toBe(true);
    // Najpierw menel oddaje połowę, dopiero potem połówki pasują
    const toasts = toastTexts();
    expect(toasts.findIndex(t => t.includes('Menel oddaje'))).toBeLessThan(toasts.findIndex(t => t.includes('Połówki pasują')));
    choose('Dzięki.');

    // Mapa odsłania drogę do Kurta Cobaina
    game.openMap();
    expect(world.revealPath).toHaveBeenCalled();
    expect(S.quests.main).toBe(4);
    game.closeModal();

    // Kurt Cobain chce swojego mopsa
    game.talkTo(npc('kurt'));
    choose('Kurt Cobain?!');
    expect(S.kurtKnown).toBe(true);
    choose('Smells Like Teen Spirit');
    choose('Dalej');
    choose('Przyprowadzę.');
    expect(S.quests.main).toBe(5);

    game.talkTo(creature('mops'));
    expect(S.mopsFollowing).toBe(true);
    game.talkTo(npc('kurt'));
    choose('Nie ma sprawy.');
    expect(S.mopsWithKurt).toBe(true);
    expect(S.mopsFollowing).toBe(false);
    choose('Umowa.');
    expect(S.quests.main).toBe(6);
    expect(quest().done).toBe(true);
    expect(document.querySelector('#modal .ending')).not.toBeNull();

    // Teksty widziane po drodze trzymają się zasad pisania
    for (const t of seenTexts) expect(t).not.toMatch(/^\s*(\.\.\.|…)/);
  });

  it('różdżka bylejakości dodaje kwestię Kurta Cobaina na koniec', () => {
    const { game } = newGame();
    game.S.quests.main = 5;
    game.S.mopsFollowing = true;
    game.addItem('rozdzka');
    game.talkTo(npc('kurt'));
    choose('Nie ma sprawy.');
    expect(dialogText()).toContain('różdżka bylejakości');
    choose('Dzięki?');
    choose('Umowa.');
    expect(game.S.quests.main).toBe(6);
  });
});
