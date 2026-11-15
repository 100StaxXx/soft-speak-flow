import { it,expect } from 'vitest';
import { guideQuestInsights,guideInsightNavigation } from './guideQuestInsights';
const date='2026-10-27';
const q=(id:string,patch:Record<string,unknown>={})=>({id,task_text:id,task_date:date,completed:false,scheduled_time:'08:00',estimated_duration:30,difficulty:'easy',...patch});
it('does not call two ordinary quests a heavy day',()=>expect(guideQuestInsights([q('one'),q('two',{scheduled_time:'10:00'})],date)).toEqual([]));
it('explains a long fixed commitment without telling the user to move it',()=>{
 const result=guideQuestInsights([q('Work',{flexibility:'fixed',estimated_duration:600}),q('Read',{scheduled_time:'19:00'})],date);
 expect(result).toHaveLength(1);expect(result[0].message).toContain('10 hours are reserved for fixed quests');
 expect(result[0].actionType).toBe('planner');
 expect(guideInsightNavigation(result[0]).state?.companionPlannerLaunchIntent).toMatchObject({selectedDate:date,target:'planner',message:expect.stringContaining('Keep my fixed quests')});
});
it('does not infer fatigue, mood or missed campaign deadlines',()=>{
 const result=guideQuestInsights([q('hard1',{scheduled_time:'14:00',difficulty:'hard'}),q('hard2',{scheduled_time:'16:00',difficulty:'hard'})],date);
 expect(result).toEqual([]);
});
it('reports actual overlaps and links to the affected quest',()=>{
 const result=guideQuestInsights([q('class',{estimated_duration:180,flexibility:'fixed'}),q('walk',{scheduled_time:'09:00'})],date);
 expect(result[0].title).toBe('Quests overlap');expect(guideInsightNavigation(result[0]).to).toBe('/journeys?taskId=class');
});
it('counts completion facts without claiming every quest is done',()=>{
 const result=guideQuestInsights([q('done',{completed:true}),q('tomorrow',{task_date:'2026-10-28'}),q('hidden',{excluded_from_planner_at:'2026-10-27'})],date);
 expect(result).toHaveLength(1);expect(result[0].title).toBe('Progress today');expect(result[0].message).toContain('1 quest checked off');expect(guideInsightNavigation(result[0]).to).toBe('/campaigns');
});
it('stops overlap/overload hints when the relevant quests are completed',()=>{
 expect(guideQuestInsights([q('work',{completed:true,estimated_duration:600}),q('walk',{completed:true})],date).map(x=>x.type)).toEqual(['encouragement']);
});
it('returns no fabricated advice for an empty local snapshot',()=>expect(guideQuestInsights([],date)).toEqual([]));
