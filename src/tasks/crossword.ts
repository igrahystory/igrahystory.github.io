import names from '../data/crossword-names.json';
import authors from '../data/crossword-authors.json';
import paintings from '../data/paintings.json';
import links from '../data/links.json';
import type { TaskModule } from '../engine/tasks';
import type { PaintingLink } from '../ui/types';
import { mountFrame, normalizeWord } from './shared';

export type CrosswordEntry = {
  answer: string;
  paintingId: string;
  row: number;
  col: number;
  direction: 'across' | 'down';
  revealed?: boolean;
};

type CrosswordData = {
  width: number;
  height: number;
  entries: CrosswordEntry[];
  grid: (string | null)[][];
};

export type NumberedEntry = CrosswordEntry & {
  index: number;
  number: number;
};

const NAME_CLUES: Record<string, string> = {
  p03: 'Прозвище царя Иоанна IV',
  p06: 'Казнённый родственник митрополита',
  p40: 'Любимец царя и глава опричного сыска',
  p08: 'Псковский юродивый, встретивший царя',
  p21: 'Опальный боярин в шутовском кафтане',
  p28: 'Московский святитель, обличивший царя',
};

export function numberCrosswordEntries(entries: readonly CrosswordEntry[]): {
  starts: Map<string, number>;
  ordered: NumberedEntry[];
} {
  const uniqueStarts = [...new Set(entries.map(entry => `${entry.row},${entry.col}`))]
    .map(key => {
      const [row, col] = key.split(',').map(Number);
      return { key, row, col };
    })
    .sort((a, b) => a.row - b.row || a.col - b.col);

  const starts = new Map<string, number>();
  uniqueStarts.forEach((cell, idx) => starts.set(cell.key, idx + 1));

  const ordered = entries
    .map((entry, index) => ({
      ...entry,
      index,
      number: starts.get(`${entry.row},${entry.col}`)!,
    }))
    .sort((a, b) => a.number - b.number || (a.direction === 'across' ? 0 : 1) - (b.direction === 'across' ? 0 : 1));

  return { starts, ordered };
}

export function directionLabel(direction: 'across' | 'down'): string {
  return direction === 'across' ? 'по горизонтали' : 'по вертикали';
}

export function clueCaption(
  painting: { id?: string; artistShort: string; title: string; year?: string },
  isAuthors: boolean,
): string {
  if (isAuthors) {
    return painting.year ? `${painting.title} (${painting.year})` : painting.title;
  }
  const hint = painting.id ? NAME_CLUES[painting.id] : undefined;
  return hint ?? (painting.year ? `Картина ${painting.artistShort}, ${painting.year}` : `Картина ${painting.artistShort}`);
}

