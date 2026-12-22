import type { TaskApi, TaskModule } from '../engine/tasks';
import { WORD_HINT_COST } from '../engine/scoring';
import { mountFrame, normalizeWord } from './shared';

type Paragraph = { id: string; text: string };
type Blank = { index: number; answer: string };
type Attempt = { attempt: (ok: boolean) => void };

// Limit the cleaned value when maxLength is given, rather than the raw keystrokes: spaces must not consume a letter.
export function cleanFillWord(value: string, length?: number): string {
  const chars = Array.from(value.replace(/\s/gu, ''));
  return (length === undefined ? chars : chars.slice(0, length)).join('');
}

function bindWordInput(input: HTMLInputElement, answer: string, task: Attempt, api: Pick<TaskApi, 'attempt'>, selector: string, maxLength?: number): () => void {
  input.autocomplete = 'off';
  input.addEventListener('input', () => {
    const position = input.selectionStart ?? input.value.length;
    const before = cleanFillWord(input.value.slice(0, position), maxLength);
    const cleaned = cleanFillWord(input.value, maxLength);
    if (input.value !== cleaned) {
      input.value = cleaned;
      input.setSelectionRange(before.length, before.length);
    }
  });
  const verify = (countWrong = true) => {
    if (input.disabled || !input.value.trim()) return;
    if (normalizeWord(input.value) !== normalizeWord(answer)) {
      if (countWrong) api.attempt(false);
      input.classList.add('is-wrong');
      window.setTimeout(() => input.classList.remove('is-wrong'), 350);
      return;
    }
    input.value = answer;
    input.disabled = true;
    input.classList.add('is-correct');
    input.dispatchEvent(new Event('word:correct'));
    if ([...input.closest('.task-content')!.querySelectorAll<HTMLInputElement>(selector)].every(field => field.disabled)) task.attempt(true);
  };
  input.addEventListener('change', () => verify(input.value.length >= answer.length));
  input.addEventListener('task:restore', () => verify(false));
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); verify(); } });
  return () => { input.value = answer; verify(false); input.dispatchEvent(new Event('input', { bubbles: true })); };
}

export function createFillWords(): TaskModule {
  return { mount(el, cfg, api) {
    const paragraphs = Array.isArray(cfg.paragraphs) ? cfg.paragraphs as Paragraph[] : [];
    const blanks = Array.isArray(cfg.blanks) ? cfg.blanks as Blank[] : [];
    const task: Attempt = { attempt: () => undefined };
    mountFrame(el, cfg, api, ({ frame }) => {
      task.attempt = frame.attempt.bind(frame);
      if (cfg.type === 'fill-words-monument') {
        const intro = document.createElement('p'); intro.className = 'monument-intro';
        intro.textContent = 'На памятном рельефе собраны деятели эпохи Иоанна. Два отрывка Карамзина связывают названных в них людей с тремя полями.'; frame.body.append(intro);
        const image = document.createElement('img'); image.className = 'monument-image'; image.alt = 'Памятник «Тысячелетие России»';
        image.src = `${import.meta.env.BASE_URL}${String(cfg.image ?? 'assets/tasks/s10_1.webp').replace(/^\//u, '')}`; frame.body.append(image);
        const sources = Array.isArray(cfg.sourceParagraphs) ? cfg.sourceParagraphs as Paragraph[] : [];
        const source = document.createElement('details'); source.className = 'monument-source'; source.open = true;
        const summary = document.createElement('summary'); summary.textContent = 'Два фрагмента Карамзина'; source.append(summary);
        sources.forEach(item => { const p = document.createElement('p'); p.textContent = item.text; source.append(p); }); frame.body.append(source);
        const fields = document.createElement('div'); fields.className = 'fill-fields';
        const names = Array.isArray(cfg.names) ? cfg.names as string[] : ['Сильвестр', 'Анастасия', 'Адашев'];
        names.forEach((name, index) => {
          const label = document.createElement('label'); label.className = 'fill-name-field'; label.textContent = `Фигура ${index + 1}`;
          const input = document.createElement('input'); input.style.setProperty('--letter-count', String(name.length));
          input.setAttribute('aria-label', `Имя фигуры ${index + 1}, ${name.length} букв`); input.placeholder = '—';
          bindWordInput(input, name, task, api, '.fill-name-field input', name.length); label.append(input); fields.append(label);
        });
        frame.body.append(fields); return;
      }
      const title = document.createElement('p'); title.className = 'task-status'; title.textContent = 'Князь Михайло Репнин'; frame.body.append(title);
      const source = document.createElement('button'); source.type = 'button'; source.className = 'secondary-button poem-source';
      source.textContent = 'Лист со стихотворением лежит в зале'; source.addEventListener('click', () => window.dispatchEvent(new CustomEvent('gallery:document', { detail: { id: 'repnin-poem' } }))); frame.body.append(source);
      const note = document.createElement('p'); note.className = 'word-hint-note';
      note.textContent = `У каждого пропуска есть записка: открытие одного слова стоит ${WORD_HINT_COST} очков.`; frame.body.append(note);
      const text = document.createElement('div'); text.className = 'poem-text';
      const words = new Map(blanks.map(blank => [blank.index, blank.answer]));
      const restoreHints: Array<() => void> = [];
      paragraphs.forEach((paragraph, index) => {
        const line = document.createElement('p'); line.dataset.paragraphId = paragraph.id;
        const answer = words.get(index);
        if (answer) {
          const parts = paragraph.text.split(new RegExp(`(${answer})`, 'iu'));
          let added = false;
          parts.forEach(part => {
            if (!added && normalizeWord(part) === normalizeWord(answer)) {
              added = true;
              const input = document.createElement('input'); input.className = 'fill-word'; input.size = answer.length;
              input.setAttribute('aria-label', `Пропуск ${index + 1}`);
              const reveal = bindWordInput(input, answer, task, api, '.fill-word');
              const button = document.createElement('button'); button.type = 'button'; button.className = 'word-hint-button';
              const wordId = String(index);
              button.textContent = `−${WORD_HINT_COST}`; button.title = `Открыть слово · −${WORD_HINT_COST} очков`;
              button.setAttribute('aria-label', `Открыть слово в пропуске ${index + 1} за ${WORD_HINT_COST} очков`);
              const open = () => { reveal(); button.remove(); };
              button.addEventListener('click', () => { api.revealWord(wordId); open(); });
              input.addEventListener('word:correct', () => button.remove());
              line.append(input, button);
              if (api.revealedWords().includes(wordId)) restoreHints.push(open);
            } else line.append(document.createTextNode(part));
          });
        } else line.textContent = paragraph.text;
        text.append(line);
      });
      frame.body.append(text);
      restoreHints.forEach(open => open());
    });
  }, destroy() {} };
}
