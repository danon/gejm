import { afterEach, describe, expect, it, vi } from 'vitest';
import { esc, pick, byId, qs } from '../src/shared/util';

describe('esc', () => {
  it('zamienia znaki specjalne HTML na encje', () => {
    expect(esc('<b>"Tom & Jerry"</b>')).toBe('&lt;b&gt;&quot;Tom &amp; Jerry&quot;&lt;/b&gt;');
  });
  it('zamienia na tekst wartości, które nie są tekstem', () => {
    expect(esc(42)).toBe('42');
    expect(esc(null)).toBe('null');
  });
});

describe('pick', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('wybiera element według losowania', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(pick(['a', 'b', 'c'])).toBe('a');
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    expect(pick(['a', 'b', 'c'])).toBe('c');
  });
});

describe('byId / qs', () => {
  it('zwracają element albo rzucają błąd, gdy go nie ma', () => {
    document.body.innerHTML = '<div id="x"><span class="y">hej</span></div>';
    expect(byId('x').id).toBe('x');
    expect(qs(document, '#x .y').textContent).toBe('hej');
    expect(() => byId('brak')).toThrow();
    expect(() => qs(document, '.brak')).toThrow();
  });
});
