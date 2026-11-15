import {useState,useRef,useEffect,type ReactNode} from 'react';
import {addDays,format} from 'date-fns';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {JourneysCompanionPlannerModal} from '@/components/journeys/JourneysCompanionPlannerModal';
import {useCampaignPlan} from './useCampaignPlan';
import {campaignQuestion,emptyCampaignPlan,measuredProgress,type CampaignPlan} from './model';
import './campaignPlan.css';

export function CampaignPlanPanel({epicId,title,description,nextMilestone,renderRituals,afterPractice}:{afterPractice?: ReactNode;renderRituals?:(plan:CampaignPlan|null,suggestionsReady?:boolean)=>ReactNode;epicId:string;title:string;description?:string;nextMilestone?:string|null}){
 const store=useCampaignPlan(epicId);
 const [draft,setDraft]=useState<CampaignPlan|null>(null),[error,setError]=useState(''),[answer,setAnswer]=useState(''),[value,setValue]=useState(''),[status,setStatus]=useState('');
 const [planner,setPlanner]=useState<{id:string;message:string;starterIntent:'goal_breakdown';selectedDate:string}|null>(null);
 const editor=useRef<HTMLElement>(null);
 useEffect(()=>{setAnswer('');setValue('');setStatus('');setError('');},[epicId,store.date]);
 useEffect(()=>{setDraft(null);setPlanner(null);},[epicId]);
 const editing=!!draft;
 useEffect(()=>{if(editing)editor.current?.scrollIntoView?.({block:'start',behavior:'auto'});},[editing]);
 const plan=store.plan,question=campaignQuestion(plan??emptyCampaignPlan(),{date:store.date,recentFeedback:store.recentFeedback,nextMilestone}),progress=plan?measuredProgress(plan):null;
 const update=(patch:Partial<CampaignPlan>)=>setDraft(d=>d?{...d,...patch}:d);
 const launch=()=>setPlanner({id:crypto.randomUUID(),starterIntent:'goal_breakdown',selectedDate:format(addDays(new Date(),1),'yyyy-MM-dd'),message:`Help me plan the next small step for campaign ${title} (ID ${epicId}). Use its saved plan, next milestone and feedback. Keep existing quests, check available time and offer a linked quest for review.`});
 async function save(){if(!draft)return;setError('');try{await store.save(draft);setDraft(null);setStatus('Plan saved. The planner will use it for your next suggestions.');}catch(e){setError((e as Error).message);}}
 async function reflect(skip=false){setError('');try{const n=value.trim()===''?null:Number(value);if(!skip&&n!==null&&(!Number.isFinite(n)||n<0||n>1e7))throw Error('Enter a valid current measurement.');await store.reflect({answer:skip?'Skipped':`${question.prompt}\n${answer.trim()||(n!==null?`Progress updated to ${n} ${plan?.unit}`:'')}`,value:skip?null:n,skip});setStatus(skip?'You can return to this tomorrow.':'Your campaign check-in is saved.');}catch(e){setError((e as Error).message);}}
 if(store.isLoading)return <div className="space-y-4"><p role="status">Loading your campaign plan…</p>{renderRituals?.(null,false)}</div>;
 if(store.isError)return <div className="space-y-4"><div className="campaign-panel" role="alert">Your campaign plan could not load.<Button variant="ghost" onClick={()=>void store.refetch()}>Retry</Button></div>{renderRituals?.(null,false)}</div>;
 return <div className="space-y-4">
  <section className="campaign-panel" aria-label="Campaign destination">
   <div className="flex items-center justify-between gap-2"><p className="campaign-eyebrow">Your destination</p><Button size="sm" variant="ghost" disabled={store.isSaving} onClick={()=>{setError('');setDraft(plan?{...plan}: {...emptyCampaignPlan(),outcome:description||title});}}>Refine my plan</Button></div>
   <h4 className="mt-2 font-serif text-xl text-amber-50">{plan?.outcome||'Make your next step personal'}</h4>
   {plan?.subject&&<p className="mt-2 text-sm text-slate-200">{plan.subject}</p>}
   {plan?.current!==null&&plan?.current!==undefined&&<p className="mt-3 text-sm text-sky-100">{plan.current}{plan.target!==null?` / ${plan.target}`:''} {plan.unit} · Your recorded progress</p>}
   {progress!==null&&<div role="progressbar" aria-label="Recorded target progress" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-amber-400" style={{width:`${progress}%`}}/></div>}
   <p className="mt-2 text-sm leading-relaxed text-slate-300">{plan?`${plan.minutes}-minute sessions${plan.preferred_time?` · Preferred time ${new Date(`2000-01-01T${plan.preferred_time}`).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}`:''}. Your planner checks what fits before adding anything.`:'Set a clear outcome, a comfortable pace, and what needs to fit around it.'}</p>
   <Button className="campaign-primary mt-4 w-full" onClick={launch}>Plan tomorrow’s next step</Button>
  </section>
  {draft&&<section ref={editor} className="campaign-panel space-y-4 scroll-mt-4" aria-label="Refine campaign plan">
   <h4 className="font-serif text-xl text-amber-50">Shape this campaign</h4>
   <label className="campaign-field">What are you working on?<select value={draft.kind} onChange={e=>update({kind:e.target.value as CampaignPlan['kind']})}><option value="general">A personal goal</option><option value="reading">Reading</option><option value="training">Fitness & strength</option></select></label>
   <label className="campaign-field">What does success look like?<Textarea maxLength={500} value={draft.outcome} onChange={e=>update({outcome:e.target.value})}/></label>
   <label className="campaign-field">{draft.kind==='reading'?'Book & author':draft.kind==='training'?'Experience & equipment':'What are you focusing on?'}<Input maxLength={200} value={draft.subject} onChange={e=>update({subject:e.target.value})}/></label>
   <details><summary className="min-h-11 cursor-pointer py-2 text-sm text-sky-100">Optional measurable target</summary><p className="mb-3 text-xs text-slate-300">Record an outcome separately from completed quests. Use an absolute value, such as your current page. You can also leave these blank.</p>
    <label className="campaign-field">Unit<Input placeholder="Pages, sessions, kg…" maxLength={40} value={draft.unit} onChange={e=>update({unit:e.target.value})}/></label>
    <div className="mt-3 grid grid-cols-3 gap-2">{(['baseline','current','target'] as const).map(key=><label key={key} className="campaign-field">{key==='baseline'?'Starting':key==='current'?'Current':'Target'}<Input type="number" min="0" step="any" value={draft[key]??''} onChange={e=>update({[key]:e.target.value===''?null:Number(e.target.value)})}/></label>)}</div>
   </details>
   <fieldset><legend className="mb-2 text-sm text-slate-200">Preferred days · optional</legend><div className="flex flex-wrap gap-2">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day,index)=><button type="button" className="campaign-day" aria-pressed={draft.days.includes(index)} key={day} onClick={()=>update({days:draft.days.includes(index)?draft.days.filter(d=>d!==index):[...draft.days,index]})}>{day}</button>)}</div></fieldset>
   <div className="grid grid-cols-2 gap-3"><label className="campaign-field">Session minutes<Input type="number" min={5} max={240} value={draft.minutes} onChange={e=>update({minutes:Number(e.target.value)})}/></label><label className="campaign-field">Preferred time<Input type="time" value={draft.preferred_time} onChange={e=>update({preferred_time:e.target.value})}/></label></div>
   <label className="campaign-field">What should we account for?<Textarea maxLength={1000} placeholder="Equipment, experience, scheduling limits, or what you want to discuss…" value={draft.constraints} onChange={e=>update({constraints:e.target.value})}/></label>
   <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={draft.questions_enabled} onChange={e=>update({questions_enabled:e.target.checked})}/>Offer a short, optional campaign check-in</label>
   <p className="text-xs text-slate-300">These are planning preferences. Quests and recurring schedules are added only after you review them in the planner. Edit milestone deadlines in Milestones.</p>
   <div className="flex gap-2"><Button disabled={store.isSaving} onClick={()=>void save()}>{store.isSaving?'Saving…':'Save plan'}</Button><Button variant="ghost" disabled={store.isSaving} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </section>}
  {renderRituals?.(plan ?? null)}
  {!draft && plan?.questions_enabled !== false && afterPractice}
  {plan?.questions_enabled&&!draft&&<section className="campaign-panel" aria-label="Campaign check-in">
   <p className="campaign-eyebrow">A moment for this campaign</p>
   {store.today?<><p className="mt-3 text-sm text-slate-200">{store.today.skipped?'Taking a quiet day. Your next check-in appears tomorrow.':`Saved today: ${store.today.answer}`}</p>{!store.today.skipped&&<p className="mt-2 text-xs text-slate-400">The planner can use this when you plan your next step.</p>}</>:<>
    <h4 className="mt-3 text-base font-semibold">{question.prompt}</h4><p className="mt-2 text-xs text-slate-300">Your answer helps planning and can inspire your nightly story.</p><div className="my-3 flex flex-wrap gap-2">{question.choices.map(choice=><button key={choice} className="campaign-day" aria-pressed={answer===choice} onClick={()=>setAnswer(choice)}>{choice}</button>)}</div>
    <Textarea aria-label="Campaign answer" maxLength={1000} value={answer} placeholder={question.hint} onChange={e=>setAnswer(e.target.value)}/>
    {plan.unit&&<label className="campaign-field mt-3">Current {plan.unit} · optional<Input type="number" min="0" step="any" value={value} onChange={e=>setValue(e.target.value)}/></label>}
    <div className="mt-3 flex gap-2"><Button disabled={store.isSaving||(!answer.trim()&&!value.trim())} onClick={()=>void reflect()}>Save check-in</Button><Button disabled={store.isSaving} variant="ghost" onClick={()=>void reflect(true)}>Not today</Button></div>
   </>}
  </section>}
  {error&&<p role="alert" className="text-sm text-rose-200">{error}</p>}{status&&<p role="status" className="text-sm text-emerald-200">{status}</p>}
  <JourneysCompanionPlannerModal open={!!planner} onOpenChange={open=>{if(!open)setPlanner(null);}} launchIntent={planner} presentation="dialog"/>
 </div>;
}
