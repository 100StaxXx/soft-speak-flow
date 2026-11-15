import { hasStartingPoint, startingPointQuestion } from "@/features/campaign-plan/practice";
import { DraftMilestones } from './DraftMilestones';
import { checkMilestone, milestoneRule, type DraftMilestoneRule } from '@/features/campaign-plan/milestoneProgression';
import { CampaignMilestoneSummary, CampaignReviewFields } from './CampaignReviewSections';
import {useCampaignScheduleReview} from '@/hooks/useCampaignScheduleReview';
import {campaignRitualDrafts} from '@/features/campaign-plan/scheduleReview';
import { useState, useCallback, useMemo, useEffect, useRef, type CSSProperties } from 'react';
import { PathfinderSurfaceContext, pathfinderSurface as plannerPathfinderTheme } from '@/components/companion/usePlannerSurface';
import { toast } from "@/components/ui/sonner";
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { ManualCampaignBuilder } from '@/features/epics/components/ManualCampaignBuilder';
import type { ManualCampaignDraft } from '@/features/epics/manualCampaign';
import '@/components/companion/celebration.css';
import './pathfinderMagic.css';
import { differenceInCalendarDays, isValid, parseISO, format, addDays } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

import {
  Wand2,
  ChevronRight,
  ChevronLeft,
  Check,
  Loader2,
  Target,
  Mic,
  Calendar,
  Zap,
  Flag,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEpicSuggestions, type EpicSuggestion, type ClarificationAnswers } from '@/hooks/useEpicSuggestions';
import { useEpicTemplates, EpicTemplate } from '@/hooks/useEpicTemplates';
import { useUserAIContext } from '@/hooks/useUserAIContext';
import { useEpics } from '@/hooks/useEpics';
import { useAIInteractionTracker } from '@/hooks/useAIInteractionTracker';
import { useHapticFeedback } from '@/hooks/useHapticFeedback';
import { useJourneySchedule, type JourneyRitual } from '@/hooks/useJourneySchedule';
import { useIntentClassifier } from '@/hooks/useIntentClassifier';
import { RitualEditor } from './RitualEditor';
import { CapacityWarningBanner } from '@/components/CapacityWarningBanner';
import { themeColors } from './StoryStep';
import { EpicClarificationFlow } from '@/features/tasks/components/EpicClarificationFlow';
import { DeadlinePicker } from '@/components/JourneyWizard/DeadlinePicker';
import { TimelineView } from '@/components/JourneyWizard/TimelineView';
import { AdjustmentInput } from '@/components/JourneyWizard/AdjustmentInput';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { VoiceInputFeedback } from '@/components/voice/VoiceInputFeedback';
import { useJourneysCompanionVisual } from '@/hooks/useJourneysCompanionVisual';
import { getCampaignCompletionXP } from '@/config/xpRewards';
import { hasReachedActiveCampaignLimit } from '@/features/epics/constants';
import type { StoryTypeSlug } from '@/types/narrativeTypes';
import type { ClarifyingQuestion } from '@/hooks/useIntentClassifier';
import { getDefaultMonthDaysForFrequency, getDefaultWeekdaysForFrequency } from '@/utils/habitSchedule';
import { CompanionImage, CompanionPortraitShell } from '@/components/CompanionImage';
import { shouldContainCompanionSceneImage } from '@/lib/companionImageFocal';
import { getCompanionFrostedThemeStyle } from '@/lib/companionFrostedTheme';
import {
  isValidCampaignMilestonePercent,
  normalizeCampaignMilestonePercentArray,
} from '@/utils/campaignMilestones';
import {
  clearCampaignBuilderDraftSnapshot,
  type CampaignBuilderDraftSnapshot,
  type CreationPopupRoute,
  writeCampaignBuilderDraftSnapshot,
} from '@/utils/creationPopupPersistence';



type WizardStep = 'goal' | 'timeline' | 'suggestions' | 'review';

interface PathfinderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateEpic: (data: {
    title: string;
    description?: string;
    target_days: number;
    preserveReviewedTimes?: boolean;
    habits: Array<{
      draftId?: string;
      title: string;
      description?: string;
      difficulty: string;
      frequency: string;
      custom_days: number[];
      custom_month_days?: number[];
      estimated_minutes?: number;
      preferred_time?: string | null;
    }>;
    milestones?: Array<{
      rule?: DraftMilestoneRule;
      title: string;
      description?: string;
      target_date: string;
      milestone_percent: number;
      is_postcard_milestone: boolean;
    }>;
    phases?: Array<{
      name: string;
      description: string;
      start_date: string;
      end_date: string;
      phase_order: number;
    }>;
    is_public?: boolean;
    story_type_slug?: StoryTypeSlug;
    theme_color?: string;
  }) => Promise<unknown> | void;
  isCreating: boolean;
  onManualCreated?: (title: string, tasks: { title: string }[]) => void;
  initialGoal?: string;
  initialTargetDays?: number;
  template?: EpicTemplate | null;
  showTemplatesFirst?: boolean;
  clarificationAnswers?: ClarificationAnswers;
  epicContext?: string;
  resumeDraft?: CampaignBuilderDraftSnapshot | null;
  resumeDraftKey?: string | null;
  persistenceRoute?: CreationPopupRoute;
  userId?: string | null;
  companionFrostedThemeStyle?: CSSProperties;
}

const parseDraftDeadline = (deadline: string | null): Date | undefined => {
  if (!deadline) return undefined;
  const parsed = parseISO(deadline.includes('T') ? deadline : `${deadline}T00:00:00`);
  return isValid(parsed) ? parsed : undefined;
};

const isCampaignBuilderDraftMeaningful = (
  snapshot: Omit<CampaignBuilderDraftSnapshot, "version" | "updatedAt">,
  initialGoal: string,
): boolean => (
  Boolean(snapshot.goalInput.trim())
  || Boolean(snapshot.deadline)
  || Boolean(snapshot.schedule)
  || snapshot.epicTitle.trim() !== initialGoal.trim()
  || Boolean(snapshot.epicWhy.trim())
  || snapshot.customHabits.length > 0
  || Boolean(snapshot.selectedTemplate)
  || snapshot.step !== "goal"
);

