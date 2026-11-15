import { Mic, Shield, Timer } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { JourneysCompanionLauncher } from "@/components/journeys/JourneysCompanionLauncher";
import { JourneysCompanionLauncherPopup, type CompanionQuickAction } from "@/components/journeys/JourneysCompanionLauncherPopup";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { useDraggableFAB } from "@/hooks/useDraggableFAB";
import { useJourneysCompanionVisual } from "@/hooks/useJourneysCompanionVisual";
import { usePostOnboardingMentorGuidance } from "@/hooks/usePostOnboardingMentorGuidance";
import { createCompanionPlannerLaunchIntentId } from "@/shared/companionPlannerSurfaceActions";
import type { CompanionPlannerLaunchIntent } from "@/types/companionPlanner";
import "@/components/journeys/companionQuickActions.css";

interface DraggableFABProps {
  onOpenCompanionPlanner?: (intent?: CompanionPlannerLaunchIntent | null) => void;
  onAskSchedule?: (mode: "chat" | "talk") => void;
  onCreateQuest?: () => void;
  onStartFocus?: () => void;
  onStartResist?: () => void;
  createPlanDayLaunchIntent?: () => CompanionPlannerLaunchIntent;
  planDayLabel?: string;
  onTap?: () => void;
  children?: React.ReactNode;
  onDismissTalk?: () => void;
}

