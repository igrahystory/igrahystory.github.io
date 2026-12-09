import { describe, expect, it } from 'vitest';
import paintings from '../src/data/paintings.json';
import links from '../src/data/links.json';

const chapters = import.meta.glob('../src/data/texts/*.json', { eager: true, import: 'default' }) as Record<string, { id: string; paragraphs: { id: string; text: string }[] }>;
const previouslyUnlinked = ['p01', 'p02', 'p03', 'p06', 'p09', 'p11', 'p12', 'p14', 'p15', 'p26', 'p41', 'p47', 'p50'];

describe('тексты для картин без источника', () => {
  it('каждая ранее пустая картина теперь связана с публичным дословным фрагментом', () => {
    for (const paintingId of previouslyUnlinked) {
      const link = links.find((item) => item.paintingId === paintingId);
      expect(link, `${paintingId}: запись связи`).toBeDefined();
      expect(link?.paragraphId, `${paintingId}: абзац`).toBeTruthy();
      expect(link?.quote, `${paintingId}: цитата`).toBeTruthy();
      expect(link?.quote.length, `${paintingId}: цитата ≤200 символов`).toBeLessThanOrEqual(200);
      const chapter = Object.values(chapters).find((candidate) => candidate.id === link?.chapterId);
      const paragraph = chapter?.paragraphs.find((item) => item.id === link?.paragraphId);
      expect(paragraph, `${paintingId}: публичный абзац`).toBeDefined();
      expect(paragraph?.text.includes(link?.quote ?? ''), `${paintingId}: точная цитата`).toBe(true);
      expect(paintings.some((painting) => painting.id === paintingId)).toBe(true);
      if (link?.confidence === 'low') expect(link.reason).toMatch(/контекст|не подтверждает|не описывает|не подтверждена/u);
    }
  });
});
