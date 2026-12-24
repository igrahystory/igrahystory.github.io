import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

test('портреты соединяются попарно линиями и показывают все шесть изданий', async ({ page }) => {
  await mkdir('tools/shots/connect-pairs', { recursive: true });
  await page.goto('/dev.html?dev=1&task=connect-pairs');
  await expect(page.locator('.connect-book-covers img')).toHaveCount(6);
  await expect(page.locator('[data-person="tchaikovsky"] img')).toHaveAttribute('src', /s17_1\.webp$/);
  await expect(page.locator('[data-person="rubinstein"] img')).toHaveAttribute('src', /s17_3\.webp$/);
  await expect(page.locator('[data-person="lazhechnikov"] img')).toHaveAttribute('src', /s17_4\.webp$/);
  await expect(page.locator('[data-person="lermontov"] img')).toHaveAttribute('src', /s17_6\.webp$/);
  await page.locator('.connect-book-covers').scrollIntoViewIfNeeded();
  await page.locator('.connect-book-covers').screenshot({ path: 'tools/shots/connect-pairs/covers.png' });
  await page.locator('.connect-pairs').scrollIntoViewIfNeeded();
  for (const [composer, writer] of [['rubinstein', 'lermontov'], ['mussorgsky', 'pushkin'], ['tchaikovsky', 'lazhechnikov']]) {
    await page.locator(`[data-person="${composer}"]`).click();
    await page.locator(`[data-person="${writer}"]`).click();
  }
  await page.locator('.connect-pairs').screenshot({ path: 'tools/shots/connect-pairs/overlay.png' });
  await expect(page.locator('.connect-lines line')).toHaveCount(3);
  await expect(page.locator('.task-result-seal')).toBeVisible();
});
