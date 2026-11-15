import { formatHoursEstimate } from '@/utils/formatHoursEstimate';
import { useState, useRef, useEffect, useCallback, memo, useMemo, type CSSProperties, type FocusEvent, type KeyboardEvent } from "react";
import { format, isToday } from "date-fns";
import { Sliders, CalendarIcon, Inbox, Map, MapPin, X, Zap, Flame, Mountain, Trash2, Sparkles, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { QuestLocationAutocompleteInput } from "@/components/QuestLocationAutocompleteInput";
import { AdvancedQuestOptions } from "@/components/AdvancedQuestOptions";
import { QuestAttachmentPicker } from "@/components/QuestAttachmentPicker";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useCompanion } from "@/hooks/useCompanion";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCalendarIntegrations } from "@/hooks/useCalendarIntegrations";
import { getScheduledEndTime, getScheduledDuration, normalizeScheduledTime } from "@/utils/scheduledTime";
import { SEND_TO_CALENDAR_ENABLED } from "@/utils/calendarFeatureFlags";
import {
  buildCalendarSendTargetOptions,
  getInitialCalendarSendTarget,
  isCalendarSendTarget,
  isCalendarSendTargetAvailable,
  type CalendarSendTarget,
} from "@/utils/calendarDestinationOptions";
import type { QuestAttachmentInput } from "@/types/questAttachments";
import { hasRecurrencePattern } from "@/utils/recurrenceValidation";
import { QuestTemplateBrowser } from "@/features/quests/components/QuestTemplateBrowser";
import { usePersonalQuestTemplates } from "@/features/quests/hooks/usePersonalQuestTemplates";
import type {
  QuestComposerPrefillDraft,
  QuestCreationSource,
  QuestDraftSnapshot,
  QuestTemplateBrowserTab,
  QuestTemplatePrefill,
} from "@/features/quests/types";
import { hasQuestTemplateCustomization } from "@/features/quests/utils/templateDraftDiff";
import { trackResilienceEvent } from "@/utils/resilienceTelemetry";
import {
  clearQuestDraftSnapshot,
  readQuestDraftSnapshot,
  writeQuestDraftSnapshot,
} from "@/utils/draftPersistence";
import type { CreationPopupRoute } from "@/utils/creationPopupPersistence";
import {
  getPrimaryQuestReminderOffset,
  normalizeQuestReminderOffsets,
  resolveQuestReminderOffsets,
} from "@/utils/questReminders";
import { getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";

export interface AddQuestData {
  keepTimeFixed?: boolean;
  category?: "mind" | "body" | "soul";
  text: string;
  taskDate: string | null;
  difficulty: "easy" | "medium" | "hard";
  scheduledTime: string | null;
  estimatedDuration: number | null;
  recurrencePattern: string | null;
  recurrenceDays: number[];
  recurrenceMonthDays: number[];
  recurrenceCustomPeriod: "week" | "month" | null;
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  reminderOffsetsMinutes: number[];
  moreInformation: string | null;
  location: string | null;
  contactId: string | null;
  autoLogInteraction: boolean;
  sendToInbox: boolean;
  sendToCalendar: boolean;
  sendToCalendarTarget: CalendarSendTarget | null;
  subtasks: string[];
  imageUrl: string | null;
  attachments: QuestAttachmentInput[];
  creationSource: QuestCreationSource;
}

interface AddQuestSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate: Date;
  prefilledTime?: string | null;
  autoFillTimeOnFirstTap?: boolean;
  presentation?: QuestComposerPresentation;
  prefillDraft?: QuestComposerPrefillDraft | null;
  prefillKey?: string | null;
  onAdd: (data: AddQuestData) => Promise<void | boolean>;
  isAdding?: boolean;
  onCreateCampaign?: () => void;
  preventClose?: boolean;
  onPreventedCloseAttempt?: () => void;
  autoRestoreDraftOnOpen?: boolean;
  persistenceRoute?: CreationPopupRoute;
  companionFrostedThemeStyle?: CSSProperties;
}

import {
  DIFFICULTY_COLORS,
  type QuestComposerPresentation,
  formatTime12,
  getQuestDifficultyIconClasses,
  getQuestDifficultyOptionClasses,
} from "@/components/quest-shared";
import { QUEST_STORYBOOK_STYLES as QUEST_FORM_STYLES } from "@/components/quest-storybook";
import { TimePickerField, getNextTimeForStep } from "@/components/scheduling";

type SubmitIntent = "scheduled" | "inbox";

