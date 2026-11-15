import { COMPANION_HATCH_WAIT_MESSAGE, COMPANION_EVOLUTION_WAIT_MESSAGE } from "@/lib/companionPreparationCopy";
import { CompanionEggPedestal, eggPedestalPlacement } from '@/components/companion/CompanionEggPedestal';
import {CompanionGrowthPaths} from '@/features/storybook/CompanionGrowthPaths';
import { Card, outerShellCardClassName } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PawPrint, Sparkles } from "lucide-react";
import { useCompanion } from "@/hooks/useCompanion";
import { useCompanionCinemaStatus } from "@/hooks/useCompanionCinemaStatus";
import { useCompanionEvolutionAvailability } from "@/hooks/useCompanionEvolutionAvailability";
import { useReferrals } from "@/hooks/useReferrals";
import { useCompanionHealth } from "@/hooks/useCompanionHealth";
import { useCompanionExpressionState } from "@/hooks/useCompanionExpressionState";
import { useCompanionVisualState } from "@/hooks/useCompanionVisualState";
import { useEpicRewards } from "@/hooks/useEpicRewards";
import { usePostOnboardingMentorGuidance } from "@/hooks/usePostOnboardingMentorGuidance";
import { useEvolution } from "@/contexts/EvolutionContext";
import { CompanionSkeleton } from "@/components/CompanionSkeleton";
import { AttributeTooltip } from "@/components/AttributeTooltip";
import { CompanionBadge } from "@/components/CompanionBadge";
import { CompanionBondBadge } from "@/components/companion/CompanionBondBadge";
import { useCompanionEvolutionPreference } from "@/hooks/useCompanionEvolutionPreference";
import { EvolveButton } from "@/components/companion/EvolveButton";
import { EvolutionPathBadge } from "@/components/companion/EvolutionPathBadge";
import { CompanionInteractionBubble } from "@/components/companion/CompanionInteractionBubble";
import { CompanionWellbeing } from "@/components/companion/CompanionWellbeing";
import { CompanionIdleVideos } from "@/components/companion/CompanionIdleVideos";
import { CompanionMotionSurface } from "@/components/companion/motion/CompanionMotionSurface";
import { CelebrationHabitatAtmosphere, CelebrationHabitatBackdrop } from "@/components/companion/CelebrationHabitatMotion";
import { CompanionAttributes } from "@/components/CompanionAttributes";
import { CompanionImage } from "@/components/CompanionImage";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { AnimatePresence } from "framer-motion";
import { cn, formatDisplayLabel } from "@/lib/utils";
import { deriveCompanionPalette } from "@/lib/companionPalette";
import { deriveCompanionDisplayState } from "@/lib/companionDisplayState";
import { getStoredCompanionCustomName, resolveCompanionName } from "@/lib/companionName";
import { getCompanionHabitatVideoPath, getHabitatVideoPortrait } from "@/shared/companionHabitatVideo";
import { CompanionHabitatVideo } from "@/components/companion/CompanionHabitatVideo";
import { CompanionForegroundVideo } from "@/components/companion/CompanionForegroundVideo";
import { getCompanionForegroundClip } from "@/shared/companionForegroundVideo";
import { useCompanionAnimationPackageState } from "@/hooks/useCompanionAnimationPackage";
import {
  resolveCompanionExpressiveAssetUrl,
  resolveCompanionVisualAssetUrl,
} from "@/lib/companionAssetResolver";
import { getCompanionEggLabel } from "@/config/companionCatalog";
import {
  getCompanionEggImageAssetKey,
  isCompanionEggImageSource,
  isCompanionPresetImageSource,
  shouldContainCompanionSceneImage,
} from "@/lib/companionImageFocal";
import {
  hasCompanionStoredVisual,
  isAiGeneratedCompanion,
  isPresetEggCompanion,
} from "@/lib/companionPredicates";
import {
  COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT,
  type CompanionEvolutionRevealRequestedDetail,
} from "@/lib/companionEvolutionEvents";
import { useMotionProfile } from "@/hooks/useMotionProfile";
import { useCompanionMotionSafe } from "@/contexts/CompanionMotionContext";
import { useMainTabVisibility } from "@/contexts/MainTabVisibilityContext";
import { useCompanionInteractions } from "@/hooks/useCompanionInteractions";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  memo,
  useRef,
  useCallback,
  lazy,
  Suspense,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  type SyntheticEvent as ReactSyntheticEvent,
  type CSSProperties,
} from "react";
import {
  MAX_COMPANION_STAGE,
  type CompanionElementId,
  type CompanionStoryTone,
} from "@/config/companionCatalog";
import type { CompanionLayoutMode } from "@/hooks/useCompanionLayoutMode";
import {
  getNextProgressionLevelXp,
  getNextUnclaimedVisualStageBoundaryLevel,
  getNextVisualStageBoundaryLevel,
  getProgressPercentToNextLevel,
  getProgressionLevelLabel,
  getVisualStageDisplay,
  getVisualStageLabelForLevel,
  resolveProgressionLevelFromXp,
} from "@/config/progression";

const LazyCompanionStatAnalysisSurface = lazy(() =>
  import("@/components/CompanionStatAnalysisSurface").then(module => ({ default: module.CompanionStatAnalysisSurface })),
);

const LazyWelcomeBackModal = lazy(() =>
  import("@/components/WelcomeBackModal").then((module) => ({
    default: module.WelcomeBackModal,
  })),
);

const LazyCompanionPersonalization = lazy(() =>
  import("@/components/CompanionPersonalization").then((module) => ({
    default: module.CompanionPersonalization,
  })),
);

interface CompanionDisplayProps {
  layoutMode?: CompanionLayoutMode;
  isVisible?: boolean;
}

const LONG_PRESS_DURATION_MS = 800;
const MOVE_CANCEL_THRESHOLD_PX = 12;
const COMPANION_PLACEHOLDER = "/placeholder-companion.svg";
const DEFAULT_GENERATED_SCENE_ASPECT_RATIO = 3 / 2;


