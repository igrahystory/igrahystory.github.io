import { describe, expect, it } from 'vitest';
import paintings from '../src/data/paintings.json';

describe('полные каталожные подписи', () => {
  it.each([
    ['p35', 'Василий Пукирев', 'Митрополит Филипп отказывает в благословении Иоанну Грозному'],
    ['p43', 'Яков Турлыгин', 'Митрополит Филипп обличает Ивана Грозного'],
  ])('%s сохраняет художника и полное название в задании зала 2', (id, artist, title) => {
    const painting = paintings.find((entry) => entry.id === id);
    expect(painting).toBeDefined();
    expect(painting?.hallId).toBe('h02');
    expect(painting?.artist).toBe(artist);
    expect(painting?.title).toBe(title);
    expect(painting?.caption).toContain(artist);
    expect(painting?.caption).toContain(title);
    expect(painting?.caption).toBeTruthy();
  });
});
