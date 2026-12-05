// Spójność danych gry: przedmioty, przepisy, sklep, postacie i lista zmian.
import { describe, expect, it } from 'vitest';
import { ITEMS, RECIPES, SHOP, type ItemId } from '../src/shared/items';
import { NPCS, CHARACTER_TYPES, LOOKS } from '../src/shared/characters';
import { CHANGELOG } from '../src/shared/changelog';
import { AREAS } from '../src/topdown/world';

const ELLIPSIS = /^\s*(\.\.\.|…)/;

describe('przedmioty i przepisy', () => {
  it('przepisy używają tylko istniejących przedmiotów i dodatnich ilości', () => {
    for (const r of RECIPES) {
      expect(ITEMS).toHaveProperty(r.out);
      for (const [id, n] of Object.entries(r.needs)) {
        expect(ITEMS).toHaveProperty(id);
        expect(n).toBeGreaterThan(0);
      }
    }
  });
  it('sklep sprzedaje istniejące przedmioty za dodatnią cenę', () => {
    for (const o of [...SHOP.buy, ...SHOP.sell]) {
      expect(ITEMS).toHaveProperty(o.item);
      expect(o.price).toBeGreaterThan(0);
    }
  });
  it('każdy przedmiot ma nazwę, ikonę i opis', () => {
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      const it = ITEMS[id];
      expect(it.name, id).not.toBe('');
      expect(it.icon, id).not.toBe('');
      expect(it.desc, id).not.toBe('');
    }
  });
});

describe('postacie', () => {
  it('każda postać ma swój wygląd', () => {
    for (const id of Object.keys(NPCS)) expect(LOOKS, id).toHaveProperty(id);
    for (const type of Object.keys(CHARACTER_TYPES)) expect(LOOKS, type).toHaveProperty(type);
    expect(LOOKS).toHaveProperty('player');
    expect(LOOKS).toHaveProperty('frog');
  });
  it('każda postać chodzi po istniejącym obszarze i ma co powiedzieć', () => {
    for (const [type, t] of Object.entries(CHARACTER_TYPES)) {
      expect(AREAS, type).toHaveProperty(t.home);
      expect(t.lines.length, type).toBeGreaterThan(0);
      expect(t.speed, type).toBeGreaterThan(0);
    }
  });
  it('żadna kwestia nie zaczyna się od wielokropka', () => {
    for (const t of Object.values(CHARACTER_TYPES)) {
      for (const line of [t.first ?? '', ...t.lines]) expect(line).not.toMatch(ELLIPSIS);
    }
  });
  it('Kurt Cobain zawsze z imienia i nazwiska', () => {
    for (const t of Object.values(CHARACTER_TYPES)) {
      for (const line of [t.first ?? '', ...t.lines]) expect(line).not.toMatch(/Kurt(?!a? Cobain|em Cobainem|owi Cobainowi)/);
    }
  });
});

describe('lista zmian', () => {
  it('każdy wpis ma datę, tytuł i co najmniej jedną rzecz do sprawdzenia', () => {
    expect(CHANGELOG.length).toBeGreaterThan(0);
    for (const e of CHANGELOG) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
      expect(e.title).not.toBe('');
      expect(e.items.length).toBeGreaterThan(0);
    }
  });
  it('najnowszy wpis jest na górze', () => {
    const dates = CHANGELOG.map(e => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});
