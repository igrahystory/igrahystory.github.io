import { expect,test } from '@playwright/test';
test.use({deviceScaleFactor:2});
test('восемь пропусков Репнина принимают слова, монумент сверяется с первичными текстами',async({page})=>{
  await page.goto('/dev.html?dev=1&task=fill-words-repnin');await expect(page.locator('.poem-text p')).toHaveCount(46);await expect(page.locator('.fill-word')).toHaveCount(8);await page.screenshot({path:'tools/shots/tasks-a/fill-words-repnin.png'});
  for(const [index,answer] of ['хоровод','окружил','плясать','раб','день','встарь','час','пал'].entries()){const field=page.locator('.fill-word').nth(index);await field.fill(answer.toLocaleUpperCase('ru'));await field.press('Enter');await expect(field).toBeDisabled();}
  await expect(page.locator('.task-result-seal')).toContainText('Печать редакции поставлена');
  await page.goto('/dev.html?dev=1&task=fill-words-monument');await expect(page.locator('.fill-name-field input')).toHaveCount(3);await expect(page.locator('.monument-image')).toBeVisible();await expect(page.locator('.monument-panorama .monument-frame.is-target')).toHaveCount(3);await expect(page.locator('.monument-closeup .monument-frame.is-target')).toHaveCount(3);await expect(page.locator('.monument-source p')).toHaveCount(4);await expect(page.locator('.monument-source')).toContainText('преставилась');await page.screenshot({path:'tools/shots/tasks-a/fill-words-monument.png',fullPage:true});
  for(const [index,name] of ['Сильвестр','Анастасия','Адашев'].entries()){const field=page.locator('.fill-name-field input').nth(index);await field.fill(name);await field.press('Enter');await expect(field).toBeDisabled();}
  await expect(page.locator('.task-result-seal')).toContainText('Печать редакции поставлена');
});

test('пробелы не занимают место, записка открывает выбранное слово', async ({page}) => {
  await page.goto('/dev.html?dev=1&task=fill-words-repnin');
  const first=page.locator('.fill-word').first();
  await first.pressSequentially('хо ро вод');
  await expect(first).toHaveValue('хоровод');
  await first.press('Enter'); await expect(first).toBeDisabled();
  const hint=page.locator('.word-hint-button').first();
  await expect(hint).toHaveText('−5'); await hint.click();
  const second=page.locator('.fill-word').nth(1);
  await expect(second).toHaveValue('окружил'); await expect(second).toBeDisabled();
});
