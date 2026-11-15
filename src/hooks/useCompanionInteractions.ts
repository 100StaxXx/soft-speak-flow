import { useCallback, useEffect, useRef, useState } from "react";
import {
  COMPANION_BEHAVIORS,
  COMPANION_TAP_LINES,
  getCompanionAmbientBehavior,
  getCompanionInteractionMoment,
  type CompanionBehaviorId,
  type CompanionGesture,
  type CompanionInteractionPrompt,
} from "@/config/companionBehaviors";
import type { CompanionMotionEventType } from "@/config/companionMotion";
import { supabase } from "@/integrations/supabase/client";
import { haptics } from "@/utils/haptics";
import { logger } from "@/utils/logger";
import { useCompanionMotionSafe } from "@/contexts/CompanionMotionContext";

const FIRST_ACTION_DELAY_MS = 3_000;
const AMBIENT_MIN_DELAY_MS = 4_500;
const AMBIENT_DELAY_VARIANCE_MS = 2_000;
const BUBBLE_DISMISS_MS = 7_000;
const log = logger.scope("CompanionInteractions");
const tapCaptionStorageKey = (companionId: string) => `companion-tap-caption-v1:${companionId}`;
const readTapCaptionIndex = (companionId: string): number => {
  try {
    const value = Number(window.localStorage.getItem(tapCaptionStorageKey(companionId)));
    return Number.isSafeInteger(value) && value >= 0 ? value % COMPANION_TAP_LINES.length : 0;
  } catch {
    return 0;
  }
};

interface CompanionInteractionBubble {
  message: string;
  prompt: CompanionInteractionPrompt | null;
}

