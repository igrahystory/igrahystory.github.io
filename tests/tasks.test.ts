import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeWord } from '../src/tasks/shared';
import { cleanFillWord } from '../src/tasks/fill-words';
import { GameStore } from '../src/engine/state';
import { taskApi } from '../src/engine/tasks';

describe('модули заданий',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('считает е и ё, регистр и крайние пробелы равными',()=>expect(normalizeWord('  ХОРОВОДЁМ  ')).toBe('хороводем'));
  it('передаёт ошибки и использованную подсказку в расчёт награды',async()=>{
    const store=new GameStore();const api=taskApi('memo','memo',store,async(id)=>{store.addHint(id);return 'записка';});
    api.attempt(false);api.attempt(false);expect(await api.useHint(1)).toBe('записка');api.attempt(true);api.solve();
    expect(store.state.solvedTasks.memo.points).toBe(55);
  });
  it('не расходует буквы на случайные пробелы и не режет ввод без лимита',()=>{
    expect(cleanFillWord('хо ро вод',7)).toBe('хоровод');
    expect(cleanFillWord('  окружил ',7)).toBe('окружил');
    expect(cleanFillWord('  оченьдлинноеслово ')).toBe('оченьдлинноеслово');
  });
  it('сохраняет открытые слова и списывает по пять очков за каждое один раз',()=>{
    const store=new GameStore();const api=taskApi('fill-words-repnin','fill-words-repnin',store,async()=>null);
    api.revealWord('3');api.revealWord('3');api.revealWord('8');
    expect(api.revealedWords()).toEqual(['3','8']);api.attempt(true);api.solve();
    expect(store.state.solvedTasks['fill-words-repnin'].points).toBe(90);
  });
  it('сохраняет и восстанавливает черновик задания в локальном хранилище',()=>{
    const storage=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value)});
    const store=new GameStore();const api=taskApi('fill-words-repnin','fill-words-repnin',store,async()=>null);
    api.saveDraft({answers:['хоровод','окружил']});
    const reopened=taskApi('fill-words-repnin','fill-words-repnin',store,async()=>null);
    expect(reopened.loadDraft({answers:[]})).toEqual({answers:['хоровод','окружил']});
  });
});
