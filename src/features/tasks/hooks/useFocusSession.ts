import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useXPToast } from '@/contexts/XPContext';
import { FOCUS_XP_REWARDS } from '@/config/xpRewards';
import { useLivingCompanionSafe } from '@/hooks/useLivingCompanion';

export interface FocusSession {
  id: string;
  user_id: string;
  task_id: string | null;
  duration_type: 'pomodoro' | 'short_break' | 'long_break' | 'custom';
  planned_duration: number;
  actual_duration: number | null;
  started_at: string;
  completed_at: string | null;
  paused_at: string | null;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  distractions_count: number;
  xp_earned: number | null;
  notes: string | null;
  focus_deadline_at?: string | null;
  focus_seconds_remaining?: number | null;
}
export interface FocusTimerState {
  isRunning: boolean;
  isPaused: boolean;
  timeRemaining: number;
  totalTime: number;
  sessionType: FocusSession['duration_type'];
  currentSessionId: string | null;
  distractionsCount: number;
  isCooldown: boolean;
  cooldownTimeRemaining: number;
}
const DURATION_PRESETS = { pomodoro: 25, short_break: 5, long_break: 15, custom: 30 };
const EMPTY_SESSIONS: FocusSession[] = [];
const idleState = (): FocusTimerState => ({
  isRunning: false, isPaused: false, timeRemaining: 1500, totalTime: 1500,
  sessionType: 'pomodoro', currentSessionId: null, distractionsCount: 0,
  isCooldown: false, cooldownTimeRemaining: 0,
});
export interface UseFocusSessionOptions {
  readOnly?: boolean;
  onSessionStarted?: (session: FocusSession) => void;
  onSessionCompleted?: (session: FocusSession) => void;
  onSessionCancelled?: (session: FocusSession) => void;
}
const secondsLeft = (deadline: number) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

