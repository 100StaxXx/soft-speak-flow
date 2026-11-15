import { memo, useEffect, useMemo, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { QuestLocationLink } from "@/components/QuestLocationLink";
import { cn } from "@/lib/utils";
import { haptics } from "@/utils/haptics";
import { Check, ChevronDown, Inbox, Pencil, Trash2, Plus } from "lucide-react";
import { QUEST_STORYBOOK_STYLES } from "@/components/quest-storybook";

const PREVIEW_LIMIT = 4;

export interface InboxQuestItem {
  id: string;
  task_text: string;
  completed: boolean;
  task_date?: string | null;
  difficulty?: string | null;
  scheduled_time?: string | null;
  estimated_duration?: number | null;
  recurrence_pattern?: string | null;
  recurrence_days?: number[] | null;
  recurrence_month_days?: number[] | null;
  recurrence_custom_period?: "week" | "month" | null;
  reminder_enabled?: boolean | null;
  reminder_minutes_before?: number | null;
  category?: string | null;
  notes?: string | null;
  habit_source_id?: string | null;
  image_url?: string | null;
  location?: string | null;
}

interface QuestInboxSectionProps {
  tasks: InboxQuestItem[];
  isLoading: boolean;
  isExpanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onToggleQuest: (taskId: string, completed: boolean) => void;
  onEditQuest: (task: InboxQuestItem) => void | Promise<void>;
  onDeleteQuest: (taskId: string) => void | Promise<void>;
  onAddQuest?: () => void;
  sectionRef?: RefObject<HTMLDivElement | null>;
}

export const QuestInboxSection = memo(function QuestInboxSection({
  tasks,
  isLoading,
  isExpanded,
  onExpandedChange,
  onToggleQuest,
  onEditQuest,
  onDeleteQuest,
  onAddQuest,
  sectionRef,
}: QuestInboxSectionProps) {
  const [showAllTasks, setShowAllTasks] = useState(false);

  useEffect(() => {
    if (tasks.length <= PREVIEW_LIMIT) {
      setShowAllTasks(false);
    }
  }, [tasks.length]);

  const visibleTasks = useMemo(() => {
    if (showAllTasks || tasks.length <= PREVIEW_LIMIT) {
      return tasks;
    }
    return tasks.slice(0, PREVIEW_LIMIT);
  }, [showAllTasks, tasks]);

  const hiddenTaskCount = Math.max(0, tasks.length - visibleTasks.length);
  const inboxCountLabel = `${tasks.length} quest${tasks.length === 1 ? "" : "s"}`;

  return (
    <section
      ref={sectionRef}
      data-testid="journeys-inbox-section"
      className={cn(QUEST_STORYBOOK_STYLES.sheet, "rounded-[28px] p-4")}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-label={`Inbox, ${inboxCountLabel}. ${isExpanded ? "Collapse inbox section" : "Expand inbox section"}`}
        className="flex w-full items-center justify-between gap-3 rounded-2xl text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        onClick={() => {
          haptics.light();
          onExpandedChange(!isExpanded);
        }}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className={QUEST_STORYBOOK_STYLES.heroIcon}>
            <Inbox className="h-5 w-5" />
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="quest-storybook-title">Inbox</span>
            <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {tasks.length}
            </span>
          </span>
        </span>
        <ChevronDown className={cn("h-4 w-4 flex-shrink-0 transition-transform", isExpanded && "rotate-180")} />
      </button>

      {isExpanded ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
            <p className="text-xs text-muted-foreground">Capture now. Make a little room later.</p>
            {onAddQuest && <Button type="button" onClick={onAddQuest} className="quest-storybook-primary min-h-11 rounded-2xl">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add a quest
            </Button>}
          </div>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-2xl bg-white/[0.05]"
                />
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div
              data-testid="journeys-inbox-empty"
              className="rounded-2xl border border-dashed border-border/50 bg-white/[0.03] px-4 py-6 text-center"
            >
              <p className="text-sm font-medium text-foreground">Inbox is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add a quest here when you want to capture it now and schedule it later.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {visibleTasks.map((task) => (
                  <div
                    key={task.id}
                    className="quest-storybook-inbox-row grid grid-cols-[44px_minmax(0,1fr)] items-start gap-x-2 rounded-2xl px-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        haptics.light();
                        onToggleQuest(task.id, !task.completed);
                      }}
                      className="quest-storybook-inbox-action border border-muted-foreground/40 text-primary transition-colors hover:border-primary"
                      aria-pressed={task.completed}
                      aria-label={task.completed ? "Mark quest incomplete" : "Mark quest complete"}
                    >
                      {task.completed ? <Check className="h-4 w-4 text-primary" /> : null}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "break-words text-sm leading-relaxed text-foreground",
                          task.completed && "text-muted-foreground line-through",
                        )}
                      >
                        {task.task_text}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        No time assigned yet
                      </p>
                      {task.location ? (
                        <QuestLocationLink
                          location={task.location}
                          label="Address"
                          className="mt-2 rounded-xl border-border/45 bg-muted/25 p-2"
                          textClassName="text-xs text-muted-foreground"
                          actionsClassName="mt-2"
                        />
                      ) : null}
                    </div>

                    <div className="col-start-2 mt-1 flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          haptics.light();
                          onEditQuest(task);
                        }}
                        className="quest-storybook-inbox-action text-muted-foreground transition-colors hover:bg-muted/55 hover:text-foreground"
                        aria-label="Edit quest"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          haptics.light();
                          void onDeleteQuest(task.id);
                        }}
                        className="quest-storybook-inbox-action text-muted-foreground transition-colors hover:bg-destructive/12 hover:text-destructive"
                        aria-label="Delete quest"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {tasks.length > PREVIEW_LIMIT ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 w-full rounded-2xl text-muted-foreground"
                  onClick={() => setShowAllTasks((current) => !current)}
                >
                  {showAllTasks ? "Show less" : `Show ${hiddenTaskCount} more quest${hiddenTaskCount === 1 ? "" : "s"}`}
                </Button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
});
