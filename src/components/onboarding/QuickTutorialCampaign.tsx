import {VoiceTextarea,useVoiceForm} from '@/components/voice/VoiceTextarea';
import {useId,useRef,useState} from 'react';
import {ArrowRight,Compass,Loader2,Sparkles,X} from 'lucide-react';
import './onboarding-magic.css';
import './quick-tutorial-campaign.css';
import {addDays,format} from 'date-fns';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/hooks/useAuth';
import {useEpics} from '@/hooks/useEpics';
import {usePlannerPreferences} from '@/features/quest-planner/usePlannerPreferences';
import {useJourneySchedule} from '@/hooks/useJourneySchedule';
import {Pathfinder} from '@/components/Pathfinder';
import {hasReachedActiveCampaignLimit} from '@/features/epics/constants';
import type {CampaignBuilderDraftSnapshot} from '@/utils/creationPopupPersistence';
import {clearCampaignBuilderDraftSnapshot,clearCreationPopupMarker} from '@/utils/creationPopupPersistence';

export function QuickTutorialCampaign({onClose,onCreated}:{onClose:()=>void;onCreated:()=>void}) {
  const fieldId=useId();
  const {isDictating,onVoiceActivity}=useVoiceForm();
  const {user}=useAuth();
  const {preferences}=usePlannerPreferences();
  const {createEpic,isCreating,activeEpics}=useEpics();
  const {generateSchedule,isLoading}=useJourneySchedule();
  const [goal,setGoal]=useState(''),[startingPoint,setStartingPoint]=useState(''),[rhythm,setRhythm]=useState('');
  const [draft,setDraft]=useState<CampaignBuilderDraftSnapshot|null>(null),[error,setError]=useState('');
  const busy=useRef(false),saving=useRef(false);
  const limit=hasReachedActiveCampaignLimit(activeEpics.length);
  async function prepare(){
    if(!goal.trim()||!startingPoint.trim()||!rhythm.trim()||busy.current||limit)return;
    busy.current=true;setError('');
    try {
      const deadline=format(addDays(new Date(),28),'yyyy-MM-dd');
      const context=`A reviewed, optional first campaign. Starting point: ${startingPoint.trim()}. Available rhythm: ${rhythm.trim()}. Draft a flexible four-week starting plan, not a promised outcome. Respect the supplied days and time budget; never assume daily sessions. Use appropriate units for this goal (pages/chapters, practice sessions, recipes, workouts, or project milestones). Do not invent book lengths, equipment, current ability or health targets. Start with future sessions, and leave uncertain details editable. Ask no further intake questions; the user will review the draft.`;
      const schedule=await generateSchedule({starterPlan:true,goal:goal.trim(),deadline,epicContext:context,clarificationAnswers:{starting_point:startingPoint.trim(),weekly_rhythm:rhythm.trim()}});
      if(!schedule?.rituals.length||!schedule.milestones.length)throw Error('Your draft couldn’t be prepared. Your answers are still here; try again.');
      setDraft({version:1,privateCampaign:true,starterPlan:true,step:'timeline',goalInput:goal.trim(),deadline,timelineContext:'A flexible four-week starting plan. Change dates, rituals and times before saving.',epicTitle:goal.trim(),epicWhy:'',storyType:schedule.suggestedStoryType||null,themeColor:schedule.suggestedThemeColor||'heroic',customHabits:[],selectedTemplate:null,schedule,originalRituals:[...schedule.rituals],localClarificationAnswers:{starting_point:startingPoint.trim(),weekly_rhythm:rhythm.trim()},localEpicContext:context,showClarification:false,clarificationQuestions:[],updatedAt:new Date().toISOString()});
    }catch(e){setError(e instanceof Error?e.message:'Could not prepare your draft. Please retry.');}finally{busy.current=false;}
  }
  if(draft)return <Pathfinder open onOpenChange={open=>{if(!open)onClose();}} userId={user?.id} isCreating={isCreating} resumeDraft={draft} resumeDraftKey={`tutorial-${draft.updatedAt}`} onCreateEpic={async data=>{
    if(saving.current)return;saving.current=true;
    try {await createEpic(data);clearCampaignBuilderDraftSnapshot(user?.id);clearCreationPopupMarker(user?.id,'campaign');onCreated();}finally{saving.current=false;}
  }}/>;
  return (
    <Dialog open onOpenChange={open=>{if(!open&&!isLoading)onClose();}}>
      <DialogContent
        hideCloseButton
        onOpenAutoFocus={event=>event.preventDefault()}
        className="tutorial-campaign-dialog flex w-[calc(100%-24px)] max-w-lg flex-col gap-0 overflow-hidden rounded-[28px] border-amber-100/25 p-0 text-white"
      >
        <Button type="button" variant="ghost" size="icon" aria-label="Close campaign questions" disabled={isLoading} onClick={onClose} className="absolute right-2 top-2 z-10 h-11 w-11 rounded-full text-amber-100/80 hover:bg-white/10 hover:text-white">
          <X aria-hidden="true" className="h-4 w-4"/>
        </Button>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 pt-5 sm:px-7" tabIndex={0} aria-label="Campaign questions">
          <DialogHeader className="relative mb-5 items-center text-center sm:text-center">
            <div aria-hidden="true" className="tutorial-campaign-emblem mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-amber-100/30">
              <Compass className="h-5 w-5 text-amber-200" strokeWidth={1.3}/>
            </div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-amber-200/80">Your first chapter</p>
            <DialogTitle className="!mt-2 font-cinzel text-2xl leading-tight text-amber-100 sm:text-3xl">A little plan.<br/>A new adventure.</DialogTitle>
            <DialogDescription className="!mt-3 max-w-xs text-sm leading-6 text-slate-300">Three answers to shape your first campaign.<br/>You’ll review the plan before saving.</DialogDescription>
            <div aria-hidden="true" className="!mt-4 flex w-32 items-center gap-3 text-amber-200/70"><span className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-100/40"/><Sparkles className="h-3.5 w-3.5"/><span className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-100/40"/></div>
          </DialogHeader>
          {limit ? <p className="rounded-2xl border border-amber-100/20 bg-white/5 p-4 text-sm leading-6 text-slate-200">Your campaigns are ready in Journey. Continue the tour and visit them when you’re ready.</p> : (
            <div className="space-y-5" aria-busy={isLoading}>
              <section className="tutorial-campaign-question">
                <div className="mb-3 flex items-start gap-3"><span aria-hidden="true" className="tutorial-campaign-number">01</span><label htmlFor={`${fieldId}-goal`} className="pt-1 text-sm font-medium leading-5 text-amber-50">What would you like to work toward?</label></div>
                <input id={`${fieldId}-goal`} className="tutorial-campaign-input" maxLength={180} value={goal} disabled={isLoading} onChange={e=>setGoal(e.target.value)} placeholder="Read, cook, move more…"/>
                {!!preferences?.interests?.length && <div className="mt-3">
                  <p className="mb-2 text-xs text-slate-400">Or start with an interest</p>
                  <div className="flex flex-wrap gap-2" aria-label="Your interests">{preferences.interests.slice(0,6).map(interest=><Button key={interest} type="button" variant="outline" size="sm" disabled={isLoading} aria-pressed={goal===interest} className="h-auto min-h-11 max-w-full whitespace-normal rounded-full border-amber-100/20 bg-white/5 px-3 py-2 text-left text-xs text-amber-50 hover:border-amber-200/60 hover:bg-amber-100/10 aria-pressed:border-amber-200/70 aria-pressed:bg-amber-100/15" onClick={()=>setGoal(interest)}>{interest}</Button>)}</div>
                </div>}
              </section>
              <section className="tutorial-campaign-question">
                <div className="mb-3 flex items-start gap-3"><span aria-hidden="true" className="tutorial-campaign-number">02</span><label htmlFor={`${fieldId}-starting`} className="pt-1 text-sm font-medium leading-5 text-amber-50">Where are you starting, and what would progress look like?</label></div>
                <VoiceTextarea speechLabel="your starting point" onVoiceActivity={onVoiceActivity} id={`${fieldId}-starting`} className="tutorial-campaign-input" rows={3} maxLength={600} value={startingPoint} disabled={isLoading} onValueChange={setStartingPoint} placeholder="I’m new to cooking. I’d love to learn three easy dinners."/>
              </section>
              <section className="tutorial-campaign-question">
                <div className="mb-3 flex items-start gap-3"><span aria-hidden="true" className="tutorial-campaign-number">03</span><label htmlFor={`${fieldId}-rhythm`} className="pt-1 text-sm font-medium leading-5 text-amber-50">What fits your week?</label></div>
                <VoiceTextarea speechLabel="your weekly rhythm" onVoiceActivity={onVoiceActivity} id={`${fieldId}-rhythm`} className="tutorial-campaign-input" rows={2} maxLength={400} value={rhythm} disabled={isLoading} onValueChange={setRhythm} placeholder="Tuesdays and Thursdays, 20 minutes after work"/>
              </section>
            </div>
          )}
          {error&&<p role="alert" className="mt-4 rounded-xl border border-rose-200/20 bg-rose-300/10 p-3 text-sm leading-6 text-rose-100">{error}</p>}
        </div>
        <footer className="tutorial-campaign-footer shrink-0 space-y-1 border-t border-amber-100/15 px-5 pt-4 sm:px-7">
          {!limit&&<Button type="button" className="onb-gold-button min-h-12 w-full whitespace-normal rounded-full px-4 py-3 text-sm" disabled={isDictating||isLoading||!goal.trim()||!startingPoint.trim()||!rhythm.trim()} onClick={()=>void prepare()}>
            {isLoading?<><Loader2 aria-hidden="true" className="mr-2 h-4 w-4 motion-safe:animate-spin"/>Mapping your draft…</>:<>Draft my campaign<ArrowRight aria-hidden="true" className="ml-2 h-4 w-4"/></>}
          </Button>}
          <Button type="button" variant="ghost" className="min-h-11 w-full rounded-full text-sm text-slate-300 hover:bg-white/5 hover:text-white" disabled={isLoading} onClick={onClose}>{limit?'Back to tour':'Do this later'}</Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
