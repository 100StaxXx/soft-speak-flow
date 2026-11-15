import { useEffect, useRef, useState } from 'react';
import { recentChanges, recordChange, forgetChange, pendingReminder, keepReminder, type ReminderAttempt, type Move } from './agendaChangeHistory';
import { readCombinedEdit, type CombinedOffer } from './agendaCombinedEdit';
import { safeLocalStorage, safeSessionStorage } from '@/utils/storage';
import { useQueryClient } from '@tanstack/react-query';
import { addDays, format, parseISO } from 'date-fns';
import { Keyboard, Maximize2, Mic, Send, Volume2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTaskMutations } from '@/hooks/useTaskMutations';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { VoiceInputFeedback, VoiceWave } from '@/components/voice/VoiceInputFeedback';
import { loadQuestScheduleAvailability, type ScheduleAvailabilityOptions } from '@/services/questScheduleAvailability';
import { scheduleReadMessage } from '@/services/scheduleReadMessage';
import { analyzeQuestSchedule, linkedScheduleExclusions } from '@/utils/questScheduleConflicts';
import { projectQuest } from '@/utils/zonedQuest';
import { calendarLocalParts, calendarZonedDate } from '@/utils/calendarTime';
import { resolveTimedTaskDurationMinutes } from '@/utils/taskDurationLayout';
import { resolveQuestReminderOffsets, MAX_QUEST_REMINDER_OFFSETS } from '@/utils/questReminders';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { agendaClock, displayAgendaTime, readAgendaRequest, shiftAgendaClock } from './agendaScheduleRequest';

import { getJourneysCompanionLauncherGreeting } from '@/shared/journeysCompanionLauncherTemplates';
import type { AgendaPlanPreview } from '@/types/companionPlanner';
import { planningSnapshot, reviewPlannerProposals } from './plannerSnapshot';
import { usePlannerPreferences } from './usePlannerPreferences';
import { cleanInterests } from '../../../supabase/functions/_shared/plannerLearning';
import { readDayOutlook, describeDayOutlook } from './agendaDayOutlook';
import { requestedPlanningDate } from './planningDate';
import { externalCalendarEventKey } from '@/types/externalCalendar';
import { canSyncPlannerFromRemote, dispatchPlannerSyncFinished, syncLocalDailyTasksFromRemote, PLANNER_SYNC_EVENT } from '@/utils/plannerSync';
import { checkAfterEvent, chooseAnchor, type AnchorChoice } from './agendaAfterEvent';
import { clarifyOfferActivity, describeOpenTime, findOpenTime, openTimeDate, readOpenTimeQuestion, readQuickAdd, readOfferDay, readOfferClock, readWindowRevision, preferredTravelMinutes, travelRule, windowHours, type OpenTimeOffer } from './agendaOpenTime';
import { CompanionImage } from '@/components/CompanionImage';
import type { useJourneysCompanionVisual } from '@/hooks/useJourneysCompanionVisual';
import { useAgendaReadAloud } from '@/hooks/useAgendaReadAloud';
import { useAgendaReplyVoice } from './useAgendaReplyVoice';
import { lastServerProposal, readSecondSession, persistSecondSession, forgetSecondSession, secondSessionAction, SecondSessionRejected, type SecondSession } from './agendaQuestProposal';
import './agendaConversation.css';

type Props = {
  companion?: ReturnType<typeof useJourneysCompanionVisual>;
  mode:'chat'|'talk'; date:string; options:ScheduleAvailabilityOptions; onClose:()=>void; onPlan:(message:string, preview?: AgendaPlanPreview)=>void;
  onReviewOpenTime?: (offer: OpenTimeOffer) => void;
  refreshSources:()=>Promise<Pick<ScheduleAvailabilityOptions,'connections'|'visibleCalendars'|'calendarsLoading'>>;
};
const conversationStarters = [
  'How’s my day looking?',
  'Can we talk something through?',
  'How’s my campaign going?',
  'Can I fit a run tomorrow?',
  'What counted this week?',
  'I’m tired. Where do I start?',
];

type Turn = {speaker:'You'|'Companion'; text:string};
type EditableBlock = { id:string; title:string; day:string; at_time:string; minutes:number|null; revision:string };
function describeBlock(block:EditableBlock) {
  return block.title+' on '+format(parseISO(block.day),'EEE, MMM d')+' at '+displayAgendaTime(block.at_time)
    +(block.minutes ? ' for '+block.minutes+' minutes' : '');
}
function sameSlot(a:EditableBlock,b:EditableBlock) {
  return a.day===b.day && a.at_time===b.at_time && a.minutes===b.minutes
    && a.title.trim().toLowerCase()===b.title.trim().toLowerCase();
}
type QuestChoice = {id:string; label:string; title:string; time:string};
function questChoice(task:{id:string;task_text:string;scheduled_time?:string|null}):QuestChoice {
  const time = task.scheduled_time!.slice(0,5);
  return {id:task.id,title:task.task_text,time,label:task.task_text+' · '+displayAgendaTime(time)};
}
function matchesQuestChoice(choice:QuestChoice, selection:string) {
  const hour = Number(choice.time.slice(0,2));
  if (selection === 'morning') return hour < 12;
  if (selection === 'afternoon') return hour >= 12 && hour < 17;
  if (selection === 'evening') return hour >= 17;
  const clock = displayAgendaTime(choice.time).toLowerCase();
  return selection === choice.title.toLowerCase() || selection === clock || selection === clock.replace(':00','');
}
type PendingWindow = Omit<OpenTimeOffer,"time"> & {time?:string; anchorId?:string; explicitChoice?:boolean; creationId?:string};
type CreatedQuest = {id:string; name:string; date:string; time:string; duration:number; window?:PendingWindow; changedOffer?:string};
type FitOffer = { firstSession?:boolean; existingChoice?:boolean; date?:string; id:string; time:string; requestedTime?:string; current:string; title?:string; duration?:number; needsCheck?:boolean; parentId?:string; shiftMinutes?:number };
type PickupSession = {selected?:string; move?:Move; fit?:FitOffer; window?:PendingWindow; choices?:AnchorChoice[]; created?:CreatedQuest; preview?:AgendaPlanPreview; reply?:string};

function resumePickup(key:string):PickupSession {
  try {
    const snapshot=JSON.parse(safeSessionStorage.getItem(key) ?? 'null');
    if(snapshot?.expires > Date.now()) return snapshot;
  } catch { /* An interrupted storage write should not prevent opening Talk. */ }
  return {};
}

function describeCombined(offer:CombinedOffer) {
  return offer.title+' on '+format(parseISO(offer.date),'EEE, MMM d')+' from '+displayAgendaTime(offer.to)+' to '+displayAgendaTime(offer.to,offer.minutes)
    +', with a reminder at '+displayAgendaTime(offer.to,-offer.reminder)+'. Want me to apply those changes?';
}

function describeSecond(proposal:SecondSession) {
  const when = format(parseISO(proposal.date),'EEE, MMM d')+' from '+displayAgendaTime(proposal.time)+' to '+displayAgendaTime(proposal.time,proposal.duration);
  switch (proposal.phase) {
    case 'checking': return 'I still need to check the time for the second '+proposal.title+'. Say “try again.”';
    case 'reviewing': return 'The second '+proposal.title+' is ready to review. Say “review it” to open the draft.';
    case 'cancelling': return 'I need to verify your cancellation. Say “check again” for its status or “try again” to finish cancelling.';
    case 'cancelled': return 'Cancelled. The second '+proposal.title+' won’t be added.';
    case 'saving': return 'I need to check whether the second '+proposal.title+' saved. Say “check again” for its status or “try again” to retry the save.';
    case 'undoing': return 'I need to check whether the undo finished. Say “try again.”';
    case 'edited': return 'The second '+proposal.title+' has changed since I saved it. I left the newer version in place.';
    case 'removed': return 'The second '+proposal.title+' is no longer in Agenda.';
    case 'undone': return 'Undone. I removed the second '+proposal.title+' and left the original in place.';
    case 'saved': return 'Saved a second '+proposal.title+' on '+when+'. You can say “undo it.”';
    case 'offered': return when+' gives you '+proposal.duration+' minutes for '+proposal.title+'. '+(proposal.reviewFirst ? 'Want to review it? You can also say “confirm it” to save the second session here.' : 'Want me to save this as a second session?');
  }
}

