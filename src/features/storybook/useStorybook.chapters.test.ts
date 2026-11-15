import {beforeEach,expect,it,vi} from 'vitest';
import type {Episode} from '@/shared/seasonalEpisodes';
const mocks=vi.hoisted(()=>({from:vi.fn(),select:vi.fn(),eq:vi.fn(),is:vi.fn(),or:vi.fn(),not:vi.fn(),order:vi.fn(),limit:vi.fn(),abortSignal:vi.fn(),maybeSingle:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:mocks.from}}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:null})}));
import {loadAdjacentChapter,loadLastReadableChapter} from './useStorybook';
const book={id:'00000000-0000-0000-0000-000000000061',window_end:'2026-11-03T19:00:00+00:00',status:'ready'} as Episode;
beforeEach(()=>{
 vi.clearAllMocks();
 for(const key of ['from','select','eq','is','or','not','order','limit','abortSignal'] as const)mocks[key].mockReturnValue(mocks);
 mocks.maybeSingle.mockResolvedValue({data:null,error:null});
});
it.each(['previous','next'] as const)('loads the %s chapter from the full owner-scoped library with stable timestamp ties',async direction=>{
 const row={...book,id:'neighbor'};
 mocks.maybeSingle.mockResolvedValue({data:row,error:null});
 expect(await loadAdjacentChapter(book,direction)).toBe(row);
 expect(mocks.from).toHaveBeenCalledWith('cosmiq_episodes');
 expect(mocks.eq).toHaveBeenCalledWith('status','ready');
 expect(mocks.is).toHaveBeenCalledWith('superseded_by',null);
 const op=direction==='previous'?'lt':'gt';
 expect(mocks.or).toHaveBeenCalledWith(`window_end.${op}."${book.window_end}",and(window_end.eq."${book.window_end}",id.${op}."${book.id}")`);
 expect(mocks.order.mock.calls).toEqual([['window_end',{ascending:direction==='next'}],['id',{ascending:direction==='next'}]]);
 expect(mocks.limit).toHaveBeenCalledWith(1);
 // No loaded shelf IDs or arc restriction: older pages and previous arcs remain reachable.
 expect(mocks.eq).toHaveBeenCalledTimes(1);
});
it('returns no neighbor at a library boundary',async()=>{expect(await loadAdjacentChapter(book,'next')).toBeNull();});
it('propagates access failures instead of reporting the end of the story',async()=>{
 mocks.maybeSingle.mockResolvedValue({data:null,error:new Error('offline')});
 await expect(loadAdjacentChapter(book,'previous')).rejects.toThrow('offline');
});
it.each([{...book,superseded_by:'replacement'},{...book,status:'error'}])('does not navigate from an archived or unpublished chapter %#',async source=>{
 expect(await loadAdjacentChapter(source as Episode,'previous')).toBeNull();expect(mocks.from).not.toHaveBeenCalled();
});

it('finds a readable chapter beyond the current shelf without changing any chapter',async()=>{
 mocks.maybeSingle.mockResolvedValue({data:book,error:null});
 expect(await loadLastReadableChapter('reader')).toBe(book);
 expect(mocks.eq.mock.calls).toEqual([['user_id','reader'],['status','ready']]);
 expect(mocks.is).toHaveBeenCalledWith('superseded_by',null);
 expect(mocks.not).toHaveBeenCalledWith('pages->0','is',null);
 expect(mocks.order.mock.calls).toEqual([['window_end',{ascending:false}],['id',{ascending:false}]]);
 expect(mocks.limit).toHaveBeenCalledWith(1);
});
