import { useEffect, useRef, useState } from 'react';
import {Button} from '@/components/ui/button';
import {AnimatePresence} from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { EpisodeTutorial } from '@/features/storybook/EpisodeTutorial';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { supabase } from '@/integrations/supabase/client';
import { safeLocalStorage } from '@/utils/storage';
import { withTimeout } from '@/utils/asyncTimeout';
import { createInitialGuidedTutorialProgress, getGuidedTutorialLocalProgressKey, GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT } from '@/utils/guidedTutorial';

import {FIRST_DAY_FLOW_VERSION,FIRST_DAY_LESSONS,resumeFirstDayLesson} from '@/features/storybook/firstDayLessons';
import {OnboardingCinematic} from './OnboardingCinematic';
import {FIRST_QUEST_SUGGESTION,TUTORIAL_QUEST_RESULT,type TutorialQuestResult} from '@/features/storybook/tutorialQuest';
import {QuickTutorialCampaign} from './QuickTutorialCampaign';
const LESSON_ROUTES=FIRST_DAY_LESSONS.map(lesson=>lesson.route);

export function FirstDayTutorialLayer() {
 const {user}=useAuth(),location=useLocation();
 const replay=new URLSearchParams(location.search).get('tutorial')==='first-day';
 if(!user)return null;
 // A fresh account or a replay must not inherit another walkthrough's local
 // lesson, completed actions, open composer, or skipped introduction.
 return <FirstDayTutorialSession key={`${user.id}:${replay?'replay':'initial'}`}/>;
}

