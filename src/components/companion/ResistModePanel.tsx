import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import './resistMode.css';
import { toast } from '@/components/ui/sonner';
import { memo, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GlassCard } from '@/components/ui/glass-card';
import { Shield, Flame, Target, Zap, Smartphone, Sparkles } from 'lucide-react';
import { HabitResistCard } from './HabitResistCard';
import { AddBadHabitDialog } from './AddBadHabitDialog';
import { useResistMode, BadHabit } from '@/hooks/useResistMode';
import { useAstralEncounterContext } from '@/contexts/AstralEncounterContext';
import { isMacSession } from '@/utils/platformTargets';

export const ResistModePanel = memo(() => {
  const { habits, stats, isLoading, addHabit, removeHabit, isAddingHabit } = useResistMode();
  const { checkEncounterTrigger, isTriggeringEncounter, encounters } = useAstralEncounterContext();
  const [replaceHabit, setReplaceHabit] = useState<BadHabit | null>(null);
  const pendingEncounter = encounters?.find(e => !e.completed_at);
  const [resistingHabitId, setResistingHabitId] = useState<string | null>(null);
  const [isStartingEncounter, setIsStartingEncounter] = useState(false);
  const isMacBlockedSession = isMacSession();

  const handleResist = useCallback(async (habit: BadHabit, replacePending = false) => {
    if (isMacBlockedSession || isStartingEncounter || isTriggeringEncounter) return;

    setResistingHabitId(habit.id);
    setIsStartingEncounter(true);

    try {
      // Trigger astral encounter with urge_resist type
      const outcome = await checkEncounterTrigger(
        'urge_resist',
        habit.id,
        undefined,
        undefined,
        undefined,
        { replacePending },
      );
      if (outcome?.reason === 'different_pending') setReplaceHabit(habit);
      else if (outcome && !outcome.ok) toast.error(outcome.reason === 'save_pending' ? 'Your last result is safe on this device. Reconnect to save it before starting another session.' : outcome.reason === 'companion_not_ready' ? 'Your companion is still loading. Please try again.' : 'Could not open your session. Please try again.');
    } finally {
      setResistingHabitId(null);
      setIsStartingEncounter(false);
    }
  }, [checkEncounterTrigger, isMacBlockedSession, isStartingEncounter, isTriggeringEncounter]);

  const handleAddHabit = useCallback((params: { name: string; icon: string }) => {
    return addHabit(params);
  }, [addHabit]);

  const handleRemoveHabit = useCallback((habitId: string) => {
    removeHabit(habitId);
  }, [removeHabit]);

  return (
      <div className="resist-panel space-y-4">
      {/* Header */}
      <GlassCard variant="pageShell" className="resist-surface p-4 text-center space-y-2">
        <div className="flex items-center justify-center gap-2 text-primary">
          <Shield className="h-5 w-5" />
          <span className="text-sm font-medium">Resist urges to grow stronger</span>
          <Shield className="h-5 w-5" />
        </div>
        <p className="text-xs text-muted-foreground">
          {isMacBlockedSession
            ? 'Track your habits here, then continue Astral Encounters on iPhone or iPad.'
            : 'Choose a habit, play a short round, then check in and return to your day.'}
        </p>
      </GlassCard>

      {isMacBlockedSession && (
        <GlassCard variant="inset" className="resist-surface p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-primary/10 p-2 text-primary">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Astral Encounters are only available on iPhone and iPad.
              </p>
              <p className="text-xs text-muted-foreground">
                Open Cosmiq on your iPhone or iPad to play Astral Encounters.
              </p>
            </div>
          </div>
        </GlassCard>
      )}

      {!isMacBlockedSession && stats.astralXpCapReached && (
        <GlassCard variant="inset" className="resist-surface p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-full bg-primary/10 p-2 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Daily Resist XP limit reached
              </p>
              <p className="text-xs text-muted-foreground">
                XP returns tomorrow. You can keep playing, and your habit progress still counts.
              </p>
            </div>
          </div>
        </GlassCard>
      )}

      {/* Stats Row */}
      {(stats.totalResisted > 0 || stats.bestStreak > 0) && (
        <div className="grid grid-cols-3 gap-2">
          <GlassCard variant="inset" className="resist-surface p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-primary mb-1">
              <Target className="h-3.5 w-3.5" />
            </div>
            <div className="text-lg font-bold">{stats.totalResisted}</div>
            <div className="text-xs text-muted-foreground">Total</div>
          </GlassCard>
          <GlassCard variant="inset" className="resist-surface p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-orange-400 mb-1">
              <Flame className="h-3.5 w-3.5" />
            </div>
            <div className="text-lg font-bold">{stats.bestStreak}</div>
            <div className="text-xs text-muted-foreground">Best Streak</div>
          </GlassCard>
          <GlassCard variant="inset" className="resist-surface p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-green-400 mb-1">
              <Zap className="h-3.5 w-3.5" />
            </div>
            <div className="text-lg font-bold">{stats.todayResists}</div>
            <div className="text-xs text-muted-foreground">Today</div>
          </GlassCard>
        </div>
      )}

      {/* Habits List */}
      <div className="space-y-2">
        <AnimatePresence mode="popLayout">
          {habits?.map((habit) => (
            <HabitResistCard
              key={habit.id}
              habit={habit}
              onResist={() => handleResist(habit)}
              onRemove={() => handleRemoveHabit(habit.id)}
              isLoading={isStartingEncounter || isTriggeringEncounter || resistingHabitId === habit.id}
              resistDisabled={isMacBlockedSession}
              resistLabel={
                isMacBlockedSession
                  ? 'iPhone/iPad only'
                  : stats.astralXpCapReached
                    ? (pendingEncounter?.trigger_source_id === habit.id ? 'Resume' : 'Play to resist')
                    : (pendingEncounter?.trigger_source_id === habit.id ? 'Resume' : 'Play to resist')
              }
            />
          ))}
        </AnimatePresence>

        {/* Empty State */}
        {!isLoading && (!habits || habits.length === 0) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="resist-surface rounded-2xl p-6 text-center"
          >
            <Shield className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground mb-1">No habits tracked yet</p>
            <p className="text-xs text-muted-foreground/70">
              Add a bad habit to start building resistance
            </p>
          </motion.div>
        )}
      </div>

      <AlertDialog open={!!replaceHabit} onOpenChange={open => { if (!open) setReplaceHabit(null); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Start a new Resist session?</AlertDialogTitle>
        <AlertDialogDescription>You have an unfinished session for another activity. Starting this one will end that session without changing its habit progress.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Keep current session</AlertDialogCancel><AlertDialogAction onClick={() => { const habit = replaceHabit; setReplaceHabit(null); if (habit) void handleResist(habit, true); }}>Start new session</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
      {isLoading && <p role="status" className="py-6 text-center text-sm text-muted-foreground">Loading your habits…</p>}
      {/* Add Habit Button */}
      <AddBadHabitDialog onAdd={handleAddHabit} isLoading={isAddingHabit} />
    </div>
  );
});

ResistModePanel.displayName = 'ResistModePanel';
