import {getPlannerRemoteSyncEpoch} from '@/utils/plannerSync';
import {useEffect,useRef,useState} from 'react';
import {useCalendarIntegrations} from './useCalendarIntegrations';
import {useQuestScheduleGuard} from './useQuestScheduleGuard';
import {loadQuestScheduleAvailability,type ScheduleAvailabilityOptions} from '@/services/questScheduleAvailability';
import {campaignReviewRange} from '@/features/campaign-plan/scheduleReview';
import type {QuestScheduleDraft} from '@/utils/questScheduleConflicts';
import {withTimeout} from '@/utils/asyncTimeout';

/** One read for the batch; earlier choices participate in later overlap checks. */
export function useCampaignScheduleReview(userId:string,enabled=true) {
 const calendars=useCalendarIntegrations({enabled});
 const [checking,setChecking]=useState(false);
 const busy=useRef(false),generation=useRef(0);
 useEffect(()=>{busy.current=false;setChecking(false);return()=>{generation.current++;};},[userId,enabled]);
 const options:ScheduleAvailabilityOptions={userId:enabled?userId:'',connections:calendars.connections,
  visibleCalendars:calendars.settings?.visible_calendars,calendarsLoading:calendars.isLoading||calendars.hasLoadError,
  timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,cachedTasks:[],cachedEvents:[],excludedEventKeys:new Set()};
 const {checkSchedule,conflictDialog}=useQuestScheduleGuard({...options,scopeKey:`campaign:${enabled}`,inlineReview:true});
 async function review(drafts:QuestScheduleDraft[]):Promise<QuestScheduleDraft[]|null> {
  if(busy.current||!enabled||!userId)return null;
  busy.current=true;setChecking(true);const token=generation.current;
  try {
   const range=campaignReviewRange(drafts);
   if(!range)return drafts;
   // Refresh connection settings too: a failed initial fetch must not look like no calendars.
   let fresh=options;
   try {fresh={...options,...await withTimeout(()=>calendars.reloadScheduleSources(),{timeoutMs:10_000,operation:'Calendar settings'})};}
   catch {fresh={...options,calendarsLoading:true};}
   if(token!==generation.current)return null;
   let snapshot;
   try {snapshot=await loadQuestScheduleAvailability(drafts.find(d=>d.task_date&&d.scheduled_time)!,fresh,range);}
   catch {snapshot={tasks:[],events:[],incomplete:true};}
   const snapshotEpoch=getPlannerRemoteSyncEpoch(userId),reviewStarted=Date.now();
   const accepted:QuestScheduleDraft[]=[];
   for(const draft of drafts) {
    if(token!==generation.current)return null;
    const selected=await checkSchedule(draft,{...snapshot,tasks:[...snapshot.tasks,...accepted]});
    if(!selected||token!==generation.current)return null;
    accepted.push(selected);
   }
   // Long reviews are allowed; refresh before saving instead of trusting an old read.
   let changed=snapshotEpoch!==getPlannerRemoteSyncEpoch(userId);
   if(!changed && Date.now()-reviewStarted>120_000) {
    try {
     const latest=await loadQuestScheduleAvailability(drafts.find(d=>d.task_date&&d.scheduled_time)!,fresh,range);
     if(token!==generation.current)return null;
     changed=JSON.stringify(latest)!==JSON.stringify(snapshot) || snapshotEpoch!==getPlannerRemoteSyncEpoch(userId);
    } catch {changed=true;}
   }
   if(token!==generation.current)return null;
   if(changed) {
    const error=Error("Your schedule changed during review. Your draft is safe. Please check the times again before saving.");
    error.name='CampaignScheduleReviewExpired';throw error;
   }
   return accepted;
  } finally {if(token===generation.current){busy.current=false;setChecking(false);}}
 }
 return {review,checking,conflictDialog};
}