export function Pathfinder({
  open,
  onOpenChange,
  onCreateEpic,
  isCreating,
  onManualCreated,
  initialGoal = '',
  initialTargetDays,
  template,
  showTemplatesFirst: _showTemplatesFirst = false,
  clarificationAnswers,
  epicContext,
  resumeDraft = null,
  resumeDraftKey = null,
  persistenceRoute: _persistenceRoute = "/campaigns",
  userId = null,
  companionFrostedThemeStyle,
}: PathfinderProps) {
  // Creation is private; sharing is an explicit invitation action after saving.
  const privateCampaign = true;
  const scheduleReview = useCampaignScheduleReview(userId ?? "", open);
  const starterPlan = resumeDraft?.starterPlan === true;
  const hasAutoGeneratedRef = useRef(false);
  const createInFlightRef = useRef(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const clarificationPanelRef = useRef<HTMLDivElement>(null);
  const lastClarificationScrollKeyRef = useRef<string | null>(null);
  const lastAppliedResumeDraftKeyRef = useRef<string | null>(null);
  const skipTemplateApplyForResumeRef = useRef<{
    resumeDraftKey: string;
    template: EpicTemplate;
  } | null>(null);
  const [step, setStep] = useState<WizardStep>('goal');
  const [manualMode, setManualMode] = useState(false);
  const [manualDraft, setManualDraft] = useState<ManualCampaignDraft | null>(null);
  const [manualReview, setManualReview] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const manualSaveInFlightRef = useRef(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  const [goalInput, setGoalInput] = useState(initialGoal);
  const [deadline, setDeadline] = useState<Date | undefined>(undefined);
  
  // Timeline context state
  const [timelineContext, setTimelineContext] = useState('');
  
  const { preferences } = useUserAIContext();
  const { activeEpics } = useEpics({ enabled: open });
  const hasReachedCampaignLimit = hasReachedActiveCampaignLimit(activeEpics.length);
  const {
    companionLabel,
    imageUrl,
    focalX,
    focalY,
    element,
    usesPortraitShell,
    favoriteColor,
  } = useJourneysCompanionVisual();
  const resolvedCompanionFrostedThemeStyle = useMemo(
    () => companionFrostedThemeStyle ?? getCompanionFrostedThemeStyle(favoriteColor),
    [companionFrostedThemeStyle, favoriteColor],
  );
  const usesGeneratedSceneAvatar = shouldContainCompanionSceneImage(imageUrl);
  const { trackInteraction } = useAIInteractionTracker();
  const { schedule, isLoading: isScheduleLoading, generateSchedule, adjustSchedule, toggleMilestone, updateMilestoneDate, setMilestones, reset: resetSchedule, setRituals, hydrateSchedule, postcardCount, maxPostcards } = useJourneySchedule();
  const [originalRituals, setOriginalRituals] = useState<JourneyRitual[]>([]);
  
  // AI Clarification state
  const {
    classify,
    isClassifying,
    clarifyEpic,
    reset: resetClassification,
  } = useIntentClassifier({ useOrchestrator: false });
  const [showClarification, setShowClarification] = useState(false);
  const [clarificationQuestions, setClarificationQuestions] = useState<ClarifyingQuestion[]>([]);
  const [localClarificationAnswers, setLocalClarificationAnswers] = useState<Record<string, string | number>>({});
  const [localEpicContext, setLocalEpicContext] = useState<string | undefined>(undefined);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  
  const targetDays = useMemo(() => {
    if (deadline) {
      return Math.max(1, differenceInCalendarDays(deadline, new Date()));
    }
    if (initialTargetDays) return initialTargetDays;
    return preferences.epicDuration || 30;
  }, [deadline, initialTargetDays, preferences.epicDuration]);
  
  const [epicTitle, setEpicTitle] = useState('');
  const [epicWhy, setEpicWhy] = useState('');
  const [customHabits, setCustomHabits] = useState<EpicSuggestion[]>([]);
  const [storyType, setStoryType] = useState<StoryTypeSlug | null>(null);
  const [themeColor, setThemeColor] = useState(themeColors[0].id);
  const [selectedTemplate, setSelectedTemplate] = useState<EpicTemplate | null>(template || null);
  const { medium, success, light, tap } = useHapticFeedback();
  
  useEpicTemplates();
  const {
    suggestions,
    error,
    getSelectedSuggestions,
    reset: resetSuggestions,
  } = useEpicSuggestions();

  const [voiceError, setVoiceError] = useState('');
  const voice = useVoiceInput({
    onFinalResult: text => { setGoalInput(prev => (prev + ' ' + text).trim()); success(); },
    onError: setVoiceError,
    autoStopOnSilence: false,
  });
  const { isRecording, isAutoStopping, startRecording, stopRecording } = voice;
  useEffect(() => { if (!open) voice.cancelRecording?.(); }, [open, voice.cancelRecording]);

  useEffect(() => {
    if (!open) return;
    const sync = () => setViewport({ height: window.visualViewport?.height ?? window.innerHeight, top: window.visualViewport?.offsetTop ?? 0 });
    sync();
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [open]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    let cancelled = false;
    const dispatchOpened = () => {
      if (cancelled) return;
      window.dispatchEvent(new CustomEvent("campaign-builder-opened"));
    };

    // Defer so ancestor tutorial listeners finish registering during the same commit.
    window.queueMicrotask(dispatchOpened);

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !resumeDraft || !resumeDraftKey) return;
    if (lastAppliedResumeDraftKeyRef.current === resumeDraftKey) return;

    lastAppliedResumeDraftKeyRef.current = resumeDraftKey;
    skipTemplateApplyForResumeRef.current = resumeDraft.selectedTemplate
      ? { resumeDraftKey, template: resumeDraft.selectedTemplate }
      : null;
    setStep(resumeDraft.step);
    setManualMode(Boolean(resumeDraft.manualMode && resumeDraft.manualDraft));
    setManualDraft(resumeDraft.manualDraft ?? null);
    setGoalInput(resumeDraft.goalInput);
    setDeadline(parseDraftDeadline(resumeDraft.deadline));
    setTimelineContext(resumeDraft.timelineContext);
    setShowClarification(resumeDraft.showClarification);
    setClarificationQuestions(resumeDraft.clarificationQuestions);
    setLocalClarificationAnswers(resumeDraft.localClarificationAnswers);
    setLocalEpicContext(resumeDraft.localEpicContext ?? undefined);
    setEpicTitle(resumeDraft.epicTitle);
    setEpicWhy(resumeDraft.epicWhy);
    setCustomHabits(resumeDraft.customHabits);
    setOriginalRituals([...resumeDraft.originalRituals]);
    setStoryType(resumeDraft.storyType);
    setThemeColor(resumeDraft.themeColor);
    setSelectedTemplate(resumeDraft.selectedTemplate);
    hydrateSchedule(resumeDraft.schedule);
    hasAutoGeneratedRef.current = true;
  }, [hydrateSchedule, open, resumeDraft, resumeDraftKey]);

  // Apply template when selected
  useEffect(() => {
    if (!selectedTemplate || !open) return;

    const pendingResumeTemplateSkip = skipTemplateApplyForResumeRef.current;
    if (
      pendingResumeTemplateSkip
      && pendingResumeTemplateSkip.resumeDraftKey === resumeDraftKey
      && pendingResumeTemplateSkip.template === selectedTemplate
    ) {
      skipTemplateApplyForResumeRef.current = null;
      return;
    }

    setEpicTitle(selectedTemplate.name);
    // A template can suggest a plan, but the motivation belongs to the user.
    setDeadline(addDays(new Date(), selectedTemplate.target_days));
    setThemeColor(selectedTemplate.theme_color || themeColors[0].id);
    
    // Map frequency to valid database values
    const mapFrequency = (freq: string): 'daily' | '5x_week' | '3x_week' | 'monthly' | 'custom' => {
      if (freq === 'daily') return 'daily';
      if (freq === '5x_week') return '5x_week';
      if (freq === '3x_week') return '3x_week';
      if (freq === 'monthly') return 'monthly';
      if (freq === 'weekly') return '3x_week'; // Map weekly to 3x for backwards compat
      return 'custom';
    };

    const templateSuggestions: EpicSuggestion[] = selectedTemplate.habits.map((h, idx) => ({
      id: `template-${idx}`,
      type: 'habit' as const,
      title: h.title,
      description: '',
      difficulty: (h.difficulty || 'medium') as 'easy' | 'medium' | 'hard',
      frequency: mapFrequency(h.frequency || 'daily'),
      selected: true,
    }));
    setCustomHabits(templateSuggestions);
    // Template already has habits, go directly to timeline (will need to generate schedule)
    setStep('goal');
  }, [selectedTemplate, open, resumeDraftKey]);

  useEffect(() => {
    if (template && open) {
      setSelectedTemplate(template);
    }
  }, [template, open]);

  useEffect(() => {
    if (!open) {
      hasAutoGeneratedRef.current = false;
      setIsSubmittingCreate(false);
      lastClarificationScrollKeyRef.current = null;
      lastAppliedResumeDraftKeyRef.current = null;
      skipTemplateApplyForResumeRef.current = null;
    }
  }, [open]);

  // Scroll to top when step changes
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [step]);

  useEffect(() => {
    if (!showClarification || clarificationQuestions.length === 0) {
      lastClarificationScrollKeyRef.current = null;
      return;
    }

    const scrollContainer = scrollContainerRef.current;
    const clarificationPanel = clarificationPanelRef.current;
    if (!scrollContainer || !clarificationPanel) return;

    const scrollKey = clarificationQuestions
      .map((question) => `${question.id}:${question.question}`)
      .join('|');
    if (lastClarificationScrollKeyRef.current === scrollKey) return;

    lastClarificationScrollKeyRef.current = scrollKey;

    const frameId = window.requestAnimationFrame(() => {
      const containerRect = scrollContainer.getBoundingClientRect();
      const panelRect = clarificationPanel.getBoundingClientRect();
      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const targetTop = Math.max(
        0,
        scrollContainer.scrollTop + panelRect.top - containerRect.top - 16,
      );

      scrollContainer.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [clarificationQuestions, showClarification]);

  const selectedSuggestions = useMemo(() => getSelectedSuggestions(), [getSelectedSuggestions]);
  const selectedHabits = useMemo(
    () => {
      // Use schedule rituals if available, otherwise fall back to suggestions
      if (schedule?.rituals) {
        return schedule.rituals.map(r => {
          const ritual = r as typeof r & {
            custom_days?: number[];
            custom_month_days?: number[];
            custom_period?: 'week' | 'month';
            estimated_minutes?: number | null;
            preferred_time?: string | null;
          };

          return {
            id: ritual.id,
            title: ritual.title,
            description: ritual.description,
            type: 'habit' as const,
            difficulty: ritual.difficulty,
            frequency: ritual.frequency,
            customDays: ritual.customDays ?? ritual.custom_days,
            customMonthDays: ritual.customMonthDays ?? ritual.custom_month_days,
            customPeriod: ritual.customPeriod ?? ritual.custom_period,
            estimatedMinutes: ritual.estimatedMinutes ?? ritual.estimated_minutes ?? undefined,
            preferredTime: ritual.preferredTime ?? ritual.preferred_time ?? null,
            isSelected: true,
          };
        });
      }
      return [...selectedSuggestions.filter((s) => s.type === 'habit'), ...customHabits];
    },
    [schedule, selectedSuggestions, customHabits]
  );
  const selectedMilestones = useMemo(
    () => schedule?.milestones || selectedSuggestions.filter((s) => s.type === 'milestone'),
    [schedule, selectedSuggestions]
  );

  const calculateXP = useMemo(() => getCampaignCompletionXP(selectedMilestones.length), [selectedMilestones.length]);
  const currentCampaignBuilderDraftSnapshot = useMemo<Omit<CampaignBuilderDraftSnapshot, "version" | "updatedAt">>(() => ({
    sourceIdeaKey: resumeDraft?.sourceIdeaKey,
    privateCampaign,
    starterPlan,
    manualMode,
    manualDraft,
    step,
    goalInput,
    deadline: deadline ? format(deadline, 'yyyy-MM-dd') : null,
    timelineContext,
    epicTitle,
    epicWhy,
    storyType,
    themeColor,
    customHabits,
    selectedTemplate,
    schedule,
    originalRituals,
    localClarificationAnswers,
    localEpicContext: localEpicContext ?? null,
    showClarification,
    clarificationQuestions,
  }), [
    resumeDraft?.sourceIdeaKey,
    privateCampaign,
    starterPlan,
    manualMode,
    manualDraft,
    clarificationQuestions,
    customHabits,
    deadline,
    epicTitle,
    epicWhy,
    goalInput,
    localClarificationAnswers,
    localEpicContext,
    originalRituals,
    schedule,
    selectedTemplate,
    showClarification,
    step,
    storyType,
    themeColor,
    timelineContext,
  ]);

  useEffect(() => {
    if (
      !open
      || !userId
      || isClassifying
      || isScheduleLoading
      || isSubmittingCreate
      || manualSaving
      || showClarification
    ) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      if (isCampaignBuilderDraftMeaningful(currentCampaignBuilderDraftSnapshot, initialGoal)) {
        writeCampaignBuilderDraftSnapshot(userId, currentCampaignBuilderDraftSnapshot);
        return;
      }

      clearCampaignBuilderDraftSnapshot(userId);
    }, 400);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    currentCampaignBuilderDraftSnapshot,
    initialGoal,
    isClassifying,
    isScheduleLoading,
    isSubmittingCreate,
    manualSaving,
    open,
    showClarification,
    userId,
  ]);

  const handleGenerateTimeline = useCallback(async (
    answersOverride?: Record<string, string | number>,
    contextOverride?: string
  ) => {
    if (!goalInput.trim() || !deadline) return;
    tap();
    
    const deadlineStr = format(deadline, 'yyyy-MM-dd');
    // Use override if provided, then local state, then props
    const answersToUse = answersOverride 
      ?? (Object.keys(localClarificationAnswers).length > 0 ? localClarificationAnswers : clarificationAnswers);
    const contextToUse = contextOverride ?? localEpicContext ?? epicContext;
    
    const result = await generateSchedule({
      starterPlan,
      goal: goalInput,
      deadline: deadlineStr,
      clarificationAnswers: answersToUse,
      epicContext: contextToUse,
      timelineContext: timelineContext.trim() || undefined,
    });
    
    // Only proceed if generation was successful
    if (!result) {
      toast.error('Failed to build timeline', {
        description: 'Please try again or adjust your goal'
      });
      return;
    }
    
    // Store original rituals for reset functionality
    if (result.rituals) {
      setOriginalRituals([...result.rituals]);
    }
    
    // Auto-set story type and theme color from AI suggestions
    if (result.suggestedStoryType) {
      setStoryType(result.suggestedStoryType);
    }
    if (result.suggestedThemeColor) {
      setThemeColor(result.suggestedThemeColor);
    }
    
    if (!epicTitle) setEpicTitle(goalInput);
    setStep('timeline');
    success();
  }, [starterPlan, goalInput, deadline, clarificationAnswers, epicContext, localClarificationAnswers, localEpicContext, timelineContext, epicTitle, generateSchedule, tap, success]);

  const handleAdjustSchedule = useCallback(async (feedback: string) => {
    if (!schedule || !deadline) return;
    
    const result = await adjustSchedule({
      starterPlan,
      goal: goalInput,
      deadline: format(deadline, 'yyyy-MM-dd'),
      adjustmentRequest: feedback,
      previousSchedule: {
        phases: schedule.phases,
        milestones: schedule.milestones,
        rituals: schedule.rituals,
      },
    });
    
    if (result) {
      success();
      toast.success('Schedule updated!', {
        description: 'Review the updated pace, dates, and times before continuing.'
      });
    } else {
      light();
      toast.error('Failed to adjust schedule', {
        description: 'Your current plan is intact. If the change replaces a linked ritual, edit the ritual or milestone directly.'
      });
    }
  }, [starterPlan, schedule, deadline, goalInput, adjustSchedule, success, light]);

  const handleProceedToSuggestions = useCallback(() => {
    if (!schedule) return;
    setStep('suggestions');
    medium();
  }, [schedule, medium]);

  // After goal step, classify and potentially show clarification, then generate timeline
  const handleProceedToTimeline = useCallback(async () => {
    if (!goalInput.trim() || !deadline) return;
    tap();
    
    const question = startingPointQuestion(goalInput, timelineContext || localEpicContext || epicContext || "");
    if (question && !Object.keys(localClarificationAnswers).length && !Object.keys(clarificationAnswers ?? {}).length) {
      setClarificationQuestions([{id:"starting_point", question, type:"text", required:false}]);
      setShowClarification(true);
      return;
    }
    // Classify the goal to check if clarification is needed
    const classificationInput = timelineContext.trim()
      ? `${goalInput}

Current experience and availability already provided: ${timelineContext.trim()}
Ask only about important missing details; do not ask for information already supplied.`
      : goalInput;
    const result = await classify(classificationInput);
    
    // For epics, ALWAYS show clarification - use AI questions or fallback defaults
    if (result?.type === 'epic' && result.needsClarification !== false) {
      const questions = result.epicClarifyingQuestions ?? [];
      const unanswered = questions.filter(q => !hasStartingPoint(timelineContext) || !/experience|current.level|starting.point/i.test(q.id));
      if (!unanswered.length) { await handleGenerateTimeline(); return; }
      setClarificationQuestions(unanswered.slice(0,1));
      setShowClarification(true);
    } else {
      // Non-epic types proceed directly to timeline generation
      if (!epicTitle) setEpicTitle(goalInput);
      await handleGenerateTimeline();
    }
  }, [goalInput, deadline, epicTitle, timelineContext, localEpicContext, epicContext, localClarificationAnswers, clarificationAnswers, classify, tap, handleGenerateTimeline]);

  // Handle clarification submission
  const handleClarificationSubmit = useCallback(async (answers: Record<string, string | number>) => {
    setLocalClarificationAnswers(answers);
    setShowClarification(false);
    
    // Re-classify with answers to get refined epic details
    const result = await clarifyEpic(timelineContext.trim() ? `${goalInput}\n\nCurrent experience and availability: ${timelineContext.trim()}` : goalInput, answers);
    const contextFromClarify = result?.epicContext;
    if (contextFromClarify) {
      setLocalEpicContext(contextFromClarify);
    }
    
    if (!epicTitle) setEpicTitle(goalInput);
    // Pass answers directly to avoid race condition with async state updates
    await handleGenerateTimeline(answers, contextFromClarify);
  }, [goalInput, timelineContext, clarifyEpic, epicTitle, handleGenerateTimeline]);

  // Skip clarification - go directly to timeline generation
  const handleSkipClarification = useCallback(async () => {
    setShowClarification(false);
    if (!epicTitle) setEpicTitle(goalInput);
    await handleGenerateTimeline();
  }, [goalInput, epicTitle, handleGenerateTimeline]);

  const handleProceedToReview = useCallback(() => {
    // Story type is now auto-set, no need to check
    setStep('review');
    medium();
  }, [medium]);

  const handleCreateEpic = useCallback(async () => {
    if (selectedHabits.length === 0 || createInFlightRef.current || isSubmittingCreate || isCreating || hasReachedCampaignLimit || !epicTitle.trim() || !epicWhy.trim()) {
      console.warn('Cannot create campaign: required details missing or creation unavailable');
      return;
    }

    const habits = selectedHabits.map((h) => ({
      draftId: h.id,
      title: h.title,
      description: h.description,
      difficulty: h.difficulty,
      frequency: h.frequency || 'daily',
      custom_days: h.customDays || getDefaultWeekdaysForFrequency(h.frequency || 'daily'),
      custom_month_days: h.customMonthDays || getDefaultMonthDaysForFrequency(h.frequency || 'daily'),
      estimated_minutes: h.estimatedMinutes,
      preferred_time: h.preferredTime ?? null,
    }));

    const normalizedMilestonePercents = schedule?.milestones
      ? normalizeCampaignMilestonePercentArray(schedule.milestones.map((m) => m.milestonePercent))
      : [];

    if (schedule && deadline) {
      for (const m of schedule.milestones) {
        const issue = checkMilestone(m, schedule.rituals, format(new Date(), "yyyy-MM-dd"), format(deadline, "yyyy-MM-dd"));
        if (issue) { setCreateError(issue); return; }
      }
    }
    // Include milestones with dates from schedule
    const milestones = schedule?.milestones.map((m, index) => ({
      title: m.title.trim(),
      rule: milestoneRule(m),
      phase_name: m.phaseName,
      description: m.description,
      target_date: m.targetDate,
      milestone_percent: normalizedMilestonePercents[index],
      is_postcard_milestone: m.isPostcardMilestone,
    }));

    if (milestones?.some((milestone) => !isValidCampaignMilestonePercent(milestone.milestone_percent))) {
      toast.error('Campaign plan needs an update', {
        description: 'One of the generated milestones had an invalid percentage. Rebuild the plan and try again.',
      });
      return;
    }
    // Include phases from schedule
    const phases = schedule?.phases.map(p => ({
      name: p.name,
      description: p.description,
      start_date: p.startDate,
      end_date: p.endDate,
      phase_order: p.phaseOrder,
    }));

    if (phases?.some((phase) => !phase.start_date || !phase.end_date || !Number.isFinite(Number(phase.phase_order)))) {
      toast.error('Campaign plan needs dates', {
        description: 'One of the generated phases is missing dates. Rebuild the plan and try again.',
      });
      return;
    }

    createInFlightRef.current = true;
    setCreateError(null);
    setIsSubmittingCreate(true);

    try {
      const reviewedStartDate = format(new Date(), 'yyyy-MM-dd');
      const dates = campaignRitualDrafts(habits, reviewedStartDate, format(addDays(parseISO(reviewedStartDate), targetDays), 'yyyy-MM-dd'));
      const reviewed = await scheduleReview.review(dates);
      if (!reviewed) {
        setCreateError('Your campaign draft is still here. Go back to edit a ritual time, or choose Create Campaign to check again.');
        return;
      }
      if (format(new Date(), "yyyy-MM-dd") !== reviewedStartDate) {
        setCreateError("The day changed while reviewing. Please check the schedule again before saving.");
        return;
      }
      trackInteraction({
        interactionType: 'epic-creation',
        inputText: goalInput,
        aiResponse: {
          totalSuggestions: suggestions?.length || 0,
          selectedHabits: selectedHabits.length,
          targetDays,
          storyType,
          hasSchedule: !!schedule,
        },
        userAction: 'accepted',
        detectedIntent: 'epic',
      });
      const reviewedHabits = habits.map((habit,index) => {
        const item=reviewed.find(d=>d.id===`campaign-draft-${index}`);
        return item ? {...habit,preferred_time:item.scheduled_time ?? null} : habit;
      });
      const createdTitle = (epicTitle || goalInput).trim();

      await Promise.resolve(onCreateEpic({
        title: createdTitle,
        description: epicWhy.trim(),
        target_days: targetDays,
        habits: reviewedHabits,
        preserveReviewedTimes: true,
        milestones,
        phases,
        is_public: !privateCampaign,
        story_type_slug: storyType || undefined,
        theme_color: themeColor,
      }));

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("pathfinder-campaign-created", {
            detail: {
              title: createdTitle,
              habitCount: habits.length,
            },
          }),
        );
      }

      clearCampaignBuilderDraftSnapshot(userId);
      success();
    } catch (error) {
      setCreateError(error instanceof Error && error.name === 'CampaignScheduleReviewExpired' ? error.message : 'Could not create your campaign. Your plan is still here. Please try again.');
    } finally {
      createInFlightRef.current = false;
      setIsSubmittingCreate(false);
    }
  }, [deadline, scheduleReview, privateCampaign, selectedHabits, isSubmittingCreate, isCreating, hasReachedCampaignLimit, epicTitle, goalInput, epicWhy, targetDays, storyType, themeColor, schedule, onCreateEpic, success, trackInteraction, suggestions, userId]);

  const handleBack = useCallback(() => {
    light();
    // Updated flow: goal -> timeline -> suggestions -> review
    if (step === 'timeline') setStep('goal');
    else if (step === 'suggestions') setStep('timeline');
    else if (step === 'review') setStep('suggestions');
  }, [step, light]);

  const handleClose = useCallback(() => {
    if (createInFlightRef.current || manualSaveInFlightRef.current) return;
    setManualMode(false);
    setManualReview(false);
    setManualDraft(null);
    setCreateError(null);
    setStep('goal');
    setGoalInput(initialGoal);
    setDeadline(undefined);
    setTimelineContext('');
    setEpicTitle('');
    setEpicWhy('');
    setCustomHabits([]);
    setStoryType(null);
    setThemeColor(themeColors[0].id);
    setSelectedTemplate(null);
    setShowClarification(false);
    setClarificationQuestions([]);
    setLocalClarificationAnswers({});
    setLocalEpicContext(undefined);
    resetSuggestions();
    resetSchedule();
    resetClassification();
    clearCampaignBuilderDraftSnapshot(userId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("campaign-builder-closed"));
    }
    onOpenChange(false);
  }, [onOpenChange, resetSuggestions, resetSchedule, resetClassification, initialGoal, userId]);

  const handleManualSavingChange = useCallback((saving: boolean) => {
    manualSaveInFlightRef.current = saving;
    setManualSaving(saving);
  }, []);

  const handleManualCreated = useCallback((title: string, tasks: { title: string }[]) => {
    manualSaveInFlightRef.current = false;
    setManualSaving(false);
    handleClose();
    success();
    onManualCreated?.(title, tasks);
  }, [handleClose, onManualCreated, success]);

  const handleManualBack = useCallback((draft: ManualCampaignDraft) => {
    setGoalInput(draft.title);
    setDeadline(parseDraftDeadline(draft.endDate));
    setManualMode(false);
    setManualReview(false);
    setStep('goal');
    light();
  }, [light]);

  const handleManualStart = useCallback(() => {
    if (!userId || !goalInput.trim() || hasReachedCampaignLimit || isClassifying || isScheduleLoading) return;
    if (isRecording) stopRecording();
    setManualDraft(current => current ? { ...current, title: goalInput.trim(), endDate: deadline ? format(deadline, 'yyyy-MM-dd') : '' } : null);
    setManualMode(true);
    setManualReview(false);
    tap();
  }, [userId, goalInput, deadline, hasReachedCampaignLimit, isClassifying, isScheduleLoading, isRecording, stopRecording, tap]);

  const handleVoiceToggle = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
    tap();
  }, [isRecording, startRecording, stopRecording, tap]);

  const steps: WizardStep[] = ['goal', 'timeline', 'suggestions', 'review'];
  const currentStepIndex = steps.indexOf(step);
  const progressLabels = manualMode ? ['Goal', 'Tasks', 'Review'] : ['Goal', 'Plan', 'Rituals', 'Review'];
  const progressIndex = manualMode ? (manualReview ? 2 : 1) : currentStepIndex;
  const stepDescriptions: Record<WizardStep, string> = {
    goal: 'Set your goal and deadline',
    timeline: 'Review your personalized timeline',
    suggestions: 'Confirm your rituals and milestones',
    review: 'Review and create your campaign',
  };
  const headerAvatar = usesPortraitShell && !usesGeneratedSceneAvatar ? (
    <CompanionPortraitShell
      src={imageUrl}
      element={element}
      className="h-12 w-12 overflow-hidden rounded-full border border-white/[0.15] shadow-[0_18px_32px_-26px_rgba(0,0,0,0.95)]"
    >
      <CompanionImage
        src={imageUrl}
        alt={companionLabel}
        fit="portrait"
        element={element}
        focalX={focalX}
        focalY={focalY}
        className="rounded-full"
      />
    </CompanionPortraitShell>
  ) : (
    <div
      className={cn(
        "h-12 w-12 overflow-hidden rounded-full border border-white/[0.15] shadow-[0_18px_32px_-26px_rgba(0,0,0,0.95)]",
        usesGeneratedSceneAvatar ? "bg-black" : "bg-white/10",
      )}
    >
      <CompanionImage
        src={imageUrl}
        alt={companionLabel}
        fit={usesGeneratedSceneAvatar ? "contain" : "cover"}
        element={element}
        focalX={focalX}
        focalY={focalY}
        className="rounded-full"
      />
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
    <PathfinderSurfaceContext.Provider value={true}>
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] border-none bg-transparent p-0 shadow-none sm:max-w-2xl" hideCloseButton onOpenAutoFocus={event => event.preventDefault()} style={viewport ? { top: viewport.top + viewport.height / 2 } : undefined}>
        <div
          className={cn(plannerPathfinderTheme.shell, "mx-auto w-full")}
          data-tour="pathfinder-campaign-builder"
          data-testid="pathfinder-shell"
          style={resolvedCompanionFrostedThemeStyle}
        >
          <div className={plannerPathfinderTheme.shellGloss} />
          <div className={plannerPathfinderTheme.shellGlow} />
          <div className="pathfinder-enchantment" aria-hidden="true" data-testid="pathfinder-sparkles">
            <span>✦</span><span>✧</span><span>✦</span><span>✧</span>
          </div>

          <div className={cn(plannerPathfinderTheme.shellBody, "h-[min(86dvh,48rem)]")} style={viewport ? { height: Math.min(viewport.height * 0.9, viewport.height - 24, 768) } : undefined}>
            <div className={plannerPathfinderTheme.headerBar} data-testid="pathfinder-header">
              <div className="relative shrink-0">
                {headerAvatar}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[-18%] rounded-full bg-[radial-gradient(circle,hsl(var(--celestial-blue)_/_0.24),transparent_70%)] blur-lg"
                />
              </div>
              <DialogHeader className="min-w-0 flex-1 space-y-1 text-left">
                <DialogTitle className="celebration-title text-xl">Pathfinder</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  {manualMode ? (manualReview ? 'Review your tasks and times' : 'Schedule your own tasks') : stepDescriptions[step]}
                </DialogDescription>
              </DialogHeader>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className={cn("h-11 w-11 shrink-0", plannerPathfinderTheme.headerIconButton)}
                onClick={handleClose}
                aria-label="Close Pathfinder"
                disabled={isSubmittingCreate || isCreating || manualSaving}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {hasReachedCampaignLimit && (
              <div className="mt-3">
                <CapacityWarningBanner
                  isAtEpicLimit={hasReachedCampaignLimit}
                  isLoading={false}
                  className="rounded-[1.5rem] border-[3px] border-category-body/60 bg-category-body/15 px-4 py-3 text-category-body shadow-[0_8px_0_hsl(var(--category-body)_/_0.18)]"
                />
              </div>
            )}

            <div
              className="shrink-0 border-b border-white/10 px-5 py-3"
              data-testid="pathfinder-progress"
              role="list"
              aria-label="Plan progress"
            >
              <div className="flex items-center justify-center gap-2 sm:gap-3">
                {progressLabels.map((label, i) => {
                  const isComplete = progressIndex > i;
                  const isActive = progressIndex === i;

                  return (
                    <div key={label} className="flex items-center gap-1.5" role="listitem" aria-current={isActive ? 'step' : undefined} aria-label={`${i + 1}. ${label}`}>
                      <div
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors",
                          isActive
                            ? "pathfinder-step-active bg-amber-100 text-slate-900"
                            : isComplete
                              ? "bg-primary/15 text-foreground"
                              : "bg-white/5 text-muted-foreground",
                        )}
                      >
                        {isComplete ? <Check className="h-4 w-4" /> : i + 1}
                      </div>
                      <span className={cn('text-xs', isActive ? 'text-foreground' : 'text-muted-foreground')}>{label}</span>
                      {i < progressLabels.length - 1 && (
                        <div
                          className={cn(
                            "hidden h-px w-4 sm:block",
                            isComplete ? "bg-primary/50" : "bg-white/10",
                          )}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={plannerPathfinderTheme.contentWell}>
              {scheduleReview.conflictDialog ?? (manualMode && userId ? <ManualCampaignBuilder
                userId={userId} initialDraft={manualDraft} initialGoal={goalInput.trim()} initialDeadline={deadline ? format(deadline, 'yyyy-MM-dd') : ''}
                onDraftChange={setManualDraft} onBack={handleManualBack} onReviewChange={setManualReview}
                onSavingChange={handleManualSavingChange} onCreated={handleManualCreated}
              /> :
              <AnimatePresence mode="wait">
                {step === 'goal' && (
                  <motion.div
                    key="goal"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex h-full min-h-0 flex-col"
                  >
                    <div
                      ref={scrollContainerRef}
                      data-testid="pathfinder-goal-scroll-container"
                      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5"
                      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                    >
                      <div className="space-y-4 py-4 text-foreground">
                        <div className={cn(plannerPathfinderTheme.raisedPanel, "space-y-3 p-4")}>
                          <Label htmlFor="goal-input" className="text-sm font-medium text-foreground">
                            What's your goal?
                          </Label>
                          <div className="relative">
                            <Textarea
                              id="goal-input"
                              placeholder="e.g., Pass the bar exam, Run a marathon, Learn Spanish"
                              value={goalInput}
                              disabled={isRecording}
                              onChange={(e) => setGoalInput(e.target.value)}
                              rows={3}
                              className={cn(plannerPathfinderTheme.textField, "min-h-[100px] pr-14 text-base")}
                            />
                            <Button
                              size="icon"
                              variant={isRecording ? 'default' : 'ghost'}
                              className={cn(
                                "absolute right-2 top-2 h-11 w-11 rounded-full bg-white/5 text-muted-foreground hover:bg-white/10",
                                isRecording && "animate-pulse bg-destructive/20 text-destructive",
                              )}
                              onClick={() => { setVoiceError(''); handleVoiceToggle(); }}
                              disabled={isAutoStopping || voice.state === 'stopping'}
                              aria-label={isRecording ? "Stop voice input" : "Start voice input"}
                            >
                              <Mic className="w-4 h-4" />
                            </Button>
                          </div>
                          <VoiceInputFeedback {...voice} onStop={stopRecording} onCancel={voice.cancelRecording}/>
                          {voiceError && <p role="alert" className="text-sm text-destructive">{voiceError}</p>}
                        </div>

                        <div className={cn(plannerPathfinderTheme.mutedPanel, "space-y-3 p-4")}>
                          <Label htmlFor="context-input" className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                            List current experience
                            <span className="text-sm font-normal text-muted-foreground">(optional)</span>
                          </Label>
                          <Textarea
                            id="context-input"
                            placeholder="e.g., Already know basics, studying for 2 weeks, starting from scratch"
                            value={timelineContext}
                            onChange={(e) => setTimelineContext(e.target.value)}
                            rows={2}
                            className={cn(plannerPathfinderTheme.textField, "min-h-[80px] text-base")}
                          />
                        </div>

                        <div className={cn(plannerPathfinderTheme.raisedPanel, "space-y-3 p-4")}>
                          <Label className="flex items-center gap-2 text-sm font-medium text-foreground">
                            <Calendar className="w-4 h-4 text-celestial-blue" />
                            When do you need to achieve this?
                          </Label>
                          <DeadlinePicker
                            value={deadline}
                            onChange={setDeadline}
                            companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}
                          />
                        </div>

                        <AnimatePresence>
                          {showClarification && clarificationQuestions.length > 0 && (
                            <div ref={clarificationPanelRef} data-testid="pathfinder-clarification-panel">
                              <EpicClarificationFlow
                                goal={goalInput}
                                questions={clarificationQuestions}
                                onSubmit={handleClarificationSubmit}
                                onSkip={handleSkipClarification}
                                isLoading={isClassifying}
                                variant="planner"
                              />
                            </div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    {!showClarification && (
                      <div
                        className={cn(plannerPathfinderTheme.footerBar, "space-y-3")}
                        data-testid="pathfinder-footer"
                        data-tutorial-avoid="true"
                      >
                        <Button
                          onClick={handleProceedToTimeline}
                          disabled={!goalInput.trim() || !deadline || isClassifying || isScheduleLoading || isRecording}
                          className={cn(plannerPathfinderTheme.primaryButton, "h-12 w-full text-base")}
                          size="lg"
                          data-tour="pathfinder-primary-action"
                          data-tour-shape="rounded-rect"
                        >
                          {isClassifying ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Analyzing your goal...
                            </>
                          ) : isScheduleLoading ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Building your plan...
                            </>
                          ) : (
                            <>
                              <Wand2 className="mr-2 h-5 w-5" />
                              Build My Plan
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleManualStart}
                          disabled={!userId || !goalInput.trim() || hasReachedCampaignLimit || isClassifying || isScheduleLoading || isRecording}
                          className={cn(plannerPathfinderTheme.outlineButton, 'h-11 w-full')}
                        >
                          <Calendar className="mr-2 h-4 w-4" />
                          Schedule My Own Tasks
                        </Button>
                        {error ? (
                          <p className="text-center text-sm text-category-body">{error}</p>
                        ) : null}
                      </div>
                    )}
                  </motion.div>
                )}

                {step === 'timeline' && schedule && deadline && (
                  <motion.div
                    key="timeline"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex h-full min-h-0 flex-col"
                  >
                    <div
                      ref={scrollContainerRef}
                      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5"
                      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                    >
                      <div className="space-y-4 py-4 text-foreground">
                        <TimelineView
                          feasibilityAssessment={schedule.feasibilityAssessment}
                          phases={schedule.phases}
                          milestones={schedule.milestones}
                          rituals={schedule.rituals}
                          weeklyHoursEstimate={schedule.weeklyHoursEstimate}
                          executionModel={schedule.executionModel}
                          deadline={format(deadline!, 'yyyy-MM-dd')}
                          onMilestoneToggle={toggleMilestone}
                          onMilestoneDateChange={updateMilestoneDate}
                          postcardCount={postcardCount}
                          maxPostcards={maxPostcards}
                          companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}
                        />
                        <details><summary className="min-h-11 cursor-pointer py-3">Edit milestone targets</summary>
                          <DraftMilestones milestones={schedule.milestones} rituals={schedule.rituals} start={format(new Date(),"yyyy-MM-dd")} end={format(deadline!,"yyyy-MM-dd")} onChange={setMilestones}/>
                        </details>
                        <AdjustmentInput onSubmit={handleAdjustSchedule} isLoading={isScheduleLoading} />
                      </div>
                    </div>

                    <div
                      className={cn(plannerPathfinderTheme.footerBar, "space-y-3")}
                      data-testid="pathfinder-footer"
                      data-tutorial-avoid="true"
                    >
                      <Button
                        onClick={handleProceedToSuggestions}
                        disabled={isScheduleLoading}
                        className={cn(plannerPathfinderTheme.primaryButton, "w-full")}
                        data-tour="pathfinder-primary-action"
                        data-tour-shape="rounded-rect"
                      >
                        Continue with this plan
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        onClick={handleBack}
                        className={cn(plannerPathfinderTheme.outlineButton, "w-full")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Back
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === 'suggestions' && (
                  <motion.div
                    key="suggestions"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex h-full min-h-0 flex-col"
                  >
                    <div
                      ref={scrollContainerRef}
                      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5"
                      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                    >
                      <div className="space-y-4 py-4 text-foreground">
                        {schedule?.rituals && (
                          <RitualEditor
                            rituals={schedule.rituals}
                            originalRituals={originalRituals}
                            onRitualsChange={setRituals}
                            companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}
                          />
                        )}

                        {schedule && deadline ? <DraftMilestones milestones={schedule.milestones} rituals={schedule.rituals} start={format(new Date(), 'yyyy-MM-dd')} end={format(deadline, 'yyyy-MM-dd')} onChange={setMilestones}/> : <CampaignMilestoneSummary milestones={selectedMilestones}/>}

                        <p className="text-sm text-muted-foreground">Your completed quests and campaign progress can inspire your Episodes in Storybook.</p>
                      </div>
                    </div>

                    <div
                      className={cn(plannerPathfinderTheme.footerBar, "space-y-3")}
                      data-testid="pathfinder-footer"
                      data-tutorial-avoid="true"
                    >
                      <Button
                        onClick={handleProceedToReview}
                        className={cn(plannerPathfinderTheme.primaryButton, "w-full")}
                        data-tour="pathfinder-primary-action"
                        data-tour-shape="rounded-rect"
                      >
                        Continue to Review
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        onClick={handleBack}
                        className={cn(plannerPathfinderTheme.outlineButton, "w-full")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Back to Timeline
                      </Button>
                    </div>
                  </motion.div>
                )}

                {step === 'review' && (
                  <motion.div
                    key="review"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex h-full min-h-0 flex-col"
                  >
                    <div
                      ref={scrollContainerRef}
                      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5"
                      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                    >
                      <div className="space-y-4 py-4 text-foreground">
                        {schedule && deadline ? <DraftMilestones milestones={schedule.milestones} rituals={schedule.rituals} start={format(new Date(), 'yyyy-MM-dd')} end={format(deadline, 'yyyy-MM-dd')} onChange={setMilestones}/> : <CampaignMilestoneSummary milestones={selectedMilestones}/>}
                        <CampaignReviewFields title={epicTitle} why={epicWhy} privateCampaign={privateCampaign} onTitleChange={setEpicTitle} onWhyChange={setEpicWhy}/>

                        <div className={cn(plannerPathfinderTheme.successCard, "p-4")}>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <Zap className="h-5 w-5 text-epic-nature" />
                              <span className="font-medium">Completion Bonus</span>
                            </div>
                            <span className="text-xl font-bold">+{calculateXP} XP</span>
                          </div>
                          <p className="mt-1 text-xs text-epic-nature/85">
                            {targetDays} days • {selectedHabits.length} rituals • {selectedMilestones.length} milestones. Earned when all milestones are complete.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className={cn(plannerPathfinderTheme.footerBar, "space-y-3")}
                      data-testid="pathfinder-footer"
                      data-tutorial-avoid="true"
                    >
                      {createError && <p role="alert" className="text-sm text-destructive">{createError}</p>}
                      <Button
                        onClick={handleCreateEpic}
                        disabled={hasReachedCampaignLimit || isCreating || isSubmittingCreate || selectedHabits.length === 0 || epicTitle.trim().length === 0 || epicWhy.trim().length === 0}
                        className={cn(plannerPathfinderTheme.primaryButton, "w-full")}
                        data-tour="pathfinder-primary-action"
                        data-tour-shape="rounded-rect"
                      >
                        {isCreating || isSubmittingCreate ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Creating...
                          </>
                        ) : (
                          <>
                            <Target className="mr-2 h-4 w-4" />
                            Create Campaign
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={handleBack}
                        disabled={isCreating || isSubmittingCreate}
                        className={cn(plannerPathfinderTheme.outlineButton, "w-full")}
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Back
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>)}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </PathfinderSurfaceContext.Provider>
    </MotionConfig>
  );
}