export const DraggableFAB = ({
  onOpenCompanionPlanner, onAskSchedule, onCreateQuest, onStartFocus, onStartResist,
  createPlanDayLaunchIntent, planDayLabel, onTap, children, onDismissTalk,
}: DraggableFABProps) => {
  const visual = useJourneysCompanionVisual();
  const { currentStep } = usePostOnboardingMentorGuidance();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef(true);
  const suppressTapRef = useRef(false);
  const suppressTapResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popupId = useId();
  const handleDragCompleted = useCallback(() => {
    suppressTapRef.current = true;
    if (suppressTapResetRef.current !== null) clearTimeout(suppressTapResetRef.current);
    suppressTapResetRef.current = setTimeout(() => { suppressTapRef.current = false; }, 0);
  }, []);
  const { popupAlignment, isDragging, isLongPressing, longPressHandlers, positionStyles } = useDraggableFAB({ onDragEnd: handleDragCompleted });

  useEffect(() => {
    if (isDragging || isLongPressing) setIsMenuOpen(false);
  }, [isDragging, isLongPressing]);
  useEffect(() => () => {
    if (suppressTapResetRef.current !== null) clearTimeout(suppressTapResetRef.current);
  }, []);
  // Never leave a previous companion's menu open across account/portrait changes.
  useEffect(() => { setIsMenuOpen(false); }, [visual.companionId, visual.currentSceneImageUrl]);

  const actions = useMemo<CompanionQuickAction[]>(() => [
    { id: "quest", label: "Add Quest", description: "A fresh little beginning", disabled: !onCreateQuest && !onTap },
    { id: "plan-day", label: planDayLabel || "Plan My Day", description: "Make room for what matters", disabled: !onOpenCompanionPlanner },
    { id: "focus", label: "Start Focus", description: "One thing at a time", disabled: !onStartFocus },
    { id: "resist", label: "Resist", description: "Ride out an urge", disabled: !onStartResist },
  ], [onCreateQuest, onTap, onOpenCompanionPlanner, onStartFocus, onStartResist, planDayLabel]);

  const handleAction = (id: CompanionQuickAction["id"] | "goal") => {
    restoreFocusRef.current = false; // Do not steal focus from the destination sheet.
    setIsMenuOpen(false);
    if (id === "quest") { (onCreateQuest ?? onTap)?.(); return; }
    if (id === "focus") { onStartFocus?.(); return; }
    if (id === "resist") { onStartResist?.(); return; }
    if (id === "goal") window.dispatchEvent(new CustomEvent("companion-new-goal-started"));
    onOpenCompanionPlanner?.(id === "plan-day" && createPlanDayLaunchIntent
      ? createPlanDayLaunchIntent()
      : {
        id: createCompanionPlannerLaunchIntentId(), target: "planner",
        starterIntent: id === "goal" ? "goal_breakdown_start" : "plan_day",
        message: id === "goal" ? "Let's lock in a new goal" : "Plan my day",
        briefingContext: null,
      });
  };

  // Cached cutouts are preferred, with the current portrait as a transparent fallback:
  // opening Agenda must not trigger paid generation or show another creature.
  const hasLauncherArt = Boolean(visual.launcherAwayImageUrl);
  return (
    <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <PopoverAnchor asChild>
        <div ref={rootRef} className="companion-quick-launcher" data-open={isMenuOpen} data-dragging={isDragging}
          data-horizontal={popupAlignment.horizontal} data-vertical={popupAlignment.vertical}
          onContextMenu={event => { if (!(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement)) event.preventDefault(); }} onDragStart={event => event.preventDefault()}
          style={{ position: "fixed", zIndex: 50, WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none", ...positionStyles, "--companion-x": `${positionStyles.left}px`, "--companion-y": `${positionStyles.top}px` } as React.CSSProperties}>
          <JourneysCompanionLauncher
            variant="floating" floatingSize="hero" faceDirection={isMenuOpen ? "front" : "away"}
            imageUrlOverride={visual.launcherAwayImageUrl ?? visual.currentSceneImageUrl ?? undefined}
            imageFocalXOverride={hasLauncherArt ? visual.launcherAwayFocalX : undefined}
            imageFocalYOverride={hasLauncherArt ? visual.launcherAwayFocalY : undefined}
            usesPortraitShellOverride={hasLauncherArt ? visual.launcherAwayUsesPortraitShell : undefined}
            requireHeroCutout={!hasLauncherArt}
            aria-label={onDismissTalk ? "Close Talk" : `${isMenuOpen ? "Close" : "Open"} quick actions with ${visual.companionLabel}`}
            aria-expanded={isMenuOpen} aria-haspopup="dialog" aria-controls={isMenuOpen ? popupId : undefined}
            data-tour="add-quest-fab" data-planner-tour="companion-quick-actions"
            data-testid="journeys-companion-launcher-floating"
            className="companion-quick-launcher-button touch-none select-none"
            {...longPressHandlers}
            onClick={() => {
              if (suppressTapRef.current || isDragging || isLongPressing) return;
              if (onDismissTalk) { onDismissTalk(); return; }
              restoreFocusRef.current = true;
              setIsMenuOpen(previous => !previous);
            }}
          />
          {children}
        </div>
      </PopoverAnchor>
      {onAskSchedule ? <PopoverContent id={popupId} aria-label="Companion actions"
        side={popupAlignment.vertical==="bottom" ? "top" : "bottom"}
        align={popupAlignment.horizontal==="right" ? "end" : "start"} sideOffset={6} collisionPadding={12}
        className="companion-action-fan"
        onInteractOutside={event=>{if(rootRef.current?.contains(event.detail.originalEvent.target as Node))event.preventDefault();}}
        onCloseAutoFocus={event=>{event.preventDefault();if(restoreFocusRef.current)rootRef.current?.querySelector("button")?.focus();}}>
        <button type="button" aria-label="Resist" disabled={!onStartResist} onClick={() => handleAction("resist")}><Shield /></button>
        <button type="button" aria-label="Pomodoro timer" disabled={!onStartFocus} onClick={() => handleAction("focus")}><Timer /></button>
        <button type="button" aria-label="Talk" onClick={() => {
          restoreFocusRef.current = false;
          setIsMenuOpen(false);
          onAskSchedule("talk");
        }}><Mic /></button>
      </PopoverContent> : <JourneysCompanionLauncherPopup id={popupId} alignment={popupAlignment}
        companionLabel={visual.companionLabel} options={actions} onSelect={option => handleAction(option.id)}
        onClose={() => { restoreFocusRef.current = true; setIsMenuOpen(false); }}
        onNewGoal={currentStep === "new_goal" && onOpenCompanionPlanner ? () => handleAction("goal") : undefined}
        onInteractOutside={event => {
          if (rootRef.current?.contains(event.detail.originalEvent.target as Node)) event.preventDefault();
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (restoreFocusRef.current) rootRef.current?.querySelector("button")?.focus();
        }} />}
    </Popover>
  );
};
