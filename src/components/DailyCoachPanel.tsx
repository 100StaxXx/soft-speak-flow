import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  AlertTriangle, 
  TrendingUp, 
  Lightbulb, 
  Zap,
  ChevronRight,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTasksQuery } from '@/hooks/useTasksQuery';
import { useLocalDay } from '@/hooks/useLocalDay';
import { guideQuestInsights, type GuideQuestInsight as DailyInsight } from '@/utils/guideQuestInsights';

interface DailyInsightCardProps {
  insight: DailyInsight;
  onAction?: (insight: DailyInsight) => void;
  onDismiss?: (insight: DailyInsight) => void;
}

const insightConfig = {
  optimization: {
    icon: Zap,
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
  },
  encouragement: {
    icon: TrendingUp,
    color: 'text-green-500',
    bgColor: 'bg-green-500/10',
    borderColor: 'border-green-500/30',
  },
  suggestion: {
    icon: Lightbulb,
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
  },
};

export const DailyInsightCard = memo(function DailyInsightCard({
  insight,
  onAction,
  onDismiss,
}: DailyInsightCardProps) {
  const config = insightConfig[insight.type];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
    >
      <div className={cn(
        "rounded-2xl backdrop-blur-2xl border-l-4 border-t border-r border-b bg-card/25 p-4",
        config.borderColor.replace('border-', 'border-l-'),
        "border-t-white/[0.08] border-r-white/[0.08] border-b-white/[0.08]"
      )}>
        <div className="flex items-start gap-3">
          <div className={cn(
            "p-2 rounded-lg flex-shrink-0",
            config.bgColor
          )}>
            <Icon className={cn("h-4 w-4", config.color)} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <p className="text-sm font-bold text-foreground">{insight.title}</p>
              {onDismiss && insight.priority !== 'high' && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-50 hover:opacity-100"
                  onClick={() => onDismiss(insight)}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{insight.message}</p>
            {insight.actionLabel && onAction && (
              <button
                className={cn("mt-2 text-xs font-bold uppercase tracking-wide flex items-center gap-1", config.color)}
                onClick={() => onAction(insight)}
              >
                {insight.actionLabel}
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
});

interface DailyCoachPanelProps {
  compact?: boolean;
  maxInsights?: number;
  onInsightAction?: (insight: DailyInsight) => void;
}

export const DailyCoachPanel = memo(function DailyCoachPanel({
  compact: _compact = false,
  maxInsights = 3,
  onInsightAction,
}: DailyCoachPanelProps) {
  const date=useLocalDay();
  const { tasks,isLoading,error }=useTasksQuery(new Date(`${date}T12:00:00`));
  const insights=guideQuestInsights(tasks,date);

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-card/25 backdrop-blur-2xl border border-white/[0.08] p-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Sparkles className="h-4 w-4 animate-pulse" />
          <span className="text-sm">Checking today’s quests…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-card/25 backdrop-blur-2xl border border-white/[0.08] p-4">
        <div className="flex items-start gap-2 text-muted-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">Couldn't load coach guidance</p>
            <p className="text-xs leading-relaxed">Your quests could not be read. Open Agenda to retry.</p>
          </div>
        </div>
      </div>
    );
  }

  if (insights.length === 0) {
    return null;
  }

  const displayedInsights = insights.slice(0, maxInsights);

  return (
    <div className="space-y-4">
      {/* Insights */}
      <AnimatePresence mode="popLayout">
        <div className="space-y-3">
          {displayedInsights.map((insight, index) => (
            <DailyInsightCard
              key={`${insight.type}-${insight.title}-${index}`}
              insight={insight}
              onAction={onInsightAction}
            />
          ))}
        </div>
      </AnimatePresence>
    </div>
  );
});
