import { describe, expect, it } from 'vitest';
import { CONNECT_PAIRS, CONNECT_PEOPLE, isCorrectConnection } from '../src/tasks/connect-pairs';

describe('связи портретов', () => {
  it('сопоставляет три пары из редакционного задания независимо от порядка', () => {
    for (const [a, b] of CONNECT_PAIRS) {
      expect(isCorrectConnection(a, b)).toBe(true);
      expect(isCorrectConnection(b, a)).toBe(true);
    }
  });

  it('отклоняет посторонние сочетания', () => {
    expect(isCorrectConnection('mussorgsky', 'lermontov')).toBe(false);
  });

  it('сопоставляет каждому портрету верный файл изображения', () => {
    const byId = new Map(CONNECT_PEOPLE.map(person => [person.id, person.image]));
    expect(byId.get('tchaikovsky')).toBe('s17_1.webp');
    expect(byId.get('mussorgsky')).toBe('s17_2.webp');
    expect(byId.get('rubinstein')).toBe('s17_3.webp');
    expect(byId.get('lazhechnikov')).toBe('s17_4.webp');
    expect(byId.get('pushkin')).toBe('s17_5.webp');
    expect(byId.get('lermontov')).toBe('s17_6.webp');
  });
});
