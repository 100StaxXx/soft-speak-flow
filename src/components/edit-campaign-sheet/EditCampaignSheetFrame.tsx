// Internal presentation frame shared by the production edit campaign sheet and
// the /test-scroll visual QA preview; keep production imports on EditCampaignSheet.
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Calendar, Flame, Loader2, Mountain, Pencil, Plus, Repeat, Target, Trash2, Wand2, Zap } from "lucide-react";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DurationPickerField, TimePickerField, getNextTimeForStep } from "@/components/scheduling";
import { FrequencyPicker } from "@/components/FrequencyPicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { EditRitualSheet, type RitualData } from "@/components/EditRitualSheet";
import { RescheduleDrawer } from "@/components/RescheduleDrawer";
import { plannerPathfinderTheme } from "@/components/companion/plannerPathfinderTheme";
import { usePlannerPathfinderAppearance } from "@/hooks/usePlannerPathfinderAppearance";
import { DIFFICULTY_COLORS, QUEST_FORM_STYLES, type QuestFormDifficulty } from "@/components/quest-shared";
import { HABIT_XP_REWARDS } from "@/config/xpRewards";
import { cn } from "@/lib/utils";
import { resolveEpicEndDate } from "@/utils/epicDates";
import { toast } from "@/components/ui/sonner";

type CampaignHabit = {
  habit_id: string;
  habits: {
    id: string;
    title: string;
    difficulty: string;
    description?: string | null;
    frequency?: string | null;
    estimated_minutes?: number | null;
    preferred_time?: string | null;
    custom_days?: number[] | null;
    custom_month_days?: number[] | null;
    category?: "mind" | "body" | "soul" | null;
    reminder_enabled?: boolean | null;
    reminder_minutes_before?: number | null;
  } | null;
};

export type EditCampaignSheetEpic = {
  id: string;
  title: string;
  description?: string | null;
  target_days: number;
  start_date: string;
  end_date: string | null;
  status?: string;
  epic_habits?: CampaignHabit[] | null;
};

export type EditCampaignSheetDependencies = {
  activeEpics: EditCampaignSheetEpic[];
  updateEpic: (params: {
    epicId: string;
    updates: {
      title: string;
      description: string | null;
    };
  }) => Promise<void>;
  deleteEpic: (params: { epicId: string }) => Promise<void>;
  createCampaignRitual: (params: {
    epicId: string;
    title: string;
    difficulty: "easy" | "medium" | "hard";
    frequency: string;
    customDays: number[];
    preferredTime?: string | null;
    estimatedMinutes?: number | null;
  }) => Promise<void>;
  deleteRitual: (habitId: string) => Promise<boolean>;
};

export interface EditCampaignSheetFrameProps {
  epic: EditCampaignSheetEpic | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
  startWithAddRitual?: boolean;
  dependencies: EditCampaignSheetDependencies;
  visualPreview?: boolean;
  companionFrostedThemeStyle?: CSSProperties;
}

const DEFAULT_RITUAL_DAYS = [0, 1, 2, 3, 4, 5, 6];

const formatRitualDeleteError = (error: unknown): string | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const err = error as { code?: string; message?: string; hint?: string };
  const parts: string[] = [];
  if (err.code) parts.push(err.code);
  if (err.message) parts.push(err.message);
  if (err.hint) parts.push(`hint: ${err.hint}`);
  return parts.length > 0 ? parts.join(" — ") : undefined;
};

const ritualDifficultyOptions: Array<{
  value: QuestFormDifficulty;
  label: string;
  xp: number;
  icon: typeof Zap;
}> = [
  {
    value: "easy",
    label: "Easy",
    xp: HABIT_XP_REWARDS.EASY,
    icon: Zap,
  },
  {
    value: "medium",
    label: "Medium",
    xp: HABIT_XP_REWARDS.MEDIUM,
    icon: Flame,
  },
  {
    value: "hard",
    label: "Hard",
    xp: HABIT_XP_REWARDS.HARD,
    icon: Mountain,
  },
];