// Convert hex color to color name (moved outside component for performance)
const getColorName = (hexColor: string): string => {
  const colorMap: Record<string, string> = {
    '#FF0000': 'Red', '#FF4500': 'Orange Red', '#FF6347': 'Tomato',
    '#FFA500': 'Orange', '#FFD700': 'Gold', '#FFFF00': 'Yellow',
    '#00FF00': 'Lime', '#00FA9A': 'Spring Green', '#008000': 'Green',
    '#00FFFF': 'Cyan', '#00CED1': 'Turquoise', '#4169E1': 'Royal Blue',
    '#0000FF': 'Blue', '#000080': 'Navy', '#4B0082': 'Indigo',
    '#9370DB': 'Purple', '#8B008B': 'Dark Magenta', '#FF00FF': 'Magenta',
    '#FF1493': 'Deep Pink', '#FF69B4': 'Hot Pink', '#FFC0CB': 'Pink',
    '#FFFFFF': 'White', '#C0C0C0': 'Silver', '#808080': 'Gray',
    '#000000': 'Black', '#A52A2A': 'Brown', '#D2691E': 'Chocolate',
  };

  // Direct match
  const upperHex = hexColor.toUpperCase();
  if (colorMap[upperHex]) return colorMap[upperHex];

  // Convert hex to RGB for color detection
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  // Determine dominant color channel
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  
  // Grayscale
  if (max - min < 30) {
    if (max > 200) return 'White';
    if (max > 150) return 'Light Gray';
    if (max > 100) return 'Gray';
    if (max > 50) return 'Dark Gray';
    return 'Black';
  }

  // Color detection
  if (r === max) {
    if (g > b) return g > 150 ? 'Yellow' : 'Orange';
    return r > 150 ? 'Red' : 'Dark Red';
  } else if (g === max) {
    if (r > b) return 'Yellow Green';
    return g > 150 ? 'Green' : 'Dark Green';
  } else {
    if (r > g) return b > 150 ? 'Purple' : 'Dark Purple';
    return b > 150 ? 'Blue' : 'Dark Blue';
  }
};

