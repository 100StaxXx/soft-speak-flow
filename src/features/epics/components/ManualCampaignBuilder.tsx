import { ManualMilestones } from "./ManualMilestones";
import {useCampaignScheduleReview} from '@/hooks/useCampaignScheduleReview';
import { useEffect, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { ArrowDown, ArrowUp, ChevronLeft, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { manualReviewItems, buildManualCampaign, isManualCampaignDraft, newManualCampaign, newManualTask, type ManualCampaignDraft, type ManualCampaignInput, type ManualCampaignTask } from "@/features/epics/manualCampaign";
import { useManualCampaignCreation } from "@/hooks/useManualCampaignCreation";

const fieldClass = "mt-1 min-h-11 min-w-0 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-base";
const smallButton = "h-11 w-11 rounded-full text-muted-foreground hover:bg-white/10";

/** The manual branch inside Pathfinder; deliberately not another dialog. */
export function ManualCampaignBuilder({ userId, onCreated, initialDraft, initialGoal = "", initialDeadline = "", onBack, onDraftChange, onReviewChange, onSavingChange }: {
  userId: string; initialDraft?: ManualCampaignDraft | null; initialGoal?: string; initialDeadline?: string;
  onBack: (draft: ManualCampaignDraft) => void;
  onDraftChange?: (draft: ManualCampaignDraft) => void;
  onReviewChange?: (reviewing: boolean) => void;
  onSavingChange?: (saving: boolean) => void;
  onCreated: (title: string, tasks: { title: string }[]) => void;
}) {
  const storageKey = `cosmiq:manual-campaign:${userId}`;
  const [draft, setDraft] = useState<ManualCampaignDraft>(() => {
    if (initialDraft) return initialDraft;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (isManualCampaignDraft(saved) && (!initialGoal || saved.title === initialGoal)) {
        return { ...saved, title: initialGoal || saved.title, endDate: initialDeadline || saved.endDate };
      }
    } catch { /* A missing draft must not prevent opening the builder. */ }
    return { ...newManualCampaign(), title: initialGoal, endDate: initialDeadline };
  });
  const [review, setReview] = useState<ManualCampaignInput | null>(null);
  const [error, setError] = useState("");
  const save = useManualCampaignCreation();
  const scheduleReview = useCampaignScheduleReview(userId);
  const saving = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* Private browsing can disable storage. */ }
    onDraftChange?.(draft);
  }, [draft, storageKey, onDraftChange]);
  useEffect(() => { onReviewChange?.(Boolean(review)); }, [review, onReviewChange]);
  useEffect(() => { scrollRef.current?.scrollTo?.({ top: 0 }); }, [review]);
  const updateTask = (id: string, patch: Partial<ManualCampaignTask>) => setDraft(current => ({ ...current, tasks: current.tasks.map(task => task.id === id ? { ...task, ...patch } : task) }));
  const moveTask = (index: number, direction: number) => setDraft(current => {
    const tasks = [...current.tasks];
    [tasks[index], tasks[index + direction]] = [tasks[index + direction], tasks[index]];
    return { ...current, tasks };
  });
  const reviewItems = review ? manualReviewItems(review.tasks) : [];
  const submit = async () => {
    if (!review || saving.current) return;
    saving.current = true;
    onSavingChange?.(true);
    setError("");
    try {
      const checked = await scheduleReview.review(review.tasks.map((task,index)=>({id:`manual-draft-${index}`,task_text:task.title,task_date:task.date,scheduled_time:task.time,estimated_duration:task.minutes})));
      if (!checked) {
        setError('Your campaign draft is still here. Choose Edit to change a time, or Create campaign to check again.');
        return;
      }
      const approved={...review,tasks:review.tasks.map((task,index)=>({...task,time:checked[index].scheduled_time!}))};
      setReview(approved);
      await save.mutateAsync(approved);
      try { sessionStorage.removeItem(storageKey); } catch { /* optional cache */ }
      onCreated(approved.title, manualReviewItems(approved.tasks).map(group => group[0]));
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : typeof failure === "object" && failure && "message" in failure ? String(failure.message) : "Could not save. Your draft is safe. Please retry.";
      setError(message);
    } finally { saving.current = false; onSavingChange?.(false); }
  };
  if (scheduleReview.conflictDialog) return scheduleReview.conflictDialog;
  return <div className="flex h-full min-h-0 flex-col text-slate-100" style={{ colorScheme: "dark" }} data-testid="pathfinder-manual-tasks">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        <p className="mb-4 text-sm text-slate-300">{review ? "Check your tasks and times. Nothing is saved until you confirm." : "Pick the tasks, dates, and times. You’re in charge."}</p>
        {!review ? <div className="space-y-5">
          <label className="block text-sm">Campaign name<Input className={fieldClass} maxLength={120} value={draft.title} placeholder="Prepare for my first 5K" onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0 text-sm">Start date<input className={fieldClass} type="date" value={draft.startDate} onChange={event => setDraft({ ...draft, startDate: event.target.value })} /></label>
            <label className="min-w-0 text-sm">Target date <span className="text-xs text-slate-400">optional</span><input className={fieldClass} type="date" min={draft.startDate} value={draft.endDate} onChange={event => setDraft({ ...draft, endDate: event.target.value })} /></label>
          </div>
          <details className="text-sm text-slate-300"><summary className="cursor-pointer py-2">Add a description</summary><textarea aria-label="Campaign description" className={`${fieldClass} min-h-20 py-2`} maxLength={2000} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></details>
          <div className="space-y-4">
            {draft.tasks.map((task, index) => <fieldset key={task.id} className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              <legend className="px-2 text-sm text-amber-100">Task {index + 1}</legend>
              <label className="block text-sm">Task name<Input className={fieldClass} maxLength={240} value={task.title} placeholder="An easy run" onChange={event => updateTask(task.id, { title: event.target.value })} /></label>
              <label className="mt-3 block text-sm">Date<input className={fieldClass} type="date" min={draft.startDate} value={task.date} onChange={event => updateTask(task.id, { date: event.target.value, repeatUntil: task.repeatUntil < event.target.value ? event.target.value : task.repeatUntil })} /></label>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="min-w-0 text-sm">Time<input className={fieldClass} type="time" value={task.time} onChange={event => updateTask(task.id, { time: event.target.value })} /></label>
                <label className="min-w-0 text-sm">Minutes<input className={fieldClass} type="number" min={1} max={1440} value={task.minutes || ""} onChange={event => updateTask(task.id, { minutes: Number(event.target.value) })} /></label>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="min-w-0 text-sm">Repeat<select className={fieldClass} value={task.repeat} onChange={event => updateTask(task.id, { repeat: event.target.value as ManualCampaignTask["repeat"] })}><option value="none">Doesn’t repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
                {task.repeat !== "none" && <label className="min-w-0 text-sm">Repeat through<input className={fieldClass} type="date" min={task.date} value={task.repeatUntil} onChange={event => updateTask(task.id, { repeatUntil: event.target.value })} /></label>}
              </div>
              <details className="mt-2 text-sm text-slate-300"><summary className="cursor-pointer py-2">Task notes</summary><textarea className={`${fieldClass} py-2`} aria-label={`Notes for task ${index + 1}`} value={task.notes} maxLength={2000} onChange={event => updateTask(task.id, { notes: event.target.value })} /></details>
              <div className="mt-1 flex justify-end">
                <button type="button" className={smallButton} aria-label={`Move task ${index + 1} up`} disabled={index === 0} onClick={() => moveTask(index, -1)}><ArrowUp className="mx-auto h-4 w-4" /></button>
                <button type="button" className={smallButton} aria-label={`Move task ${index + 1} down`} disabled={index === draft.tasks.length - 1} onClick={() => moveTask(index, 1)}><ArrowDown className="mx-auto h-4 w-4" /></button>
                <button type="button" className={smallButton} aria-label={`Duplicate task ${index + 1}`} disabled={draft.tasks.length >= 100} onClick={() => setDraft({ ...draft, tasks: [...draft.tasks.slice(0, index + 1), { ...task, id: crypto.randomUUID() }, ...draft.tasks.slice(index + 1)] })}><Copy className="mx-auto h-4 w-4" /></button>
                <button type="button" className={smallButton} aria-label={`Remove task ${index + 1}`} onClick={() => setDraft({ ...draft, tasks: draft.tasks.filter(item => item.id !== task.id) })}><Trash2 className="mx-auto h-4 w-4" /></button>
              </div>
            </fieldset>)}
          </div>
          <Button variant="outline" className="min-h-11 w-full rounded-xl" disabled={draft.tasks.length >= 100} onClick={() => setDraft({ ...draft, tasks: [...draft.tasks, newManualTask(draft.startDate)] })}><Plus className="mr-2 h-4 w-4" />Add task</Button>
          <ManualMilestones milestones={draft.milestones ?? []} tasks={draft.tasks} start={draft.startDate} end={draft.endDate}
            onChange={milestones => setDraft(current => ({ ...current, milestones }))} />
        </div> : <div className="space-y-4">
          <div><h3 className="text-lg font-semibold">{review.title}</h3><p className="mt-1 text-sm text-slate-300">{format(parseISO(review.start_date), "MMM d, yyyy")} to {format(parseISO(review.end_date), "MMM d, yyyy")} · {reviewItems.length} scheduled {reviewItems.length === 1 ? "task" : "tasks"}</p>{review.description && <p className="mt-2 text-sm">{review.description}</p>}</div>
          <ol className="space-y-2">{reviewItems.map(([task,...repeats], index) => <li key={index} className="rounded-xl border border-white/10 bg-white/5 p-3"><p className="font-medium">{index + 1}. {task.title}</p><p className="mt-1 text-sm text-slate-300">{format(parseISO(task.date), "EEE, MMM d")} at {task.time} · {task.minutes} min{repeats.length > 0 && ` · ${repeats.length + 1} dates through ${format(parseISO(repeats[repeats.length - 1].date), "MMM d")}`}</p>{task.notes && <p className="mt-1 text-sm text-slate-400">{task.notes}</p>}</li>)}</ol>
          {review.milestones.length > 0 && <section aria-label="Milestones to create">
            <h3 className="font-semibold">Milestones</h3>
            <ol>{review.milestones.map(m => <li key={m.id} className="mt-2">
              <strong>{m.title}</strong>{m.target_date && <span> · {format(parseISO(m.target_date), "MMM d")}</span>}
              {m.done_when && <p>{m.done_when}</p>}
              <p className="text-sm text-slate-300">{m.target_count === null ? "Confirm this outcome yourself" : `${m.target_count} completed tasks`}</p>
              {!!m.helper_positions?.length && <p>Preparation: {[...new Set(m.helper_positions.map(i=>review.tasks[i].title))].join(", ")}</p>}
              {m.task_positions.length > 0 && <p className="text-sm">{[...new Set(m.task_positions.map(i => review.tasks[i].title))].join(", ")}</p>}
            </li>)}</ol></section>}
          <p className="text-xs text-slate-400">Before saving, we check these dates against your quests and connected calendars. You choose whether to move or keep any overlap.</p>
        </div>}
      </div>
      <div className="pathfinder-footer shrink-0 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" data-testid="pathfinder-footer">
        {error && <p role="alert" className="mb-3 text-sm text-rose-200">{error}</p>}
        <div className="flex gap-2">
          <Button variant="ghost" className="min-h-11 rounded-full" disabled={save.isPending || scheduleReview.checking} onClick={() => { if (saving.current) return; if (review) { setReview(null); setError(""); } else { onBack(draft); } }}><ChevronLeft className="mr-1 h-4 w-4" />{review ? "Edit" : "Back"}</Button>
          <Button className="celebration-done min-h-11 flex-1 rounded-full hover:brightness-105" disabled={save.isPending || scheduleReview.checking} onClick={() => {
            if (review) { void submit(); return; }
            try { setReview(buildManualCampaign(draft)); setError(""); } catch (failure) { setError((failure as Error).message); }
          }}>{(save.isPending || scheduleReview.checking) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{scheduleReview.checking ? "Checking times…" : save.isPending ? "Saving…" : review ? "Create campaign" : "Review campaign"}</Button>
        </div>
      </div>
    </div>;
}
