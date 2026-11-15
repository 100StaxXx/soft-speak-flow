import { memo } from 'react';
import { motion } from 'framer-motion';
import { GlassCard } from '@/components/ui/glass-card';
import { Button } from '@/components/ui/button';
import { Flame, Shield, Trash2 } from 'lucide-react';
import { BadHabit } from '@/hooks/useResistMode';

interface HabitResistCardProps {
  habit: BadHabit;
  onResist: () => void;
  onRemove: () => void;
  isLoading?: boolean;
  resistDisabled?: boolean;
  resistLabel?: string;
}

export const HabitResistCard = memo(({
  habit,
  onResist,
  onRemove,
  isLoading,
  resistDisabled = false,
  resistLabel = 'Play to resist',
}: HabitResistCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <GlassCard variant="subtle" className="resist-surface p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          {/* Left: Icon and Info */}
          <div className="flex min-w-0 items-center gap-3">
            <div className="text-2xl flex-shrink-0">{habit.icon}</div>
            <div className="min-w-0">
              <h4 className="font-semibold text-base text-foreground break-words">{habit.name}</h4>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span>Resisted {habit.times_resisted}×</span>
                {habit.current_streak > 0 && (
                  <span className="flex items-center gap-1 text-orange-400">
                    <Flame className="h-3 w-3" />
                    {habit.current_streak} streak
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Keep removal separate from the full-width play action. */}
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${habit.name}`}
              className="h-11 w-11 text-muted-foreground hover:text-destructive"
              onClick={onRemove}
              disabled={isLoading}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button
              variant={resistDisabled ? 'outline' : 'default'}
              size="sm"
              onClick={onResist}
              disabled={isLoading || resistDisabled}
              className={`col-span-2 min-h-12 h-auto gap-2 rounded-xl px-4 py-2 ${resistDisabled ? "" : "resist-play-button"}`}
              title={resistDisabled ? 'Astral Encounters are only available on iPhone and iPad.' : undefined}
            >
              <Shield className="h-4 w-4" />
              <span className="flex flex-col items-start">
                <span>{isLoading ? "Opening…" : resistLabel}</span>
                {!resistDisabled && <span className="text-[11px] font-normal opacity-90">Start with a surprise game</span>}
              </span>
            </Button>
        </div>
      </GlassCard>
    </motion.div>
  );
});

HabitResistCard.displayName = 'HabitResistCard';
