import { forwardRef, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  BarChart3,
  Brain,
  Compass,
  Flame,
  HeartPulse,
  ImageIcon,
  LoaderCircle,
  Palette,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { getCharacterClass } from '@/shared/characterClass';
import { buildCharacterReflection, CHARACTER_STAT_MEANINGS, CHARACTER_NEXT_STEPS, isBriefCharacterCopy } from "@/shared/companionCharacterReflection";
import { CompanionWeeklyReflectionStatus } from "@/components/CompanionWeeklyReflectionStatus";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import type { CompanionLayoutMode } from "@/hooks/useCompanionLayoutMode";
import {
  type CompanionStatAnalysis,
  type CompanionStatAttribute,
  type CompanionStatBand,
  type CompanionStatBreakdown,
  useCompanionStatAnalysis,
} from "@/hooks/useCompanionStatAnalysis";
import { cn } from "@/lib/utils";
import {
  buildCompanionStatAnalysisPreludeCardImageUrl,
  COMPANION_STAT_ANALYSIS_PRELUDE_CARDS,
} from "@/shared/companionStatAnalysisPreludeCards";
import { buildCompanionCosmiqTitleCharacterBio } from "@/shared/companionStatCosmiqTitles";
import {
  DEFAULT_STATS_CARD_SHARE_TEXT,
  isShareCancelled,
  renderShareCardImage,
  shareRenderedMedia,
} from "@/utils/shareMedia";

interface CompanionStatAnalysisSurfaceProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  layoutMode: CompanionLayoutMode;
}

const ATTRIBUTE_META: Record<
  CompanionStatAttribute,
  { label: string; icon: typeof HeartPulse; accentClassName: string; gradientClassName: string }
> = {
  vitality: {
    label: "Vitality",
    icon: HeartPulse,
    accentClassName: "text-rose-300",
    gradientClassName: "from-rose-500/20 to-red-500/10",
  },
  wisdom: {
    label: "Wisdom",
    icon: Brain,
    accentClassName: "text-sky-300",
    gradientClassName: "from-sky-500/20 to-cyan-500/10",
  },
  discipline: {
    label: "Discipline",
    icon: ShieldCheck,
    accentClassName: "text-amber-300",
    gradientClassName: "from-amber-500/20 to-yellow-500/10",
  },
  resolve: {
    label: "Resolve",
    icon: Flame,
    accentClassName: "text-orange-300",
    gradientClassName: "from-orange-500/20 to-red-500/10",
  },
  creativity: {
    label: "Creativity",
    icon: Palette,
    accentClassName: "text-fuchsia-300",
    gradientClassName: "from-fuchsia-500/20 to-pink-500/10",
  },
  alignment: {
    label: "Alignment",
    icon: Compass,
    accentClassName: "text-emerald-300",
    gradientClassName: "from-emerald-500/20 to-teal-500/10",
  },
};

const ATTRIBUTE_ORDER: CompanionStatAttribute[] = [
  "vitality",
  "wisdom",
  "discipline",
  "resolve",
  "creativity",
  "alignment",
];

const STAT_MIN = 100;
const STAT_MAX = 1000;
const EMPTY_IMAGE_URLS: string[] = [];
const TITLE_ART_SLIDE_INTERVAL_MS = 1_800;
const PRELUDE_CARD_SLIDE_INTERVAL_MS = 4_500;
const TITLE_ART_SLIDES_BEFORE_REVEAL = 2;
const TITLE_ART_REVEAL_SETTLE_MS = 900;

const RANK_BY_BAND: Record<CompanionStatBand, string> = {
  Emerging: "C",
  Building: "B",
  Strong: "A",
  Exceptional: "S",
};

const revealContainerVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: "easeOut",
      staggerChildren: 0.045,
    },
  },
};

const revealItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: "easeOut" },
  },
};

const getScorePercent = (score: number) =>
  Math.max(0, Math.min(100, Math.round(((score - STAT_MIN) / (STAT_MAX - STAT_MIN)) * 100)));

const buildCosmiqTitleShareFilename = (title: string) => {
  const slug =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "title-card";

  return `cosmiq-${slug}-stats-card.png`;
};

const waitForShareCardRender = () =>
  new Promise<void>((resolve) => {
    if (typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      globalThis.setTimeout(resolve, 0);
      return;
    }

    window.requestAnimationFrame(() => resolve());
  });

interface CompanionStatCardViewModel {
  attribute: CompanionStatAttribute;
  label: string;
  score: number;
  percent: number;
  band: CompanionStatBand;
  rank: string;
  status: string;
  reasons: string[];
  drivers: CompanionStatBreakdown["recentDrivers"];
}

