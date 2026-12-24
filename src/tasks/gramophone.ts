import audioData from '../data/audio.json';
import linesData from '../data/libretto-lines.json';
import type { TaskModule } from '../engine/tasks';
import type { PaintingLink } from '../ui/types';
import { mountFrame } from './shared';

type RecordInfo = { file: string; opera: string; title: string; composer: string; durationSec: number };
type Lyric = { opera: string; line: string; paragraphId: string; bookId: string; chapterId: string; confidence: string };
type SourceParagraph = { id: string; text: string };

type LiterarySourceMeta = {
  opera: string;
  author: string;
  work: string;
  scene: string;
  bookId: string;
  chapterId: string;
  paragraphIds: string[];
};

const LITERARY_SOURCES: readonly LiterarySourceMeta[] = [
  {
    opera: 'Борис Годунов',
    author: 'А. С. Пушкин',
    work: '«Борис Годунов»',
    scene: 'Келья в Чудовом монастыре и корчма на литовской границе',
    bookId: 'pushkin-boris-godunov',
    chapterId: 'pushkin-boris-godunov-007',
    paragraphIds: [
      't-pushkin-boris-godunov-004-0008',
      't-pushkin-boris-godunov-007-0006',
      't-pushkin-boris-godunov-007-0013',
    ],
  },
  {
    opera: 'Опричник',
    author: 'И. И. Лажечников',
    work: '«Опричник»',
    scene: 'Действие IV, явление I · Терем князя Жемчужного, девичник',
    bookId: 'lazhechnikov-oprichnik',
    chapterId: 'lazhechnikov-oprichnik-031',
    paragraphIds: [
      't-lazhechnikov-oprichnik-031-0001',
      't-lazhechnikov-oprichnik-031-0002',
      't-lazhechnikov-oprichnik-031-0018',
      't-lazhechnikov-oprichnik-031-0019',
      't-lazhechnikov-oprichnik-031-0020',
      't-lazhechnikov-oprichnik-031-0022',
      't-lazhechnikov-oprichnik-031-0023',
    ],
  },
  {
    opera: 'Купец Калашников',
    author: 'М. Ю. Лермонтов',
    work: '«Песня про царя Ивана Васильевича, молодого опричника и удалого купца Калашникова»',
    scene: 'Часть II · Встреча с царским опричником Кирибеевичем',
    bookId: 'lermontov-kupets-kalashnikov-vyrezka',
    chapterId: 'lermontov-kupets-kalashnikov-vyrezka-002',
    paragraphIds: [
      't-lermontov-kupets-kalashnikov-vyrezka-002-0092',
      't-lermontov-kupets-kalashnikov-vyrezka-002-0094',
      't-lermontov-kupets-kalashnikov-vyrezka-002-0095',
      't-lermontov-kupets-kalashnikov-vyrezka-002-0101',
      't-lermontov-kupets-kalashnikov-vyrezka-002-0102',
      't-lermontov-kupets-kalashnikov-vyrezka-002-0105',
    ],
  },
];

const ROMAN = ['I', 'II', 'III'];