function CampaignRitualDifficultySelector({
  value,
  onChange,
}: {
  value: QuestFormDifficulty;
  onChange: (value: QuestFormDifficulty) => void;
}) {
  return (
    <div className="space-y-3">
      <Label className="text-sm font-bold text-foreground">
        Difficulty (affects XP reward)
      </Label>
      <RadioGroup value={value} onValueChange={onChange} className="grid grid-cols-3 gap-3">
        {ritualDifficultyOptions.map((option) => {
          const Icon = option.icon;
          const isSelected = value === option.value;

          return (
            <div key={option.value} className="relative">
              <RadioGroupItem value={option.value} id={`campaign-ritual-${option.value}`} className="peer sr-only" />
              <Label
                htmlFor={`campaign-ritual-${option.value}`}
                className={cn(
                  "flex min-h-[5.75rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border-[2px] px-2.5 py-3 text-center transition-all duration-200 ease-out active:scale-[0.98] motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                  isSelected
                    ? DIFFICULTY_COLORS[option.value].difficultyActive
                    : QUEST_FORM_STYLES.difficultyButtonInactive,
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full border-2",
                    isSelected
                      ? DIFFICULTY_COLORS[option.value].iconBubble
                      : "border-[hsl(var(--border)_/_0.72)] bg-card/[0.72] text-muted-foreground",
                  )}
                >
                  <Icon className="h-[1.125rem] w-[1.125rem]" />
                </span>
                <span className="font-semibold">{option.label}</span>
                <span className="text-xs text-muted-foreground">
                  +{option.xp} XP
                </span>
              </Label>
            </div>
          );
        })}
      </RadioGroup>
    </div>
  );
}

