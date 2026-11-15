import { readCompletionDrafts, removeCompletionDraft } from '@/services/encounterCompletionDrafts';
import { lazy, Suspense, useEffect, useCallback, useState, useRef } from 'react';
import { AstralEncounterContextProvider, useAstralEncounterContext } from '@/contexts/AstralEncounterContext';
import { AdversaryTier } from '@/types/astralEncounters';
import { useAuth } from '@/hooks/useAuth';
import { isMacSession } from '@/utils/platformTargets';
import { toast } from "@/components/ui/sonner";

const AstralEncounterModal = lazy(() =>
  import("./AstralEncounterModal").then((module) => ({
    default: module.AstralEncounterModal,
  })),
);

const AstralEncounterTriggerOverlay = lazy(() =>
  import("./AstralEncounterTriggerOverlay").then((module) => ({
    default: module.AstralEncounterTriggerOverlay,
  })),
);

interface AstralEncounterProviderProps {
  children: React.ReactNode;
}

// Inner component that consumes the context
const AstralEncounterProviderInner = ({ children }: AstralEncounterProviderProps) => {
  const [showTriggerOverlay, setShowTriggerOverlay] = useState(false);
  const [pendingTier, setPendingTier] = useState<AdversaryTier>('common');
  const isMacBlockedSession = isMacSession();

  // Prevent replaying overlay for the same encounter id.
  const lastOverlayEncounterIdRef = useRef<string | null>(null);

  const { user } = useAuth();

  const {
    activeEncounter,
    showEncounterModal,
    setShowEncounterModal,
    completeEncounterAsync,
    closeEncounter,
    passEncounter,
  } = useAstralEncounterContext();

  useEffect(() => {
    if (!isMacBlockedSession) {
      return;
    }

    if (!activeEncounter && !showEncounterModal && !showTriggerOverlay) {
      return;
    }

    setShowTriggerOverlay(false);
    closeEncounter();
  }, [activeEncounter, closeEncounter, isMacBlockedSession, showEncounterModal, showTriggerOverlay]);

  // Watch for activeEncounter changes to show overlay before modal.
  useEffect(() => {
    if (isMacBlockedSession) {
      lastOverlayEncounterIdRef.current = null;
      setShowTriggerOverlay(false);
      return;
    }

    const encounterId = activeEncounter?.encounter.id ?? null;

    if (!encounterId) {
      lastOverlayEncounterIdRef.current = null;
      setShowTriggerOverlay(false);
      return;
    }

    if (lastOverlayEncounterIdRef.current === encounterId) {
      return;
    }

    lastOverlayEncounterIdRef.current = encounterId;
    setPendingTier((activeEncounter?.adversary.tier as AdversaryTier) || 'common');
    setShowEncounterModal(false);
    setShowTriggerOverlay(true);
  }, [activeEncounter?.encounter.id, activeEncounter?.adversary.tier, isMacBlockedSession, setShowEncounterModal]);

  const handleTriggerOverlayComplete = useCallback(() => {
    if (isMacBlockedSession) {
      setShowTriggerOverlay(false);
      closeEncounter();
      return;
    }

    setShowTriggerOverlay(false);
    // Now show the actual encounter modal
    setShowEncounterModal(true);
  }, [closeEncounter, isMacBlockedSession, setShowEncounterModal]);

  const handleModalOpenChange = useCallback((open: boolean) => {
    if (isMacBlockedSession) {
      closeEncounter();
      return;
    }

    if (!open) {
      closeEncounter();
      return;
    }

    setShowEncounterModal(true);
  }, [closeEncounter, isMacBlockedSession, setShowEncounterModal]);

  const handleComplete = useCallback(async (params: {
    encounterId: string;
    accuracy: number;
    phasesCompleted: number;
    usedTiltControls: boolean;
    resisted?: boolean;
  }) => {
    try {
      const completion = await completeEncounterAsync(params);
      return {
        persisted: true,
        result: completion.result,
        resisted: completion.resisted,
        xpAwarded: completion.xpAwarded,
        xpCapApplied: completion.xpCapApplied,
      };
    } catch {
      return {
        persisted: false,
        xpAwarded: 0,
        xpCapApplied: false,
      };
    }
  }, [completeEncounterAsync]);

  // Retry saved results on return or reconnect. The server's receipt makes retries safe.
  const replayingRef = useRef(false);
  const replayCompletionRef = useRef(completeEncounterAsync);
  replayCompletionRef.current = completeEncounterAsync;
  useEffect(() => {
    if (!user?.id || isMacBlockedSession || showEncounterModal) return;
    const userId = user.id;
    let cancelled = false;
    const replay = async () => {
      if (replayingRef.current || cancelled) return;
      replayingRef.current = true;
      try {
        for (const draft of readCompletionDrafts(userId)) {
          if (cancelled) break;
          try { await replayCompletionRef.current(draft); removeCompletionDraft(userId, draft.encounterId); }
          catch { break; } // Keep the draft for the next reconnect or explicit retry.
        }
      } finally { replayingRef.current = false; }
    };
    void replay();
    window.addEventListener('online', replay);
    return () => { cancelled = true; window.removeEventListener('online', replay); };
  }, [user?.id, isMacBlockedSession, showEncounterModal]);

  // Handle passing on an encounter
  const handlePass = useCallback(async () => {
    const didPass = await passEncounter();
    if (!didPass) {
      // Always let users exit the modal even if remote pass/delete fails.
      closeEncounter();
      toast.error('Could not pass encounter. Exited battle and kept it pending.');
      return;
    }

    // Passing only dismisses this encounter; it never prompts to disable future ones.
  }, [closeEncounter, passEncounter]);

  return (
    <>
      {children}

      {/* Epic trigger animation overlay */}
      {!isMacBlockedSession && showTriggerOverlay && (
        <Suspense fallback={null}>
          <AstralEncounterTriggerOverlay
            isVisible={showTriggerOverlay}
            tier={pendingTier}
            onComplete={handleTriggerOverlayComplete}
          />
        </Suspense>
      )}

      {/* Main encounter modal */}
      {!isMacBlockedSession && showEncounterModal && (
        <Suspense fallback={null}>
          <AstralEncounterModal
            open={showEncounterModal}
            onOpenChange={handleModalOpenChange}
            encounter={activeEncounter?.encounter || null}
            adversary={activeEncounter?.adversary || null}
            questInterval={activeEncounter?.questInterval}
            onComplete={handleComplete}
            onPass={handlePass}
          />
        </Suspense>
      )}

    </>
  );
};

// Outer component that provides the context
export const AstralEncounterProvider = ({ children }: AstralEncounterProviderProps) => {
  return (
    <AstralEncounterContextProvider>
      <AstralEncounterProviderInner>
        {children}
      </AstralEncounterProviderInner>
    </AstralEncounterContextProvider>
  );
};