export const buildCompanionStatAnalysisViewModel = (analysis: CompanionStatAnalysis) => {
  const breakdownByAttribute = new Map(
    analysis.statBreakdowns.map((breakdown) => [breakdown.attribute, breakdown]),
  );
  const statCards = ATTRIBUTE_ORDER.map((attribute) => {
    const breakdown = breakdownByAttribute.get(attribute);
    if (!breakdown) {
      throw new Error(`Missing stat breakdown for ${attribute}`);
    }

    return {
      attribute,
      label: ATTRIBUTE_META[attribute].label,
      score: breakdown.score,
      percent: getScorePercent(breakdown.score),
      band: breakdown.band,
      rank: RANK_BY_BAND[breakdown.band],
      status: breakdown.status,
      reasons: breakdown.primaryReasons,
      drivers: breakdown.recentDrivers,
    } satisfies CompanionStatCardViewModel;
  });
  const rankedStats = [...statCards].sort((left, right) => {
    const scoreDiff = right.score - left.score;
    if (scoreDiff !== 0) return scoreDiff;
    return ATTRIBUTE_ORDER.indexOf(left.attribute) - ATTRIBUTE_ORDER.indexOf(right.attribute);
  });
  const weakestStat = [...statCards].sort((left, right) => {
    const scoreDiff = left.score - right.score;
    if (scoreDiff !== 0) return scoreDiff;
    return ATTRIBUTE_ORDER.indexOf(left.attribute) - ATTRIBUTE_ORDER.indexOf(right.attribute);
  })[0];
  const dominantLabel = ATTRIBUTE_META[analysis.statProfile.dominantStat].label;
  const secondaryLabel = ATTRIBUTE_META[analysis.statProfile.secondaryStat].label;
  const radarData = ATTRIBUTE_ORDER.map((attribute) => {
    const card = statCards.find((stat) => stat.attribute === attribute);
    if (!card) throw new Error(`Missing radar stat for ${attribute}`);
    return {
      attribute: ATTRIBUTE_META[attribute].label,
      score: card.score,
      percent: card.percent,
    };
  });

  return {
    statCards,
    rankedStats,
    weakestStat,
    dominantLabel,
    secondaryLabel,
    radarData,
    currentBuild: `${dominantLabel} / ${secondaryLabel}`,
  };
};

const mentorAccentStyle = (analysis: CompanionStatAnalysis): CSSProperties | undefined => {
  const color = analysis.mentor.primaryColor;
  if (!color) return undefined;

  return {
    borderColor: `${color}55`,
    boxShadow: `0 16px 32px ${color}22`,
  };
};

const getTitleCardImageUrls = (
  card: CompanionStatAnalysis["cosmiqTitleCard"] | null | undefined,
): string[] => {
  const urls = [
    ...(Array.isArray(card?.imageUrls) ? card.imageUrls : []),
    card?.imageUrl ?? null,
  ].filter((imageUrl): imageUrl is string => typeof imageUrl === "string" && imageUrl.length > 0);

  return Array.from(new Set(urls));
};

const getTitleArtPreviewDwellMs = (imageCount: number): number => {
  if (imageCount <= 1) return 0;
  return (Math.min(TITLE_ART_SLIDES_BEFORE_REVEAL, imageCount - 1) * TITLE_ART_SLIDE_INTERVAL_MS)
    + TITLE_ART_REVEAL_SETTLE_MS;
};

const getTitleArtDiagnosticMessage = ({
  card,
  isTitleArtFallback,
  isRegeneratingTitleCard,
}: {
  card: CompanionStatAnalysis["cosmiqTitleCard"] | null | undefined;
  isTitleArtFallback: boolean;
  isRegeneratingTitleCard: boolean;
}) => {
  if (isRegeneratingTitleCard) return "Regenerating title art.";
  if (card?.failureMessage) return card.failureMessage;
  if (isTitleArtFallback) return "Title art could not load. Tap regenerate to try again.";
  return null;
};

type TitleCardImageGateState = "idle" | "loading" | "loaded" | "failed";

type LoadingStatePhase = "analysis" | "title-card";

type CompanionStatAnalysisState = ReturnType<typeof useCompanionStatAnalysis>;

type AnalysisContentProps = Pick<
  CompanionStatAnalysisState,
  | "analysis"
  | "cached"
  | "nextAvailableAt"
  | "serverClockOffsetMs"
  | "isGenerating"
  | "error"
  | "isLoading"
  | "isRefreshing"
  | "isRegeneratingTitleCard"
  | "refreshAnalysis"
  | "regenerateTitleCard"
>;

interface LoadingStateProps {
  phase?: LoadingStatePhase;
  imageUrl?: string | null;
  imageUrls?: string[];
  imageState?: TitleCardImageGateState;
  onVerifiedPreviewCountChange?: (verifiedCount: number) => void;
  prefersReducedMotion: boolean;
}

const isTitleArtPreparing = ({
  analysis,
  isLoading,
  isRefreshing,
  isGenerating,
  isRegeneratingTitleCard,
}: Pick<CompanionStatAnalysisState, "analysis" | "isLoading" | "isRefreshing" | "isGenerating" | "isRegeneratingTitleCard">) => {
  const titleCardStatus = analysis?.cosmiqTitleCard?.status;
  return (
    isLoading
    || isRefreshing
    || isGenerating
    || isRegeneratingTitleCard
    || (!!analysis && (!analysis.cosmiqTitleCard || titleCardStatus === "generating"))
  );
};

function AnalyzeStatsTitle({ showTitleArtLoading }: { showTitleArtLoading: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span>Analyze My Stats</span>
      {showTitleArtLoading ? (
        <span
          aria-label="Preparing your weekly analysis"
          className="inline-flex h-5 w-5 items-center justify-center text-primary"
          data-testid="companion-stats-title-loading-indicator"
          role="status"
        >
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        </span>
      ) : null}
    </span>
  );
}

