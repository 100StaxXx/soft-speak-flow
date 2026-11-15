import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readCompletionDrafts, saveCompletionDraft, removeCompletionDraft } from './encounterCompletionDrafts';
const draft={encounterId:'enc-1',accuracy:70,phasesCompleted:1,usedTiltControls:false,resisted:true};
describe('result recovery',()=>{
 beforeEach(()=>localStorage.clear());
 it('preserves one result per encounter and isolates accounts',()=>{
  expect(saveCompletionDraft('a',draft)).toBe(true); saveCompletionDraft('a',{...draft,accuracy:80});
  expect(readCompletionDrafts('a')).toEqual([{...draft,accuracy:80}]); expect(readCompletionDrafts('b')).toEqual([]);
  removeCompletionDraft('a','enc-1'); expect(readCompletionDrafts('a')).toEqual([]);
 });
 it('ignores corrupted or invalid stored results',()=>{
  localStorage.setItem('cosmiq:encounter-results:a','broken'); expect(readCompletionDrafts('a')).toEqual([]);
  localStorage.setItem('cosmiq:encounter-results:a',JSON.stringify([{...draft,accuracy:500},{...draft,resisted:'true'},draft]));
  expect(readCompletionDrafts('a')).toEqual([draft]);
 });
 it('reports storage failure so the UI does not claim the result is safe to close',()=>{
  const stub=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('full');});
  expect(saveCompletionDraft('a',draft)).toBe(false); stub.mockRestore();
 });
});