export function EditCampaignSheetFrame({
  epic,
  open,
  onOpenChange,
  onDeleted,
  startWithAddRitual = false,
  dependencies,
  visualPreview = false,
  companionFrostedThemeStyle,
}: EditCampaignSheetFrameProps) {
  const { themeModeClassName } = usePlannerPathfinderAppearance();
  const currentEpic = useMemo(
    () => dependencies.activeEpics.find((candidate) => candidate.id === epic?.id) ?? epic,
    [dependencies.activeEpics, epic],
  );

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingCampaign, setIsDeletingCampaign] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editingRitual, setEditingRitual] = useState<RitualData | null>(null);
  const [isDeletingRitual, setIsDeletingRitual] = useState(false);
  const [showAddRitual, setShowAddRitual] = useState(false);
  const [newRitualTitle, setNewRitualTitle] = useState("");
  const [newRitualDifficulty, setNewRitualDifficulty] = useState<QuestFormDifficulty>("medium");
  const [newRitualDays, setNewRitualDays] = useState<number[]>(DEFAULT_RITUAL_DAYS);
  const [newRitualPreferredTime, setNewRitualPreferredTime] = useState<string | null>(null);
  const [newRitualEstimatedMinutes, setNewRitualEstimatedMinutes] = useState<number | null>(null);
  const [isAddingRitual, setIsAddingRitual] = useState(false);

  useEffect(() => {
    if (!open || !currentEpic) return;
    setTitle(currentEpic.title);
    setDescription(currentEpic.description ?? "");
  }, [currentEpic, open]);

  useEffect(() => {
    if (!open || !currentEpic || !startWithAddRitual) return;
    setShowAddRitual(true);
  }, [currentEpic, open, startWithAddRitual]);

  useEffect(() => {
    if (!open) {
      setEditingRitual(null);
      setShowDeleteConfirm(false);
      setShowAddRitual(false);
      setNewRitualTitle("");
      setNewRitualDifficulty("medium");
      setNewRitualDays(DEFAULT_RITUAL_DAYS);
      setIsSaving(false);
      setIsDeletingCampaign(false);
      setIsDeletingRitual(false);
      setIsAddingRitual(false);
    }
  }, [open]);

  const resolvedEndDate = useMemo(
    () => (currentEpic ? resolveEpicEndDate(currentEpic) : null),
    [currentEpic],
  );

  const rituals = useMemo(
    () =>
      (currentEpic?.epic_habits ?? [])
        .filter((link): link is CampaignHabit & { habits: NonNullable<CampaignHabit["habits"]> } => Boolean(link.habits))
        .map((link) => link.habits),
    [currentEpic],
  );

  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();
  const normalizedCurrentDescription = currentEpic?.description?.trim() ?? "";
  const hasChanges = Boolean(
    currentEpic
    && (
      trimmedTitle !== currentEpic.title
      || trimmedDescription !== normalizedCurrentDescription
    ),
  );

  const handleSave = async () => {
    if (!currentEpic || !trimmedTitle || !hasChanges) return;

    setIsSaving(true);
    try {
      await dependencies.updateEpic({
        epicId: currentEpic.id,
        updates: {
          title: trimmedTitle,
          description: trimmedDescription.length > 0 ? trimmedDescription : null,
        },
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCampaign = async () => {
    if (!currentEpic) return;

    setIsDeletingCampaign(true);
    try {
      await dependencies.deleteEpic({ epicId: currentEpic.id });
      setShowDeleteConfirm(false);
      onOpenChange(false);
      onDeleted?.();
    } finally {
      setIsDeletingCampaign(false);
    }
  };

  const handleDeleteRitual = async (habitId: string) => {
    setIsDeletingRitual(true);
    try {
      const didDelete = await dependencies.deleteRitual(habitId);
      if (didDelete) {
        toast.success("Ritual deleted");
      }
    } catch (error) {
      console.error("Error deleting ritual:", error);
      const description = formatRitualDeleteError(error);
      toast.error("Failed to delete ritual", description ? { description } : undefined);
    } finally {
      setIsDeletingRitual(false);
      setEditingRitual(null);
    }
  };

  const handleAddRitual = async () => {
    if (!currentEpic || !newRitualTitle.trim()) return;

    setIsAddingRitual(true);
    try {
      await dependencies.createCampaignRitual({
        epicId: currentEpic.id,
        title: newRitualTitle.trim(),
        difficulty: newRitualDifficulty,
        frequency: newRitualDays.length === 7 ? "daily" : "custom",
        customDays: newRitualDays.length === 7 ? [] : newRitualDays,
        preferredTime: newRitualPreferredTime,
        estimatedMinutes: newRitualEstimatedMinutes,
      });
      setNewRitualTitle("");
      setNewRitualDifficulty("medium");
      setNewRitualDays(DEFAULT_RITUAL_DAYS);
      setNewRitualPreferredTime(null);
      setNewRitualEstimatedMinutes(null);
      setShowAddRitual(false);
    } finally {
      setIsAddingRitual(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          className={cn(
            themeModeClassName,
            plannerPathfinderTheme.shell,
            "fixed flex h-[88dvh] max-h-[88dvh] flex-col overflow-hidden rounded-t-[2.25rem] px-0 pb-0",
          )}
          data-testid="edit-campaign-sheet-shell"
          style={companionFrostedThemeStyle}
        >
          <div className={plannerPathfinderTheme.shellGloss} />
          <div className={plannerPathfinderTheme.shellGlow} />

          <SheetHeader className="relative z-10 px-4 pt-4 sm:px-5 sm:pt-5">
            <div className={plannerPathfinderTheme.headerBar}>
              <div className={cn(plannerPathfinderTheme.heroIcon, "h-12 w-12 shrink-0 rounded-[1rem]")}>
                <Pencil className="h-5 w-5" />
              </div>
              <div className="min-w-0 text-left">
                <SheetTitle className="text-xl text-foreground">
                  Edit Campaign
                </SheetTitle>
                <SheetDescription className="text-sm text-muted-foreground">
                  Update campaign details, manage linked rituals, or permanently delete this campaign.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <ScrollArea className={plannerPathfinderTheme.scrollWell}>
            <div className="space-y-5 px-4 py-4 text-foreground sm:px-5" data-vaul-no-drag>
              <section className={cn(plannerPathfinderTheme.raisedPanel, "space-y-4 p-4")}>
                <div className="space-y-2">
                  <Label htmlFor="campaign-title" className="text-foreground">Campaign name</Label>
                  <Input
                    id="campaign-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Name your campaign"
                    className={plannerPathfinderTheme.textField}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="campaign-description" className="text-foreground">Description</Label>
                  <Textarea
                    id="campaign-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="What is this campaign about?"
                    rows={4}
                    className={plannerPathfinderTheme.textField}
                  />
                </div>
              </section>

              <section className={cn(plannerPathfinderTheme.mutedPanel, "space-y-3 p-4")}>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-celestial-blue" />
                  <h3 className="text-sm font-semibold">Timeline</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  {resolvedEndDate
                    ? `Deadline: ${new Date(resolvedEndDate).toLocaleDateString()}`
                    : "No deadline is set for this campaign yet."}
                </p>
                {currentEpic && resolvedEndDate ? (
                  visualPreview ? (
                    <Button type="button" variant="outline" className={cn(plannerPathfinderTheme.outlineButton, "gap-2")}>
                      <Wand2 className="h-4 w-4" />
                      Adjust timeline
                    </Button>
                  ) : (
                    <RescheduleDrawer
                      epicId={currentEpic.id}
                      epicTitle={currentEpic.title}
                      epicGoal={currentEpic.description ?? undefined}
                      currentDeadline={resolvedEndDate}
                      visualStyle="planner"
                      companionFrostedThemeStyle={companionFrostedThemeStyle}
                    >
                      <Button type="button" variant="outline" className={cn(plannerPathfinderTheme.outlineButton, "gap-2")}>
                        <Wand2 className="h-4 w-4" />
                        Adjust timeline
                      </Button>
                    </RescheduleDrawer>
                  )
                ) : null}
              </section>

              <section className={cn(plannerPathfinderTheme.raisedPanel, "space-y-4 p-4")}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Repeat className="h-4 w-4 text-epic-nature" />
                    <h3 className="text-sm font-semibold">Rituals</h3>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(plannerPathfinderTheme.outlineButton, "gap-2")}
                    onClick={() => setShowAddRitual((current) => !current)}
                  >
                    <Plus className="h-4 w-4" />
                    Add ritual
                  </Button>
                </div>

                {showAddRitual ? (
                  <div className={cn(plannerPathfinderTheme.mutedPanel, "space-y-4 border-dashed p-4")}>
                    <div className="space-y-2">
                      <Label htmlFor="new-ritual-title" className="text-foreground">Ritual name</Label>
                      <Input
                        id="new-ritual-title"
                        value={newRitualTitle}
                        onChange={(event) => setNewRitualTitle(event.target.value)}
                        placeholder="Add a campaign ritual"
                        className={plannerPathfinderTheme.textField}
                      />
                    </div>
                    <CampaignRitualDifficultySelector
                      value={newRitualDifficulty}
                      onChange={setNewRitualDifficulty}
                    />
                    <FrequencyPicker
                      selectedDays={newRitualDays}
                      onDaysChange={setNewRitualDays}
                      variant="quest-soft"
                      activeTone={DIFFICULTY_COLORS.medium.pill}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <TimePickerField
                        value={newRitualPreferredTime}
                        onChange={setNewRitualPreferredTime}
                        label="Ritual time"
                        placeholder="No time"
                        ariaLabel="New ritual time"
                        variant="quest-soft"
                        seedValueOnOpen={() => getNextTimeForStep(30)}
                      />
                      <DurationPickerField
                        value={newRitualEstimatedMinutes}
                        onChange={setNewRitualEstimatedMinutes}
                        label="Duration"
                        variant="quest-soft"
                      />
                    </div>
                    <div className="flex gap-3">
                      <Button
                        type="button"
                        className={cn(plannerPathfinderTheme.primaryButton, "gap-2")}
                        disabled={isAddingRitual || newRitualTitle.trim().length === 0 || newRitualDays.length === 0}
                        onClick={handleAddRitual}
                      >
                        {isAddingRitual ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        Save ritual
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isAddingRitual}
                        className="text-muted-foreground hover:bg-card/70 hover:text-foreground"
                        onClick={() => {
                          setShowAddRitual(false);
                          setNewRitualTitle("");
                          setNewRitualDifficulty("medium");
                          setNewRitualDays(DEFAULT_RITUAL_DAYS);
                          setNewRitualPreferredTime(null);
                          setNewRitualEstimatedMinutes(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}

                {rituals.length > 0 ? (
                  <div className="space-y-3">
                    {rituals.map((ritual) => (
                      <button
                        key={ritual.id}
                        type="button"
                        className={cn(
                          plannerPathfinderTheme.mutedPanel,
                          "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-transform hover:-translate-y-0.5 hover:bg-card",
                        )}
                        onClick={() => {
                          if (visualPreview) return;

                          setEditingRitual({
                            habitId: ritual.id,
                            title: ritual.title,
                            description: ritual.description ?? null,
                            difficulty: ritual.difficulty,
                            frequency: ritual.frequency ?? undefined,
                            estimated_minutes: ritual.estimated_minutes ?? null,
                            preferred_time: ritual.preferred_time ?? null,
                            category: ritual.category ?? null,
                            reminder_enabled: ritual.reminder_enabled,
                            reminder_minutes_before: ritual.reminder_minutes_before,
                            custom_days: ritual.custom_days ?? null,
                            custom_month_days: ritual.custom_month_days ?? null,
                          });
                        }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{ritual.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {ritual.frequency ?? "daily"}
                          </p>
                        </div>
                        <Pencil className="h-4 w-4 shrink-0 text-[hsl(var(--stardust-gold))]" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-[1.5rem] border-[3px] border-dashed border-border/70 bg-card/45 px-4 py-6 text-center text-sm text-muted-foreground">
                    No rituals are linked to this campaign yet.
                  </div>
                )}
              </section>

              <section className="space-y-3 rounded-[1.5rem] border-[3px] border-destructive/45 bg-destructive/10 p-4 text-destructive shadow-[0_8px_0_hsl(var(--destructive)_/_0.18)]">
                <div className="flex items-center gap-2">
                  <Trash2 className="h-4 w-4" />
                  <h3 className="text-sm font-semibold">Danger zone</h3>
                </div>
                <p className="text-sm text-destructive/80">
                  Permanently delete this campaign, its linked rituals, and any incomplete ritual tasks.
                </p>
                <Button
                  type="button"
                  variant="destructive"
                  className="gap-2"
                  disabled={isDeletingCampaign || !currentEpic}
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  {isDeletingCampaign ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Delete campaign
                </Button>
              </section>
            </div>
          </ScrollArea>

          <SheetFooter className={cn(plannerPathfinderTheme.footerBar, "relative z-10 shrink-0 px-4 pb-safe pt-4 sm:px-5")}>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSaving || isDeletingCampaign}
              className={plannerPathfinderTheme.outlineButton}
            >
              Close
            </Button>
            <Button
              type="button"
              className={cn(plannerPathfinderTheme.primaryButton, "gap-2")}
              disabled={!currentEpic || !trimmedTitle || !hasChanges || isSaving || isDeletingCampaign}
              onClick={handleSave}
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
              Save changes
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {!visualPreview ? (
        <EditRitualSheet
          ritual={editingRitual}
          open={!!editingRitual}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setEditingRitual(null);
            }
          }}
          onDelete={handleDeleteRitual}
          isDeleting={isDeletingRitual}
          companionFrostedThemeStyle={companionFrostedThemeStyle}
        />
      ) : null}

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the campaign, its rituals, and incomplete linked tasks. Completed history will stay in your timeline.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingCampaign}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteCampaign();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeletingCampaign}
            >
              {isDeletingCampaign ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Delete campaign
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
