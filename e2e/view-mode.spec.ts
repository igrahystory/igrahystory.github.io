import { expect, test } from '@playwright/test';

test('режим просмотра открывает все залы и возвращает к обычному прогрессу', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#player-name').fill('Редактор');
  await page.getByRole('button', { name: 'Режим просмотра залов' }).click();
  await expect(page).toHaveURL(/mode=view/u);
  await expect(page.locator('.hud')).toBeVisible();

  await page.getByRole('button', { name: 'План галереи' }).click();
  const finalHall = page.locator('[data-hall-link="h11"]');
  await expect(finalHall).toHaveAttribute('aria-label', /открыт/u);
  await finalHall.click();
  await expect(page.locator('.hall-caption')).toContainText('Редакция');

  await page.getByRole('button', { name: 'Настройки журнала' }).click();
  await page.getByRole('button', { name: 'Обычное прохождение' }).click();
  await expect(page).not.toHaveURL(/mode=view/u);
  await expect(page.locator('.hall-caption')).toContainText('Вестибюль');
  await page.getByRole('button', { name: 'План галереи' }).click();
  await expect(page.locator('[data-hall-link="h11"]')).toHaveAttribute('aria-label', /заперт/u);
});