export const AddQuestSheet = memo(function AddQuestSheet({
  open,
  onOpenChange,
  selectedDate,
  prefilledTime,
  presentation = "mobile-sheet",
  prefillDraft = null,
  prefillKey = null,
  onAdd,
  isAdding = false,
  onCreateCampaign,
  preventClose = false,
  onPreventedCloseAttempt,
  autoRestoreDraftOnOpen = false,
  persistenceRoute: _persistenceRoute = "/journeys",
  companionFrostedThemeStyle,
}: AddQuestSheetProps) {
  const [sheetView, setSheetView] = useState<"editor" | "templates">("editor");
  const [templateBrowserInitialTab, setTemplateBrowserInitialTab] = useState<QuestTemplateBrowserTab>("common");
  const [taskText, setTaskText] = useState("");
  const [category, setCategory] = useState<"mind" | "body" | "soul" | undefined>();
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [scheduledTime, setScheduledTime] = useState<string | null>(prefilledTime ?? null);
  const [estimatedDuration, setEstimatedDuration] = useState<number | null>(30);
  const [keepTimeFixed,setKeepTimeFixed] = useState(false);
  const [recurrencePattern, setRecurrencePattern] = useState<string | null>(null);
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([]);
  const [recurrenceMonthDays, setRecurrenceMonthDays] = useState<number[]>([]);
  const [recurrenceCustomPeriod, setRecurrenceCustomPeriod] = useState<"week" | "month" | null>(null);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(15);
  const [reminderOffsetsMinutes, setReminderOffsetsMinutes] = useState<number[]>([]);
  const [moreInformation, setMoreInformation] = useState<string | null>(null);
  const [location, setLocation] = useState<string | null>(null);
  const [taskDate, setTaskDate] = useState<string | null>(format(selectedDate, "yyyy-MM-dd"));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [sendToCalendar, setSendToCalendar] = useState(false);
  const [calendarSendTarget, setCalendarSendTarget] = useState<CalendarSendTarget | null>(null);
  const [attachments, setAttachments] = useState<QuestAttachmentInput[]>([]);
  const [creationSource, setCreationSource] = useState<QuestCreationSource>("manual");
  const [selectedTemplate, setSelectedTemplate] = useState<QuestTemplatePrefill | null>(null);
  const [showTemplateUpdatePrompt, setShowTemplateUpdatePrompt] = useState(false);
  const [showDraftRestorePrompt, setShowDraftRestorePrompt] = useState(false);
  const [pendingQuestDraftRestore, setPendingQuestDraftRestore] = useState<QuestDraftSnapshot | null>(null);
  const [pendingSubmitIntent, setPendingSubmitIntent] = useState<SubmitIntent | null>(null);
  const [isHandlingTemplatePrompt, setIsHandlingTemplatePrompt] = useState(false);
  const [draftRestoreStatus, setDraftRestoreStatus] = useState<"idle" | "pending" | "prompt" | "ready">("idle");
  const {
    templates: personalTemplates,
    isSavingTemplate,
    refresh: refreshPersonalTemplates,
    saveTemplate,
  } = usePersonalQuestTemplates({ enabled: open });
  const { toast } = useToast();
  const { user } = useAuth();
  const { companion } = useCompanion();
  const resolvedCompanionFrostedThemeStyle = useMemo(
    () => companionFrostedThemeStyle ?? getCompanionFrostedThemeStyle(companion?.favorite_color),
    [companionFrostedThemeStyle, companion?.favorite_color],
  );

  const { defaultProvider, connections } = useCalendarIntegrations();
  const fallbackCalendarSendTarget = useMemo(
    () => getInitialCalendarSendTarget(connections, defaultProvider),
    [connections, defaultProvider],
  );
  const selectedCalendarSendTarget = isCalendarSendTargetAvailable(calendarSendTarget, connections)
    ? calendarSendTarget
    : fallbackCalendarSendTarget;
  const calendarSendTargetOptions = useMemo(
    () => buildCalendarSendTargetOptions(connections, {
      defaultProvider,
      includeAll: true,
      scheduledOnly: true,
    }),
    [connections, defaultProvider],
  );
  const selectedCalendarSendTargetOption = useMemo(
    () => calendarSendTargetOptions.find((option) => option.target === selectedCalendarSendTarget)
      ?? calendarSendTargetOptions[0]
      ?? null,
    [calendarSendTargetOptions, selectedCalendarSendTarget],
  );
  const hasCalendarConnection = Boolean(SEND_TO_CALENDAR_ENABLED && connections.length > 0 && selectedCalendarSendTarget);
  const canShowCalendarSendOption = hasCalendarConnection;

  const subtaskInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasEmittedTitleEnteredRef = useRef(false);
  const hasEditedTitleRef = useRef(false);
  const hasEmittedTimeSelectedRef = useRef(false);
  const lastPrefillKeyRef = useRef<string | null>(null);

  const applyQuestDraftSnapshot = useCallback((snapshot: QuestDraftSnapshot) => {
    const resolvedReminderOffsets = resolveQuestReminderOffsets({
      reminderEnabled: snapshot.reminderEnabled,
      reminderMinutesBefore: snapshot.reminderMinutesBefore,
      reminderOffsetsMinutes: snapshot.reminderOffsetsMinutes,
    });
    setKeepTimeFixed(snapshot.keepTimeFixed === true);
    setTaskText(snapshot.text);
    setCategory(snapshot.category);
    setDifficulty(snapshot.difficulty);
    setScheduledTime(snapshot.scheduledTime);
    setEstimatedDuration(snapshot.estimatedDuration);
    setRecurrencePattern(snapshot.recurrencePattern);
    setRecurrenceDays(snapshot.recurrenceDays);
    setRecurrenceMonthDays(snapshot.recurrenceMonthDays);
    setRecurrenceCustomPeriod(snapshot.recurrenceCustomPeriod);
    setReminderEnabled(resolvedReminderOffsets.length > 0);
    setReminderMinutesBefore(getPrimaryQuestReminderOffset(resolvedReminderOffsets));
    setReminderOffsetsMinutes(resolvedReminderOffsets);
    setMoreInformation(snapshot.moreInformation);
    setLocation(snapshot.location);
    setTaskDate(snapshot.taskDate);
    setSendToCalendar(snapshot.sendToCalendar);
    setCalendarSendTarget(isCalendarSendTarget(snapshot.sendToCalendarTarget)
      ? snapshot.sendToCalendarTarget
      : null);
    setSubtasks([...snapshot.subtasks]);
    setAttachments([...snapshot.attachments]);
    setCreationSource(snapshot.creationSource);
    setSelectedTemplate(snapshot.selectedTemplate ? {
      ...snapshot.selectedTemplate,
      subtasks: [...snapshot.selectedTemplate.subtasks],
    } : null);
    setShowAdvanced(false);
    setShowTemplateUpdatePrompt(false);
    setPendingSubmitIntent(null);
    setIsHandlingTemplatePrompt(false);
    setShowDatePicker(false);
    setSheetView("editor");
  }, []);

  const isQuestDraftMeaningful = useCallback((snapshot: QuestDraftSnapshot) => (
    snapshot.text.trim().length > 0
    || snapshot.moreInformation?.trim().length
    || snapshot.location?.trim().length
    || snapshot.subtasks.some((subtask) => subtask.trim().length > 0)
    || snapshot.attachments.length > 0
    || snapshot.selectedTemplate !== null
    || snapshot.creationSource !== "manual"
    || snapshot.sendToCalendar
    || snapshot.scheduledTime !== null
    || snapshot.taskDate !== format(selectedDate, "yyyy-MM-dd")
    || snapshot.estimatedDuration !== 30
    || snapshot.reminderEnabled
    || snapshot.reminderMinutesBefore !== 15
    || (snapshot.reminderOffsetsMinutes?.length ?? 0) > 0
    || snapshot.difficulty !== "medium"
    || snapshot.recurrencePattern !== null
    || snapshot.recurrenceDays.length > 0
    || snapshot.recurrenceMonthDays.length > 0
    || snapshot.recurrenceCustomPeriod !== null
  ), [selectedDate]);

  useEffect(() => {
    if (prefilledTime) setScheduledTime(prefilledTime);
  }, [prefilledTime]);

  useEffect(() => {
    if (!canShowCalendarSendOption && sendToCalendar) {
      setSendToCalendar(false);
    }
  }, [canShowCalendarSendOption, sendToCalendar]);

  useEffect(() => {
    if (!canShowCalendarSendOption) {
      if (calendarSendTarget !== null) {
        setCalendarSendTarget(null);
      }
      return;
    }

    if (!isCalendarSendTargetAvailable(calendarSendTarget, connections)) {
      setCalendarSendTarget(fallbackCalendarSendTarget);
    }
  }, [calendarSendTarget, canShowCalendarSendOption, connections, fallbackCalendarSendTarget]);

  // Recover once per open session. A new Date instance from a parent refresh
  // must not make this editor offer to restore the draft it is currently writing.
  const draftSessionRef = useRef({ open: false, userId: user?.id });
  useEffect(() => {
    const previous = draftSessionRef.current;
    const ownerChanged = previous.userId !== user?.id;
    draftSessionRef.current = { open, userId: user?.id };
    if (open && previous.open && !ownerChanged) return;
    if (!open || ownerChanged) {
      setDraftRestoreStatus("idle");
      setSheetView("editor");
      setTemplateBrowserInitialTab("common");
      setKeepTimeFixed(false);
      setTaskText("");
      setCategory(undefined);
      setDifficulty("medium");
      setShowAdvanced(false);
      setScheduledTime(null);
      setEstimatedDuration(30);
      setRecurrencePattern(null);
      setRecurrenceDays([]);
      setRecurrenceMonthDays([]);
      setRecurrenceCustomPeriod(null);
      setReminderEnabled(false);
      setReminderMinutesBefore(15);
      setReminderOffsetsMinutes([]);
      setMoreInformation(null);
      setLocation(null);
      setShowDatePicker(false);
      setSubtasks([]);
      setSendToCalendar(false);
      setCalendarSendTarget(null);
      setAttachments([]);
      setCreationSource("manual");
      setSelectedTemplate(null);
      setShowTemplateUpdatePrompt(false);
      setShowDraftRestorePrompt(false);
      setPendingQuestDraftRestore(null);
      setPendingSubmitIntent(null);
      setIsHandlingTemplatePrompt(false);
      lastPrefillKeyRef.current = null;
      hasEmittedTitleEnteredRef.current = false;
      hasEditedTitleRef.current = false;
      hasEmittedTimeSelectedRef.current = false;
    }
    if (open) {
      setDraftRestoreStatus("pending");
      setTaskDate(format(selectedDate, "yyyy-MM-dd"));
    }
  }, [open, selectedDate, user?.id]);

  useEffect(() => {
    if (!open) return;
    if (!prefillDraft || !prefillKey) return;
    if (lastPrefillKeyRef.current === prefillKey) return;

    lastPrefillKeyRef.current = prefillKey;
    setTaskText(prefillDraft.text ?? "");
    setCategory(prefillDraft.category);
    setDifficulty(prefillDraft.difficulty ?? "medium");
    setScheduledTime(prefillDraft.scheduledTime ?? null);
    setEstimatedDuration(prefillDraft.estimatedDuration ?? 30);
    setKeepTimeFixed(false);
    setRecurrencePattern(prefillDraft.recurrencePattern ?? null);
    setRecurrenceDays(prefillDraft.recurrenceDays ?? []);
    setRecurrenceMonthDays(prefillDraft.recurrenceMonthDays ?? []);
    setRecurrenceCustomPeriod(prefillDraft.recurrenceCustomPeriod ?? null);
    const resolvedReminderOffsets = resolveQuestReminderOffsets({
      reminderEnabled: prefillDraft.reminderEnabled,
      reminderMinutesBefore: prefillDraft.reminderMinutesBefore,
      reminderOffsetsMinutes: prefillDraft.reminderOffsetsMinutes,
    });
    setReminderEnabled(resolvedReminderOffsets.length > 0);
    setReminderMinutesBefore(getPrimaryQuestReminderOffset(resolvedReminderOffsets));
    setReminderOffsetsMinutes(resolvedReminderOffsets);
    setMoreInformation(prefillDraft.moreInformation ?? null);
    setLocation(prefillDraft.location ?? null);
    setSubtasks(prefillDraft.subtasks ?? []);
    setTaskDate(prefillDraft.creationSource === "inbox" ? null : prefillDraft.taskDate ?? format(selectedDate, "yyyy-MM-dd"));
    setCreationSource(prefillDraft.creationSource ?? "manual");
    setCalendarSendTarget(null);
    setSelectedTemplate(null);
    setShowTemplateUpdatePrompt(false);
    setPendingSubmitIntent(null);
  }, [open, prefillDraft, prefillKey, selectedDate]);

  useEffect(() => {
    if (!open) return;
    if (prefillDraft && prefillKey) {
      setDraftRestoreStatus("ready");
      return;
    }
    if (draftRestoreStatus !== "pending") return;

    const savedDraft = readQuestDraftSnapshot(user?.id);
    if (!savedDraft) {
      setDraftRestoreStatus("ready");
      return;
    }

    if (autoRestoreDraftOnOpen) {
      applyQuestDraftSnapshot(savedDraft);
      setPendingQuestDraftRestore(null);
      setShowDraftRestorePrompt(false);
      setDraftRestoreStatus("ready");
      return;
    }

    setPendingQuestDraftRestore(savedDraft);
    setShowDraftRestorePrompt(true);
    setDraftRestoreStatus("prompt");
  }, [
    applyQuestDraftSnapshot,
    autoRestoreDraftOnOpen,
    draftRestoreStatus,
    open,
    prefillDraft,
    prefillKey,
    user?.id,
  ]);

  const endTime = getScheduledEndTime(scheduledTime, estimatedDuration);
  const endTimeLabel = endTime && endTime <= (normalizeScheduledTime(scheduledTime) ?? "")
    ? "End time (next day)" : "End time";
  const handleEndTimeChange = (time: string | null) => {
    const duration = getScheduledDuration(scheduledTime, time);
    if (duration !== null) setEstimatedDuration(duration);
  };

  const trimmedTaskText = taskText.trim();

  const durationLabel = useMemo(() => {
    if (!estimatedDuration) return "No duration";
    if (estimatedDuration === 1440) return "All Day";
    if (estimatedDuration >= 60) return `${formatHoursEstimate(estimatedDuration / 60)}h`;
    return `${estimatedDuration} min`;
  }, [estimatedDuration]);

  const summaryLine = useMemo(() => {
    const dur = durationLabel;
    if (taskDate) {
      const d = new Date(taskDate + "T00:00:00");
      if (isToday(d)) return `${dur} - Today`;
      return `${dur} - ${format(d, "EEE, MMM d")}`;
    }
    return `${dur} - Inbox`;
  }, [durationLabel, taskDate]);

  const colors = DIFFICULTY_COLORS[difficulty];
  const dateObj = taskDate ? new Date(taskDate + "T00:00:00") : selectedDate;
  const isDesktopPanel = presentation === "desktop-panel";

  const hasDateAndTime = !!taskDate && !!scheduledTime;
  const hasRecurrence = hasRecurrencePattern(recurrencePattern);
  const canCreateTask = !!trimmedTaskText && hasDateAndTime;
  const canAddToInbox = !!trimmedTaskText && !hasRecurrence;
  const isInboxDraft = creationSource === "inbox" && !taskDate;
  const canSavePrimary = isInboxDraft ? canAddToInbox : canCreateTask;
  const reviewDateLabel = taskDate ? format(dateObj, "EEE, MMM d") : "Inbox";
  const reviewTimeLabel = scheduledTime ? formatTime12(scheduledTime) : "Select a time";
  const reviewTitle = trimmedTaskText || "Name your quest";
  const currentTemplateDraft = useMemo(() => ({
    title: taskText,
    difficulty,
    estimatedDuration,
    notes: moreInformation,
    subtasks,
  }), [taskText, difficulty, estimatedDuration, moreInformation, subtasks]);
  const currentQuestDraftSnapshot = useMemo<QuestDraftSnapshot>(() => ({
    keepTimeFixed,
    text: taskText,
    category,
    taskDate,
    difficulty,
    scheduledTime,
    estimatedDuration,
    recurrencePattern,
    recurrenceDays,
    recurrenceMonthDays,
    recurrenceCustomPeriod,
    reminderEnabled,
    reminderMinutesBefore,
    reminderOffsetsMinutes,
    moreInformation,
    location,
    sendToCalendar,
    sendToCalendarTarget: calendarSendTarget,
    subtasks,
    attachments,
    creationSource,
    selectedTemplate,
    updatedAt: new Date().toISOString(),
  }), [
    keepTimeFixed,
    attachments,
    creationSource,
    difficulty,
    estimatedDuration,
    location,
    moreInformation,
    recurrenceCustomPeriod,
    recurrenceDays,
    recurrenceMonthDays,
    recurrencePattern,
    reminderEnabled,
    reminderMinutesBefore,
    reminderOffsetsMinutes,
    scheduledTime,
    selectedTemplate,
    sendToCalendar,
    calendarSendTarget,
    subtasks,
    taskDate,
    taskText,
    category,
  ]);
  const hasTemplateCustomizations = useMemo(
    () => selectedTemplate
      ? hasQuestTemplateCustomization(selectedTemplate, currentTemplateDraft)
      : false,
    [currentTemplateDraft, selectedTemplate],
  );
  const templatePromptConfig = useMemo(() => {
    if (!selectedTemplate) return null;

    if (selectedTemplate.templateOrigin === "personal_explicit") {
      return {
        title: "Update your template?",
        description: "This quest started from one of your saved templates. Update that template with these changes too?",
        actionLabel: "Update Template",
      };
    }

    return {
      title: "Save these changes to My Templates?",
      description: "This quest started from a template. Save this customized version to My Templates so it is ready next time?",
      actionLabel: "Save to My Templates",
    };
  }, [selectedTemplate]);
  const isTemplatePromptBusy = isHandlingTemplatePrompt || isSavingTemplate || isAdding;
  const difficultyOptions = [
    { value: "easy" as const, icon: Zap, label: "Easy" },
    { value: "medium" as const, icon: Flame, label: "Medium" },
    { value: "hard" as const, icon: Mountain, label: "Hard" },
  ];

  const applyReminderOffsets = useCallback((offsets: readonly unknown[]) => {
    const normalizedOffsets = normalizeQuestReminderOffsets(offsets);
    setReminderOffsetsMinutes(normalizedOffsets);
    setReminderEnabled(normalizedOffsets.length > 0);
    setReminderMinutesBefore(getPrimaryQuestReminderOffset(normalizedOffsets));
  }, []);

  const handleReminderEnabledChange = useCallback((enabled: boolean) => {
    if (!enabled) {
      applyReminderOffsets([]);
      return;
    }

    applyReminderOffsets(reminderOffsetsMinutes.length > 0 ? reminderOffsetsMinutes : [reminderMinutesBefore]);
  }, [applyReminderOffsets, reminderMinutesBefore, reminderOffsetsMinutes]);

  const handleReminderMinutesBeforeChange = useCallback((minutes: number) => {
    applyReminderOffsets([minutes]);
  }, [applyReminderOffsets]);

  // --- Subtask helpers ---
  const handleSubtaskChange = useCallback((index: number, value: string) => {
    setSubtasks(prev => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const handleSubtaskKeyDown = useCallback((index: number, e: React.KeyboardEvent) => {
    if (e.key === "Enter" && subtasks[index]?.trim()) {
      e.preventDefault();
      // Add new empty subtask
      setSubtasks(prev => {
        const next = [...prev];
        next.splice(index + 1, 0, "");
        return next;
      });
      setTimeout(() => subtaskInputRefs.current[index + 1]?.focus(), 50);
    }
    if (e.key === "Backspace" && !subtasks[index] && subtasks.length > 0) {
      e.preventDefault();
      setSubtasks(prev => prev.filter((_, i) => i !== index));
      setTimeout(() => subtaskInputRefs.current[Math.max(0, index - 1)]?.focus(), 50);
    }
  }, [subtasks]);

  const handleDeleteSubtask = useCallback((index: number) => {
    setSubtasks(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleAddSubtaskRow = useCallback(() => {
    setSubtasks(prev => [...prev, ""]);
    setTimeout(() => subtaskInputRefs.current[subtasks.length]?.focus(), 50);
  }, [subtasks.length]);

  const applyTemplatePrefill = useCallback((template: QuestTemplatePrefill) => {
    setTaskText(template.title);
    setCategory(undefined);
    setDifficulty(template.difficulty);
    setEstimatedDuration(template.estimatedDuration);
    setMoreInformation(template.notes);
    setSubtasks([...template.subtasks]);
    setSelectedTemplate({
      ...template,
      subtasks: [...template.subtasks],
    });
    setShowTemplateUpdatePrompt(false);
    setPendingSubmitIntent(null);
    setShowDatePicker(false);
    setSheetView("editor");
  }, []);

  const openTemplateBrowser = useCallback((initialTab: QuestTemplateBrowserTab) => {
    setTemplateBrowserInitialTab(initialTab);
    setShowDatePicker(false);
    setSheetView("templates");
  }, []);

  const topPersonalTemplates = useMemo(
    () => personalTemplates.slice(0, 4),
    [personalTemplates],
  );

  const requestOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        onOpenChange(true);
        return;
      }

      if (preventClose) {
        window.dispatchEvent(new CustomEvent("add-quest-sheet-close-attempted"));
        onPreventedCloseAttempt?.();
        return;
      }

      onOpenChange(false);
    },
    [onOpenChange, onPreventedCloseAttempt, preventClose]
  );

  const executeSubmit = useCallback(async (intent: SubmitIntent) => {
    if (!taskText.trim()) return;
    if (intent === "inbox" && hasRecurrencePattern(recurrencePattern)) return;

    const resolvedCreationSource: QuestCreationSource =
      creationSource === "voice" || creationSource === "nlp"
        ? creationSource
        : intent === "inbox"
          ? "inbox"
          : "manual";

    if (intent === "scheduled") {
      window.dispatchEvent(new CustomEvent("add-quest-create-attempted"));
    }

    const shouldSendToCalendar = intent === "scheduled" && sendToCalendar && canShowCalendarSendOption;

    const saved = await onAdd({
      text: taskText,
      category,
      taskDate: intent === "inbox" ? null : taskDate,
      difficulty,
      scheduledTime: intent === "inbox" ? null : scheduledTime,
      estimatedDuration,
      keepTimeFixed,
      recurrencePattern,
      recurrenceDays,
      recurrenceMonthDays,
      recurrenceCustomPeriod,
      reminderEnabled,
      reminderMinutesBefore,
      reminderOffsetsMinutes,
      moreInformation,
      location,
      contactId: null,
      autoLogInteraction: true,
      sendToInbox: intent === "inbox",
      sendToCalendar: shouldSendToCalendar,
      sendToCalendarTarget: shouldSendToCalendar ? selectedCalendarSendTarget : null,
      subtasks: subtasks.filter(s => s.trim()),
      imageUrl: attachments.find((attachment) => attachment.isImage)?.fileUrl ?? null,
      attachments,
      creationSource: resolvedCreationSource,
    });
    if (saved === false) return;
    clearQuestDraftSnapshot(user?.id);
    onOpenChange(false);
  }, [taskText, category, keepTimeFixed, recurrencePattern, creationSource, scheduledTime, onAdd, taskDate, difficulty, estimatedDuration, recurrenceDays, recurrenceMonthDays, recurrenceCustomPeriod, reminderEnabled, reminderMinutesBefore, reminderOffsetsMinutes, moreInformation, location, sendToCalendar, canShowCalendarSendOption, selectedCalendarSendTarget, subtasks, attachments, onOpenChange, user?.id]);

  const submitWithTemplateHandling = useCallback(async (intent: SubmitIntent) => {
    if (selectedTemplate && hasTemplateCustomizations) {
      setPendingSubmitIntent(intent);
      setShowTemplateUpdatePrompt(true);
      return;
    }

    await executeSubmit(intent);
  }, [executeSubmit, hasTemplateCustomizations, selectedTemplate]);

  const handleSubmit = useCallback(async () => {
    await submitWithTemplateHandling(creationSource === "inbox" && !taskDate ? "inbox" : "scheduled");
  }, [submitWithTemplateHandling, creationSource, taskDate]);

  const handleAddToInbox = useCallback(async () => {
    await submitWithTemplateHandling("inbox");
  }, [submitWithTemplateHandling]);

  const handleContinueWithoutTemplateUpdate = useCallback(async () => {
    if (!pendingSubmitIntent) return;

    const nextIntent = pendingSubmitIntent;
    setShowTemplateUpdatePrompt(false);
    setPendingSubmitIntent(null);
    await executeSubmit(nextIntent);
  }, [executeSubmit, pendingSubmitIntent]);

  const handleSaveTemplateAndContinue = useCallback(async () => {
    if (!selectedTemplate || !pendingSubmitIntent) return;

    setIsHandlingTemplatePrompt(true);

    try {
      const templateSaveStartedAt = Date.now();
      const savedTemplate = await saveTemplate({
        templateId: selectedTemplate.templateOrigin === "personal_explicit"
          ? selectedTemplate.id
          : undefined,
        sourceCommonTemplateId: selectedTemplate.templateOrigin === "common"
          ? selectedTemplate.id
          : selectedTemplate.sourceCommonTemplateId,
        title: currentTemplateDraft.title,
        difficulty: currentTemplateDraft.difficulty,
        estimatedDuration: currentTemplateDraft.estimatedDuration,
        notes: currentTemplateDraft.notes,
        subtasks: currentTemplateDraft.subtasks,
      });
      trackResilienceEvent("quest_template_save_before_create", {
        templateSaveMs: Date.now() - templateSaveStartedAt,
        templateId: savedTemplate.id,
        templateOrigin: selectedTemplate.templateOrigin,
      });

      const nextIntent = pendingSubmitIntent;
      setSelectedTemplate({
        ...savedTemplate,
        subtasks: [...savedTemplate.subtasks],
      });
      setShowTemplateUpdatePrompt(false);
      setPendingSubmitIntent(null);
      void refreshPersonalTemplates().catch(() => undefined);
      await executeSubmit(nextIntent);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "Failed to save your quest template.";
      toast({
        title: "Failed to save template",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsHandlingTemplatePrompt(false);
    }
  }, [currentTemplateDraft, executeSubmit, pendingSubmitIntent, saveTemplate, selectedTemplate, toast]);

  const handleRestoreQuestDraft = useCallback(() => {
    if (!pendingQuestDraftRestore) return;

    applyQuestDraftSnapshot(pendingQuestDraftRestore);
    setPendingQuestDraftRestore(null);
    setShowDraftRestorePrompt(false);
    setDraftRestoreStatus("ready");
  }, [applyQuestDraftSnapshot, pendingQuestDraftRestore]);

  const handleDiscardQuestDraft = useCallback(() => {
    clearQuestDraftSnapshot(user?.id);
    setPendingQuestDraftRestore(null);
    setShowDraftRestorePrompt(false);
    setDraftRestoreStatus("ready");
  }, [user?.id]);

  useEffect(() => {
    if (!open) return;
    if (draftRestoreStatus !== "ready") return;
    if (!user?.id) return;

    if (!isQuestDraftMeaningful(currentQuestDraftSnapshot)) {
      clearQuestDraftSnapshot(user.id);
      return;
    }

    writeQuestDraftSnapshot(user.id, currentQuestDraftSnapshot);
  }, [currentQuestDraftSnapshot, draftRestoreStatus, isQuestDraftMeaningful, open, user?.id]);

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent("add-quest-sheet-opened"));
  }, [open]);

  const emitTitleEntered = useCallback(() => {
    if (!open) return;
    if (hasEmittedTitleEnteredRef.current) return;
    if (!hasEditedTitleRef.current) return;
    if (!taskText.trim()) return;

    hasEmittedTitleEnteredRef.current = true;
    window.dispatchEvent(new CustomEvent("add-quest-title-entered"));
  }, [open, taskText]);

  const emitTimeSelected = useCallback((selectedValue: string | null) => {
    if (!open) return;
    if (hasEmittedTimeSelectedRef.current) return;
    if (!selectedValue) return;

    hasEmittedTimeSelectedRef.current = true;
    window.dispatchEvent(
      new CustomEvent("add-quest-time-selected", {
        detail: { scheduledTime: selectedValue },
      })
    );
  }, [open]);

  const handleTaskTextChange = useCallback((value: string) => {
    hasEditedTitleRef.current = true;
    setTaskText(value);
  }, []);

  const handleTaskTextBlur = useCallback(() => {
    emitTitleEntered();
  }, [emitTitleEntered]);

  const handleTaskTextKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    emitTitleEntered();
  }, [emitTitleEntered]);

  const handleTimeInputBlur = useCallback((event: FocusEvent<HTMLInputElement>) => {
    emitTimeSelected(event.currentTarget.value || null);
  }, [emitTimeSelected]);

  return (
    <Sheet open={open} onOpenChange={requestOpenChange}>
      <SheetContent
        onInteractOutside={(event) => { if (event.target instanceof Element && event.target.closest(".pac-container")) event.preventDefault(); }}
        side={isDesktopPanel ? "right" : "bottom"}
        data-testid={isDesktopPanel ? "add-quest-desktop-panel" : "add-quest-mobile-sheet"}
        data-tour="add-quest-sheet"
        className={cn(
          isDesktopPanel
            ? "!top-4 !bottom-4 !left-auto !right-4 !h-[calc(100dvh-2rem)] !w-[calc(100vw-2rem)] !max-w-[640px] !rounded-[24px] flex flex-col !p-0 !gap-0 overflow-hidden sm:!w-[620px]"
            : "h-[92vh] rounded-t-[24px] flex flex-col p-0 gap-0 overflow-hidden",
          isDesktopPanel ? QUEST_FORM_STYLES.desktopPanelShell : QUEST_FORM_STYLES.sheet,
        )}
        style={resolvedCompanionFrostedThemeStyle}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetTitle className="sr-only">Add Quest</SheetTitle>
        <SheetDescription className="sr-only">
          Create a new quest with schedule, subtasks, and optional details.
        </SheetDescription>
        {sheetView === "editor" ? (
          isDesktopPanel ? (
            <div className={cn("flex-shrink-0 px-5 py-5", QUEST_FORM_STYLES.desktopPanelHeader)}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="quest-storybook-title">
                    New Quest
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{summaryLine}</p>
                </div>
                <button
                  onClick={() => requestOpenChange(false)}
                  className={QUEST_FORM_STYLES.desktopPanelCloseButton}
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div data-testid="add-quest-editor-header" className={cn("mt-4 space-y-4", QUEST_FORM_STYLES.desktopPanelHeaderCard)}>
                <Input
                  data-tour="add-quest-title-input"
                  placeholder="Quest Title"
                  aria-label="Quest title"
                  value={taskText}
                  onChange={(e) => handleTaskTextChange(e.target.value)}
                  onBlur={handleTaskTextBlur}
                  onKeyDown={handleTaskTextKeyDown}
                  disabled={isAdding}
                  className={QUEST_FORM_STYLES.desktopPanelInput}
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {difficultyOptions.map(({ value, icon: Icon, label }) => (
                      <button
                        key={value}
                        onClick={() => setDifficulty(value)}
                        aria-pressed={difficulty === value}
                        data-quest-difficulty={value}
                        className={getQuestDifficultyOptionClasses(value, difficulty === value)}
                      >
                        <span className={getQuestDifficultyIconClasses(value, difficulty === value)}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-body text-[12px] leading-none">{label}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => openTemplateBrowser("common")}
                    className={QUEST_FORM_STYLES.desktopPanelToolbarButton}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Browse common quests
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className={cn("px-4 pt-4 pb-3 flex-shrink-0", QUEST_FORM_STYLES.mobileHeader)}>
              <div className={QUEST_FORM_STYLES.mobileHeaderGlow} aria-hidden="true" />
              <div className="relative mb-4 flex items-center gap-3 pr-12">
                <span className={QUEST_FORM_STYLES.heroIcon} aria-hidden="true"><Sparkles className="h-5 w-5" /></span>
                <div>
                  <p className="quest-storybook-title">New quest</p>
                  <p className="mt-1 text-xs text-muted-foreground">A small step. A little momentum.</p>
                </div>
              </div>
              <button
                onClick={() => requestOpenChange(false)}
                className={cn("absolute top-4 right-4 z-10", QUEST_FORM_STYLES.mobileHeaderUtilityButton)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>

              <div data-testid="add-quest-editor-header" className="pt-0 text-foreground">
                <div>
                  <div className={QUEST_FORM_STYLES.titleFieldShell}>
                    <div className={QUEST_FORM_STYLES.titleFieldInner}>
                      <Input
                        data-tour="add-quest-title-input"
                        placeholder="Quest Title"
                        aria-label="Quest title"
                        value={taskText}
                        onChange={(e) => handleTaskTextChange(e.target.value)}
                        onBlur={handleTaskTextBlur}
                        onKeyDown={handleTaskTextKeyDown}
                        disabled={isAdding}
                        className={QUEST_FORM_STYLES.titleInput}
                      />
                    </div>
                  </div>
                  <p className={cn(QUEST_FORM_STYLES.mobileHeaderSummary, "mt-0.5 text-[13px]")}>{summaryLine}</p>
                </div>

                <div className={cn(QUEST_FORM_STYLES.mobileHeaderToolbar, "mt-1.5")}>
                  <button
                    type="button"
                    onClick={() => openTemplateBrowser("common")}
                    className={cn(QUEST_FORM_STYLES.heroAction, "py-1")}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Browse common quests
                  </button>
                </div>

                <div className={cn(QUEST_FORM_STYLES.mobileDifficultyGroup, "mt-2 gap-1 p-1")}>
                  {difficultyOptions.map(({ value, icon: Icon, label }) => (
                    <button
                      key={value}
                      onClick={() => setDifficulty(value)}
                      aria-pressed={difficulty === value}
                      data-quest-difficulty={value}
                      className={cn("flex-1", getQuestDifficultyOptionClasses(value, difficulty === value))}
                    >
                      <span className={getQuestDifficultyIconClasses(value, difficulty === value)}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-body text-[12px] leading-none">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        ) : isDesktopPanel ? (
          <div className={cn("flex-shrink-0 px-5 py-4", QUEST_FORM_STYLES.desktopPanelHeader)}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[hsl(var(--stardust-gold))]">
                  Quest Shortcuts
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pick a common quest or one you already use a lot.
                </p>
              </div>
              <button
                onClick={() => requestOpenChange(false)}
                className={QUEST_FORM_STYLES.desktopPanelCloseButton}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className={cn("relative px-4 pt-4 pb-4 flex-shrink-0", QUEST_FORM_STYLES.mobileHeader)}>
            <div className={QUEST_FORM_STYLES.mobileHeaderGlow} />
            <div className="flex min-h-[128px] flex-col items-center justify-center pt-2 text-center text-foreground">
              <div className={QUEST_FORM_STYLES.heroIcon}>
                <History className="h-5 w-5" />
              </div>
              <p className="mt-3 font-body text-[1.15rem]">Quest shortcuts</p>
              <p className="mt-1 max-w-[16rem] text-sm text-muted-foreground">
                Pick a common quest or one you already use a lot.
              </p>
            </div>
          </div>
        )}

        {/* Scrollable Body */}
        <div className={cn("flex-1 min-h-0 overflow-y-auto overflow-x-hidden", QUEST_FORM_STYLES.body)}>
          {sheetView === "editor" ? (
            <div className={cn(isDesktopPanel ? "px-5 py-5 space-y-5" : "px-4 py-3 space-y-3")}>
              {topPersonalTemplates.length > 0 && (
                <div className={cn(QUEST_FORM_STYLES.sectionCard, "px-4 py-4")}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-body text-[1.05rem] text-foreground">Your templates</p>
                      <p className="text-xs text-muted-foreground">Saved templates and repeat quests you can reuse fast</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTemplateBrowser("yours")}
                      className="text-xs font-semibold text-[hsl(var(--stardust-gold))] transition-colors hover:text-foreground"
                    >
                      See all
                    </button>
                  </div>
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {topPersonalTemplates.map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => applyTemplatePrefill(template)}
                        className={cn(
                          "min-w-[156px] shrink-0 px-4 py-3 text-left",
                          QUEST_FORM_STYLES.sectionCardSoft,
                        )}
                      >
                        <span className="line-clamp-2 text-sm font-semibold text-foreground">{template.title}</span>
                        <span className={cn("mt-2", QUEST_FORM_STYLES.subtleBadge)}>
                          {template.templateOrigin === "personal_explicit" ? "Saved" : `${template.frequency}x`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={cn(isDesktopPanel ? "grid grid-cols-1 items-start gap-3 sm:grid-cols-3" : "space-y-4")}>
                <Popover open={showDatePicker} onOpenChange={setShowDatePicker}>
                  <PopoverTrigger asChild>
                    <button className={cn(
                      "flex items-center justify-center gap-2 text-sm font-semibold",
                      QUEST_FORM_STYLES.selectorChip,
                      taskDate
                        ? ""
                        : QUEST_FORM_STYLES.selectorChipMuted
                    )}>
                      <CalendarIcon className="h-4 w-4" />
                      {taskDate ? format(dateObj, "MMM d") : "Date"}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    className={cn("w-auto p-1 z-[100]", QUEST_FORM_STYLES.popover)}
                    align="start"
                    style={resolvedCompanionFrostedThemeStyle}
                  >
                    <Calendar
                      mode="single"
                      selected={dateObj}
                      onSelect={(date) => {
                        setTaskDate(date ? format(date, "yyyy-MM-dd") : null);
                        if (date) {
                          setShowDatePicker(false);
                        }
                      }}
                      className="pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>

                <TimePickerField
                  value={scheduledTime}
                  onChange={setScheduledTime}
                  label="Start time"
                  placeholder="Start time"
                  ariaLabel="Custom quest time"
                  variant="quest-soft"
                  tone={difficulty}
                  stepMinutes={30}
                  seedValueOnOpen={() => getNextTimeForStep(30)}
                  endTimeHint={endTime}
                  className={isDesktopPanel ? "" : "flex-1"}
                  triggerProps={{
                    "data-tour": "add-quest-time-chip",
                  }}
                  panelProps={{
                    "data-tour": "add-quest-time-panel",
                  }}
                  inputProps={{
                    "data-tour": "add-quest-time-input",
                    onBlur: handleTimeInputBlur,
                  }}
                  getSlotButtonProps={(slot) => ({
                    "data-tour": "add-quest-time-slot",
                    "data-time-slot": slot,
                    onClick: () => emitTimeSelected(slot),
                  })}
                />

                <TimePickerField
                  label={endTimeLabel}
                  value={endTime}
                  onChange={handleEndTimeChange}
                  placeholder="End time"
                  ariaLabel="Custom quest end time"
                  variant="quest-soft"
                  tone={difficulty}
                  stepMinutes={30}
                  triggerProps={{ "aria-label": "End time", disabled: !scheduledTime }}
                />
              </div>

              <div className={cn(QUEST_FORM_STYLES.sectionCard, "space-y-2 px-4 py-3")}>
                <Label htmlFor="add-quest-location" className={cn("flex items-center gap-2 text-sm font-semibold", QUEST_FORM_STYLES.label)}>
                  <MapPin className="h-4 w-4 text-muted-foreground" />Location <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <QuestLocationAutocompleteInput id="add-quest-location" value={location || ""} onChange={setLocation}
                  className="h-11 border-white/10 bg-white/5" />
                <p className={QUEST_FORM_STYLES.helperText}>Choose an address as you type. Open it in Maps from your saved quest.</p>
              </div>

              {scheduledTime && (
                <><label className="flex items-center gap-3 py-3 text-sm"><input type="checkbox" checked={keepTimeFixed} onChange={e=>setKeepTimeFixed(e.target.checked)}/>Keep this time fixed — plan around this quest</label><AdvancedQuestOptions
                  scheduledTime={scheduledTime}
                  estimatedDuration={estimatedDuration}
                  recurrencePattern={recurrencePattern}
                  recurrenceDays={recurrenceDays}
                  recurrenceMonthDays={recurrenceMonthDays}
                  recurrenceCustomPeriod={recurrenceCustomPeriod}
                  reminderEnabled={reminderEnabled}
                  reminderMinutesBefore={reminderMinutesBefore}
                  reminderOffsetsMinutes={reminderOffsetsMinutes}
                  onScheduledTimeChange={setScheduledTime}
                  onEstimatedDurationChange={setEstimatedDuration}
                  onRecurrencePatternChange={setRecurrencePattern}
                  onRecurrenceDaysChange={setRecurrenceDays}
                  onRecurrenceMonthDaysChange={setRecurrenceMonthDays}
                  onRecurrenceCustomPeriodChange={setRecurrenceCustomPeriod}
                  onReminderEnabledChange={handleReminderEnabledChange}
                  onReminderMinutesBeforeChange={handleReminderMinutesBeforeChange}
                  onReminderOffsetsMinutesChange={applyReminderOffsets}
                  moreInformation={moreInformation}
                  onMoreInformationChange={setMoreInformation}
                  location={location}
                  onLocationChange={setLocation}
                  selectedDate={dateObj}
                  reminderDate={taskDate ? dateObj : null}
                  taskDifficulty={difficulty}
                  hideScheduledTime
                  hideDuration
                  hideMoreInformation
                  hideRecurrence
                  hideLocation
                  requireScheduledTimeForRecurrence
                  visualStyle="quest-soft"
                  portalClassName="quest-storybook"
                  portalStyle={resolvedCompanionFrostedThemeStyle}
                /></>
              )}

              <div className={cn(QUEST_FORM_STYLES.sectionCard, "overflow-hidden")}>
                {subtasks.map((st, idx) => (
                  <div key={idx} className={cn("group flex items-center gap-2 px-4 py-3", `border-b ${QUEST_FORM_STYLES.divider}`)}>
                    <Checkbox disabled className="h-4 w-4 border-border/60 opacity-60" />
                    <input
                      ref={(el) => { subtaskInputRefs.current[idx] = el; }}
                      value={st}
                      onChange={(e) => handleSubtaskChange(idx, e.target.value)}
                      onKeyDown={(e) => handleSubtaskKeyDown(idx, e)}
                      placeholder="Subtask"
                      className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    />
                    <button
                      onClick={() => handleDeleteSubtask(idx)}
                      className="rounded-full p-1 text-muted-foreground opacity-0 transition-all hover:bg-card/70 hover:text-foreground group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleAddSubtaskRow}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleAddSubtaskRow();
                    }
                  }}
                  className={cn("flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-card/70", `border-b ${QUEST_FORM_STYLES.divider}`)}
                >
                  <Checkbox disabled className="h-4 w-4 border-border/60 opacity-40" />
                  <span className="text-sm text-muted-foreground">Add Subtask</span>
                </div>

                <Textarea
                  value={moreInformation || ""}
                  onChange={(e) => setMoreInformation(e.target.value || null)}
                  placeholder="Add notes, meeting links or phone numbers..."
                  className="min-h-[72px] border-0 rounded-none bg-transparent resize-none px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0 sm:min-h-[88px] sm:py-4"
                  style={{ touchAction: "pan-y", WebkitTapHighlightColor: "transparent" }}
                  data-vaul-no-drag
                />
              </div>

              <div className="px-1">
                <><AdvancedQuestOptions
                  scheduledTime={scheduledTime}
                  estimatedDuration={estimatedDuration}
                  recurrencePattern={recurrencePattern}
                  recurrenceDays={recurrenceDays}
                  recurrenceMonthDays={recurrenceMonthDays}
                  recurrenceCustomPeriod={recurrenceCustomPeriod}
                  reminderEnabled={reminderEnabled}
                  reminderMinutesBefore={reminderMinutesBefore}
                  reminderOffsetsMinutes={reminderOffsetsMinutes}
                  onScheduledTimeChange={setScheduledTime}
                  onEstimatedDurationChange={setEstimatedDuration}
                  onRecurrencePatternChange={setRecurrencePattern}
                  onRecurrenceDaysChange={setRecurrenceDays}
                  onRecurrenceMonthDaysChange={setRecurrenceMonthDays}
                  onRecurrenceCustomPeriodChange={setRecurrenceCustomPeriod}
                  onReminderEnabledChange={handleReminderEnabledChange}
                  onReminderMinutesBeforeChange={handleReminderMinutesBeforeChange}
                  onReminderOffsetsMinutesChange={applyReminderOffsets}
                  moreInformation={moreInformation}
                  onMoreInformationChange={setMoreInformation}
                  location={location}
                  onLocationChange={setLocation}
                  selectedDate={dateObj}
                  reminderDate={taskDate ? dateObj : null}
                  taskDifficulty={difficulty}
                  hideScheduledTime
                  hideDuration
                  hideMoreInformation
                  hideReminder
                  hideLocation
                  requireScheduledTimeForRecurrence
                  visualStyle="quest-soft"
                  portalClassName="quest-storybook"
                  portalStyle={resolvedCompanionFrostedThemeStyle}
                /></>
              </div>

              <div className={cn(QUEST_FORM_STYLES.sectionCard, "space-y-3 px-4 py-4")}>
                <Label className={cn("text-sm font-semibold", QUEST_FORM_STYLES.label)}>Photo / Files</Label>
                <QuestAttachmentPicker
                  attachments={attachments}
                  onAttachmentsChange={setAttachments}
                  visualStyle="quest-soft"
                />
              </div>

              {canShowCalendarSendOption && <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={QUEST_FORM_STYLES.advancedTrigger}
                  >
                    <span className="flex items-center gap-2">
                      <Sliders className="w-4 h-4" />
                      Advanced Settings
                    </span>
                    <span className="text-xs">{showAdvanced ? "▲" : "▼"}</span>
                  </Button>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <div className="mt-3 space-y-4">
                    {canShowCalendarSendOption && (
                      <div
                        data-testid="add-quest-external-calendar-section"
                        className={cn(QUEST_FORM_STYLES.sectionCard, "space-y-3 p-4")}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 text-left">
                            <p className={cn("flex items-center gap-2 text-sm font-semibold", QUEST_FORM_STYLES.label)}>
                              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                              External Calendar
                            </p>
                            <p className={cn("mt-1", QUEST_FORM_STYLES.helperText)}>
                              {selectedCalendarSendTargetOption
                                ? `Send to ${selectedCalendarSendTargetOption.label} after create.`
                                : "Send to your external calendar after create."}
                            </p>
                          </div>
                          <Switch
                            checked={sendToCalendar}
                            onCheckedChange={setSendToCalendar}
                            aria-label="Send to external calendar after create"
                          />
                        </div>

                        {sendToCalendar && calendarSendTargetOptions.length > 1 && (
                          <div className="space-y-1.5">
                            <Label className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                              Destination
                            </Label>
                            <Select
                              value={selectedCalendarSendTarget ?? undefined}
                              onValueChange={(value) => {
                                if (isCalendarSendTarget(value)) {
                                  setCalendarSendTarget(value);
                                }
                              }}
                            >
                              <SelectTrigger className="h-10 rounded-2xl border-[hsl(var(--celestial-blue)_/_0.52)] bg-card/[0.88] text-xs">
                                <SelectValue placeholder="Choose destination" />
                              </SelectTrigger>
                              <SelectContent
                                className={QUEST_FORM_STYLES.popover}
                                style={resolvedCompanionFrostedThemeStyle}
                              >
                                {calendarSendTargetOptions.map((option) => (
                                  <SelectItem key={option.target} value={option.target}>
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {selectedCalendarSendTargetOption && (
                              <p className={cn("text-xs", QUEST_FORM_STYLES.helperText)}>
                                {selectedCalendarSendTargetOption.description}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>}
            </div>
          ) : (
            <QuestTemplateBrowser
              initialTab={templateBrowserInitialTab}
              personalTemplates={personalTemplates}
              onBack={() => setSheetView("editor")}
              onSelectTemplate={applyTemplatePrefill}
            />
          )}
        </div>

        {sheetView === "editor" && (
          <div
            className={cn(
              isDesktopPanel
                ? `flex-shrink-0 flex flex-col gap-3 px-5 pt-4 ${QUEST_FORM_STYLES.desktopPanelFooter} pb-5`
                : `flex-shrink-0 flex flex-col gap-2 px-5 pt-3 ${QUEST_FORM_STYLES.desktopPanelFooter} pb-[calc(0.75rem+env(safe-area-inset-bottom))]`,
            )}
          >
            {isDesktopPanel && (
              <div className={QUEST_FORM_STYLES.footerReview}>
                <p className="text-xs text-foreground">
                  {reviewTitle} · {reviewTimeLabel} · {reviewDateLabel}
                </p>
              </div>
            )}
            <Button
              onClick={handleSubmit}
              data-tour="add-quest-create-button"
              disabled={isAdding || !canSavePrimary}
              className={cn(
                isDesktopPanel ? "h-14" : "h-12",
                "w-full rounded-xl font-body text-[1.05rem] tracking-[0.01em] disabled:opacity-100",
                canSavePrimary ? colors.primaryButton : colors.primaryButtonDisabled,
                canSavePrimary && "quest-storybook-primary",
              )}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {isAdding ? "Adding..." : isInboxDraft ? "Save to Inbox" : "Add Quest"}
            </Button>
            {!isInboxDraft && <Button
              variant="outline"
              onClick={handleAddToInbox}
              disabled={isAdding || !canAddToInbox}
              className={cn(
                isDesktopPanel ? "h-12" : "h-11",
                "w-full rounded-xl border font-semibold disabled:opacity-45",
                QUEST_FORM_STYLES.secondaryButton,
              )}
            >
              <Inbox className="mr-2 h-4 w-4" />
              Add to Inbox instead
            </Button>}
            {isDesktopPanel && hasRecurrence && (
              <p className={cn("text-center", QUEST_FORM_STYLES.helperText)}>
                Recurring quests must stay scheduled with a time.
              </p>
            )}
            {isDesktopPanel && onCreateCampaign && (
              <button
                onClick={() => {
                  onOpenChange(false);
                  onCreateCampaign();
                }}
                className={cn("flex items-center justify-center gap-1.5 py-1 text-sm", QUEST_FORM_STYLES.footerLink)}
              >
                <Map className="w-3.5 h-3.5" />
                <span>Or create a Campaign</span>
                <span className={QUEST_FORM_STYLES.subtleBadge}>
                  Max 2 active
                </span>
              </button>
            )}
          </div>
        )}
      </SheetContent>
      <AlertDialog
        open={showDraftRestorePrompt}
        onOpenChange={(nextOpen) => {
          if (nextOpen) return;
          setShowDraftRestorePrompt(true);
        }}
      >
        <AlertDialogContent
          className={QUEST_FORM_STYLES.sectionCard}
          data-testid="add-quest-draft-restore-dialog"
          style={resolvedCompanionFrostedThemeStyle}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Restore saved quest draft?</AlertDialogTitle>
            <AlertDialogDescription>
              You have an unfinished quest draft saved on this device. Restore it, or discard it and start fresh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleDiscardQuestDraft}
            >
              Discard draft
            </Button>
            <Button
              type="button"
              onClick={handleRestoreQuestDraft}
            >
              Restore draft
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={showTemplateUpdatePrompt}
        onOpenChange={(nextOpen) => {
          if (isTemplatePromptBusy) return;
          setShowTemplateUpdatePrompt(nextOpen);
          if (!nextOpen) {
            setPendingSubmitIntent(null);
          }
        }}
      >
        <AlertDialogContent
          className={QUEST_FORM_STYLES.sectionCard}
          data-testid="add-quest-template-prompt-dialog"
          style={resolvedCompanionFrostedThemeStyle}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{templatePromptConfig?.title ?? "Save template changes?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {templatePromptConfig?.description ?? "Save this customized version for next time, or keep it as a one-off quest."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleContinueWithoutTemplateUpdate()}
              disabled={isTemplatePromptBusy}
            >
              Just this time
            </Button>
            <Button
              type="button"
              onClick={() => void handleSaveTemplateAndContinue()}
              disabled={isTemplatePromptBusy}
            >
              {templatePromptConfig?.actionLabel ?? "Save to My Templates"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
});
