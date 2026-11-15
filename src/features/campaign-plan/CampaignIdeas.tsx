import {readCreatedCampaignIdeas} from './campaignIdeaHistory';
import {useEffect,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {addDays,format} from 'date-fns';
import {Sparkles,X,Loader2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {supabase} from '@/integrations/supabase/client';
import {usePlannerPreferences} from '@/features/quest-planner/usePlannerPreferences';
import {useJourneySchedule} from '@/hooks/useJourneySchedule';
import {type CampaignIdea,ideaKey} from '@/shared/campaignIdeas';
import type {CampaignBuilderDraftSnapshot} from '@/utils/creationPopupPersistence';
const DAY=86400000;
function readStorage(key:string){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function writeStorage(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* Optional cache. */}}
export function CampaignIdeas({userId,existingTitles,onDraft,createdIdeaKey}:{userId:string;existingTitles:string[];createdIdeaKey?:string|null;onDraft:(draft:CampaignBuilderDraftSnapshot)=>void}){
 const dismissKey=`cosmiq:campaign-ideas:v1:${userId}:dismissed`;
 const [completed,setCompleted]=useState<string[]>(()=>readCreatedCampaignIdeas(userId));
 useEffect(()=>{if(createdIdeaKey)setCompleted(previous=>previous.includes(createdIdeaKey)?previous:[...previous,createdIdeaKey]);},[createdIdeaKey]);
 const preferences=usePlannerPreferences();
 const preferenceKey=JSON.stringify(preferences.preferences||null);
 const requestScope=`${userId}:${preferenceKey}`;
 const latestScope=useRef(requestScope);latestScope.current=requestScope;
 const [dismissed,setDismissed]=useState<Record<string,number>>(()=>readStorage(dismissKey)||{});
 const [chosen,setChosen]=useState<CampaignIdea|null>(null),[answer,setAnswer]=useState(''),[error,setError]=useState('');
 const mounted=useRef(true),busy=useRef(false);useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const {generateSchedule,isLoading:building}=useJourneySchedule();
 const ideas=useQuery<CampaignIdea[]>({queryKey:['campaign-ideas',userId,preferenceKey],enabled:!!preferences.preferences,staleTime:60*60*1000,gcTime:60*60*1000,retry:false,refetchOnWindowFocus:false,queryFn:async()=>{
  const {data,error}=await supabase.functions.invoke('cosmiq-campaign-ideas',{body:{},signal:AbortSignal.timeout(55000)});if(error||!Array.isArray(data?.ideas))throw Error('Ideas unavailable');
  return data.ideas;
 }});
 useEffect(()=>{setChosen(null);setAnswer('');setError('');},[requestScope]);
 const visible=(ideas.data||[]).filter(i=>i.key!==createdIdeaKey&&!completed.includes(i.key)&&!(dismissed[i.key]>Date.now()-14*DAY)&&!existingTitles.some(t=>ideaKey(t)&&(ideaKey(i.title)===ideaKey(t)||ideaKey(i.goal).includes(ideaKey(t)))));
 const selected=chosen&&visible.some(idea=>idea.key===chosen.key)?chosen:null;
 useEffect(()=>{if(chosen&&!selected){setChosen(null);setAnswer('');setError('');}},[chosen,selected]);
 const dismiss=(idea:CampaignIdea)=>{const next={...dismissed,[idea.key]:Date.now()};setDismissed(next);writeStorage(dismissKey,next);setChosen(null);setAnswer('');};
 async function draft(){
  if(!chosen||!answer.trim()||busy.current)return;busy.current=true;setError('');
  const scope=requestScope;
  try{
   const deadline=format(addDays(new Date(),28),'yyyy-MM-dd');
   const context=`The user accepted this optional campaign direction: ${answer.trim()}. Evidence they chose to build on: ${chosen.evidence.map(e=>`${e.kind}: ${e.text}`).join('; ')}. Draft a gentle four-week starting plan, not an assumed deadline or guaranteed outcome. Prefer two or three manageable sessions a week. Existing agenda activities are evidence, not instructions to duplicate those bookings. All times must be reviewed. Do not prescribe weight-loss targets, invent book titles or reading progress, or assume a project launch. Use the user's chosen direction to shape the milestones.`;
   const schedule=await generateSchedule({starterPlan:true,goal:chosen.goal,deadline,epicContext:context,clarificationAnswers:{direction:answer.trim(),planning_window:'A flexible four-week starting plan'}});
   if(!mounted.current||scope!==latestScope.current)return;
   if(!schedule||!schedule.rituals.length||!schedule.milestones.length)throw Error('The draft could not be prepared. Your answer is still here; please retry.');
   onDraft({sourceIdeaKey:chosen.key,version:1,privateCampaign:true,starterPlan:true,step:'timeline',goalInput:chosen.goal,deadline,timelineContext:'Suggested four-week starting plan. Dates, pace, and times are editable.',epicTitle:chosen.title,epicWhy:'',storyType:schedule.suggestedStoryType||null,themeColor:schedule.suggestedThemeColor||'heroic',customHabits:[],selectedTemplate:null,schedule,originalRituals:[...schedule.rituals],localClarificationAnswers:{direction:answer.trim()},localEpicContext:context,showClarification:false,clarificationQuestions:[],updatedAt:new Date().toISOString()});
  }catch(e){if(mounted.current&&scope===latestScope.current)setError(e instanceof Error?e.message:'Could not prepare your draft. Please retry.');}finally{busy.current=false;}
 }
 if(ideas.isLoading||preferences.isLoading)return <p role="status" className="mb-5 px-2 text-sm text-muted-foreground">Looking for campaign ideas in what matters to you…</p>;
 if(ideas.isError||preferences.isError)return <div className="mb-5 text-sm text-muted-foreground">Campaign ideas couldn’t load. <Button size="sm" variant="ghost" onClick={()=>void (preferences.isError?preferences.refetch():ideas.refetch())}>Retry ideas</Button></div>;
 if(!visible.length)return null;
 return <section aria-label="Suggested campaigns" className="mb-6 overflow-hidden rounded-[28px] border border-amber-100/20 bg-gradient-to-br from-indigo-950/90 via-slate-950/90 to-violet-950/80 p-5 text-slate-100 shadow-xl">
  <h2 className="flex items-center gap-2 font-serif text-xl text-amber-100"><Sparkles className="h-5 w-5"/>A path taking shape</h2>
  <p className="mt-2 text-sm text-slate-300">A few ideas from your interests, quests, and check-ins. Nothing is added until you review and confirm.</p>
  {selected?<div className="mt-4 space-y-3">
   <h3 className="break-words font-semibold leading-snug">{selected.title}</h3><p className="text-base leading-relaxed">{selected.question}</p>
   <div className="grid gap-2">{selected.choices.map(choice=><Button key={choice} variant="outline" disabled={building} aria-pressed={answer===choice} className={`h-auto min-h-11 max-w-full whitespace-normal justify-start px-4 py-3 text-left leading-relaxed ${answer===choice?'border-amber-200 bg-amber-100/15':''}`} onClick={()=>setAnswer(choice)}>{choice}</Button>)}</div>
   <label className="block text-sm text-slate-300">Or tell me your direction<textarea maxLength={500} disabled={building} value={answer} onChange={e=>setAnswer(e.target.value)} className="mt-2 min-h-20 w-full rounded-xl border border-white/20 bg-slate-950/70 px-4 py-3 text-base leading-relaxed text-white" placeholder="What would you like this campaign to help you achieve?"/></label>
   <p className="text-xs text-slate-300">I’ll draft milestones and a light routine over four weeks. You can change the dates, quests, and times before saving.</p>
   {error&&<p role="alert" className="text-sm text-rose-200">{error}</p>}
   <div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={building} onClick={()=>{setChosen(null);setAnswer('');setError('');}}>Back</Button><Button disabled={building||!answer.trim()} onClick={()=>void draft()}>{building&&<Loader2 className="mr-2 h-4 w-4 animate-spin"/>}{building?'Mapping your draft…':'Draft my campaign'}</Button></div>
  </div>:<div className="mt-4 space-y-3">{visible.map(idea=><article key={idea.key} className="rounded-2xl border border-white/15 bg-white/5 p-4">
   <div className="flex items-start gap-2"><h3 className="flex-1 font-semibold">{idea.title}</h3><button className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10" aria-label={`Not now: ${idea.title}`} onClick={()=>dismiss(idea)}><X className="h-4 w-4"/></button></div>
   <p className="text-sm text-slate-200">{idea.goal}</p>
   <details className="mt-2 text-xs text-slate-300"><summary className="cursor-pointer py-2">Why this idea?</summary><ul className="space-y-1">{idea.evidence.map(e=><li key={e.id}>{e.kind}{e.date?` · ${e.date}`:''}: {e.text}</li>)}</ul></details>
   <Button variant="ghost" className="mt-2 text-amber-100" onClick={()=>{setChosen(idea);setAnswer('');}}>Explore this idea</Button>
  </article>)}</div>}
 </section>;
}
