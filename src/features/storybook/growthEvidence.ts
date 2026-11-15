import {startOfDay,subDays,format} from 'date-fns';
export const STAT_KEYS=['vitality','wisdom','discipline','resolve','creativity','alignment'] as const;
export interface GrowthEvent {id:string;attribute:string;amount_awarded:number;source_event:string;source_key:string;created_at:string}
import { groupTaskItems, taskItemKey, isSeriesTask, type TaskItemRow } from '@/shared/taskItems';
export interface GrowthQuest extends TaskItemRow {id:string;task_text:string;completed_at:string;is_recurring?:boolean;parent_template_id?:string|null;epic_id?:string|null}
export const growthWindow=(now=new Date())=>({start:startOfDay(subDays(now,6)).toISOString(),end:now.toISOString(),label:`${format(subDays(now,6),'MMM d')}–${format(now,'MMM d')}`});
export function summarizeGrowth(events:GrowthEvent[],quests:GrowthQuest[]) {
 const awards=[...new Map(events.map(e=>[e.id,e])).values()];
 const completed=[...new Map(quests.map(q=>[q.id,q])).values()];
 const items = groupTaskItems(completed);
 return {totals:Object.fromEntries(STAT_KEYS.map(key=>[key,awards.filter(e=>e.attribute===key).reduce((sum,e)=>sum+Math.max(0,Number(e.amount_awarded)||0),0)])) as Record<typeof STAT_KEYS[number],number>,quests:completed,items,recurring:items.filter(([q])=>isSeriesTask(q)).length,events:awards};
}
const labels:Record<string,string>={habit_complete:'Recurring practice',planned_task_on_time:'Planned quest completed on time',morning_check_in:'Daily check-in',evening_reflection:'Evening reflection',health_task_complete:'Movement or health quest',creative_block_complete:'Creative practice',habit_complete_learning:'Learning practice',hard_task_complete:'A difficult quest',recovery_block_kept:'Recovery or rest',epic_progress_complete:'Campaign progress',relationship_maintenance_complete:'Connection or reflection',daily_chapter_reflection:'Chapter reflection',urge_resist:'An urge resisted',streak_milestone:'Practice milestone',bounce_back_day:'Returning to your practice'};
export function growthEventLabel(event:GrowthEvent,quests:GrowthQuest[]) {const quest=quests.find(q=>event.source_key.split(':').includes(q.id));return quest?.task_text||labels[event.source_event]||'Recorded activity';}

export function growthAwardItems(attribute: string, events: GrowthEvent[], quests: GrowthQuest[]) {
 const byId = new Map(quests.map(q=>[q.id,q]));
 const groups = new Map<string,{id:string;title:string;points:number}>();
 for (const event of events) {
   if (event.attribute !== attribute || event.amount_awarded <= 0) continue;
   const quest = event.source_key.split(':').map(id=>byId.get(id)).find(Boolean);
   const key = quest ? taskItemKey(quest) : 'award:'+event.id;
   const row = groups.get(key) ?? {id:event.id,title:quest?.task_text ?? growthEventLabel(event,[]),points:0};
   row.points += event.amount_awarded; groups.set(key,row);
 }
 return [...groups.values()];
}
