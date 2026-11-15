import {GoalQuestSuggestion} from '@/features/quests/GoalQuestSuggestion';
import { confirmQuestMove, revealQuestCard } from "@/components/calendar/agendaFeedback";
import { MovePlannerSessionDialog } from "@/components/MovePlannerSessionDialog";
import { movePlannerSession } from "@/services/movePlannerSession";
import { isSeriesTask } from "@/shared/taskItems";
import { upsertPlannerRecords } from "@/utils/plannerLocalStore";
import { canSyncPlannerFromRemote, getPlannerRemoteSyncEpoch, withPlannerRemoteSnapshotApply, withPlannerRemoteSyncLock, syncLocalHabitsFromRemote } from "@/utils/plannerSync";
import {DeleteQuestConfirmation,isRecurringQuest,type QuestDeletionScope} from '@/features/quests/components/DeleteQuestConfirmation';
import { reportTutorialQuestResult } from '@/features/storybook/tutorialQuest';
import { canonicalQuest } from '@/utils/zonedQuest';
import { useState, useMemo, useEffect, useRef, useCallback, useLayoutEffect } from "react";
import { useWeekSwipe } from "@/hooks/useWeekSwipe";
import { useQuestScheduleGuard } from "@/hooks/useQuestScheduleGuard";
import { format, addDays, isSameDay, parseISO, eachDayOfInterval, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Compass } from "lucide-react";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { useLocation, useNavigate } from "react-router-dom";
import { PageTransition } from "@/components/PageTransition";
import { CinematicPageBackground } from "@/components/CinematicPageBackground";
import { AgendaSessionCheckin } from "@/features/campaign-plan/AgendaSessionCheckin";
import { TodaysAgenda } from "@/components/TodaysAgenda";
import { DesktopWeekPlanner } from "@/components/DesktopWeekPlanner";
import { cn } from "@/lib/utils";

import { CalendarToolbar, type CalendarView } from "@/components/calendar/CalendarToolbar";
import { CalendarAlternateViews } from "@/components/calendar/CalendarAlternateViews";
import { QuestSummary, type QuestSummaryTask } from "@/components/calendar/QuestSummary";
import { readSecondSession, secondSessionAction, persistSecondSession } from '@/features/quest-planner/agendaQuestProposal';
import { recordChange } from '@/features/quest-planner/agendaChangeHistory';
import { AddQuestSheet, AddQuestData } from "@/components/AddQuestSheet";
import type { QuestAttachmentInput } from "@/types/questAttachments";
import { PageInfoButton } from "@/components/PageInfoButton";
import { PageInfoModal } from "@/components/PageInfoModal";
import { StreakFreezePromptModal } from "@/components/StreakFreezePromptModal";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/sonner";

import { EditQuestDialog } from "@/features/quests/components/EditQuestDialog";
import type { QuestComposerPrefillDraft } from "@/features/quests/types";
import { applySubtaskTitlePlan } from "@/features/tasks/lib/subtaskWrites";
import { EditRitualSheet, RitualData } from "@/components/EditRitualSheet";
import { useResilience } from "@/contexts/ResilienceContext";
import { useDailyTasks } from "@/hooks/useDailyTasks";
import { useCalendarTasks } from "@/hooks/useCalendarTasks";
import { fetchDailyTaskByIdRemote, type DailyTask } from "@/services/dailyTasksRemote";
import { useStreakMultiplier } from "@/hooks/useStreakMultiplier";
import { useHabitSurfacing } from "@/hooks/useHabitSurfacing";
import { useRecurringTaskSpawner } from "@/hooks/useRecurringTaskSpawner";
import { useAuth } from "@/hooks/useAuth";
import { useAccountPreference } from "@/hooks/useAccountPreference";
import { useProfile } from "@/hooks/useProfile";
import { useStreakAtRisk } from "@/hooks/useStreakAtRisk";

import { useOnboardingTaskCleanup } from "@/hooks/useOnboardingTaskCleanup";
import { useEpics } from "@/hooks/useEpics";
import { useInboxTasks } from "@/hooks/useInboxTasks";
import { useDeepLink } from "@/contexts/DeepLinkContext";
import { logger } from "@/utils/logger";
import { CAMPAIGN_CREATED_ANIMATION_COMPLETE_EVENT } from "@/utils/tutorialEvents";

import { useAIInteractionTracker } from "@/hooks/useAIInteractionTracker";
import { Pathfinder } from "@/components/Pathfinder";
import { CampaignCreatedAnimation } from "@/components/CampaignCreatedAnimation";
import { QuestsErrorBoundary } from "@/components/SectionErrorBoundary";

