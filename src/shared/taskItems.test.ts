import { describe, expect, it } from 'vitest';
import { groupTaskItems, recentTaskItems } from './taskItems';
import { buildManualCampaign, manualReviewItems, type ManualCampaignDraft } from '../features/epics/manualCampaign';
import { prioritizedEpisodeFacts } from './episodeSpecialEvents';
import { growthAwardItems, summarizeGrowth } from '../features/storybook/growthEvidence';
const quest = {id:'root',task_text:'Practice',epic_id:'campaign',scheduled_time:'08:00:00',is_recurring:true};
describe('cross-date task items',()=>{
  it('groups by lineage, preserving one-offs, different campaigns and exceptions',()=>{
    const child = {...quest,is_recurring:false,parent_template_id:'root',id:'child'};
    const rows = [quest,child,{...child,id:'edit',recurrence_override:true},{...child,id:'notes',notes:'Different exercise'},
      {...child,id:'time',scheduled_time:'09:00:00'}, {...child,id:'other-campaign',epic_id:'other'},
      {...quest,id:'new-template'}, {...quest,id:'one-off',is_recurring:false}, {...child,id:'habit',habit_source_id:'root'}];
    expect(groupTaskItems([...rows,child]).map(g=>g.map(t=>t.id))).toEqual([['root','child'],['edit'],['notes'],['time'],['other-campaign'],['new-template'],['one-off'],['habit']]);
  });
  it('treats clock formatting as unchanged, but keeps different reminders separate',()=>{
    const base={...quest,scheduled_time:'08:00',reminder_enabled:true,reminder_minutes_before:10};
    const child={...base,id:'another-date',parent_template_id:quest.id,scheduled_time:'08:00:00'};
    expect(groupTaskItems([base,child,{...child,id:'later-alert',reminder_minutes_before:5}]).map(g=>g.length)).toEqual([2,1]);
  });
  it('reviews a manual repeat once, preserves each date, and separates an adjusted date and an independently duplicated task',()=>{
    const task={id:'series',title:'Practice',time:'08:00',minutes:20,date:'2026-11-01',repeat:'daily' as const,repeatUntil:'2026-11-03',notes:''};
    const draft:ManualCampaignDraft={id:'c',title:'Campaign',description:'',startDate:task.date,endDate:task.repeatUntil,tasks:[task,{...task,id:'separate',repeat:'none'}]};
    const {tasks}=buildManualCampaign(draft);
    expect(tasks.map(t=>t.date)).toEqual(['2026-11-01','2026-11-02','2026-11-03','2026-11-01']);
    expect(manualReviewItems(tasks).map(g=>g.length)).toEqual([3,1]);
    tasks[1].time='09:00';
    expect(manualReviewItems(tasks).map(g=>g.length)).toEqual([2,1,1]);
  });
  it('fills search results past a page of repeats',async()=>{
    const rows=[...Array.from({length:42},(_,i)=>({...quest,id:String(i),parent_template_id:'root'})),{...quest,id:'other',is_recurring:false}];
    const found=await recentTaskItems(async(offset,size)=>rows.slice(offset,offset+size),2);
    expect(found.map(row=>row.id)).toEqual(['0','other']);
  });
  it('counts a campaign ritual once without losing either day’s points or label',()=>{
    const quests=['a','b'].map(id=>({id,task_text:'Practice',habit_source_id:'habit',epic_id:'c',completed_at:'2026-11-03'}));
    const events=quests.map(q=>({id:q.id,attribute:'wisdom',source_key:'reward:'+q.id,source_event:'habit_complete',created_at:q.completed_at,amount_awarded:3}));
    const growth=summarizeGrowth(events,quests);
    expect(growth.items).toHaveLength(1);expect(growth.recurring).toBe(1);expect(growth.quests).toHaveLength(2);
    expect(growth.totals.wisdom).toBe(6);
    expect(growthAwardItems('wisdom',growth.events,growth.quests)).toEqual([{id:'a',title:'Practice',points:6}]);
  });
  it('groups Episode evidence before the 60-item limit and retains original receipts and nonseries facts',()=>{
    const facts=Array.from({length:70},(_,i)=>({kind:'quest' as const,id:'q'+i,title:'Practice',completed_at:'2026-11-01',task_item_key:'series'}));
    const newer={...facts[0],id:'latest',completed_at:'2026-11-02'};
    const other={...newer,id:'other',task_item_key:undefined};
    expect(prioritizedEpisodeFacts([...facts,newer,other])).toEqual([{...newer,occurrences:71},other]);
    expect(facts[0]).not.toHaveProperty('occurrences');
  });
});
