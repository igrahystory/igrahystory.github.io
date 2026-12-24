import { describe, expect, it } from 'vitest';
import names from '../src/data/crossword-names.json';
import authors from '../src/data/crossword-authors.json';
import paintings from '../src/data/paintings.json';
import { clueCaption, numberCrosswordEntries, type CrosswordEntry } from '../src/tasks/crossword';
import { normalizeWord } from '../src/tasks/shared';

describe('подписи и нумерация кроссвордов', () => {
  it('не оставляет предзаполненных примеров и не раскрывает ответы в кроссворде имён', () => {
    for (const entry of names.entries as CrosswordEntry[]) {
      expect(entry.revealed).toBeFalsy();
      const painting = paintings.find(item => item.id === entry.paintingId)!;
      const caption = normalizeWord(clueCaption(painting, false));
      expect(caption).not.toContain(normalizeWord(entry.answer));
    }
  });

  it('не оставляет предзаполненных примеров и не раскрывает фамилию художника в кроссворде авторов', () => {
    for (const entry of authors.entries as CrosswordEntry[]) {
      expect(entry.revealed).toBeFalsy();
      const painting = paintings.find(item => item.id === entry.paintingId)!;
      const caption = normalizeWord(clueCaption(painting, true));
      expect(caption).not.toContain(normalizeWord(entry.answer));
      expect(caption).toContain(normalizeWord(painting.title));
    }
  });

  it('нумерует уникальные стартовые клетки без пропусков и различает горизонталь и вертикаль', () => {
    for (const data of [names, authors]) {
      const { starts, ordered } = numberCrosswordEntries(data.entries as CrosswordEntry[]);
      const gridNumbers = [...starts.values()].sort((a, b) => a - b);
      expect(gridNumbers).toEqual(Array.from({ length: starts.size }, (_, i) => i + 1));
      const clueNumbers = [...new Set(ordered.map(entry => entry.number))].sort((a, b) => a - b);
      expect(clueNumbers).toEqual(gridNumbers);
      const sharedCell = [...starts.entries()].find(([key]) =>
        ordered.filter(entry => `${entry.row},${entry.col}` === key).length === 2,
      );
      expect(sharedCell).toBeDefined();
      const pair = ordered.filter(entry => entry.number === sharedCell![1]);
      expect(pair.map(entry => entry.direction)).toEqual(['across', 'down']);
    }
  });
});
