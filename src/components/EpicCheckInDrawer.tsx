import { RitualTimeSuggestion } from "@/features/campaign-plan/RitualTimeSuggestion";
import { ritualWeekdayLabel } from '@/shared/ritualCadence';
import type { RitualSuggestion } from '@/features/campaign-plan/ritualSuggestions';
import { memo, useState, useMemo, useRef, useEffect, type CSSProperties } from "react";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Loader2, Pencil, Plus, Settings2, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EditRitualSheet, type RitualData } from "@/components/EditRitualSheet";
import { HabitDifficultySelector } from "@/components/HabitDifficultySelector";
import { FrequencyPicker } from "@/components/FrequencyPicker";
import { toast } from "@/components/ui/sonner";
import { format, parseISO } from "date-fns";
import { useHabitSurfacing } from "@/hooks/useHabitSurfacing";
import { useTaskMutations } from "@/hooks/useTaskMutations";
import { useEpics } from "@/hooks/useEpics";
import { useCompanion } from "@/hooks/useCompanion";
import { useRitualUpdate } from "@/hooks/useRitualUpdate";
import { COMPANION_FROSTED_PLANNER_DARK_CLASS, getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";
import { isHabitScheduledForDate, formatScheduleLabel } from "@/utils/habitSchedule";
import { getNextRitualDate, normalizeRitualSettings, type PlannedRitual, type RitualSettings } from "@/utils/ritualPlan";
import { useLocalDay } from "@/hooks/useLocalDay";
import { getHabitXP } from "@/config/xpRewards";
import { formatTime12 } from "@/components/quest-shared";

export interface GoalRitual extends PlannedRitual {
  description?: string | null;
  difficulty: string;
  category?: "mind" | "body" | "soul" | null;
  reminder_enabled?: boolean | null;
  reminder_minutes_before?: number | null;
}
interface EpicCheckInDrawerProps {
  inline?: boolean; suggestions?: RitualSuggestion[];
  epicId: string; habits: GoalRitual[]; isActive: boolean;
  onAdjustPlan?: () => void; showAdjustPlan?: boolean;
  renderTrigger?: (todayCount: number, completedCount: number) => React.ReactNode;
  companionFrostedThemeStyle?: CSSProperties;
}

export const EpicCheckInDrawer = memo(function EpicCheckInDrawer({ inline = false, suggestions = [], epicId, habits, isActive, onAdjustPlan, showAdjustPlan, renderTrigger, companionFrostedThemeStyle }: EpicCheckInDrawerProps) {
  const [open, setOpen] = useState(false);
  const [editingRitual, setEditingRitual] = useState<RitualData | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState(15);
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [days, setDays] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const [failures, setFailures] = useState<Record<string, string>>({});
  const locks = useRef(new Set<string>());
  const [moveId, setMoveId] = useState<string | null>(null);
  const [moveDate, setMoveDate] = useState("");
  const { companion } = useCompanion();
  const { createCampaignRitual, deleteCampaignRitual } = useEpics({ enabled: false });
  const { saveRitual } = useRitualUpdate();
  const taskDate = useLocalDay(true);
  const { surfacedHabits, surfaceHabitAsync, error: surfacingError } = useHabitSurfacing();
  const { toggleTaskAsync } = useTaskMutations(taskDate);
  const theme = companionFrostedThemeStyle ?? getCompanionFrostedThemeStyle(companion?.favorite_color);
  const states = useMemo(() => new Map(surfacedHabits.map(h => [h.habit_id, h])), [surfacedHabits]);
  useEffect(() => {
    setOptimistic(current => {
      const entries = Object.entries(current).filter(([id, value]) => states.get(id)?.is_completed !== value);
      return entries.length === Object.keys(current).length ? current : Object.fromEntries(entries);
    });
  }, [states]);
  useEffect(() => { setOptimistic({}); setFailures({}); setMoveId(null); }, [taskDate]);
  const done = (id: string) => optimistic[id] ?? states.get(id)?.is_completed ?? false;
  const day = parseISO(taskDate);
  const today = habits.filter(h => isHabitScheduledForDate(h, day, (day.getDay() + 6) % 7));
  const completedCount = today.filter(h => done(h.id)).length;

  const run = async (id: string, action: () => Promise<void>) => {
    if (locks.current.has(id)) return;
    locks.current.add(id);
    setPending(v => ({ ...v, [id]: true }));
    setFailures(v => ({ ...v, [id]: "" }));
    try { await action(); }
    catch (error) {
      setFailures(v => ({ ...v, [id]: error instanceof Error ? error.message : "Couldn't save. Please try again." }));
    } finally { locks.current.delete(id); setPending(v => ({ ...v, [id]: false })); }
  };
  const toggle = (habit: GoalRitual) => void run(habit.id, async () => {
    const wasDone = done(habit.id);
    setOptimistic(v => ({ ...v, [habit.id]: !wasDone }));
    try {
      const taskId = states.get(habit.id)?.task_id ?? (await surfaceHabitAsync(habit.id)).id;
      await toggleTaskAsync({ taskId, completed: !wasDone, forceUndo: wasDone, xpReward: getHabitXP(habit.difficulty === "easy" || habit.difficulty === "hard" ? habit.difficulty : "medium"),
        completionFeedback: { completionSource: "ritual", firstRitualToday: completedCount === 0, completedAllRituals: completedCount === today.length - 1 } });
      if (wasDone) toast.success("Ritual completion undone");
    } catch (error) { setOptimistic(v => ({ ...v, [habit.id]: wasDone })); throw error; }
  });
  const updateSettings = (habit: GoalRitual, settings: RitualSettings) => void run(habit.id, async () => {
    const result = await saveRitual({ habitId: habit.id, title: habit.title, description: habit.description, difficulty: habit.difficulty,
      frequency: habit.frequency || "daily", customDays: habit.custom_days, customMonthDays: habit.custom_month_days,
      estimatedMinutes: habit.estimated_minutes, preferredTime: habit.preferred_time, category: habit.category,
      reminderEnabled: habit.reminder_enabled, reminderMinutesBefore: habit.reminder_minutes_before, settings });
    setMoveId(null);
    toast.success(result.queued ? "Change saved offline — sync pending" : "Ritual schedule updated");
  });
  const add = async () => {
    if (!title.trim() || creating || !days.length || !Number.isInteger(minutes) || minutes < 5 || minutes > 240) return;
    setCreating(true);
    try {
      await createCampaignRitual({ epicId, title: title.trim(), difficulty, frequency: days.length === 7 ? "daily" : "custom", customDays: days, estimatedMinutes: minutes, description, preferredTime: null });
      setAdding(false); setTitle("");
    } catch { toast.error("Couldn't add ritual. Your draft is still here."); }
    finally { setCreating(false); }
  };
  const edit = (habit: GoalRitual) => setEditingRitual({ ...habit, habitId: habit.id, frequency: habit.frequency ?? "daily" });
  const renderRow = (habit: GoalRitual, checkable: boolean) => {
    const completed = done(habit.id), busy = pending[habit.id];
    const settings = normalizeRitualSettings(habit.ritual_settings);
    const exception = settings.exceptions?.[taskDate];
    const next = getNextRitualDate(habit, day);
    return <div key={habit.id} className="story-panel p-3 text-foreground" data-testid={`ritual-row-${habit.id}`}>
      <div className="flex items-center gap-2">
        {checkable && <button type="button" role="checkbox" aria-checked={completed} aria-label={`${completed ? "Undo completion of" : "Complete"} ${habit.title}`}
          disabled={busy} onClick={() => toggle(habit)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl touch-manipulation focus-visible:ring-2 focus-visible:ring-primary">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : completed ? <Check className="h-6 w-6 text-emerald-400" /> : <span className="h-6 w-6 rounded-full border-2 border-primary" />}
        </button>}
        <div className="min-w-0 flex-1"><p className={cn("text-sm font-semibold", completed && "text-muted-foreground line-through")}>{habit.title}</p>
          <p className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {habit.preferred_time && <span>{formatTime12(habit.preferred_time)}</span>}{habit.estimated_minutes && <span>{habit.estimated_minutes} min</span>}
            <span>{settings.paused ? "Paused" : exception?.kind === "skip" ? "Skipped today" : exception?.kind === "move" ? `Moved to ${format(parseISO(exception.to!), "MMM d")}` : !checkable && next ? `Next ${format(next, "EEE, MMM d")}` : formatScheduleLabel(habit)}</span>
          </p>
        </div>
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`Edit ${habit.title}`} onClick={() => edit(habit)}><Pencil className="h-4 w-4" /></Button>
      </div>
      {habit.description && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{habit.description}</p>}
      {!completed && <details open={inline ? undefined : true}><summary className={inline ? "min-h-11 cursor-pointer py-3 text-xs text-sky-200" : "hidden"}>Schedule options</summary><div className="mt-2 flex flex-wrap gap-1">
        {checkable && <><Button variant="ghost" className="min-h-11 text-xs" disabled={busy} onClick={() => updateSettings(habit, { ...settings, exceptions: { ...settings.exceptions, [taskDate]: { kind: "skip" } } })}>Skip today</Button>
          <Button variant="ghost" className="min-h-11 text-xs" disabled={busy} onClick={() => { setMoveId(habit.id); setMoveDate(""); }}>Move today</Button></>}
        {exception && exception.kind !== "clear" && <Button variant="ghost" className="min-h-11 text-xs" disabled={busy} onClick={() => updateSettings(habit, { ...settings, exceptions: { ...settings.exceptions, [taskDate]: { kind: "clear" } } })}><Undo2 className="mr-1 h-3 w-3" />Restore today</Button>}
        <Button variant="ghost" className="min-h-11 text-xs" disabled={busy} onClick={() => updateSettings(habit, { ...settings, paused: !settings.paused })}>{settings.paused ? "Resume ritual" : "Pause ritual"}</Button>
      </div></details>}
      {moveId === habit.id && <div className="mt-2 space-y-2 rounded-xl bg-secondary/40 p-3">
        <label className="text-sm" htmlFor={`move-${habit.id}`}>Move this occurrence to</label>
        <Input id={`move-${habit.id}`} type="date" min={taskDate} value={moveDate} onChange={e => setMoveDate(e.target.value)} />
        <p className="text-xs text-muted-foreground">Only today's occurrence moves. Your regular schedule stays the same.</p>
        {moveDate && isHabitScheduledForDate(habit, parseISO(moveDate), (parseISO(moveDate).getDay() + 6) % 7) && <p className="text-xs text-muted-foreground">This ritual is already scheduled that day. Moving it there keeps one check-off, so you won't have to do it twice.</p>}
        <Button className="min-h-11" disabled={!moveDate || moveDate <= taskDate || busy} onClick={() => {
          updateSettings(habit, { ...settings, exceptions: { ...settings.exceptions, [taskDate]: { kind: "move", to: moveDate } } });
        }}>Move occurrence</Button><Button variant="ghost" className="min-h-11" onClick={() => setMoveId(null)}>Cancel</Button>
      </div>}
      {failures[habit.id] && <p role="alert" className="mt-2 text-sm text-destructive">{failures[habit.id]} Try the action again.</p>}
    </div>;
  };
  if (!isActive) return null;
  const remaining = today.filter(h => !done(h.id));
  const completed = habits.filter(h => done(h.id));
  const upcoming = habits.filter(h => !today.some(t => t.id === h.id) && !done(h.id));
  const content = <>
      <div className="mx-auto w-full max-w-lg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="pb-4"><div className="flex items-center justify-between">{inline ? <h3 className="font-serif text-xl text-amber-50">Today’s Rituals</h3> : <h2 className="story-title text-xl">Today's rituals</h2>}{!inline && <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Close rituals" onClick={() => setOpen(false)}><X className="h-5 w-5" /></Button>}</div>
          <p className="story-eyebrow mb-2">Small steps, a larger story</p>
          <p role="status" className="text-left text-sm text-muted-foreground">{completedCount} of {today.length} done today</p></div>
        <div className={inline ? "space-y-4" : "max-h-[65dvh] space-y-4 overflow-y-auto overscroll-contain"} data-vaul-no-drag>
          {(inline || open) && habits.length>0 && <RitualTimeSuggestion habits={habits} review={edit}/>}
          {surfacingError && <p role="alert" className="text-sm text-destructive">Some rituals couldn't load. Close and reopen to retry.</p>}
          {remaining.length > 0 && <section aria-label="Today's rituals" className="space-y-2">{remaining.map(h => renderRow(h, true))}</section>}
          {!remaining.length && <p className="rounded-xl bg-primary/10 p-4 text-sm">{today.length ? "You're done for today. Enjoy the progress." : habits.length ? "No rituals due today. Your upcoming routine is below." : "Start with one small action that supports your next milestone."}</p>}
          {upcoming.length > 0 && <details><summary className="min-h-11 cursor-pointer py-3 text-sm text-sky-100">Upcoming & paused · {upcoming.length}</summary><section aria-label="Upcoming rituals" className="space-y-2"><h3 className="text-sm font-semibold">Upcoming & paused</h3>{upcoming.map(h => renderRow(h, false))}</section></details>}
          {completed.length > 0 && <details><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Completed today · {completed.length}</summary><div className="space-y-2">{completed.map(h => renderRow(h, true))}</div></details>}
          {!adding && suggestions.length > 0 && <section aria-label="Suggested rituals" className="space-y-2 border-t border-white/10 pt-4">
            <p className="campaign-eyebrow">Suggested for this campaign</p>
            {suggestions.map(suggestion => <button key={suggestion.title} type="button" className="w-full rounded-xl border border-amber-200/20 bg-amber-100/5 p-3 text-left hover:bg-amber-100/10" onClick={() => {
              setTitle(suggestion.title); setDescription(suggestion.reason); setDays([...suggestion.days]); setMinutes(suggestion.minutes); setAdding(true);
            }}><span className="block text-sm font-semibold text-amber-50">{suggestion.title}</span><span className="mt-1 block text-xs text-slate-300">{suggestion.reason}</span><span className="mt-2 block text-xs text-amber-200">{suggestion.days.length}×/week · {ritualWeekdayLabel(suggestion.days)} · {suggestion.minutes} min</span></button>)}
            <p className="text-xs text-slate-400">Choose a suggestion to edit its name and recurring days before adding it.</p>
          </section>}
          {adding ? <div className="space-y-3 rounded-xl border border-border p-3">
            <Input aria-label="Ritual name" placeholder="New ritual name..." value={title} onChange={e => setTitle(e.target.value)} />
            <label className="campaign-field">Session minutes<Input type="number" min={5} max={240} value={minutes} onChange={e => setMinutes(Number(e.target.value))} /></label>
            <p className="text-xs text-slate-300">Choose recurring days below. Added without a fixed time; set one from Edit when you’re ready.</p>
            <HabitDifficultySelector value={difficulty} onChange={setDifficulty} /><FrequencyPicker selectedDays={days} onDaysChange={setDays} />
            <Button className="min-h-11" disabled={creating || !title.trim() || !days.length || !Number.isInteger(minutes) || minutes < 5 || minutes > 240} onClick={() => void add()}>{creating ? "Saving…" : "Add Ritual"}</Button><Button className="min-h-11" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div> : <Button variant="outline" className="min-h-11 w-full border-dashed" onClick={() => { setTitle(""); setDescription(""); setMinutes(15); setDays([]); setAdding(true); }}><Plus className="mr-2 h-4 w-4" />Add New Ritual</Button>}
          <p className="text-xs leading-relaxed text-muted-foreground">Skipped days and pauses don't count as missed rituals. Pausing removes upcoming uncompleted occurrences; your completed history stays saved.</p>
        </div>
        {showAdjustPlan && onAdjustPlan && <Button variant="outline" className="mt-3 min-h-11 w-full" onClick={() => { setOpen(false); onAdjustPlan(); }}><Settings2 className="mr-2 h-4 w-4" />Adjust My Plan</Button>}
      </div>
      <EditRitualSheet ritual={editingRitual} open={!!editingRitual} onOpenChange={value => !value && setEditingRitual(null)} onDelete={async habitId => { await deleteCampaignRitual({ epicId, habitId }); setEditingRitual(null); }} companionFrostedThemeStyle={theme} />
  </>;
  if (inline) return <section aria-label="Campaign rituals" className="story-menu campaign-panel [&>div]:p-0">{content}</section>;
  return <Drawer open={open} onOpenChange={setOpen} shouldScaleBackground={false} handleOnly repositionInputs={false}>
    <DrawerTrigger asChild>{renderTrigger ? renderTrigger(today.length, completedCount) : <Button variant="outline">Rituals · {completedCount} of {today.length} done today</Button>}</DrawerTrigger>
    <DrawerContent className={cn(COMPANION_FROSTED_PLANNER_DARK_CLASS, "story-menu story-surface border-t border-primary/20")} style={theme} data-testid="epic-check-in-drawer-content">
      <DrawerTitle className="sr-only">Campaign rituals</DrawerTitle>{content}
    </DrawerContent>
  </Drawer>;
});
