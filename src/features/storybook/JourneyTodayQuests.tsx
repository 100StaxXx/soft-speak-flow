import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Circle, Loader2, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTasksQuery, type DailyTask } from '@/hooks/useTasksQuery';
import { useTaskMutations } from '@/hooks/useTaskMutations';
import { format } from 'date-fns';

export function JourneyTodayQuests({epicId}:{epicId?:string} = {}) {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(timer); }, []);
  // Quest days follow Agenda's device-local calendar, independently of Episode clocks.
  const date = format(now, 'yyyy-MM-dd');
  const { tasks, isLoading, error } = useTasksQuery(new Date(`${date}T12:00:00`));
  const { toggleTaskAsync, isToggling } = useTaskMutations(date);
  const [pending, setPending] = useState<string | null>(null), [saveError, setSaveError] = useState('');
  const planned = tasks.filter(task => task.task_date === date && (!epicId || task.epic_id === epicId) && !task.excluded_from_planner_at)
    .sort((a, b) => (a.scheduled_time || '99').localeCompare(b.scheduled_time || '99') || (a.sort_order || 0) - (b.sort_order || 0));
  async function toggle(task: DailyTask) {
    setPending(task.id); setSaveError('');
    try { await toggleTaskAsync({ taskId: task.id, completed: !task.completed, xpReward: task.xp_reward, forceUndo: !!task.completed }); }
    catch { setSaveError('That quest could not be updated. Please try again.'); }
    finally { setPending(null); }
  }
  const planToday = () => navigate('/journeys', { state: { companionPlannerLaunchIntent: { id: crypto.randomUUID(), target: 'planner', selectedDate: date } } });
  return <section className="mb-6 rounded-2xl border border-white/15 bg-background/30 p-4" aria-label="Today's Quests">
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semibold">Today’s Quests</h2>{!epicId && <Button variant="ghost" size="sm" onClick={planToday}>Plan today</Button>}</div>
    {isLoading ? <p role="status" className="py-3 text-sm text-muted-foreground">Loading today’s quests…</p> : error ? <p role="alert">Your quests could not load. Open Agenda to try again.</p> : planned.length === 0 ? <p className="py-3 text-sm text-muted-foreground">No quests planned for today yet. Keep it quiet or plan a small step.</p> : <ul className="divide-y divide-white/10">
      {planned.map(task => <li key={task.id} className="flex items-center gap-2"><button type="button" role="checkbox" aria-checked={!!task.completed} aria-label={task.task_text} disabled={!!pending || isToggling}
        onClick={() => void toggle(task)} className="flex min-h-14 w-full items-center gap-3 py-3 text-left disabled:opacity-60">
        {pending === task.id ? <Loader2 aria-hidden className="h-5 w-5 shrink-0 animate-spin" /> : task.completed ? <Check aria-hidden className="h-5 w-5 shrink-0 text-emerald-300" /> : <Circle aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />}
        <span className="min-w-0 flex-1"><span className={task.completed ? 'text-muted-foreground line-through' : ''}>{task.task_text}</span>
          {(task.scheduled_time || task.estimated_duration) && <span className="mt-0.5 block text-xs text-muted-foreground">{task.scheduled_time ? new Date(`${date}T${task.scheduled_time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Any time'}{task.estimated_duration ? ` · ${task.estimated_duration} min` : ''}</span>}
        </span>
      </button>{!task.completed && <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`Start focus on ${task.task_text}`} onClick={() => navigate(`/companion?tab=focus&quest=${encodeURIComponent(task.id)}`)}><Timer className="h-4 w-4"/></Button>}</li>)}
    </ul>}
    {saveError && <p role="alert" className="text-sm">{saveError}</p>}
  </section>;
}