function CosmiqTitleFrontCard({
  title,
  description,
  imageUrl,
  imageAlt,
  testId,
  cardId,
  onFlip,
  onShare,
  canShare = false,
  isSharing = false,
  prefersReducedMotion,
  style,
}: {
  title: string;
  description: string;
  imageUrl: string | null;
  imageAlt: string;
  testId: string;
  cardId?: string;
  onFlip?: () => void;
  onShare?: () => void;
  canShare?: boolean;
  isSharing?: boolean;
  prefersReducedMotion: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      data-card-id={cardId}
      data-testid={testId}
      className="relative min-h-[min(72vh,760px)] overflow-hidden rounded-lg border border-primary/25 bg-background"
      style={style}
    >
      {imageUrl ? (
        <motion.div
          className="absolute inset-0"
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 1.04, filter: "blur(14px)" }}
          animate={prefersReducedMotion ? undefined : { opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={prefersReducedMotion ? undefined : { duration: 0.5, ease: "easeOut" }}
        >
          <img
            alt={imageAlt}
            className="h-full w-full object-cover"
            src={imageUrl}
          />
        </motion.div>
      ) : (
        <div
          data-testid="companion-title-art-placeholder"
          className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.30),transparent_38%),linear-gradient(145deg,hsl(var(--background)),hsl(var(--accent)/0.18),hsl(var(--card)))]"
        >
          <ImageIcon className="h-20 w-20 text-primary/45" aria-hidden="true" />
        </div>
      )}

      <div className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--background)/0.05),hsl(var(--background)/0.18)_42%,hsl(var(--background)/0.88))]" />

      <div className="relative z-10 flex min-h-[min(72vh,760px)] flex-col justify-between p-4 sm:p-6">
        <div className="flex justify-end gap-2">
          {onShare && canShare ? (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Share Cosmiq title card"
              className="border border-white/20 bg-background/70 backdrop-blur hover:bg-background/85"
              onClick={onShare}
              disabled={isSharing}
            >
              {isSharing ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <Share2 className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          {onFlip ? (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Show stat analysis"
              className="border border-white/20 bg-background/70 backdrop-blur hover:bg-background/85"
              onClick={onFlip}
            >
              <BarChart3 className="h-4 w-4" />
            </Button>
          ) : null}
        </div>

        <motion.div
          className="rounded-lg border border-white/15 bg-background/72 p-4 shadow-2xl backdrop-blur-md"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? undefined : { duration: 0.32, delay: 0.12, ease: "easeOut" }}
        >
          <h3
            data-testid="companion-title-front-title"
            className="text-3xl font-semibold leading-tight md:text-5xl"
          >
            {title}
          </h3>
          <p
            data-testid="companion-title-front-description"
            className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base"
          >
            {description}
          </p>
        </motion.div>
      </div>
    </div>
  );
}

function PreludeSlideProgress({ activeIndex }: { activeIndex: number }) {
  return (
    <div
      aria-label="Analyze My Stats prelude cards"
      className="mx-auto flex w-full max-w-md gap-1.5"
    >
      {COMPANION_STAT_ANALYSIS_PRELUDE_CARDS.map((card, index) => (
        <span
          key={card.id}
          className={cn(
            "h-1.5 flex-1 rounded-full bg-primary/20 transition-colors",
            index === activeIndex && "bg-primary",
          )}
        />
      ))}
    </div>
  );
}

