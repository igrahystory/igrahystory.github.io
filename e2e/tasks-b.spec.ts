import { expect, test } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const ids=['crossword-names','crossword-authors','split-names','drag-crown','drag-figure','combo-lock'];
test('шесть заданий из новой серии доступны в пробной полосе',async({page})=>{
 await mkdir('tools/shots/tasks-b',{recursive:true});
 const names=JSON.parse(await readFile('src/data/crossword-names.json','utf8')) as {entries:{answer:string;row:number;col:number;direction:'across'|'down'}[]};
 for(const id of ids){
  await page.goto(`/dev.html?dev=1&task=${id}`);
  const draftKey=`closed-exhibition-1898:task-draft:${id}`;
  await page.evaluate(key=>localStorage.removeItem(key),draftKey);
  await page.reload();
  const dialog=page.locator('.dev-task-dialog');await expect(dialog).toBeVisible();
  await expect(dialog.locator('.task-frame-head h2')).not.toBeEmpty();
  if(id.startsWith('crossword-')){
   await expect(dialog.locator('.crossword-cell').first()).toBeVisible();
   const data=JSON.parse(await readFile(`src/data/${id}.json`,'utf8')) as {width:number;height:number;entries:{answer:string;paintingId:string;row:number;col:number;direction:'across'|'down';revealed?:boolean}[]};
   await expect(dialog.locator('.crossword-clue')).toHaveCount(data.entries.length);
   const gridNumbers=await dialog.locator('.crossword-start-number').allTextContents();
   const clueNumbers=[...new Set(await dialog.locator('.crossword-clue').evaluateAll(els=>els.map(el=>(el as HTMLElement).dataset.entryNumber??'')))];
   expect(clueNumbers.sort()).toEqual([...new Set(gridNumbers)].sort());
   for(const clue of await dialog.locator('.crossword-clue').all()){
    const labelText=await clue.locator('.crossword-clue-label').textContent()??'';
    expect(labelText).toMatch(/№ \d+ по (горизонтали|вертикали)/);
    const captionText=(await clue.locator('.crossword-painting-title').textContent()??'').toLocaleLowerCase('ru').replaceAll('ё','е');
    const num=Number(await clue.getAttribute('data-entry-number'));
    const dir=await clue.getAttribute('data-direction');
    const uniqueStarts=[...new Set(data.entries.map(e=>`${e.row},${e.col}`))].map(k=>k.split(',').map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const [r,c]=uniqueStarts[num-1];
    const match=data.entries.find(e=>e.row===r&&e.col===c&&e.direction===dir)!;
    expect(captionText).not.toContain(match.answer.toLocaleLowerCase('ru').replaceAll('ё','е'));
   }
   const trackFits=await dialog.locator('.crossword-layout').evaluate(layout=>{const board=layout.querySelector('.crossword-board')!.getBoundingClientRect();const firstTrack=parseFloat(getComputedStyle(layout).gridTemplateColumns);return board.width<=firstTrack+1;});
   expect(trackFits).toBe(true);
  }
  if(id==='split-names'){
   await expect(dialog.locator('.split-name-card')).toHaveCount(3);
   await expect(dialog.locator('.split-name-card').nth(0)).toContainText('Островский');
   await expect(dialog.locator('.split-name-card').nth(1)).toContainText('Князь Репнин');
   await expect(dialog.locator('.split-name-card').nth(2)).toContainText('Сильвестр');
   const inputs=dialog.locator('.split-name-card input');await inputs.nth(1).fill('Толстой');await inputs.nth(1).press('Enter');await inputs.nth(2).fill('Карамзин');await inputs.nth(2).press('Enter');
   await expect(dialog.locator('.task-result-seal')).toBeVisible();
   await page.reload();await expect(dialog.locator('.split-name-card input').nth(1)).toBeDisabled();await expect(dialog.locator('.split-name-card h3').nth(2)).toHaveText('Карамзин');
  }
  if(id.startsWith('drag-')){
   await expect(dialog.locator('.icon-drop')).toHaveCount(id==='drag-crown'?1:2);
   await dialog.locator('.drag-token').click();
   const target=dialog.locator(id==='drag-crown'?'.icon-drop':'[data-painting-id="p19"]');await target.focus();await target.press('Enter');
   await expect(dialog.locator('.task-result-seal')).toBeVisible();
  }
  if(id==='combo-lock'){
   await dialog.getByRole('button',{name:'Следующее изображение, окно 2'}).click();
   await dialog.getByRole('button',{name:'Следующее изображение, окно 3'}).click();
   await dialog.getByRole('button',{name:'Следующее изображение, окно 3'}).click();
   await expect(dialog.locator('.combo-click')).toBeVisible();
   await expect(dialog.locator('.task-result-seal')).toBeVisible();
  }
  await page.screenshot({path:`tools/shots/tasks-b/${id}.png`});
  if(id==='crossword-names'){
   for(const entry of names.entries){
    for(let offset=0;offset<entry.answer.length;offset++){
     const row=entry.row+(entry.direction==='down'?offset:0),col=entry.col+(entry.direction==='across'?offset:0);
     const cell=dialog.locator(`[aria-label="Буква, строка ${row+1}, столбец ${col+1}"]`);
     if(!await cell.isDisabled())await cell.fill(entry.answer[offset]);
    }
   }
   await expect(dialog.locator('.task-result-seal')).toBeVisible();
  }
 }
});

test('подсказки залов 5–10 сначала показывают цену, затем открывают записку',async({page})=>{
 const hints=JSON.parse(await readFile('src/data/hints.json','utf8')) as {taskId:string;hints:{text:string}[]}[];
 for(const id of ['combo-lock','split-names','drag-crown','drag-figure','chess','gramophone','connect-pairs']){
  await page.goto(`/dev.html?dev=1&task=${id}`);
  const dialog=page.locator('.dev-task-dialog');await expect(dialog).toBeVisible();
  const lamp=dialog.locator('.task-hint-lamp');await lamp.click();
  await expect(dialog.locator('.task-hint-note')).toContainText(id==='chess'?'50%':'25%');
  await lamp.click();
  await expect(dialog.locator('.task-hint-note')).toHaveText(hints.find(item=>item.taskId===id)!.hints[0].text);
 }
});
