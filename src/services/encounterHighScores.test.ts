import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MiniGameResult } from '@/types/astralEncounters';
import { cachedGameScores, fetchGameScores, gameScore, pendingGameScores, queueGameScore, syncGameScores, type GameScoreRun } from './encounterHighScores';
const { rpc } = vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc}}));
const run:GameScoreRun={id:'run-1',encounterId:'enc-1',game:'galactic_match',difficulty:'easy',score:250,accuracy:90};
const row={rank:1,player_label:'Traveler ABC',score:250,accuracy:90,is_you:true};
describe('Cosmiq game scores',()=>{
 beforeEach(()=>{localStorage.clear();rpc.mockReset();rpc.mockResolvedValue({data:null,error:null});});
 it('uses earned points and crystals, never Starfall’s elapsed clock',()=>{
  const result={highScoreValue:45,gameStats:{score:800,itemsCollected:13}} as MiniGameResult;
  expect(gameScore('starfall_dodge',result)).toBe(13);
  expect(gameScore('galactic_match',result)).toBe(800);
  expect(gameScore('energy_beam',{highScoreValue:19} as MiniGameResult)).toBe(19);
  expect(gameScore('starfall_dodge',{highScoreValue:45} as MiniGameResult)).toBe(0);
  expect(gameScore('orb_match',{gameStats:{score:NaN}} as MiniGameResult)).toBe(0);
 });
 it('keeps pending runs per account and deduplicates retry receipts',()=>{
  queueGameScore('a',run);queueGameScore('a',run);
  expect(pendingGameScores('a')).toEqual([run]);expect(pendingGameScores('b')).toEqual([]);
  expect(queueGameScore('a',{...run,score:-1})).toBe(false);
 });
 it('keeps failed submissions for retry and removes only accepted receipts',async()=>{
  queueGameScore('a',run);rpc.mockResolvedValueOnce({data:null,error:{message:'offline'}});
  await expect(syncGameScores('a',run)).rejects.toThrow('offline');expect(pendingGameScores('a')).toEqual([run]);
  await syncGameScores('a',run);expect(pendingGameScores('a')).toEqual([]);
  expect(rpc).toHaveBeenLastCalledWith('submit_cosmiq_game_score',expect.objectContaining({p_run_id:'run-1',p_score:250}));
 });
 it('saves the current run first then recovers older offline runs',async()=>{
  queueGameScore('a',{...run,id:'old'});queueGameScore('a',run);
  const {recovery}=await syncGameScores('a',run);expect(await recovery).toBe(true);
  expect(rpc.mock.calls.map(call=>call[1].p_run_id)).toEqual(['run-1','old']);expect(pendingGameScores('a')).toEqual([]);
 });
 it('fetches and caches each board independently by account, game and difficulty',async()=>{
  rpc.mockResolvedValue({data:[row],error:null});
  await fetchGameScores('a','galactic_match','easy','everyone');
  expect(rpc).toHaveBeenLastCalledWith('get_cosmiq_game_top_ten',{p_game:'galactic_match',p_difficulty:'easy'});
  expect(cachedGameScores('a','galactic_match','easy','everyone')).toEqual([row]);
  for(const [user,game,difficulty,board] of [['b','galactic_match','easy','everyone'],['a','energy_beam','easy','everyone'],['a','galactic_match','hard','everyone'],['a','galactic_match','easy','personal']] as const){expect(cachedGameScores(user,game,difficulty,board)).toEqual([]);}
  await fetchGameScores('a','galactic_match','easy','personal');expect(rpc.mock.calls.at(-1)?.[0]).toBe('get_cosmiq_personal_top_ten');
 });
 it.each(['word_rush','word_connect','number_merge'] as const)('queues, submits, and reads both boards for %s',async game=>{
  const current={...run,game,score:320};
  expect(queueGameScore('a',current)).toBe(true);
  await syncGameScores('a',current);
  expect(pendingGameScores('a')).toEqual([]);
  expect(rpc).toHaveBeenCalledWith('submit_cosmiq_game_score',expect.objectContaining({p_game:game,p_score:320}));
  rpc.mockResolvedValue({data:[row],error:null});
  for(const board of ['personal','everyone'] as const){await fetchGameScores('a',game,'easy',board);expect(cachedGameScores('a',game,'easy',board)).toEqual([row]);}
 });
 it('handles unavailable or corrupt local storage without claiming a saved run',()=>{
  localStorage.setItem('cosmiq:game-scores:a','broken');expect(pendingGameScores('a')).toEqual([]);
  const storage=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('full');});
  expect(queueGameScore('a',run)).toBe(false);storage.mockRestore();
 });
});
