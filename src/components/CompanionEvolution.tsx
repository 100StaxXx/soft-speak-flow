import { getEvolutionCelebrationCopy } from "@/config/evolutionCelebrationCopy";
import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { haptics } from "@/utils/haptics";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { EvolutionErrorFallback } from "@/components/ErrorFallback";
import { getEvolutionTheme, type EvoTheme, type ParticleStyle } from "@/config/evolutionThemes";
import { logger } from "@/utils/logger";
import { useMotionProfile } from "@/hooks/useMotionProfile";
import { CompanionMotionLayer } from "@/components/companion/motion/CompanionMotionLayer";
import { useCompanionMotionSafe } from "@/contexts/CompanionMotionContext";
import { getVisualStageDisplay } from "@/config/progression";
import type { CompanionMotionEvent } from "@/config/companionMotion";
import { getCompanionHatchVideoUrl } from "@/config/companionHatchVideos";
import { globalAudio } from "@/utils/globalAudio";
import { CompanionImage } from "@/components/CompanionImage";
import { usePresentedVideoFrame } from "@/hooks/usePresentedVideoFrame";
import { CompanionHabitat } from "@/components/companion/CompanionHabitat";
import { shouldContainCompanionSceneImage } from "@/lib/companionImageFocal";

interface CompanionEvolutionProps {
  isEvolving: boolean;
  previousStage: number;
  newStage: number;
  previousImageUrl: string;
  newImageUrl: string;
  /** Canonical portraits are cutouts; scene assets already contain their habitat. */
  newImageRole?: "portrait" | "scene";
  animationVideoUrl?: string | null;
  companionId?: string;
  presetId?: string;
  element?: string;
  onAnimationError?: () => void;
  onPlaybackInterrupted?: () => void;
  onComplete: () => void;
}

type EvolutionPhase = "hold" | "charge" | "conceal" | "strobe" | "apex" | "reveal" | "settle";
type PreloadStatus = "idle" | "loading" | "loaded" | "error";

interface ArtReadiness {
  previous: PreloadStatus;
  next: PreloadStatus;
  ready: boolean;
}

interface MappedHatchVideoPolicyInput {
  isFirstEvolution: boolean;
  presetId?: string | null;
  hatchVideoUrl: string | null;
  disableHatchVideo: boolean;
}

interface SilhouetteStrobePolicyInput {
  hasDualArt: boolean;
  prefersReducedMotion: boolean;
  useHatchVideo: boolean;
}

const FULL_SEQUENCE_MS = {
  hold: 700,
  charge: 2400,
  conceal: 650,
  strobe: 1800,
  apex: 300,
  reveal: 1900,
  settle: 1600,
  dismissBuffer: 1000,
} as const;

const REDUCED_SEQUENCE_MS = {
  hold: 150,
  charge: 280,
  conceal: 150,
  strobe: 0,
  apex: 0,
  reveal: 500,
  settle: 480,
  dismissBuffer: 120,
} as const;

const EMERGENCY_EXIT_DELAY_MS = 15_000;
const IMAGE_PRELOAD_TIMEOUT_MS = 2_000;
const HATCH_FOREGROUND_STAGE_MAX_WIDTH_PX = 560;
const HATCH_FOREGROUND_STAGE_MAX_HEIGHT_PX = 700;
const HATCH_FOREGROUND_STAGE_FALLBACK_ASPECT_RATIO = 1764 / 1172;
const STROBE_BEAT_OFFSETS_MS = [
  0,
  250,
  480,
  690,
  880,
  1050,
  1200,
  1335,
  1455,
  1555,
  1640,
  1710,
] as const;
const STROBE_PULSE_INTERVAL = 4;
const LAST_STROBE_BEAT_INDEX = STROBE_BEAT_OFFSETS_MS.length - 1;

const EVOLUTION_PHASE_COPY: Record<EvolutionPhase, string> = {
  hold: "Resonance detected",
  charge: "Energy converging",
  conceal: "Form taking shape",
  strobe: "Essence synchronizing",
  apex: "Threshold reached",
  reveal: "Evolution complete",
  settle: "Bond ascended",
};

const EVOLUTION_PHASE_ORDER: EvolutionPhase[] = [
  "hold",
  "charge",
  "conceal",
  "strobe",
  "apex",
  "reveal",
  "settle",
];

const shouldUseMappedPresetHatchVideo = ({
  isFirstEvolution,
  presetId,
  hatchVideoUrl,
  disableHatchVideo,
}: MappedHatchVideoPolicyInput): boolean => (
  isFirstEvolution
  && typeof presetId === "string"
  && presetId.trim().length > 0
  && Boolean(hatchVideoUrl)
  && !disableHatchVideo
);

const shouldUseSilhouetteStrobe = ({
  hasDualArt,
  prefersReducedMotion,
  useHatchVideo,
}: SilhouetteStrobePolicyInput): boolean => (
  hasDualArt
  && !prefersReducedMotion
  && !useHatchVideo
);

const log = logger.scope("CompanionEvolution");