const getLocalDateKey = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const useCompanionInteractions = ({
  companionId,
  currentStage,
  prefersReducedMotion,
  active = true,
}: {
  companionId: string | null | undefined;
  currentStage: number;
  prefersReducedMotion: boolean;
  active?: boolean;
}) => {
  const { triggerEvent } = useCompanionMotionSafe();
  const [activeBehaviorId, setActiveBehaviorId] = useState<CompanionBehaviorId | null>(null);
  const [bubble, setBubble] = useState<CompanionInteractionBubble | null>(null);
  const [interactionCount, setInteractionCount] = useState(0);
  const [pageVisible, setPageVisible] = useState(document.visibilityState !== "hidden");
  const canAnimate = active && pageVisible && !prefersReducedMotion && Boolean(companionId);
  const ambientCycleRef = useRef(0);
  const tapCaptionRef = useRef({ companionId: "", index: 0 });
  const ambientTimerRef = useRef<number | null>(null);
  const behaviorFrameRef = useRef<number | null>(null);
  const behaviorTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  const clearBehaviorTimer = useCallback(() => {
    if (behaviorFrameRef.current !== null) {
      window.cancelAnimationFrame(behaviorFrameRef.current);
      behaviorFrameRef.current = null;
    }
    if (behaviorTimerRef.current !== null) {
      window.clearTimeout(behaviorTimerRef.current);
      behaviorTimerRef.current = null;
    }
  }, []);

  const clearAmbientTimer = useCallback(() => {
    if (ambientTimerRef.current !== null) {
      window.clearTimeout(ambientTimerRef.current);
      ambientTimerRef.current = null;
    }
  }, []);

  const clearBubbleTimer = useCallback(() => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  }, []);

  const playBehavior = useCallback((behaviorId: CompanionBehaviorId) => {
    clearAmbientTimer();
    clearBehaviorTimer();
    setActiveBehaviorId(null);
    if (!canAnimate) return;

    behaviorFrameRef.current = window.requestAnimationFrame(() => {
      behaviorFrameRef.current = null;
      setActiveBehaviorId(behaviorId);
      behaviorTimerRef.current = window.setTimeout(() => {
        setActiveBehaviorId(null);
        behaviorTimerRef.current = null;
      }, COMPANION_BEHAVIORS[behaviorId].durationMs);
    });
  }, [canAnimate, clearAmbientTimer, clearBehaviorTimer]);

  const showBubble = useCallback((nextBubble: CompanionInteractionBubble) => {
    clearBubbleTimer();
    setBubble(nextBubble);
    if (!nextBubble.prompt) {
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubble(null);
        bubbleTimerRef.current = null;
      }, BUBBLE_DISMISS_MS);
    }
  }, [clearBubbleTimer]);

  const recordInteraction = useCallback(({
    kind,
    promptKey = null,
    answerKey = null,
  }: {
    kind: CompanionGesture | "answer";
    promptKey?: string | null;
    answerKey?: string | null;
  }) => {
    if (!companionId) return;

    void supabase.rpc("record_companion_interaction", {
      p_companion_id: companionId,
      p_kind: kind,
      p_prompt_key: promptKey,
      p_answer_key: answerKey,
      p_stage: currentStage,
      p_local_date: getLocalDateKey(),
    }).then(({ error }) => {
      if (error) {
        log.warn("Companion interaction could not be persisted", { kind, error: error.message });
        return;
      }

      window.dispatchEvent(new CustomEvent("companion-interaction-recorded", {
        detail: { companionId, kind },
      }));
    });
  }, [companionId, currentStage]);

  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    clearBehaviorTimer();
    clearBubbleTimer();
    ambientCycleRef.current = 0;
    setActiveBehaviorId(null);
    setBubble(null);
    setInteractionCount(0);
  }, [companionId, currentStage, clearBehaviorTimer, clearBubbleTimer]);

  useEffect(() => {
    if (canAnimate) return;
    clearBehaviorTimer();
    ambientCycleRef.current = 0;
    setActiveBehaviorId(null);
  }, [canAnimate, clearBehaviorTimer]);

  useEffect(() => {
    // Start the clock only when the portrait can actually show the action.
    // Direct interactions interrupt ambient motion, never the other way around.
    if (!canAnimate || activeBehaviorId) return;

    const delay = ambientCycleRef.current === 0 ? FIRST_ACTION_DELAY_MS : AMBIENT_MIN_DELAY_MS
      + ((ambientCycleRef.current * 1_733 + currentStage * 811) % AMBIENT_DELAY_VARIANCE_MS);
    ambientTimerRef.current = window.setTimeout(() => {
      ambientTimerRef.current = null;
      playBehavior(getCompanionAmbientBehavior({
        level: currentStage,
        hour: new Date().getHours(),
        cycle: ambientCycleRef.current,
      }));
      ambientCycleRef.current += 1;
    }, delay);

    return clearAmbientTimer;
  }, [activeBehaviorId, canAnimate, companionId, currentStage, playBehavior, clearAmbientTimer]);

  useEffect(() => () => {
    clearBehaviorTimer();
    clearAmbientTimer();
    clearBubbleTimer();
  }, [clearBehaviorTimer, clearAmbientTimer, clearBubbleTimer]);

  const interact = useCallback((gesture: CompanionGesture) => {
    const nextCount = interactionCount + 1;
    setInteractionCount(nextCount);
    // Keep tap captions independent of pet/hold gestures, tab remounts and evolution.
    // Advance synchronously so rapid taps do not reuse a stale React render count.
    if (companionId && tapCaptionRef.current.companionId !== companionId) {
      tapCaptionRef.current = { companionId, index: readTapCaptionIndex(companionId) };
    }
    const tapLineIndex = tapCaptionRef.current.index;
    if (companionId && currentStage > 0 && (gesture === "tap" || gesture === "keyboard")) {
      tapCaptionRef.current.index = (tapLineIndex + 1) % COMPANION_TAP_LINES.length;
      try {
        window.localStorage.setItem(tapCaptionStorageKey(companionId), String(tapCaptionRef.current.index));
      } catch {
        // Captions still rotate in this mounted session when storage is unavailable.
      }
    }
    const moment = getCompanionInteractionMoment({
      level: currentStage,
      gesture,
      interactionCount: nextCount,
      tapLineIndex,
    });

    playBehavior(moment.behaviorId);
    if (gesture === "hold") {
      haptics.medium();
    } else {
      haptics.light();
    }
    triggerEvent({
      type: gesture === "pet"
        ? "pet"
        : gesture === "hold"
          ? "comfort"
          : "touch",
      intensity: gesture === "pet" ? "medium" : "subtle",
      stage: currentStage,
      reason: moment.message,
    });
    recordInteraction({ kind: gesture });

    showBubble({ message: moment.message, prompt: null });
  }, [
    companionId,
    currentStage,
    interactionCount,
    playBehavior,
    recordInteraction,
    showBubble,
    triggerEvent,
  ]);

  const reactToAdventureChoice = useCallback(({
    promptKey,
    answerKey,
    behaviorId,
    message,
    eventType = "play",
  }: {
    promptKey: string;
    answerKey: string;
    behaviorId: CompanionBehaviorId;
    message: string;
    eventType?: CompanionMotionEventType;
  }) => {
    if (!companionId) return;
    playBehavior(behaviorId);
    haptics.success();
    triggerEvent({
      type: eventType,
      intensity: eventType === "quest_complete" ? "heroic" : "medium",
      stage: currentStage,
      reason: message,
    });
    recordInteraction({ kind: "answer", promptKey, answerKey });
    showBubble({ message, prompt: null });
  }, [companionId, currentStage, playBehavior, recordInteraction, showBubble, triggerEvent]);

  return {
    interactionCount,
    activeBehaviorId,
    activeBehaviorClassName: activeBehaviorId && canAnimate
      ? COMPANION_BEHAVIORS[activeBehaviorId].className
      : "",
    bubble,
    interact,
    reactToAdventureChoice,
    dismissBubble: () => {
      clearBubbleTimer();
      setBubble(null);
    },
  };
};
