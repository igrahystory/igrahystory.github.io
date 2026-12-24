import type { TaskApi, TaskModule } from '../engine/tasks';
import { WORD_HINT_COST } from '../engine/scoring';
import { mountFrame, normalizeWord } from './shared';

type Paragraph = { id: string; text: string };
type Blank = { index: number; answer: string };
type Attempt = { attempt: (ok: boolean) => void };

type MonumentFrame = {
  kind: 'given' | 'target';
  label: string;
  targetIndex?: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

// Exact percentage coordinates from the Millennium of Russia frieze (Slide 10).
export const MONUMENT_FRAMES: readonly MonumentFrame[] = [
  { kind: 'given', label: 'Иван III', left: 0.76, top: 23.73, width: 4.31, height: 32.69 },
  { kind: 'target', label: '1', targetIndex: 0, left: 6.63, top: 16.66, width: 2.82, height: 26.27 },
  { kind: 'target', label: '2', targetIndex: 1, left: 9.59, top: 19.48, width: 3.37, height: 39.81 },
  { kind: 'target', label: '3', targetIndex: 2, left: 13.25, top: 16.60, width: 3.37, height: 39.81 },
  { kind: 'given', label: 'Гермоген', left: 16.90, top: 8.86, width: 4.93, height: 34.07 },
  { kind: 'given', label: 'Михаил', left: 22.69, top: 29.79, width: 4.93, height: 34.07 },
  { kind: 'given', label: 'Пётр I', left: 50.00, top: 1.85, width: 5.72, height: 34.07 },
];

// Limit the cleaned value when maxLength is given, rather than raw keystrokes: spaces must not consume a letter.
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

function buildMonumentFigure(
  imgSrc: string,
  cropWidthPercent: number | null,
  cropHeightPercent: number | null,
  onSelectTarget: (targetIndex: number) => void,
  targetFrames: Map<number, HTMLElement[]>,
): HTMLElement {
  const stage = document.createElement('div');
  stage.className = cropWidthPercent ? 'monument-stage monument-closeup' : 'monument-stage monument-panorama';
  const image = document.createElement('img');
  image.className = cropWidthPercent ? 'monument-closeup-image' : 'monument-image';
  image.alt = cropWidthPercent
    ? 'Крупный план левого участка рельефа памятника «Тысячелетие России» с отмеченными фигурами 1–3'
    : 'Рельеф памятника «Тысячелетие России» с рамками фигур';
  image.src = imgSrc;
  stage.append(image);

  const visibleFrames = cropWidthPercent
    ? MONUMENT_FRAMES.filter(item => item.left + item.width <= cropWidthPercent + 1)
    : MONUMENT_FRAMES;

  const wScale = cropWidthPercent ? 100 / cropWidthPercent : 1;
  const hScale = cropHeightPercent ? 100 / cropHeightPercent : 1;

  for (const frameItem of visibleFrames) {
    const box = document.createElement(frameItem.kind === 'target' ? 'button' : 'div');
    if (box instanceof HTMLButtonElement) box.type = 'button';
    box.className = `monument-frame is-${frameItem.kind}${frameItem.top < 10 ? ' is-tag-below' : ''}`;
    box.style.left = `${(frameItem.left * wScale).toFixed(2)}%`;
    box.style.top = `${(frameItem.top * hScale).toFixed(2)}%`;
    box.style.width = `${(frameItem.width * wScale).toFixed(2)}%`;
    box.style.height = `${(frameItem.height * hScale).toFixed(2)}%`;

    const tag = document.createElement('span');
    tag.className = 'monument-frame-tag';
    tag.textContent = frameItem.label;
    box.append(tag);

    if (frameItem.kind === 'target' && frameItem.targetIndex !== undefined) {
      const idx = frameItem.targetIndex;
      box.dataset.targetIndex = String(idx);
      box.setAttribute('aria-label', `Фигура ${idx + 1} на памятнике`);
      box.addEventListener('click', () => onSelectTarget(idx));
      const list = targetFrames.get(idx) ?? [];
      list.push(box);
      targetFrames.set(idx, list);
    }
    stage.append(box);
  }
  return stage;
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
        intro.textContent = 'На памятнике «Тысячелетие России» зелёными рамками отмечены правители и святители для ориентира, а красными рамками 1–3 — три деятеля эпохи Иоанна IV. Отрывки из «Истории» Н. М. Карамзина раскрывают их имена.';
        frame.body.append(intro);

        const imgSrc = `${import.meta.env.BASE_URL}${String(cfg.image ?? 'assets/tasks/s10_1.webp').replace(/^\//u, '')}`;
        const targetFrames = new Map<number, HTMLElement[]>();
        const inputs: HTMLInputElement[] = [];

        const focusTarget = (idx: number) => {
          const field = inputs[idx];
          if (field && !field.disabled) field.focus();
        };

        const gallery = document.createElement('div');
        gallery.className = 'monument-visuals';
        const panoramaCaption = document.createElement('p');
        panoramaCaption.className = 'monument-caption';
        panoramaCaption.textContent = 'Общий вид фриза памятника (от Ивана III к Петру I)';
        const panorama = buildMonumentFigure(imgSrc, null, null, focusTarget, targetFrames);

        const closeupCaption = document.createElement('p');
        closeupCaption.className = 'monument-caption';
        closeupCaption.textContent = 'Укрупнённый участок между Иваном III и патриархом Гермогеном: фигуры 1, 2 и 3';
        const closeup = buildMonumentFigure(imgSrc, 29, 85, focusTarget, targetFrames);

        gallery.append(panoramaCaption, panorama, closeupCaption, closeup);
        frame.body.append(gallery);

        const fields = document.createElement('div'); fields.className = 'fill-fields';
        const names = Array.isArray(cfg.names) ? cfg.names as string[] : ['Сильвестр', 'Анастасия', 'Адашев'];
        names.forEach((name, index) => {
          const label = document.createElement('label'); label.className = 'fill-name-field';
          const head = document.createElement('span');
          head.className = 'fill-name-head';
          head.innerHTML = `<em class="monument-badge">${index + 1}</em> Фигура ${index + 1} <small>(${name.length} букв)</small>`;
          const input = document.createElement('input');
          input.style.setProperty('--letter-count', String(name.length));
          input.setAttribute('aria-label', `Имя фигуры ${index + 1}, ${name.length} букв`);
          input.placeholder = '—';
          const setActive = (on: boolean) => {
            for (const box of targetFrames.get(index) ?? []) box.classList.toggle('is-active', on);
          };
          input.addEventListener('focus', () => setActive(true));
          input.addEventListener('blur', () => setActive(false));
          input.addEventListener('mouseenter', () => setActive(true));
          input.addEventListener('mouseleave', () => { if (document.activeElement !== input) setActive(false); });
          input.addEventListener('word:correct', () => {
            for (const box of targetFrames.get(index) ?? []) {
              box.classList.add('is-solved');
              const tag = box.querySelector('.monument-frame-tag');
              if (tag) tag.textContent = `${index + 1}. ${name}`;
            }
          });
          bindWordInput(input, name, task, api, '.fill-name-field input', name.length);
          inputs.push(input);
          label.append(head, input);
          fields.append(label);
        });
        frame.body.append(fields);

        const sources = Array.isArray(cfg.sourceParagraphs) ? cfg.sourceParagraphs as Paragraph[] : [];
        const source = document.createElement('details'); source.className = 'monument-source'; source.open = true;
        const summary = document.createElement('summary');
        summary.textContent = 'Отрывки из «Истории государства Российского» Н. М. Карамзина (том VIII)';
        source.append(summary);

        const sectionTitles: Record<string, string> = {
          't-karamzin-otryvki-pro-groznogo-1-001-0005': 'I. Пожар 1547 года и перемена в юном царе (том VIII, гл. III)',
          't-karamzin-istoriya-tom-viii-005-0076': 'II. Первая супруга Иоанна и «конец счастливых дней» (том VIII, гл. V)',
          't-karamzin-istoriya-tom-viii-005-0013': 'III. О советниках государя и начале разлада (том VIII, гл. V)',
        };
        sources.forEach(item => {
          const title = sectionTitles[item.id];
          if (title) {
            const heading = document.createElement('h3');
            heading.className = 'monument-source-heading';
            heading.textContent = title;
            source.append(heading);
          }
          const p = document.createElement('p');
          p.textContent = item.text;
          source.append(p);
        });
        frame.body.append(source);
        return;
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
