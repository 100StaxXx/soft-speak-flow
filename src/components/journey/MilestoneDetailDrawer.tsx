import { MeasuredProgress } from "./MeasuredProgress";
import type { CSSProperties } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  X,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { format, differenceInDays, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { Milestone } from "@/hooks/useMilestones";
import { MILESTONE_XP_REWARDS } from "@/config/xpRewards";
import { usePlannerPathfinderAppearance } from "@/hooks/usePlannerPathfinderAppearance";

interface MilestoneDetailDrawerProps {
  embedded?: boolean;
  onEdit?: () => void;
  supportingRituals?: string[];
  milestone: Milestone | null;
  isOpen: boolean;
  onClose: () => void;
  onComplete: (milestone: Milestone) => void;
  onUncomplete: (milestone: Milestone) => void;
  isCompleting: boolean;
  status: "completed" | "overdue" | "pending";
  companionFrostedThemeStyle?: CSSProperties;
}

export const MilestoneDetailDrawer = ({
  milestone,
  embedded = false,
  onEdit,
  supportingRituals = [],
  isOpen,
  onClose,
  onComplete,
  onUncomplete,
  isCompleting,
  status,
  companionFrostedThemeStyle,
}: MilestoneDetailDrawerProps) => {
  const { themeModeClassName } = usePlannerPathfinderAppearance();

  if (!milestone) return null;

  const isCompleted = status === "completed";
  const isOverdue = status === "overdue";
  const isCelebrationMilestone = milestone.is_postcard_milestone === true;

  // Calculate XP preview
  const baseXP = isCelebrationMilestone
    ? MILESTONE_XP_REWARDS.POSTCARD
    : MILESTONE_XP_REWARDS.REGULAR;
  const displayXP = baseXP;

  // Calculate days until/since target
  const getDaysInfo = () => {
    if (!milestone.target_date) return null;
    const targetDate = parseISO(milestone.target_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    targetDate.setHours(0, 0, 0, 0);
    const diff = differenceInDays(targetDate, today);
    return diff;
  };

  const daysInfo = getDaysInfo();

  const content = (<>
        <DrawerHeader className="pb-2 border-b border-border/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {milestone.phase_name && (
                <Badge variant="outline" className="text-xs">
                  {milestone.phase_name}
                </Badge>
              )}
              {isCelebrationMilestone && (
                <Badge
                  variant="outline"
                  className="text-xs text-royal-purple border-royal-purple/30 bg-royal-purple/10"
                >
                  <Sparkles className="w-3 h-3 mr-1" />
                  Celebration
                </Badge>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              aria-label={embedded ? "Back to milestones" : "Close milestone"}
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          <DrawerTitle className="text-left flex items-center gap-2 mt-2">
            <span>{milestone.title}</span>
            {isCelebrationMilestone && (
              <Sparkles className="w-4 h-4 text-amber-500" />
            )}
          </DrawerTitle>
        </DrawerHeader>

        <div 
          className="flex-1 max-h-[60vh] overflow-y-auto overscroll-contain"
          style={{ 
            WebkitOverflowScrolling: 'touch', 
            touchAction: 'pan-y' 
          }}
          data-vaul-no-drag
        >
          <div className="px-4 py-4 space-y-5">
            {/* Status & Date Section */}
            <motion.div
              className="flex flex-wrap items-center gap-2"
            >
              {/* Status Badge */}
              {isCompleted && (
                <Badge className="bg-green-500/10 text-green-600 border-green-200">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  Completed
                </Badge>
              )}
              {isOverdue && (
                <Badge variant="destructive" className="bg-destructive/10">
                  <AlertCircle className="w-3 h-3 mr-1" />
                  Overdue
                </Badge>
              )}
              {!isCompleted && !isOverdue && (
                <Badge variant="secondary">Pending</Badge>
              )}

              {/* Target Date */}
              {milestone.target_date && (
                <div
                  className={cn(
                    "flex items-center gap-1.5 text-sm",
                    isOverdue && "text-destructive"
                  )}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{format(parseISO(milestone.target_date), "MMM d, yyyy")}</span>
                  {daysInfo !== null && !isCompleted && (
                    <span className="text-muted-foreground text-xs">
                      ({daysInfo > 0
                        ? `in ${daysInfo} day${daysInfo !== 1 ? "s" : ""}`
                        : daysInfo === 0
                        ? "today"
                        : `${Math.abs(daysInfo)} day${Math.abs(daysInfo) !== 1 ? "s" : ""} ago`})
                    </span>
                  )}
                </div>
              )}
            </motion.div>

            {milestone.done_when && <section><h4 className="text-sm font-semibold">Done when</h4><p className="mt-1 text-sm leading-relaxed">{milestone.done_when}</p></section>}
            {milestone.target_value != null && <section aria-label="Measured progress"><MeasuredProgress key={milestone.id} value={milestone.current_value ?? 0} target={milestone.target_value} unit={milestone.unit} /><p className="text-xs text-muted-foreground">{milestone.auto_complete ? "Completes automatically at the target" : "Confirm when the outcome is achieved"}</p></section>}
            {supportingRituals.length > 0 && <section><h4 className="text-sm font-semibold">Supporting rituals</h4><ul className="mt-2 space-y-1 text-sm">{supportingRituals.map(title => <li key={title}>{title}</li>)}</ul></section>}
            {onEdit && milestone.measure_kind !== "task_completions" && <Button variant="outline" className="min-h-11 w-full" onClick={onEdit}>Edit milestone & progress</Button>}
            {/* Description */}
            {milestone.description && (
              <motion.div
                transition={{ delay: 0.05 }}
                className="space-y-2"
              >
                <h4 className="text-sm font-medium text-muted-foreground">
                  Description
                </h4>
                <p className="text-sm leading-relaxed">{milestone.description}</p>
              </motion.div>
            )}

          </div>
        </div>

        {/* Task-counted milestones take their evidence from Agenda. */}
        {milestone.measure_kind !== "task_completions" && <div className="p-4 border-t border-border/50">
          <AnimatePresence mode="wait">
            {isCompleted ? (
              <motion.div
                key="uncomplete"
              >
                <Button
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={() => onUncomplete(milestone)}
                  disabled={isCompleting}
                >
                  {isCompleting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <X className="w-4 h-4 mr-2" />
                  )}
                  Mark Incomplete
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="complete"
              >
                <Button
                  className="min-h-11 w-full gap-2"
                  onClick={() => onComplete(milestone)}
                  disabled={isCompleting}
                >
                  {isCompleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Complete Milestone
                  <Badge
                    variant="secondary"
                    className="ml-1 bg-primary-foreground/20 text-primary-foreground text-xs"
                  >
                    +{displayXP} XP
                  </Badge>
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>}
  </>);
  if (embedded) return <div data-testid="milestone-detail-drawer-content">{content}</div>;
  return <Drawer open={isOpen} onOpenChange={value => !value && onClose()} handleOnly shouldScaleBackground={false}>
    <DrawerContent className={cn(themeModeClassName, "max-h-[90dvh]")} style={companionFrostedThemeStyle}>{content}</DrawerContent>
  </Drawer>;
};
