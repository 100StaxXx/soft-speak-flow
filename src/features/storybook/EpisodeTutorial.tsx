import { TutorialMentorPortrait } from './TutorialMentorPortrait';
import { useMentorPersonality } from '@/hooks/useMentorPersonality';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {FIRST_DAY_LESSONS,firstDayDialogue,firstDayConfirmation} from './firstDayLessons';
export {FIRST_DAY_LESSONS} from './firstDayLessons';

export function EpisodeTutorial({onFinish,onStepChange,initialStep=0,onCreateCampaign,campaignSaved=false,onCreateQuest,questSaved=false,onStartCheckIn,checkInSaved=false}:{onStartCheckIn?:()=>void;checkInSaved?:boolean;onCreateQuest?:()=>void;questSaved?:boolean;campaignSaved?:boolean;onCreateCampaign?:()=>void;onFinish:(skipped?:boolean)=>void|Promise<void>;onStepChange?:(step:number)=>Promise<void>;initialStep?:number}) {
 const mentor=useMentorPersonality();
 const [step,setStep]=useState(Math.max(0,Math.min(FIRST_DAY_LESSONS.length-1,initialStep)));
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const busy=useRef(false);
 const [collapsed,setCollapsed]=useState(false);
 async function change(next:number| 'finish' | 'skip') {
  if(busy.current)return;busy.current=true;setSaving(true);setError('');
  try {if(typeof next==='number'){await onStepChange?.(next);setStep(next);}else await onFinish(next==='skip');}
  catch {setError('Your walkthrough progress could not sync. Please try again.');}
  finally {busy.current=false;setSaving(false);}
 }
 const confirmation=firstDayConfirmation(step,mentor?.slug,{checkInSaved,questSaved,campaignSaved});
 const secondary="pointer-events-auto h-9 rounded-xl border border-white/25 bg-black/45 text-white hover:bg-black/60";
 const primary="story-action pointer-events-auto min-h-11 rounded-xl";
 return <section aria-label="Guide walkthrough" data-tutorial="mentor-dialogue-panel" className="pointer-events-none fixed inset-x-0 z-[105] px-3" style={{bottom:'calc(var(--bottom-nav-runtime-offset, var(--bottom-nav-safe-offset, 80px)) + 8px)'}}>
  <div data-testid="first-day-panel" className="pointer-events-auto mx-auto flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-100/25 bg-slate-950/65 backdrop-blur-sm p-3 text-white shadow-xl" style={{maxHeight:collapsed?'none':'min(340px, max(32dvh, 280px), calc(100dvh - 140px))'}}>
    <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
      <p className="min-w-0 break-words text-xs text-amber-100">{mentor?.name||'Your Guide'} · {step+1}/{FIRST_DAY_LESSONS.length}</p>
      <Button variant="ghost" className="h-11 shrink-0 px-2 text-xs text-amber-100" onClick={()=>setCollapsed(!collapsed)}>{collapsed?'Show guide':'See page'}</Button>
      <h2 className="col-span-2 min-w-0 break-words text-sm font-semibold">{confirmation?.title ?? FIRST_DAY_LESSONS[step].title}</h2>
    </div>
    {!collapsed&&<>
    <div className="min-h-0 overflow-y-auto">
    <div className="mt-2 flex items-end gap-3">
      <TutorialMentorPortrait key={mentor?.slug || 'sage'} slug={mentor?.slug}/>
      <p role={confirmation ? "status" : undefined} className="min-w-0 flex-1 self-center py-2 text-sm leading-5">{confirmation?.body ?? firstDayDialogue(step,mentor?.slug,mentor?.name)}</p>
    </div>
    {error&&<p role="alert" className="text-sm text-rose-200">{error}</p>}
    </div>
    <div className="story-menu mt-2 flex shrink-0 flex-wrap gap-2">
      {step===1&&onStartCheckIn&&!checkInSaved&&<Button className={primary} disabled={saving} onClick={onStartCheckIn}>Do my check-in</Button>}
      {step===3&&onCreateQuest&&!questSaved&&<Button className={primary} disabled={saving} onClick={onCreateQuest}>Add my first quest</Button>}
      {step===5&&onCreateCampaign&&!campaignSaved&&<Button className={primary} disabled={saving} onClick={onCreateCampaign}>Build my campaign</Button>}
      {step>0&&<Button variant="ghost" className={secondary} disabled={saving} onClick={()=>void change(step-1)}>Back</Button>}
      <Button className={(step===1&&onStartCheckIn&&!checkInSaved)||(step===3&&onCreateQuest&&!questSaved)||(step===5&&onCreateCampaign&&!campaignSaved)?secondary:primary} disabled={saving} onClick={()=>void change(step===FIRST_DAY_LESSONS.length-1?'finish':step+1)}>{saving?'Saving…':step===FIRST_DAY_LESSONS.length-1?'Let’s explore':step===1&&onStartCheckIn?(checkInSaved?'Continue':'Do this later'):step===3&&onCreateQuest?(questSaved?'Continue':'Do this later'):step===5?(campaignSaved?'Continue':'Do this later'):'Next'}</Button>
      <Button variant="ghost" className="pointer-events-auto h-9 rounded-xl text-white/75" disabled={saving} onClick={()=>void change('skip')}>Skip walkthrough</Button>
    </div>
    </>}
  </div>
 </section>;
}