export function useFocusSession(options: UseFocusSessionOptions = {}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { showXPToast } = useXPToast();
  const { triggerPomodoroComplete } = useLivingCompanionSafe();
  // Match the server's UTC daily allowance while recovering unfinished sessions across midnight.
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10));
  const [timerState, setTimerState] = useState<FocusTimerState>(idleState);
  const stateRef = useRef(timerState);
  stateRef.current = timerState;
  const deadlineRef = useRef<number | null>(null);
  const cooldownDeadlineRef = useRef<number | null>(null);
  const ownerRef = useRef(user?.id);
  ownerRef.current = user?.id;
  const restoredForRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const completionAttemptRef = useRef<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);

  // Include unfinished sessions from previous days so midnight cannot orphan them.
  const { data: allSessions = EMPTY_SESSIONS, isLoading, isError, refetch } = useQuery({
    queryKey: ['focus-sessions', user?.id, today],
    queryFn: async () => {
      if (!user?.id) return EMPTY_SESSIONS;
      const { data, error } = await supabase.from('focus_sessions').select('*')
        .eq('user_id', user.id)
        .or(`started_at.gte.${today}T00:00:00Z,completed_at.gte.${today}T00:00:00Z,status.in.(active,paused)`)
        .order('started_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as FocusSession[];
    },
    enabled: Boolean(user?.id),
  });
  const todaySessions = allSessions.filter(s => (s.status === 'completed' ? s.completed_at ?? s.started_at : s.started_at).slice(0, 10) === today);
  const completedSessionsToday = todaySessions.filter(s => s.status === 'completed').length;

  const persistDistractions = (sessionId: string, count: number) => {
    try { localStorage.setItem(`focus-distractions:${user?.id}:${sessionId}`, String(count)); } catch { /* Storage can be unavailable. */ }
  };

  useEffect(() => {
    setTimerState(idleState());
    deadlineRef.current = null;
    cooldownDeadlineRef.current = null;
    restoredForRef.current = null;
    completionAttemptRef.current = null;
    busyRef.current = false;
    setIsSaving(false);
    setCompletionError(null);
  }, [user?.id]);

  useEffect(() => {
    if (options.readOnly || !user?.id || isLoading || isError || restoredForRef.current === user.id || busyRef.current) return;
    restoredForRef.current = user.id;
    const session = allSessions.find(s => s.user_id === user.id && (s.status === 'active' || s.status === 'paused'));
    if (!session) return;
    const totalTime = session.planned_duration * 60;
    const deadline = session.focus_deadline_at
      ? Date.parse(session.focus_deadline_at)
      : Date.parse(session.started_at) + totalTime * 1000;
    const pausedSeconds = session.focus_seconds_remaining ?? Math.max(0,
      totalTime - Math.floor((Date.parse(session.paused_at ?? session.started_at) - Date.parse(session.started_at)) / 1000));
    let distractions = session.distractions_count ?? 0;
    try {
      const saved = Number(localStorage.getItem(`focus-distractions:${user.id}:${session.id}`));
      if (Number.isFinite(saved)) distractions = Math.max(distractions, saved);
    } catch { /* Fall back to the server record. */ }
    deadlineRef.current = deadline;
    setTimerState({
      ...idleState(), isRunning: true, isPaused: session.status === 'paused',
      timeRemaining: Math.min(totalTime, session.status === 'paused' ? pausedSeconds : secondsLeft(deadline)),
      totalTime, sessionType: session.duration_type, currentSessionId: session.id, distractionsCount: distractions,
    });
  }, [allSessions, isError, isLoading, options.readOnly, user?.id]);

  const invalidate = () => {
    for (const key of ['companion', 'focus-sessions', 'daily-tasks', 'tasks', 'companion-planner-recent-completed-tasks', 'companion-planner-ritual-actual-durations']) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
  const releaseBusy = () => { busyRef.current = false; setIsSaving(false); };
  const beginAction = () => {
    if (options.readOnly || !user?.id || busyRef.current || isLoading || isError) return false;
    busyRef.current = true;
    setIsSaving(true);
    return true;
  };
  const resetTimer = useCallback(() => {
    deadlineRef.current = null;
    cooldownDeadlineRef.current = null;
    completionAttemptRef.current = null;
    setCompletionError(null);
    setTimerState(idleState());
  }, []);

  const startMutation = useMutation({
    mutationFn: async (input: { taskId?: string; durationType: FocusTimerState['sessionType']; customDuration?: number; owner: string }) => {
      const duration = input.customDuration ?? DURATION_PRESETS[input.durationType];
      if (!Number.isInteger(duration) || duration < 1 || duration > 240) throw new Error('Choose 1–240 minutes.');
      const { data, error } = await supabase.from('focus_sessions').insert({
        user_id: input.owner, task_id: input.taskId ?? null, duration_type: input.durationType,
        planned_duration: duration, started_at: new Date().toISOString(), status: 'active', distractions_count: 0,
      }).select().single();
      if (error) throw error;
      return data as FocusSession;
    },
    onSuccess: (session, input) => {
      if (ownerRef.current !== input.owner) return;
      releaseBusy();
      restoredForRef.current = input.owner;
      completionAttemptRef.current = null;
      setCompletionError(null);
      deadlineRef.current = session.focus_deadline_at ? Date.parse(session.focus_deadline_at) : Date.now() + session.planned_duration * 60_000;
      setTimerState({
        ...idleState(), isRunning: true, timeRemaining: secondsLeft(deadlineRef.current),
        totalTime: session.planned_duration * 60, sessionType: session.duration_type, currentSessionId: session.id,
      });
      invalidate();
      options.onSessionStarted?.(session);
    },
    onError: (_error, input) => {
      if (ownerRef.current !== input.owner) return;
      releaseBusy();
      toast({ title: 'Could not start focus', description: 'Check your connection and try again.', variant: 'destructive' });
    },
  });

  const completeMutation = useMutation({
    mutationFn: async (input: { session: FocusTimerState; owner: string }) => {
      const isPerfect = input.session.distractionsCount === 0;
      const { data, error } = await supabase.rpc('complete_focus_session_v2', {
        p_session_id: input.session.currentSessionId!,
        p_actual_duration: Math.max(1, Math.round(input.session.totalTime / 60)),
        p_distractions_count: input.session.distractionsCount, p_xp_earned: 0,
      });
      if (error) throw error;
      const payload = data as { session?: FocusSession; wasAlreadyCompleted?: boolean } | null;
      if (!payload?.session) throw new Error('Completion was not confirmed.');
      // Completion already commits XP atomically. Report its actual award;
      // a second client award can disagree with the server's streak or cap.
      if (ownerRef.current === input.owner && !payload.wasAlreadyCompleted && (payload.session.xp_earned ?? 0) > 0) {
        showXPToast(payload.session.xp_earned!, isPerfect ? "Perfect Focus!" : "Focus Session Complete!");
      }
      return payload;
    },
    onSuccess: (payload, input) => {
      if (ownerRef.current !== input.owner || !payload.session) return;
      releaseBusy();
      setCompletionError(null);
      invalidate();
      const session = payload.session;
      if (!payload.wasAlreadyCompleted && session.planned_duration >= 15) {
        void triggerPomodoroComplete(session.planned_duration).catch(() => undefined);
      }
      cooldownDeadlineRef.current = Date.now() + 300_000;
      deadlineRef.current = null;
      setTimerState({ ...idleState(), isCooldown: true, cooldownTimeRemaining: 300 });
      options.onSessionCompleted?.(session);
    },
    onError: (_error, input) => {
      if (ownerRef.current !== input.owner) return;
      releaseBusy();
      setCompletionError('Your focus session has finished, but saving did not complete. Retry to save your progress.');
      toast({ title: 'Focus progress needs saving', description: 'Check your connection, then tap Retry saving.', variant: 'destructive' });
    },
  });

  const changeMutation = useMutation({
    mutationFn: async (input: { status: 'paused' | 'active' | 'cancelled'; owner: string; previous: FocusTimerState; deadline: number | null }) => {
      const { data, error } = await supabase.from('focus_sessions').update({
        status: input.status,
        paused_at: input.status === 'paused' ? new Date().toISOString() : null,
        ...(input.status === 'cancelled' ? { completed_at: new Date().toISOString() } : {}),
        distractions_count: input.previous.distractionsCount,
      }).eq('id', input.previous.currentSessionId!).eq('user_id', input.owner).select().single();
      if (error) throw error;
      return data as FocusSession;
    },
    onSuccess: (session, input) => {
      if (ownerRef.current !== input.owner) return;
      releaseBusy();
      invalidate();
      if (input.status === 'cancelled') {
        resetTimer();
        options.onSessionCancelled?.(session);
      } else if (input.status === 'active') {
        deadlineRef.current = session.focus_deadline_at ? Date.parse(session.focus_deadline_at) : Date.now() + input.previous.timeRemaining * 1000;
        setTimerState(prev => ({ ...prev, isPaused: false, timeRemaining: secondsLeft(deadlineRef.current!) }));
      } else {
        setTimerState(prev => ({ ...prev, isPaused: true, timeRemaining: session.focus_seconds_remaining ?? prev.timeRemaining }));
      }
    },
    onError: (_error, input) => {
      if (ownerRef.current !== input.owner) return;
      releaseBusy();
      deadlineRef.current = input.deadline;
      setTimerState(input.previous);
      toast({ title: 'Focus change was not saved', description: 'Your previous timer state has been restored. Please try again.', variant: 'destructive' });
    },
  });

  // Elapsed wall time, not delivered interval ticks, is the source of truth.
  useEffect(() => {
    const tick = () => {
      setToday(new Date().toISOString().slice(0, 10));
      const state = stateRef.current;
      if (state.isCooldown && cooldownDeadlineRef.current !== null) {
        const left = secondsLeft(cooldownDeadlineRef.current);
        setTimerState(prev => left === 0 ? idleState() : { ...prev, cooldownTimeRemaining: left });
      } else if (state.isRunning && !state.isPaused && deadlineRef.current !== null) {
        const left = secondsLeft(deadlineRef.current);
        setTimerState(prev => ({ ...prev, timeRemaining: left }));
      }
    };
    const interval = window.setInterval(tick, 1000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const retryCompletion = () => {
    const session = stateRef.current;
    if (!session.currentSessionId || session.timeRemaining > 0 || !beginAction()) return;
    completionAttemptRef.current = session.currentSessionId;
    setCompletionError(null);
    completeMutation.mutate({ session, owner: user!.id });
  };
  useEffect(() => {
    if (timerState.isRunning && timerState.timeRemaining === 0 &&
        timerState.currentSessionId && completionAttemptRef.current !== timerState.currentSessionId) {
      retryCompletion();
    }
  // Mutation identity changes across renders; the per-session guard prevents duplicate completion.
  }, [timerState.timeRemaining, timerState.currentSessionId, timerState.isRunning, timerState.isPaused, isLoading, isError, isSaving]);

  const startSession = (taskId?: string, durationType: FocusTimerState['sessionType'] = 'pomodoro', customDuration?: number) => {
    if (stateRef.current.currentSessionId || !beginAction()) return;
    startMutation.mutate({ taskId, durationType, customDuration, owner: user!.id });
  };
  const changeStatus = (status: 'paused' | 'active' | 'cancelled') => {
    const previous = stateRef.current;
    if (!previous.currentSessionId || previous.timeRemaining <= 0 || !beginAction()) return;
    if (status === 'paused') setTimerState(prev => ({ ...prev, isPaused: true, timeRemaining: secondsLeft(deadlineRef.current!) }));
    changeMutation.mutate({ status, previous, owner: user!.id, deadline: deadlineRef.current });
  };
  return {
    ownerId: user?.id, timerState, currentSession: allSessions.find(s => s.id === timerState.currentSessionId) ?? null, todaySessions, isLoading, isSaving, completionError,
    loadError: isError ? 'Could not recover your focus sessions. Check your connection before starting another.' : null,
    retryLoad: refetch, retryCompletion, startSession,
    pauseSession: () => changeStatus('paused'),
    resumeSession: () => changeStatus('active'),
    cancelSession: () => changeStatus('cancelled'),
    resetTimer,
    setSessionType: (type: FocusTimerState['sessionType'], customMinutes?: number) => {
      if (stateRef.current.currentSessionId || busyRef.current) return;
      const duration = customMinutes ?? DURATION_PRESETS[type];
      setTimerState(prev => ({ ...prev, sessionType: type, timeRemaining: duration * 60, totalTime: duration * 60 }));
    },
    logDistraction: () => {
      const state = stateRef.current;
      if (!state.currentSessionId || state.timeRemaining === 0) return;
      persistDistractions(state.currentSessionId, state.distractionsCount + 1);
      setTimerState(prev => ({ ...prev, distractionsCount: prev.distractionsCount + 1 }));
    },
    skipCooldown: resetTimer,
    stats: {
      completedToday: completedSessionsToday,
      totalFocusMinutes: todaySessions.filter(s => s.status === 'completed' && (s.duration_type === 'pomodoro' || s.duration_type === 'custom')).reduce((sum, s) => sum + (s.actual_duration ?? 0), 0),
      totalXPToday: todaySessions.filter(s => s.status === 'completed').reduce((sum, s) => sum + (s.xp_earned ?? 0), 0),
      sessionsUntilCap: Math.max(0, FOCUS_XP_REWARDS.DAILY_SESSION_CAP - completedSessionsToday),
      dailyCap: FOCUS_XP_REWARDS.DAILY_SESSION_CAP,
    },
    DURATION_PRESETS,
  };
}
