import { describe, expect, it } from 'vitest';
import { clueCaption } from '../src/tasks/crossword';

describe('подписи к картинкам кроссворда', () => {
  it('показывает полное название картины в кроссворде с именами', () => {
    expect(clueCaption({ artistShort: 'Лебедев', title: 'Иван Грозный в застолье' }, false))
      .toBe('Иван Грозный в застолье');
  });

  it('оставляет фамилию художника подсказкой в кроссворде авторов', () => {
    expect(clueCaption({ artistShort: 'Лебедев', title: 'Иван Грозный в застолье' }, true))
      .toBe('Автор — Лебедев');
  });
});
