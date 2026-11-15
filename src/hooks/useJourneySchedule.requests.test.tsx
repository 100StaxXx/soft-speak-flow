import {act,renderHook} from '@testing-library/react';
import {beforeEach,it,expect,vi} from 'vitest';
import {useJourneySchedule} from './useJourneySchedule';
const m=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:m.invoke}}}));
const schedule={phases:[],milestones:[],rituals:[],weeklyHoursEstimate:1};
beforeEach(()=>{vi.clearAllMocks();m.invoke.mockResolvedValue({data:schedule,error:null});});
it('bounds both generation and adjustment requests and preserves starter scope',async()=>{
 const {result}=renderHook(()=>useJourneySchedule());
 await act(async()=>{await result.current.generateSchedule({starterPlan:true,goal:'Read more',deadline:'2026-11-28'});});
 await act(async()=>{await result.current.adjustSchedule({starterPlan:true,goal:'Read more',deadline:'2026-11-28',adjustmentRequest:'Less time',previousSchedule:{phases:[],milestones:[],rituals:[]}});});
 for(const call of m.invoke.mock.calls){expect(call[1].body.starterPlan).toBe(true);expect(call[1].signal).toBeInstanceOf(AbortSignal);}
});
it('retains the previous draft and leaves loading state after an adjustment timeout',async()=>{
 const {result}=renderHook(()=>useJourneySchedule());await act(async()=>{await result.current.generateSchedule({goal:'Read more',deadline:'2026-11-28'});});
 m.invoke.mockRejectedValue(new DOMException('Request timed out','TimeoutError'));
 await act(async()=>{expect(await result.current.adjustSchedule({goal:'Read more',deadline:'2026-11-28',adjustmentRequest:'Less time',previousSchedule:{phases:[],milestones:[],rituals:[]}})).toBeNull();});
 expect(result.current.schedule).toEqual(schedule);expect(result.current.isLoading).toBe(false);expect(result.current.error).toContain('timed out');
});

it("preserves approved milestones through refinement and draft restoration", async () => {
 const {result} = renderHook(() => useJourneySchedule());
 await act(async()=>{await result.current.generateSchedule({goal:"Cook",deadline:"2026-11-30"});});
 const target={id:"x",title:"Cook four meals",description:"",targetDate:"2026-11-20",phaseOrder:1,phaseName:"Practice",milestonePercent:100,isPostcardMilestone:false,rule:{doneWhen:"Four meals",sessionTarget:null,ritualIds:[]}};
 act(()=>result.current.setMilestones([target]));
 await act(async()=>{await result.current.adjustSchedule({goal:"Cook",deadline:"2026-11-30",adjustmentRequest:"Shorter sessions",previousSchedule:result.current.schedule!});});
 expect(result.current.schedule?.milestones).toEqual([target]);
 const saved=JSON.parse(JSON.stringify(result.current.schedule));
 act(()=>{result.current.reset();result.current.hydrateSchedule(saved);});
 expect(result.current.schedule?.milestones).toEqual([target]);
});
