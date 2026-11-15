import { MeasuredProgress } from "./journey/MeasuredProgress";
import { GoalMilestoneEditor } from "./journey/GoalMilestoneEditor";
import { milestoneProgress, sortGoalMilestones } from "@/utils/goalMilestones";
import { Plus, X } from "lucide-react";
import { useState, useMemo, type CSSProperties } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";



import { 
  Map, 
  CheckCircle2, 
  Star, 
  AlertCircle,
  ChevronRight,
  Wand2,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { useMilestones, Milestone } from "@/hooks/useMilestones";
import { useCompanion } from "@/hooks/useCompanion";
import { useXPRewards } from "@/hooks/useXPRewards";
import { useJourneyPathImage } from "@/hooks/useJourneyPathImage";
import { usePlannerPathfinderAppearance } from "@/hooks/usePlannerPathfinderAppearance";
import { getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";
import { plannerPathfinderTheme } from "@/components/companion/plannerPathfinderTheme";
import { RescheduleDrawer } from "./RescheduleDrawer";
import { MilestoneDetailDrawer } from "./journey/MilestoneDetailDrawer";

interface JourneyDetailDrawerProps {
  habits?: Array<{ id: string; title: string }>;
  epicId: string;
  epicTitle: string;
  epicGoal?: string;
  currentDeadline?: string;
  children?: React.ReactNode;
  companionFrostedThemeStyle?: CSSProperties;
}

export const JourneyDetailDrawer = ({ 
  epicId,
  habits = [],
  epicTitle,
  epicGoal,
  currentDeadline,
  children,
  companionFrostedThemeStyle,
}: JourneyDetailDrawerProps) => {
  const [open, setOpen] = useState(false);
  
  const [selectedMilestone, setSelectedMilestone] = useState<Milestone | null>(null);
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [editing, setEditing] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [reviewProgress, setReviewProgress] = useState(false);
  const [actionError, setActionError] = useState("");
  
  const {
    milestones,
    saveMilestone,
    configureMilestones,
    progressMode,
    canChangeProgress,
    progress,
    error,
    refetch,
    milestonesByPhase,
    isLoading,
    completedCount,
    totalCount,
    completeMilestone,
    uncompleteMilestone,
    getCurrentPhase,
    isMilestoneOverdue,
    isCompleting,
  } = useMilestones(epicId, { enabled: open });

  const { companion } = useCompanion();
  const { themeModeClassName } = usePlannerPathfinderAppearance();
  const { awardMilestoneComplete, awardPhaseComplete, awardEpicComplete } = useXPRewards();
  const { regeneratePathForMilestone } = useJourneyPathImage(open ? epicId : undefined);
  const resolvedCompanionFrostedThemeStyle = useMemo(
    () => companionFrostedThemeStyle ?? getCompanionFrostedThemeStyle(companion?.favorite_color),
    [companionFrostedThemeStyle, companion?.favorite_color],
  );

  const currentPhase = getCurrentPhase();
  // Check if phase is complete after milestone completion
  const checkPhaseCompletion = (completedMilestone: Milestone) => {
    const phase = milestonesByPhase.find(p => p.phaseName === completedMilestone.phase_name);
    if (!phase) return;
    
    // Check if all milestones in phase will be complete after this one
    const allComplete = phase.milestones.every(m => 
      m.id === completedMilestone.id || m.completed_at
    );
    
    if (allComplete) {
      awardPhaseComplete(epicId, phase.phaseName);
    }
  };

  // Check if epic is complete after milestone completion
  const checkEpicCompletion = (completedMilestone: Milestone) => {
    // After this milestone, check if all will be complete
    const allComplete = milestones.every(m => 
      m.id === completedMilestone.id || m.completed_at
    );
    
    if (allComplete && totalCount > 0) {
      awardEpicComplete(epicId, epicTitle);
    }
  };

  const [earned, setEarned] = useState<Milestone | null>(null);
  const currentTarget = sortGoalMilestones(milestones).find(item => !item.completed_at);
  const handleMilestoneComplete = async (milestone: Milestone) => {
    if (isCompleting) return;
    setActionError("");
    // Get the milestone index for path regeneration
    const milestoneIndex = milestones.findIndex(m => m.id === milestone.id);
    
    completeMilestone.mutate({
      milestoneId: milestone.id,
      epicId,
    }, {
      onError: () => setActionError("Couldn’t complete this milestone. Please try again."),
      onSuccess: () => {
        // Regenerate journey path image to reflect new location
        if (milestoneIndex >= 0) {
          regeneratePathForMilestone(milestoneIndex + 1); // +1 because 0 is initial
        }

        // Award XP
        awardMilestoneComplete(milestone.id, milestone.is_postcard_milestone || false);

        // Check for phase/epic completion bonuses
        checkPhaseCompletion(milestone);
        checkEpicCompletion(milestone);

        setEarned(milestone);
        // Close the detail drawer
        setSelectedMilestone(null);
      },
    });
  };

  const handleMilestoneUncomplete = (milestone: Milestone) => {
    if (isCompleting) return;
    setActionError("");
    uncompleteMilestone.mutate(milestone.id, { onSuccess: () => setSelectedMilestone(null), onError: () => setActionError("Couldn’t undo. Your milestone is still saved; try again.") });
  };

  const handleMilestoneClick = (milestone: Milestone) => {
    setSelectedMilestone(milestone);
  };

  const getMilestoneStatus = (milestone: Milestone) => {
    if (milestone.completed_at) return "completed";
    if (isMilestoneOverdue(milestone)) return "overdue";
    return "pending";
  };

  return (
    <>
      <Drawer open={open} onOpenChange={next => { setOpen(next); if (!next) setEarned(null); }} shouldScaleBackground={false} handleOnly={true}>
      <DrawerTrigger asChild>
        {children || (
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <Map className="w-3.5 h-3.5" />
            View Timeline
          </Button>
        )}
      </DrawerTrigger>
      <DrawerContent
        className={cn(
          themeModeClassName,
          "max-h-[85vh] rounded-t-[2.25rem] border-2 border-[hsl(var(--celestial-blue)_/_0.34)] bg-[linear-gradient(180deg,hsl(var(--background))_0%,hsl(var(--card))_52%,hsl(var(--secondary))_100%)] text-foreground shadow-[0_-18px_56px_-36px_rgba(var(--primary-rgb),0.58),inset_0_1px_0_rgba(255,255,255,0.72)]",
        )}
        style={resolvedCompanionFrostedThemeStyle}
        data-testid="journey-detail-drawer-content"
      >
        {editing ? <div className="max-h-[80dvh] overflow-y-auto overscroll-contain" data-vaul-no-drag>
          <DrawerHeader><DrawerTitle>{selectedMilestone ? "Edit milestone" : "Add milestone"}</DrawerTitle></DrawerHeader>
          <GoalMilestoneEditor key={selectedMilestone?.id ?? "new"} milestone={selectedMilestone} habits={habits} onCancel={() => setEditing(false)} onSave={async details => {
            const saved = await saveMilestone.mutateAsync({ id: selectedMilestone?.id, requestId: selectedMilestone ? undefined : draftId, details });
            setSelectedMilestone(saved); setEditing(false);
          }} />
        </div> : selectedMilestone ? <MilestoneDetailDrawer embedded milestone={milestones.find(m => m.id === selectedMilestone.id) ?? selectedMilestone} isOpen onClose={() => setSelectedMilestone(null)}
          onEdit={() => setEditing(true)} supportingRituals={habits.filter(h => selectedMilestone.linked_habit_ids?.includes(h.id)).map(h => h.title)}
          onComplete={handleMilestoneComplete} onUncomplete={handleMilestoneUncomplete} isCompleting={isCompleting} status={getMilestoneStatus(milestones.find(m => m.id === selectedMilestone.id) ?? selectedMilestone)}
          companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle} /> : <>
        <DrawerHeader className="border-b border-[hsl(var(--celestial-blue)_/_0.24)] bg-card/65 px-4 pb-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.72)] backdrop-blur-xl">
          <DrawerTitle className="flex items-start gap-2 text-left text-base font-semibold leading-snug text-foreground">
            <Map className="mt-0.5 h-5 w-5 shrink-0 text-[hsl(var(--category-soul))]" />
            <span className="min-w-0 flex-1 break-words">{epicTitle}</span>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Close milestones" onClick={() => setOpen(false)}><X className="h-5 w-5" /></Button>
          </DrawerTitle>
          {earned && <aside className="action-receipt milestone-receipt mt-3 flex items-center gap-3 rounded-xl border border-amber-300/30 p-3">
            <Star aria-hidden="true" className="h-8 w-8 shrink-0 fill-amber-300/30 text-amber-300" />
            <div role="status" className="min-w-0 flex-1 text-sm">Milestone reached<strong className="block">{earned.title}</strong></div>
            <Button variant="ghost" onClick={() => { setSelectedMilestone(earned); setEarned(null); }}>View milestone</Button>
          </aside>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Badge
                variant="secondary"
                className="border border-[hsl(var(--celestial-blue)_/_0.28)] bg-card/90 text-xs font-semibold text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]"
              >
                {completedCount} / {totalCount} milestones
              </Badge>
              {currentPhase && (
                <Badge
                  variant="outline"
                  className="border-[hsl(var(--celestial-blue)_/_0.48)] bg-[hsl(var(--celestial-blue)_/_0.12)] text-xs font-semibold text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]"
                >
                  Current: {currentPhase}
                </Badge>
              )}
            </div>
            {currentDeadline && (
              <RescheduleDrawer
                epicId={epicId}
                epicTitle={epicTitle}
                epicGoal={epicGoal}
                currentDeadline={currentDeadline}
                visualStyle="planner"
                companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(plannerPathfinderTheme.outlineButton, "h-8 gap-1.5 px-3 text-xs font-semibold")}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Reschedule
                </Button>
              </RescheduleDrawer>
            )}
          </div>
        </DrawerHeader>

        <div 
          className="flex-1 px-4 pb-6 pt-4 max-h-[60vh] overflow-y-auto overscroll-contain text-foreground"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
          data-vaul-no-drag
        >
          {error ? <div role="alert" className="space-y-3 py-4"><p>Milestones couldn't load. Your plan is still saved.</p><Button className="min-h-11" onClick={() => void refetch()}>Retry</Button></div> : isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
            </div>
          ) : milestones.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Map className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No milestones yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortGoalMilestones(milestones)
                .map((milestone) => {
                  if (milestone.completed_at && !showCompleted) return null;
                  const status = getMilestoneStatus(milestone);
                  
                  return (
                    <div
                      key={milestone.id}
                      data-current-target={milestone.id === currentTarget?.id}
                      data-testid={`journey-milestone-row-${milestone.id}`}
                      className={cn(
                        "flex min-h-[4.5rem] cursor-pointer items-center gap-3 rounded-[1.4rem] border px-3.5 py-3 text-left text-foreground shadow-[0_10px_24px_-22px_rgba(var(--primary-rgb),0.42),inset_0_1px_0_rgba(255,255,255,0.72)] transition-colors",
                        status === "completed" && "border-epic-nature/25 bg-[linear-gradient(180deg,hsl(var(--card)_/_0.97),hsl(var(--epic-nature)_/_0.08))] hover:border-epic-nature/40 hover:bg-card",
                        status === "overdue" && "border-destructive/30 bg-[linear-gradient(180deg,hsl(var(--card)_/_0.97),hsl(var(--destructive)_/_0.08))] hover:border-destructive/45 hover:bg-card",
                        status === "pending" && "border-[hsl(var(--celestial-blue)_/_0.28)] bg-[linear-gradient(180deg,hsl(var(--card)_/_0.97),hsl(var(--secondary)_/_0.68))] hover:border-[hsl(var(--celestial-blue)_/_0.48)] hover:bg-card"
                      )}
                    >
                      <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-primary" aria-label={`View milestone ${milestone.title}`} onClick={() => handleMilestoneClick(milestone)}>
                      <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-primary">{milestone.completed_at ? <CheckCircle2 className="h-4 w-4" /> : null}</span>
                      <div className="flex-1 min-w-0">
                        <span
                          data-testid={`journey-milestone-title-${milestone.id}`}
                          className={cn(
                            "block text-sm font-semibold leading-5 text-foreground",
                            status === "completed" && "line-through opacity-70"
                          )}
                        >
                          {milestone.title}
                        </span>
                        {milestone.target_value != null && <MeasuredProgress value={milestone.current_value ?? 0} target={milestone.target_value} unit={milestone.unit} />}
                      </div>
                      
                      </button>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {milestone.target_date && (
                          <span
                            data-testid={`journey-milestone-date-${milestone.id}`}
                            className={cn(
                              "text-xs font-semibold text-foreground/70",
                              status === "overdue" && "text-destructive"
                            )}
                          >
                            {format(parseISO(milestone.target_date), "MMM d")}
                          </span>
                        )}
                        
                        {status === "completed" && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-epic-nature" />
                        )}
                        {status === "overdue" && (
                          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                        )}
                        {milestone.is_postcard_milestone && !milestone.completed_at && (
                          <Star className="h-4 w-4 shrink-0 text-amber-500" />
                        )}
                        

                      </div>
                    </div>
                  );
                })}
            </div>
          )}
          {completedCount > 0 && <Button variant="ghost" className="mt-3 min-h-11 w-full" onClick={() => setShowCompleted(value => !value)}>{showCompleted ? "Hide" : "Show"} completed milestones · {completedCount}</Button>}
          <Button variant="outline" className="mt-4 min-h-11 w-full" onClick={() => { setSelectedMilestone(null); setDraftId(crypto.randomUUID()); setEditing(true); }}><Plus className="mr-2 h-4 w-4" />Add milestone</Button>
          {progressMode === "legacy_checkpoint" && canChangeProgress && milestones.length > 0 && <div className="mt-4 rounded-xl border border-border bg-card p-3">
            <p className="text-sm">This plan uses its original checkpoint progress.</p>
            <Button className="mt-2 min-h-11" variant="outline" onClick={() => setReviewProgress(value => !value)}>Review progress calculation</Button>
            {reviewProgress && <div className="mt-3 space-y-3 text-sm"><p>Current: {progress}% · Based on completed milestone weights: {milestoneProgress(milestones, "weighted")}%.</p><p>Each milestone counts once according to its weight. Completed history, story chapters and earned rewards stay saved. This updates the goal's progress and shared path markers.</p>
              <Button className="min-h-11" disabled={configureMilestones.isPending} onClick={() => configureMilestones.mutate({ useWeighted: true }, { onSuccess: () => setReviewProgress(false), onError: failure => setActionError(failure.message) })}>Use milestone weights</Button></div>}
          </div>}
          {actionError && <p role="alert" className="mt-3 text-sm text-destructive">{actionError}</p>}
        </div>
        </>}
      </DrawerContent>
    </Drawer>
    

    </>
  );
};
