import type { DailyTask } from '@/services/dailyTasksRemote';

export interface GuideQuestInsight {
  type:'warning'|'suggestion'|'encouragement'|'optimization';
  priority:'high'|'medium'|'low';
  title:string; message:string; actionLabel:string;
  actionType:'agenda'|'planner'|'journey'; date:string; relatedTaskIds?:string[];
}
type Quest = Pick<DailyTask,'id'|'task_text'|'task_date'|'completed'|'scheduled_time'|'estimated_duration'|'difficulty'> & Partial<Pick<DailyTask,'flexibility'|'excluded_from_planner_at'>>;
const duration=(q:Quest)=>Number.isFinite(q.estimated_duration) && q.estimated_duration!>0 ? q.estimated_duration! : 0;
const minutes=(q:Quest)=>{const [h,m]=(q.scheduled_time || '').split(':').map(Number);return h*60+m;};
const hours=(m:number)=>`${Number((m/60).toFixed(1))} hours`;

/** Factual hints from the same local-day quest rows as Agenda. No inferred mood, streak risk or campaign deadline. */
export function guideQuestInsights(quests:readonly Quest[],date:string):GuideQuestInsight[] {
  const today=[...new Map(quests.filter(q=>q.task_date===date && !q.excluded_from_planner_at).map(q=>[q.id,q])).values()];
  const pending=today.filter(q=>!q.completed);
  const fixed=pending.filter(q=>q.flexibility==='fixed');
  const flexible=pending.filter(q=>q.flexibility!=='fixed');
  const insights:GuideQuestInsight[]=[];
  const timed=pending.filter(q=>q.scheduled_time && duration(q)>0).sort((a,b)=>minutes(a)-minutes(b));
  const pair=timed.flatMap((a,i)=>timed.slice(i+1).filter(b=>minutes(b)<minutes(a)+duration(a)).map(b=>[a,b]))[0];
  if(pair)insights.push({type:'warning',priority:'high',title:'Quests overlap',message:`“${pair[0].task_text}” and “${pair[1].task_text}” share scheduled time. Review their timing in Agenda.`,actionLabel:'Review timing',actionType:'agenda',relatedTaskIds:pair.map(q=>q.id),date});
  const fixedMinutes=fixed.reduce((sum,q)=>sum+duration(q),0);
  const flexibleMinutes=flexible.reduce((sum,q)=>sum+duration(q),0);
  if(fixedMinutes+flexibleMinutes>=480){
    insights.push({type:'suggestion',priority:'medium',title:'A full schedule',
      message:fixedMinutes>0 ? `${hours(fixedMinutes)} are reserved for fixed quests${flexibleMinutes>0?`, plus ${hours(flexibleMinutes)} of flexible quests`:''}. ${flexible.length?'Review the flexible quests if you need more room.':'Your planner will work around these commitments.'}` : `${hours(flexibleMinutes)} are planned across ${flexible.length} remaining quests. You can shorten or move a flexible quest if you need more room.`,
      actionLabel:flexible.length?'Review flexible quests':'View Agenda',actionType:flexible.length?'planner':'agenda',date});
  }else if(flexible.length>8 || flexible.filter(q=>q.difficulty==='hard').length>=3 || flexibleMinutes>=360){
    insights.push({type:'suggestion',priority:'medium',title:'Room to simplify',message:`You have ${flexible.length} flexible quests remaining. The planner can help you review their timing and duration while keeping fixed quests in place.`,actionLabel:'Review flexible quests',actionType:'planner',date});
  }
  const completed=today.filter(q=>q.completed).length;
  if(completed && insights.length<2)insights.push({type:'encouragement',priority:'low',title:'Progress today',message:`${completed} ${completed===1?'quest checked':'quests checked'} off today. Your completed quests can become part of the next chapter you create.`,actionLabel:'View Journey',actionType:'journey',date});
  return insights;
}

export function guideInsightNavigation(insight:GuideQuestInsight) {
  if(insight.actionType==='journey')return {to:'/campaigns',state:undefined};
  if(insight.actionType==='planner')return {to:'/journeys',state:{companionPlannerLaunchIntent:{id:crypto.randomUUID(),target:'planner' as const,selectedDate:insight.date,message:'Help me review today’s flexible quests and their durations. Keep my fixed quests and existing commitments in place. Ask before changing anything.'}}};
  // Agenda resets to today on entry; a task link also reveals the actual overlapping quest.
  return {to:insight.relatedTaskIds?.[0]?`/journeys?taskId=${encodeURIComponent(insight.relatedTaskIds[0])}`:'/journeys',state:undefined};
}