import { useTaskCompletionWithInteraction, type InteractionType } from "@/hooks/useTaskCompletionWithInteraction";
import { InteractionLogModal } from "@/components/tasks/InteractionLogModal";
import { getCalendarSendSuccessCopy, useQuestCalendarSync } from "@/hooks/useQuestCalendarSync";
import { useCalendarIntegrations } from "@/hooks/useCalendarIntegrations";
import { useExternalCalendarEvents } from "@/hooks/useExternalCalendarEvents";
import { useCalendarQuestImports } from "@/hooks/useCalendarQuestImports";
import {
  buildCalendarSendTargetOptions,
  isCalendarSendTargetAvailable,
  type CalendarSendTarget,
} from "@/utils/calendarDestinationOptions";
import { HourlyViewModal } from "@/components/HourlyViewModal";
import {
  JourneysCompanionPlannerModal,
  type JourneysQuestProposalEditHandoff,
  type JourneysQuestProposalEditResult,
} from "@/components/journeys/JourneysCompanionPlannerModal";
import { AgendaConversation } from "@/features/quest-planner/AgendaConversation";
import { DraggableFAB } from "@/components/DraggableFAB";
import { usePostOnboardingMentorGuidance } from "@/hooks/usePostOnboardingMentorGuidance";
import { JOURNEYS_RESET_TO_TODAY_EVENT, JOURNEYS_ROUTE } from "@/pages/journeysDateSync";
import { isOnboardingCleanupEligible } from "@/pages/journeysCleanupEligibility";
import { useMainTabVisibility } from "@/contexts/MainTabVisibilityContext";
import { SEND_TO_CALENDAR_ENABLED } from "@/utils/calendarFeatureFlags";
import { COMPANION_FLOATING_ACTION_BUTTON_ENABLED } from "@/config/companionLauncherFeatureFlags";
import { useJourneysCompanionVisual } from "@/hooks/useJourneysCompanionVisual";
import { useJourneysLayoutMode } from "@/hooks/useJourneysLayoutMode";
import { getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";
import { isMacDesignedForIPadIOSApp, isMacSession } from "@/utils/platformTargets";
import { QUEST_ACTION_TOAST_DURATION_MS } from "@/constants/questToast";
import { trackResilienceEvent } from "@/utils/resilienceTelemetry";
import { normalizeUuidLikeId } from "@/utils/offlineId";
import { parseNaturalLanguage } from "@/features/tasks/hooks/useNaturalLanguageParser";
import {
  buildVoiceQuestPrefillFromTranscript,
} from "@/features/quests/utils/voiceQuestPrefill";
import { resolveCampaignBuilderInitialGoal } from "@/shared/bigGoalIntent";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { VoiceInputFeedback } from "@/components/voice/VoiceInputFeedback";
import type { CompanionPlannerLaunchIntent, CompanionPlannerProposal } from "@/types/companionPlanner";
import {
  clearCampaignBuilderDraftSnapshot,
  clearCreationPopupMarker,
  readCampaignBuilderDraftSnapshot,
  readCreationPopupMarker,
  type CampaignBuilderDraftSnapshot,
  writeCreationPopupMarker,
} from "@/utils/creationPopupPersistence";
import { useLocalDay } from "@/hooks/useLocalDay";
import { createPlanDayCompanionLaunchIntent } from "@/utils/companionPlannerLaunchContext";
import {
  externalCalendarEventKey,
  externalEventsForDay,
  externalCalendarEventToCalendarTask,
} from "@/types/externalCalendar";

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_INPUT_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const toEditableQuestTask = (
  task: Pick<DailyTask, "id" | "task_text"> & Partial<EditableQuestTask>,
): EditableQuestTask => ({
  schedule_timezone: task.schedule_timezone,
  flexibility: task.flexibility,
  parent_template_id: task.parent_template_id,
  recurrence_end_date: task.recurrence_end_date,
  id: task.id,
  task_text: task.task_text,
  task_date: task.task_date ?? null,
  difficulty: task.difficulty ?? "medium",
  scheduled_time: task.scheduled_time ?? null,
  estimated_duration: task.estimated_duration ?? 30,
  recurrence_pattern: task.recurrence_pattern ?? null,
  recurrence_days: task.recurrence_days ?? [],
  recurrence_month_days: task.recurrence_month_days ?? [],
  recurrence_custom_period: task.recurrence_custom_period ?? null,
  reminder_enabled: task.reminder_enabled ?? false,
  reminder_minutes_before: task.reminder_minutes_before ?? 15,
  reminder_offsets_minutes: task.reminder_offsets_minutes ?? [],
  category: task.category ?? null,
  notes: task.notes ?? null,
  habit_source_id: task.habit_source_id ?? null,
  image_url: task.image_url ?? null,
  attachments: task.attachments ?? [],
  location: task.location ?? null,
  subtasks: task.subtasks ?? [],
});

interface CreatedCampaignData {
  title: string;
  habits: Array<{ title: string }>;
  manual?: boolean;
}

type EditableQuestTask = Pick<
  DailyTask,
  | "schedule_timezone"
  | "flexibility"
  | "parent_template_id"
  | "recurrence_end_date"
  | "id"
  | "task_text"
  | "task_date"
  | "difficulty"
  | "scheduled_time"
  | "estimated_duration"
  | "recurrence_pattern"
  | "recurrence_days"
  | "recurrence_month_days"
  | "recurrence_custom_period"
  | "reminder_enabled"
  | "reminder_minutes_before"
  | "reminder_offsets_minutes"
  | "category"
  | "notes"
  | "habit_source_id"
  | "image_url"
  | "attachments"
  | "location"
  | "subtasks"
>;

type DesktopPlannerMode = "week" | "day";
const MAC_TIMED_TASK_DURATION_FALLBACK_MINUTES = 30;
const createPlannerLaunchIntentId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const parseDateKeyAtNoon = (dateKey: string): Date => parseISO(`${dateKey}T12:00:00`);

const readPlannerString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const readPlannerNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const readPlannerStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
      .filter((entry): entry is string => typeof entry === "string" && Boolean(entry.trim()))
      .map((entry) => entry.trim())
    : [];

const buildPlannerQuestPrefill = (
  proposal: CompanionPlannerProposal,
): QuestComposerPrefillDraft | null => {
  if (proposal.kind !== "create_quest") return null;

  const payload = proposal.payload;
  const title = readPlannerString(payload.taskText) ?? readPlannerString(payload.title) ?? proposal.title.trim();
  if (!title) return null;
  const difficulty = payload.difficulty === "easy" || payload.difficulty === "hard"
    ? payload.difficulty
    : "medium";

  return {
    text: title,
    category: payload.category === "mind" || payload.category === "body" || payload.category === "soul" ? payload.category : undefined,
    taskDate: readPlannerString(payload.taskDate),
    difficulty,
    scheduledTime: readPlannerString(payload.scheduledTime),
    estimatedDuration: readPlannerNumber(payload.estimatedDuration),
    recurrencePattern: readPlannerString(payload.recurrencePattern),
    recurrenceDays: Array.isArray(payload.recurrenceDays)
      ? payload.recurrenceDays.filter((day): day is number => Number.isInteger(day))
      : [],
    recurrenceMonthDays: Array.isArray(payload.recurrenceMonthDays)
      ? payload.recurrenceMonthDays.filter((day): day is number => Number.isInteger(day))
      : [],
    recurrenceCustomPeriod:
      payload.recurrenceCustomPeriod === "week" || payload.recurrenceCustomPeriod === "month"
        ? payload.recurrenceCustomPeriod
        : null,
    reminderEnabled: payload.reminderEnabled === true,
    reminderMinutesBefore: readPlannerNumber(payload.reminderMinutesBefore) ?? 15,
    moreInformation: readPlannerString(payload.notes) ?? readPlannerString(payload.moreInformation),
    location: readPlannerString(payload.location),
    subtasks: readPlannerStringArray(payload.subtasks),
    creationSource: payload.draftDestination === "inbox" ? "inbox" : "nlp",
  };
};

const Journeys = () => {
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const { isTabActive } = useMainTabVisibility();
  const journeysLayoutMode = useJourneysLayoutMode();
  const isDesktopLayout = journeysLayoutMode === "desktop";
  const isMacHostedIOSApp = useMemo(() => isMacDesignedForIPadIOSApp(), []);
  const isMacDesktopSession = useMemo(() => isMacSession(), []);
  const companionVisual = useJourneysCompanionVisual();
  const companionFavoriteColor = companionVisual.favoriteColor;
  const companionFrostedThemeStyle = useMemo(
    () => getCompanionFrostedThemeStyle(companionFavoriteColor),
    [companionFavoriteColor],
  );
  const macTimedTaskDurationFallbackMinutes = isMacDesktopSession
    ? MAC_TIMED_TASK_DURATION_FALLBACK_MINUTES
    : undefined;
  const effectiveTodayDateKey = useLocalDay();
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    parseDateKeyAtNoon(effectiveTodayDateKey),
  );
  const [datePillCenterRequestKey, setDatePillCenterRequestKey] = useState(0);
  const [agendaCenterNowRequestKey, setAgendaCenterNowRequestKey] = useState(0);
  const [datePillCenterRequestDateKey, setDatePillCenterRequestDateKey] = useState(() =>
    effectiveTodayDateKey,
  );
  const [askSchedule, setAskSchedule] = useState<"chat"|"talk"|null>(null);
  const conversationDay = useRef("");
  const selectedDayKey = format(selectedDate, "yyyy-MM-dd");
  const openAgendaConversation = (mode: "chat" | "talk") => {
    conversationDay.current = selectedDayKey;
    setAskSchedule(mode);
  };
  const [showPageInfo, setShowPageInfo] = useState(false);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [isCompanionPlannerPinned, setIsCompanionPlannerPinned] = useState(false);
  const [isPlannerQuestEditHandoffActive, setIsPlannerQuestEditHandoffActive] = useState(false);
  const [plannerLaunchIntent, setPlannerLaunchIntent] = useState<CompanionPlannerLaunchIntent | null>(null);
  const [showMonthView, setShowMonthView] = useState(false);
  const { user } = useAuth();
  const [calendarView, setCalendarView] = useAccountPreference<CalendarView>(
    user?.id, "calendar-view", "day", ["day", "agenda", "three-day", "month"],
  );
  const [desktopPlannerMode, setDesktopPlannerMode] = useState<DesktopPlannerMode>("week");

  const [prefilledTime, setPrefilledTime] = useState<string | null>(null);
  const [questSheetPrefillDraft, setQuestSheetPrefillDraft] = useState<QuestComposerPrefillDraft | null>(null);
  const [questSheetPrefillKey, setQuestSheetPrefillKey] = useState<string | null>(null);
  const [autoRestoreQuestDraftOnOpen, setAutoRestoreQuestDraftOnOpen] = useState(false);

  // Campaign creation state
  const [showPathfinder, setShowPathfinder] = useState(false);
  const [pathfinderInitialGoal, setPathfinderInitialGoal] = useState("");
  const [pathfinderSessionKey, setPathfinderSessionKey] = useState(0);
  const [pathfinderResumeDraft, setPathfinderResumeDraft] = useState<CampaignBuilderDraftSnapshot | null>(null);
  const [pathfinderResumeDraftKey, setPathfinderResumeDraftKey] = useState<string | null>(null);
  const [showCreatedAnimation, setShowCreatedAnimation] = useState(false);
  const [createdCampaignData, setCreatedCampaignData] = useState<CreatedCampaignData | null>(null);
  const [isInboxExpanded, setIsInboxExpanded] = useState(false);
  const previousIsJourneysRouteActiveRef = useRef(false);
  const previousJourneysLocationSignatureRef = useRef<string | null>(null);
  const pendingSelectedDateResetRef = useRef(false);
  const pendingCurrentDateCenterRequestRef = useRef(false);
  const hasUserDateInteractionRef = useRef(false);
  const previousEffectiveTodayDateKeyRef = useRef<string | null>(null);
  const selectedDateRef = useRef(selectedDate);
  const showAddSheetRef = useRef(showAddSheet);
  const showPathfinderRef = useRef(showPathfinder);
  const scheduledTimeUpdateQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const inboxSectionRef = useRef<HTMLDivElement | null>(null);
  const notificationTaskProcessedRef = useRef<string | null>(null);
  const notificationTaskDatePinnedRef = useRef(false);
  const plannerDatePinnedRef = useRef(false);
  const plannerQuestEditResolverRef = useRef<
    ((result: JourneysQuestProposalEditResult) => void) | null
  >(null);
  const hasInitializedInboxVisibilityRef = useRef(false);
  const tutorialOverlayCleanupSignatureRef = useRef<string | null>(null);
  const hasConsumedCreationPopupResumeRef = useRef(false);
  const { isActive: tutorialActive, currentStep: tutorialStep, currentSubstep: tutorialSubstep } =
    usePostOnboardingMentorGuidance();
  const shouldAutoFillTutorialTime =
    tutorialActive && tutorialStep === "create_quest" && tutorialSubstep === "select_time";

  const isInboxRequested = useMemo(
    () => new URLSearchParams(location.search).get("section") === "inbox",
    [location.search],
  );
  const requestedTaskId = useMemo(
    () => new URLSearchParams(location.search).get("taskId"),
    [location.search],
  );
  const isJourneysRouteActive = isTabActive && location.pathname === JOURNEYS_ROUTE;
  useEffect(() => {
    if (isJourneysRouteActive && isInboxRequested && !requestedTaskId) {
      navigate("/campaigns?section=inbox", { replace: true });
    }
  }, [isJourneysRouteActive, isInboxRequested, requestedTaskId, navigate]);
  const journeysLocationSignature = `${location.pathname}${location.search}`;

  // Auth and profile for onboarding
  const queryClient = useQueryClient();
  const { queueAction, shouldQueueWrites, retryNow } = useResilience();
  const { profile, loading: profileLoading } = useProfile();
  const effectiveTodayDate = useMemo(
    () => parseDateKeyAtNoon(effectiveTodayDateKey),
    [effectiveTodayDateKey],
  );

  // Streak freeze
  const {
    needsStreakDecision,
    currentStreak: freezeStreak,
    freezesAvailable,
    useFreeze,
    resetStreak,
    isResolving
  } = useStreakAtRisk();

  // Edit quest state (for regular quests)
  const [editingTask, setEditingTask] = useState<EditableQuestTask | null>(null);

  // Edit ritual state (for tasks linked to habits)
  const [editingRitual, setEditingRitual] = useState<RitualData | null>(null);
  const closeEditingRitual = useCallback(() => {
    notificationTaskDatePinnedRef.current = false;
    setEditingRitual(null);
  }, []);

  const tutorialQuestRequestRef = useRef<string | null>(null);
  const finishTutorialQuest = useCallback((saved: boolean) => {
    const id = tutorialQuestRequestRef.current;
    tutorialQuestRequestRef.current = null;
    if (id) reportTutorialQuestResult(id, saved);
  }, []);
  useEffect(() => () => finishTutorialQuest(false), [finishTutorialQuest]);

  const setAddQuestSheetOpen = useCallback((nextOpen: boolean) => {
    showAddSheetRef.current = nextOpen;
    setShowAddSheet(nextOpen);
  }, []);

  const clearQuestCreationPopupState = useCallback(() => {
    clearCreationPopupMarker(user?.id, "quest");
    setAutoRestoreQuestDraftOnOpen(false);
  }, [user?.id]);

  const clearCampaignCreationPopupState = useCallback(() => {
    clearCreationPopupMarker(user?.id, "campaign");
    clearCampaignBuilderDraftSnapshot(user?.id);
    setPathfinderResumeDraft(null);
    setPathfinderResumeDraftKey(null);
  }, [user?.id]);

  const finishPlannerQuestEditHandoff = useCallback((result: JourneysQuestProposalEditResult) => {
    const resolve = plannerQuestEditResolverRef.current;
    plannerQuestEditResolverRef.current = null;
    setIsPlannerQuestEditHandoffActive(false);
    resolve?.(result);
  }, []);

  const handleAddQuestSheetOpenChange = useCallback((nextOpen: boolean) => {
    setAddQuestSheetOpen(nextOpen);
    if (!nextOpen) {
      finishTutorialQuest(false);
      finishPlannerQuestEditHandoff({ saved: false });
      clearQuestCreationPopupState();
      setPrefilledTime(null);
      setQuestSheetPrefillDraft(null);
      setQuestSheetPrefillKey(null);
    }
  }, [clearQuestCreationPopupState, finishPlannerQuestEditHandoff, finishTutorialQuest, setAddQuestSheetOpen]);

  const openAddQuestSheet = useCallback((options?: {
    date?: Date;
    time?: string | null;
    prefillDraft?: QuestComposerPrefillDraft | null;
    prefillKey?: string | null;
  }) => {
    if (options?.date) {
      setSelectedDate(options.date);
    }
    setPrefilledTime(options?.time ?? options?.prefillDraft?.scheduledTime ?? null);
    setQuestSheetPrefillDraft(options?.prefillDraft ?? null);
    setQuestSheetPrefillKey(options?.prefillKey ?? null);
    setAutoRestoreQuestDraftOnOpen(false);
    setAddQuestSheetOpen(true);
  }, [setAddQuestSheetOpen]);

  const handleQuestProposalEditHandoff = useCallback<JourneysQuestProposalEditHandoff>((proposal) => {
    const prefillDraft = buildPlannerQuestPrefill(proposal);
    if (!prefillDraft) {
      return Promise.resolve({ saved: false });
    }

    finishPlannerQuestEditHandoff({ saved: false });
    setIsPlannerQuestEditHandoffActive(true);
    openAddQuestSheet({
      time: prefillDraft.scheduledTime ?? null,
      prefillDraft,
      prefillKey: proposal.id,
    });

    return new Promise<JourneysQuestProposalEditResult>((resolve) => {
      plannerQuestEditResolverRef.current = resolve;
    });
  }, [finishPlannerQuestEditHandoff, openAddQuestSheet]);

  const handleEditQuestDialogOpenChange = useCallback((nextOpen: boolean) => {
    if (nextOpen) return;
    notificationTaskDatePinnedRef.current = false;
    setEditingTask(null);
  }, []);

  const openCampaignBuilder = useCallback((initialGoal?: string | null) => {
    setPathfinderInitialGoal(initialGoal?.trim() ?? "");
    setPathfinderResumeDraft(null);
    setPathfinderResumeDraftKey(null);
    setPathfinderSessionKey((currentKey) => currentKey + 1);
    setShowPathfinder(true);
  }, []);

  const openCompanionPlanner = useCallback((intent?: CompanionPlannerLaunchIntent | null) => {
    if (intent) {
      if (intent.target === "campaign_builder") {
        openCampaignBuilder(resolveCampaignBuilderInitialGoal(intent.message, undefined));
        return;
      }
      if (intent.selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(intent.selectedDate)) {
        const launchDate = new Date(`${intent.selectedDate}T00:00:00`);
        if (!Number.isNaN(launchDate.getTime())) {
          plannerDatePinnedRef.current = true;
          hasUserDateInteractionRef.current = true;
          pendingSelectedDateResetRef.current = false;
          setSelectedDate(launchDate);
        }
      }
      setPlannerLaunchIntent(intent);
    }
    setIsCompanionPlannerPinned(true);
  }, [openCampaignBuilder]);

  const voiceAdd = useVoiceInput({
    onFinalResult: (transcript) => {
      const cleanedTranscript = transcript.trim();
      if (!cleanedTranscript) return;

      const prefillDraft = buildVoiceQuestPrefillFromTranscript(cleanedTranscript);
      const nextSelectedDate = prefillDraft.taskDate
        ? new Date(`${prefillDraft.taskDate}T00:00:00`)
        : selectedDate;

      openAddQuestSheet({
        date: nextSelectedDate,
        time: prefillDraft.scheduledTime ?? null,
        prefillDraft,
        prefillKey: createPlannerLaunchIntentId(),
      });
    },
    onError: (message) => {
      toast.error(message);
    },
    onPermissionNeeded: () => {
      toast.error("Microphone access is required for voice capture.");
    },
    language: "en-US",
    autoStopOnSilence: true,
  });
  const { isRecording: isVoiceAddRecording, isSupported: isVoiceAddSupported, toggleRecording: toggleVoiceAddRecording } = voiceAdd;


  const openCampaignBuilderFromAssistant = useCallback((message: string) => {
    const parsed = parseNaturalLanguage(message);
    const initialGoal = resolveCampaignBuilderInitialGoal(message, parsed.text);

    setPlannerLaunchIntent(null);
    setIsCompanionPlannerPinned(false);
    openCampaignBuilder(initialGoal);
  }, [openCampaignBuilder]);

  const handlePathfinderOpenChange = useCallback((nextOpen: boolean) => {
    setShowPathfinder(nextOpen);
    if (!nextOpen) {
      clearCampaignCreationPopupState();
      setPathfinderInitialGoal("");
    }
  }, [clearCampaignCreationPopupState]);

  useEffect(() => {
    if (!user?.id || !showAddSheet) return;

    writeCreationPopupMarker(user.id, {
      surface: "quest",
      route: JOURNEYS_ROUTE,
      selectedDate: format(selectedDate, "yyyy-MM-dd"),
      updatedAt: new Date().toISOString(),
    });
  }, [selectedDate, showAddSheet, user?.id]);

  useEffect(() => {
    if (!user?.id || !showPathfinder) return;

    writeCreationPopupMarker(user.id, {
      surface: "campaign",
      route: JOURNEYS_ROUTE,
      selectedDate: null,
      updatedAt: new Date().toISOString(),
    });
  }, [showPathfinder, user?.id]);

  useEffect(() => {
    if (hasConsumedCreationPopupResumeRef.current) return;
    if (!isJourneysRouteActive) return;
    if (!user?.id) return;
    if (profileLoading) return;
    if (showAddSheet || showPathfinder) return;

    const marker = readCreationPopupMarker(user.id);
    if (!marker || marker.route !== JOURNEYS_ROUTE) return;

    hasConsumedCreationPopupResumeRef.current = true;

    if (marker.surface === "quest") {
      if (marker.selectedDate) {
        const restored = parseISO(`${marker.selectedDate}T00:00:00`);
        if (!Number.isNaN(restored.getTime())) {
          setSelectedDate(restored);
        }
      }
      setPrefilledTime(null);
      setQuestSheetPrefillDraft(null);
      setQuestSheetPrefillKey(null);
      setAutoRestoreQuestDraftOnOpen(true);
      setAddQuestSheetOpen(true);
      return;
    }

    const draft = readCampaignBuilderDraftSnapshot(user.id);
    setPathfinderInitialGoal(draft?.goalInput?.trim() ?? "");
    setPathfinderResumeDraft(draft);
    setPathfinderResumeDraftKey(`resume-${marker.updatedAt}`);
    setPathfinderSessionKey((currentKey) => currentKey + 1);
    setShowPathfinder(true);
  }, [
    isJourneysRouteActive,
    profileLoading,
    setAddQuestSheetOpen,
    showAddSheet,
    showPathfinder,
    user?.id,
  ]);

  useLayoutEffect(() => {
    showAddSheetRef.current = showAddSheet;
  }, [showAddSheet]);

  useLayoutEffect(() => {
    showPathfinderRef.current = showPathfinder;
  }, [showPathfinder]);

  useLayoutEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  const requestCurrentDateCentering = useCallback(() => {
    pendingCurrentDateCenterRequestRef.current = false;
    setDatePillCenterRequestDateKey(effectiveTodayDateKey);
    setDatePillCenterRequestKey((currentKey) => currentKey + 1);
    setAgendaCenterNowRequestKey((currentKey) => currentKey + 1);
  }, [effectiveTodayDateKey]);

  const resetSelectedDateToToday = useCallback((options?: { deferIfAddSheetOpen?: boolean }) => {
    if (showAddSheetRef.current || showPathfinderRef.current) {
      if (options?.deferIfAddSheetOpen) {
        pendingSelectedDateResetRef.current = true;
      }
      return;
    }

    if (notificationTaskDatePinnedRef.current || plannerDatePinnedRef.current) {
      return;
    }

    pendingSelectedDateResetRef.current = false;
    hasUserDateInteractionRef.current = false;
    setDatePillCenterRequestDateKey(effectiveTodayDateKey);

    if (isSameDay(selectedDateRef.current, effectiveTodayDate)) {
      requestCurrentDateCentering();
    } else {
      pendingCurrentDateCenterRequestRef.current = true;
    }

    setSelectedDate((current) => (isSameDay(current, effectiveTodayDate) ? current : effectiveTodayDate));
  }, [effectiveTodayDate, effectiveTodayDateKey, requestCurrentDateCentering]);

  useLayoutEffect(() => {
    if (!pendingCurrentDateCenterRequestRef.current) return;
    if (!isJourneysRouteActive) return;
    if (!isSameDay(selectedDate, effectiveTodayDate)) return;

    requestCurrentDateCentering();
  }, [effectiveTodayDate, isJourneysRouteActive, requestCurrentDateCentering, selectedDate]);

  useEffect(() => {
    const previousEffectiveTodayDateKey = previousEffectiveTodayDateKeyRef.current;
    previousEffectiveTodayDateKeyRef.current = effectiveTodayDateKey;

    if (previousEffectiveTodayDateKey === null || previousEffectiveTodayDateKey === effectiveTodayDateKey) {
      return;
    }

    if (!isJourneysRouteActive || hasUserDateInteractionRef.current || notificationTaskDatePinnedRef.current) {
      return;
    }

    resetSelectedDateToToday({ deferIfAddSheetOpen: true });
  }, [effectiveTodayDateKey, isJourneysRouteActive, resetSelectedDateToToday]);

  const handleUserDateSelect = useCallback((date: Date) => {
    plannerDatePinnedRef.current = false;
    notificationTaskDatePinnedRef.current = false;
    hasUserDateInteractionRef.current = true;
    setSelectedDate(date);
  }, []);
  const daySwipe = useWeekSwipe(direction => handleUserDateSelect(addDays(selectedDate, direction)), {
    enabled: !isDesktopLayout && calendarView !== "month" && !showAddSheet && !showPathfinder && !isCompanionPlannerPinned,
  });

  const requestTaskActivityDateSnap = useCallback(() => {
    if (!isJourneysRouteActive || hasUserDateInteractionRef.current) return;
    resetSelectedDateToToday({ deferIfAddSheetOpen: true });
  }, [isJourneysRouteActive, resetSelectedDateToToday]);

  useLayoutEffect(() => {
    if (!isJourneysRouteActive) plannerDatePinnedRef.current = false;
    const shouldResetForRouteEntry =
      isJourneysRouteActive &&
      (
        !previousIsJourneysRouteActiveRef.current ||
        previousJourneysLocationSignatureRef.current !== journeysLocationSignature
      );

    if (shouldResetForRouteEntry) {
      resetSelectedDateToToday({ deferIfAddSheetOpen: true });
    }

    previousIsJourneysRouteActiveRef.current = isJourneysRouteActive;
    if (isJourneysRouteActive) {
      previousJourneysLocationSignatureRef.current = journeysLocationSignature;
    }
  }, [isJourneysRouteActive, journeysLocationSignature, resetSelectedDateToToday]);

  useLayoutEffect(() => {
    if (!isJourneysRouteActive || showAddSheet || showPathfinder || !pendingSelectedDateResetRef.current) return;
    resetSelectedDateToToday();
  }, [isJourneysRouteActive, resetSelectedDateToToday, showAddSheet, showPathfinder]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResetToTodayRequest = () => {
      if (!isJourneysRouteActive) return;
      resetSelectedDateToToday({ deferIfAddSheetOpen: true });
    };

    window.addEventListener(JOURNEYS_RESET_TO_TODAY_EVENT, handleResetToTodayRequest);
    return () => {
      window.removeEventListener(JOURNEYS_RESET_TO_TODAY_EVENT, handleResetToTodayRequest);
    };
  }, [isJourneysRouteActive, resetSelectedDateToToday]);

  useEffect(() => {
    if (!isJourneysRouteActive) return;
    if (Capacitor.isNativePlatform()) return;

    const requestAppOpenDateReset = () => {
      resetSelectedDateToToday({ deferIfAddSheetOpen: true });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") return;
      requestAppOpenDateReset();
    };

    if (document.visibilityState !== "hidden") {
      requestAppOpenDateReset();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", requestAppOpenDateReset);
    window.addEventListener("pageshow", requestAppOpenDateReset);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", requestAppOpenDateReset);
      window.removeEventListener("pageshow", requestAppOpenDateReset);
    };
  }, [isJourneysRouteActive, resetSelectedDateToToday]);

  useEffect(() => {
    if (!isJourneysRouteActive) return;
    if (!Capacitor.isNativePlatform()) return;

    let isDisposed = false;
    let listenerHandles: Array<{ remove: () => Promise<void> }> = [];

    const requestAppOpenDateReset = () => {
      resetSelectedDateToToday({ deferIfAddSheetOpen: true });
    };

    const setupListener = async () => {
      const appStateHandle = await CapacitorApp.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) return;
        requestAppOpenDateReset();
      });
      const resumeHandle = await CapacitorApp.addListener("resume", requestAppOpenDateReset);
      const handles = [appStateHandle, resumeHandle];

      if (isDisposed) {
        await Promise.all(handles.map((handle) => handle.remove()));
        return;
      }

      listenerHandles = handles;
      requestAppOpenDateReset();
    };

    void setupListener();

    return () => {
      isDisposed = true;
      if (listenerHandles.length > 0) {
        void Promise.all(listenerHandles.map((handle) => handle.remove()));
      }
    };
  }, [isJourneysRouteActive, resetSelectedDateToToday]);

  // Combo tracking


  // AI interaction tracking
  const { trackDailyPlanOutcome } = useAIInteractionTracker();

  // Epics for plan my day questions and campaign strip
  const { epics, isLoading: epicsLoading, createEpic, isCreating: isCreatingCampaign } = useEpics({ enabled: isTabActive });
  const activeEpics = useMemo(() =>
    epics?.filter(e => e.status === 'active') || [],
    [epics]
  );

  const { currentStreak } = useStreakMultiplier();
  const {
    sendTaskToCalendar,
    syncLinkedTask,
    removeTaskFromCalendars,
    hasLinkedEvent,
    links: calendarLinks,
    outlookTaskLinks,
  } = useQuestCalendarSync({
    enabled: isTabActive,
  });
  const {
    connections: calendarConnections,
    defaultProvider: calendarDefaultProvider,
    settings: calendarSettings,
    isLoading: calendarIntegrationsLoading,
    hasLoadError: calendarIntegrationsFailed, reloadScheduleSources,
  } = useCalendarIntegrations({ enabled: isTabActive });
  const {
    events: fetchedExternalCalendarEvents,
    errors: externalCalendarErrors,
    connectedProviderCount: connectedExternalCalendarCount,
    isFetching: isExternalCalendarSyncing,
    refresh: refreshExternalCalendars,
  } = useExternalCalendarEvents(selectedDate, { enabled: isTabActive });
  const { links: importedCalendarLinks } = useCalendarQuestImports(isTabActive);
  const linkedExternalCalendarEventKeys = useMemo(
    () => new Set([...calendarLinks.map((link) => externalCalendarEventKey({ provider: link.provider, id: link.external_event_id, connectionId: link.connection_id, calendarId: link.external_calendar_id })),
      ...importedCalendarLinks.filter((link) => link.resource_kind === 'event').map((link) => externalCalendarEventKey({ provider: link.provider, id: link.external_id, connectionId: link.connection_id, calendarId: link.calendar_id }))]),
    [calendarLinks, importedCalendarLinks],
  );
  const externalCalendarEvents = useMemo(
    () => fetchedExternalCalendarEvents.filter(
      (event) => !linkedExternalCalendarEventKeys.has(externalCalendarEventKey(event)),
    ),
    [fetchedExternalCalendarEvents, linkedExternalCalendarEventKeys],
  );
  const selectedDateExternalCalendarEvents = useMemo(() => {
    return externalEventsForDay(externalCalendarEvents, selectedDate);
  }, [externalCalendarEvents, selectedDate]);
  const externalCalendarSyncError = externalCalendarErrors.length > 0
    ? externalCalendarErrors
      .map((error) => `${error.provider}: ${error.message}`)
      .join(" ")
    : null;

  // Contact interaction logging
  const {
    pendingInteraction,
    isModalOpen: isInteractionModalOpen,
    handleTaskCompleted,
    logInteraction,
    skipInteraction,
    closeModal: closeInteractionModal,
  } = useTaskCompletionWithInteraction();
  const closeInteractionModalRef = useRef(closeInteractionModal);

  useEffect(() => {
    closeInteractionModalRef.current = closeInteractionModal;
  }, [closeInteractionModal]);

  const handleOpenCampaigns = useCallback(() => {
    navigate("/campaigns");
  }, [navigate]);

  const {
    tasks: dailyTasks,
    isLoading: dailyTasksLoading,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
    deleteQuestSeries,
    restoreTask,
    moveTaskToDateAsync,
    completedCount,
    totalCount,
    isAdding,
    isUpdating,
    isDeleting
  } = useDailyTasks(selectedDate, { enabled: isTabActive });
  const {
    inboxTasks,
    inboxCount,
    isLoading: inboxLoading,
    toggleInboxTask,
    deleteInboxTask,
  } = useInboxTasks({ enabled: isTabActive });


  const isCompanionPlannerBlocked = (showAddSheet && !isPlannerQuestEditHandoffActive)
    || showMonthView
    || showPageInfo
    || showPathfinder
    || !!editingTask
    || !!editingRitual
    || needsStreakDecision
    || isInteractionModalOpen;
  const showCompanionPlanner = isCompanionPlannerPinned && !isCompanionPlannerBlocked;

  useEffect(() => {
    if (!tutorialActive) {
      tutorialOverlayCleanupSignatureRef.current = null;
      return;
    }

    const shouldKeepPlannerOpenForPlanMyDay =
      isTabActive && location.pathname === JOURNEYS_ROUTE && tutorialStep === "plan_my_day";
    if (!shouldKeepPlannerOpenForPlanMyDay) {
      setPlannerLaunchIntent(null);
      setIsCompanionPlannerPinned(false);
    }

    const signature = `${location.pathname}|${tutorialStep ?? "none"}|${isTabActive ? "active" : "inactive"}`;
    if (tutorialOverlayCleanupSignatureRef.current === signature) return;
    tutorialOverlayCleanupSignatureRef.current = signature;

    setShowMonthView(false);
    setShowPageInfo(false);
    setEditingTask(null);
    closeEditingRitual();
    closeInteractionModalRef.current();

    if (tutorialStep !== "create_quest") {
      clearQuestCreationPopupState();
      setAddQuestSheetOpen(false);
      setPrefilledTime(null);
      setQuestSheetPrefillDraft(null);
      setQuestSheetPrefillKey(null);
    }

    clearCampaignCreationPopupState();
    setShowPathfinder(false);
    setPathfinderInitialGoal("");
    setShowCreatedAnimation(false);
    setCreatedCampaignData(null);
  }, [
    clearCampaignCreationPopupState,
    clearQuestCreationPopupState,
    isTabActive,
    location.pathname,
    setAddQuestSheetOpen,
    tutorialActive,
    tutorialStep,
  ]);

  const desktopInteractionResetKey = useMemo(
    () => [
      format(selectedDate, "yyyy-MM-dd"),
      desktopPlannerMode,
      showAddSheet ? "add-open" : "add-closed",
      showMonthView ? "month-open" : "month-closed",
      editingTask?.id ?? "no-edit-task",
      editingRitual?.taskId ?? "no-edit-ritual",
    ].join("|"),
    [desktopPlannerMode, editingRitual?.taskId, editingTask?.id, selectedDate, showAddSheet, showMonthView],
  );
  const { tasks: allCalendarTasks } = useCalendarTasks(selectedDate, "month", { enabled: isTabActive });
  const { tasks: weekCalendarTasks } = useCalendarTasks(selectedDate, "week", { enabled: isTabActive });
  const suggestionSchedule = {
    userId: user?.id ?? "",
    scopeKey: `${location.pathname}:${isTabActive}`,
    connections: calendarConnections,
    visibleCalendars: calendarSettings?.visible_calendars,
    calendarsLoading: calendarIntegrationsLoading || calendarIntegrationsFailed,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    cachedTasks: [...allCalendarTasks, ...weekCalendarTasks, ...dailyTasks],
    cachedEvents: fetchedExternalCalendarEvents,
    excludedEventKeys: new Set<string>(),
    linkedEvents: [
      ...calendarLinks.map(link => ({ taskId: link.task_id, eventKey: externalCalendarEventKey({ provider: link.provider,
        id: link.external_event_id, connectionId: link.connection_id, calendarId: link.external_calendar_id }) })),
      ...importedCalendarLinks.filter(link => link.resource_kind === "event").map(link => ({ taskId: link.task_id,
        eventKey: externalCalendarEventKey({ provider: link.provider, id: link.external_id, connectionId: link.connection_id, calendarId: link.calendar_id }) })),
    ],
  };
  const { checkSchedule, conflictDialog } = useQuestScheduleGuard(suggestionSchedule);
  const calendarTasksWithExternalEvents = useMemo(
    () => [
      ...allCalendarTasks,
      ...eachDayOfInterval({ start: startOfWeek(startOfMonth(selectedDate)), end: new Date(Math.max(endOfWeek(endOfMonth(selectedDate)).getTime(), addDays(selectedDate, 6).getTime())) })
        .flatMap((day) => externalEventsForDay(externalCalendarEvents, day))
        .map((event) => ({ ...externalCalendarEventToCalendarTask(event), externalEvent: event, id: `external:${externalCalendarEventKey(event)}:${event.taskDate}` })),
    ],
    [allCalendarTasks, externalCalendarEvents, selectedDate],
  );
  const isSelectedDateToday = isSameDay(selectedDate, effectiveTodayDate);
  const fabPlanDayLabel = isSelectedDateToday ? "Plan Today" : "Plan Day";
  const createFabPlanDayLaunchIntent = useCallback(() => {
    const useVisibleWeekContext = isDesktopLayout && desktopPlannerMode === "week";

    return createPlanDayCompanionLaunchIntent({
      selectedDate,
      tasks: useVisibleWeekContext ? weekCalendarTasks : dailyTasks,
      activeEpics,
      assumeTasksAreForSelectedDate: !useVisibleWeekContext,
    });
  }, [
    activeEpics,
    dailyTasks,
    desktopPlannerMode,
    isDesktopLayout,
    selectedDate,
    weekCalendarTasks,
  ]);
  const showJourneysPlannerFab = (
    COMPANION_FLOATING_ACTION_BUTTON_ENABLED
    && isJourneysRouteActive
    && !showCompanionPlanner
    && !isCompanionPlannerBlocked
    && !showAddSheet
  );

  useEffect(() => {
    if (!showJourneysPlannerFab || conversationDay.current !== selectedDayKey) setAskSchedule(null);
  }, [showJourneysPlannerFab, selectedDayKey]);

  useEffect(() => {
    if (hasInitializedInboxVisibilityRef.current) return;
    if (inboxLoading && !isInboxRequested && inboxCount === 0) return;

    setIsInboxExpanded(isInboxRequested);
    hasInitializedInboxVisibilityRef.current = true;
  }, [inboxCount, inboxLoading, isInboxRequested]);

  useEffect(() => {
    if (!isInboxRequested) return;

    setIsInboxExpanded(true);
    const frameId = window.requestAnimationFrame(() => {
      inboxSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [isInboxRequested]);

  useEffect(() => {
    const routeState = (location.state as {
      companionPlannerLaunchIntent?: CompanionPlannerLaunchIntent | null;
      journeysCreateQuestRequest?: {
        id?: string | null;
        destination?: "inbox";
        tutorial?: boolean;
        prefill?: { title: string; durationMinutes: number; category?: "mind" | "body" | "soul" };
        missionDate?: string;
      } | null;
    } | null) ?? null;
    const nextCreateQuestRequest = routeState?.journeysCreateQuestRequest ?? null;
    if (nextCreateQuestRequest?.id) {
      tutorialQuestRequestRef.current = nextCreateQuestRequest.tutorial ? nextCreateQuestRequest.id : null;
      setPlannerLaunchIntent(null);
      setIsCompanionPlannerPinned(false);
      const prefill = nextCreateQuestRequest.prefill;
      openAddQuestSheet(nextCreateQuestRequest.destination === "inbox" ? {
        prefillDraft: { text: "", creationSource: "inbox" },
        prefillKey: nextCreateQuestRequest.id,
      } : prefill ? {
        date: nextCreateQuestRequest.missionDate
          ? parseDateKeyAtNoon(nextCreateQuestRequest.missionDate) : undefined,
        prefillDraft: {
          text: prefill.title,
          taskDate: nextCreateQuestRequest.missionDate ?? effectiveTodayDateKey,
          estimatedDuration: prefill.durationMinutes,
          category: prefill.category,
          creationSource: "manual",
        },
        prefillKey: nextCreateQuestRequest.id,
      } : undefined);

      const nextState = {
        ...(routeState ?? {}),
        companionPlannerLaunchIntent: null,
        journeysCreateQuestRequest: null,
      };

      navigate(
        {
          pathname: location.pathname,
          search: location.search,
        },
        {
          replace: true,
          state: nextState,
        },
      );
      return;
    }

    const nextLaunchIntent = routeState?.companionPlannerLaunchIntent ?? null;
    if (!nextLaunchIntent?.id) return;

    openCompanionPlanner(nextLaunchIntent);

    const nextState = {
      ...(routeState ?? {}),
      companionPlannerLaunchIntent: null,
    };

    navigate(
      {
        pathname: location.pathname,
        search: location.search,
      },
      {
        replace: true,
        state: nextState,
      },
    );
  }, [location.pathname, location.search, location.state, navigate, openAddQuestSheet, openCompanionPlanner]);

  useEffect(() => {
    if (!isMacHostedIOSApp || location.pathname !== JOURNEYS_ROUTE) return;

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      return !!target.closest('input, textarea, select, [contenteditable="true"]');
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "n") return;
      if (
        showAddSheet
        || showCompanionPlanner
        || showMonthView
        || showPageInfo
        || showPathfinder
        || !!editingTask
        || !!editingRitual
        || needsStreakDecision
        || isInteractionModalOpen
      ) {
        return;
      }

      const activeElement = document.activeElement;
      if (isEditableTarget(event.target) || isEditableTarget(activeElement)) {
        return;
      }

      event.preventDefault();
      openAddQuestSheet();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    editingRitual,
    editingTask,
    isInteractionModalOpen,
    isMacHostedIOSApp,
    location.pathname,
    needsStreakDecision,
    openAddQuestSheet,
    showAddSheet,
    showCompanionPlanner,
    showMonthView,
    showPageInfo,
    showPathfinder,
  ]);

  // Habit surfacing - auto-surface ALL active habits (not just epic-linked) as daily tasks
  const { surfaceAllEpicHabits, unsurfacedEpicHabitsCount } = useHabitSurfacing(selectedDate);

  // Recurring task spawner - auto-spawn tasks with is_recurring = true
  const { pendingRecurringCount, spawnRecurringTasks } = useRecurringTaskSpawner(selectedDate);

  // Auto-surface habits and spawn recurring tasks (with ref to prevent infinite loop)
  const hasSurfacedRef = useRef(false);
  const lastSurfacedHabitCountRef = useRef(0);
  const hasSpawnedRecurringRef = useRef(false);
  const dateKeyRef = useRef(format(selectedDate, 'yyyy-MM-dd'));

  useEffect(() => {
    if (!isTabActive) return;
    const currentDateKey = format(selectedDate, 'yyyy-MM-dd');

    // Reset if date changed
    if (dateKeyRef.current !== currentDateKey) {
      dateKeyRef.current = currentDateKey;
      hasSurfacedRef.current = false;
      lastSurfacedHabitCountRef.current = 0;
      hasSpawnedRecurringRef.current = false;
    }

    if (unsurfacedEpicHabitsCount === 0) {
      hasSurfacedRef.current = false;
      lastSurfacedHabitCountRef.current = 0;
    }

    // Surface habits when a date first loads and again if new habits appear later that same day.
    if (
      unsurfacedEpicHabitsCount > 0 &&
      (
        !hasSurfacedRef.current ||
        unsurfacedEpicHabitsCount > lastSurfacedHabitCountRef.current
      )
    ) {
      hasSurfacedRef.current = true;
      lastSurfacedHabitCountRef.current = unsurfacedEpicHabitsCount;
      surfaceAllEpicHabits();
    }

    // Spawn recurring tasks once per date
    if (pendingRecurringCount > 0 && !hasSpawnedRecurringRef.current) {
      hasSpawnedRecurringRef.current = true;
      spawnRecurringTasks();
    }
  }, [isTabActive, unsurfacedEpicHabitsCount, pendingRecurringCount, selectedDate, surfaceAllEpicHabits, spawnRecurringTasks]);

  // Cleanup legacy onboarding pseudo-quests for users who completed onboarding
  // and/or walkthrough, once profile state has resolved.
  const onboardingData = (profile?.onboarding_data as Record<string, unknown> | null) ?? null;
  const cleanupEligible = isOnboardingCleanupEligible(
    profileLoading,
    profile?.onboarding_completed,
    onboardingData
  );
  useOnboardingTaskCleanup(user?.id, cleanupEligible, profileLoading);

  const [summaryTask, setSummaryTask] = useState<QuestSummaryTask | null>(null);
  const handleEditQuest = useCallback(async (task: {
    id: string;
    task_text: string;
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
    reminder_offsets_minutes?: number[] | null;
    category?: string | null;
    notes?: string | null;
    habit_source_id?: string | null;
    image_url?: string | null;
    attachments?: DailyTask["attachments"] | null;
    location?: string | null;
    subtasks?: DailyTask["subtasks"] | null;
  }) => {
    // Route to the appropriate editor based on whether it's a ritual
    if (task.habit_source_id) {
      // Fetch habit data to get frequency and custom_days (source of truth)
      const { data: habit } = await supabase
        .from('habits')
        .select('frequency, custom_days, custom_month_days, description')
        .eq('id', task.habit_source_id)
        .maybeSingle();

      // This is a ritual - open the unified ritual editor
      setEditingRitual({
        habitId: task.habit_source_id,
        taskId: task.id,
        title: task.task_text,
        description: habit?.description || null,
        difficulty: task.difficulty || 'medium',
        frequency: habit?.frequency || 'daily',
        custom_days: habit?.custom_days || [],
        custom_month_days: habit?.custom_month_days || [],
        estimated_minutes: task.estimated_duration,
        preferred_time: task.scheduled_time,
        category: task.category as 'mind' | 'body' | 'soul' | null,
        recurrence_pattern: task.recurrence_pattern,
        recurrence_days: task.recurrence_days,
        recurrence_month_days: task.recurrence_month_days,
        recurrence_custom_period: task.recurrence_custom_period,
        reminder_enabled: task.reminder_enabled,
        reminder_minutes_before: task.reminder_minutes_before,
      });
    } else {
      // Regular quest - use the standard edit dialog
      setEditingTask(toEditableQuestTask(canonicalQuest(task)));
    }
  }, []);

  // Deep link handling - open task from widget tap
  const { pendingTaskId, clearPendingTask } = useDeepLink();
  const deepLinkProcessedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isTabActive) return;
    // Skip if no pending task or already processed this task
    if (!pendingTaskId || deepLinkProcessedRef.current === pendingTaskId) {
      return;
    }

    // Wait for tasks query to resolve
    if (dailyTasksLoading) {
      return;
    }

    // Find the task in today's tasks
    const task = dailyTasks.find(t => t.id === pendingTaskId);

    if (task) {
      logger.log('[Journeys] Opening deep-linked task:', pendingTaskId);
      deepLinkProcessedRef.current = pendingTaskId;
      handleEditQuest(task);
      clearPendingTask();
    } else {
      // Task not found in today's list - might be on a different day
      logger.log('[Journeys] Deep link task not found in daily tasks:', pendingTaskId);
      deepLinkProcessedRef.current = pendingTaskId;
      clearPendingTask();
    }
  }, [isTabActive, pendingTaskId, dailyTasks, dailyTasksLoading, clearPendingTask, handleEditQuest]);

  useEffect(() => {
    if (!requestedTaskId) {
      notificationTaskProcessedRef.current = null;
    }
  }, [requestedTaskId]);

  useEffect(() => {
    if (!isTabActive || !requestedTaskId || notificationTaskProcessedRef.current === requestedTaskId) {
      return;
    }

    if (dailyTasksLoading || inboxLoading) {
      return;
    }

    let cancelled = false;
    notificationTaskProcessedRef.current = requestedTaskId;

    const clearTaskIdFromUrl = () => {
      const params = new URLSearchParams(location.search);
      params.delete("taskId");
      const nextSearch = params.toString();
      navigate(
        {
          pathname: location.pathname,
          search: nextSearch ? `?${nextSearch}` : "",
        },
        { replace: true },
      );
    };

    const openNotificationTask = async () => {
      let sourceTask = [...dailyTasks, ...inboxTasks].find((task) => task.id === requestedTaskId) ?? null;

      if (!sourceTask && user?.id) {
        try {
          sourceTask = await fetchDailyTaskByIdRemote(user.id, requestedTaskId);
        } catch (error) {
          logger.warn("[Journeys] Failed to fetch notification-linked task:", {
            taskId: requestedTaskId,
            error: error instanceof Error ? error.message : String(error),
          });
          notificationTaskProcessedRef.current = null;
          return;
        }
      }

      if (cancelled) return;

      if (!sourceTask) {
        logger.log("[Journeys] Notification task not found:", requestedTaskId);
        clearTaskIdFromUrl();
        return;
      }

      logger.log("[Journeys] Opening notification-linked task:", requestedTaskId);

      if (sourceTask.task_date) {
        const taskDate = parseISO(`${sourceTask.task_date}T12:00:00`);
        if (!Number.isNaN(taskDate.getTime())) {
          notificationTaskDatePinnedRef.current = true;
          if (!isSameDay(taskDate, selectedDate)) {
            setSelectedDate(taskDate);
          }
        }
      } else {
        setIsInboxExpanded(true);
        window.requestAnimationFrame(() => {
          inboxSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }

      await handleEditQuest(sourceTask);
      clearTaskIdFromUrl();
    };

    void openNotificationTask();

    return () => {
      cancelled = true;
    };
  }, [
    dailyTasks,
    dailyTasksLoading,
    handleEditQuest,
    inboxLoading,
    inboxTasks,
    isTabActive,
    location.pathname,
    location.search,
    navigate,
    requestedTaskId,
    selectedDate,
    user?.id,
  ]);

  const tasksPerDay = useMemo(() => {
    const map: Record<string, number> = {};
    calendarTasksWithExternalEvents.forEach((task: { task_date?: string | null }) => {
      if (!task.task_date) return;
      map[task.task_date] = (map[task.task_date] || 0) + 1;
    });
    return map;
  }, [calendarTasksWithExternalEvents]);

  const handleOpenCalendarPreferences = useCallback(() => {
    navigate("/profile", { state: { openTab: "preferences" } });
  }, [navigate]);

  const handleSendTaskToCalendar = useCallback(async (
    taskId: string,
    requestedTarget?: CalendarSendTarget | null,
  ) => {
    const routeToCalendarPreferences = () => {
      toast.error("No calendar connected. Opening Preferences...");
      handleOpenCalendarPreferences();
    };

    if (calendarConnections.length === 0) {
      routeToCalendarPreferences();
      return;
    }

    const resolveSendTarget = (): CalendarSendTarget | null => {
      if (requestedTarget && isCalendarSendTargetAvailable(requestedTarget, calendarConnections)) {
        return requestedTarget;
      }

      if (calendarConnections.length <= 1) {
        return calendarConnections[0]?.provider ?? null;
      }

      const options = buildCalendarSendTargetOptions(calendarConnections, {
        defaultProvider: calendarDefaultProvider,
        includeAll: true,
        scheduledOnly: false,
      });
      const promptMessage = [
        "Send this quest where?",
        ...options.map((option, index) => `${index + 1}. ${option.label} - ${option.description}`),
      ].join("\n");
      const picked = window.prompt(promptMessage, "1");
      const pickedIndex = picked ? Number.parseInt(picked, 10) - 1 : -1;
      const option = Number.isInteger(pickedIndex) ? options[pickedIndex] : undefined;

      return option?.target ?? null;
    };

    const selectedTarget = resolveSendTarget();
    if (!selectedTarget) {
      toast.error("Calendar send cancelled. Please choose a destination.");
      return;
    }

    const providerTargets = selectedTarget === "all"
      ? calendarConnections.map((connection) => connection.provider)
      : [selectedTarget];

    let taskDateOverride: string | undefined;
    let scheduledTimeOverride: string | undefined;

    const attempt = async () => {
      const results = [];
      for (const provider of providerTargets) {
        results.push(await sendTaskToCalendar.mutateAsync({
          taskId,
          options: {
            provider,
            ...(taskDateOverride ? { taskDate: taskDateOverride } : {}),
            ...(scheduledTimeOverride ? { scheduledTime: scheduledTimeOverride } : {}),
          },
        }));
      }
      return results;
    };

    const showSuccess = (results: Awaited<ReturnType<typeof attempt>>) => {
      if (results.length === 1) {
        const copy = getCalendarSendSuccessCopy(results[0], calendarConnections.length);
        toast.success(copy.title, { description: copy.description });
        return;
      }

      const destinations = results
        .map((result) => `${result.providerLabel} ${result.destinationKind === "todo" ? "To Do" : "Calendar"} -> ${result.destinationName}`)
        .join("; ");
      toast.success(`Quest sent to ${results.length} destinations`, {
        description: `Destinations: ${destinations}.`,
      });
    };

    try {
      const results = await attempt();
      showSuccess(results);
      return;
    } catch (error) {
      let message = error instanceof Error ? error.message : "Failed to send quest to calendar";
      if (message.includes("MULTI_DAY_MONTHLY_UNSUPPORTED")) {
        toast.error("Calendar send doesn't support multi-day monthly recurrence yet.");
        return;
      }
      if (message.includes("NO_CALENDAR_CONNECTION")) {
        routeToCalendarPreferences();
        return;
      }
      if (message.includes("CALENDAR_DEFAULT_REQUIRED")) {
        toast.error("Choose a default calendar provider before sending. Opening Preferences...");
        handleOpenCalendarPreferences();
        return;
      }

      for (let attemptIndex = 0; attemptIndex < 2; attemptIndex += 1) {
        if (message.includes("NO_CALENDAR_CONNECTION")) {
          routeToCalendarPreferences();
          return;
        }
        if (message.includes("CALENDAR_DEFAULT_REQUIRED")) {
          toast.error("Choose a default calendar provider before sending. Opening Preferences...");
          handleOpenCalendarPreferences();
          return;
        }

        if (message.includes("TASK_DATE_REQUIRED") && !taskDateOverride) {
          const pickedDate = window.prompt(
            "Choose a date to send this quest (YYYY-MM-DD)",
            format(selectedDate, "yyyy-MM-dd"),
          );
          if (!pickedDate || !DATE_INPUT_REGEX.test(pickedDate)) {
            toast.error("Calendar send cancelled. Please choose a valid YYYY-MM-DD date.");
            return;
          }
          taskDateOverride = pickedDate;
        }

        if ((message.includes("SCHEDULED_TIME_REQUIRED") || message.includes("SCHEDULED_TIME_INVALID")) && !scheduledTimeOverride) {
          const pickedTime = window.prompt("Choose a time to send this quest (HH:mm)", "09:00");
          if (!pickedTime || !TIME_24H_REGEX.test(pickedTime)) {
            toast.error("Calendar send cancelled. Please choose a valid HH:mm time.");
            return;
          }
          scheduledTimeOverride = pickedTime;
        }

        try {
          const results = await attempt();
          showSuccess(results);
          return;
        } catch (retryError) {
          message = retryError instanceof Error ? retryError.message : "Failed to send quest to calendar";
          if (message.includes("MULTI_DAY_MONTHLY_UNSUPPORTED")) {
            toast.error("Calendar send doesn't support multi-day monthly recurrence yet.");
            return;
          }
          if (message.includes("NO_CALENDAR_CONNECTION")) {
            routeToCalendarPreferences();
            return;
          }
          if (message.includes("CALENDAR_DEFAULT_REQUIRED")) {
            toast.error("Choose a default calendar provider before sending. Opening Preferences...");
            handleOpenCalendarPreferences();
            return;
          }
          if (
            !message.includes("TASK_DATE_REQUIRED")
            && !message.includes("SCHEDULED_TIME_REQUIRED")
            && !message.includes("SCHEDULED_TIME_INVALID")
          ) {
            toast.error(message);
            return;
          }
        }
      }

      if (message.includes("TASK_DATE_REQUIRED")) {
        toast.error("Please assign a date before sending this quest to calendar.");
        return;
      }

      if (message.includes("SCHEDULED_TIME_REQUIRED") || message.includes("SCHEDULED_TIME_INVALID")) {
        toast.error("Please assign a time before sending this quest to calendar.");
        return;
      }

      toast.error(message);
    }
  }, [calendarConnections, calendarDefaultProvider, handleOpenCalendarPreferences, selectedDate, sendTaskToCalendar]);

  const handleAddQuest = useCallback(async (data: AddQuestData) => {
    const taskDate = data.sendToInbox
      ? null
      : (data.taskDate ?? format(selectedDate, 'yyyy-MM-dd'));

    const companionOperation=questSheetPrefillKey?.startsWith("companion:") ? questSheetPrefillKey.slice(10) : undefined;
    const proposal=companionOperation && user?.id ? readSecondSession(user.id) : undefined;
    if (companionOperation) {
      if (!proposal || proposal.operation!==companionOperation) throw new Error('This proposal changed. Open it again from your companion.');
      const state=await secondSessionAction(proposal,'status');
      if (state==='saved' || state==='edited') {setAddQuestSheetOpen(false);return;}
      if (state!=='reviewing') throw new Error('This proposal is closed. Ask your companion to check Agenda.');
    }
    const schedule = await checkSchedule({ id: "new-quest", task_text: data.text, task_date: taskDate,
      scheduled_time: data.sendToInbox ? null : data.scheduledTime, estimated_duration: data.estimatedDuration,
      recurrence_pattern: data.recurrencePattern, recurrence_days: data.recurrenceDays,
      recurrence_month_days: data.recurrenceMonthDays, recurrence_custom_period: data.recurrenceCustomPeriod });
    if (!schedule) return false;
    const createdTask = await addTask({
      ...(companionOperation ? {creationId:companionOperation,trackCompanionCreation:true} : {}),
      taskText: data.text,
      category: data.category,
      difficulty: data.difficulty,
      source: data.creationSource,
      taskDate: taskDate,
      isMainQuest: false,
      scheduledTime: schedule.scheduled_time,
      estimatedDuration: data.estimatedDuration,
      keepTimeFixed: data.keepTimeFixed,
      recurrencePattern: data.recurrencePattern,
      recurrenceDays: data.recurrenceDays,
      reminderEnabled: data.reminderEnabled,
      reminderMinutesBefore: data.reminderMinutesBefore,
      reminderOffsetsMinutes: data.reminderOffsetsMinutes,
      notes: data.moreInformation,
      location: data.location,
      contactId: data.contactId,
      autoLogInteraction: data.autoLogInteraction,
      recurrenceMonthDays: data.recurrenceMonthDays,
      recurrenceCustomPeriod: data.recurrenceCustomPeriod,
      subtasks: data.subtasks,
      imageUrl: data.imageUrl,
      attachments: data.attachments,
    });

    if (proposal && user?.id && createdTask?.id && !createdTask.queued) {
      const state=await secondSessionAction(proposal,'status');
      if (state==='saved' || state==='edited') {
        const final={...proposal,phase:state};
        persistSecondSession(user.id,final);
        if (state==='saved') recordChange(user.id,{kind:'second',key:proposal.operation,proposal:final});
      }
    }
    setAddQuestSheetOpen(false);
    clearQuestCreationPopupState();
    finishPlannerQuestEditHandoff({ saved: true, savedTitle: data.text });
    finishTutorialQuest(!!createdTask?.id);

    if (SEND_TO_CALENDAR_ENABLED && data.sendToCalendar && createdTask?.id) {
      const calendarSendStartedAt = Date.now();
      void handleSendTaskToCalendar(createdTask.id, data.sendToCalendarTarget).finally(() => {
        trackResilienceEvent("task_create_calendar_send", {
          taskId: createdTask.id,
          calendarSendMs: Date.now() - calendarSendStartedAt,
        });
      });
    }
    if (data.sendToInbox) {
      setIsInboxExpanded(true);
      window.requestAnimationFrame(() => {
        inboxSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [
    questSheetPrefillKey,
    user?.id,
    selectedDate,
    addTask,
    checkSchedule,
    clearQuestCreationPopupState,
    finishPlannerQuestEditHandoff,
    finishTutorialQuest,
    handleSendTaskToCalendar,
    setAddQuestSheetOpen,
  ]);

  const handleToggleTask = useCallback((taskId: string, completed: boolean, xpReward: number, taskData?: { scheduled_time?: string | null; difficulty?: string | null; category?: string | null; ai_generated?: boolean | null; task_text?: string | null }) => {
    if (completed) {
      // Track for AI learning (only for AI-generated tasks)
      if (taskData?.ai_generated) {
        trackDailyPlanOutcome(taskId, 'completed', {
          scheduledTime: taskData.scheduled_time ?? undefined,
          difficulty: taskData.difficulty ?? undefined,
          category: taskData.category ?? undefined,
          wasOnTime: true,
        });
      }
    }
    toggleTask({ taskId, completed, xpReward }, {
      onSuccess: (result) => {
        if (completed) {
          requestTaskActivityDateSnap();
        }
        // If completed and has a contact with auto-log enabled, trigger interaction modal
        if (result.completed && result.contact && result.autoLogInteraction) {
          handleTaskCompleted(
            result.taskId,
            result.taskText,
            result.contact,
            result.autoLogInteraction
          );
        }
      },
    });
  }, [toggleTask, trackDailyPlanOutcome, handleTaskCompleted, requestTaskActivityDateSnap]);

  const handleUndoToggle = useCallback((taskId: string, xpReward: number) => {
    toggleTask({ taskId, completed: false, xpReward, forceUndo: true });
  }, [toggleTask]);

  const handleSaveEdit = useCallback(async (taskId: string, updates: {
    task_text: string;
    task_date: string | null;
    difficulty: string;
    scheduled_time: string | null;
    estimated_duration: number | null;
    recurrence_pattern: string | null;
    recurrence_days: number[];
    recurrence_month_days: number[];
    recurrence_custom_period: "week" | "month" | null;
    reminder_enabled: boolean;
    reminder_minutes_before: number;
    reminder_offsets_minutes: number[];
    notes: string | null;
    category: string | null;
    image_url: string | null;
    location: string | null;
    attachments?: QuestAttachmentInput[];
    subtasks?: string[];
  }) => {
    const { subtasks: nextSubtasks, ...taskUpdates } = updates;
    const existingTask = [...dailyTasks, ...weekCalendarTasks, ...allCalendarTasks].find(task => task.id === taskId);
    const schedule = await checkSchedule({ ...(existingTask ? canonicalQuest(existingTask) : {}), id: taskId, ...taskUpdates });
    if (!schedule) return false;
    taskUpdates.scheduled_time = schedule.scheduled_time ?? null;
    await updateTask({ taskId, updates: taskUpdates });
    if (Array.isArray(nextSubtasks) && user?.id) {
      await applySubtaskTitlePlan({
        mode: "replace",
        taskId,
        userId: user.id,
        titles: nextSubtasks,
        shouldQueueWrites,
        queueAction,
        retryNow,
      });
      queryClient.invalidateQueries({ queryKey: ["subtasks", normalizeUuidLikeId(taskId)] });
      queryClient.invalidateQueries({ queryKey: ["daily-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["inbox-tasks"] });
    }
    queryClient.invalidateQueries({ queryKey: ["inbox-tasks"] });
    queryClient.invalidateQueries({ queryKey: ["inbox-count"] });
    if (hasLinkedEvent(taskId)) {
      try {
        await syncLinkedTask.mutateAsync({ taskId });
      } catch (error) {
        logger.warn("Quest saved but its linked calendar copy did not sync", {
          taskId,
          error: error instanceof Error ? error.message : String(error),
        });
        toast.error("Quest saved, but its linked calendar item could not be updated.");
      }
    }
    setEditingTask(null);
  }, [
    hasLinkedEvent,
    queryClient,
    checkSchedule,
    dailyTasks,
    weekCalendarTasks,
    allCalendarTasks,
    queueAction,
    retryNow,
    shouldQueueWrites,
    syncLinkedTask,
    updateTask,
    user?.id,
  ]);

  const [revealId, setRevealId] = useState<string | null>(null);
  useEffect(() => {
    if (!revealId) return;
    const reveal = () => { if (revealQuestCard(revealId)) setRevealId(null); };
    const frame = requestAnimationFrame(reveal);
    const observer = new MutationObserver(reveal);
    observer.observe(document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => setRevealId(null), 5000);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); clearTimeout(timeout); };
  }, [revealId]);
  const latestTasks = useRef(dailyTasks);
  latestTasks.current = [...dailyTasks, ...weekCalendarTasks, ...allCalendarTasks];
  const handleTimelineScheduledTimeUpdate = useCallback(function move(taskId: string, newTime: string, undoFrom?: string) {
    const previousTaskUpdate = scheduledTimeUpdateQueueRef.current.get(taskId) ?? Promise.resolve();
    const nextTaskUpdate = previousTaskUpdate
      .catch(() => undefined)
      .then(async () => {
        const task = latestTasks.current.find(item => item.id === taskId);
        if (undoFrom && task?.scheduled_time?.slice(0,5) !== undoFrom.slice(0,5)) { toast.info("This quest moved again. Check its current time in Agenda."); return; }
        if (!task) { toast.error("Couldn’t check this quest. Open it and try again."); return; }
        const schedule = await checkSchedule({ ...task, scheduled_time: newTime, checkRecurrence: false });
        if (!schedule) return;
        const result = await updateTask({ taskId, updates: { scheduled_time: schedule.scheduled_time } });
        const from = task.scheduled_time, to = schedule.scheduled_time;
        if (from && to && from.slice(0,5) !== to.slice(0,5)) {
          confirmQuestMove(task.task_text, from, to, !!result?.queued, undoFrom ? undefined : () => move(taskId, from, to));
          setRevealId(taskId);
        }
        if (!result?.queued && hasLinkedEvent(taskId)) {
          try {
            await syncLinkedTask.mutateAsync({ taskId });
          } catch (error) {
            logger.warn("Quest moved but linked calendar sync failed", { taskId, error });
            toast.error("Quest moved, but its linked calendar couldn’t update. Try syncing again when connected.");
          }
        }
      })
      .catch((error) => {
        logger.warn("Failed to update quest scheduled time from timeline drag", {
          taskId,
          error: error instanceof Error ? error.message : String(error),
        });
        toast.error("Couldn’t finish moving this quest. Check its time and try again.");
      })
      .finally(() => {
        if (scheduledTimeUpdateQueueRef.current.get(taskId) === nextTaskUpdate) {
          scheduledTimeUpdateQueueRef.current.delete(taskId);
        }
      });

    scheduledTimeUpdateQueueRef.current.set(taskId, nextTaskUpdate);
  }, [allCalendarTasks, checkSchedule, dailyTasks, hasLinkedEvent, syncLinkedTask, updateTask, weekCalendarTasks]);

  const [sessionToMove, setSessionToMove] = useState<DailyTask | null>(null);
  const [recurringDeleteTask,setRecurringDeleteTask]=useState<DailyTask|null>(null);
  const handleDeleteRecurringSeries=useCallback(async(taskId:string)=>{
    if(!user?.id)throw new Error('Sign in before deleting a series.');
    if(shouldQueueWrites)throw new Error('Connect and let your changes sync before deleting an entire series.');
    // Discover the whole series for external calendar cleanup before removing its rows.
    const {data:root,error:rootError}=await supabase.from('daily_tasks').select('id,parent_template_id').eq('id',taskId).eq('user_id',user.id).single();
    if(rootError)throw rootError;
    const templateId=root.parent_template_id||root.id;
    const {data:members,error}=await supabase.from('daily_tasks').select('id').eq('user_id',user.id).or(`id.eq.${templateId},parent_template_id.eq.${templateId}`);
    if(error)throw error;
    for(const member of members??[]){if(hasLinkedEvent(member.id))await removeTaskFromCalendars.mutateAsync({taskId:member.id});}
    await deleteQuestSeries(taskId);
    toast.success('Recurring series deleted');setEditingTask(null);
  },[user?.id,shouldQueueWrites,deleteQuestSeries,hasLinkedEvent,removeTaskFromCalendars]);

  const handleDeleteQuest = useCallback(async (taskId: string, isAIGenerated?: boolean) => {
    // Track deletion for AI learning
    if (isAIGenerated) {
      trackDailyPlanOutcome(taskId, 'deleted');
    }
    if (hasLinkedEvent(taskId)) {
      try {
        await removeTaskFromCalendars.mutateAsync({ taskId });
      } catch (error) {
        logger.warn("Failed to remove linked calendar item before deleting quest", {
          taskId,
          error: error instanceof Error ? error.message : String(error),
        });
        toast.error("Could not remove the linked calendar item. The quest was not deleted.");
        return;
      }
    }
    await deleteTask(taskId);
    toast.success("Quest deleted");
    setEditingTask(null);
  }, [deleteTask, hasLinkedEvent, removeTaskFromCalendars, trackDailyPlanOutcome]);

  const createRestorableTaskData = useCallback((task: DailyTask) => ({
    task_text: task.task_text,
    task_date: task.task_date,
    xp_reward: task.xp_reward,
    difficulty: task.difficulty,
    scheduled_time: task.scheduled_time,
    estimated_duration: task.estimated_duration,
    is_main_quest: !!task.is_main_quest,
    epic_id: task.epic_id,
    sort_order: task.sort_order,
    priority: task.priority,
    category: task.category,
    habit_source_id: task.habit_source_id,
    is_recurring: !!task.is_recurring,
    recurrence_pattern: task.recurrence_pattern,
    recurrence_days: task.recurrence_days,
    recurrence_month_days: task.recurrence_month_days,
    recurrence_custom_period: task.recurrence_custom_period,
    recurrence_end_date: task.recurrence_end_date,
    reminder_enabled: !!task.reminder_enabled,
    reminder_minutes_before: task.reminder_minutes_before,
    reminder_offsets_minutes: task.reminder_offsets_minutes ?? [],
    notes: task.notes,
    source: task.source,
  }), []);

  const handleDeleteQuestFromWeekPlanner = useCallback(async (task: DailyTask, scope?: QuestDeletionScope) => {
    if(isRecurringQuest(task)&&!scope){setRecurringDeleteTask(task);return;}
    if(scope==='series'){await handleDeleteRecurringSeries(task.id);return;}
    const taskData = createRestorableTaskData(task);
    const linkedProviders = Array.from(new Set([
      ...calendarLinks.filter((link) => link.task_id === task.id).map((link) => link.provider),
      ...outlookTaskLinks.filter((link) => link.task_id === task.id).map(() => "outlook" as const),
    ]));

    if (task.ai_generated) {
      trackDailyPlanOutcome(task.id, 'deleted');
    }

    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch (e) {
      // Haptics not available on web
    }

    if (linkedProviders.length > 0) {
      try {
        await removeTaskFromCalendars.mutateAsync({ taskId: task.id });
      } catch (error) {
        logger.warn("Failed to remove linked calendar item before deleting quest", {
          taskId: task.id,
          error: error instanceof Error ? error.message : String(error),
        });
        toast.error("Could not remove the linked calendar item. The quest was not deleted.");
        return;
      }
    }

    await deleteTask(task.id);

    toast("Quest deleted", {
      duration: QUEST_ACTION_TOAST_DURATION_MS,
      action: {
        label: "Undo",
        onClick: async () => {
          try {
            const restoredTask = await restoreTask(taskData);
            const restoredTaskId = (restoredTask as { id?: string } | null)?.id;
            if (restoredTaskId) {
              for (const provider of linkedProviders) {
                await sendTaskToCalendar.mutateAsync({
                  taskId: restoredTaskId,
                  options: { provider },
                });
              }
            }
            toast.success("Quest restored");
          } catch {
            toast.error("Failed to restore quest");
          }
        },
      },
    });
  }, [
    calendarLinks,
    createRestorableTaskData,
    deleteTask,
    handleDeleteRecurringSeries,
    outlookTaskLinks,
    removeTaskFromCalendars,
    restoreTask,
    sendTaskToCalendar,
    trackDailyPlanOutcome,
  ]);

  const handleMoveQuestToNextDayFromWeekPlanner = useCallback(async (task: DailyTask) => {
    if (!task.task_date || task.completed) return;
    if (isSeriesTask(task)) { setSessionToMove(task); return; }

    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch (e) {
      // Haptics not available on web
    }

    const taskDate = new Date(`${task.task_date}T12:00:00`);
    const nextDay = addDays(taskDate, 1);
    const nextDayStr = format(nextDay, 'yyyy-MM-dd');

    await moveTaskToDateAsync({ taskId: task.id, targetDate: nextDayStr });
    if (hasLinkedEvent(task.id)) {
      try {
        await syncLinkedTask.mutateAsync({ taskId: task.id });
      } catch (error) {
        logger.warn("Quest moved but its linked calendar copy did not sync", {
          taskId: task.id,
          error: error instanceof Error ? error.message : String(error),
        });
        toast.error("Quest moved, but its linked calendar item could not be updated.");
      }
    }

    toast(`Moved to ${format(nextDay, "EEEE, MMM d")}`, {
      duration: QUEST_ACTION_TOAST_DURATION_MS,
      action: {
        label: "Undo",
        onClick: async () => {
          await moveTaskToDateAsync({ taskId: task.id, targetDate: task.task_date! });
          if (hasLinkedEvent(task.id)) {
            await syncLinkedTask.mutateAsync({ taskId: task.id });
          }
          toast.success("Move undone");
        },
      },
    });
  }, [hasLinkedEvent, moveTaskToDateAsync, syncLinkedTask]);

  const moveSelectedSession = async (date: string) => {
    if (!sessionToMove || !user) throw new Error("This session is unavailable.");
    const task = sessionToMove;
    if (!await canSyncPlannerFromRemote(user.id)) throw new Error("Connect and let your planner finish syncing before moving a session.");
    await withPlannerRemoteSyncLock(user.id, () => movePlannerSession(task, date));
    const epoch = getPlannerRemoteSyncEpoch(user.id);
    try {
      const ids = [task.id, ...(task.parent_template_id ? [task.parent_template_id] : [])];
      const rows = await Promise.all(ids.map(id => fetchDailyTaskByIdRemote(user.id, id)));
      await withPlannerRemoteSnapshotApply(user.id, epoch, () =>
        upsertPlannerRecords("daily_tasks", rows.filter((row): row is DailyTask => row !== null)));
      if (task.habit_source_id) await syncLocalHabitsFromRemote(user.id, date);
    } catch {
      toast.info("Session moved. Refresh to see the latest schedule.");
    }
    for (const key of ["daily-tasks", "tasks", "calendar-tasks", "habits", "habit-surfacing", "recurring-templates", "manual-campaign-tasks"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    if (hasLinkedEvent(task.id)) {
      try { await syncLinkedTask.mutateAsync({ taskId: task.id }); }
      catch { toast.error("Session moved, but its linked calendar item could not be updated."); }
    }
    toast.success(`Moved to ${format(new Date(date + "T12:00:00"), "EEEE, MMM d")}`);
  };

  const handleToggleInboxQuest = useCallback((taskId: string, completed: boolean) => {
    toggleInboxTask({ taskId, completed }, {
      onSuccess: () => {
        if (completed) {
          requestTaskActivityDateSnap();
        }
      },
    });
  }, [requestTaskActivityDateSnap, toggleInboxTask]);

  const handleDeleteInboxQuest = useCallback(async (taskId: string) => {
    deleteInboxTask(taskId);
    setEditingTask((currentTask) => (currentTask?.id === taskId ? null : currentTask));
  }, [deleteInboxTask]);

  const handleDeleteEditingQuest = useCallback(async (taskId: string, scope?: QuestDeletionScope) => {
    if(scope==='series'){await handleDeleteRecurringSeries(taskId);return;}
    if (editingTask?.task_date == null) {
      await handleDeleteInboxQuest(taskId);
      return;
    }

    await handleDeleteQuest(taskId);
  }, [editingTask?.task_date, handleDeleteInboxQuest, handleDeleteQuest, handleDeleteRecurringSeries]);

  const handleDeleteRitual = useCallback(async (habitId: string) => {
    if (!user?.id) return;
    try {
      // Delete the habit template
      const { error: habitError } = await supabase
        .from('habits')
        .delete()
        .eq('id', habitId)
        .eq('user_id', user.id);

      if (habitError) throw habitError;

      // Delete all incomplete tasks linked to this habit
      const { error: tasksError } = await supabase
        .from('daily_tasks')
        .delete()
        .eq('habit_source_id', habitId)
        .eq('user_id', user.id)
        .eq('completed', false);

      if (tasksError) {
        console.error('Error deleting linked tasks:', tasksError);
      }

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['epics'] });

      toast.success('Ritual deleted');
    } catch (error) {
      console.error('Error deleting ritual:', error);
      toast.error('Failed to delete ritual');
    }
    closeEditingRitual();
  }, [user?.id, queryClient, closeEditingRitual]);


  // Handle swipe-to-delete quest with undo
  const handleSwipeDeleteQuest = useCallback(async (taskId: string) => {
    const taskToDelete = dailyTasks.find(t => t.id === taskId);
    if (!taskToDelete) return;
    await handleDeleteQuestFromWeekPlanner(taskToDelete);
  }, [dailyTasks, handleDeleteQuestFromWeekPlanner]);

  // Handle swipe-to-move-to-next-day with undo
  const handleSwipeMoveToNextDay = useCallback(async (taskId: string) => {
    const taskToMove = dailyTasks.find(t => t.id === taskId);
    if (!taskToMove) return;
    await handleMoveQuestToNextDayFromWeekPlanner(taskToMove);
  }, [dailyTasks, handleMoveQuestToNextDayFromWeekPlanner]);

  // Handle campaign creation
  const handleCreateCampaign = useCallback(async (data: Parameters<typeof createEpic>[0]) => {
    try {
      await createEpic(data);
      setPathfinderInitialGoal("");
      clearCampaignCreationPopupState();
      setShowPathfinder(false);
      setCreatedCampaignData({
        title: data.title,
        habits: data.habits.map(h => ({ title: h.title })),
      });
      setShowCreatedAnimation(true);
    } catch (error) {
      console.error('Failed to create campaign:', error);
      throw error;
    }
  }, [clearCampaignCreationPopupState, createEpic]);

  const handleAnimationComplete = useCallback(() => {
    setShowCreatedAnimation(false);
    setCreatedCampaignData(null);
    window.dispatchEvent(new CustomEvent(CAMPAIGN_CREATED_ANIMATION_COMPLETE_EVENT));
  }, []);


  return (
    <PageTransition mode="instant">
      <CinematicPageBackground preset="quests" />
      <div
        className={cn(
          "pt-safe relative z-10",
          isDesktopLayout ? "min-h-screen pb-nav-safe px-6" : "flex h-[100dvh] min-h-0 flex-col overflow-hidden pb-[var(--bottom-nav-runtime-offset,var(--bottom-nav-safe-offset))]",
        )}
        style={companionFrostedThemeStyle}
        data-testid="journeys-theme-scope"
        data-agenda-adventure="true"
      >
        <div className={cn("mx-auto w-full max-w-[1360px]", !isDesktopLayout && "flex min-h-0 flex-1 flex-col")}>
          <div className="agenda-atmosphere" aria-hidden="true"><span /><span /><span /></div>
          {/* Hero Header */}
          {isDesktopLayout ? <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            className={cn(
              "relative mb-2",
              isDesktopLayout
                ? "mb-5 flex items-end justify-between gap-6 text-left"
                : "flex min-h-11 items-center justify-between text-left",
            )}
          >
            <div className={cn(
              isDesktopLayout
                ? "static flex flex-shrink-0 items-center gap-2"
                : "order-2",
            )}>
              {isDesktopLayout ? (
                <button
                  type="button"
                  onClick={() => navigate("/profile", { state: { openTab: "preferences" } })}
                  className="flex min-h-11 items-center gap-2 rounded-[18px] border border-white/10 bg-white/[0.05] px-4 text-sm font-medium text-foreground transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <CalendarDays className="h-4 w-4 text-celestial-blue" />
                  Calendars
                </button>
              ) : null}
              <PageInfoButton
                onClick={() => setShowPageInfo(true)}
              />
            </div>
            <div className={cn(!isDesktopLayout && "order-1 min-w-0")}>
              <h1
                className={cn(
                  "text-2xl font-semibold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent",
                  isDesktopLayout && "mb-1",
                )}
              >
                Calendar
              </h1>
              <p className={cn("text-sm text-muted-foreground/90", !isDesktopLayout && "hidden")}>See what’s next and shape the day.</p>
            </div>
          </motion.div> : <CalendarToolbar
            selectedDate={selectedDate}
            view={calendarView}
            onViewChange={setCalendarView}
            onDateSelect={handleUserDateSelect}
            onToday={() => {
              plannerDatePinnedRef.current = false;
              notificationTaskDatePinnedRef.current = false;
              resetSelectedDateToToday();
            }}
            onAdd={() => openAddQuestSheet()}
            onManageCalendars={handleOpenCalendarPreferences}
            onRefresh={() => { void refreshExternalCalendars(); }}
            onInfo={() => setShowPageInfo(true)}
            onVoiceAdd={isVoiceAddSupported ? toggleVoiceAddRecording : undefined}
            isSyncing={isExternalCalendarSyncing}
            syncError={externalCalendarSyncError}
            tasksPerDay={tasksPerDay}
          />}

        {user && isJourneysRouteActive && isSelectedDateToday && !tutorialActive && <AgendaSessionCheckin key={user.id + effectiveTodayDateKey} userId={user.id} today={effectiveTodayDateKey}/>}
        <VoiceInputFeedback {...voiceAdd} onStop={voiceAdd.stopRecording} onCancel={voiceAdd.cancelRecording}/>
        <QuestsErrorBoundary>
          {/* Main Content Area */}
          <motion.div
            className={!isDesktopLayout ? "min-h-0 flex-1 overflow-hidden" : undefined}
            {...daySwipe}
            data-testid="journeys-calendar-swipe-surface"
            style={!isDesktopLayout ? { touchAction: "pan-y" } : undefined}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: prefersReducedMotion ? 0 : 0.1, duration: prefersReducedMotion ? 0 : 0.2 }}
          >
            {!isDesktopLayout && calendarView !== "day" ? <CalendarAlternateViews
              view={calendarView}
              centerNowRequestKey={agendaCenterNowRequestKey}
              selectedDate={selectedDate}
              tasks={calendarTasksWithExternalEvents}
              externalEvents={externalCalendarEvents}
              onDateSelect={handleUserDateSelect}
              onOpenDay={(date) => { handleUserDateSelect(date); setCalendarView("day"); }}
              onTaskClick={(task) => setSummaryTask(allCalendarTasks.find(item => item.id === task.id) ?? task)}
              onTaskReschedule={handleTimelineScheduledTimeUpdate}
              onAdd={(date, time) => openAddQuestSheet({ date, time })}
            /> : isDesktopLayout && desktopPlannerMode === "week" ? (
              <DesktopWeekPlanner
                onTaskReschedule={handleTimelineScheduledTimeUpdate}
                calendarOnly
                selectedDate={selectedDate}
                tasks={weekCalendarTasks}
                readableQuestCardsEnabled={profile?.readable_quest_cards_enabled ?? false}
                currentStreak={currentStreak}
                activeEpics={activeEpics}
                isCampaignsLoading={epicsLoading}
                onOpenCampaigns={handleOpenCampaigns}
                hideAnytimeRow={isMacDesktopSession}
                plannerMode={desktopPlannerMode}
                timedTaskDurationFallbackMinutes={macTimedTaskDurationFallbackMinutes}
                desktopInteractionResetKey={desktopInteractionResetKey}
                centerDateRequestKey={datePillCenterRequestKey}
                centerDateRequestDateKey={datePillCenterRequestDateKey}
                onDateSelect={handleUserDateSelect}
                onPlannerModeChange={setDesktopPlannerMode}
                onToggle={handleToggleTask}
                onAddQuest={() => openAddQuestSheet()}
                onOpenCompanionPlanner={openCompanionPlanner}
                onVoiceAddQuest={toggleVoiceAddRecording}
                isVoiceAddRecording={isVoiceAddRecording}
                isVoiceAddSupported={isVoiceAddSupported}
                showCompanionPlannerHeaderAction={isMacHostedIOSApp}
                onOpenMonthView={() => setShowMonthView(true)}
                onUndoToggle={handleUndoToggle}
                onEditQuest={handleEditQuest}
                onStartFocus={(task) => navigate(`/companion?tab=focus&quest=${encodeURIComponent(task.id)}`)}
                onDeleteQuest={handleDeleteQuestFromWeekPlanner}
                onSendToCalendar={SEND_TO_CALENDAR_ENABLED ? handleSendTaskToCalendar : undefined}
                hasCalendarLink={hasLinkedEvent}
                onMoveQuestToNextDay={handleMoveQuestToNextDayFromWeekPlanner}
                companionFrostedThemeStyle={companionFrostedThemeStyle}
              />
            ) : (
              <TodaysAgenda
                calendarOnly
                compactCalendar={!isDesktopLayout}
                tasks={dailyTasks}
                conflictTasks={allCalendarTasks}
                externalEvents={selectedDateExternalCalendarEvents}
                connectedCalendarCount={connectedExternalCalendarCount}
                isExternalCalendarSyncing={isExternalCalendarSyncing}
                externalCalendarSyncError={externalCalendarSyncError}
                onRefreshExternalCalendars={() => {
                  void refreshExternalCalendars();
                }}
                onManageCalendars={() => navigate("/profile", { state: { openTab: "preferences" } })}
                selectedDate={selectedDate}
                readableQuestCardsEnabled={profile?.readable_quest_cards_enabled ?? false}
                layoutMode={journeysLayoutMode}
                hideDesktopRailAddButton={isMacHostedIOSApp}
                isVisible={location.pathname === JOURNEYS_ROUTE}
                onViewQuest={setSummaryTask}
                onToggle={handleToggleTask}
                onAddQuest={() => openAddQuestSheet()}
                onOpenCompanionPlanner={openCompanionPlanner}
                onVoiceAddQuest={toggleVoiceAddRecording}
                isVoiceAddRecording={isVoiceAddRecording}
                isVoiceAddSupported={isVoiceAddSupported}
                showCompanionPlannerHeaderAction={isMacHostedIOSApp}
                completedCount={completedCount}
                totalCount={totalCount}
                currentStreak={currentStreak}
                desktopPlannerMode={desktopPlannerMode}
                desktopInteractionResetKey={desktopInteractionResetKey}
                centerNowRequestKey={agendaCenterNowRequestKey}
                timedTaskDurationFallbackMinutes={macTimedTaskDurationFallbackMinutes}
                useMacDurationSizedDesktopTimelineRows={isMacDesktopSession}
                onUndoToggle={handleUndoToggle}
                onEditQuest={handleEditQuest}
                onStartFocus={(task) => navigate(`/companion?tab=focus&quest=${encodeURIComponent(task.id)}`)}
                weekTasks={weekCalendarTasks}
                activeEpics={activeEpics}
                isCampaignsLoading={epicsLoading}
                onOpenCampaigns={handleOpenCampaigns}
                onDeleteQuest={handleSwipeDeleteQuest}
                onSendToCalendar={SEND_TO_CALENDAR_ENABLED ? handleSendTaskToCalendar : undefined}
                hasCalendarLink={hasLinkedEvent}
                onMoveQuestToNextDay={handleSwipeMoveToNextDay}
                onUpdateScheduledTime={handleTimelineScheduledTimeUpdate}
                onDateSelect={handleUserDateSelect}
                onDesktopPlannerModeChange={setDesktopPlannerMode}
                onOpenMonthView={() => setShowMonthView(true)}
                companionFrostedThemeStyle={companionFrostedThemeStyle}
                onTimeSlotLongPress={(date, time) => {
                  openAddQuestSheet({ date, time });
                }}
              />
            )}
          </motion.div>

        </QuestsErrorBoundary>


        <JourneysCompanionPlannerModal
          open={showCompanionPlanner}
          onViewInAgenda={(id, day) => {
            setIsCompanionPlannerPinned(false);
            handleUserDateSelect(new Date(day + "T12:00:00"));
            setCalendarView("day");
            setRevealId(id);
          }}
          onOpenChange={setIsCompanionPlannerPinned}
          presentation={isDesktopLayout || isMacHostedIOSApp || Capacitor.getPlatform() === "ios" ? "dialog" : "drawer"}
          selectedDate={selectedDate}
          launchIntent={plannerLaunchIntent}
          onLaunchIntentConsumed={(intentId) => {
            setPlannerLaunchIntent((currentIntent) =>
            currentIntent?.id === intentId ? null : currentIntent
          );
          }}
          onOpenCampaignBuilder={openCampaignBuilderFromAssistant}
          onQuestProposalEditHandoff={handleQuestProposalEditHandoff}
        />

        {showJourneysPlannerFab ? (
          <DraggableFAB
            onAskSchedule={openAgendaConversation}
            onDismissTalk={askSchedule ? () => setAskSchedule(null) : undefined}
            onOpenCompanionPlanner={openCompanionPlanner}
            onCreateQuest={() => openAddQuestSheet()}
            onStartFocus={() => navigate("/companion?tab=focus")}
            onStartResist={() => navigate("/companion?tab=focus&mode=resist")}
            createPlanDayLaunchIntent={createFabPlanDayLaunchIntent}
            planDayLabel={fabPlanDayLabel}
          >
            {askSchedule && conversationDay.current === selectedDayKey && user && <AgendaConversation companion={companionVisual} mode={askSchedule} key={user.id + format(selectedDate,"yyyy-MM-dd")} date={format(selectedDate,"yyyy-MM-dd")} options={suggestionSchedule} refreshSources={reloadScheduleSources} onReviewOpenTime={slot => {
              setAskSchedule(null);
              openAddQuestSheet({date: parseDateKeyAtNoon(slot.date), prefillKey: slot.proposalId ? "companion:"+slot.proposalId : crypto.randomUUID(), prefillDraft: {
                text: slot.activity, taskDate: slot.date, scheduledTime: slot.time, estimatedDuration: slot.duration,
              }});
            }} onPlan={(message,preview)=>{setAskSchedule(null);openCompanionPlanner({id:crypto.randomUUID(),target:"planner",starterIntent:"goal_breakdown",agendaPreview:preview,selectedDate:preview?.date ?? format(selectedDate,"yyyy-MM-dd"),message:message.slice(-1900)});}} onClose={()=>setAskSchedule(null)} />}
          </DraggableFAB>
        ) : null}

        {/* Add Quest Sheet */}
        {conflictDialog}
        {isTabActive && user && (!!profile?.quest_suggestion_limit || new URLSearchParams(location.search).has('questOffer')) &&
          <GoalQuestSuggestion key={new URLSearchParams(location.search).get('questOffer')??'load'}
            id={new URLSearchParams(location.search).get('questOffer')} options={suggestionSchedule}
            recordLoad={!!profile?.quest_suggestion_limit}
            onClose={()=>{const params=new URLSearchParams(location.search);params.delete('questOffer');navigate({pathname:location.pathname,search:params.toString()},{replace:true});}}
            onReview={async(id,day,time,minutes)=>{
              const {data,error}=await supabase.from('daily_tasks').select('*').eq('id',id).eq('user_id',user.id).is('scheduled_time',null).eq('completed',false).single();
              if(error || !data)throw new Error('Quest unavailable');
              setEditingTask(toEditableQuestTask({...data as DailyTask,task_date:day,scheduled_time:time,estimated_duration:minutes}));
            }}/>}
        <AddQuestSheet
          open={showAddSheet}
          onOpenChange={handleAddQuestSheetOpenChange}
          selectedDate={selectedDate}
          onAdd={handleAddQuest}
          isAdding={isAdding}
          prefilledTime={prefilledTime}
          autoFillTimeOnFirstTap={shouldAutoFillTutorialTime}
          presentation={isMacHostedIOSApp ? "desktop-panel" : "mobile-sheet"}
          prefillDraft={questSheetPrefillDraft}
          prefillKey={questSheetPrefillKey}
          autoRestoreDraftOnOpen={autoRestoreQuestDraftOnOpen}
          persistenceRoute="/journeys"
          onCreateCampaign={() => openCampaignBuilder()}
          companionFrostedThemeStyle={companionFrostedThemeStyle}
        />

        {summaryTask && <QuestSummary task={summaryTask} onClose={() => setSummaryTask(null)} onEdit={() => {
          void handleEditQuest(allCalendarTasks.find(task => task.id === summaryTask.id) ?? summaryTask);
          setSummaryTask(null);
        }} />}

        {/* Edit Quest Dialog (for regular quests) */}
        {sessionToMove?.task_date && <MovePlannerSessionDialog key={sessionToMove.id}
          title={sessionToMove.task_text} from={sessionToMove.task_date}
          onClose={() => setSessionToMove(null)} onMove={moveSelectedSession} />}
        <DeleteQuestConfirmation task={recurringDeleteTask} open={!!recurringDeleteTask} onOpenChange={open=>{if(!open)setRecurringDeleteTask(null);}} onDelete={async scope=>{if(recurringDeleteTask)await handleDeleteQuestFromWeekPlanner(recurringDeleteTask,scope);}} style={companionFrostedThemeStyle}/>
        <EditQuestDialog
          task={editingTask}
          onEditSeries={async id => { if(!user?.id)return; const {data,error}=await supabase.from("daily_tasks").select("*").eq("id",id).eq("user_id",user.id).single(); if(error){toast.error("Could not load this recurring quest.");return;} setEditingTask(toEditableQuestTask(data as DailyTask)); }}
          open={!!editingTask && !editingTask.habit_source_id}
          onOpenChange={handleEditQuestDialogOpenChange}
          onSave={handleSaveEdit}
          isSaving={isUpdating}
          onSendToCalendar={SEND_TO_CALENDAR_ENABLED ? handleSendTaskToCalendar : undefined}
          hasCalendarLink={editingTask ? hasLinkedEvent(editingTask.id) : false}
          isSendingToCalendar={sendTaskToCalendar.isPending}
          onDelete={handleDeleteEditingQuest}
          isDeleting={isDeleting}
          presentation={isMacHostedIOSApp ? "desktop-panel" : "mobile-sheet"}
          companionFrostedThemeStyle={companionFrostedThemeStyle}
        />

        {/* Edit Ritual Sheet (for habits/rituals with two-way sync) */}
        <EditRitualSheet
          ritual={editingRitual}
          reviewSchedule={async ({ title, time, duration, habitId, ...recurrence }) => {
            const schedule = await checkSchedule({ ...recurrence, id: editingRitual?.taskId ?? habitId,
              excludeHabitId: habitId, task_text: title, task_date: format(effectiveTodayDate, "yyyy-MM-dd"),
              scheduled_time: time, estimated_duration: duration });
            return schedule ? { time: schedule.scheduled_time ?? null } : null;
          }}
          open={!!editingRitual}
          onOpenChange={(open) => !open && closeEditingRitual()}
          onDelete={handleDeleteRitual}
          companionFrostedThemeStyle={companionFrostedThemeStyle}
        />

        <HourlyViewModal
          open={showMonthView}
          onOpenChange={setShowMonthView}
          selectedDate={selectedDate}
          onDateSelect={handleUserDateSelect}
          tasks={calendarTasksWithExternalEvents}
          milestones={[]}
          onTaskDrop={() => {}}
          onTimeSlotLongPress={(date, time) => {
            handleUserDateSelect(date);
            setPrefilledTime(time);
            setAutoRestoreQuestDraftOnOpen(false);
            setAddQuestSheetOpen(true);
          }}
        />

        <PageInfoModal
          open={showPageInfo}
          onClose={() => setShowPageInfo(false)}
          title="About Agenda"
          icon={CalendarDays}
          description="Your quests, rituals, and connected calendars come together here."
          features={[
            "Move between days from the date strip or open the month calendar",
            "See timed quests and external events together in one schedule",
            "Complete, edit, reschedule, or add quests without leaving the day"
          ]}
          tip="Tap the date to open the month, or hold an open time slot to add a quest there."
        />

        {/* Streak Freeze Prompt */}
        <StreakFreezePromptModal
          open={needsStreakDecision}
          currentStreak={freezeStreak}
          freezesAvailable={freezesAvailable}
          onUseFreeze={useFreeze}
          onResetStreak={resetStreak}
          isResolving={isResolving}
        />

        {/* Contact Interaction Log Modal */}
        <InteractionLogModal
          open={isInteractionModalOpen}
          onOpenChange={closeInteractionModal}
          contactName={pendingInteraction?.contact?.name ?? ''}
          contactAvatarUrl={pendingInteraction?.contact?.avatar_url}
          taskTitle={pendingInteraction?.taskText ?? ''}
          onLog={async (type, summary) => {
            await logInteraction(type as InteractionType, summary);
          }}
          onSkip={skipInteraction}
        />

        {/* Pathfinder - Campaign Creation Wizard */}
        <Pathfinder
          key={pathfinderSessionKey}
          open={showPathfinder}
          onOpenChange={handlePathfinderOpenChange}
          onCreateEpic={handleCreateCampaign}
          onManualCreated={(title, tasks) => {
            setPathfinderInitialGoal("");
            setCreatedCampaignData({ title, habits: tasks, manual: true });
            setShowCreatedAnimation(true);
          }}
          isCreating={isCreatingCampaign}
          initialGoal={pathfinderInitialGoal}
          resumeDraft={pathfinderResumeDraft}
          resumeDraftKey={pathfinderResumeDraftKey}
          persistenceRoute="/journeys"
          userId={user?.id}
          showTemplatesFirst={false}
          companionFrostedThemeStyle={companionFrostedThemeStyle}
        />

        {/* Campaign Created Celebration */}
        <CampaignCreatedAnimation
          isVisible={showCreatedAnimation}
          campaignTitle={createdCampaignData?.title || ''}
          habits={createdCampaignData?.habits || []}
          itemLabel={createdCampaignData?.manual ? "quest" : "ritual"}
          onComplete={handleAnimationComplete}
        />
      </div>
      </div>

    </PageTransition>
  );
};

export default Journeys;