export function createGramophone(): TaskModule {
  let active: HTMLAudioElement | null = null;
  const players: HTMLAudioElement[] = [];

  return {
    mount(el, cfg, api) {
      active = null;
      players.length = 0;
      let chosen: string | null = null;
      const saved = api.loadDraft<{ solved?: string[] }>({});
      const solved = new Set<string>(
        (saved.solved ?? []).filter(file => (audioData as RecordInfo[]).some(record => record.file === file)),
      );

      mountFrame(el, cfg, api, ({ frame }) => {
        const records = (audioData as RecordInfo[]).filter(item =>
          Array.isArray(cfg.audioFiles) ? (cfg.audioFiles as string[]).includes(item.file) : true,
        );
        const lyrics = linesData as Lyric[];
        const sourceParagraphs = new Map<string, string>(
          (Array.isArray(cfg.sourceParagraphs) ? (cfg.sourceParagraphs as SourceParagraph[]) : [])
            .map(item => [item.id, item.text]),
        );

        const layout = document.createElement('div');
        layout.className = 'gramophone-layout';
        const discRack = document.createElement('div');
        discRack.className = 'gramophone-discs';
        discRack.setAttribute('aria-label', 'Пластинки без подписей');
        const envelopes = document.createElement('div');
        envelopes.className = 'gramophone-envelopes';

        const instruction = document.createElement('p');
        instruction.className = 'gramophone-instruction';
        instruction.textContent =
          'Три немаркированные пластинки соответствуют трём конвертам с названиями опер. При воспроизведении на полях появляются строки либретто, чтобы легче было разобрать поющийся текст, а внизу лежат исходные литературные произведения Пушкина, Лажечникова и Лермонтова.';

        const status = document.createElement('p');
        status.className = 'gramophone-status';
        status.setAttribute('aria-live', 'polite');
        status.textContent = 'Все три пластинки лежат у граммофона.';

        const subtitle = document.createElement('div');
        subtitle.className = 'gramophone-subtitles';
        subtitle.setAttribute('aria-live', 'polite');

        const source = document.createElement('div');
        source.className = 'gramophone-sources';

        const shuffled = [...records].sort(() => Math.random() - 0.5);

        const setSelected = (file: string, discIndex?: number) => {
          chosen = file;
          discRack
            .querySelectorAll<HTMLButtonElement>('.gramophone-disc')
            .forEach(d => d.classList.toggle('is-selected', d.dataset.file === file));
          subtitle.replaceChildren();
          const record = records.find(item => item.file === file);
          if (record) {
            const label = discIndex !== undefined ? `Пластинка ${ROMAN[discIndex] ?? discIndex + 1}` : 'Отмеченная пластинка';
            status.textContent = `${label} отмечена; её строки либретто появились на полях.`;
            const caption = document.createElement('h3');
            caption.textContent = `${label} · звучащий фрагмент либретто`;
            subtitle.append(caption);
            lyrics
              .filter(line => line.opera === record.opera)
              .forEach(item => {
                const p = document.createElement('p');
                p.textContent = item.line;
                subtitle.append(p);
              });
          }
        };

        const stopOthers = (keep?: HTMLAudioElement) => {
          for (const player of players) {
            if (player !== keep) {
              player.pause();
              const button = discRack.querySelector<HTMLButtonElement>(`[data-play="${CSS.escape(player.dataset.file ?? '')}"]`);
              if (button) button.textContent = '▶';
              const disc = discRack.querySelector(`[data-record="${CSS.escape(player.dataset.file ?? '')}"]`);
              disc?.classList.remove('is-spinning');
            }
          }
          if (active && active !== keep) active.pause();
          active = keep ?? null;
        };

        shuffled.forEach((record, index) => {
          const item = document.createElement('article');
          item.className = 'gramophone-record';
          const disc = document.createElement('button');
          disc.type = 'button';
          disc.className = 'gramophone-disc';
          disc.dataset.record = record.file;
          disc.dataset.file = record.file;
          disc.setAttribute('aria-label', `Пластинка ${index + 1}`);
          disc.textContent = ROMAN[index] ?? String(index + 1);
          if (solved.has(record.file)) {
            disc.disabled = true;
            disc.classList.add('is-housed');
          }
          disc.addEventListener('click', () => setSelected(record.file, index));
          disc.draggable = true;
          disc.addEventListener('dragstart', event => {
            setSelected(record.file, index);
            event.dataTransfer?.setData('text/plain', record.file);
          });

          const player = document.createElement('audio');
          player.preload = 'none';
          player.src = `${import.meta.env.BASE_URL}assets/audio/${record.file}`;
          player.dataset.file = record.file;
          players.push(player);
          player.addEventListener('error', () => {
            player.dataset.unavailable = 'true';
            if (chosen === record.file) setSelected(record.file, index);
          });

          const play = document.createElement('button');
          play.type = 'button';
          play.className = 'secondary-button gramophone-play';
          play.dataset.play = record.file;
          play.textContent = '▶';
          play.setAttribute('aria-label', `Воспроизведение записи ${index + 1}`);
          play.addEventListener('click', async () => {
            setSelected(record.file, index);
            if (active === player && !player.paused) {
              player.pause();
              active = null;
              disc.classList.remove('is-spinning');
              play.textContent = '▶';
              return;
            }
            stopOthers(player);
            try {
              await player.play();
              active = player;
              disc.classList.add('is-spinning');
              play.textContent = 'Ⅱ';
            } catch {
              player.dataset.unavailable = 'true';
              player.pause();
              active = null;
              disc.classList.remove('is-spinning');
              play.textContent = '▶';
              status.textContent = 'Записи сохранены в нотной тетради; строки либретто остались на полях.';
            }
          });
          player.addEventListener('ended', () => {
            if (active === player) stopOthers();
            disc.classList.remove('is-spinning');
            play.textContent = '▶';
          });
          item.append(disc, play, player);
          discRack.append(item);
        });

        LITERARY_SOURCES.forEach(meta => {
          const envelope = document.createElement('button');
          envelope.type = 'button';
          envelope.className = 'gramophone-envelope';
          envelope.innerHTML = `<strong>${meta.opera}</strong><small>${meta.author}</small>`;
          envelope.setAttribute('aria-label', `Конверт: ${meta.opera}`);
          if (records.some(record => record.opera === meta.opera && solved.has(record.file))) {
            envelope.classList.add('is-filled');
            envelope.disabled = true;
          }
          envelope.addEventListener('click', () => {
            if (!chosen) return;
            const record = records.find(item => item.file === chosen);
            if (record?.opera === meta.opera) {
              solved.add(record.file);
              api.saveDraft({ ...api.loadDraft<Record<string, unknown>>({}), solved: [...solved] });
              envelope.classList.add('is-filled');
              envelope.disabled = true;
              const disc = discRack.querySelector<HTMLButtonElement>(`[data-record="${CSS.escape(record.file)}"]`);
              disc?.classList.add('is-housed');
              if (disc) disc.disabled = true;
              disc?.classList.remove('is-spinning');
              if (active?.dataset.file === record.file) stopOthers();
              chosen = null;
              subtitle.replaceChildren();
              status.textContent = `Пластинка легла в конверт «${meta.opera}» (${record.composer}).`;
              if (solved.size === records.length) frame.attempt(true);
            } else {
              api.attempt(false);
              status.textContent = 'Конверт не совпал с услышанной сценой';
              envelope.classList.add('is-wrong');
              window.setTimeout(() => envelope.classList.remove('is-wrong'), 500);
            }
          });
          envelope.addEventListener('dragover', event => event.preventDefault());
          envelope.addEventListener('drop', event => {
            event.preventDefault();
            const file = event.dataTransfer?.getData('text/plain');
            if (file) {
              setSelected(file);
              envelope.click();
            }
          });
          envelopes.append(envelope);
        });

        const bookButton = document.createElement('button');
        bookButton.type = 'button';
        bookButton.className = 'secondary-button';
        bookButton.textContent = '▤ Литературные первоисточники';
        bookButton.setAttribute('aria-expanded', 'true');

        const book = document.createElement('div');
        book.className = 'gramophone-book';
        book.hidden = false;
        bookButton.addEventListener('click', () => {
          book.hidden = !book.hidden;
          bookButton.setAttribute('aria-expanded', String(!book.hidden));
        });

        for (const meta of LITERARY_SOURCES) {
          const section = document.createElement('section');
          section.className = 'gramophone-literary-card';
          const heading = document.createElement('h3');
          heading.textContent = `${meta.author} · ${meta.work}`;
          const scene = document.createElement('p');
          scene.className = 'gramophone-scene-meta';
          scene.textContent = meta.scene;
          section.append(heading, scene);

          const excerptBox = document.createElement('blockquote');
          excerptBox.className = 'gramophone-literary-excerpt';
          for (const pid of meta.paragraphIds) {
            const text = sourceParagraphs.get(pid);
            if (!text) continue;
            const p = document.createElement('p');
            p.textContent = text;
            excerptBox.append(p);
          }
          section.append(excerptBox);

          const openChapter = document.createElement('button');
          openChapter.type = 'button';
          openChapter.className = 'secondary-button gramophone-open-book';
          openChapter.textContent = 'Открыть главу целиком';
          const link: PaintingLink = {
            bookId: meta.bookId,
            chapterId: meta.chapterId,
            paragraphId: meta.paragraphIds[meta.paragraphIds.length - 1],
            quote: '',
            confidence: 'high',
            reason: `Литературный первоисточник к опере «${meta.opera}»`,
          };
          openChapter.addEventListener('click', () => window.dispatchEvent(new CustomEvent('gallery:source', { detail: link })));
          section.append(openChapter);
          book.append(section);
        }

        source.append(bookButton, book);
        layout.append(discRack, envelopes);
        frame.body.append(instruction, status, layout, subtitle, source);
      });
    },
    destroy() {
      active?.pause();
      players.forEach(player => {
        player.pause();
        player.removeAttribute('src');
        player.load();
      });
      players.length = 0;
    },
  };
}
