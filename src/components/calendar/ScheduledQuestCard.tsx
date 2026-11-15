import { compactQuestCredit, questCreditText, type QuestCreditFields } from "./QuestCredit";
import { useEffect, useRef, useState, type MouseEventHandler, type ReactNode } from "react";
import { Check, Repeat } from "lucide-react";
import { QuestOverlapIndicator } from "./QuestOverlapIndicator";
import { cn } from "@/lib/utils";
import "./scheduledQuestCard.css";

interface ScheduledQuestCardProps {
  creditTask?: QuestCreditFields;
  id: string;
  title: string;
  timeLabel: string;
  completed: boolean;
  ritual: boolean;
  campaignTitle?: string;
  xp: number;
  overlaps: number;
  narrow: boolean;
  compact?: boolean;
  active: boolean;
  className?: string;
  titleClassName?: string;
  actions?: ReactNode;
  onComplete: MouseEventHandler<HTMLButtonElement>;
  onOpen: () => void;
}

/** A bounded calendar appointment, not the full inbox card squeezed into a time slot. */
export function ScheduledQuestCard({ creditTask, id, title, timeLabel, completed, ritual, campaignTitle, xp, overlaps, narrow, compact = false, active, className, titleClassName, actions, onComplete, onOpen }: ScheduledQuestCardProps) {
  const credit = creditTask && questCreditText(creditTask);
  const compactCredit = creditTask && compactQuestCredit(creditTask);
  const previous = useRef({ id, completed });
  const [drawCheck, setDrawCheck] = useState(false);
  useEffect(() => {
    setDrawCheck(previous.current.id === id && completed && !previous.current.completed);
    previous.current = { id, completed };
  }, [id, completed]);
  return <div className={cn("scheduled-quest-card group journeys-quest-card-shell", className, completed && "opacity-70")}
    data-agenda-quest-id={id} data-quest-card-shell="true" data-scheduled-timeline-card="true" data-quest-complete={completed}
    data-has-credit={!!credit} data-compact-timeline-card="true" data-narrow={narrow} data-compact={compact} data-active={active}>
    <div className="scheduled-quest-header">
    <button type="button" className="scheduled-quest-check" data-draw-check={drawCheck} onAnimationEnd={() => setDrawCheck(false)} data-interactive="true" data-tap-control="true"
      aria-label={completed ? "Mark task as incomplete" : "Mark task as complete"} role="checkbox" aria-checked={completed}
      onClick={onComplete}>
      <span data-checked={completed}>{completed && <Check size={13} />}</span>
    </button>
    <button type="button" className="scheduled-quest-open" onClick={event => { event.stopPropagation(); onOpen(); }}
      data-interactive="true" data-tap-control="true" data-drag-handle="reschedule"
      aria-label={`Show quest details for ${title}${credit ? ". " + credit : ""}`} data-testid={`mobile-quest-detail-toggle-${id}`}>
      <span className="scheduled-quest-heading">
        <span className={cn("scheduled-quest-title", titleClassName)} data-completed={completed}>{title}</span>
        {creditTask?.session_outcome === "partial" && !!creditTask.estimated_duration && creditTask.actual_time_spent != null &&
          <span className="shrink-0 text-[10px] text-sky-100">{creditTask.actual_time_spent}/{creditTask.estimated_duration} min</span>}
      </span>
      <span className="scheduled-quest-meta">
        {ritual && <Repeat className="scheduled-quest-ritual" size={11} aria-label={campaignTitle ? "Campaign ritual" : "Ritual"} />}
        <span className="scheduled-quest-time">{timeLabel}</span>
        {credit && <span className="scheduled-quest-credit" title={credit}>{compactCredit || credit}</span>}
        {overlaps > 0 && <QuestOverlapIndicator count={overlaps} />}
        {!credit && !narrow && !compact && <span className="scheduled-quest-xp">~{xp}</span>}
      </span>
    </button>
    {!narrow && actions && <div className="scheduled-quest-actions" data-testid={`mobile-quest-actions-${id}`}>{actions}</div>}
    </div>
  </div>;
}