export const CompanionDisplay = memo(({
  layoutMode = "mobile",
  isVisible = true,
}: CompanionDisplayProps) => {
  const [statsAnalysisOpen, setStatsAnalysisOpen] = useState(false);
  const [growthChoiceOpen,setGrowthChoiceOpen]=useState(false),[growthChoiceSaving,setGrowthChoiceSaving]=useState(false);
  const {
    companion,
    nextEvolutionXP,
    progressToNext,
    isLoading,
    canEvolve,
    triggerManualEvolution,
    isEvolutionBusy,
    hatchCompanion,
  } = useCompanion();
  const { unlockedSkins } = useReferrals();
  const { health, needsWelcomeBack } = useCompanionHealth();
  const { equippedRewards } = useEpicRewards();
  const { isPreHatchCompanionStep } = usePostOnboardingMentorGuidance();
  const { pendingEvolutionReveal } = useEvolution();
  
  // Use care-based visual state (includes care signals to avoid duplicate hook calls)
  const { 
    cssStyles: careStyles, 
    evolutionPath, 
  } = useCompanionVisualState();
  const expressionState = useCompanionExpressionState();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [foregroundPresented, setForegroundPresented] = useState(false);
  const [portraitSourceAspectRatio, setPortraitSourceAspectRatio] = useState<number | null>(null);
  const [imageKey, setImageKey] = useState(0); // Force image reload
  const [fallbackToDefaultPortrait, setFallbackToDefaultPortrait] = useState(false);
  const [failedHabitatPortrait, setFailedHabitatPortrait] = useState<string | null>(null);
  const [showWelcomeBack, setShowWelcomeBack] = useState(false);
  const [welcomeBackDismissed, setWelcomeBackDismissed] = useState(false);
  const [creatureName, setCreatureName] = useState<string | null>(null);
  const [hatchDialogOpen, setHatchDialogOpen] = useState(false);
  const isDesktop = layoutMode === "desktop";
  const { profile, signals } = useMotionProfile();
  const { isTabActive } = useMainTabVisibility();
  const { activeEvent } = useCompanionMotionSafe();
  const prefersReducedMotion = profile === "reduced" || signals.prefersReducedMotion;
  const [portraitInView, setPortraitInView] = useState(true);
  const portraitObserver = useRef<IntersectionObserver | null>(null);
  const observePortrait = useCallback((node: HTMLDivElement | null) => {
    portraitObserver.current?.disconnect();
    portraitObserver.current = null;
    if (!node || typeof IntersectionObserver === "undefined") return;
    portraitObserver.current = new IntersectionObserver(([entry]) => {
      setPortraitInView(entry.isIntersecting);
    }, { threshold: 0.01 });
    portraitObserver.current.observe(node);
  }, []);
  useEffect(() => () => portraitObserver.current?.disconnect(), []);
  
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const touchStartPoint = useRef<{ x: number; y: number } | null>(null);
  const latestPressPoint = useRef<{ x: number; y: number } | null>(null);
  const pressStartedAt = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const previousImageUrl = useRef<string | null>(null);
  const portraitImageRef = useRef<HTMLImageElement>(null);
  const wasVisible = useRef(isVisible);
  const matchingPendingEvolutionReveal = useMemo(
    () => (
      companion &&
      pendingEvolutionReveal?.companionId === companion.id &&
      pendingEvolutionReveal.newStage === companion.current_stage
        ? pendingEvolutionReveal
        : null
    ),
    [companion, pendingEvolutionReveal],
  );
  const {
    displayCompanion,
    displayNextEvolutionXP,
    displayProgressToNext,
    displayCanEvolve,
    isPreHatchDisplay,
    isPendingRevealDisplay,
  } = useMemo(
    () =>
      deriveCompanionDisplayState({
        companion,
        nextEvolutionXP,
        progressToNext,
        canEvolve,
        forcePreHatchDisplay: isPreHatchCompanionStep,
        pendingEvolutionReveal: matchingPendingEvolutionReveal,
      }),
    [
      canEvolve,
      companion,
      isPreHatchCompanionStep,
      matchingPendingEvolutionReveal,
      nextEvolutionXP,
      progressToNext,
    ],
  );
  const sceneMotionActive = isVisible && isTabActive && portraitInView && imageLoaded && !imageError
    && !signals.isBackgrounded && !signals.isLowPowerMode && !prefersReducedMotion
    && Boolean(displayCompanion && displayCompanion.current_stage > 0);
  // The habitat is independent of portrait loading or a failed egg image.
  const eggMotionActive = isVisible && isTabActive && portraitInView
    && !signals.isBackgrounded && !signals.isLowPowerMode && !prefersReducedMotion
    && displayCompanion?.current_stage === 0;
  const companionInteractions = useCompanionInteractions({
    companionId: displayCompanion?.id,
    currentStage: displayCompanion?.current_stage ?? 0,
    prefersReducedMotion,
    active: sceneMotionActive,
  });
  const displayRequiresHatchSelection = Boolean(
    displayCompanion
    && displayCompanion.current_stage === 0
    && !isPresetEggCompanion(displayCompanion)
    && !isAiGeneratedCompanion(displayCompanion)
    && !hasCompanionStoredVisual(displayCompanion),
  );


  const { deferred: evolutionDeferred, setDeferred: setEvolutionDeferred } = useCompanionEvolutionPreference(companion?.user_id, companion?.id);
  const hideEvolutionOffer = evolutionDeferred && !isPendingRevealDisplay && (displayCompanion?.current_stage ?? 0) > 0;

  const evolutionAvailability = useCompanionEvolutionAvailability({
    userId: companion?.user_id,
    companionId: companion?.id,
    claimedStage: companion?.current_stage,
    enabled: Boolean(
      companion && displayCanEvolve && !isPendingRevealDisplay
      && !displayRequiresHatchSelection && !hideEvolutionOffer,
    ),
  });
  const isEvolutionUnavailable = evolutionAvailability.status !== "available";
  const cinemaStatus = useCompanionCinemaStatus(companion?.user_id,companion?.id,
    matchingPendingEvolutionReveal?.newStage ?? getNextVisualStageBoundaryLevel(companion?.current_stage ?? 0),
    isVisible && !signals.isBackgrounded && (displayCanEvolve || isPendingRevealDisplay || isEvolutionBusy));
  const cinemaStopped = cinemaStatus.data === 'failed' || cinemaStatus.data === 'cancelled';



  const getPressPoint = useCallback((
    event: ReactMouseEvent<HTMLButtonElement> | ReactTouchEvent<HTMLButtonElement>,
  ) => {
    if ("touches" in event) {
      const touch = event.touches[0] ?? event.changedTouches[0];
      return touch ? { x: touch.clientX, y: touch.clientY } : null;
    }

    return { x: event.clientX, y: event.clientY };
  }, []);

  const handlePressStart = useCallback((
    event: ReactMouseEvent<HTMLButtonElement> | ReactTouchEvent<HTMLButtonElement>,
  ) => {
    if (!displayCompanion) return;

    const point = getPressPoint(event);
    touchStartPoint.current = point;
    latestPressPoint.current = point;
    pressStartedAt.current = Date.now();
    longPressTriggered.current = false;

    longPressTimer.current = setTimeout(() => {
      longPressTimer.current = null;
      longPressTriggered.current = true;
      companionInteractions.interact("hold");
    }, LONG_PRESS_DURATION_MS);
  }, [companionInteractions, displayCompanion, getPressPoint]);

  const handlePressEnd = useCallback((
    event: ReactMouseEvent<HTMLButtonElement> | ReactTouchEvent<HTMLButtonElement>,
  ) => {
    const point = getPressPoint(event) ?? latestPressPoint.current;
    const start = touchStartPoint.current;
    const didLongPress = longPressTriggered.current;

    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }

    if (!didLongPress && start && point) {
      const deltaX = point.x - start.x;
      const deltaY = point.y - start.y;
      const horizontalDistance = Math.abs(deltaX);
      const verticalDistance = Math.abs(deltaY);
      const distance = Math.hypot(deltaX, deltaY);
      const elapsed = pressStartedAt.current === null ? 0 : Date.now() - pressStartedAt.current;
      const isTouchGesture = "changedTouches" in event;
      const isIntentionalPet = distance >= 24
        && elapsed <= 1_500
        && (!isTouchGesture || horizontalDistance >= verticalDistance);

      if (isIntentionalPet) {
        companionInteractions.interact("pet");
      } else if (distance < MOVE_CANCEL_THRESHOLD_PX) {
        companionInteractions.interact("tap");
      }
    }

    touchStartPoint.current = null;
    latestPressPoint.current = null;
    pressStartedAt.current = null;
    longPressTriggered.current = false;
  }, [companionInteractions, getPressPoint]);

  const handlePressCancel = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    touchStartPoint.current = null;
    latestPressPoint.current = null;
    pressStartedAt.current = null;
    longPressTriggered.current = false;
  }, []);

  const handlePressMove = useCallback((event: ReactTouchEvent<HTMLButtonElement>) => {
    if (!touchStartPoint.current) return;

    const touch = event.touches[0];
    if (!touch) return;

    latestPressPoint.current = { x: touch.clientX, y: touch.clientY };

    const deltaX = Math.abs(touch.clientX - touchStartPoint.current.x);
    const deltaY = Math.abs(touch.clientY - touchStartPoint.current.y);

    if (
      longPressTimer.current
      && (deltaX > MOVE_CANCEL_THRESHOLD_PX || deltaY > MOVE_CANCEL_THRESHOLD_PX)
    ) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handleMouseMove = useCallback((event: ReactMouseEvent<HTMLButtonElement>) => {
    if (!touchStartPoint.current) return;
    latestPressPoint.current = { x: event.clientX, y: event.clientY };

    const deltaX = Math.abs(event.clientX - touchStartPoint.current.x);
    const deltaY = Math.abs(event.clientY - touchStartPoint.current.y);
    if (
      longPressTimer.current
      && (deltaX > MOVE_CANCEL_THRESHOLD_PX || deltaY > MOVE_CANCEL_THRESHOLD_PX)
    ) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  // Get equipped skin and calculate styles
  const equippedSkin = useMemo(() => {
    return unlockedSkins?.find(us => us.is_equipped)?.companion_skins;
  }, [unlockedSkins]);

  // Parse skin CSS effects
  const skinStyles = useMemo(() => {
    if (!equippedSkin?.css_effect) return {};
    
    try {
      const effects = equippedSkin.css_effect as Record<string, any>;

      // Apply different effects based on skin type with validation
      if (equippedSkin.skin_type === 'aura' && 
          effects.glowColor && 
          typeof effects.glowColor === 'string') {
        return {
          boxShadow: `0 0 30px ${effects.glowColor}, 0 0 60px ${effects.glowColor}`,
          filter: `drop-shadow(0 0 20px ${effects.glowColor})`
        };
      } else if (equippedSkin.skin_type === 'frame' && 
                 effects.borderColor && 
                 typeof effects.borderColor === 'string') {
        return {
          border: `${effects.borderWidth || '3px'} solid ${effects.borderColor}`,
          boxShadow: effects.shimmer ? `0 0 20px ${effects.borderColor}` : undefined
        };
      }
    } catch (error) {
      console.error("Failed to parse skin effects:", error);
      return {};
    }

    return {};
  }, [equippedSkin]);

  // Parse equipped epic reward cosmetics
  const equippedCosmeticStyles = useMemo(() => {
    const styles: React.CSSProperties = {};
    
    // Apply equipped frame
    if (equippedRewards.frame?.epic_rewards?.css_effect) {
      const frameEffect = equippedRewards.frame.epic_rewards.css_effect as Record<string, any>;
      if (frameEffect.borderColor) {
        styles.borderColor = frameEffect.borderColor;
        styles.borderWidth = frameEffect.borderWidth || '4px';
        styles.borderStyle = 'solid';
      }
    }
    
    // Apply equipped effect (glow)
    if (equippedRewards.effect?.epic_rewards?.css_effect) {
      const effectData = equippedRewards.effect.epic_rewards.css_effect as Record<string, any>;
      if (effectData.glowColor) {
        styles.boxShadow = `0 0 30px ${effectData.glowColor}, 0 0 60px ${effectData.glowColor}`;
      }
    }
    
    return styles;
  }, [equippedRewards]);

  // Get equipped background gradient
  const equippedBackgroundStyle = useMemo(() => {
    if (equippedRewards.background?.epic_rewards?.css_effect) {
      const bgEffect = equippedRewards.background.epic_rewards.css_effect as Record<string, any>;
      return bgEffect.gradient || null;
    }
    return null;
  }, [equippedRewards]);

  useEffect(() => {
    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
      }
    };
  }, []);

  // Show welcome back modal if user has been inactive
  useEffect(() => {
    if (needsWelcomeBack && !welcomeBackDismissed && companion) {
      setShowWelcomeBack(true);
    }
  }, [needsWelcomeBack, welcomeBackDismissed, companion]);

  const normalDisplayImageUrl = useMemo(() => {
    if (!displayCompanion) return null;

    return resolveCompanionVisualAssetUrl(displayCompanion, "normal");
  }, [displayCompanion]);

  const expressiveImageUrl = useMemo(() => {
    if (!displayCompanion) return null;

    return resolveCompanionExpressiveAssetUrl(displayCompanion, {
      mood: expressionState.mood,
      variant: expressionState.variant,
    });
  }, [
    displayCompanion,
    expressionState.mood,
    expressionState.variant,
  ]);

  const displayImageUrl = fallbackToDefaultPortrait || !expressiveImageUrl
    ? normalDisplayImageUrl
    : expressiveImageUrl;

  const usesEggPedestal = displayCompanion?.current_stage === 0;
  const { clip: remoteForegroundClip, isResolving: resolvingAnimationPackage } = useCompanionAnimationPackageState(displayCompanion,
    isVisible && !signals.isBackgrounded);
  const bundledForegroundClip = getCompanionForegroundClip(displayCompanion?.current_image_url, displayCompanion?.current_stage);
  // Choose one scene before showing it. Otherwise cached opaque movies can win
  // the first paint and then jump to a different habitat when the alpha pack arrives.
  const waitingForAnimationChoice = !usesEggPedestal && !bundledForegroundClip && resolvingAnimationPackage;
  const mediaMotionActive = sceneMotionActive && !waitingForAnimationChoice;
  const localHabitatPortrait = displayCompanion ? getHabitatVideoPortrait(displayCompanion, displayImageUrl) : null;
  const habitatPortrait = remoteForegroundClip?.poster ?? bundledForegroundClip?.poster ?? localHabitatPortrait;
  const usesHabitatVideo = Boolean(!usesEggPedestal
    && habitatPortrait && habitatPortrait !== failedHabitatPortrait);
  const habitatVideoSrc = !usesEggPedestal
    && (usesHabitatVideo || isCompanionPresetImageSource(displayImageUrl))
    ? getCompanionHabitatVideoPath(displayCompanion?.core_element, displayCompanion?.current_stage)
    : null;
  const effectiveImageUrl = (usesHabitatVideo ? habitatPortrait : displayImageUrl) || COMPANION_PLACEHOLDER;
  const usesPresetPortraitShell = isCompanionPresetImageSource(effectiveImageUrl);
  const usesEggPortraitShell = isCompanionEggImageSource(effectiveImageUrl);
  const usesSceneEggPortraitShell =
    getCompanionEggImageAssetKey(effectiveImageUrl)?.startsWith("companion-eggs/v2/") ?? false;
  const usesGeneratedSceneShell = shouldContainCompanionSceneImage(effectiveImageUrl);
  const portraitImageFit = usesEggPedestal || usesHabitatVideo || usesGeneratedSceneShell
    ? "contain"
    : (usesPresetPortraitShell || (usesEggPortraitShell && !usesSceneEggPortraitShell))
      ? "portrait"
      : "cover";
  // Media dimensions must not resize the visible stage on load. Contain-fit
  // preserves all of the artwork inside one landscape frame, including when a
  // remote foreground package becomes available. Bundled Frostwing is unchanged.
  const usesStableGeneratedFrame = (!localHabitatPortrait || localHabitatPortrait === displayImageUrl) && (
    usesGeneratedSceneShell || shouldContainCompanionSceneImage(displayImageUrl)
  );
  const portraitFrameStyle: CSSProperties | undefined = usesEggPedestal
    ? { aspectRatio: "4 / 3" }
    : usesStableGeneratedFrame
    ? { aspectRatio: `${DEFAULT_GENERATED_SCENE_ASPECT_RATIO}` }
    : undefined;
  const portraitFrameSizeClass = usesEggPedestal || usesStableGeneratedFrame
    ? "w-full max-w-full"
    : usesHabitatVideo
      ? (isDesktop ? "h-72 w-full" : "h-64 w-full")
      : isDesktop ? "h-72 w-72" : "h-64 w-64";
  const portraitSceneContentClassName = cn(
    "flex items-center justify-center",
    !usesEggPedestal && usesEggPortraitShell && !usesSceneEggPortraitShell && "p-2.5 sm:p-3",
  );
  const effectiveImageFocal = useMemo(() => {
    if (!displayCompanion) return { x: null, y: null };

    return {
      x: health.imageFocalX ?? displayCompanion.current_image_focal_x ?? null,
      y: health.imageFocalY ?? displayCompanion.current_image_focal_y ?? null,
    };
  }, [
    displayCompanion,
    health.imageFocalX,
    health.imageFocalY,
  ]);

  // Cached images can finish before a load event reaches React. Check the actual
  // element before paint and on re-entry so ready artwork never stays hidden.
  useLayoutEffect(() => {
    if (previousImageUrl.current !== effectiveImageUrl) {
      previousImageUrl.current = effectiveImageUrl;
      setImageLoaded(false);
      setImageError(false);
      setPortraitSourceAspectRatio(null);
    }
    const image = portraitImageRef.current;
    if (image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0) {
      setImageLoaded(true);
      setImageError(false);
      setPortraitSourceAspectRatio(image.naturalWidth / image.naturalHeight);
    }
  }, [effectiveImageUrl, imageKey, isLoading, isVisible, isTabActive]);


  useEffect(() => {
    const becameVisible = isVisible && !wasVisible.current;
    wasVisible.current = isVisible;

    if (!becameVisible || !imageError) return;

    setImageLoaded(false);
    setImageError(false);
    setImageKey((prev) => prev + 1);
  }, [isVisible, imageError]);

  const handlePortraitImageLoad = useCallback((event: ReactSyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    setPortraitSourceAspectRatio(
      naturalWidth > 0 && naturalHeight > 0 ? naturalWidth / naturalHeight : null,
    );
    setImageLoaded(true);
    setImageError(false);
  }, []);

  useEffect(() => {
    setFallbackToDefaultPortrait(false);
  }, [expressiveImageUrl]);

  const companionPalette = useMemo(
    () =>
      deriveCompanionPalette({
        coreElement: displayCompanion?.core_element,
        favoriteColor: displayCompanion?.favorite_color,
        stage: displayCompanion?.current_stage,
        companionId: displayCompanion?.id,
      }),
    [
      displayCompanion?.core_element,
      displayCompanion?.favorite_color,
      displayCompanion?.current_stage,
      displayCompanion?.id,
    ],
  );

  const companionMotionEvent = useMemo(() => {
    if (!activeEvent) return null;
    if (activeEvent.type === "evolution_start" || activeEvent.type === "evolution_reveal") {
      return null;
    }
    return activeEvent;
  }, [activeEvent]);

  // Resolve a consistent display name through shared name resolver
  useEffect(() => {
    let cancelled = false;
    const fetchCreatureName = async () => {
      if (!displayCompanion) return;

      if (isPendingRevealDisplay) {
        setCreatureName(
          getStoredCompanionCustomName(displayCompanion)
          ?? (displayCompanion.current_stage === 0
            ? getCompanionEggLabel(displayCompanion.core_element)
            : "Companion"),
        );
        return;
      }

      if (displayCompanion.current_stage === 0) {
        setCreatureName(
          getStoredCompanionCustomName(displayCompanion)
          ?? getCompanionEggLabel(displayCompanion.core_element),
        );
        return;
      }

      const resolvedName = await resolveCompanionName({
        companion: displayCompanion,
        fallback: "companion",
      });

      if (!cancelled) {
        setCreatureName(resolvedName);
      }
    };

    void fetchCreatureName();

    return () => {
      cancelled = true;
    };
  }, [
    displayCompanion?.id,
    displayCompanion?.companion_name,
    displayCompanion?.current_stage,
    displayCompanion?.cached_creature_name,
    displayCompanion?.spirit_animal,
    displayCompanion?.core_element,
    isPendingRevealDisplay,
  ]);

  if (isLoading) return <CompanionSkeleton />;
  if (!companion || !displayCompanion) return null;

  const visualStageLabel = getVisualStageLabelForLevel(displayCompanion.current_stage);
  const earnedLevel = isPreHatchDisplay
    ? displayCompanion.current_stage
    : resolveProgressionLevelFromXp(displayCompanion.current_xp, displayCompanion);
  const evolutionReadinessLevel = isPreHatchDisplay
    ? resolveProgressionLevelFromXp(displayCompanion.current_xp, displayCompanion)
    : earnedLevel;
  const currentLevelLabel = getProgressionLevelLabel(earnedLevel);
  const colorName = getColorName(displayCompanion.favorite_color);
  const nextProgressLevel = Math.min(earnedLevel + 1, MAX_COMPANION_STAGE);
  const nextLevelLabel = getProgressionLevelLabel(nextProgressLevel);
  const safeNextEvolutionXP =
    displayNextEvolutionXP
    ?? getNextProgressionLevelXp(earnedLevel, displayCompanion)
    ?? displayCompanion.current_xp;
  const levelProgressToNext = getProgressPercentToNextLevel(earnedLevel, displayCompanion.current_xp, displayCompanion);
  const displayedProgressValue = displayCanEvolve ? 100 : levelProgressToNext;
  const isMaxStage = earnedLevel >= MAX_COMPANION_STAGE;
  const isStageZeroEgg = displayCompanion.current_stage === 0;
  // Real articulated frames only. Never substitute whole-image stretching for an action.
  const foregroundClip = usesHabitatVideo
    ? remoteForegroundClip ?? bundledForegroundClip : null;
  const readyVisualBoundaryLevel = getNextUnclaimedVisualStageBoundaryLevel(
    displayCompanion.current_stage,
    evolutionReadinessLevel,
  );
  const readyVisualStageDisplay = readyVisualBoundaryLevel === null
    ? null
    : getVisualStageDisplay(readyVisualBoundaryLevel);
  const readyEvolutionCopy = readyVisualBoundaryLevel === null
    ? null
    : readyVisualBoundaryLevel === 1
      ? "Ready to hatch"
      : `New form ready: ${readyVisualStageDisplay}`;
  const nextVisualStageBoundaryLevel = getNextVisualStageBoundaryLevel(displayCompanion.current_stage);
  const nextVisualStageLabel = nextVisualStageBoundaryLevel === null
    ? null
    : getVisualStageLabelForLevel(nextVisualStageBoundaryLevel);
  const customDisplayName = getStoredCompanionCustomName(displayCompanion);
  const displayedCreatureName = creatureName
    || customDisplayName
    || (isStageZeroEgg ? getCompanionEggLabel(displayCompanion.core_element) : "Companion");
  const isPendingRevealReady = matchingPendingEvolutionReveal?.status === "ready";
  const isPendingRevealPreparing = isPendingRevealDisplay && !isPendingRevealReady;

  const handleEvolvePress = (confirmed=false) => {
    if (matchingPendingEvolutionReveal?.status === "ready") {
      window.dispatchEvent(
        new CustomEvent<CompanionEvolutionRevealRequestedDetail>(
          COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT,
          {
            detail: {
              companionId: matchingPendingEvolutionReveal.companionId,
              stage: matchingPendingEvolutionReveal.newStage,
            },
          },
        ),
      );
      return;
    }

    if (isPendingRevealDisplay) {
      return;
    }

    if (displayRequiresHatchSelection) {
      setHatchDialogOpen(true);
      return;
    }

    if (!displayCanEvolve || isEvolutionUnavailable || isEvolutionBusy) return;
    if(!isStageZeroEgg&&!confirmed){setGrowthChoiceOpen(true);return;}
    setGrowthChoiceOpen(false);
    triggerManualEvolution(
      isStageZeroEgg
        ? {
          hatchAnimationSnapshot: {
            previousImageUrl: effectiveImageUrl,
            element: displayCompanion.core_element ?? null,
          },
        }
        : undefined,
    );
  };

  const handleHatchSelection = async (data: {
    presetId: string | null;
    favoriteColor: string;
    spiritAnimal: string;
    coreElement: string;
    storyTone: string;
    companionName?: string | null;
  }) => {
    if (!data.presetId) return;
    setHatchDialogOpen(false);
    await hatchCompanion.mutateAsync({ presetId: data.presetId, companionName: data.companionName });
  };

  return (
    <>
      <Card
        data-testid="companion-outer-shell"
        className={cn(
          "relative overflow-hidden border transition-colors duration-500",
          outerShellCardClassName,
        )}
        style={{ borderColor: companionPalette.chipBorder }}
      >
        {/* Equipped background or default nebula gradients */}
        {equippedBackgroundStyle ? (
          <div 
            className="absolute inset-0 opacity-[0.08] transition-opacity duration-500" 
            style={{ background: equippedBackgroundStyle }}
          />
        ) : (
          <>
            <div
              data-testid="companion-shell-gradient-overlay"
              className={`absolute inset-0 opacity-[0.08] ${!prefersReducedMotion ? "animate-nebula-shift" : ""}`}
              style={{
                background: `linear-gradient(135deg, ${companionPalette.cardGradientA}, ${companionPalette.cardGradientB})`,
              }}
            />
            <div
              data-testid="companion-shell-radial-top"
              className="absolute inset-0 opacity-[0.04]"
              style={{
                background: `radial-gradient(circle at top right, ${companionPalette.glow}, transparent 52%)`,
              }}
            />
            <div
              data-testid="companion-shell-radial-bottom"
              className="absolute inset-0 opacity-[0.04]"
              style={{
                background: `radial-gradient(circle at bottom left, ${companionPalette.badgeBorder}, transparent 56%)`,
              }}
            />
          </>
        )}
        
        <div className={cn("relative space-y-6", isDesktop ? "p-7" : "p-6")}>
          {/* Stage badge */}
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <div className="flex items-center">
                <h2
                  data-testid="companion-visual-stage"
                  className={`text-3xl font-heading font-black bg-clip-text text-transparent ${!prefersReducedMotion ? 'animate-gradient' : ''}`}
                  style={{
                    backgroundImage: `linear-gradient(90deg, ${companionPalette.accentText}, ${companionPalette.badgeText}, ${companionPalette.accentText})`,
                  }}
                >
                  {visualStageLabel}
                </h2>
                <AttributeTooltip title="Progression" description="Your companion's current visual stage." />
              </div>
              <p className="text-sm text-muted-foreground font-medium">
                {isMaxStage
                  ? "Maximum level reached"
                  : hideEvolutionOffer
                    ? `${displayCompanion.current_xp} XP · Growing in your current form`
                  : displayCanEvolve && readyEvolutionCopy
                    ? isEvolutionUnavailable ? "New form earned · waiting for evolution availability" : readyEvolutionCopy
                    : nextVisualStageBoundaryLevel === null || !nextVisualStageLabel
                      ? `Final form • ${visualStageLabel}`
                      : `Next form at Level ${nextVisualStageBoundaryLevel} • ${nextVisualStageLabel}`}
              </p>
            </div>
            <div
              className={`h-14 w-14 rounded-full flex items-center justify-center ${!prefersReducedMotion ? 'animate-pulse' : ''}`}
              style={{
                background: companionPalette.badgeBg,
                boxShadow: `0 0 26px ${companionPalette.glow}`,
                border: `1px solid ${companionPalette.badgeBorder}`,
              }}
              aria-hidden="true"
            >
              <PawPrint fill="currentColor" className="h-7 w-7 -rotate-45" style={{ color: companionPalette.accentText }} />
            </div>
          </div>

          {/* Companion Name - Centered */}
          <p
            className={cn(
              "text-center font-semibold tracking-wide -mt-1",
              isDesktop ? "text-3xl" : "text-2xl",
            )}
            style={{ color: companionPalette.accentText }}
          >
            {displayedCreatureName}
          </p>

          {/* Companion Image */}
          <div
            className="flex flex-col items-center justify-center py-2 relative group"
          >
            <div className={cn(
              "relative select-none rounded-2xl",
              (usesEggPedestal || usesHabitatVideo || usesGeneratedSceneShell) && "w-[calc(100%+2rem)] max-w-md",
            )}>
              {!imageError ? (
                <button
                  type="button"
                  className="absolute inset-0 z-20 cursor-pointer touch-pan-y rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                  aria-label="Interact with your companion. Tap for a reaction, swipe to pet, or press and hold for a quiet moment."
                  onMouseDown={handlePressStart}
                  onMouseUp={handlePressEnd}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={handlePressCancel}
                  onTouchStart={handlePressStart}
                  onTouchMove={handlePressMove}
                  onTouchEnd={handlePressEnd}
                  onTouchCancel={handlePressCancel}
                  onClick={(event) => {
                    if (event.detail === 0) {
                      companionInteractions.interact("keyboard");
                    }
                  }}
                >
                  <span className="sr-only">
                    Interact with {displayedCreatureName}, your {visualStageLabel} companion.
                  </span>
                </button>
              ) : null}
              <div
                className={cn(
                  "relative overflow-hidden rounded-2xl",
                  portraitFrameSizeClass,
                )}
                style={portraitFrameStyle}
                data-testid="companion-image-shell"
                ref={observePortrait}
                data-companion-idle-motion={usesHabitatVideo ? "layered" : "video"}
                data-companion-frame-mode={usesEggPedestal ? "egg-pedestal" : usesHabitatVideo ? "habitat-landscape" : usesGeneratedSceneShell ? "generated-scene" : "square"}
                data-companion-expression-mood={expressionState.mood}
                data-companion-expression-variant={expressionState.variant}
                data-companion-expression-reason={expressionState.reason}
                data-companion-behavior={companionInteractions.activeBehaviorId ?? "idle"}
              >
                <div className="absolute inset-0" style={{ visibility: waitingForAnimationChoice || (usesStableGeneratedFrame && !imageLoaded) ? "hidden" : "visible" }}>
                {usesEggPedestal ? <CompanionEggPedestal active={eggMotionActive}/> : habitatVideoSrc ? (
                  <CompanionHabitatVideo element={displayCompanion.core_element} stage={displayCompanion.current_stage}
                    src={habitatVideoSrc} active={mediaMotionActive} />
                ) : !usesGeneratedSceneShell ? (
                  <CelebrationHabitatBackdrop element={displayCompanion.core_element} stage={displayCompanion.current_stage}
                    active={mediaMotionActive} />
                ) : null}
                </div>
                <CompanionMotionSurface
                  showEffects={false}
                  variant="companion"
                  stage={displayCompanion.current_stage}
                  element={displayCompanion.core_element}
                  event={companionMotionEvent}
                  primaryColor={companionPalette.accentText}
                  secondaryColor={companionPalette.badgeText}
                  className="absolute inset-0 h-full w-full rounded-2xl"
                  contentClassName="flex items-center justify-center"
                >
                  <>
                    {(!imageLoaded || waitingForAnimationChoice) && !imageError && (
                      <div
                        className="relative h-full w-full rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 animate-pulse flex items-center justify-center"
                        role="status"
                        aria-live="polite"
                        aria-label="Loading companion image"
                      >
                        <Sparkles className="h-12 w-12 text-primary/50 animate-spin" aria-hidden="true" />
                        <span className="sr-only">Loading companion image</span>
                      </div>
                    )}
                    {imageError && (
                      <div
                        className="relative h-full w-full rounded-2xl bg-gradient-to-br from-destructive/20 to-destructive/10 flex items-center justify-center border-2 border-destructive/30"
                        role="alert"
                        aria-live="assertive"
                      >
                        <div className="text-center p-4">
                          <p className="text-sm text-muted-foreground mb-2" id="image-error-message">Image unavailable</p>
                          <button
                            onClick={() => {
                              setImageError(false);
                              setImageLoaded(false);
                              setImageKey(prev => prev + 1); // Force image reload with new key
                            }}
                            className="text-xs text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded px-2 py-1"
                            aria-label="Retry loading companion image"
                            aria-describedby="image-error-message"
                          >
                            Try again
                          </button>
                        </div>
                      </div>
                    )}
                    <div
                      data-testid="companion-primary-image-frame"
                      className={cn(
                        "relative h-full w-full overflow-hidden rounded-2xl",
                        imageLoaded && !waitingForAnimationChoice ? "opacity-100" : "opacity-0 absolute inset-0",
                      )}
                    >
                      <div
                        data-testid="companion-animal-motion"
                        className={cn(
                          "h-full w-full origin-bottom",
                          portraitSceneContentClassName,
                        )}
                        style={{ ...(usesEggPedestal ? eggPedestalPlacement(displayCompanion.core_element, effectiveImageUrl) : {}), opacity: foregroundClip && foregroundPresented ? 0 : 1 }}
                      >
                        <CompanionImage
                          ref={portraitImageRef}
                          key={imageKey}
                          src={effectiveImageUrl}
                          alt={`${visualStageLabel} companion at level ${earnedLevel}`}
                          fit={portraitImageFit}
                          element={displayCompanion.core_element}
                          focalX={effectiveImageFocal.x}
                          focalY={effectiveImageFocal.y}
                          sourceAspectRatio={portraitSourceAspectRatio}
                          className="relative h-full w-full rounded-2xl"
                          style={{ ...skinStyles, ...careStyles, ...equippedCosmeticStyles }}
                          onLoad={handlePortraitImageLoad}
                          onError={() => {
                            setPortraitSourceAspectRatio(null);
                            if (usesHabitatVideo && habitatPortrait) {
                              setFailedHabitatPortrait(habitatPortrait);
                              setImageKey((prev) => prev + 1);
                              return;
                            }
                            if (!fallbackToDefaultPortrait && expressiveImageUrl) {
                              setFallbackToDefaultPortrait(true);
                              setImageKey((prev) => prev + 1);
                              return;
                            }
                            setImageError(true);
                            setImageLoaded(false);
                          }}
                          loading={isVisible && isTabActive ? "eager" : "lazy"}
                          fetchPriority={isVisible && isTabActive ? "high" : "auto"}
                          decoding="async"
                          draggable={false}
                        />
                      </div>
                      {foregroundClip && <CompanionForegroundVideo key={foregroundClip.id}
                        clip={foregroundClip} active={mediaMotionActive}
                        interactionCount={companionInteractions.interactionCount}
                        onPresented={setForegroundPresented} />}
                    </div>
                  </>
                </CompanionMotionSurface>
                {/* A layered habitat has one scene owner. Legacy full-scene clips
                    contain older scenery and must never cover it, including while
                    a new hatch's transparent action pack is still being finished.
                    Keep the current portrait and living habitat until that pack arrives. */}
                {!waitingForAnimationChoice && !isStageZeroEgg && !foregroundClip && !habitatVideoSrc && <CompanionIdleVideos
                  companionId={displayCompanion.id} stage={displayCompanion.current_stage}
                  sourceImageUrl={displayCompanion.current_image_url ?? ""}
                  active={mediaMotionActive} />}
                {/* Above opaque scene portraits and idle videos, without covering the face or intercepting touch. */}
                {!usesEggPedestal && <div className="pointer-events-none absolute inset-0 z-10" data-testid="companion-habitat-atmosphere-layer">
                  <CelebrationHabitatAtmosphere element={displayCompanion.core_element} stage={displayCompanion.current_stage}
                    active={mediaMotionActive} />
                </div>}
              </div>
            </div>
            <CompanionInteractionBubble
              companionName={displayedCreatureName}
              message={companionInteractions.bubble?.message ?? null}
              prompt={null}
              prefersReducedMotion={prefersReducedMotion}
              onAnswer={() => {}}
              onDismiss={companionInteractions.dismissBubble}
            />
            {!isPreHatchDisplay && !isPendingRevealDisplay && displayCompanion.current_stage > 0 ? (
              <CompanionWellbeing
                companionId={displayCompanion.id}
                currentStage={displayCompanion.current_stage}
                sourceImageUrl={displayCompanion.current_image_url ?? ""}
                isVisible={isVisible && !signals.isBackgrounded}
              />
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex justify-center items-center gap-3 mb-3 flex-wrap">
              <CompanionBadge 
                element={displayCompanion.core_element} 
                stage={displayCompanion.current_stage}
                showStage={true}
                favoriteColor={displayCompanion.favorite_color}
                companionId={displayCompanion.id}
              />
              <Badge
                data-testid="companion-level-chip"
                variant="outline"
                className="px-3 py-1 text-xs font-medium"
                style={{
                  background: companionPalette.badgeBg,
                  borderColor: companionPalette.badgeBorder,
                  color: companionPalette.badgeText,
                  boxShadow: `0 0 16px ${companionPalette.glow}`,
                }}
              >
                {currentLevelLabel}
              </Badge>
              <CompanionBondBadge />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-muted-foreground mb-2" id="xp-progress-label">
                {isMaxStage
                  ? `${currentLevelLabel} maxed`
                  : hideEvolutionOffer
                    ? `${displayCompanion.current_xp} XP · Growing in your current form`
                  : displayCanEvolve && readyEvolutionCopy
                    ? isEvolutionUnavailable ? "New form earned · waiting for evolution availability" : readyEvolutionCopy
                    : `${displayCompanion.current_xp} / ${safeNextEvolutionXP} XP to ${nextLevelLabel}`}
              </p>
              <Progress 
                value={displayedProgressValue}
                className="h-3 rounded-full shadow-inner" 
                aria-labelledby="xp-progress-label"
                aria-valuenow={displayedProgressValue}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
            
            {/* Keep the action with readiness, before Color / Spirit / Element. */}
            <div data-tutorial-avoid="true">
              <AnimatePresence>
                {!hideEvolutionOffer && (cinemaStopped ? (
                  <div role="status" className="mt-4 space-y-3 rounded-2xl border border-amber-200/25 bg-slate-950 p-4 text-center text-slate-100">
                    <p className="font-semibold">Your companion’s animation couldn’t finish</p>
                    <p className="text-sm text-slate-300">Your companion and progress are safe. You can keep exploring while the animation service recovers.</p>
                    <Button variant="outline" disabled={cinemaStatus.isFetching} onClick={()=>void cinemaStatus.refetch()}>{cinemaStatus.isFetching?'Checking…':'Check again'}</Button>
                  </div>
                ) : displayCanEvolve && isEvolutionUnavailable ? (
                  <div className="mt-4 space-y-3 rounded-2xl border border-primary/20 bg-slate-900 p-4 text-slate-100 text-center" role="status" data-testid="evolution-availability-notice">
                    <p className="text-sm text-slate-300">{evolutionAvailability.message}</p>
                    {evolutionAvailability.status !== "checking" && (
                      <Button type="button" variant="outline" className="min-h-11 rounded-xl" disabled={evolutionAvailability.isChecking} onClick={() => void evolutionAvailability.refetch()}>
                        {evolutionAvailability.isChecking ? "Checking…" : "Check availability"}
                      </Button>
                    )}
                  </div>
                ) : displayCanEvolve && (
                  <EvolveButton
                    onEvolve={() => handleEvolvePress()}
                    isEvolving={isEvolutionBusy || isPendingRevealPreparing}
                    revealReady={isPendingRevealReady}
                    actionLabel={isPendingRevealReady ? "REVEAL" : isStageZeroEgg ? "HATCH" : "EVOLVE"}
                    loadingLabel={isPendingRevealDisplay ? "PREPARING..." : isStageZeroEgg ? "HATCHING..." : "EVOLVING..."}
                    durationLabel={isStageZeroEgg ? COMPANION_HATCH_WAIT_MESSAGE : COMPANION_EVOLUTION_WAIT_MESSAGE}
                  />
                ))}
              </AnimatePresence>
              {!hideEvolutionOffer && displayCanEvolve && !isStageZeroEgg && !isPendingRevealDisplay && !isEvolutionBusy && (
                <div className="mt-2 text-center">
                  <Button type="button" variant="ghost" className="min-h-11" onClick={() => {
                    setEvolutionDeferred(true);
                    toast.info("Keeping your current form", { description: "You can show evolution again in Settings → Preferences → Companion evolution. Your XP keeps growing." });
                  }}>Not now</Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="text-center p-3 rounded-xl bg-gradient-to-br from-primary/5 to-accent/5 border border-primary/10 hover:border-primary/30 transition-all">
                <p className="text-xs text-muted-foreground mb-1">Color</p>
                <p className="font-medium text-sm">{colorName}</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-gradient-to-br from-accent/5 to-primary/5 border border-accent/10 hover:border-accent/30 transition-all">
                <p className="text-xs text-muted-foreground mb-1">Spirit</p>
                <p className="font-medium text-sm">{formatDisplayLabel(displayCompanion.spirit_animal)}</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-gradient-to-br from-primary/5 to-accent/5 border border-primary/10 hover:border-primary/30 transition-all">
                <p className="text-xs text-muted-foreground mb-1">Element</p>
                <p className="font-medium text-sm">{formatDisplayLabel(displayCompanion.core_element)}</p>
              </div>
            </div>

            {/* 7-Stat Companion Attributes Grid */}
            <CompanionAttributes companion={displayCompanion} />

            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="companion-stats-analysis-trigger"
              className="mt-3 w-full border-primary/20 bg-primary/5 text-foreground hover:bg-primary/10"
              onClick={() => setStatsAnalysisOpen(true)}
            >
              <Sparkles className="h-4 w-4 text-primary" />
              Analyze my stats
            </Button>
          </div>

          {/* Evolution Path Badge - visible indicator of care patterns */}
          <div className="flex items-center justify-center gap-3">
            {evolutionPath.path && (
              <EvolutionPathBadge 
                path={evolutionPath.path} 
                isLocked={evolutionPath.isLocked}
              />
            )}
          </div>


        </div>
      </Card>

      {statsAnalysisOpen && (
        <Suspense fallback={<div role="status" className="p-4 text-center">Opening your stats…</div>}>
          <LazyCompanionStatAnalysisSurface open={statsAnalysisOpen} onOpenChange={setStatsAnalysisOpen} layoutMode={layoutMode} />
        </Suspense>
      )}

      {/* Welcome Back Modal */}
      {showWelcomeBack ? (
        <Suspense fallback={null}>
          <LazyWelcomeBackModal
            isOpen
            onClose={() => {
              setShowWelcomeBack(false);
              setWelcomeBackDismissed(true);
            }}
          />
        </Suspense>
      ) : null}




      <Dialog open={growthChoiceOpen} onOpenChange={open=>{if(!growthChoiceSaving)setGrowthChoiceOpen(open);}}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Your earned evolution</DialogTitle><DialogDescription>Continue to your next physical form. Story direction is optional and changes future Episode art, not the form you have earned.</DialogDescription></DialogHeader>
          {growthChoiceOpen&&<CompanionGrowthPaths onSavingChange={setGrowthChoiceSaving}/>}
          <p className="text-sm text-muted-foreground">If no story directions are ready yet, you can still evolve now and explore your story later.</p>
          <Button disabled={growthChoiceSaving||isEvolutionBusy||isEvolutionUnavailable||!displayCanEvolve} onClick={()=>handleEvolvePress(true)}>Continue evolution</Button>
          <Button variant="ghost" disabled={growthChoiceSaving} onClick={()=>setGrowthChoiceOpen(false)}>Keep my current form for now</Button>
        </DialogContent>
      </Dialog>
      <Dialog open={hatchDialogOpen} onOpenChange={setHatchDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-heading font-black">
              Choose The Hatch
            </DialogTitle>
          </DialogHeader>
          {hatchDialogOpen && companion ? (
            <Suspense fallback={<CompanionSkeleton />}>
              <LazyCompanionPersonalization
                onComplete={handleHatchSelection}
                mode="hatch"
                layout="compact"
                initialElement={companion.core_element as CompanionElementId}
                initialStoryTone={(companion.story_tone ?? "epic_adventure") as CompanionStoryTone}
                initialCompanionName={companion.companion_name ?? null}
              />
            </Suspense>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
});

CompanionDisplay.displayName = 'CompanionDisplay';
