import { beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ from: vi.fn(), query: {select:vi.fn(),eq:vi.fn(),lte:vi.fn(),order:vi.fn(),range:vi.fn(),abortSignal:vi.fn(),maybeSingle:vi.fn()} }));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:mock.from}}));
import { loadLevelRecap } from './levelRecap';
const ref={companionId:'c',idempotencyKey:'finish',startXp:100};
beforeEach(()=>{
 vi.resetAllMocks();
 mock.from.mockReturnValue(mock.query);
 for(const fn of Object.values(mock.query)) fn.mockReturnValue(mock.query);
 mock.query.maybeSingle.mockResolvedValue({data:{created_at:'2026-11-02'},error:null});
});
it('scopes both reads to the user and companion and uses the anchor cutoff',async()=>{
 const signal=new AbortController().signal;
 mock.query.abortSignal.mockReturnValueOnce(mock.query).mockResolvedValueOnce({data:[{id:'e',idempotency_key:'finish',event_type:'check_in',xp_earned:20,event_metadata:{xp_before:100,xp_after:120}}],error:null});
 await expect(loadLevelRecap('u',ref,signal)).resolves.toEqual({xp:20,stats:[{label:'Check-ins',value:1}]});
 expect(mock.query.eq.mock.calls.filter(call=>call[0]==='user_id')).toEqual([['user_id','u'],['user_id','u']]);
 expect(mock.query.eq.mock.calls.filter(call=>call[0]==='companion_id')).toEqual([['companion_id','c'],['companion_id','c']]);
 expect(mock.query.lte).toHaveBeenCalledWith('created_at','2026-11-02');
 expect(mock.query.abortSignal).toHaveBeenCalledWith(signal);
});
it('does not return partial totals when history is unavailable',async()=>{
 mock.query.abortSignal.mockReturnValueOnce(mock.query).mockResolvedValueOnce({data:[],error:null});
 await expect(loadLevelRecap('u',ref,new AbortController().signal)).rejects.toThrow('Recap unavailable');
});
it('stops when the anchor cannot be read',async()=>{
 mock.query.maybeSingle.mockResolvedValue({data:null,error:{message:'denied'}});
 await expect(loadLevelRecap('u',ref,new AbortController().signal)).rejects.toThrow('Recap unavailable');
 expect(mock.from).toHaveBeenCalledTimes(1);
});
