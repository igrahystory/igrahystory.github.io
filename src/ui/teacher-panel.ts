import { createLeaderboard } from '../engine/leaderboard';
import { renderLeaderboard } from './leaderboard-view';

export function openTeacherPanel(root: HTMLElement, baseUrl: string, showDialog: (dialog: HTMLDialogElement) => void): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'content-dialog teacher-dialog';
  dialog.innerHTML = `
    <div class="dialog-head">
      <h2>Ведомость корреспондентов</h2>
      <button class="icon-button" type="button" aria-label="Закрыть">×</button>
    </div>
    <div class="dialog-body teacher-panel-body">
      <p class="teacher-panel-note">Все сохранённые результаты по убыванию очков.</p>
      <div class="teacher-board" aria-live="polite"><p role="status">Ведомость запрашивается из редакции…</p></div>
      <button class="secondary-button teacher-refresh" type="button">Обновить ведомость</button>
    </div>`;
  root.append(dialog);
  const board = dialog.querySelector<HTMLElement>('.teacher-board')!;
  const refresh = async () => {
    board.innerHTML = '<p role="status">Ведомость запрашивается из редакции…</p>';
    const result = await createLeaderboard({ baseUrl }).listAll();
    renderLeaderboard(board, result, true);
    if (result.source === 'local') {
      const note = document.createElement('p');
      note.className = 'teacher-local-note';
      note.textContent = 'Общий серверный список недоступен. Показаны только записи этого браузера.';
      board.append(note);
    }
  };
  dialog.querySelector('.icon-button')?.addEventListener('click', () => dialog.close());
  dialog.querySelector('.teacher-refresh')?.addEventListener('click', () => void refresh());
  dialog.addEventListener('close', () => {
    dialog.remove();
  }, { once: true });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  showDialog(dialog);
  void refresh();
}