export function CompanionStatAnalysisLoading({
  phase = "analysis",
  imageUrl,
  imageUrls = EMPTY_IMAGE_URLS,
  imageState = "loading",
  onVerifiedPreviewCountChange,
  prefersReducedMotion,
}: LoadingStateProps) {
  const slideshowUrls = useMemo(() => {
    const urls = [...imageUrls, imageUrl ?? null]
      .filter((candidate): candidate is string => typeof candidate === "string" && candidate.length > 0);
    return Array.from(new Set(urls));
  }, [imageUrl, imageUrls]);
  const slideshowKey = useMemo(() => slideshowUrls.join("|"), [slideshowUrls]);
  const [activePreludeCardIndex, setActivePreludeCardIndex] = useState(0);
  const [loadedPreviewUrls, setLoadedPreviewUrls] = useState<Set<string>>(() => new Set());
  const activeSafePreludeCardIndex =
    activePreludeCardIndex % COMPANION_STAT_ANALYSIS_PRELUDE_CARDS.length;
  const activePreludeCard =
    COMPANION_STAT_ANALYSIS_PRELUDE_CARDS[activeSafePreludeCardIndex]
    ?? COMPANION_STAT_ANALYSIS_PRELUDE_CARDS[0];
  const activePreludeImageUrl = buildCompanionStatAnalysisPreludeCardImageUrl(activePreludeCard);
  const verifiedSlideshowUrls = useMemo(
    () =>
      slideshowUrls.filter((slideUrl, index) =>
        loadedPreviewUrls.has(slideUrl) || (index === 0 && imageState === "loaded")
    ),
    [imageState, loadedPreviewUrls, slideshowUrls],
  );
  const verifiedPreviewCount = imageState === "loaded" ? verifiedSlideshowUrls.length : 0;
  const markPreviewUrlLoaded = useCallback((slideUrl: string) => {
    setLoadedPreviewUrls((current) => {
      if (current.has(slideUrl)) return current;
      const next = new Set(current);
      next.add(slideUrl);
      return next;
    });
  }, []);

  useEffect(() => {
    setLoadedPreviewUrls(new Set());
  }, [slideshowKey]);

  useEffect(() => {
    setActivePreludeCardIndex(0);
  }, [phase]);

  useEffect(() => {
    onVerifiedPreviewCountChange?.(verifiedPreviewCount);
  }, [onVerifiedPreviewCountChange, verifiedPreviewCount]);

  useEffect(() => {
    if (prefersReducedMotion || COMPANION_STAT_ANALYSIS_PRELUDE_CARDS.length <= 1) return;

    const intervalId = window.setInterval(() => {
      setActivePreludeCardIndex((current) => (current + 1) % COMPANION_STAT_ANALYSIS_PRELUDE_CARDS.length);
    }, PRELUDE_CARD_SLIDE_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [phase, prefersReducedMotion]);

  useEffect(() => {
    if (phase === "title-card" && imageState === "loaded" && slideshowUrls[0]) {
      markPreviewUrlLoaded(slideshowUrls[0]);
    }
  }, [phase, imageState, markPreviewUrlLoaded, slideshowKey, slideshowUrls]);

  return (
    <div
      data-testid={phase === "title-card" ? "companion-title-art-loading" : "companion-stat-analysis-loading"}
      className="space-y-3"
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="rounded-xl border border-primary/25 bg-primary/10 p-4">
        <div className="flex items-center gap-2 font-semibold">
          <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />
          {phase === "analysis" ? "Reading your week…" : "Creating your character card…"}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {phase === "analysis" ? "Connecting your recorded activity to your fantasy character." : "Your reading is ready. Your card is still taking shape."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {phase === "analysis" ? "1 of 2 · Reading" : "2 of 2 · Character card"}
        </p>
      </div>
      <p className="text-center text-xs text-muted-foreground">A glimpse of possible characters while you wait</p>
      {phase === "title-card" && slideshowUrls.length > 0 ? (
        <div className="hidden" data-testid="companion-title-art-loading-preview">
          {slideshowUrls.map((slideUrl) => (
            <img
              key={slideUrl}
              alt=""
              aria-hidden="true"
              onLoad={() => markPreviewUrlLoaded(slideUrl)}
              src={slideUrl}
            />
          ))}
        </div>
      ) : null}
      <CosmiqTitleFrontCard
        cardId={activePreludeCard.id}
        description={activePreludeCard.description}
        imageAlt={`${activePreludeCard.title} preload archetype illustration`}
        imageUrl={activePreludeImageUrl}
        prefersReducedMotion={prefersReducedMotion}
        testId="companion-stat-analysis-prelude-card"
        title={activePreludeCard.title}
      />
      <PreludeSlideProgress activeIndex={activeSafePreludeCardIndex} />
    </div>
  );
}

const getTitleCardImageKey = (profileKey: string | null | undefined, imageUrl: string | null | undefined) =>
  profileKey && imageUrl ? `${profileKey}:${imageUrl}` : null;

function useTitleCardImageGate({
  analysis,
  onRegenerateTitleCard,
}: {
  analysis: CompanionStatAnalysis;
  onRegenerateTitleCard: (analysis: CompanionStatAnalysis) => Promise<unknown>;
}) {
  const card = analysis.cosmiqTitleCard;
  const profileKey = card?.profileKey ?? null;
  const imageUrl = getTitleCardImageUrls(card)[0] ?? null;
  const imageKey = getTitleCardImageKey(profileKey, imageUrl);
  const forcedRetryProfileKeysRef = useRef<Set<string>>(new Set());
  const [loadedImageKey, setLoadedImageKey] = useState<string | null>(null);
  const [failedImageKey, setFailedImageKey] = useState<string | null>(null);
  const [imageState, setImageState] = useState<TitleCardImageGateState>("idle");

  useEffect(() => {
    if (card?.status === "unavailable") {
      setImageState("failed");
      setLoadedImageKey(null);
      return;
    }

    if (card?.status !== "ready" || !profileKey || !imageUrl || !imageKey) {
      setImageState("loading");
      setLoadedImageKey(null);
      return;
    }

    if (loadedImageKey === imageKey) {
      setImageState("loaded");
      return;
    }

    let cancelled = false;
    let settled = false;
    setImageState("loading");
    setFailedImageKey(null);

    const preloadImage = new Image();
    const markLoaded = () => {
      if (cancelled || settled) return;
      settled = true;
      setLoadedImageKey(imageKey);
      setImageState("loaded");
    };
    const markFailed = () => {
      if (cancelled || settled) return;
      settled = true;
      setLoadedImageKey(null);

      if (!forcedRetryProfileKeysRef.current.has(profileKey)) {
        forcedRetryProfileKeysRef.current.add(profileKey);
        setImageState("loading");
        void onRegenerateTitleCard(analysis).catch(() => {
          if (cancelled) return;
          setFailedImageKey(imageKey);
          setImageState("failed");
        });
        return;
      }

      setFailedImageKey(imageKey);
      setImageState("failed");
    };

    preloadImage.onload = () => {
      if (typeof preloadImage.decode === "function") {
        void preloadImage.decode().then(markLoaded, markFailed);
        return;
      }
      markLoaded();
    };
    preloadImage.onerror = markFailed;
    preloadImage.src = imageUrl;

    if (preloadImage.complete) {
      if (preloadImage.naturalWidth > 0) {
        markLoaded();
      } else {
        markFailed();
      }
    }

    return () => {
      cancelled = true;
      preloadImage.onload = null;
      preloadImage.onerror = null;
    };
  }, [analysis, card?.status, imageKey, imageUrl, loadedImageKey, onRegenerateTitleCard, profileKey]);

  const retry = () => {
    if (!profileKey) return;
    forcedRetryProfileKeysRef.current.delete(profileKey);
    setFailedImageKey(null);
    setImageState("loading");
    void onRegenerateTitleCard(analysis).catch(() => {
      setFailedImageKey(imageKey);
      setImageState("failed");
    });
  };

  return {
    failedImageKey,
    imageState,
    isLoaded: card?.status === "ready" && loadedImageKey === imageKey,
    retry,
  };
}

function AnalysisUnavailableCard({
  message,
  isRefreshing,
  onRetry,
}: {
  message: string;
  isRefreshing: boolean;
  onRetry: () => void;
}) {
  return (
    <Card className="border-destructive/30 bg-destructive/5">
      <CardContent className="space-y-4 pt-6">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">Stats analysis is unavailable right now.</p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          disabled={isRefreshing}
          className="w-full sm:w-auto"
        >
          <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
          Retry analysis
        </Button>
      </CardContent>
    </Card>
  );
}

function CosmiqTitleBackContent({ analysis, viewModel }: {
  analysis: CompanionStatAnalysis;
  viewModel: ReturnType<typeof buildCompanionStatAnalysisViewModel>;
}) {
  const prefersReducedMotion = useReducedMotion();
  const definingStats = [...new Set([analysis.cosmiqTitle.dominantStat, analysis.cosmiqTitle.secondaryStat])]
    .map(attribute => viewModel.statCards.find(stat => stat.attribute === attribute)!)
    .filter(Boolean);
  const selectedClass = getCharacterClass(analysis.characterClass);
  const reflection = !selectedClass && isBriefCharacterCopy(analysis.characterReflection)
    ? analysis.characterReflection : buildCharacterReflection(analysis);
  const nextStep = isBriefCharacterCopy(analysis.suggestedAction, 25)
    ? analysis.suggestedAction : CHARACTER_NEXT_STEPS[analysis.cosmiqTitle.rebalanceStat];
  return (
    <div data-testid="companion-cosmiq-title-card-back" className="space-y-5">
      <section className="space-y-2">
        <h3 className="font-semibold text-primary">{selectedClass ? `Your ${selectedClass.name} path` : 'Your life, reflected in fantasy'}</h3>
        <p data-testid="companion-character-reflection" className="text-sm leading-6 text-foreground/90">{reflection}</p>
      </section>
      <figure className="min-w-0 rounded-xl border border-primary/20 bg-primary/5 p-3">
        <figcaption className="text-sm font-semibold">Stat profile</figcaption>
        <div role="img" aria-label={`Companion stats on a 100 to 1000 scale: ${viewModel.radarData.map(stat => `${stat.attribute} ${stat.score}`).join(", ")}`}>
          <div aria-hidden="true" data-testid="companion-stat-radar" className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={viewModel.radarData} outerRadius="65%">
                <PolarGrid stroke="hsl(var(--border) / 0.65)" />
                <PolarAngleAxis dataKey="attribute" tick={{ fill: "hsl(var(--foreground))", fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="percent" name="Score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.28} isAnimationActive={!prefersReducedMotion} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </figure>
      <div className="grid grid-cols-2 gap-3">
        {definingStats.map(stat => {
          const meta = ATTRIBUTE_META[stat.attribute];
          const Icon = meta.icon;
          return (
            <section key={stat.attribute} data-testid={`companion-character-stat-${stat.attribute}`}
              className={cn("rounded-xl border border-white/10 bg-gradient-to-br p-3", meta.gradientClassName)}>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Icon className={cn("h-4 w-4", meta.accentClassName)} aria-hidden="true" />
                <span>{stat.label}</span><span className="ml-auto">{stat.score}</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{selectedClass ? `${stat.label} becomes ${selectedClass.statMeaning[stat.attribute]}.` : CHARACTER_STAT_MEANINGS[stat.attribute]}</p>
            </section>
          );
        })}
      </div>
      <section className="rounded-xl border border-primary/20 bg-primary/5 p-3">
        <h3 className="text-sm font-semibold">Your next chapter</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{nextStep}</p>
      </section>
      <p className="text-xs text-muted-foreground">Game traits shaped by recorded activity, on a 100-1000 scale.</p>
    </div>
  );
}

function CosmiqTitleRevealCard({
  analysis,
  viewModel,
  cached,
  isFlipped,
  onFlip,
  isTitleArtFallback,
  isRegeneratingTitleCard,
  onRegenerateTitleCard,
  onShareTitleCard,
  canShareTitleCard,
  isSharingTitleCard,
  prefersReducedMotion,
}: {
  analysis: CompanionStatAnalysis;
  viewModel: ReturnType<typeof buildCompanionStatAnalysisViewModel>;
  cached: boolean;
  isFlipped: boolean;
  onFlip: () => void;
  isTitleArtFallback: boolean;
  isRegeneratingTitleCard: boolean;
  onRegenerateTitleCard: (analysis: CompanionStatAnalysis) => Promise<unknown>;
  onShareTitleCard: () => void;
  canShareTitleCard: boolean;
  isSharingTitleCard: boolean;
  prefersReducedMotion: boolean;
}) {
  const imageUrl = isTitleArtFallback ? null : getTitleCardImageUrls(analysis.cosmiqTitleCard)[0] ?? null;
  const cardStatus = analysis.cosmiqTitleCard?.status ?? "unavailable";
  const showTitleArtUnavailableBadge = isTitleArtFallback || cardStatus === "unavailable";
  const titleArtDiagnosticMessage = getTitleArtDiagnosticMessage({
    card: analysis.cosmiqTitleCard,
    isTitleArtFallback,
    isRegeneratingTitleCard,
  });
  const titleCharacterBio = buildCompanionCosmiqTitleCharacterBio(analysis.cosmiqTitle);
  const handleRegenerateTitleArt = () => {
    void onRegenerateTitleCard(analysis).catch(() => undefined);
  };

  if (isFlipped) {
    return (
      <Card
        data-testid="companion-cosmiq-title-card"
        className="flex h-[min(72vh,760px)] flex-col overflow-hidden border-primary/25 bg-[linear-gradient(135deg,hsl(var(--primary)/0.12),hsl(var(--background)/0.82)_44%,hsl(var(--accent)/0.08))]"
        style={mentorAccentStyle(analysis)}
      >
        <CardHeader className="shrink-0 border-b border-white/10 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="bg-primary/10 text-primary">
                  <Sparkles className="mr-1 h-3.5 w-3.5" />
                  Your weekly character
                </Badge>
                {cached ? (
                  <Badge variant="outline" className="bg-background/60">
                    Saved reading
                  </Badge>
                ) : null}
                <Badge variant="outline" className="bg-background/60">
                  {analysis.analysisDate}
                </Badge>
              </div>
              {showTitleArtUnavailableBadge && titleArtDiagnosticMessage ? (
                <p className="max-w-lg text-xs leading-5 text-muted-foreground">
                  {titleArtDiagnosticMessage}
                </p>
              ) : null}
              <CardTitle className="text-2xl leading-tight sm:text-3xl">
                {analysis.cosmiqTitle.title}
              </CardTitle>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {showTitleArtUnavailableBadge ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label="Regenerate title art"
                  className="border border-white/20 bg-background/70 backdrop-blur hover:bg-background/85"
                  onClick={handleRegenerateTitleArt}
                  disabled={isRegeneratingTitleCard}
                >
                  <RefreshCw className={cn("h-4 w-4", isRegeneratingTitleCard && "animate-spin")} />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="Show Cosmiq title card"
                className="border border-white/20 bg-background/70 backdrop-blur hover:bg-background/85"
                onClick={onFlip}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <CosmiqTitleBackContent
            analysis={analysis}
            viewModel={viewModel}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <CosmiqTitleFrontCard
      description={titleCharacterBio}
      imageAlt={`${analysis.cosmiqTitle.title} archetype illustration`}
      imageUrl={imageUrl}
      onFlip={onFlip}
      onShare={onShareTitleCard}
      canShare={canShareTitleCard}
      isSharing={isSharingTitleCard}
      prefersReducedMotion={prefersReducedMotion}
      style={mentorAccentStyle(analysis)}
      testId="companion-cosmiq-title-card"
      title={analysis.cosmiqTitle.title}
    />
  );
}

const CosmiqTitleShareCard = forwardRef<HTMLDivElement, {
  analysis: CompanionStatAnalysis;
  imageUrl: string;
  titleCharacterBio: string;
}>(function CosmiqTitleShareCard({
  analysis,
  imageUrl,
  titleCharacterBio,
}, ref) {
  return (
    <div
      ref={ref}
      data-testid="companion-cosmiq-title-share-card"
      className="relative h-[640px] w-[360px] overflow-hidden bg-[#070912] text-white"
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
        src={imageUrl}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,9,18,0.08),rgba(7,9,18,0.22)_36%,rgba(7,9,18,0.90))]" />
      <div className="absolute inset-x-0 top-0 h-48 bg-[linear-gradient(180deg,rgba(7,9,18,0.62),rgba(7,9,18,0))]" />

      <div className="relative z-10 flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.22em] text-white/78">
          <span>Cosmiq</span>
          <span>{analysis.analysisDate}</span>
        </div>

        <div className="rounded-lg border border-white/16 bg-[#090b14]/78 p-5 shadow-2xl backdrop-blur-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.20em] text-white/62">
            Current Title
          </p>
          <h2 className="mt-3 text-4xl font-semibold leading-[1.02] text-white">
            {analysis.cosmiqTitle.title}
          </h2>
          <p className="mt-4 text-[15px] leading-6 text-white/82">
            {titleCharacterBio}
          </p>
          <div className="mt-5 h-px bg-white/16" />
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/58">
            My current Cosmiq title
          </p>
        </div>
      </div>
    </div>
  );
});

export function CompanionStatAnalysisView({
  analysis,
  cached,
  isRegeneratingTitleCard,
  onRegenerateTitleCard,
}: {
  analysis: CompanionStatAnalysis;
  cached: boolean;
  isRegeneratingTitleCard: boolean;
  onRegenerateTitleCard: (analysis: CompanionStatAnalysis) => Promise<unknown>;
}) {
  const prefersReducedMotion = useReducedMotion();
  const viewModel = useMemo(() => buildCompanionStatAnalysisViewModel(analysis), [analysis]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSharingTitleCard, setIsSharingTitleCard] = useState(false);
  const [isShareCardRenderMounted, setIsShareCardRenderMounted] = useState(false);
  const shareCardRef = useRef<HTMLDivElement>(null);
  const {
    imageState,
    isLoaded: isTitleCardImageLoaded,
  } = useTitleCardImageGate({
    analysis,
    onRegenerateTitleCard,
  });
  const titleCardStatus = analysis.cosmiqTitleCard?.status ?? "generating";
  const isTitleArtFallback = titleCardStatus === "unavailable" || imageState === "failed";
  const titleCardImageUrls = useMemo(
    () => getTitleCardImageUrls(analysis.cosmiqTitleCard),
    [analysis.cosmiqTitleCard],
  );
  const primaryTitleCardImageUrl = titleCardImageUrls[0] ?? null;
  const titleCardPreviewKey = titleCardImageUrls.join("|");
  const titleCardPreviewDwellMs = prefersReducedMotion
    ? 0
    : getTitleArtPreviewDwellMs(titleCardImageUrls.length);
  const [isTitleCardPreviewDwellComplete, setIsTitleCardPreviewDwellComplete] = useState(false);
  const [verifiedTitleCardPreviewCount, setVerifiedTitleCardPreviewCount] = useState(0);
  const titleCharacterBio = useMemo(
    () => buildCompanionCosmiqTitleCharacterBio(analysis.cosmiqTitle),
    [analysis.cosmiqTitle],
  );
  const handleVerifiedPreviewCountChange = useCallback((verifiedCount: number) => {
    setVerifiedTitleCardPreviewCount(verifiedCount);
  }, []);

  // The verified count dependency intentionally restarts dwell when another preview image becomes slideshow-safe.
  useEffect(() => {
    if (titleCardPreviewDwellMs <= 0 || titleCardPreviewKey.length === 0) {
      setIsTitleCardPreviewDwellComplete(true);
      setVerifiedTitleCardPreviewCount(0);
      return;
    }

    if (!isTitleCardImageLoaded) {
      setIsTitleCardPreviewDwellComplete(false);
      setVerifiedTitleCardPreviewCount(0);
      return;
    }

    setIsTitleCardPreviewDwellComplete(false);
    const timeoutId = window.setTimeout(() => {
      setIsTitleCardPreviewDwellComplete(true);
    }, titleCardPreviewDwellMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isTitleCardImageLoaded, titleCardPreviewDwellMs, titleCardPreviewKey, verifiedTitleCardPreviewCount]);
  const isTitleCardPreviewDwellSatisfied = titleCardPreviewDwellMs <= 0 || isTitleCardPreviewDwellComplete;
  const canShareTitleCard =
    !isTitleArtFallback &&
    titleCardStatus === "ready" &&
    Boolean(primaryTitleCardImageUrl) &&
    isTitleCardImageLoaded;

  const handleShareTitleCard = useCallback(async () => {
    if (!canShareTitleCard || !primaryTitleCardImageUrl) return;

    setIsSharingTitleCard(true);
    setIsShareCardRenderMounted(true);

    try {
      await waitForShareCardRender();
      if (!shareCardRef.current) {
        throw new Error("Cosmiq title share card was not ready");
      }

      const renderedCard = await renderShareCardImage({
        element: shareCardRef.current,
        filename: buildCosmiqTitleShareFilename(analysis.cosmiqTitle.title),
        format: "story",
      });

      const result = await shareRenderedMedia({
        uriOrFile: renderedCard,
        title: analysis.cosmiqTitle.title,
        text: DEFAULT_STATS_CARD_SHARE_TEXT,
        dialogTitle: "Share Cosmiq title card",
      });

      if (result.status === "cancelled") return;

      const captionText = result.captionCopied ? " Caption copied." : "";
      toast.success(
        result.status === "downloaded"
          ? `Cosmiq title card downloaded.${captionText}`
          : `Cosmiq title card ready to share.${captionText}`,
      );
    } catch (error) {
      if (isShareCancelled(error)) return;
      console.error("Failed to share Cosmiq title card:", error);
      toast.error("Could not prepare this title card for sharing.");
    } finally {
      setIsShareCardRenderMounted(false);
      setIsSharingTitleCard(false);
    }
  }, [
    analysis.cosmiqTitle.title,
    canShareTitleCard,
    primaryTitleCardImageUrl,
  ]);

  if (
    isRegeneratingTitleCard || (!isTitleArtFallback && (
      titleCardStatus !== "ready"
      || !primaryTitleCardImageUrl
      || !isTitleCardImageLoaded
      || !isTitleCardPreviewDwellSatisfied
    ))
  ) {
    return (
      <div className="space-y-4">
      <CompanionStatAnalysisLoading
        phase="title-card"
        imageUrl={primaryTitleCardImageUrl}
        imageUrls={titleCardImageUrls}
        imageState={imageState}
        onVerifiedPreviewCountChange={handleVerifiedPreviewCountChange}
        prefersReducedMotion={prefersReducedMotion}
      />
      <p className="rounded-xl border border-white/10 bg-background/40 p-4 text-sm leading-6">
        {!analysis.characterClass && isBriefCharacterCopy(analysis.characterReflection) ? analysis.characterReflection : buildCharacterReflection(analysis)}
      </p>
      </div>
    );
  }

  return (
    <motion.div
      className="space-y-4"
      initial={prefersReducedMotion ? false : "hidden"}
      animate="visible"
      variants={revealContainerVariants}
    >
      <motion.div variants={revealItemVariants}>
        <CosmiqTitleRevealCard
          analysis={analysis}
          viewModel={viewModel}
          cached={cached}
          isFlipped={isFlipped}
          onFlip={() => setIsFlipped((current) => !current)}
          isTitleArtFallback={isTitleArtFallback}
          isRegeneratingTitleCard={isRegeneratingTitleCard}
          onRegenerateTitleCard={onRegenerateTitleCard}
          onShareTitleCard={() => void handleShareTitleCard()}
          canShareTitleCard={canShareTitleCard}
          isSharingTitleCard={isSharingTitleCard}
          prefersReducedMotion={prefersReducedMotion}
        />
      </motion.div>
      {isShareCardRenderMounted && primaryTitleCardImageUrl ? (
        <div
          aria-hidden="true"
          className="fixed left-[-10000px] top-0 z-[-1] h-[640px] w-[360px] overflow-hidden"
        >
          <CosmiqTitleShareCard
            ref={shareCardRef}
            analysis={analysis}
            imageUrl={primaryTitleCardImageUrl}
            titleCharacterBio={titleCharacterBio}
          />
        </div>
      ) : null}
    </motion.div>
  );
}

function AnalysisContent({
  analysis,
  cached,
  serverClockOffsetMs,
  isGenerating,
  error,
  isLoading,
  isRefreshing,
  nextAvailableAt,
  isRegeneratingTitleCard,
  refreshAnalysis,
  regenerateTitleCard,
}: AnalysisContentProps) {
  const prefersReducedMotion = useReducedMotion();
  const [renderBoundaryKey, setRenderBoundaryKey] = useState(0);

  const handleRefresh = () => {
    void refreshAnalysis().catch(() => undefined);
  };

  const handleRenderRecovery = () => {
    void refreshAnalysis()
      .catch(() => undefined)
      .finally(() => {
        setRenderBoundaryKey((current) => current + 1);
      });
  };

  if ((isLoading && !analysis) || isRefreshing || isGenerating) {
    return <CompanionStatAnalysisLoading prefersReducedMotion={prefersReducedMotion} />;
  }

  if (!analysis) {
    return (
      <AnalysisUnavailableCard
        message={error ?? "Try again in a moment."}
        isRefreshing={isRefreshing}
        onRetry={handleRefresh}
      />
    );
  }

  return (
    <>
      {getCharacterClass(analysis.characterClass) && <section aria-label="Your character class" className="mb-4 rounded-2xl border border-amber-100/20 bg-amber-100/5 p-4">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Your class</p>
        <h2 className="mt-1 font-display text-2xl text-amber-100">{getCharacterClass(analysis.characterClass)!.name}</h2>
        {analysis.classProgression ? <p className="mt-1 text-sm text-amber-100/80">Level {analysis.classProgression.level} / 60 · Stage {analysis.classProgression.stage}</p>
          : <p role="status" className="mt-1 text-xs text-muted-foreground">{analysis.classProgressionUnavailable ? 'Class progress is unavailable right now.' : 'Loading class progress…'}</p>}
        <p className="mt-2 text-sm leading-6 text-foreground/85">{buildCharacterReflection(analysis)}</p>
      </section>}
      <CompanionWeeklyReflectionStatus analysis={analysis} nextAvailableAt={nextAvailableAt} serverClockOffsetMs={serverClockOffsetMs}
        isGenerating={isGenerating} isRefreshing={isRefreshing} onRefresh={handleRefresh} />
      {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
    <SectionErrorBoundary
      key={renderBoundaryKey}
      section="companion-stat-analysis"
      fallback={
        <AnalysisUnavailableCard
          message="We couldn't render this analysis right now. Try refreshing it."
          isRefreshing={isRefreshing}
          onRetry={handleRenderRecovery}
        />
      }
    >
      <CompanionStatAnalysisView
        analysis={analysis}
        cached={cached}
        isRegeneratingTitleCard={isRegeneratingTitleCard}
        onRegenerateTitleCard={regenerateTitleCard}
      />
    </SectionErrorBoundary>
    </>
  );
}

export function CompanionStatAnalysisSurface({
  open,
  onOpenChange,
  layoutMode,
}: CompanionStatAnalysisSurfaceProps) {
  const analysisState = useCompanionStatAnalysis({ enabled: open });
  const showTitleArtLoading = isTitleArtPreparing(analysisState);
  const sharedBody = (
    <div className="max-h-[75vh] overflow-y-auto px-4 pb-4 sm:px-1">
      <AnalysisContent {...analysisState} />
    </div>
  );

  if (layoutMode === "desktop") {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-testid="companion-stats-analysis-dialog"
          className="max-h-[88vh] max-w-4xl gap-0 overflow-hidden"
        >
          <DialogHeader className="px-6 pb-4 pt-6">
            <DialogTitle>
              <AnalyzeStatsTitle showTitleArtLoading={showTitleArtLoading} />
            </DialogTitle>
            <DialogDescription>
              Your real progress, reflected as a fantasy character.
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 pb-6">{sharedBody}</div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        data-testid="companion-stats-analysis-drawer"
        className="max-h-[88dvh] border-border/70 bg-card/96"
      >
        <DrawerHeader className="px-4 pb-3 pt-1 text-left">
          <DrawerTitle>
            <AnalyzeStatsTitle showTitleArtLoading={showTitleArtLoading} />
          </DrawerTitle>
          <DrawerDescription>
            Your real progress, reflected as a fantasy character.
          </DrawerDescription>
        </DrawerHeader>
        {sharedBody}
      </DrawerContent>
    </Drawer>
  );
}