export function AgendaConversation({companion,mode,date,options,onClose,onPlan,refreshSources,onReviewOpenTime}:Props) {
  const learning = usePlannerPreferences();
  const queryClient = useQueryClient();
  const proposedInbox = useRef<EditableBlock[]>();
  const appliedInbox = useRef(false);
  const pendingRule = useRef<string>();
  const conversationalReply = useRef(false);
  const lastOutlook = useRef<ReturnType<typeof readDayOutlook>>();
  const [greeting, setGreeting] = useState("");
  const greeted = useRef(false);
  const storageKey = `agenda-pickup-v1:${options.userId}:${date}`;
  const combinedKey='agenda-combined-edit-v1:'+options.userId;
  const [initialCombined]=useState<CombinedOffer|undefined>(()=>{
    try {
      const saved=JSON.parse(safeLocalStorage.getItem(combinedKey) ?? 'null');
      if (saved?.id && saved?.operation && ['offered','saving','cancelling'].includes(saved.phase)) return saved;
    } catch { /* No recoverable proposal. */ }
  });
  const combined=useRef(initialCombined);
  function keepCombined(value?:CombinedOffer) {
    if (value && !safeLocalStorage.setItem(combinedKey,JSON.stringify(value))) throw new Error('I couldn’t keep this proposal on your device.');
    if (!value) safeLocalStorage.removeItem(combinedKey);
    combined.current=value;
  }
  const [restoredSecond] = useState(()=>readSecondSession(options.userId));
  const second = useRef(restoredSecond);
  const [resume] = useState(()=>{
    const pickup=resumePickup(storageKey);
    if (pendingReminder(options.userId)) return {reply:'I still need to verify a reminder. Say “check again” for its status.'} as PickupSession;
    if (initialCombined) return {reply:initialCombined.phase!=='offered' ? 'Say “check again” to see whether the schedule edit saved.' : describeCombined(initialCombined)} as PickupSession;
    return restoredSecond && (!pickup.reply || ['saving','undoing','cancelling','reviewing'].includes(restoredSecond.phase))
      ? {reply:describeSecond(restoredSecond)} as PickupSession : pickup;
  });
  const secondIsTopic=useRef(!!restoredSecond && resume.reply===describeSecond(restoredSecond));
  const [turns,setTurns]=useState<Turn[]>(resume.reply ? [{speaker:'Companion',text:resume.reply}] : []), [input,setInput]=useState(''), [busy,setBusy]=useState(false);
  const active=useRef(true), lock=useRef(false), selected=useRef<string>(resume.selected), move=useRef<Move>(resume.move);
  const [choices,setChoices]=useState<QuestChoice[]>([]);
  const choiceFilters = useRef<string[]>([]);
  const openOffer = useRef<PendingWindow>(resume.window);
  const anchorChoices = useRef<AnchorChoice[]>(resume.choices ?? []);
  const preview = useRef<AgendaPlanPreview | undefined>(resume.preview);
  const created = useRef<CreatedQuest | undefined>(resume.created);
  const fitOffer = useRef<FitOffer>(resume.fit);
  const awaitingActivityClock = useRef<string>();
  const creationContext = useRef<{title:string; duration?:number; awaitingTime?:boolean}>();
  const pending=useRef(''), end=useRef<HTMLDivElement>(null);
  const {updateTask,addTask}=useTaskMutations(date);
  function say(text:string) {
    if (openOffer.current || created.current || preview.current || fitOffer.current || move.current) {
      safeSessionStorage.setItem(storageKey, JSON.stringify({expires:Date.now()+12*3600000,window:openOffer.current,selected:selected.current,fit:fitOffer.current,move:move.current,choices:anchorChoices.current,created:created.current,preview:preview.current,reply:text}));
    } else { safeSessionStorage.removeItem(storageKey); }
    setTurns(t=>[...t,{speaker:'Companion',text}]);
  }
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  useEffect(()=>{end.current?.scrollIntoView?.({block:'nearest'});},[turns,busy]);
  const [expanded, setExpanded] = useState(mode === 'chat');
  const [dictatingReply, setDictatingReply] = useState(false);
  const voice=useVoiceInput({autoStopOnSilence:true, silenceTimeoutMs:1800, onFinalResult:(text, submitRequested)=>{
    if (!active.current) return;
    if (submitRequested && !document.hidden) void send(text);
    else setInput(text);
  },onError:message=>{setDictatingReply(false);say(message);},onNoSpeech:() => {
    if (mode === 'talk' && turns.length === 0) onClose();
    else if (dictatingReply) setDictatingReply(false);
    else say('I didn’t hear anything. Tap the microphone to try again.');
  }});
  const [sessionId] = useState(() => crypto.randomUUID());
  const [plannerRequest, setPlannerRequest] = useState('');
  const lastTurn = turns.at(-1);
  const readAloud = useAgendaReadAloud(options.userId);
  const replyVoice = useAgendaReplyVoice(readAloud.enabled && voice.state === 'idle', lastTurn);
  const draftField = useRef<HTMLTextAreaElement>(null);
  const [starterIndex, setStarterIndex] = useState(0);
  const [messageFocused, setMessageFocused] = useState(false);
  useEffect(() => {
    if (!expanded || messageFocused || input || busy || voice.state !== 'idle') return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setStarterIndex(index => (index + 1) % conversationStarters.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [expanded, messageFocused, input, busy, voice.state]);
  const [openingMic,setOpeningMic]=useState(mode==='talk' && voice.isSupported);
  useEffect(()=>{
    if (mode === 'talk' && !resume.reply) {
      if (voice.isSupported) voice.startRecording();
      else say('Your microphone is unavailable. You can type your question here.');
    }
    setOpeningMic(false);
  },[mode,resume.reply,voice.isSupported,voice.startRecording]);
  // Check an open offer again when Calendar brings the user back, or Agenda syncs.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let current = true;
    async function refreshOffer() {
      const receipt = created.current;
      const pendingWindow = openOffer.current;
      const window = pendingWindow ?? receipt?.window;
      if (document.hidden || lock.current || !window?.afterEvent || !window.anchorId || !window.time) return;
      try {
        const source = {...options, ...await refreshSources()};
        const availability = await loadQuestScheduleAvailability({id:'agenda-open-window',task_text:window.activity,task_date:window.date}, source);
        if (!current || lock.current || openOffer.current !== pendingWindow || (!pendingWindow && created.current !== receipt)) return;
        if (!pendingWindow && receipt) {
          if (availability.incomplete) return;
          const saved = availability.tasks.find(t=>t.id===receipt.id);
          if (!saved || saved.completed || saved.task_date !== receipt.date || saved.scheduled_time?.slice(0,5) !== receipt.time || saved.estimated_duration !== receipt.duration) return;
          const mirrors = linkedScheduleExclusions(saved,availability.tasks,availability.events,source.linkedEvents ?? [],source.timezone);
          const schedule = {...availability,tasks:availability.tasks.filter(t=>t.id!==receipt.id),events:availability.events.filter(e=>!mirrors.has(externalCalendarEventKey(e)))};
          const checked = checkAfterEvent(window,schedule,source.timezone,source.linkedEvents,window.anchorId,receipt.time,window.explicitChoice);
          if (checked.slot?.time === receipt.time) { receipt.changedOffer = undefined; return; }
          if (checked.reply === receipt.changedOffer) return;
          receipt.changedOffer = checked.reply;
          say('Your calendar changed. ' + checked.reply.replace('Want me to schedule it?', 'Your saved quest is still at ' + displayAgendaTime(receipt.time) + '.'));
          return;
        }
        if (availability.incomplete) {
          openOffer.current = {...window,time:undefined};
          say(scheduleReadMessage(availability.issues));
          return;
        }
        const result = checkAfterEvent(window, availability, source.timezone, source.linkedEvents, window.anchorId, window.time, window.explicitChoice);
        if (result.slot?.time === window.time) return;
        anchorChoices.current = result.choices ?? [];
        openOffer.current = {...window, time:result.slot?.time, anchorId:result.anchorId};
        say('Your calendar changed. ' + result.reply);
      } catch { /* Confirmation always performs an independent calendar read. */ }
    }
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => void refreshOffer(), 250); };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener(PLANNER_SYNC_EVENT, refresh);
    return () => {
      current = false; clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener(PLANNER_SYNC_EVENT, refresh);
    };
  }, [options,refreshSources]);
  async function refreshDay(day:string) {
    await Promise.allSettled([syncLocalDailyTasksFromRemote(options.userId,day)]);
    dispatchPlannerSyncFinished();
    for (const key of ['daily-tasks','calendar-tasks']) void queryClient.invalidateQueries({queryKey:[key]});
  }
  useEffect(()=>{
    if (restoredSecond?.phase!=='reviewing') return;
    let current=true;
    void secondSessionAction(restoredSecond,'status').then(state=>{
      if (!current || lock.current || second.current?.operation!==restoredSecond.operation ||
        state==='missing' || state==='reviewing') return;
      const final={...restoredSecond,phase:state};
      rememberSecond(final);
      if (state==='saved') recordChange(options.userId,{kind:'second',key:final.operation,proposal:final});
      say(describeSecond(final));
    }).catch(()=>{ /* The user can request status again when connected. */ });
    return ()=>{current=false;};
  },[restoredSecond,options.userId]);
  function rememberSecond(proposal:SecondSession) {
    persistSecondSession(options.userId,proposal);
    second.current=proposal;
    secondIsTopic.current=true;
  }
  function clearSecond() {
    if (second.current) forgetSecondSession(options.userId,second.current.operation);
    second.current=undefined;
  }
  async function runSecond(proposal:SecondSession, intent:'offer'|'save'|'review'|'undo'|'status'|'cancel') {
    async function finish(phase:'saved'|'undone'|'edited'|'removed'|'cancelled') {
      const final={...proposal,phase};
      rememberSecond(final);
      if (phase==='saved') recordChange(options.userId,{kind:'second',key:proposal.operation,proposal:final});
      else forgetChange(options.userId,proposal.operation);
      move.current=undefined;
      created.current=undefined;
      await Promise.allSettled([syncLocalDailyTasksFromRemote(options.userId,proposal.date)]);
      dispatchPlannerSyncFinished();
      for (const key of ['daily-tasks','calendar-tasks']) void queryClient.invalidateQueries({queryKey:[key]});
      if (active.current) say(describeSecond(final));
    }
    if (intent==='status' || intent==='cancel') {
      if (intent==='cancel') rememberSecond({...proposal,phase:'cancelling'});
      const state=await secondSessionAction(proposal,intent);
      if (state==='missing' || state==='reviewing') {
        say(state==='reviewing' ? 'The review draft is still open. It hasn’t saved.' :
          'I don’t see a saved second '+proposal.title+'. You can retry the save or cancel it.');
        return;
      }
      if (state==='saved' && intent==='status' && proposal.phase==='undoing') {
        say('The second '+proposal.title+' is still saved. Say “try again” to retry the undo.');return;
      }
      await finish(state==='undone' && (intent==='cancel' || proposal.phase==='cancelling' || proposal.phase==='cancelled') ? 'cancelled' : state);
      return;
    }
    if (proposal.phase==='saving' || proposal.phase==='undoing' || proposal.phase==='saved' || proposal.phase==='reviewing' || intent==='undo') {
      const state=await secondSessionAction(proposal,'status');
      if (state==='undone' || state==='edited' || state==='removed') {await finish(state);return;}
      if (state==='missing' && proposal.phase==='saved') {say('I couldn’t find the saved receipt. Check the quest in Agenda.');return;}
      if (state==='saved') {
        if (intent!=='undo' && proposal.phase!=='undoing') {await finish('saved');return;}
      }
      if (intent==='undo' || proposal.phase==='undoing') {
        rememberSecond({...proposal,phase:'undoing'});
        try {
          if (await secondSessionAction(proposal,'undo')!=='undone') throw new Error('I couldn’t verify the undo. Say “try again.”');
        } catch (error) {
          if (error instanceof SecondSessionRejected) rememberSecond({...proposal,phase:'saved'});
          throw error;
        }
        await finish('undone');return;
      }
    }
    const sources={...options,...await refreshSources(),timezone:proposal.zone};
    const available=await loadQuestScheduleAvailability({id:'agenda-open-window',task_text:proposal.title,task_date:proposal.date},sources);
    if (!active.current) return;
    if (available.incomplete) {rememberSecond(['saving','reviewing'].includes(proposal.phase) ? proposal : {...proposal,phase:'checking'});say(scheduleReadMessage(available.issues));return;}
    const slot=findOpenTime({activity:proposal.title,date:proposal.date,duration:proposal.duration,exactTime:proposal.time},available,proposal.zone);
    if ((!slot || slot.time!==proposal.time) && (proposal.phase==='saving' || proposal.phase==='reviewing')) {
      const state=await secondSessionAction(proposal,'cancel');
      if (state==='saved' || state==='edited' || state==='removed') {await finish(state);return;}
      if (state!=='undone') throw new Error('I couldn’t close the earlier proposal. Check again.');
      proposal={...proposal,operation:crypto.randomUUID(),phase:'checking'};
    }
    if (!slot) {
      rememberSecond({...proposal,phase:'checking'});
      say('No full '+proposal.duration+' minutes fit that day. Which other day should I check for '+proposal.title+'?');return;
    }
    if (intent==='offer' || slot.time!==proposal.time) {
      const offered:SecondSession={...proposal,time:slot.time,phase:'offered',operation:slot.time===proposal.time ? proposal.operation : crypto.randomUUID()};
      rememberSecond(offered);
      say((slot.time===proposal.time ? '' : 'That time filled up. ')+describeSecond(offered));return;
    }
    if (intent==='review' && onReviewOpenTime) {
      rememberSecond({...proposal,phase:'reviewing'});
      const result=await secondSessionAction(proposal,'review');
      if (result!=='reviewing') {
        if (result==='missing') throw new Error('I couldn’t open that draft. Try again.');
        await finish(result);return;
      }
      say(describeSecond(second.current!));
      onReviewOpenTime({...slot,proposalId:proposal.operation});return;
    }
    rememberSecond({...proposal,phase:'saving'});
    try {
      const result=await secondSessionAction(proposal,'save');
      if (result==='missing' || result==='reviewing') throw new Error('I couldn’t verify that save. Say “try again.”');
      await finish(result);
    } catch (error) {
      if (error instanceof SecondSessionRejected) rememberSecond({...proposal,phase:'offered'});
      throw error;
    }
  }
  async function handleReminder(attempt:ReminderAttempt,action:'add'|'status'|'cancel') {
    if (action!=='status') keepReminder(options.userId,{...attempt,cancelling:action==='cancel'});
    const {data,error}=await (supabase as SupabaseClient).rpc('companion_reminder_change',{
      p_operation:attempt.operation,p_id:attempt.taskId,p_action:action,p_day:attempt.date,p_time:attempt.time,p_minutes:attempt.minutes
    });
    if (error) throw new Error('I couldn’t verify the reminder. Say “check again” for its status.');
    if (data==='missing') {say('I don’t see a saved reminder. You can retry it or cancel it.');return;}
    keepReminder(options.userId);
    if (data==='existing') {say(attempt.title+' already has that reminder.');return;}
    if (data==='undone') {say('That reminder change is closed.');return;}
    if (data!=='added') {say('The reminder settings changed. Ask me to check them again.');return;}
    recordChange(options.userId,{kind:'reminder',key:attempt.operation,title:attempt.title,date:attempt.date,taskId:attempt.taskId});
    await refreshDay(attempt.date);
    if (action==='cancel') {say('The reminder had already saved. Say “undo the reminder” to remove it.');return;}
    const start=calendarZonedDate(attempt.date,attempt.time,attempt.zone);
    const reminder=calendarLocalParts(new Date(start.getTime()-attempt.minutes*60000),attempt.zone);
    const day=reminder.date===attempt.date ? '' : ' on '+format(parseISO(reminder.date),'EEE, MMM d');
    say('Reminder set for '+displayAgendaTime(reminder.time)+day+', '+attempt.minutes+' minutes before '+attempt.title+'.');
  }
  async function combinedAction(offer:CombinedOffer,action:'inspect'|'save'|'undo'|'status'|'cancel') {
    const {data,error}=await (supabase as SupabaseClient).rpc('companion_combined_edit',{
      p_operation:offer.operation,p_task:offer.id,p_action:action,p_day:offer.date,p_from:offer.from,p_old_minutes:offer.oldMinutes,
      p_to:offer.to,p_minutes:offer.minutes,p_reminder:offer.reminder,p_zone:offer.zone,p_revision:offer.revision
    });
    if (error || !data?.state) throw new Error('I couldn’t verify the schedule edit. Say “check again.”');
    return data as {state:string;revision?:string};
  }
  async function handleCombined(offer:CombinedOffer,action:'inspect'|'save'|'undo'|'status'|'cancel') {
    if (action==='cancel') {
      keepCombined({...offer,phase:'cancelling'});
      const result=await combinedAction(offer,'cancel');
      if (result.state==='undone') {keepCombined();say('Cancelled. I dropped that schedule edit.');return;}
      if (result.state==='saved') {
        recordChange(options.userId,{kind:'schedule',key:offer.operation,offer});keepCombined();
        say('That edit had already saved. You can say “undo it” to restore the previous schedule.');return;
      }
      keepCombined();say('The quest has changed. I left its newer settings in place.');return;
    }
    if (action==='status' || (offer.phase==='saving' && action==='save')) {
      const state=await combinedAction(offer,'status');
      if (state.state==='saved') {
        recordChange(options.userId,{kind:'schedule',key:offer.operation,offer});keepCombined();
        await refreshDay(offer.date);
        say('Saved. '+offer.title+' is at '+displayAgendaTime(offer.to)+' for '+offer.minutes+' minutes with its reminder.');return;
      }
      if (action==='status') {
        if (state.state==='undone') {keepCombined();say('That schedule edit is closed.');return;}
        say(state.state==='missing' ? 'I don’t see a saved schedule edit. Say “try again” to retry it.' : 'This schedule edit has changed. Check Agenda.');return;
      }
    }
    const source={...options,...await refreshSources(),timezone:offer.zone};
    const schedule=await loadQuestScheduleAvailability({id:offer.id,task_text:offer.title,task_date:offer.date},source);
    if (schedule.incomplete) {say(scheduleReadMessage(schedule.issues));return;}
    const row=schedule.tasks.find(item=>item.id===offer.id);
    if (!row || row.completed || row.session_outcome || row.task_date!==offer.date) {say('This quest changed. Check Agenda.');return;}
    const at=action==='undo' ? offer.from : offer.to;
    const minutes=action==='undo' ? offer.oldMinutes : offer.minutes;
    const draft={...row,scheduled_time:at,estimated_duration:minutes,schedule_end_time:null,checkRecurrence:false};
    const excluded=linkedScheduleExclusions(draft,schedule.tasks,schedule.events,source.linkedEvents??[],source.timezone);
    const check=analyzeQuestSchedule(draft,schedule.tasks,schedule.events,source.timezone,excluded,schedule.commitments);
    if (check.invalidTime || check.conflicts.length) {
      say(check.conflicts.length ? 'That overlaps '+check.conflicts[0].title+'. Your schedule is still as it was.' : 'That time is unavailable on this day.');return;
    }
    if (action==='save') keepCombined({...offer,phase:'saving'});
    const result=await combinedAction(offer,action);
    if (result.state==='offered' && result.revision) {
      keepCombined({...offer,revision:result.revision});say(describeCombined(offer));return;
    }
    if (result.state==='saved') {
      recordChange(options.userId,{kind:'schedule',key:offer.operation,offer});keepCombined();await refreshDay(offer.date);
      say('Moved '+offer.title+' to '+displayAgendaTime(offer.to)+' to '+displayAgendaTime(offer.to,offer.minutes)+'. Your reminder is at '+displayAgendaTime(offer.to,-offer.reminder)+'.');return;
    }
    if (result.state==='undone') {
      forgetChange(options.userId,offer.operation);keepCombined();await refreshDay(offer.date);
      say('Undone. I restored the time, duration and reminders for '+offer.title+'.');return;
    }
    keepCombined();
    say(result.state==='conflict' ? 'A booking just filled that time. The changes weren’t applied.' : result.state==='full' ? 'The reminder list is full. Which reminder should we keep?' : 'The quest changed. I left its current settings in place.');
  }
  async function send(raw:string, chosenId?:string, anchorChoiceId?:string) {
    const spoken = raw.trim();
    if (!spoken || lock.current) return;
    let message = spoken;
    // A reply like “the evening one” selects an occurrence for the original request.
    if (!chosenId && choices.length) {
      const selection = spoken.toLowerCase().replace(/[.!?]+$/, '').replace(/^(?:the|my) /,'').replace(/ we were (?:just )?talking about$/,'').replace(/ one$/, '');
      const matches = choices.filter(choice=>matchesQuestChoice(choice,selection));
      if (choices.length === 2 && choices[0].time !== choices[1].time && /^(earlier|later)$/.test(selection)) {
        const sorted = [...choices].sort((a,b)=>a.time.localeCompare(b.time));
        chosenId = sorted[selection === 'earlier' ? 0 : 1].id;
      } else if (matches.length === 1) chosenId = matches[0].id;
      else if (matches.length > 1) {
        choiceFilters.current = [...choiceFilters.current,selection];
        setInput(''); setDictatingReply(false); setChoices(matches);
        setTurns(t=>[...t,{speaker:'You',text:spoken}]);
        say('Which occurrence? '+matches.map(choice=>choice.label).join(' or ')+'?');
        return;
      }
      if (chosenId) message = pending.current;
    }
    const offer = fitOffer.current;
    fitOffer.current = undefined;
    const answer = message.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/,/g, '');
    const unboundClock = awaitingActivityClock.current;
    awaitingActivityClock.current = undefined;
    const clarified = unboundClock ? clarifyOfferActivity(message, unboundClock, date) : undefined;
    const previousWindow: PendingWindow | undefined = openOffer.current ?? clarified;
    openOffer.current = undefined;
    const creation = creationContext.current;
    creationContext.current = undefined;
    const another = /^(?:(?:then|actually)[, ]+)?(?:create|add|schedule|book|make(?: it| that)?) (?:another |a second |a new |a separate )?(?:one|session)(?: instead)?(?: (.+?))?[.!?]*$/i.exec(message);
    const creationTitle = offer?.title ?? creation?.title ?? previousWindow?.activity;
    const creationDuration = offer?.duration ?? creation?.duration ?? previousWindow?.duration;
    const details = another ? another[1] : creation?.awaitingTime ? message : undefined;
    const newQuest = details && creationTitle && /^(?:today|tomorrow|tmrw|day after tomorrow)\b/i.test(details) ? readQuickAdd(`schedule ${creationTitle} ${details}`, creationDuration) : undefined;
    const quick = newQuest || (!another ? readQuickAdd(message) : undefined);
    const refersToQuest = quick && /^(?:it|that|this|(?:that|this|the) quest)$/i.test(quick.activity);
    const revisedQuick = previousWindow && quick && (refersToQuest || quick.activity === previousWindow.activity.toLowerCase())
      ? readQuickAdd(message, previousWindow.duration) : undefined;
    const question = newQuest || (readOpenTimeQuestion(message) ?? (!revisedQuick && !refersToQuest ? quick : undefined));
    const revision = previousWindow && readWindowRevision(message, previousWindow.activity);
    const revisedDay = previousWindow && readOfferDay(revisedQuick?.day ?? message, openTimeDate('today',options.timezone));
    const retry = /^(?:please )?(?:retry|try again|check again)$/.test(answer);
    const awaitingAnchor = anchorChoices.current.length > 0;
    const clockText = revisedDay?.clock ?? (!awaitingAnchor ? readOfferClock(message, previousWindow?.activity ?? offer?.title, previousWindow?.exactTime ?? previousWindow?.time ?? offer?.requestedTime ?? offer?.time) : undefined);
    const requestedClock = revisedQuick?.exactTime ?? (clockText && previousWindow
      ? agendaClock(clockText, previousWindow.time ?? previousWindow.exactTime ?? windowHours(previousWindow.period)[0]) : undefined);
    const anchorId = anchorChoiceId ?? (awaitingAnchor ? chooseAnchor(answer,anchorChoices.current) : undefined);
    const retryChoice = awaitingAnchor && !question && !revision && /^(?:yes|which|the |first|second|earlier|later|at |[0-9])/.test(answer);
    anchorChoices.current = [];
    const agrees = !spoken.endsWith('?') && /^(?:confirm(?: it)?|yes(?: please| do that| go ahead)?|yep|yeah|sure|sounds good|that works|okay|ok|please do|(?:all right |alright |okay |ok )?(?:do that|do it|go ahead))$/.test(answer);
    const singleOccurrence = /^(?:actually )?(?:just this once|(?:only|just) this (?:one|session|occurrence))$/.test(answer);
    const once = singleOccurrence && !spoken.endsWith('?');
    const asksAboutScope = (singleOccurrence && spoken.endsWith('?'))
      || /^(?:does|will|would) (?:that|this|it) (?:change|move|affect) (?:the (?:whole|entire) series|all (?:of them|occurrences)|(?:just|only) this (?:one|session|occurrence))$/.test(answer);
    const direction = /^(?:actually |no )?(?:i meant )?(earlier|later)(?: instead)?$/.exec(answer);
    const correction = offer?.shiftMinutes && direction
      ? {kind:'shift' as const,subject:'it',minutes:Math.abs(offer.shiftMinutes)*(direction[1]==='earlier' ? -1 : 1)} : undefined;
    const affirmative = agrees || !spoken.endsWith('?') && /^(?:schedule it|book it|use that time)$/.test(answer);
    const acceptsInbox = agrees || !spoken.endsWith('?') && /^(?:apply (?:it|those changes)|move them to inbox)$/.test(answer);
    const inbox = proposedInbox.current;
    proposedInbox.current = undefined;
    const followsConversation = conversationalReply.current;
    conversationalReply.current = false;
    const acceptsOffer = offer && (affirmative || (once && (offer.parentId || offer.date))) && !offer.needsCheck;
    const parsedRequest = /^(?:undo it|undo that)$/i.test(spoken) ? {kind:'undo' as const} : readAgendaRequest(message);
    const checksOffer = offer && (correction || clockText || retry || ((affirmative || (once && (offer.parentId || offer.date))) && offer.needsCheck));
    const request = acceptsOffer ? {kind:'move' as const, clock:displayAgendaTime(offer.time)}
      : correction ? correction : checksOffer && parsedRequest.kind !== 'move' ? {kind:'fit' as const, clock:clockText ?? displayAgendaTime(offer.time)}
      : parsedRequest;
    if (request.kind !== 'help') preview.current = undefined;
    setDictatingReply(false);setInput('');setChoices([]);setTurns(t=>[...t,{speaker:'You',text:chosenId && spoken===pending.current ? choices.find(c=>c.id===chosenId)?.label??spoken : spoken}]);
    setPlannerRequest('');
    lock.current=true;setBusy(true);
    try {
      const undoRequest=!spoken.endsWith('?') && /^(?:please )?undo(?: (?:it|that|that booking|the (?:move|reminder|creation|second (?:one|session))))?$/.test(answer);
      const wanted=answer.includes('reminder') ? 'reminder' : answer.includes('move') ? 'move' : answer.includes('booking') ? 'booking'
        : /second|creation/.test(answer) ? 'second' : undefined;
      const history=recentChanges(options.userId);
      const last=undoRequest ? history.slice().reverse().find(change=>!wanted || change.kind===wanted) : undefined;
      const pendingSecond=second.current && ['checking','offered','saving','undoing','cancelling','reviewing'].includes(second.current.phase);
      const useHistory=last && (!pendingSecond || wanted==='reminder' || wanted==='move' || wanted==='booking');
      const uncertainReminder=pendingReminder(options.userId);
      if (uncertainReminder) {
        const cancel=!spoken.endsWith('?') && /^(?:cancel(?: it)?|never mind)$/.test(answer);
        const repeat=!spoken.endsWith('?') && /^(?:retry|try again)$/.test(answer);
        await handleReminder(uncertainReminder,cancel || (repeat && uncertainReminder.cancelling) ? 'cancel' : repeat ? 'add' : 'status');
        return;
      }
      const multi=readCombinedEdit(message);
      if (combined.current) {
        const pendingEdit=combined.current;
        if (/^(?:check again|did it save|is it saved)$/.test(answer)) {
          if (pendingEdit.phase==='offered') say(describeCombined(pendingEdit)); else await handleCombined(pendingEdit,'status');
          return;
        }
        if (pendingEdit.phase==='cancelling' || (pendingEdit.phase==='saving' && /^(?:cancel|cancel it|never mind|don[’']t save it)$/.test(answer) && !spoken.endsWith('?'))) {
          await handleCombined(pendingEdit,pendingEdit.phase==='cancelling' && !retry ? 'status' : 'cancel');return;
        }
        if (!spoken.endsWith('?') && (affirmative || (retry && pendingEdit.phase==='saving'))) {await handleCombined(pendingEdit,'save');return;}
        if (pendingEdit.phase==='saving') {await handleCombined(pendingEdit,'status');return;}
        if (spoken.endsWith('?') && /^(?:save|confirm|apply|yes|undo)/.test(answer)) {say(describeCombined(pendingEdit));return;}
        keepCombined();
        if (/^(?:no|cancel|never mind)$/.test(answer)) {say('Okay. I dropped that edit.');return;}
      }
      if (multi && !pendingSecond) {
        const target=date, source={...options,...await refreshSources()};
        const schedule=await loadQuestScheduleAvailability({id:'agenda-combined-edit',task_text:multi.title,task_date:target},source);
        if (schedule.incomplete) {say(scheduleReadMessage(schedule.issues));return;}
        const matches=schedule.tasks.filter(row=>row.task_date===target && row.scheduled_time && !row.completed && !row.session_outcome &&
          row.task_text.toLowerCase()===multi.title.replace(/^(my|the) /,''));
        if (matches.length!==1) {say(matches.length ? 'Which '+multi.title+' session do you mean? Open its Agenda card to make these changes.' : 'I couldn’t find that session on this day.');return;}
        const row=matches[0], from=row.scheduled_time!.slice(0,5), to=agendaClock(multi.clock,from);
        if (!to || row.is_recurring || row.habit_source_id || source.linkedEvents?.some(link=>link.taskId===row.id)) {
          say('Open this Agenda card to review all three changes together.');return;
        }
        await handleCombined({operation:crypto.randomUUID(),id:row.id,date:target,title:row.task_text,zone:source.timezone,from,
          oldMinutes:resolveTimedTaskDurationMinutes(row.estimated_duration),to,minutes:multi.duration,reminder:multi.reminder,phase:'offered',revision:''},'inspect');
        return;
      }
      if (useHistory && last.kind==='schedule') {await handleCombined(last.offer,'undo');return;}
      if (useHistory && last.kind==='reminder') {
        const {data,error}=await (supabase as SupabaseClient).rpc('companion_reminder_change',{
          p_operation:last.key,p_id:last.taskId,p_action:'undo',p_day:null,p_time:null,p_minutes:null
        });
        if (error) throw new Error('I couldn’t verify the reminder change. Try undo again.');
        if (data!=='undone') {say('The reminder changed since I set it. I left the current settings in place.');return;}
        forgetChange(options.userId,last.key);
        await refreshDay(last.date);
        say('Undone. I restored the previous reminder settings for '+last.title+'.');return;
      }
      if (useHistory && last.kind==='second') {await runSecond(last.proposal,'undo');return;}
      if (useHistory && last.kind==='booking') created.current=last.booking;
      if (useHistory && last.kind==='move') {
        move.current={...last.move,offerCopyAfterUndo:move.current?.id===last.move.id && move.current?.offerCopyAfterUndo};
        created.current=undefined;
      }
      const tracked=useHistory ? undefined : second.current;
      const undoSecond=/^undo(?: (?:it|that|the (?:second (?:one|session)|creation)))?$/.test(answer) && !spoken.endsWith('?');
      const cancelSecond=/^(?:actually )?(?:no|no thanks|cancel(?: it| the save)?|never mind|forget it|(?:don[’']t|do not) (?:add|save|schedule) it)$/.test(answer) && !spoken.endsWith('?');
      const statusSecond=/^(?:please )?(?:check (?:the |my )?(?:last |second )?(?:session|proposal)|check again|check (?:the |its )?status|did (?:it|that) save|was it saved|is it saved|did (?:it|that) (?:cancel|go through))$/.test(answer);
      const asksAboutAction=/^(?:(?:should|can|could|would) (?:i|we|you) (?:save|cancel|undo|review)|(?:save|cancel|undo|review|retry|try again|yes|confirm)\b)/.test(answer)
        && (spoken.endsWith('?') || /^(?:should|can|could|would) /.test(answer));
      if (!tracked && !last && statusSecond && !offer && !previousWindow) {
        const prior=await lastServerProposal();
        if (!prior) {say('I couldn’t find a second-session receipt for your account.');return;}
        if (prior.phase==='reviewing') {rememberSecond(prior);say(describeSecond(prior));return;}
        await runSecond(prior,'status');return;
      }
      if (tracked && (secondIsTopic.current || ['saving','undoing','cancelling','reviewing'].includes(tracked.phase)) && (statusSecond || asksAboutAction)) {
        if (statusSecond && answer==='check again' && ['checking','offered'].includes(tracked.phase)) await runSecond(tracked,'offer');
        else if (statusSecond && !['checking','offered'].includes(tracked.phase)) await runSecond(tracked,'status');
        else say(describeSecond(tracked));
        return;
      }
      if (tracked && tracked.phase==='reviewing') {
        if (cancelSecond) await runSecond(tracked,'cancel');
        else if (undoSecond) await runSecond(tracked,'undo');
        else if (answer==='review it' || affirmative) await runSecond(tracked,'review');
        else await runSecond(tracked,'status');
        return;
      }
      if (tracked && tracked.phase==='cancelling') {
        if (retry || cancelSecond) await runSecond(tracked,'cancel');
        else await runSecond(tracked,'status');
        return;
      }
      if (tracked && (tracked.phase==='saving' || tracked.phase==='undoing')) {
        if (cancelSecond && tracked.phase==='saving') await runSecond(tracked,'cancel');
        else if (retry || undoSecond) await runSecond(tracked,undoSecond || tracked.phase==='undoing' ? 'undo' : 'save');
        else say(describeSecond(tracked));
        return;
      }
      if (tracked && (tracked.phase==='offered' || tracked.phase==='checking')) {
        if (undoSecond || cancelSecond) {
          clearSecond();say('Okay. I dropped the second session.');return;
        }
        if (affirmative || retry || (!spoken.endsWith('?') && /^(?:review it|save it)$/.test(answer))) {
          const review=answer==='review it' || (tracked.reviewFirst && agrees && !answer.startsWith('confirm'));
          await runSecond(tracked,retry || tracked.phase==='checking' ? 'offer' : review ? 'review' : 'save');return;
        }
        const changedDay=readOfferDay(message,openTimeDate('today',tracked.zone));
        if (changedDay && !changedDay.period) {
          const time=changedDay.clock ? agendaClock(changedDay.clock,tracked.time) : tracked.time;
          if (time) {await runSecond({...tracked,operation:crypto.randomUUID(),date:changedDay.date,time},'offer');return;}
        }
        const revisedClock=readOfferClock(message,tracked.title,tracked.time);
        const revisedTime=revisedClock && agendaClock(revisedClock,tracked.time);
        if (revisedTime) {
          await runSecond({...tracked,operation:crypto.randomUUID(),time:revisedTime},'offer');return;
        }
        clearSecond();
      } else if (tracked && !offer && !previousWindow && !preview.current && (undoSecond || (secondIsTopic.current && (retry || affirmative)))) {
        if (tracked.phase==='saved' && (undoSecond || retry || affirmative)) await runSecond(tracked,undoSecond ? 'undo' : 'save');
        else say(describeSecond(tracked));
        return;
      }
      secondIsTopic.current=false;
      if (another && offer?.title && (newQuest?.exactTime || (!details && !offer.existingChoice && !offer.needsCheck))) {
        const proposal:SecondSession={operation:crypto.randomUUID(),original:offer.id,title:offer.title,
          date:newQuest ? openTimeDate(newQuest.day,options.timezone) : offer.date ?? date,
          time:newQuest?.exactTime ?? offer.time,duration:newQuest?.duration ?? offer.duration ?? 30,
          zone:options.timezone,phase:'checking',reviewFirst:!!newQuest && !!onReviewOpenTime};
        rememberSecond(proposal);
        selected.current=undefined;
        await runSecond(proposal,'offer');return;
      }
      if (/^(?:actually |please )*(?:don[’']t|do not) (?:add|create|move|schedule|book)\b/.test(answer)) {
        preview.current = undefined;
        pendingRule.current = undefined;
        say('Okay. I’ll leave it there.'); return;
      }
      if (another && !details && !offer && move.current?.title && move.current.duration) {
        const last=move.current;
        move.current={...last,offerCopyAfterUndo:true};
        say('I already moved '+last.title+' to '+displayAgendaTime(last.to)+'. Say “undo the move” to put it back at '+displayAgendaTime(last.from)+'. Then I can check a second session.');return;
      }
      if (move.current?.offerCopyAfterUndo && request.kind!=='undo') move.current.offerCopyAfterUndo=false;
      if (another && !newQuest) {
        if (!creationTitle) { say('What quest would you like to create, and when?'); return; }
        creationContext.current = {title:creationTitle, duration:creationDuration, awaitingTime:true};
        say(`When would you like a new ${creationTitle} session? You can say “tomorrow at 10 AM.”`); return;
      }
      if ((offer?.parentId || offer?.date) && asksAboutScope) {
        fitOffer.current = offer;
        const day = format(parseISO(offer.date ?? date), 'EEE, MMM d');
        say(`Only the ${offer.title ?? 'quest'} session on ${day} would move to ${displayAgendaTime(offer.time)}. Want me to check that time and move it?`);
        return;
      }
      if (once && !offer?.parentId && !offer?.date) { say('Which occurrence would you like to move?'); return; }
      if (offer?.parentId && /^(?:actually )?(?:the whole series|all of them|every occurrence)$/.test(answer)) {
        say('To change every occurrence, edit the repeating schedule in Agenda.'); return;
      }
      if (inbox && acceptsInbox) {
        if (options.linkedEvents?.some(link=>inbox.some(block=>block.id===link.taskId)) || !await canSyncPlannerFromRemote(options.userId)) {
          say('Let Agenda finish syncing, then ask me to check those blocks again.'); return;
        }
        const {data,error}=await supabase.rpc('companion_unschedule_blocks',{p_zone:options.timezone,p_blocks:inbox.map(({id,revision})=>({id,revision}))});
        if (error || data!==inbox.length) {
          say(error?.code==='P0001' ? 'Those blocks changed. Ask me to check the schedule again.' : 'I couldn’t verify the change. Check Agenda before trying again.');
          return;
        }
        clearSecond();
        appliedInbox.current=true;
        await Promise.allSettled([...new Set(inbox.map(block=>block.day))].map(day=>syncLocalDailyTasksFromRemote(options.userId,day)));
        dispatchPlannerSyncFinished();
        for (const key of ['inbox-tasks','inbox-count']) void queryClient.invalidateQueries({queryKey:[key]});
        say('Moved to Inbox: '+inbox.map(describeBlock).join('; ')+'.'); return;
      }
      if (inbox && /^(?:no|no thanks|not now|cancel|never mind|keep them)$/.test(answer)) {
        say('Okay. I left those blocks where they were.'); return;
      }
      if (appliedInbox.current && acceptsInbox) {say('Those blocks are already in Inbox.');return;}
      appliedInbox.current=false;
      const outlook = readDayOutlook(message,openTimeDate('today',options.timezone),lastOutlook.current);
      lastOutlook.current = outlook;
      if (outlook) {
        selected.current = undefined;
        preview.current = undefined;
        pendingRule.current = undefined;
        const source = {...options,...await refreshSources()};
        const schedule = await loadQuestScheduleAvailability({id:'agenda-outlook',task_text:'',task_date:outlook.date},source);
        if (active.current) say(schedule.incomplete ? scheduleReadMessage(schedule.issues) : describeDayOutlook(outlook,schedule,source.timezone,source.linkedEvents ?? []));
        return;
      }
      if (pendingRule.current && agrees) {
        const rule = pendingRule.current;
        if (!learning.preferences) { say('I couldn’t load your saved preferences. Try again.'); return; }
        await learning.save({explicit_preferences:cleanInterests([rule,...learning.preferences.explicit_preferences])});
        pendingRule.current = undefined;
        say('Remembered. You can change it in Planner Preferences.');
        return;
      }
      if (pendingRule.current && /^(?:no|no thanks|not now|never mind)$/.test(answer)) {
        pendingRule.current = undefined;
        say('Okay. I’ll leave your preferences as they are.'); return;
      }
      pendingRule.current = undefined;
      if (travelRule(message) && message.length <= 120) {
        pendingRule.current = message.trim();
        say('Remember “' + message.trim().replace(/[.!?]+$/,'') + '” for future plans?'); return;
      }
      if (offer && /^(?:actually )?(?:keep (?:the|its) (?:original|current) time|leave it (?:as is|where it is))$/.test(answer)) {
        say(`Okay. I’ll leave ${offer.title ?? 'the quest'} at its current time.`); return;
      }
      if ((offer || previousWindow) && /^(?:actually )?(?:no(?: thanks)?|nope|not yet|not now|leave it|keep it there|cancel|never ?mind|forget it)$/.test(answer)) { say('Okay. I’ll leave it there.'); return; }
      const undoCreation = /^undo(?: (?:it|that|that booking|the quest|the (.+)))?$/.exec(answer);
      if (undoCreation && created.current && undoCreation[1] !== 'move') {
        const receipt=created.current;
        if (undoCreation[1] && undoCreation[1] !== receipt.name.toLowerCase()) {
          say(`The quest I scheduled was ${receipt.name}. Which change do you want to undo?`); return;
        }
        if (spoken.endsWith('?')) {
          say(`To remove ${receipt.name} at ${displayAgendaTime(receipt.time)}, say “undo that booking.”`); return;
        }
        const {data,error}=await (supabase as SupabaseClient).rpc('companion_undo_booking',{p_id:receipt.id});
        if (error || data==='unverified') {say('I couldn’t verify the original booking. I left it in Agenda.');return;}
        if (data==='edited') {say(receipt.name+' changed since I scheduled it. I left those edits in place.');return;}
        if (data!=='removed') throw new Error('I couldn’t verify that undo. Check Agenda.');
        created.current=undefined;
        forgetChange(options.userId,receipt.id);
        await refreshDay(receipt.date);
        say(`Undone. I removed the ${receipt.duration}-minute ${receipt.name.toLowerCase()} I just scheduled.`);
        return;
      }
      if (previousWindow && request.kind === 'remind' &&
          (!request.subject || request.subject.toLowerCase() === previousWindow.activity.toLowerCase())) {
        openOffer.current = previousWindow;
        say(`${previousWindow.activity} is still a proposal. Save the quest first, then I can add its reminder.`); return;
      }
      if (offer?.existingChoice && (affirmative || /^(?:please )?(?:move|change|edit) (?:it|the original|the existing one)$/.test(answer))) {
        fitOffer.current = offer;
        say(affirmative ? `Should I move the existing ${offer.title} or create a separate session?` : `What time should I check for the existing ${offer.title}?`); return;
      }
      if (acceptsOffer && offer.time === offer.current) { say('What time should I check?'); return; }
      if (question || clarified || previousWindow) selected.current = undefined;
      if (question || clarified) preview.current = undefined;
      if (clockText && !previousWindow && !offer && !selected.current && !chosenId) {
        awaitingActivityClock.current = clockText;
        say(`What would you like to schedule at ${clockText}?`); return;
      }
      if (clarified || question || (previousWindow && (revision || requestedClock || revisedDay || retry || affirmative || anchorId || retryChoice))) {
        const target = question ? openTimeDate(question.day, options.timezone) : revisedDay?.date ?? previousWindow!.date;
        const activity = question?.activity ?? previousWindow!.activity;
        const duration = question?.duration ?? revisedQuick?.duration ?? revision?.duration ?? previousWindow!.duration;
        const period = question ? question.period : requestedClock ? undefined : revisedDay?.period ?? revision?.period ?? previousWindow?.period;
        const exactTime = question ? question.exactTime : (revision?.period || revisedDay?.period) ? undefined
          : requestedClock ?? (revisedDay?.sameTime ? previousWindow?.time : undefined)
            ?? previousWindow?.exactTime ?? (revisedDay && !previousWindow?.afterEvent ? previousWindow?.time : undefined);
        const afterEvent = question ? question.afterEvent : previousWindow?.afterEvent;
        const savedTravel = afterEvent && learning.preferences ? preferredTravelMinutes(learning.preferences.explicit_preferences,afterEvent) : undefined;
        const bufferMinutes = question ? question.bufferMinutes ?? savedTravel : revision?.bufferMinutes ?? previousWindow?.bufferMinutes ?? savedTravel;
        const finishBy=question ? question.finishBy : previousWindow?.finishBy;
        const window = {activity, date: target, duration, period, exactTime, afterEvent, bufferMinutes, ...(finishBy ? {finishBy} : {})};
        const source = {...options, ...await refreshSources()};
        const availability = await loadQuestScheduleAvailability({id:'agenda-open-window', task_text:activity, task_date:target}, source);
        if (!active.current) return;
        if (availability.incomplete) {
          openOffer.current = {...(question || revisedDay ? undefined : previousWindow), ...window, time:undefined};
          say(scheduleReadMessage(availability.issues)); return;
        }
        if (afterEvent) {
          const chosen = question || revisedDay ? undefined : anchorId ?? previousWindow?.anchorId;
          const explicitChoice = !!anchorId || (!question && !revisedDay && !!previousWindow?.explicitChoice);
          const result = checkAfterEvent(window, availability, source.timezone, source.linkedEvents, chosen, (affirmative ? previousWindow?.time : undefined) ?? exactTime, explicitChoice);
          if (result.slot && affirmative && chosen && result.slot.time === previousWindow?.time) {
            const slot=result.slot;
            const name=slot.activity.charAt(0).toUpperCase()+slot.activity.slice(1);
            const id=previousWindow.creationId ?? crypto.randomUUID();
            const saved=await addTask({creationId:id,trackCompanionCreation:true,taskText:name,difficulty:'medium',taskDate:slot.date,scheduledTime:slot.time,estimatedDuration:slot.duration,showAddedToast:false});
            if (!saved?.id) {say('I couldn’t verify that quest. Check Agenda before trying again.');return;}
            clearSecond();move.current=undefined;
            created.current={id:saved.id,name,date:slot.date,time:slot.time,duration:slot.duration,window:{...previousWindow,...slot,anchorId:chosen,explicitChoice}};
            recordChange(options.userId,{kind:'booking',key:saved.id,booking:{id:saved.id,name,date:slot.date,time:slot.time,duration:slot.duration}});
            say(saved.queued ? `${name} is saved on this device and waiting to sync.` : `Scheduled ${name} from ${displayAgendaTime(slot.time)} to ${displayAgendaTime(slot.time,slot.duration)}. You can say “undo that.”`);
            return;
          }
          anchorChoices.current = result.choices ?? [];
          if (result.choices || result.anchorId) openOffer.current = {...window,time:result.slot?.time,anchorId:result.anchorId,explicitChoice,creationId:question ? crypto.randomUUID() : previousWindow?.creationId};
          say((affirmative && previousWindow?.time && result.slot && result.slot.time !== previousWindow.time ? 'That time filled up. ' : '') + result.reply);
          return;
        }
        // Check again on confirmation in case another device added the quest after the offer.
        const requestedStart = affirmative ? previousWindow?.time : exactTime;
        if (requestedStart && !newQuest) {
          const matches = availability.tasks.filter(task => {
            if (task.completed || task.session_outcome || task.excluded_from_planner_at
                || task.task_text.trim().toLowerCase() !== activity.trim().toLowerCase()) return false;
            const local = projectQuest(task, source.timezone);
            return local.task_date === target && local.scheduled_time?.slice(0,5) === requestedStart;
          });
          if (matches.length) {
            const existing = matches[0];
            const day = format(parseISO(target), 'EEE, MMM d');
            const at = displayAgendaTime(requestedStart);
            if (matches.length > 1) {
              say(`There are already ${matches.length} ${existing.task_text} sessions on ${day} at ${at}. Open the one you want to edit in Agenda.`);
              return;
            }
            fitOffer.current = {
              existingChoice:true, id:existing.id, date:target, current:requestedStart, time:requestedStart,
              title:existing.task_text, duration:resolveTimedTaskDurationMinutes(existing.estimated_duration),
              parentId:existing.parent_template_id ?? undefined,
            };
            say(`You already have ${existing.task_text} on ${day} at ${at} for ${fitOffer.current.duration} minutes. Want to move it or add a separate session?`);
            return;
          }
        }
        const slot = findOpenTime(window, availability, source.timezone, affirmative ? previousWindow?.time : undefined);
        if (!slot) {
          openOffer.current = window;
          const [start, end] = exactTime && !period ? [exactTime,'00:00'] : windowHours(period);
          say(`I couldn’t find ${duration} free minutes for ${activity} between ${displayAgendaTime(start)} and ${displayAgendaTime(end)} on ${format(parseISO(target), 'EEE, MMM d')}. Would a shorter session work?`);
          return;
        }
        if (affirmative && slot.time === previousWindow?.time && onReviewOpenTime) {
          say(`${slot.activity} is ready to review.`);
          onReviewOpenTime(slot);
          return;
        }
        openOffer.current = slot;
        const shifted = !affirmative && exactTime && exactTime !== slot.time;
        say((shifted ? `${displayAgendaTime(exactTime!)} doesn’t fit. ` : affirmative && previousWindow?.time ? 'That time filled up. ' : '') + describeOpenTime(slot));
        return;
      }
      const leavesPlan = /^(?:change (?:of|the) (?:subject|topic)|(?:can we |let['’]s |i (?:just )?want to )(?:just )?talk(?:\b|$))/i.test(message);
      if (leavesPlan) preview.current = undefined;
      const ongoing = preview.current;
      const complexPlan = /\b(?:running late|lost (?:an?|one|two|some|half)|behind schedule|replan|reshuffle|push .+ back|what can i (?:still )?(?:do|get done)|never schedule|just for today|remember (?:that|to)|protect .+ time|rearrange)\b/i.test(message)
        || (request.kind === 'help' && /\b(?:before|after|between)\b.*\b(?:before|after|between)\b|\b(?:move|shift|push|schedule)\b.*\b(?:and|but|except)\b/i.test(message));
      if (ongoing && /^(?:cancel|never mind|nevermind|forget (?:it|that plan)|discard (?:it|the plan))$/.test(answer)) {
        preview.current = undefined;
        say('Draft cleared.');
        return;
      }
      if (ongoing && affirmative && ongoing.plan.phase === 'review') {
        say('Your proposal is ready. Say “review the plan” to check the changes together.');
        return;
      }
      if (ongoing && /^(?:review(?: (?:it|the plan))?|open (?:the )?planner|remember this)$/.test(answer)) {
        onPlan(message, ongoing);
        return;
      }
      if ((complexPlan && request.kind !== 'shift') || (ongoing && (request.kind === 'help' || affirmative))) {
        const today = openTimeDate('today', options.timezone);
        const target = requestedPlanningDate(message,today) ?? ongoing?.date ?? date;
        const source = {...options,...await refreshSources()};
        const availability = await loadQuestScheduleAvailability({id:'agenda-plan-preview', task_text:'',task_date:target},source);
        if (!active.current) return;
        if (availability.incomplete) { say(scheduleReadMessage(availability.issues)); return; }
        const snapshot = planningSnapshot(availability,target,source.timezone);
        const sameDay = ongoing?.date === target ? ongoing : undefined;
        const history = sameDay?.history.slice(-18) ?? [];
        if (snapshot.busy.length > 200 || message.length > 2000) { say('Let’s narrow this down. Which quest should we plan first?'); return; }
        const {data,error} = await supabase.functions.invoke('cosmiq-quest-planner',{body:{
          structuredDetailsVersion:2, date:target,timezone:source.timezone,message,history,draft:sameDay?.plan ?? null,
          busy:snapshot.busy.map(b=>({id:b.id,title:b.title.slice(0,160),start:new Date(b.start).toISOString(),end:new Date(b.end).toISOString()})),
        }});
        if (!active.current) return;
        if (error || !data?.reply || !Array.isArray(data.quests) || !Array.isArray(data.choices)) {
          say('I couldn’t check that plan just now. Try again.'); return;
        }
        const {plan} = reviewPlannerProposals(data,snapshot.existing);
        preview.current = {date:target,plan,history:[...history,{role:'user',content:message},{role:'assistant',content:plan.reply}]};
        const details = plan.quests.map(q => q.title + ' at ' + displayAgendaTime(q.time) + ' for ' + q.duration + ' minutes.');
        const reply = details.length ? 'Here’s the proposed plan. '+details.join(' ')+' Say “review the plan” to check and save it.'
          : plan.reply + (plan.memory_suggestion ? ' Say “review the plan” to choose whether to remember that.' : '');
        say(reply);
        return;
      }
      if (affirmative && !followsConversation && !offer && !previousWindow && created.current) {say(`${created.current.name} is already scheduled for ${displayAgendaTime(created.current.time)}.`);return;}
      if (affirmative && !followsConversation && !offer && !previousWindow) { say('Which time and quest should I check?'); return; }
      if (/^(?:please )?remind me\b.*\bwhen i (?:get|arrive|leave|reach)\b/i.test(message)) {
        say('Location reminders aren’t available here. I can remind you before a scheduled quest. Which quest and how many minutes before?');
        return;
      }
      if (/^(?:schedule|add|plan) .+\bevery\b/i.test(message)) {
        say('Let’s review that repeat schedule in Quest Planner.');
        setPlannerRequest(message);
        return;
      }
      if (request.kind === 'help' && /\b(?:time|fit|squeeze|room|space)\b/i.test(message) && /\b(?:after|before|between|unless|if|except)\b/i.test(message)) {
        say('What time window should I check, and how many minutes do you need?');
        return;
      }
      if (request.kind === 'help') {
        selected.current = undefined;
        if (!companion?.companionId) { say('What would you like to plan?'); setPlannerRequest(message); return; }
        const scheduleAdvice = /\b(?:schedule|agenda|performance|workload|recommend|trim|cut|remove|taking away|take away|lighten|duplicate|inbox)\b/i.test(message) || followsConversation;
        let editable:EditableBlock[]|undefined;
        if (scheduleAdvice) {
          const result=await supabase.rpc('companion_editable_blocks',{p_zone:options.timezone});
          if (!result.error && result.data) editable=result.data.filter(block=>!options.linkedEvents?.some(link=>link.taskId===block.id));
        }
        const {data, error} = await supabase.functions.invoke('companion-chat', {body:{
          companionId:companion.companionId, sessionId, surface:'journeys', agendaTalk:true, supportsCalendarAdvice:true,
          editableBlocks:editable?.map(({id,title,day,at_time,minutes})=>({id,title:title.slice(0,240),day,at_time,minutes})),
          localToday:openTimeDate('today', options.timezone),
          inputMode:mode === 'talk' ? 'voice' : 'text', currentDate:date,
          currentDateTime:new Date().toISOString(), message,
          conversationHistory:turns.slice(-8).map(t=>({role:t.speaker==='You'?'user':'assistant',content:t.text})),
          journeysContext:{tasks:options.cachedTasks.filter(t=>t.task_date===date).slice(0,60).map(t=>({
            title:t.task_text, taskDate:date, scheduledTime:t.scheduled_time??null,
            estimatedDuration:t.estimated_duration??null, completed:t.completed??false
          }))}
        }});
        if (!active.current) return;
        if (error || !data?.reply) { say('I couldn’t get an answer just now. Please try again.'); return; }
        if (Array.isArray(data.inboxBlockIds) && data.inboxBlockIds.length) {
          const ids=new Set(data.inboxBlockIds);
          const blocks=editable?.filter(block=>ids.has(block.id)) ?? [];
          const duplicateAdvice=/\bduplicat(?:e|es|ed)\b/i.test([message,data.reply,turns.at(-1)?.text].join(' '));
          if (!blocks.length || blocks.length!==ids.size || blocks.length>5 ||
              (duplicateAdvice && blocks.some(block=>!editable?.some(other=>!ids.has(other.id) && sameSlot(block,other))))) {
            conversationalReply.current=true;
            say('I couldn’t verify those exact blocks. Which session would you like to take off the schedule?'); return;
          }
          proposedInbox.current=blocks;
          preview.current=undefined;
          conversationalReply.current=true;
          say('I can move '+blocks.map(describeBlock).join('; ')+' to Inbox. Want me to do that?'); return;
        }
        const suggestion = data.checkWindow;
        if (suggestion && typeof suggestion.activity === 'string' && suggestion.activity.trim() && suggestion.activity.length <= 80
          && Number.isInteger(suggestion.duration) && suggestion.duration > 0 && suggestion.duration <= 840
          && ['today','tomorrow','day after tomorrow'].includes(suggestion.day)
          && [null,'morning','afternoon','evening'].includes(suggestion.period)) {
          const target = openTimeDate(suggestion.day,options.timezone);
          const window = {activity:suggestion.activity.trim(),duration:suggestion.duration,date:target,period:suggestion.period ?? undefined};
          const source = {...options,...await refreshSources()};
          const availability = await loadQuestScheduleAvailability({id:'agenda-advice',task_text:window.activity,task_date:target},source);
          if (!active.current) return;
          if (availability.incomplete) { openOffer.current = window; say(scheduleReadMessage(availability.issues)); return; }
          const slot = findOpenTime(window,availability,source.timezone);
          openOffer.current = slot ?? window;
          say(slot ? describeOpenTime(slot) : `I couldn’t find a full ${window.duration} minutes for ${window.activity} in that window. Want to try a different day?`);
          return;
        }
        conversationalReply.current = true;
        say(data.reply);
        if (data.handoffToPlanner) setPlannerRequest(message);
        return;
      }
      const source={...options,...await refreshSources()};
      const nextTitle = (request.kind === 'fit' || request.kind === 'move') ? request.nextTitle : undefined;
      const pinnedDay = request.kind === 'undo' ? move.current?.date : (acceptsOffer || checksOffer) ? offer?.date : undefined;
      const today = calendarLocalParts(new Date(), source.timezone).date;
      const searchRange = nextTitle ? {
        startDate: format(addDays(parseISO(today), -1), 'yyyy-MM-dd'),
        throughDate: format(addDays(parseISO(today), 59), 'yyyy-MM-dd'),
      } : undefined;
      let targetDay = nextTitle ? today : pinnedDay ?? date;
      const availability = await loadQuestScheduleAvailability({id:'agenda-conversation',task_text:'',task_date:targetDay}, source, searchRange);
      if(!active.current)return;
      if(availability.incomplete){
        if (offer && (acceptsOffer || checksOffer)) {
          const time = correction ? shiftAgendaClock(offer.current, correction.minutes)
            : clockText ? agendaClock(clockText, offer.time) : offer.time;
          if (time) fitOffer.current = {
            ...offer,
            time,
            requestedTime: correction || clockText ? time : offer.requestedTime,
            shiftMinutes: correction?.minutes ?? (clockText ? undefined : offer.shiftMinutes),
            needsCheck: true,
          };
        }
        say(scheduleReadMessage(availability.issues));return;
      }
      const key = (value:string)=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      let nextId: string | undefined;
      if (nextTitle && searchRange) {
        const title = key(nextTitle);
        const activity = title.replace(/ (?:session|quest|occurrence)$/, '');
        const now = Date.now();
        const upcoming = availability.tasks.flatMap(task => {
          if (!task.task_date || !task.scheduled_time || task.completed || task.session_outcome || task.excluded_from_planner_at
              || task.task_date < searchRange.startDate || task.task_date > searchRange.throughDate
              || ![title, activity].includes(key(task.task_text))) return [];
          const start = calendarZonedDate(task.task_date, task.scheduled_time.slice(0,5), task.schedule_timezone || source.timezone).getTime();
          return start > now ? [{ task, start }] : [];
        }).sort((a,b) => a.start - b.start);
        const first = upcoming[0];
        if (!first) {
          creationContext.current = {title:nextTitle.replace(/ (?:session|quest|occurrence)$/i,'') || nextTitle};
          say(`I couldn’t find an upcoming ${nextTitle} in the next 60 days. What would you like to do?`); return;
        }
        if (upcoming[1]?.start === first.start) {
          const local = calendarLocalParts(new Date(first.start), source.timezone);
          say(`Multiple ${nextTitle} entries start on ${format(parseISO(local.date),'EEE, MMM d')} at ${displayAgendaTime(local.time)}. Open the one you want in Agenda to move it.`); return;
        }
        nextId = first.task.id;
        targetDay = first.task.task_date!;
      }
      const nextMove = !!(nextId || pinnedDay);
      const tasks = availability.tasks.filter(t=>t.task_date===targetDay && t.scheduled_time && !t.completed
        && (!nextMove || (!t.session_outcome && !t.excluded_from_planner_at)));
      const lower=message.toLowerCase();
      const subject = request.kind === 'remind' || request.kind === 'shift' ? request.subject
        : /^(?:please )?(?:move|reschedule|shift) (.+?) (?:to|at) /i.exec(message)?.[1]
          ?? /\b(?:work|fit) for (.+?)[?.!]*$/i.exec(message)?.[1]
          ?? /^(?:would|will|does|could|can) (.+?) (?:work|fit) (?:at|around) /i.exec(message)?.[1];
      const explicit = subject && !/^(?:it|that|this|(?:this|that) quest)$/i.test(subject);
      const named = explicit ? tasks.filter(t=>key(t.task_text) === key(subject)
        || key(t.task_text) === key(subject).replace(/^(?:my|the) /,''))
        : tasks.filter(t=>(' '+key(lower)+' ').includes(' '+key(t.task_text)+' '));
      let id=nextId ?? chosenId ?? (acceptsOffer || checksOffer ? offer?.id : undefined) ?? (request.kind==='undo'?move.current?.id:undefined);
      if (!id && explicit && !named.length) {
        selected.current=undefined;
        say('I couldn’t find '+subject+' among the scheduled quests on this day. Try the request with its Agenda title.'); return;
      }
      if(!id && named.length===1)id=named[0].id;
      if(!id && !named.length && !explicit)id=selected.current;
      if(request.kind==='undo' && !move.current){say('There is no move to undo in this conversation.');return;}
      const candidates = explicit || named.length ? named : tasks;
      const displayedChoice = chosenId && choices.find(choice=>choice.id===chosenId);
      if (displayedChoice) {
        const latest = candidates.map(questChoice).filter(choice=>choiceFilters.current.every(filter=>matchesQuestChoice(choice,filter)));
        const selectionChanged = latest.length !== choices.length || choices.some(choice=>
          !latest.some(item=>item.id===choice.id && item.time===choice.time && item.title===choice.title));
        if (selectionChanged) {
          selected.current=undefined;
          setChoices(latest);
          say(latest.length ? 'The schedule changed. Which quest do you mean now? '+latest.map(item=>item.label).join(' or ')+'?'
            : 'The schedule changed. None of those quests are still waiting on this day.');
          return;
        }
      }
      if(!id){
        choiceFilters.current=[];
        if(!candidates.length){say('There are no unfinished, timed quests on this day. Choose a different date in Agenda or add a quest first.');return;}
        const labels=candidates.slice(0,3).map(t=>t.task_text+' at '+displayAgendaTime(t.scheduled_time!));
        say('Which quest do you mean? '+labels.join(', ')+(candidates.length>3?' or another one?':'?'));pending.current=message;
        setChoices(candidates.map(questChoice));return;
      }
      const task=tasks.find(t=>t.id===id);
      if(!task){
        const completed = availability.tasks.find(item=>item.id===id && item.completed);
        say(completed ? `${completed.task_text} is already complete.` : 'That quest is no longer scheduled on this day. Check Agenda and choose it again.');
        selected.current=undefined;return;
      }
      selected.current=task.id;
      const name=task.task_text, current=task.scheduled_time!.slice(0,5);
      if ((acceptsOffer || checksOffer) && current !== offer.current && current !== offer.time) {
        say(`${name} is now at ${displayAgendaTime(current)}. What time should I check?`);
        return;
      }
      // The first card uses a dated exception so future sessions keep their ordinary hours.
      const expectedParent = request.kind === 'undo' ? move.current?.parentId : (acceptsOffer || checksOffer) ? offer?.parentId : undefined;
      const expectedFirst=request.kind==='undo' ? move.current?.firstSession : offer?.firstSession;
      const comparingOccurrence = acceptsOffer || checksOffer || request.kind === 'undo';
      if (comparingOccurrence && (!!expectedFirst!==!!task.is_recurring || (task.parent_template_id ?? undefined) !== expectedParent || (expectedParent && task.is_recurring))) {
        say('This occurrence changed. Check its current schedule in Agenda.'); return;
      }
      const occurrence = !!task.parent_template_id && !task.is_recurring && !task.habit_source_id;
      const firstSession=!!task.is_recurring && !task.parent_template_id && !task.habit_source_id;
      if (firstSession && (request.kind==='remind' || source.linkedEvents?.some(link=>link.taskId===task.id))) {
        say('Open this series in Agenda to change its reminders or its linked event.');return;
      }
      const derivedEnd=shiftAgendaClock(current,resolveTimedTaskDurationMinutes(task.estimated_duration));
      const customEnd=task.schedule_end_time && (!task.schedule_timezone || (!occurrence && task.schedule_end_time.slice(0,5)!==derivedEnd));
      if((task.is_recurring && !firstSession) || task.habit_source_id || customEnd
          || (task.schedule_timezone && task.schedule_timezone!==source.timezone)
          || (occurrence && (request.kind==='remind' || source.linkedEvents?.some(link=>link.taskId===task.id)))){
        say('Use the Agenda card for this recurring or linked schedule.');return;
      }
      if(request.kind==='remind'){
        const {data,error}=await supabase.from('daily_tasks').select('scheduled_time,reminder_enabled,reminder_minutes_before,reminder_offsets_minutes').eq('user_id',options.userId).eq('id',task.id).eq('task_date',targetDay).eq('completed',false).single();
        if(error || !data || data.scheduled_time?.slice(0,5)!==current)throw new Error('Reading the latest quest details failed. Please try again.');
        const offsets=data.reminder_enabled?resolveQuestReminderOffsets({reminderEnabled:true,reminderMinutesBefore:data.reminder_minutes_before,reminderOffsetsMinutes:data.reminder_offsets_minutes}):[];
        if(offsets.includes(request.minutes)){say(name+' already has that reminder.');return;}
        if(offsets.length>=MAX_QUEST_REMINDER_OFFSETS){say('The reminder list is full. Remove an existing reminder from the quest first.');return;}
        if(!active.current)return;
        await handleReminder({operation:crypto.randomUUID(),taskId:task.id,title:name,date:targetDay,time:current,minutes:request.minutes,zone:source.timezone},'add');
        return;
      }
      if(request.kind==='undo' && (move.current?.id!==id || current!==move.current.to)){say('The quest time has changed since that move. I’ll leave its newer time in place.');return;}
      if(request.kind!=='shift' && request.kind!=='fit' && request.kind!=='scheduledFit' && request.kind!=='move' && request.kind!=='undo')return;
      const time=request.kind==='shift'?shiftAgendaClock(current,request.minutes):request.kind==='undo'?move.current!.from:request.kind==='scheduledFit'?current:agendaClock(request.clock,checksOffer ? offer.time : current);
      if(!time){say(request.kind==='shift' ? 'That change crosses midnight. Which date and time do you want?' : 'Which time do you mean? Include AM or PM.');return;}
      if (nextMove && request.kind !== 'undo') {
        if (calendarZonedDate(targetDay,current,source.timezone).getTime() <= Date.now()) {
          say(`That ${name} session has already started. Ask me to find the next one again.`); return;
        }
        if (calendarZonedDate(targetDay,time,source.timezone).getTime() <= Date.now()) {
          say(`That time has already passed on ${format(parseISO(targetDay),'EEE, MMM d')}. Which later time should I check?`);
          fitOffer.current = {id:task.id,date:targetDay,title:name,current,time:current,parentId:task.parent_template_id ?? undefined,needsCheck:true};
          return;
        }
      }
      const duration=resolveTimedTaskDurationMinutes(task.estimated_duration);
      if (nextMove && time === current && request.kind !== 'undo') {
        say(`${name} on ${format(parseISO(targetDay),'EEE, MMM d')} is already scheduled for ${displayAgendaTime(current)} to ${displayAgendaTime(current,duration)}.`); return;
      }
      const draft={...task,scheduled_time:time,schedule_end_time:task.schedule_timezone ? null : task.schedule_end_time,checkRecurrence:false};
      const scope = {...(firstSession ? {firstSession:true} : {}), ...(nextMove || firstSession ? {date:targetDay} : {}), ...(occurrence ? {parentId:task.parent_template_id!} : {})};
      const shiftMinutes = request.kind === 'shift' ? request.minutes : retry ? offer?.shiftMinutes : undefined;
      const excluded=linkedScheduleExclusions(draft,availability.tasks,availability.events,source.linkedEvents??[],source.timezone);
      const result=analyzeQuestSchedule(draft,availability.tasks,availability.events,source.timezone,excluded,availability.commitments);
      const changedDetails = acceptsOffer && ((offer.duration != null && offer.duration !== duration) || (offer.title && offer.title !== name));
      const range=displayAgendaTime(time)+' to '+displayAgendaTime(time,duration);
      if(result.invalidTime){say('That local time is unavailable on this date. Choose another time.');return;}
      if(result.conflicts.length){
        const overlap = `${nextMove ? name+' on '+format(parseISO(targetDay),'EEE, MMM d')+' from ' : ''}${range} overlaps ${result.conflicts[0].title}.`;
        if (request.kind === 'undo') {
          say(`${overlap} ${name} is still at ${displayAgendaTime(current)}.`); return;
        }
        if(result.nextTime) fitOffer.current = {id:task.id,title:name,duration,time:result.nextTime,requestedTime:time,current,...scope,shiftMinutes};
        say(overlap+(result.nextTime ? ` The full ${duration} minutes fit at ${displayAgendaTime(result.nextTime)}. Want to use that time?` : ' Nothing later fits that day.'));
        return;
      }
      if (request.kind === 'shift' || request.kind === 'fit' || request.kind === 'scheduledFit' || changedDetails || ((occurrence || nextMove || firstSession) && request.kind !== 'undo' && !acceptsOffer)) {
        fitOffer.current = {id:task.id,title:name,duration,time,current,...scope,shiftMinutes};
        if (occurrence || nextMove || firstSession) {
          const day = format(parseISO(targetDay),'EEE, MMM d');
          say(`${changedDetails ? 'The quest changed. ' : ''}${name} on ${day} is at ${displayAgendaTime(current)}. Does ${range} work for just this occurrence?`);
          return;
        }
        say(changedDetails ? `The quest changed. ${name} is now ${duration} minutes and fits from ${range}. Want me to schedule it then?` : time === current
          ? `${name} is already set for ${range}. Want to try another time?`
          : `${name} fits from ${range}. Want me to schedule it then?`);
        return;
      }
      if(time===current){say(name+' is already scheduled for '+displayAgendaTime(time)+'.');return;}
      if(!active.current)return;
      let saved:{queued?:boolean};
      if (firstSession) {
        const {data,error}=await (supabase as SupabaseClient).rpc('companion_move_first',{
          p_id:task.id,p_day:targetDay,p_from:current,p_to:time,p_minutes:task.estimated_duration ?? null,p_title:name,p_zone:source.timezone
        });
        if (error || data!=='applied') {say('This session changed. Check its current time in Agenda.');return;}
        await refreshDay(targetDay);
        saved={queued:false};
      } else saved = await updateTask({
        taskId: task.id,
        updates: { scheduled_time: time },
        expectedOccurrence: {
          parentId: task.parent_template_id ?? null, date:targetDay, time: current, title: name,
          duration: task.estimated_duration ?? null, timezone: task.schedule_timezone ?? null,
          end: task.schedule_end_time ?? null,
        },
      });
      clearSecond();
      const previousMove=move.current;
      if(request.kind==='undo')move.current=undefined;
      else {
        created.current=undefined;move.current={id:task.id,from:current,to:time,title:name,duration,...scope};
        if (!saved.queued) recordChange(options.userId,{kind:'move',key:crypto.randomUUID(),move:{...move.current,date:targetDay}});
      }
      if (request.kind==='undo' && last?.kind==='move') forgetChange(options.userId,last.key);
      if (request.kind==='undo' && previousMove?.offerCopyAfterUndo && !saved.queued) {
        const proposal:SecondSession={operation:crypto.randomUUID(),original:task.id,title:name,date:targetDay,time:previousMove.to,
          duration,zone:source.timezone,phase:'checking'};
        rememberSecond(proposal);
        await runSecond(proposal,'offer');return;
      }
      say(saved.queued?'I’ll sync the new time when you’re connected.':request.kind==='undo'?`${name} is back at ${range}. Its reminders move with it.`:(occurrence || nextMove || firstSession)?`Moved only the ${name} session on ${format(parseISO(targetDay),'EEE, MMM d')} to ${range}.`:`Moved ${name} to ${range}.`);
    } catch(error){if(active.current)say(error instanceof Error?error.message:'I couldn’t verify the update. Check Agenda before trying again.');}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  const cutout = companion?.launcherAwayHasTransparentBackground ? companion.launcherAwayImageUrl : null;
  const portrait = cutout ?? companion?.imageUrl;
  const [failedPortraits, setFailedPortraits] = useState<string[]>([]);
  const portraitSrc = [portrait, companion?.imageUrl].find(src => src && !failedPortraits.includes(src));
  const feedbackState = openingMic && voice.state === 'idle' ? 'starting' : voice.state;
  const showGreeting = !expanded && feedbackState !== 'idle' && !voice.transcript && !busy && !turns.length;
  useEffect(() => {
    if (showGreeting && !greeted.current) {
      greeted.current = true;
      setGreeting(getJourneysCompanionLauncherGreeting({ userId: options.userId }));
    }
  }, [showGreeting, options.userId]);
  if (!expanded) {
    const capturing = feedbackState !== 'idle';
    return <section className="companion-listening-bubble" aria-label="Talk to your companion"
      onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
      {!busy && !capturing && !dictatingReply && lastTurn?.speaker === 'Companion' ? <>
        <p className="companion-bubble-reply">{lastTurn.text}</p>
        <div className="companion-reply-actions">
          <button type="button" aria-label={`Open chat: ${lastTurn.text}`} onClick={() => setExpanded(true)}>
            <Maximize2 size={16} aria-hidden="true"/>
          </button>
          {!voice.isSupported && <button type="button" aria-label="Type your message" onClick={()=>setDictatingReply(true)}><Keyboard size={16}/></button>}
          {voice.isSupported && <button type="button" aria-label="Talk back" onClick={() => {
            replyVoice.stop();
            setDictatingReply(true);
            voice.startRecording();
          }}><Mic size={18}/></button>}
          {replyVoice.speaking && <button type="button" aria-label="Stop spoken reply" onClick={replyVoice.stop}><Volume2 size={16}/></button>}
        </div>
      </> : capturing || busy ? <>
        {showGreeting && <span className="companion-listening-greeting">{greeting}</span>}
        <button type="button" className="companion-wave-control" aria-label={busy ? 'Checking your Agenda' : 'Finish speaking'}
          disabled={busy || feedbackState !== 'listening'} onClick={voice.stopRecording}>
          <span className="companion-mini-wave" aria-hidden="true">
            <VoiceWave listening={!busy && feedbackState === 'listening'} level={busy ? 0 : voice.audioLevel || 0}/>
          </span>
        </button>
        {!busy && !voice.transcript && <button type="button" aria-label="Type your message" onClick={()=>{
          voice.cancelRecording();setDictatingReply(true);requestAnimationFrame(()=>draftField.current?.focus());
        }}><Keyboard size={15}/></button>}
        {voice.transcript && <button type="button" className="companion-live-transcript" aria-label="Edit live transcript"
          onClick={() => {
            const words = voice.transcript;
            voice.cancelRecording();
            setInput(words);
            requestAnimationFrame(() => draftField.current?.focus());
          }}>{voice.transcript}</button>}
        {!busy && voice.transcript && <button type="button" className="companion-live-send" aria-label="Send message"
          onClick={voice.submitRecording}><Send size={17}/></button>}
      </> : <form onSubmit={event => { event.preventDefault(); void send(input); }}>
        <div className="companion-transcript-editor">
          <span aria-hidden="true">{input + ' '}</span>
          <textarea ref={draftField} aria-label="Edit your message" rows={1} value={input}
            onChange={event => setInput(event.target.value)} />
        </div>
        <button type="submit" aria-label="Send message" disabled={!input.trim()}><Send size={17}/></button>
      </form>}
      {!busy && (capturing || dictatingReply || lastTurn?.speaker !== 'Companion') && <button type="button" className="companion-talk-cancel" aria-label="Cancel Talk"
        onClick={() => { voice.cancelRecording(); if (dictatingReply) { setInput(''); setDictatingReply(false); } else onClose(); }}><X size={14}/></button>}
    </section>;
  }
  return <Dialog open onOpenChange={open=>{if(!open && !lock.current){if(mode==='talk'){voice.cancelRecording();setMessageFocused(false);setExpanded(false);setDictatingReply(!!input.trim());}else onClose();}}}><DialogContent onOpenAutoFocus={e=>e.preventDefault()} className={`agenda-conversation flex max-h-[85dvh] flex-col rounded-2xl ${mode==='talk'?'data-[state=open]:animate-none':''}`}>
    <header className="agenda-conversation-heading">
      {portraitSrc && (
        <CompanionImage src={portraitSrc} alt="" className="agenda-conversation-portrait"
          fit={portraitSrc === cutout ? 'contain' : 'cover'} element={companion?.element}
          focalX={portraitSrc === cutout ? companion?.launcherAwayFocalX : companion?.focalX}
          focalY={portraitSrc === cutout ? companion?.launcherAwayFocalY : companion?.focalY}
          onError={() => setFailedPortraits(failed => [...failed, portraitSrc])} />
      )}
      <div><DialogTitle>{companion?.companionLabel || 'Your companion'} says</DialogTitle>
    <DialogDescription>{format(parseISO(date),'EEEE, MMMM d')}</DialogDescription></div></header>
    <div role="log" className="min-h-0 space-y-3 overflow-y-auto">

      {turns.map((t,i)=><p key={i} className={t.speaker==='You'?'ml-8 rounded-xl bg-muted p-3':'pr-4'}><span className="sr-only">{t.speaker === 'Companion' ? companion?.companionLabel ?? 'Companion' : 'You'}. </span>{t.text}</p>)}
      {anchorChoices.current.map(c=><Button key={c.id} variant="outline" onClick={()=>void send(c.title+" at "+displayAgendaTime(c.time),undefined,c.id)}>{c.title} at {displayAgendaTime(c.time)}</Button>)}
      {choices.map(c=><Button key={c.id} variant="outline" onClick={()=>void send(pending.current,c.id)}>{c.label}</Button>)}
      {busy&&<p role="status">Checking your Agenda…</p>}<div ref={end}/>
    </div>
    {move.current&&<Button variant="outline" disabled={busy} onClick={()=>void send('Undo the move')}>Undo the move</Button>}
    {plannerRequest && <Button variant="outline" onClick={()=>onPlan(plannerRequest)}>Open Quest Planner</Button>}
    {replyVoice.speaking && <Button size="icon" variant="ghost" aria-label="Stop spoken reply" onClick={replyVoice.stop}><Volume2/></Button>}
    {feedbackState === 'idle' && <form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();void send(input);}}>
      <input aria-label="Schedule message" className="min-w-0 flex-1 rounded-xl border bg-background p-3" placeholder={conversationStarters[starterIndex]} onFocus={()=>setMessageFocused(true)} onBlur={()=>setMessageFocused(false)} value={input} maxLength={500} onChange={e=>setInput(e.target.value)} disabled={busy}/>
      {voice.isSupported&&<Button type="button" size="icon" variant="ghost" aria-label="Dictate schedule message" disabled={busy} onClick={()=>{replyVoice.stop();voice.toggleRecording();}}><Mic/></Button>}
      <Button size="icon" type="submit" aria-label="Send schedule message" disabled={busy||voice.isRecording||!input.trim()}><Send/></Button>
    </form>}<VoiceInputFeedback {...voice} state={feedbackState} onStop={voice.stopRecording} onCancel={voice.cancelRecording} onSend={voice.submitRecording} sendDisabled={busy}/>
  </DialogContent></Dialog>;
}