const ConvergenceParticles = ({
  phase,
  particleStyle,
  particleCount,
  strobeBeatIndex,
}: {
  phase: EvolutionPhase;
  particleStyle: ParticleStyle;
  particleCount: number;
  strobeBeatIndex: number | null;
}) => {
  const particles = useMemo(
    () =>
      Array.from({ length: particleCount }, (_, index) => ({
        id: index,
        angle: (index / particleCount) * Math.PI * 2,
        startRadius: 190,
      })),
    [particleCount],
  );

  if (phase !== "charge" && phase !== "conceal" && phase !== "strobe" && phase !== "apex") {
    return null;
  }

  const strobeProgress = strobeBeatIndex === null ? 0 : strobeBeatIndex / LAST_STROBE_BEAT_INDEX;
  const targetRadius = phase === "charge"
    ? 40
    : phase === "conceal"
      ? 14
      : phase === "strobe"
        ? Math.max(2, 18 - strobeProgress * 14)
        : 0;
  const targetOpacity = phase === "charge"
    ? 0.74
    : phase === "conceal"
      ? 0.18
      : phase === "strobe"
        ? Math.max(0.08, 0.28 - strobeProgress * 0.14)
        : 0.04;
  const targetScale = phase === "charge"
    ? 0.96
    : phase === "conceal"
      ? 0.18
      : phase === "strobe"
        ? Math.max(0.06, 0.26 - strobeProgress * 0.16)
        : 0.02;

  return (
    <div
      className="absolute inset-0 flex items-center justify-center pointer-events-none"
      data-testid="evolution-convergence-particles"
    >
      {particles.map((particle) => (
        <motion.div
          key={particle.id}
          className={`absolute w-2 h-2 evo-particle evo-particle-${particleStyle}`}
          initial={{
            x: Math.cos(particle.angle) * particle.startRadius,
            y: Math.sin(particle.angle) * particle.startRadius,
            opacity: 0.2,
            scale: 0.65,
          }}
          animate={phase === "charge"
            ? {
              x: Math.cos(particle.angle) * 40,
              y: Math.sin(particle.angle) * 40,
              opacity: targetOpacity,
              scale: targetScale,
            }
            : {
              x: Math.cos(particle.angle) * targetRadius,
              y: Math.sin(particle.angle) * targetRadius,
              opacity: targetOpacity,
              scale: targetScale,
            }}
          transition={{
            duration: phase === "charge" ? 0.82 : phase === "strobe" ? 0.16 : 0.22,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      ))}
    </div>
  );
};

const EvolutionAtmosphere = ({
  phase,
  theme,
  prefersReducedMotion,
  moteCount,
}: {
  phase: EvolutionPhase;
  theme: EvoTheme;
  prefersReducedMotion: boolean;
  moteCount: number;
}) => {
  const orbitMotes = useMemo(
    () => Array.from({ length: moteCount }, (_, index) => ({
      id: index,
      angle: (index / moteCount) * 360 + (index % 3) * 7,
      radius: 34 + (index % 4) * 9,
      size: 2 + (index % 3),
      delay: (index % 6) * 0.18,
    })),
    [moteCount],
  );
  const isGathering = phase === "charge" || phase === "conceal" || phase === "strobe" || phase === "apex";
  const isRevealed = phase === "reveal" || phase === "settle";

  return (
    <div
      className="evo-ascension-atmosphere absolute inset-0 pointer-events-none"
      data-testid="evolution-atmosphere"
      aria-hidden="true"
    >
      <motion.div
        className="evo-aurora evo-aurora-a absolute inset-[-25%]"
        initial={false}
        animate={{
          opacity: phase === "hold" ? 0.2 : isGathering ? 0.58 : 0.42,
          scale: phase === "apex" ? 0.82 : isRevealed ? 1.18 : 1,
          rotate: phase === "apex" ? -8 : isRevealed ? 10 : 0,
        }}
        transition={{ duration: prefersReducedMotion ? 0.2 : 1.2, ease: [0.22, 1, 0.36, 1] }}
        style={{
          background: `conic-gradient(from 205deg at 48% 48%, transparent 0deg, hsl(${theme.glowA} / 0.24) 62deg, transparent 116deg, hsl(${theme.glowB} / 0.18) 214deg, transparent 292deg)`,
        }}
      />
      <motion.div
        className="evo-aurora evo-aurora-b absolute inset-[-20%]"
        initial={false}
        animate={{
          opacity: phase === "hold" ? 0.12 : phase === "apex" ? 0.08 : isRevealed ? 0.44 : 0.28,
          scale: isGathering ? 0.88 : isRevealed ? 1.12 : 1,
          rotate: isRevealed ? -12 : 0,
        }}
        transition={{ duration: prefersReducedMotion ? 0.2 : 1.45, ease: [0.22, 1, 0.36, 1] }}
        style={{
          background: `radial-gradient(ellipse at 52% 46%, hsl(${theme.glowB} / 0.3) 0%, hsl(${theme.glowA} / 0.12) 34%, transparent 66%)`,
        }}
      />

      {!prefersReducedMotion && (
        <>
          <div className="evo-starfield absolute inset-0" />
          <motion.div
            className="evo-orbit-system absolute left-1/2 top-1/2 aspect-square w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2"
            data-testid="evolution-orbit-system"
            initial={false}
            animate={{
              opacity: phase === "hold" ? 0.22 : phase === "apex" ? 0.12 : isRevealed ? 0.55 : 0.72,
              scale: phase === "conceal" ? 0.8 : phase === "apex" ? 0.62 : isRevealed ? 1.08 : 1,
              rotate: phase === "apex" ? 32 : isRevealed ? 58 : 18,
            }}
            transition={{ duration: phase === "apex" ? 0.3 : 1.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="evo-orbit-ring evo-orbit-ring-outer absolute inset-[3%] rounded-full" />
            <div className="evo-orbit-ring evo-orbit-ring-middle absolute inset-[14%] rounded-full" />
            <div className="evo-orbit-ring evo-orbit-ring-inner absolute inset-[27%] rounded-full" />
            {orbitMotes.map((mote) => (
              <span
                key={mote.id}
                className="evo-orbit-mote absolute left-1/2 top-1/2 rounded-full"
                style={{
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  transform: `rotate(${mote.angle}deg) translateX(${mote.radius}cqw)`,
                  animationDelay: `${mote.delay}s`,
                  background: mote.id % 2 === 0 ? `hsl(${theme.glowA})` : theme.flashCore,
                  boxShadow: `0 0 12px ${theme.revealBurstColor}`,
                }}
              />
            ))}
          </motion.div>

          {isRevealed && (
            <div
              className="evo-reveal-rings absolute left-1/2 top-1/2 aspect-square w-[min(82vw,680px)] -translate-x-1/2 -translate-y-1/2"
              data-testid="evolution-reveal-rings"
            >
              <span className="evo-reveal-ring absolute inset-[20%] rounded-full" />
              <span className="evo-reveal-ring absolute inset-[20%] rounded-full [animation-delay:180ms]" />
              <span className="evo-reveal-ring absolute inset-[20%] rounded-full [animation-delay:360ms]" />
            </div>
          )}
        </>
      )}

      <div className="evo-cinematic-vignette absolute inset-0" />
    </div>
  );
};

const EvolutionPhaseBeacon = ({
  phase,
  previousStage,
  newStage,
  isFirstEvolution,
}: {
  phase: EvolutionPhase;
  previousStage: number;
  newStage: number;
  isFirstEvolution: boolean;
}) => {
  const phaseIndex = EVOLUTION_PHASE_ORDER.indexOf(phase);
  const progress = ((phaseIndex + 1) / EVOLUTION_PHASE_ORDER.length) * 100;

  return (
    <motion.div
      className="evo-phase-beacon absolute left-1/2 top-0 z-30 -translate-x-1/2"
      initial={{ opacity: 0, x: "-50%", y: -8 }}
      animate={{ opacity: 1, x: "-50%", y: 0 }}
      transition={{ duration: 0.4 }}
      aria-hidden="true"
      data-testid="evolution-phase-beacon"
    >
      <div className="flex items-center gap-2.5 whitespace-nowrap px-4 py-2.5">
        <span className="evo-beacon-glyph" />
        <span className="text-[0.65rem] font-bold uppercase tracking-[0.24em] text-white/82 sm:text-xs">
          {isFirstEvolution ? "Awakening" : `Ascension ${previousStage} → ${newStage}`}
        </span>
        <span className="h-1 w-1 rounded-full bg-white/35" />
        <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-white/55 sm:text-[0.68rem]">
          {EVOLUTION_PHASE_COPY[phase]}
        </span>
      </div>
      <div className="h-px overflow-hidden bg-white/10">
        <motion.div
          className="h-full origin-left"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={{ background: "linear-gradient(90deg, hsl(var(--evo-glow-a)), hsl(var(--evo-glow-b)), white)" }}
        />
      </div>
    </motion.div>
  );
};

const HatchingOverlay = ({
  phase,
  show,
  flashGlow,
}: {
  phase: EvolutionPhase;
  show: boolean;
  flashGlow: string;
}) => {
  if (!show) return null;

  const isDrawing = phase === "charge" || phase === "conceal";
  const isBursting = phase === "conceal";

  return (
    <div
      className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center"
      data-testid="evolution-hatching-overlay"
    >
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{
          opacity: phase === "hold" ? 0.38 : phase === "charge" ? 0.56 : phase === "conceal" ? 0.22 : 0,
        }}
        transition={{ duration: 0.28 }}
        style={{
          background:
            "radial-gradient(ellipse 60% 72% at 50% 50%, transparent 38%, hsl(40 52% 18% / 0.94) 100%)",
        }}
      />

      <svg className="absolute w-full h-full" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">
        <motion.path
          d="M200 100 L210 150 L195 180 L205 220 L190 280"
          fill="none"
          stroke="hsl(50 100% 82%)"
          strokeWidth="3"
          className={isDrawing ? "evo-crack-path drawing" : "evo-crack-path"}
          initial={{ opacity: 0 }}
          animate={{ opacity: isDrawing ? 1 : 0 }}
          style={{ filter: `drop-shadow(0 0 8px ${flashGlow})` }}
        />
        <motion.path
          d="M200 100 L185 155 L200 190 L180 240 L195 300"
          fill="none"
          stroke="hsl(50 100% 82%)"
          strokeWidth="2"
          className={isDrawing ? "evo-crack-path drawing delay-100" : "evo-crack-path"}
          initial={{ opacity: 0 }}
          animate={{ opacity: isDrawing ? 1 : 0 }}
          style={{ filter: `drop-shadow(0 0 6px ${flashGlow})` }}
        />
        <motion.path
          d="M200 100 L220 140 L210 200 L230 260"
          fill="none"
          stroke="hsl(50 100% 82%)"
          strokeWidth="2"
          className={isDrawing ? "evo-crack-path drawing delay-150" : "evo-crack-path"}
          initial={{ opacity: 0 }}
          animate={{ opacity: isDrawing ? 1 : 0 }}
          style={{ filter: `drop-shadow(0 0 6px ${flashGlow})` }}
        />
      </svg>

      {isBursting && (
        <>
          <motion.div
            className="absolute left-1/2 top-1/2 h-56 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
            initial={{ opacity: 0, scaleY: 0.2 }}
            animate={{ opacity: [0, 1, 0], scaleY: [0.2, 1, 1.25] }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${flashGlow} 45%, transparent 100%)`,
              filter: "blur(6px)",
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 8 }).map((_, index) => (
              <motion.div
                key={index}
                className="absolute h-4 w-3 rounded-sm bg-gradient-to-br from-amber-50 to-amber-200"
                initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
                animate={{
                  x: Math.cos((index / 8) * Math.PI * 2) * 145,
                  y: Math.sin((index / 8) * Math.PI * 2) * 118 + 26,
                  rotate: (index % 2 === 0 ? 1 : -1) * 110,
                  opacity: 0,
                  scale: 0.34,
                }}
                transition={{
                  duration: 0.9,
                  ease: "easeOut",
                  delay: index * 0.015,
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const CompanionEvolutionContent = ({
  isEvolving,
  previousStage,
  newStage,
  previousImageUrl,
  newImageUrl,
  newImageRole = "portrait",
  animationVideoUrl,
  presetId,
  companionId,
  element,
  onAnimationError,
  onComplete,
  onPlaybackInterrupted,
}: CompanionEvolutionProps) => {
  const [phase, setPhase] = useState<EvolutionPhase>("hold");
  const [canDismiss, setCanDismiss] = useState(false);
  const [showEmergencyExit, setShowEmergencyExit] = useState(false);
  const [strobeBeatIndex, setStrobeBeatIndex] = useState<number | null>(null);
  const [artReadiness, setArtReadiness] = useState<ArtReadiness>({
    previous: "idle",
    next: "idle",
    ready: false,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const emergencyTimeoutRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const animationKeyRef = useRef<string | null>(null);
  const dismissHandledRef = useRef(false);
  const hatchVideoRef = useRef<HTMLVideoElement | null>(null);
  const animationVideoRef = useRef<HTMLVideoElement | null>(null);
  const [isHatchVideoMuted, setIsHatchVideoMuted] = useState(() => globalAudio.getMuted());
  const [disableHatchVideo, setDisableHatchVideo] = useState(false);
  const [hatchVideoAspectRatio, setHatchVideoAspectRatio] = useState(
    HATCH_FOREGROUND_STAGE_FALLBACK_ASPECT_RATIO,
  );
  const [hatchVideoViewport, setHatchVideoViewport] = useState(() => ({
    width: typeof window === "undefined" ? HATCH_FOREGROUND_STAGE_MAX_WIDTH_PX : window.innerWidth,
    height: typeof window === "undefined" ? HATCH_FOREGROUND_STAGE_MAX_HEIGHT_PX : window.innerHeight,
  }));
  const [animationVideoReady, setAnimationVideoReady] = useState(Boolean(animationVideoUrl));
  const [animationVideoFailed, setAnimationVideoFailed] = useState(false);
  const [animationVideoEnded, setAnimationVideoEnded] = useState(false);
  const [animationNeedsPlay, setAnimationNeedsPlay] = useState(false);
  const interruptionHandledRef = useRef(false);
  const interruptPlayback = useCallback(() => {
    if (interruptionHandledRef.current) return;
    interruptionHandledRef.current = true;
    (onPlaybackInterrupted ?? onAnimationError)?.();
  }, [onPlaybackInterrupted, onAnimationError]);

  const isFirstEvolution = newStage === 1;
  const { profile, capabilities, signals } = useMotionProfile();
  const { triggerEvent } = useCompanionMotionSafe();
  const prefersReducedMotion = profile === "reduced" || signals.prefersReducedMotion;
  const hatchVideoUrl = useMemo(
    () => getCompanionHatchVideoUrl({ presetId, element }),
    [element, presetId],
  );
  const hasPlayableAnimationVideoUrl = Boolean(animationVideoUrl);
  const useHatchVideo = shouldUseMappedPresetHatchVideo({
    isFirstEvolution,
    presetId,
    hatchVideoUrl,
    disableHatchVideo: disableHatchVideo || hasPlayableAnimationVideoUrl,
  });
  const theme: EvoTheme = useMemo(
    () => getEvolutionTheme(element, isFirstEvolution),
    [element, isFirstEvolution],
  );
  const sequence = prefersReducedMotion ? REDUCED_SEQUENCE_MS : FULL_SEQUENCE_MS;
  const isAnimationRevealPhase = phase === "reveal" || phase === "settle";
  const shouldUseGeneratedAnimationVideo = hasPlayableAnimationVideoUrl && !useHatchVideo;
  const shouldPrepareAnimationVideo = shouldUseGeneratedAnimationVideo && !animationVideoFailed;
  const shouldUseAnimationVideo = shouldUseGeneratedAnimationVideo && animationVideoReady && !animationVideoFailed;
  const showAnimationVideo = shouldUseAnimationVideo && !animationVideoEnded && isAnimationRevealPhase;
  const shouldRenderAnimationVideo = shouldPrepareAnimationVideo;
  const holdStillRevealForAnimation =
    shouldUseGeneratedAnimationVideo && !animationVideoEnded;
  const { presented: animationFramePresented, attach: attachAnimationVideo } = usePresentedVideoFrame(animationVideoRef, animationVideoUrl, shouldRenderAnimationVideo && isEvolving);
  const animationSurfaceVisible = showAnimationVideo && animationFramePresented;
  const canDismissNow = canDismiss && !holdStillRevealForAnimation
    && (!shouldUseGeneratedAnimationVideo || animationVideoEnded);
  const canShowEmergencyExit = showEmergencyExit && !canDismissNow;
  const convergenceParticleCount = Math.max(4, Math.min(12, Math.round(capabilities.maxParticles * 0.5)));
  const ambientMoteCount = Math.max(8, Math.min(18, capabilities.maxParticles));
  const confettiParticleCount = profile === "enhanced"
    ? theme.confettiParticleCount
    : Math.min(theme.confettiParticleCount, 88);
  const evolutionMotionEvent = useMemo<CompanionMotionEvent>(
    () => ({
      id: `evolution-${phase}-${newStage}`,
      type: phase === "reveal" || phase === "settle" ? "evolution_reveal" : "evolution_start",
      intensity: isFirstEvolution || newStage >= 56 ? "heroic" : "medium",
      durationMs: 0,
      createdAt: 0,
      element: element ?? null,
      stage: newStage,
      reason: null,
    }),
    [element, isFirstEvolution, newStage, phase],
  );

  const previousDisplayImageUrl = artReadiness.previous === "loaded" ? previousImageUrl : null;
  const revealDisplayImageUrl = artReadiness.next === "loaded"
    ? newImageUrl
    : artReadiness.previous === "loaded"
      ? previousImageUrl
      : newImageUrl || previousImageUrl;
  const hasDualArt = Boolean(
    previousDisplayImageUrl
      && revealDisplayImageUrl
      && previousDisplayImageUrl !== revealDisplayImageUrl
      && artReadiness.next === "loaded",
  );
  const silhouetteStrobeEnabled = !shouldUseGeneratedAnimationVideo && shouldUseSilhouetteStrobe({
    hasDualArt,
    prefersReducedMotion,
    useHatchVideo,
  });
  const strobeDelayMs = silhouetteStrobeEnabled ? sequence.strobe + sequence.apex : 0;
  const revealDelayMs =
    sequence.hold
    + sequence.charge
    + sequence.conceal
    + strobeDelayMs;
  const strobeTarget = phase === "strobe"
    ? (strobeBeatIndex ?? 0) % 2 === 0
      ? "previous"
      : "next"
    : phase === "apex" || phase === "reveal" || phase === "settle"
      ? "next"
      : "none";
  const strobeProgress = phase === "strobe" && strobeBeatIndex !== null
    ? strobeBeatIndex / LAST_STROBE_BEAT_INDEX
    : phase === "apex"
      ? 1
      : 0;

  const evolutionCopy = getEvolutionCelebrationCopy(newStage, companionId || `${presetId ?? ""}:${element ?? ""}`);
  const anticipationTitle = evolutionCopy.anticipation;
  const celebrationTitle = evolutionCopy.title;
  const celebrationDescription = evolutionCopy.description;
  const previousStageLabel = isFirstEvolution ? "Origin" : getVisualStageDisplay(previousStage);
  const newStageLabel = isFirstEvolution ? "Hatchling" : getVisualStageDisplay(newStage);
  const elementLabel = element?.trim()
    ? `${element.trim().charAt(0).toUpperCase()}${element.trim().slice(1).toLowerCase()} essence`
    : "Cosmic essence";

  const animationVideoReadyForCinematic =
    !shouldUseGeneratedAnimationVideo || animationVideoReady;
  const shouldStartCinematic =
    artReadiness.ready && animationVideoReadyForCinematic && !animationVideoFailed;
  const previousImageUsesContainedScene = shouldContainCompanionSceneImage(previousDisplayImageUrl);
  const previousImageFit = previousImageUsesContainedScene
    ? "contain"
    : isFirstEvolution
      ? "portrait"
      : "cover";
  // Both canonical cutouts and explicit scene assets must remain fully visible.
  const revealImageFit = "contain" as const;
  const hatchVideoStageAspectRatio =
    Number.isFinite(hatchVideoAspectRatio) && hatchVideoAspectRatio > 0
      ? hatchVideoAspectRatio
      : HATCH_FOREGROUND_STAGE_FALLBACK_ASPECT_RATIO;
  const safeHatchVideoViewportWidth = hatchVideoViewport.width > 0
    ? hatchVideoViewport.width
    : HATCH_FOREGROUND_STAGE_MAX_WIDTH_PX;
  const safeHatchVideoViewportHeight = hatchVideoViewport.height > 0
    ? hatchVideoViewport.height
    : HATCH_FOREGROUND_STAGE_MAX_HEIGHT_PX;
  const hatchVideoStageMaxHeightPx = Math.min(
    safeHatchVideoViewportHeight * 0.78,
    HATCH_FOREGROUND_STAGE_MAX_HEIGHT_PX,
  );
  const hatchVideoStageWidthPx = Math.min(
    safeHatchVideoViewportWidth * 0.92,
    HATCH_FOREGROUND_STAGE_MAX_WIDTH_PX,
    hatchVideoStageMaxHeightPx * hatchVideoStageAspectRatio,
  );
  const hatchVideoStageWidth = `${Math.round(hatchVideoStageWidthPx * 100) / 100}px`;
  const hatchVideoStageMaxHeight = `${Math.round(hatchVideoStageMaxHeightPx * 100) / 100}px`;

  useEffect(() => {
    setDisableHatchVideo(false);
  }, [element, isEvolving, newImageUrl, presetId, previousImageUrl]);

  useEffect(() => {
    setAnimationVideoReady(Boolean(animationVideoUrl));
    setAnimationVideoFailed(false);
    interruptionHandledRef.current = false;
    setAnimationVideoEnded(false);
    setAnimationNeedsPlay(false);

    const videoElement = animationVideoRef.current;
    if (videoElement) {
      videoElement.pause();
      videoElement.currentTime = 0;
    }
  }, [animationVideoUrl, isEvolving]);

  useEffect(() => {
    return globalAudio.subscribe((muted) => {
      setIsHatchVideoMuted(muted);
    });
  }, []);

  useEffect(() => {
    if (!hatchVideoRef.current) return;
    hatchVideoRef.current.muted = isHatchVideoMuted;
  }, [isHatchVideoMuted, useHatchVideo]);

  useEffect(() => {
    setHatchVideoAspectRatio(HATCH_FOREGROUND_STAGE_FALLBACK_ASPECT_RATIO);
  }, [hatchVideoUrl]);

  useEffect(() => {
    if (!useHatchVideo || typeof window === "undefined") return;

    const updateHatchVideoViewport = () => {
      setHatchVideoViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    updateHatchVideoViewport();
    window.addEventListener("resize", updateHatchVideoViewport);
    window.addEventListener("orientationchange", updateHatchVideoViewport);

    return () => {
      window.removeEventListener("resize", updateHatchVideoViewport);
      window.removeEventListener("orientationchange", updateHatchVideoViewport);
    };
  }, [useHatchVideo]);

  useEffect(() => {
    const videoElement = animationVideoRef.current;
    if (!shouldPrepareAnimationVideo || !videoElement) return;

    videoElement.muted = true;
    videoElement.playsInline = true;
    videoElement.preload = "auto";

    try {
      videoElement.currentTime = 0;
    } catch {
      // Some mobile browsers only allow seeking after metadata is available.
    }
  }, [animationVideoUrl, shouldPrepareAnimationVideo]);

  const handleAnimationPlayError = useCallback((error: unknown) => {
    const name = error && typeof error === "object" && "name" in error ? error.name : null;
    // iOS can require a fresh gesture after app switching or in Low Power Mode.
    // That is not a failed render: keep the finished video available to play.
    if (name === "NotAllowedError" || name === "AbortError") {
      setAnimationNeedsPlay(true);
      return;
    }
    log.warn("Evolution animation video playback failed", {
      animationVideoUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    setAnimationVideoFailed(true);
    interruptPlayback();
  }, [animationVideoUrl, interruptPlayback]);

  useEffect(() => {
    const videoElement = animationVideoRef.current;
    if (!showAnimationVideo || !videoElement) return;
    let active = true;

    videoElement.muted = true;
    videoElement.playsInline = true;
    try {
      videoElement.currentTime = 0;
    } catch {
      // Playback can still begin from the initial frame if early seeking is blocked.
    }

    void videoElement.play().catch((error) => {
      if (active) handleAnimationPlayError(error);
    });
    return () => { active = false; };
  }, [handleAnimationPlayError, showAnimationVideo]);

  useEffect(() => {
    if (!isEvolving) {
      animationKeyRef.current = null;
      setStrobeBeatIndex(null);
      return;
    }

    let active = true;
    let previousSettled = !previousImageUrl;
    let nextSettled = !newImageUrl;

    setArtReadiness({
      previous: previousImageUrl ? "loading" : "error",
      next: newImageUrl ? "loading" : "error",
      ready: false,
    });

    const maybeComplete = () => {
      if (!active || (!previousSettled || !nextSettled)) return;

      setArtReadiness((current) => ({
        ...current,
        ready: true,
      }));
    };

    const markSettled = (kind: "previous" | "next", status: Exclude<PreloadStatus, "idle" | "loading">) => {
      if (!active) return;

      setArtReadiness((current) => ({
        ...current,
        [kind]: status,
      }));

      if (kind === "previous") {
        previousSettled = true;
      } else {
        nextSettled = true;
      }

      maybeComplete();
    };

    const preload = (url: string | null | undefined, kind: "previous" | "next") => {
      if (!url) {
        markSettled(kind, "error");
        return;
      }

      const image = new Image();
      image.onload = () => markSettled(kind, "loaded");
      image.onerror = () => markSettled(kind, "error");
      image.src = url;
    };

    preload(previousImageUrl, "previous");
    preload(newImageUrl, "next");

    const timeoutId = window.setTimeout(() => {
      if (!active) return;

      setArtReadiness((current) => ({
        previous: current.previous === "loading" ? "error" : current.previous,
        next: current.next === "loading" ? "error" : current.next,
        ready: true,
      }));
      previousSettled = true;
      nextSettled = true;
    }, IMAGE_PRELOAD_TIMEOUT_MS);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [isEvolving, newImageUrl, previousImageUrl]);

  useEffect(() => {
    if (!isEvolving || !shouldStartCinematic) return;

    const animationKey = [
      previousStage,
      newStage,
      previousImageUrl,
      newImageUrl,
      animationVideoUrl ?? "none",
      presetId ?? "none",
      useHatchVideo ? "video" : "legacy",
      prefersReducedMotion ? "reduced" : "full",
    ].join("::");

    if (animationKeyRef.current === animationKey) return;
    animationKeyRef.current = animationKey;
    dismissHandledRef.current = false;

    const queueTimeout = (callback: () => void, delay: number) => {
      const timeoutId = window.setTimeout(callback, delay);
      timersRef.current.push(timeoutId);
      return timeoutId;
    };

    setPhase("hold");
    setCanDismiss(false);
    setShowEmergencyExit(false);
    setStrobeBeatIndex(null);

    emergencyTimeoutRef.current = window.setTimeout(() => {
      log.info("Evolution modal timeout reached, showing emergency exit");
      setShowEmergencyExit(true);
    }, EMERGENCY_EXIT_DELAY_MS);

    // A finished cinematic already contains the complete transformation. Do not
    // precede it with the legacy lightning/strobe reveal or expose the final art.
    if (shouldUseGeneratedAnimationVideo) {
      setPhase("reveal");
      setCanDismiss(true);
      return () => {
        if (emergencyTimeoutRef.current) {
          window.clearTimeout(emergencyTimeoutRef.current);
          emergencyTimeoutRef.current = null;
        }
      };
    }

    if (useHatchVideo) {
      const videoElement = hatchVideoRef.current;
      if (!videoElement || !hatchVideoUrl) {
        setDisableHatchVideo(true);
        animationKeyRef.current = null;
        return;
      }

      const handleVideoEnded = () => {
        setPhase("settle");
        setCanDismiss(true);
        haptics.medium();
      };

      const handleVideoError = () => {
        log.warn("Hatch video failed, falling back to legacy hatch visuals", {
          hatchVideoUrl,
        });
        setDisableHatchVideo(true);
        animationKeyRef.current = null;
      };

      videoElement.addEventListener("ended", handleVideoEnded);
      videoElement.addEventListener("error", handleVideoError);

      void (async () => {
        try {
          await globalAudio.ensureReady();
          videoElement.currentTime = 0;
          videoElement.muted = isHatchVideoMuted;
          await videoElement.play();
          haptics.light();
        } catch (error) {
          log.warn("Unmuted hatch video autoplay failed, retrying muted", {
            hatchVideoUrl,
            error: error instanceof Error ? error.message : String(error),
          });

          try {
            videoElement.currentTime = 0;
            videoElement.muted = true;
            await videoElement.play();
            haptics.light();
          } catch (retryError) {
            log.warn("Muted hatch video autoplay failed, falling back to legacy hatch visuals", {
              hatchVideoUrl,
              error: retryError instanceof Error ? retryError.message : String(retryError),
            });
            setDisableHatchVideo(true);
            animationKeyRef.current = null;
          }
        }
      })();

      return () => {
        videoElement.pause();
        videoElement.removeEventListener("ended", handleVideoEnded);
        videoElement.removeEventListener("error", handleVideoError);
        if (emergencyTimeoutRef.current) {
          window.clearTimeout(emergencyTimeoutRef.current);
          emergencyTimeoutRef.current = null;
        }
      };
    }

    queueTimeout(() => {
      setPhase("charge");
      haptics.light();
    }, sequence.hold);

    queueTimeout(() => {
      setPhase("conceal");
      haptics.heavy();

      if (!prefersReducedMotion) {
        containerRef.current?.classList.add("animate-evolution-pulse-hit");
        queueTimeout(() => {
          containerRef.current?.classList.remove("animate-evolution-pulse-hit");
        }, 600);
      }
    }, sequence.hold + sequence.charge);

    if (silhouetteStrobeEnabled) {
      const strobeStartMs = sequence.hold + sequence.charge + sequence.conceal;

      queueTimeout(() => {
        setPhase("strobe");
        setStrobeBeatIndex(0);
      }, strobeStartMs);

      STROBE_BEAT_OFFSETS_MS.slice(1).forEach((offset, index) => {
        const nextBeatIndex = index + 1;
        queueTimeout(() => {
          setStrobeBeatIndex(nextBeatIndex);

          if ((nextBeatIndex + 1) % STROBE_PULSE_INTERVAL === 0) {
            haptics.medium();
          }
        }, strobeStartMs + offset);
      });

      queueTimeout(() => {
        setPhase("apex");
        setStrobeBeatIndex(LAST_STROBE_BEAT_INDEX);
        haptics.heavy();
      }, strobeStartMs + sequence.strobe);
    }

    queueTimeout(() => {
      setStrobeBeatIndex(null);
      setPhase("reveal");
      triggerEvent({
        type: "evolution_reveal",
        intensity: isFirstEvolution || newStage >= 56 ? "heroic" : "medium",
        element: element ?? null,
        stage: newStage,
      });

      if (!prefersReducedMotion) {
        confetti({
          particleCount: confettiParticleCount,
          spread: theme.confettiSpread,
          origin: { y: 0.52 },
          colors: theme.confettiColors,
          ticks: 340,
          gravity: theme.confettiGravity,
          scalar: isFirstEvolution ? 1.4 : 1.22,
          drift: 0,
        });
        haptics.medium();
      }
    }, revealDelayMs);

    queueTimeout(() => {
      setPhase("settle");
    }, revealDelayMs + sequence.reveal);

    queueTimeout(() => {
      setCanDismiss(true);
    }, revealDelayMs + sequence.reveal + sequence.dismissBuffer);

    return () => {
      timersRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
      timersRef.current = [];
      if (emergencyTimeoutRef.current) {
        window.clearTimeout(emergencyTimeoutRef.current);
        emergencyTimeoutRef.current = null;
      }
      containerRef.current?.classList.remove("animate-evolution-pulse-hit");
    };
  }, [
    shouldStartCinematic,
    shouldUseGeneratedAnimationVideo,
    confettiParticleCount,
    element,
    isEvolving,
    isFirstEvolution,
    newImageUrl,
    animationVideoUrl,
    newStage,
    presetId,
    prefersReducedMotion,
    previousImageUrl,
    previousStage,
    revealDelayMs,
    sequence,
    silhouetteStrobeEnabled,
    theme,
    triggerEvent,
    useHatchVideo,
    hatchVideoUrl,
    isHatchVideoMuted,
  ]);

  useEffect(() => () => {
    timersRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
    if (emergencyTimeoutRef.current) {
      window.clearTimeout(emergencyTimeoutRef.current);
    }
  }, []);

  const finishEvolution = useCallback(() => {
    if (dismissHandledRef.current) return;
    dismissHandledRef.current = true;

    if (emergencyTimeoutRef.current) {
      window.clearTimeout(emergencyTimeoutRef.current);
      emergencyTimeoutRef.current = null;
    }

    window.dispatchEvent(new CustomEvent("companion-evolved"));
    window.dispatchEvent(new CustomEvent("evolution-complete"));
    window.dispatchEvent(new CustomEvent("evolution-modal-closed"));

    onComplete();
  }, [onComplete]);

  const handleDismiss = (event: React.MouseEvent) => {
    if (!canDismissNow) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    finishEvolution();
  };

  const handleEmergencyExit = () => {
    log.info("Emergency exit triggered");
    if (shouldUseGeneratedAnimationVideo && !animationVideoEnded) {
      interruptPlayback();
      return;
    }
    finishEvolution();
  };

  const handleHatchVideoLoadedMetadata = useCallback((event: SyntheticEvent<HTMLVideoElement>) => {
    const { videoHeight, videoWidth } = event.currentTarget;

    if (videoWidth <= 0 || videoHeight <= 0) return;

    setHatchVideoAspectRatio(videoWidth / videoHeight);
  }, []);

  if (!isEvolving) return null;

  if (!artReadiness.ready) {
    return null;
  }

  if (shouldUseGeneratedAnimationVideo && animationVideoFailed) {
    return null;
  }

  return (
    <AnimatePresence mode="wait">
      {isEvolving && (
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          role="alertdialog"
          aria-labelledby="evolution-title"
          aria-describedby="evolution-description"
          className={`evo-cinematic-root fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden gpu-layer ${canDismissNow ? "cursor-pointer" : ""}`}
          onClick={handleDismiss}
          onTouchStart={(event) => !canDismissNow && event.preventDefault()}
          data-phase={phase}
          data-reduced-motion={prefersReducedMotion ? "true" : "false"}
          style={{
            pointerEvents: "auto",
            touchAction: canDismissNow ? "auto" : "none",
            background: phase === "apex"
              ? "radial-gradient(circle at center, rgba(0, 0, 0, 0.98) 0%, rgba(0, 0, 0, 1) 62%, black 100%)"
              : isFirstEvolution
                ? "radial-gradient(circle at center, rgba(58, 44, 6, 0.82) 0%, rgba(0, 0, 0, 0.96) 66%, black 100%)"
                : "radial-gradient(circle at center, rgba(8, 10, 22, 0.82) 0%, rgba(0, 0, 0, 0.96) 70%, black 100%)",
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
            paddingLeft: "env(safe-area-inset-left)",
            paddingRight: "env(safe-area-inset-right)",
            ["--evo-glow-a" as string]: theme.glowA,
            ["--evo-glow-b" as string]: theme.glowB,
          }}
        >
          <div className="sr-only" aria-live="assertive" aria-atomic="true">
            <h1 id="evolution-title">Companion evolution</h1>
            <p id="evolution-description">
              {holdStillRevealForAnimation
                ? isFirstEvolution ? "Your companion is hatching." : "Your companion is evolving."
                : (phase === "reveal" || phase === "settle")
                ? celebrationDescription
                : EVOLUTION_PHASE_COPY[phase]}
            </p>
          </div>

          <EvolutionAtmosphere
            phase={phase}
            theme={theme}
            prefersReducedMotion={prefersReducedMotion}
            moteCount={ambientMoteCount}
          />

          {!useHatchVideo && (
            <EvolutionPhaseBeacon
              phase={phase}
              previousStage={previousStage}
              newStage={newStage}
              isFirstEvolution={isFirstEvolution}
            />
          )}

          <motion.div
            className="absolute inset-[-10%] pointer-events-none"
            initial={false}
            animate={{
              opacity: phase === "hold"
                ? 0.18
                : phase === "charge"
                  ? 0.32
                  : phase === "conceal"
                    ? 0.68
                    : phase === "strobe"
                      ? 0.62 + strobeProgress * 0.12
                      : phase === "apex"
                        ? 0.94
                        : 0.46,
              scale: phase === "conceal"
                ? 1.08
                : phase === "strobe"
                  ? 1.04 + strobeProgress * 0.08
                  : phase === "apex"
                    ? 1.24
                    : 1,
            }}
            transition={{ duration: phase === "strobe" ? 0.16 : 0.35 }}
            style={{
              background: `radial-gradient(circle at 50% 45%, hsl(${theme.glowA} / ${0.2 * theme.glowStrength}) 0%, hsl(${theme.glowB} / ${0.14 * theme.glowStrength}) 38%, transparent 72%)`,
            }}
          />

          {silhouetteStrobeEnabled && (phase === "strobe" || phase === "apex") && (
            <>
              <motion.div
                className="absolute inset-0 pointer-events-none evo-cinematic-eclipse"
                initial={false}
                animate={{
                  opacity: phase === "apex" ? 1 : 0.54 + strobeProgress * 0.18,
                  scale: phase === "apex" ? 1.16 : 0.98 + strobeProgress * 0.08,
                }}
                transition={{ duration: phase === "strobe" ? 0.18 : 0.16 }}
              />
              {phase === "apex" && (
                <motion.div
                  className="absolute inset-0 pointer-events-none evo-cinematic-apex-blackout"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.14 }}
                />
              )}
            </>
          )}

          {!shouldUseGeneratedAnimationVideo && !prefersReducedMotion && (phase === "reveal" || phase === "settle") && (
            <motion.div
              className="absolute inset-0 pointer-events-none evo-glow"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{
                opacity: [0.25 * theme.glowStrength, 0.42 * theme.glowStrength, 0.25 * theme.glowStrength],
                scale: [1, 1.08, 1],
              }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          {!useHatchVideo && !shouldUseGeneratedAnimationVideo && (
            <CompanionMotionLayer
              variant="evolution"
              stage={newStage}
              element={element}
              event={evolutionMotionEvent}
              className="absolute inset-0 z-[1]"
            />
          )}

          {!useHatchVideo && !shouldUseGeneratedAnimationVideo && !prefersReducedMotion && (
            <ConvergenceParticles
              phase={phase}
              particleStyle={theme.particleStyle}
              particleCount={convergenceParticleCount}
              strobeBeatIndex={strobeBeatIndex}
            />
          )}

          {!useHatchVideo && !shouldUseGeneratedAnimationVideo && isFirstEvolution && (
            <HatchingOverlay
              phase={phase}
              show={phase === "charge" || phase === "conceal"}
              flashGlow={theme.flashGlow}
            />
          )}

          {useHatchVideo && hatchVideoUrl && (
            <div className="absolute inset-0 z-[3] overflow-hidden bg-black" data-testid="evolution-hatch-video-layer">
              <div className="relative flex h-full w-full items-center justify-center px-4 py-10 sm:px-6">
                <div
                  className="relative overflow-hidden rounded-[2rem] border border-white/12 bg-black shadow-[0_0_48px_rgba(0,0,0,0.45)]"
                  data-testid="evolution-hatch-video-stage"
                  style={{
                    width: hatchVideoStageWidth,
                    maxHeight: hatchVideoStageMaxHeight,
                    aspectRatio: `${hatchVideoStageAspectRatio}`,
                  }}
                >
                  <video
                    ref={hatchVideoRef}
                    src={hatchVideoUrl}
                    className="h-full w-full bg-black object-contain"
                    playsInline
                    preload="auto"
                    muted={isHatchVideoMuted}
                    data-testid="evolution-hatch-video"
                    onLoadedMetadata={handleHatchVideoLoadedMetadata}
                  />
                </div>
              </div>
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: "linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0.24) 100%)",
                }}
              />
            </div>
          )}

          <div className="evo-cinematic-content relative z-10 flex w-full max-w-5xl flex-col items-center justify-center gap-5 px-5 sm:gap-7 sm:px-6">
            <AnimatePresence mode="wait">
              {!useHatchVideo && (phase === "hold" || phase === "charge" || phase === "conceal") && (
                <motion.div
                  key={`anticipation-${phase}`}
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 1.02, y: -10 }}
                  transition={{ duration: 0.28 }}
                  className="evo-anticipation-copy text-center"
                >
                  <p className="mb-3 text-[0.62rem] font-bold uppercase tracking-[0.42em] text-white/45 sm:text-xs">
                    Evolution in progress
                  </p>
                  <h2
                    className="text-2xl font-black tracking-[0.14em] text-white sm:text-4xl sm:tracking-[0.18em] md:text-5xl"
                    style={{
                      textShadow: `0 0 28px hsl(${theme.glowA}), 0 0 56px hsl(${theme.glowB} / 0.48)`,
                    }}
                  >
                    {anticipationTitle}
                  </h2>
                  <p
                    className="mt-3 text-sm font-medium uppercase tracking-[0.28em] text-white/70 sm:text-base"
                  >
                    {phase === "hold" ? "A new form is drawing near" : "The transformation takes shape"}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {!useHatchVideo && (
              <div
                className="evo-art-stage-shell relative flex w-full items-center justify-center"
                style={{
                  minHeight: "min(50dvh, 470px)",
                }}
              >
                <motion.div
                  className="evo-art-stage relative flex w-full max-w-[580px] items-center justify-center"
                  data-testid="evolution-art-stage"
                  data-art-presentation={hasDualArt ? "swap" : "single"}
                  data-strobe-enabled={silhouetteStrobeEnabled ? "true" : "false"}
                  data-strobe-beat={strobeBeatIndex === null ? "-1" : String(strobeBeatIndex)}
                  data-strobe-target={strobeTarget}
                  style={{
                    height: "min(50dvh, 470px)",
                    ["--evo-strobe-duration" as string]: `${sequence.strobe / 1000}s`,
                    ["--evo-strobe-progress" as string]: strobeProgress.toFixed(3),
                  }}
                  initial={false}
                  animate={{
                    scale: phase === "hold"
                      ? 1
                      : phase === "charge"
                        ? 1.03
                        : phase === "conceal"
                          ? 1.07
                          : phase === "strobe"
                            ? 1.07 + strobeProgress * 0.02
                            : phase === "apex"
                              ? 1.12
                              : phase === "reveal"
                                ? 1.03
                                : 1,
                    y: phase === "apex" ? -4 : 0,
                  }}
                  transition={{
                    duration: phase === "strobe" ? 0.16 : phase === "apex" ? 0.22 : 0.32,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                <div className="evo-stage-portal absolute inset-[-8%] pointer-events-none" aria-hidden="true">
                  <span className="evo-stage-portal-ring evo-stage-portal-ring-outer absolute inset-[1%] rounded-[2.75rem]" />
                  <span className="evo-stage-portal-ring evo-stage-portal-ring-inner absolute inset-[5%] rounded-[2.4rem]" />
                  <span className="evo-stage-corner evo-stage-corner-tl" />
                  <span className="evo-stage-corner evo-stage-corner-tr" />
                  <span className="evo-stage-corner evo-stage-corner-bl" />
                  <span className="evo-stage-corner evo-stage-corner-br" />
                </div>
                <motion.div
                  className="absolute inset-[10%] rounded-full pointer-events-none"
                  initial={false}
                  animate={{
                    opacity: shouldUseGeneratedAnimationVideo ? 0 : phase === "conceal"
                      ? 0.95
                      : phase === "strobe"
                        ? 0.46 + strobeProgress * 0.24
                      : phase === "apex"
                        ? 0.14
                      : phase === "reveal"
                        ? 0.78
                        : phase === "charge"
                          ? 0.28
                          : 0,
                    scale: phase === "conceal"
                      ? 1.24
                      : phase === "strobe"
                        ? 1 + strobeProgress * 0.18
                        : phase === "apex"
                          ? 0.86
                          : phase === "reveal"
                            ? 1.48
                            : 0.72,
                  }}
                  transition={{
                    duration: phase === "conceal" ? sequence.conceal / 1000 : phase === "strobe" ? 0.16 : 0.42,
                    ease: "easeOut",
                  }}
                  style={{
                    background: `radial-gradient(circle, ${theme.flashCore} 0%, ${theme.flashGlow} 35%, transparent 72%)`,
                    filter: "blur(18px)",
                    mixBlendMode: "screen",
                  }}
                />

                {silhouetteStrobeEnabled && phase === "strobe" && (
                  <motion.div
                    className="absolute inset-[10%] rounded-full pointer-events-none evo-cinematic-bloom"
                    initial={false}
                    animate={{
                      opacity: 0.26 + strobeProgress * 0.18,
                      scale: 0.94 + strobeProgress * 0.18,
                    }}
                    transition={{ duration: 0.16 }}
                    style={{
                      background: `radial-gradient(circle, ${theme.flashCore} 0%, ${theme.flashGlow} 42%, transparent 74%)`,
                      filter: "blur(22px)",
                      mixBlendMode: "screen",
                    }}
                  />
                )}

                {!shouldUseGeneratedAnimationVideo && !prefersReducedMotion && phase === "reveal" && (
                  <motion.div
                    className="absolute inset-[8%] pointer-events-none overflow-hidden rounded-[2rem] evo-cinematic-reveal-sweep"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1.15, ease: "easeOut" }}
                  >
                    <motion.div
                      className="absolute inset-y-0 w-[70%]"
                      initial={{ x: "-120%" }}
                      animate={{ x: "215%" }}
                      transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
                      style={{
                        background:
                          "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.6) 48%, transparent 100%)",
                        filter: "blur(9px)",
                      }}
                    />
                  </motion.div>
                )}

                {hasDualArt && previousDisplayImageUrl && (
                  <motion.div
                    key={`previous-art-${previousDisplayImageUrl}`}
                    data-testid="evolution-previous-art"
                    className="evo-companion-frame absolute inset-0 overflow-hidden rounded-[2rem]"
                    initial={false}
                    animate={shouldUseGeneratedAnimationVideo ? {
                      opacity: !animationFramePresented && !animationVideoEnded ? 1 : 0,
                      scale: 1, filter: "none",
                    } : {
                      opacity: phase === "reveal" || phase === "settle"
                        ? 0
                        : phase === "apex"
                          ? 0.02
                        : phase === "strobe"
                            ? strobeTarget === "previous"
                              ? 0.68
                              : 0.3
                            : 1,
                      scale: phase === "hold"
                        ? 1
                        : phase === "charge"
                          ? 1.05
                          : phase === "conceal"
                            ? 1.1
                            : phase === "strobe"
                              ? strobeTarget === "previous"
                                ? 1.1 + strobeProgress * 0.02
                                : 1.13 + strobeProgress * 0.02
                              : phase === "apex"
                                ? 1.16
                                : 1.09,
                      filter: phase === "conceal"
                        ? "brightness(0) saturate(0) contrast(1.48) blur(4px)"
                        : phase === "strobe"
                          ? strobeTarget === "previous"
                            ? "brightness(0) saturate(0) contrast(1.52) blur(4px)"
                            : "brightness(0) saturate(0) contrast(1.7) blur(7px)"
                          : phase === "apex"
                            ? "brightness(0) saturate(0) contrast(2) blur(10px)"
                        : phase === "charge"
                          ? "brightness(1.14) saturate(1.12) contrast(1.02) blur(0px)"
                          : "brightness(1) saturate(1) contrast(1) blur(0px)",
                    }}
                    transition={{
                      duration: phase === "conceal" ? sequence.conceal / 1000 : phase === "strobe" ? 0.16 : 0.34,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      border: `2px solid hsl(${theme.glowA} / 0.34)`,
                      boxShadow: `0 0 28px hsl(${theme.glowA} / 0.24)`,
                    }}
                  >
                    <CompanionHabitat element={element} stage={previousStage} />
                    <CompanionImage
                      src={previousDisplayImageUrl}
                      alt={`Companion before evolving at stage ${previousStage}`}
                      fit={previousImageFit}
                      containerAspectRatio={580 / 470}
                      className="relative rounded-[2rem] shadow-2xl"
                    />
                  </motion.div>
                )}

                {revealDisplayImageUrl ? (
                  <motion.div
                    key={`reveal-art-${revealDisplayImageUrl}`}
                    data-testid="evolution-reveal-art"
                    aria-hidden={shouldUseGeneratedAnimationVideo && !animationVideoEnded}
                    data-hold-for-animation={holdStillRevealForAnimation ? "true" : "false"}
                    className="evo-companion-frame absolute inset-0 overflow-hidden rounded-[2rem]"
                    initial={false}
                    animate={shouldUseGeneratedAnimationVideo
                      ? { opacity: animationVideoEnded ? 1 : 0, scale: 1, filter: "none", y: 0 }
                      : hasDualArt
                      ? {
                        opacity: phase === "reveal" || phase === "settle"
                          ? 1
                          : phase === "apex"
                            ? 0.28
                            : phase === "strobe"
                              ? strobeTarget === "next"
                                ? 0.68
                                : 0.3
                              : 0,
                        scale: phase === "strobe"
                          ? strobeTarget === "next"
                            ? 1.11 + strobeProgress * 0.02
                            : 1.14 + strobeProgress * 0.02
                          : phase === "apex"
                            ? 1.14
                            : phase === "reveal"
                              ? 1.08
                              : phase === "settle"
                                ? 1
                                : 1.16,
                        filter: phase === "reveal"
                          ? "brightness(1.16) saturate(1.08) contrast(1.05) blur(0px)"
                          : phase === "settle"
                            ? "brightness(1) saturate(1) contrast(1) blur(0px)"
                            : phase === "apex"
                              ? "brightness(0) saturate(0) contrast(1.8) blur(6px)"
                              : phase === "strobe"
                                ? strobeTarget === "next"
                                  ? "brightness(0) saturate(0) contrast(1.54) blur(4px)"
                                  : "brightness(0) saturate(0) contrast(1.72) blur(7px)"
                                : "brightness(0) saturate(0) contrast(1.7) blur(10px)",
                        y: phase === "reveal" ? -8 : phase === "settle" ? 0 : 4,
                      }
                      : {
                        opacity: 1,
                        scale: phase === "hold"
                          ? 1
                          : phase === "charge"
                            ? 1.03
                            : phase === "conceal"
                              ? 1.08
                              : phase === "reveal"
                                ? 1.05
                                : 1,
                        filter: phase === "conceal"
                          ? "brightness(0) saturate(0) contrast(1.45) blur(5px)"
                          : phase === "reveal"
                            ? "brightness(1.14) saturate(1.1) contrast(1.04) blur(0px)"
                            : phase === "charge"
                              ? "brightness(1.08) saturate(1.05) contrast(1.02) blur(0px)"
                              : "brightness(1) saturate(1) contrast(1) blur(0px)",
                      }}
                    transition={{
                      duration:
                        phase === "reveal"
                          ? sequence.reveal / 1000
                          : phase === "conceal"
                            ? sequence.conceal / 1000
                            : phase === "apex"
                              ? 0.22
                            : phase === "strobe"
                              ? 0.16
                            : 0.34,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      border: `3px solid hsl(${theme.glowA} / ${phase === "reveal" || phase === "settle" ? 0.62 : 0.24})`,
                      boxShadow:
                        phase === "reveal" || phase === "settle"
                          ? `0 0 54px ${theme.revealBurstColor}, inset 0 0 26px hsl(${theme.glowB} / 0.18)`
                          : `0 0 24px hsl(${theme.glowA} / 0.18)`,
                    }}
                  >
                    {newImageRole === "portrait" && <CompanionHabitat element={element} stage={newStage} />}
                    <CompanionImage
                      src={revealDisplayImageUrl}
                      alt={`Companion after evolving at stage ${newStage}`}
                      fit={revealImageFit}
                      containerAspectRatio={580 / 470}
                      className="relative rounded-[2rem] shadow-2xl"
                    />
                  </motion.div>
                ) : (
                  <div
                    className="absolute inset-0 flex items-center justify-center rounded-[2rem] border border-white/10 bg-white/5 text-white/70"
                    data-testid="evolution-art-fallback"
                  >
                    Evolution complete
                  </div>
                )}

                {shouldRenderAnimationVideo && animationVideoUrl && (
                  <video
                    ref={attachAnimationVideo}
                    src={animationVideoUrl}
                    className="absolute inset-0 z-[4] h-full w-full rounded-[2rem] bg-black object-contain shadow-2xl transition-opacity duration-500"
                    aria-hidden={!showAnimationVideo}
                    muted
                    playsInline
                    preload="auto"
                    data-testid="evolution-animation-video"
                    data-animation-ready={animationVideoReady ? "true" : "false"}
                    data-animation-failed={animationVideoFailed ? "true" : "false"}
                    data-animation-ended={animationVideoEnded ? "true" : "false"}
                    data-animation-visible={animationSurfaceVisible ? "true" : "false"}
                    onCanPlay={() => setAnimationVideoReady(true)}
                    onLoadedData={() => setAnimationVideoReady(true)}
                    onPlaying={() => setAnimationNeedsPlay(false)}
                    onPause={(event) => {
                      if (!event.currentTarget.ended) setAnimationNeedsPlay(true);
                    }}
                    onEnded={() => {
                      setAnimationVideoEnded(true);
                      setPhase("settle");
                    }}
                    onError={() => {
                      log.warn("Evolution animation video failed during reveal", {
                        animationVideoUrl,
                      });
                      setAnimationVideoFailed(true);
                      interruptPlayback();
                    }}
                    style={{
                      opacity: animationSurfaceVisible ? 1 : 0,
                      pointerEvents: "none",
                      border: showAnimationVideo
                        ? `3px solid hsl(${theme.glowA} / ${phase === "reveal" || phase === "settle" ? 0.62 : 0.24})`
                        : "3px solid transparent",
                      boxShadow:
                        showAnimationVideo && (phase === "reveal" || phase === "settle")
                          ? `0 0 54px ${theme.revealBurstColor}, inset 0 0 26px hsl(${theme.glowB} / 0.18)`
                          : "none",
                    }}
                  />
                )}

                {showAnimationVideo && animationNeedsPlay && (
                  <button
                    type="button"
                    className="absolute inset-x-8 bottom-8 z-10 min-h-12 rounded-full border border-white/40 bg-black/80 px-5 py-3 font-semibold text-white shadow-lg"
                    onTouchStart={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      void animationVideoRef.current?.play().catch(handleAnimationPlayError);
                    }}
                  >
                    Play animation
                  </button>
                )}

                {!shouldUseGeneratedAnimationVideo && (phase === "reveal" || phase === "settle") && (
                  <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                    <span className="evo-prism-flare evo-prism-flare-tl" />
                    <span className="evo-prism-flare evo-prism-flare-tr" />
                    <span className="evo-prism-flare evo-prism-flare-bl" />
                    <span className="evo-prism-flare evo-prism-flare-br" />
                  </div>
                )}
                </motion.div>
              </div>
            )}

            <AnimatePresence mode="wait">
              {(phase === "reveal" || phase === "settle") && !holdStillRevealForAnimation && (
                <motion.div
                  key={`celebration-${phase}`}
                  initial={{ opacity: 0, y: 18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 1.02 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  className="evo-celebration-card text-center"
                >
                  <div className="mb-3 flex items-center justify-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.34em] text-white/55 sm:text-xs">
                    <span className="h-px w-7 bg-gradient-to-r from-transparent to-white/50" />
                    {isFirstEvolution ? "A new beginning" : "Evolution complete"}
                    <span className="h-px w-7 bg-gradient-to-l from-transparent to-white/50" />
                  </div>
                  <motion.h1
                    className="text-3xl font-black uppercase tracking-[0.08em] sm:text-4xl sm:tracking-[0.12em] md:text-5xl"
                    style={{
                      background: `linear-gradient(135deg, ${theme.flashCore}, hsl(${theme.glowA}), hsl(${theme.glowB}), ${theme.flashCore})`,
                      backgroundSize: "200% 200%",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                      backgroundClip: "text",
                      filter: `drop-shadow(0 0 20px ${theme.revealBurstColor})`,
                    }}
                    animate={{ backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
                    transition={{ duration: 3.8, repeat: Infinity, ease: "linear" }}
                  >
                    {celebrationTitle}
                  </motion.h1>
                  <p
                    className="mt-2 text-base font-semibold text-white/90 sm:text-xl md:text-2xl"
                    style={{ textShadow: "0 0 16px rgba(255,255,255,0.34)" }}
                  >
                    {celebrationDescription}
                  </p>
                  <div
                    className="evo-stage-transition mx-auto mt-4 flex w-fit items-center gap-3 px-4 py-2.5"
                    data-testid="evolution-stage-transition"
                  >
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/45 sm:text-xs">
                      {previousStageLabel}
                    </span>
                    <span className="evo-stage-arrow" aria-hidden="true">→</span>
                    <span className="text-[0.65rem] font-black uppercase tracking-[0.2em] text-white sm:text-xs">
                      {newStageLabel}
                    </span>
                    <span className="h-3 w-px bg-white/20" />
                    <span className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-white/55 sm:text-[0.68rem]">
                      {elementLabel}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {canDismissNow && (
                <motion.div
                  initial={{ opacity: 0, x: "-50%", y: 10 }}
                  animate={{ opacity: 1, x: "-50%", y: 0 }}
                  exit={{ opacity: 0 }}
                  className="fixed left-1/2 z-[10001]"
                  style={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
                >
                  <motion.button
                    type="button"
                    autoFocus
                    className="evo-continue-button whitespace-nowrap px-5 py-3 text-sm font-bold uppercase tracking-[0.18em] text-white/90 sm:text-base"
                    animate={{ opacity: [0.58, 1, 0.58] }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                    onClick={(event) => {
                      event.stopPropagation();
                      finishEvolution();
                    }}
                  >
                    Tap anywhere to continue
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            {canShowEmergencyExit && (
              <motion.div
                initial={{ opacity: 0, x: "-50%", scale: 0.9 }}
                animate={{ opacity: 1, x: "-50%", scale: 1 }}
                className="fixed left-1/2 z-[10002]"
                style={{
                  bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
                }}
              >
                <button
                  autoFocus
                  onClick={(event) => {
                    event.stopPropagation();
                    handleEmergencyExit();
                  }}
                  className="evo-continue-button px-4 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-white/90 shadow-lg"
                  aria-label="Close evolution modal"
                >
                  Continue
                </button>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const CompanionEvolution = (props: CompanionEvolutionProps) => (
  <ErrorBoundary fallback={<EvolutionErrorFallback onClose={props.onPlaybackInterrupted ?? props.onAnimationError ?? (() => {})} />}>
    <CompanionEvolutionContent {...props} />
  </ErrorBoundary>
);