function FirstDayTutorialSession() {
 const {user}=useAuth(),{profile,loading}=useProfile(),client=useQueryClient(),location=useLocation(),navigate=useNavigate();
 const activeSession=useRef(true);
 useEffect(()=>{activeSession.current=true;return ()=>{activeSession.current=false;};},[]);
 const [closedFor,setClosedFor]=useState('');
 const [lessonOverride,setLessonOverride]=useState<number|null>(null);
 const [campaignSaved,setCampaignSaved]=useState(false);
 const [questOpen,setQuestOpen]=useState(false),[questSaved,setQuestSaved]=useState(false);
 const [checkInOpen,setCheckInOpen]=useState(false),[checkInSaved,setCheckInSaved]=useState(false);
 useEffect(()=>{
  if(!checkInOpen)return;
  const saved=()=>{setCheckInSaved(true);setCheckInOpen(false);};
  const reveal=()=>{
   const target=Array.from(document.querySelectorAll<HTMLElement>('[data-tour="morning-checkin"]')).find(el=>el.getBoundingClientRect().height>0);
   if(!target)return false;
   target.scrollIntoView({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   if(target.dataset.completed==='true')setCheckInSaved(true);
   return true;
  };
  const observer=new MutationObserver(()=>{if(reveal())observer.disconnect();});
  if(!reveal())observer.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('morning-checkin-completed',saved);
  return()=>{observer.disconnect();window.removeEventListener('morning-checkin-completed',saved);};
 },[checkInOpen]);
 const questRequest=useRef<string|null>(null);
 useEffect(()=>{
  const receive=(event:Event)=>{
   const result=(event as CustomEvent<TutorialQuestResult>).detail;
   if(!result || result.requestId!==questRequest.current)return;
   questRequest.current=null;setQuestOpen(false);if(result.saved)setQuestSaved(true);
  };
  window.addEventListener(TUTORIAL_QUEST_RESULT,receive);
  return ()=>window.removeEventListener(TUTORIAL_QUEST_RESULT,receive);
 },[]);
 const [bridgeDone,setBridgeDone]=useState(false),[campaignOpen,setCampaignOpen]=useState(false);
 
 const data=(profile?.onboarding_data||{}) as Record<string,unknown>;
 const progress=data.guided_tutorial as Record<string,unknown>|undefined;
 const replay=new URLSearchParams(location.search).get('tutorial')==='first-day';
 const key=`${user?.id}:${replay?'replay':'initial'}:${location.key}`;
 const ready=!!user&&!loading&&profile?.onboarding_completed===true;
 const automatic=data.tutorial_experience==='first_day'&&progress?.eligible===true&&!progress.completed&&!progress.dismissed;
 const visible=ready&&closedFor!==key&&(replay||automatic)&&location.pathname!=='/onboarding';
 const initialStep=lessonOverride ?? (replay?0:resumeFirstDayLesson(progress));
 const routedFor=useRef('');
 useEffect(()=>{
  const tourKey=`${user?.id}:${replay?'replay':'initial'}`;
  if(!visible||routedFor.current===tourKey)return;
  routedFor.current=tourKey;
  navigate(lessonLocation(initialStep,replay),{replace:true});
 },[visible,user?.id,replay,initialStep,navigate]);
 useEffect(()=>{
  if(!visible||checkInOpen)return;
  const selector=initialStep===1?'[data-tour="morning-checkin"]':initialStep===2?'[data-tour="daily-guide-message"]':null;
  if(!selector)return;
  const reveal=()=>{
   const target=Array.from(document.querySelectorAll<HTMLElement>(selector)).find(el=>el.getBoundingClientRect().height>0);
   if(!target)return false;
   target.scrollIntoView({block:'start',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return true;
  };
  const observer=new MutationObserver(()=>{if(reveal())observer.disconnect();});
  if(!reveal())observer.observe(document.body,{childList:true,subtree:true});
  return()=>observer.disconnect();
 },[visible,initialStep,checkInOpen]);
 if(!visible)return null;
 async function persist(lesson:number,finish=false,skipped=false) {
  if(replay)return;
  // Read the latest JSON so tutorial writes cannot overwrite setup choices.
  const {data:latest,error:readError}=await withTimeout(
   async()=>await supabase.from('profiles').select('onboarding_data').eq('id',user!.id).single(),
   {timeoutMs:10_000,operation:'Read walkthrough progress',timeoutCode:'CHECKPOINT_READ_TIMEOUT'},
  );
  if(readError)throw readError;
  const base=(latest.onboarding_data||{}) as Record<string,unknown>;
  const next={...createInitialGuidedTutorialProgress(),...(base.guided_tutorial as object||{}),experience:'first_day',lesson,firstDayFlowVersion:FIRST_DAY_FLOW_VERSION,completed:finish&&!skipped,dismissed:finish&&skipped,lastUpdatedAt:new Date().toISOString(),...(finish&&!skipped?{completedAt:new Date().toISOString()}: {})};
  const {error}=await supabase.from('profiles').update({onboarding_data:{...base,guided_tutorial:next} as any}).eq('id',user!.id);
  if(error)throw error;
  safeLocalStorage.setItem(getGuidedTutorialLocalProgressKey(user!.id),JSON.stringify(next));
  window.dispatchEvent(new Event(GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT));
  await client.invalidateQueries({queryKey:['profile',user!.id]});
 }
 async function finish(skipped=false) {
  await persist(FIRST_DAY_LESSONS.length,true,skipped);
  if(!activeSession.current)return;
  setClosedFor(key);
  if(replay){const params=new URLSearchParams(location.search);params.delete('tutorial');navigate({pathname:location.pathname,search:params.toString()},{replace:true});}
 }
 const showBridge=!replay&&initialStep===0&&!bridgeDone;
 if(checkInOpen)return <div className="pointer-events-none fixed inset-x-0 z-[105] flex justify-center" style={{bottom:'calc(var(--bottom-nav-runtime-offset, var(--bottom-nav-safe-offset, 80px)) + 8px)'}}><Button className="pointer-events-auto rounded-full border border-amber-100/30 bg-slate-950 text-amber-100" onClick={()=>setCheckInOpen(false)}>Back to tour</Button></div>;
 if(questOpen)return null;
 if(campaignOpen)return <QuickTutorialCampaign onClose={()=>setCampaignOpen(false)} onCreated={()=>{setCampaignOpen(false);setCampaignSaved(true);}}/>;
 return <>
 <AnimatePresence>{showBridge&&<OnboardingCinematic key="awakening" scene="awakening" onceKey={`cosmiq:welcome-cinema:v1:${user!.id}:awakening`} onComplete={()=>setBridgeDone(true)}/>}</AnimatePresence>
 {!showBridge&&<EpisodeTutorial key={`${user!.id}:${replay}`} initialStep={initialStep} checkInSaved={checkInSaved} onStartCheckIn={()=>{navigate(lessonLocation(1,replay),{replace:true});setCheckInOpen(true);}} questSaved={questSaved} onCreateQuest={()=>{
  if(questRequest.current)return;
  const id=crypto.randomUUID();questRequest.current=id;setQuestOpen(true);
  navigate(lessonLocation(3,replay),{replace:true,state:{journeysCreateQuestRequest:{id,tutorial:true,prefill:FIRST_QUEST_SUGGESTION}}});
 }} campaignSaved={campaignSaved} onCreateCampaign={()=>setCampaignOpen(true)} onStepChange={async lesson=>{
  await persist(lesson);
  if(!activeSession.current)return;
  setLessonOverride(lesson);
  navigate(lessonLocation(lesson,replay),{replace:true});
 }} onFinish={finish}/>}
 </>;
}

function lessonLocation(step:number,replay:boolean){
 const [pathname,search='']=LESSON_ROUTES[step].split('?');
 const params=new URLSearchParams(search);if(replay)params.set('tutorial','first-day');
 return {pathname,search:params.toString()};
}