export function createCrossword(): TaskModule {
  let boardObserver: ResizeObserver | undefined;
  let resizeBoard: (() => void) | undefined;

  return {
    mount(el, cfg, api) {
      const isAuthors = cfg.type === 'crossword-authors';
      const data = (isAuthors ? authors : names) as CrosswordData;
      const { starts, ordered } = numberCrosswordEntries(data.entries);
      const saveKey = `gallery-crossword:${String(cfg.id)}`;
      let savedLetters: string[][] = [];
      try {
        savedLetters = JSON.parse(localStorage.getItem(saveKey) ?? '[]') as string[][];
      } catch {
        savedLetters = [];
      }
      const completed = new Set<number>(data.entries.flatMap((entry, index) => (entry.revealed ? [index] : [])));

      mountFrame(el, cfg, api, ({ frame }) => {
        const intro = document.createElement('p');
        intro.className = 'crossword-intro';
        intro.textContent = isAuthors
          ? 'В клетках кроссворда зашифрованы фамилии художников — авторов представленных полотен выставки.'
          : 'В клетках кроссворда зашифрованы имена и прозвища исторических лиц, изображённых на полотнах (отрывки из книг открываются значком ▤).';
        frame.body.append(intro);

        const layout = document.createElement('div');
        layout.className = `crossword-layout${isAuthors ? ' crossword-authors-layout' : ''}`;
        const board = document.createElement('div');
        board.className = 'crossword-board';
        board.style.setProperty('--width', String(data.width));
        board.style.setProperty('--height', String(data.height));
        const clues = document.createElement('div');
        clues.className = 'crossword-clues';
        layout.append(board, clues);
        frame.body.append(layout);

        resizeBoard = () => {
          const width = layout.clientWidth || 900;
          const boardWidth = matchMedia('(max-width: 760px)').matches ? width : width * 0.52;
          const byWidth = (boardWidth - 10 - (data.width - 1) * 2) / data.width;
          const byHeight = (innerHeight * 0.52 - 10 - (data.height - 1) * 2) / data.height;
          const cellSize = Math.max(20, Math.min(36, Math.floor(Math.min(byWidth, byHeight))));
          board.style.setProperty('--cell-size', `${cellSize}px`);
        };
        resizeBoard();
        boardObserver = new ResizeObserver(() => resizeBoard?.());
        boardObserver.observe(layout);
        window.addEventListener('resize', resizeBoard);

        const cellInputs = new Map<string, HTMLInputElement>();
        const cellEntries = new Map<HTMLInputElement, number[]>();
        const entryFields: HTMLInputElement[][] = [];
        const clueCards = new Map<number, HTMLElement>();
        let activeEntry = ordered.find(item => !item.revealed)?.index ?? 0;

        data.grid.forEach((row, r) => row.forEach((letter, c) => {
          const key = `${r},${c}`;
          const cell = document.createElement('div');
          cell.className = 'crossword-square';
          cell.style.gridRow = String(r + 1);
          cell.style.gridColumn = String(c + 1);
          if (letter === null) {
            cell.classList.add('crossword-block');
            board.append(cell);
            return;
          }
          const input = document.createElement('input');
          input.className = 'crossword-cell';
          input.maxLength = 1;
          input.autocomplete = 'off';
          input.setAttribute('aria-label', `Буква, строка ${r + 1}, столбец ${c + 1}`);
          const startNumber = starts.get(key);
          if (startNumber) {
            const dirs = ordered
              .filter(entry => entry.number === startNumber)
              .map(entry => directionLabel(entry.direction))
              .join(' и ');
            input.setAttribute('aria-description', `Начало № ${startNumber} (${dirs})`);
          }
          input.value = savedLetters[r]?.[c] ?? '';
          cellInputs.set(key, input);
          cellEntries.set(input, []);
          cell.append(input);
          if (startNumber) {
            const marker = document.createElement('span');
            marker.className = 'crossword-start-number';
            marker.textContent = String(startNumber);
            marker.setAttribute('aria-hidden', 'true');
            cell.append(marker);
          }
          board.append(cell);
        }));

        data.entries.forEach((entry, index) => {
          const fields = Array.from({ length: entry.answer.length }, (_, step) =>
            cellInputs.get(`${entry.row + (entry.direction === 'down' ? step : 0)},${entry.col + (entry.direction === 'across' ? step : 0)}`)!,
          );
          entryFields.push(fields);
          fields.forEach(field => cellEntries.get(field)?.push(index));
          if (entry.revealed) {
            fields.forEach((field, step) => {
              field.value = entry.answer[step];
              field.classList.add('is-revealed');
              field.disabled = true;
            });
          } else if (fields.map(field => field.value).join('') && normalizeWord(fields.map(field => field.value).join('')) === normalizeWord(entry.answer)) {
            fields.forEach((field, step) => {
              field.value = entry.answer[step];
              field.disabled = true;
              field.classList.add('is-revealed');
            });
            completed.add(index);
          }
        });

        const highlightEntry = (index: number, on: boolean) => {
          entryFields[index]?.forEach(cell => cell.classList.toggle('is-clue-highlight', on));
        };

        for (const item of ordered) {
          const painting = paintings.find(p => p.id === item.paintingId)!;
          const dirText = directionLabel(item.direction);
          const dirArrow = item.direction === 'across' ? '→' : '↓';
          const clue = document.createElement('article');
          clue.className = `crossword-clue${completed.has(item.index) ? ' is-solved' : ''}`;
          clue.dataset.entryNumber = String(item.number);
          clue.dataset.direction = item.direction;
          clue.tabIndex = 0;
          clue.setAttribute('role', 'group');
          clue.setAttribute('aria-label', `№ ${item.number} ${dirText}, ${item.answer.length} букв`);

          const img = document.createElement('img');
          img.src = `${import.meta.env.BASE_URL}assets/paintings/${painting.medium ?? painting.thumbnail}`;
          img.alt = isAuthors ? `Фрагмент картины «${painting.title}»` : `Картина к слову № ${item.number} ${dirText}`;
          clue.append(img);

          if (!isAuthors) {
            const sourceLink = (links as PaintingLink[]).find(
              link => link.paintingId === painting.id && link.bookId && link.chapterId && link.paragraphId,
            );
            if (sourceLink) {
              const book = document.createElement('button');
              book.className = 'crossword-book';
              book.type = 'button';
              book.textContent = '▤';
              book.title = 'Открыть отрывок из книги-источника';
              book.setAttribute('aria-label', `Книга-источник к № ${item.number} ${dirText}`);
              book.addEventListener('click', () => window.dispatchEvent(new CustomEvent('gallery:source', { detail: sourceLink })));
              clue.append(book);
            }
          }

          const badge = document.createElement('span');
          badge.className = 'crossword-number';
          badge.textContent = `${item.number} ${dirArrow}`;
          badge.setAttribute('aria-hidden', 'true');
          clue.append(badge);

          const label = document.createElement('strong');
          label.className = 'crossword-clue-label';
          label.textContent = `№ ${item.number} ${dirText}`;
          clue.append(label);

          const caption = document.createElement('span');
          caption.className = 'crossword-painting-title';
          const text = clueCaption(painting, isAuthors);
          caption.textContent = text;
          caption.title = text;
          clue.append(caption);

          clue.addEventListener('mouseenter', () => highlightEntry(item.index, true));
          clue.addEventListener('mouseleave', () => highlightEntry(item.index, false));
          clue.addEventListener('focusin', () => highlightEntry(item.index, true));
          clue.addEventListener('focusout', () => highlightEntry(item.index, false));
          clue.addEventListener('click', event => {
            if ((event.target as HTMLElement).closest('button')) return;
            activeEntry = item.index;
            const target = entryFields[item.index].find(cell => !cell.disabled) ?? entryFields[item.index][0];
            target?.focus();
          });

          clueCards.set(item.index, clue);
          clues.append(clue);
        }

        const check = (index: number) => {
          if (completed.has(index)) return;
          const entry = data.entries[index];
          const fields = entryFields[index];
          if (fields.some(field => !field.value)) return;
          const value = fields.map(field => field.value).join('');
          if (normalizeWord(value) !== normalizeWord(entry.answer)) {
            api.attempt(false);
            fields.forEach(field => {
              field.classList.add('is-wrong');
              setTimeout(() => field.classList.remove('is-wrong'), 450);
            });
            return;
          }
          fields.forEach((field, pos) => {
            field.value = entry.answer[pos];
            field.disabled = true;
            field.classList.add('is-revealed');
          });
          completed.add(index);
          clueCards.get(index)?.classList.add('is-solved');
          if (completed.size === data.entries.length) frame.attempt(true);
        };

        const resolveActiveFor = (field: HTMLInputElement): number => {
          const owners = cellEntries.get(field) ?? [];
          if (owners.includes(activeEntry)) return activeEntry;
          const open = owners.find(idx => !completed.has(idx));
          activeEntry = open ?? owners[0] ?? 0;
          return activeEntry;
        };

        for (const [key, field] of cellInputs) {
          const [r, c] = key.split(',').map(Number);
          field.addEventListener('focus', () => {
            resolveActiveFor(field);
          });
          field.addEventListener('click', () => {
            const owners = cellEntries.get(field) ?? [];
            if (owners.length > 1 && document.activeElement === field) {
              const currentPos = owners.indexOf(activeEntry);
              if (currentPos >= 0) activeEntry = owners[(currentPos + 1) % owners.length];
            }
          });
          field.addEventListener('input', () => {
            field.value = field.value.slice(-1).toLocaleUpperCase('ru');
            const snapshot = Array.from({ length: data.height }, (_, rowIdx) =>
              Array.from({ length: data.width }, (_, colIdx) => cellInputs.get(`${rowIdx},${colIdx}`)?.value ?? ''),
            );
            try {
              localStorage.setItem(saveKey, JSON.stringify(snapshot));
            } catch {
              /* Storage may be unavailable. */
            }
            const ownerIndex = resolveActiveFor(field);
            const ownerFields = entryFields[ownerIndex];
            const pos = ownerFields.indexOf(field);
            if (field.value && pos >= 0) {
              const next = ownerFields.slice(pos + 1).find(cell => !cell.disabled);
              next?.focus();
            }
            for (const idx of cellEntries.get(field) ?? []) check(idx);
          });
          field.addEventListener('keydown', event => {
            const move = (dr: number, dc: number) => {
              const target = cellInputs.get(`${r + dr},${c + dc}`);
              if (target) {
                event.preventDefault();
                target.focus();
              }
            };
            if (event.key === 'ArrowLeft') move(0, -1);
            if (event.key === 'ArrowRight') move(0, 1);
            if (event.key === 'ArrowUp') move(-1, 0);
            if (event.key === 'ArrowDown') move(1, 0);
            if (event.key === 'Backspace' && !field.value) {
              const ownerIndex = resolveActiveFor(field);
              const ownerFields = entryFields[ownerIndex];
              const pos = ownerFields.indexOf(field);
              if (pos > 0) {
                const prev = [...ownerFields.slice(0, pos)].reverse().find(cell => !cell.disabled);
                prev?.focus();
              }
            }
            if (event.key === 'Enter') {
              for (const idx of cellEntries.get(field) ?? []) check(idx);
            }
          });
        }
      });
    },
    destroy() {
      boardObserver?.disconnect();
      boardObserver = undefined;
      if (resizeBoard) window.removeEventListener('resize', resizeBoard);
      resizeBoard = undefined;
    },
  };
}
