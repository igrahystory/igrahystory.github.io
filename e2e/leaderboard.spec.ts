import { expect, test } from '@playwright/test';

test('главная страница показывает локальную книгу рекордов при недоступном PHP', async ({ page }) => {
  await page.route('**/api/leaderboard.php', route => route.abort());
  await page.goto('/');
  await expect(page.locator('.start-records-table .leaderboard-source')).toHaveText('Локальный рекорд · хранится в этом браузере');
  await expect(page.locator('.start-records-table tbody')).toContainText('В книге пока нет записей.');
});

test('скрытое сочетание открывает преподавательскую ведомость всех серверных записей', async ({ page }) => {
  const records = Array.from({ length: 25 }, (_, index) => ({ name: `Корреспондент ${index + 1}`, score: 250 - index, date: '2026-12-10T00:00:00Z' }));
  await page.route('**/api/leaderboard.php**', async route => {
    const all = new URL(route.request().url()).searchParams.get('all') === '1';
    await route.fulfill({ json: { records: all ? records : records.slice(0, 20) } });
  });
  await page.goto('/');
  await page.keyboard.press('Control+Shift+L');
  const panel = page.locator('.teacher-dialog');
  await expect(panel).toBeVisible();
  await expect(panel.locator('tbody tr')).toHaveCount(25);
  await expect(panel).toContainText('Корреспондент 25');
  await expect(panel.locator('.leaderboard-source')).toHaveText('Общая книга рекордов');
});
