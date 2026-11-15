import { ResistCheckIn } from './ResistCheckIn';
import './encounterMenus.css';
import { availableEncounterGame } from '@/types/astralEncounters';
import { GameHighScoreScreen } from './GameHighScoreScreen';
import { gameScore, queueGameScore, type GameScoreRun } from '@/services/encounterHighScores';
import { createClientUuid } from '@/utils/offlineId';
import { readCompletionDrafts, saveCompletionDraft, removeCompletionDraft } from '@/services/encounterCompletionDrafts';
import type { EncounterCompletionInput } from '@/services/encounterCompletion';
import { GameSessionProvider } from './GameSession';
import { EncounterGamePicker } from './EncounterGamePicker';
import type { ActiveGame } from './GameSession';
import { useState, useCallback, useEffect, lazy, Suspense, useRef, useMemo } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { Adversary, AstralEncounter, MiniGameResult, MiniGameType } from '@/types/astralEncounters';
import { DamageEvent } from '@/types/battleSystem';
import { BattleVSScreen } from './BattleVSScreen';
import { EncounterResultScreen } from './EncounterResult';
import { GameInstructionsOverlay } from './GameInstructionsOverlay';
import { PracticeRoundWrapper } from './PracticeRoundWrapper';
import { BossBattleIntro } from '@/components/narrative/BossBattleIntro';
import { BattleOverlay, DamageNumberContainer } from './battle';
import { useCompanion } from '@/hooks/useCompanion';
import { useAdversaryImage } from '@/hooks/useAdversaryImage';
import { useBattleState } from '@/hooks/useBattleState';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AdversaryTier } from '@/types/astralEncounters';
import { MiniGameSkeleton } from '@/components/skeletons';
import type { BossBattleContext } from '@/types/narrativeTypes';
import { X } from 'lucide-react';
import { isFullscreenEncounterGame } from './fullscreenGames';
import { resolveCompanionVisualAssetUrl } from '@/lib/companionAssetResolver';
import { getBundledCompanionImageFocalPoint } from '@/lib/companionImageFocal';

// Lazy load mini-games for bundle optimization
const WordRushGame = lazy(() => import('./WordGames').then(m => ({ default: m.WordRushGame })));
const WordConnectGame = lazy(() => import('./WordGames').then(m => ({ default: m.WordConnectGame })));
const NumberMergeGame = lazy(() => import('./NumberMergeGame').then(m => ({ default: m.NumberMergeGame })));
const EnergyBeamGame = lazy(() => import('./EnergyBeamGame').then(m => ({ default: m.EnergyBeamGame })));
const TapSequenceGame = lazy(() => import('./TapSequenceGame').then(m => ({ default: m.TapSequenceGame })));
const AstralFrequencyGame = lazy(() => import('./AstralFrequencyGame').then(m => ({ default: m.AstralFrequencyGame })));
const EclipseTimingGame = lazy(() => import('./EclipseTimingGame').then(m => ({ default: m.EclipseTimingGame })));
const StarfallDodgeGame = lazy(() => import('./StarfallDodgeGame').then(m => ({ default: m.StarfallDodgeGame })));

const SoulSerpentGame = lazy(() => import('./SoulSerpentGame').then(m => ({ default: m.SoulSerpentGame })));
const OrbMatchGame = lazy(() => import('./OrbMatchGame').then(m => ({ default: m.OrbMatchGame })));
const GalacticMatchGame = lazy(() => import('./GalacticMatchGame').then(m => ({ default: m.GalacticMatchGame })));

// Track which games user has practiced (persists in session)
const practicedGames = new Set<MiniGameType>();

const getEncounterResultFromAccuracy = (accuracy: number): 'perfect' | 'good' | 'fail' => {
  if (accuracy >= 90) return 'perfect';
  if (accuracy >= 50) return 'good';
  return 'fail';
};

interface AstralEncounterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  encounter: AstralEncounter | null;
  adversary: Adversary | null;
  questInterval?: number;
  onComplete: (params: {
    encounterId: string;
    accuracy: number;
    phasesCompleted: number;
    usedTiltControls: boolean;
    resisted?: boolean;
  }) => Promise<{
    persisted: boolean;
    result?: 'perfect' | 'good' | 'fail';
    resisted?: boolean | null;
    xpAwarded: number;
    xpCapApplied: boolean;
  }>;
  onPass?: () => void | Promise<void>;
  // Boss battle props
  isBossBattle?: boolean;
  bossBattleContext?: BossBattleContext;
  onBossBattleCancel?: () => void;
}

type Phase = 'boss_intro' | 'reveal' | 'instructions' | 'practice' | 'battle' | 'checkin' | 'saving' | 'result' | 'game_select' | 'scores';

const normalizeCompanionName = (value: string | null | undefined) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const AstralEncounterModal = ({
  open,
  onOpenChange,
  encounter,
  adversary,
  questInterval = 3,
  onComplete,
  onPass,
  isBossBattle = false,
  bossBattleContext,
  onBossBattleCancel,
}: AstralEncounterModalProps) => {
  const [pendingCompletion, setPendingCompletion] = useState<EncounterCompletionInput | null>(null);
  const [savedOnDevice, setSavedOnDevice] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [phase, setPhase] = useState<Phase>('reveal');
  const [scoreRun, setScoreRun] = useState<{ run: GameScoreRun; savedLocally: boolean } | null>(null);
  const [scoreFollowup, setScoreFollowup] = useState<'instructions' | 'checkin' | 'save' | 'game_select'>('checkin');
  const scoredRounds = useRef(new Set<string>());
  const [extraGame, setExtraGame] = useState<ActiveGame | null>(null);
  const [extraRound, setExtraRound] = useState(0);
  const [lastExtraResult, setLastExtraResult] = useState<{ game: ActiveGame; result: MiniGameResult } | null>(null);
  const extraRoundEnded = useRef(false);
  const [currentPhaseIndex, setCurrentPhaseIndex] = useState(0);
  const [phaseResults, setPhaseResults] = useState<MiniGameResult[]>([]);
  const [usedTiltControls, setUsedTiltControls] = useState(false);
  const [finalResult, setFinalResult] = useState<{
    result: 'perfect' | 'good' | 'fail';
    accuracy: number;
    xpEarned: number;
    xpCapApplied: boolean;
    tiltBonus?: boolean;
    resisted?: boolean;
  } | null>(null);
  const [showScreenShake, setShowScreenShake] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [isPassingEncounter, setIsPassingEncounter] = useState(false);
  const { companion, refetch: refetchCompanion } = useCompanion();
  const battleEndedRef = useRef(false);

  // Force fresh companion data when modal opens to avoid stale evolution state
  useEffect(() => {
    if (open) {
      refetchCompanion();
    }
  }, [open, refetchCompanion]);

  // Query current evolution card for creature name - include current_stage in key for proper cache invalidation
  const { data: currentCard } = useQuery({
    queryKey: ['current-evolution-card', companion?.id, companion?.current_stage],
    queryFn: async () => {
      if (!companion?.id) return null;
      const { data } = await supabase
        .from('companion_evolution_cards')
        .select('creature_name')
        .eq('companion_id', companion.id)
        .eq('evolution_stage', companion.current_stage || 0)
        .maybeSingle();
      return data;
    },
    enabled: !!companion?.id && open,
  });

  const resolvedCompanionName =
    normalizeCompanionName(companion?.companion_name)
    ?? normalizeCompanionName(currentCard?.creature_name)
    ?? ((companion?.current_stage ?? 0) > 0
      ? normalizeCompanionName(companion?.cached_creature_name)
      : null)
    ?? 'Companion';

  const encounterCompanionVisual = useMemo(() => {
    const resolvedImageUrl = resolveCompanionVisualAssetUrl(companion, 'normal')
      ?? companion?.current_image_url
      ?? undefined;
    const bundledFocal = getBundledCompanionImageFocalPoint(resolvedImageUrl);

    return {
      imageUrl: resolvedImageUrl,
      focalX: bundledFocal?.x ?? companion?.current_image_focal_x ?? null,
      focalY: bundledFocal?.y ?? companion?.current_image_focal_y ?? null,
    };
  }, [
    companion,
  ]);

  // Initialize battle state
  const {
    battleState,
    dealDamage,
    resetBattle,
    tierAttackDamage,
    damageEvents,
  } = useBattleState({
    tier: (adversary?.tier as AdversaryTier) || 'common',
    onDamageDealt: (event) => {
      if (event.target === 'player') {
        setShowScreenShake(true);
        setTimeout(() => setShowScreenShake(false), 300);
      }
    },
    playerFloorHP: 0,
  });

  const saveCompletion = useCallback(async (params: EncounterCompletionInput) => {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setSaveError(false); setPendingCompletion(params);
    setPhase('saving');
    setSavedOnDevice(encounter ? saveCompletionDraft(encounter.user_id, params) : false);
    try {
      const completion = await onComplete(params);
      if (!completion.persisted) { setSaveError(true); return; }
      if (encounter) removeCompletionDraft(encounter.user_id, params.encounterId);
      const resisted = encounter?.trigger_type === 'urge_resist'
        ? completion.resisted ?? params.resisted
        : undefined;
      setFinalResult({
        result: typeof resisted === 'boolean' ? (resisted ? 'good' : 'fail') : completion.result ?? getEncounterResultFromAccuracy(params.accuracy),
        resisted, accuracy: params.accuracy, xpEarned: completion.xpAwarded,
        xpCapApplied: completion.xpCapApplied, tiltBonus: typeof resisted !== 'boolean' && params.usedTiltControls,
      });
      setPhase('result');
    } catch { setSaveError(true); }
    finally { savingRef.current = false; setSaving(false); }
  }, [onComplete, encounter]);

  // Reset phase when modal opens - set to boss_intro for boss battles
  useEffect(() => {
    if (open) {
      setPhase(isBossBattle ? 'boss_intro' : 'reveal');
      setScoreRun(null); scoredRounds.current.clear();
      setExtraGame(null); setExtraRound(0); setLastExtraResult(null); extraRoundEnded.current = false;
      const draft = encounter ? readCompletionDrafts(encounter.user_id).find(d => d.encounterId === encounter.id) : undefined;
      setPendingCompletion(draft ?? null); setSaveError(!!draft); setSavedOnDevice(!!draft);
      if (draft) setPhase('saving');
      setCurrentPhaseIndex(0);
      setPhaseResults([]);
      setFinalResult(null);
      setUsedTiltControls(false);
      battleEndedRef.current = false;
      resetBattle();
    }
  }, [open, isBossBattle, resetBattle, adversary?.tier, encounter?.id, encounter?.user_id]);

  // Fetch cached adversary image immediately; top up variants asynchronously in background.
  const { imageUrl: adversaryImageUrl } = useAdversaryImage({
    theme: adversary?.theme || '',
    tier: adversary?.tier || '',
    name: adversary?.name || '',
    selectionSeed: encounter?.id,
    selectionScope: encounter?.user_id,
    targetVariants: 5,
    enabled: !!adversary && open,
  });

  // Map 6-stat system to card combat stats for encounters
  const companionStats = {
    mind: Math.floor(((companion?.wisdom ?? 300) + (companion?.creativity ?? 300)) / 12),
    body: Math.floor(((companion?.vitality ?? 300) + (companion?.discipline ?? 300)) / 12),
    soul: Math.floor(((companion?.resolve ?? 300) + (companion?.alignment ?? 300)) / 12),
  };

  // Get current mini-game type for instructions.
  const getCurrentGameType = useCallback((): MiniGameType => {
    if (extraGame) return extraGame;
    if (!adversary) return 'energy_beam';
    
    const themeGameMap: Record<string, MiniGameType[]> = {
      mind: ['tap_sequence', 'galactic_match', 'word_connect'],
      body: ['energy_beam'],
      soul: ['number_merge', 'galactic_match'], // Fallback to mind games for soul
    };
    
    const themeGames = themeGameMap[adversary.statType] || ['energy_beam', 'tap_sequence'];
    return adversary.phases === 1 || currentPhaseIndex === 0
      ? availableEncounterGame(adversary.miniGameType)
      : themeGames[currentPhaseIndex % themeGames.length];
  }, [adversary, currentPhaseIndex, extraGame]);

  const handleClose = useCallback(() => {
    onOpenChange(false);
    // State reset now happens in useEffect when open changes
  }, [onOpenChange]);

  const continueAfterScores = useCallback(() => {
    if (scoreFollowup === 'save' && pendingCompletion) void saveCompletion(pendingCompletion);
    else setPhase(scoreFollowup === 'save' ? 'checkin' : scoreFollowup);
  }, [scoreFollowup, pendingCompletion, saveCompletion]);

  const requestExitEncounter = useCallback(() => {
    if (!open || phase === 'result' || phase === 'saving' || isPassingEncounter) return;
    if (phase === 'scores') { continueAfterScores(); return; }
    if (phase === 'game_select') { setExtraGame(null); setPhase(finalResult ? 'result' : 'checkin'); return; }
    setIsExitConfirmOpen(true);
  }, [open, phase, isPassingEncounter, finalResult, continueAfterScores]);

  useEffect(() => {
    if (!open || phase === 'result' || isPassingEncounter || isExitConfirmOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestExitEncounter();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open, phase, isPassingEncounter, isExitConfirmOpen, requestExitEncounter]);

  const handleConfirmExit = useCallback(async () => {
    if (isPassingEncounter) return;
    if (extraGame && (phase === 'battle' || phase === 'instructions')) {
      extraRoundEnded.current = true;
      setExtraGame(null); setPhase('game_select'); setIsExitConfirmOpen(false);
      return;
    }

    setIsPassingEncounter(true);
    try {
      if (phase === 'boss_intro') {
        onBossBattleCancel?.();
      }

      if (onPass) {
        await onPass();
      } else {
        onOpenChange(false);
      }
    } catch (error) {
      console.error('Failed to pass encounter during exit:', error);
    } finally {
      setIsPassingEncounter(false);
      setIsExitConfirmOpen(false);
    }
  }, [isPassingEncounter, onBossBattleCancel, onOpenChange, onPass, phase, extraGame]);

  const handleDialogOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) {
      if (phase === 'result') {
        handleClose();
      } else {
        requestExitEncounter();
      }
    }
  }, [handleClose, phase, requestExitEncounter]);

  const handleBossIntroComplete = useCallback(() => {
    setPhase('reveal');
  }, []);

  const handleBossIntroCancel = useCallback(() => {
    requestExitEncounter();
  }, [requestExitEncounter]);

  const handleBeginBattle = useCallback(() => {
    setPhase('instructions');
    setCurrentPhaseIndex(0);
    setPhaseResults([]);
    battleEndedRef.current = false;
    resetBattle();
  }, [resetBattle]);

  const handleInstructionsReady = useCallback(() => {
    const currentGameType = getCurrentGameType();
    if (extraGame) { setPhase('battle'); return; }
    // Show practice if user hasn't practiced this game type yet in this session
    if (!practicedGames.has(currentGameType)) {
      setPhase('practice');
    } else {
      setPhase('battle');
    }
  }, [getCurrentGameType, extraGame]);

  const handlePracticeComplete = useCallback(() => {
    const currentGameType = getCurrentGameType();
    practicedGames.add(currentGameType); // Mark as practiced
    setPhase('battle');
  }, [getCurrentGameType]);

  const handleSkipPractice = useCallback(() => {
    const currentGameType = getCurrentGameType();
    practicedGames.add(currentGameType); // Mark as practiced even when skipped
    setPhase('battle');
  }, [getCurrentGameType]);

  // Handle damage events from mini-games
  const handleDamage = useCallback((event: DamageEvent) => {
    if (extraGame ? extraRoundEnded.current : battleEndedRef.current) return;
    dealDamage(event);
  }, [dealDamage, extraGame]);

  const handleMiniGameComplete = useCallback((result: MiniGameResult) => {
    if (!adversary || !encounter) return;
    const roundKey = `${encounter.id}:${currentPhaseIndex}:${extraGame ?? 'first'}:${extraRound}`;
    if (scoredRounds.current.has(roundKey) || (extraGame ? extraRoundEnded.current : battleEndedRef.current)) return;
    scoredRounds.current.add(roundKey);
    const game = getCurrentGameType() as ActiveGame;
    const run: GameScoreRun = { id: createClientUuid(), encounterId: encounter.id, game,
      difficulty: adversary.tier === 'legendary' || adversary.tier === 'epic' ? 'hard' : adversary.tier === 'rare' ? 'medium' : 'easy',
      score: gameScore(game, result), accuracy: Math.max(0, Math.min(100, Math.round(result.accuracy || 0))) };
    setScoreRun({ run, savedLocally: queueGameScore(encounter.user_id, run) });
    setPhase('scores');
    if (extraGame) {
      if (extraRoundEnded.current) return;
      extraRoundEnded.current = true;
      setLastExtraResult({ game: extraGame, result });
      setScoreFollowup('game_select');
      return;
    }
    if (!adversary || !encounter || battleEndedRef.current) return;

    // Track if tilt controls were used
    if (result.usedTiltControls) {
      setUsedTiltControls(true);
    }

    const newResults = [...phaseResults, result];
    setPhaseResults(newResults);

    // One completed round per phase; never send the player through an endless loop.
    if (result.endReason !== 'defeat' && !battleState.isPlayerDefeated && !battleState.isAdversaryDefeated && currentPhaseIndex < adversary.phases - 1) {
      setCurrentPhaseIndex(prev => prev + 1);
      setScoreFollowup('instructions');
      return;
    }
    battleEndedRef.current = true;
    const averageAccuracy = Math.round(newResults.reduce((sum, item) => sum + item.accuracy, 0) / newResults.length);
    const accuracy = result.endReason === 'defeat' || battleState.isPlayerDefeated ? Math.min(49, averageAccuracy) : averageAccuracy;
    const params: EncounterCompletionInput = {
      encounterId: encounter.id, accuracy, phasesCompleted: newResults.length,
      usedTiltControls: usedTiltControls || !!result.usedTiltControls,
    };
    setPendingCompletion(params);
    setScoreFollowup(encounter.trigger_type === 'urge_resist' ? 'checkin' : 'save');
  }, [adversary, encounter, currentPhaseIndex, phaseResults, battleState.isPlayerDefeated, battleState.isAdversaryDefeated, usedTiltControls, extraGame, extraRound, getCurrentGameType]);

  const selectExtraGame = useCallback((game: ActiveGame) => {
    resetBattle();
    setExtraGame(game); setExtraRound(round => round + 1); extraRoundEnded.current = false;
    setPhase('instructions');
  }, [resetBattle]);

  const renderMiniGame = useCallback(() => {
    if (!adversary) return null;

    const gameType = getCurrentGameType();

    const difficulty = adversary.tier === 'legendary' || adversary.tier === 'epic' 
      ? 'hard' 
      : adversary.tier === 'rare' 
        ? 'medium' 
        : 'easy';

    const intervalScale = (questInterval - 3) * 0.15;

    const props = {
      companionStats,
      onComplete: handleMiniGameComplete,
      difficulty: difficulty as 'easy' | 'medium' | 'hard',
      questIntervalScale: intervalScale,
      onDamage: handleDamage,
      tierAttackDamage,
      compact: true,
    };

    const GameComponent = (() => {
      switch (gameType) {
        case 'word_rush': return WordRushGame;
        case 'word_connect': return WordConnectGame;
        case 'number_merge': return NumberMergeGame;
        case 'energy_beam': return EnergyBeamGame;
        case 'tap_sequence': return TapSequenceGame;
        case 'astral_frequency': return AstralFrequencyGame;
        case 'eclipse_timing': return EclipseTimingGame;
        case 'starfall_dodge': return StarfallDodgeGame;
        case 'soul_serpent': return SoulSerpentGame;
        case 'orb_match': return OrbMatchGame;
        case 'galactic_match': return GalacticMatchGame;
        default: return EnergyBeamGame;
      }
    })();

    return (
      <Suspense fallback={<MiniGameSkeleton />}>
        <GameSessionProvider key={`${gameType}-${extraRound}-${currentPhaseIndex}`} forcedPaused={isExitConfirmOpen} defeated={battleState.isPlayerDefeated}><GameComponent {...props} /></GameSessionProvider>
      </Suspense>
    );
  }, [adversary, getCurrentGameType, companionStats, handleMiniGameComplete, questInterval, handleDamage, tierAttackDamage, isExitConfirmOpen, extraRound, currentPhaseIndex, battleState.isPlayerDefeated]);

  if (!encounter || !adversary) return null;

  const currentGameType = getCurrentGameType();
  const usesEdgeToEdgeViewport = ['eclipse_timing', 'galactic_match', 'soul_serpent', 'word_rush', 'word_connect', 'number_merge', 'starfall_dodge'].includes(currentGameType);
  const needsFullscreen = (phase === 'battle' || phase === 'practice') && isFullscreenEncounterGame(currentGameType);
  const showPersistentExit = open && phase !== 'result' && phase !== 'saving' && !isExitConfirmOpen;

  return (
    <>
      {showPersistentExit && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={requestExitEncounter}
          disabled={isPassingEncounter}
          aria-label="Exit encounter"
          className="fixed z-[170] h-10 w-10 rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 touch-manipulation"
          style={{
            top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
            right: 'calc(env(safe-area-inset-right, 0px) + 0.75rem)',
          }}
        >
          <X className="h-5 w-5" />
        </Button>
      )}

      {/* Bounded fullscreen overlay for active encounter game phases */}
      {open && needsFullscreen && (
        <div
          data-testid="encounter-fullscreen-shell"
          data-game={currentGameType}
          className="cosmiq-encounter-fullscreen fixed top-0 left-0 right-0 z-[100] overflow-hidden bg-background"
          style={{ bottom: usesEdgeToEdgeViewport ? 0 : 'var(--bottom-nav-runtime-offset, var(--bottom-nav-safe-offset))', paddingBottom: usesEdgeToEdgeViewport && currentGameType !== 'starfall_dodge' ? 'env(safe-area-inset-bottom, 0px)' : undefined }}
        >
          {/* Practice mode in fullscreen */}
          {phase === 'practice' && (
            <div className="h-full min-h-0">
              <GameSessionProvider forcedPaused={isExitConfirmOpen}><PracticeRoundWrapper
                gameType={currentGameType}
                companionStats={companionStats}
                onPracticeComplete={handlePracticeComplete}
                onSkipPractice={handleSkipPractice}
                isFullscreen
              /></GameSessionProvider>
            </div>
          )}
          
          {/* Battle mode in fullscreen */}
          {phase === 'battle' && (
            <div className="relative z-10 flex h-full min-h-0 flex-col">
              {extraGame && <header className="cosmiq-encounter-replay-heading shrink-0 border-b border-white/10 bg-slate-950 px-4 pr-16 pb-4 text-sm font-medium text-slate-300" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1rem)', minHeight: 'calc(env(safe-area-inset-top, 0px) + 64px)' }}>
                Keep playing
              </header>}
              {/* Battle HP Overlay */}
              {!extraGame && <BattleOverlay
                compact={usesEdgeToEdgeViewport}
                battleState={battleState}
                adversaryImageUrl={adversaryImageUrl || undefined}
                adversaryName={adversary.name}
                showScreenShake={showScreenShake}
              />}
              
              {/* Floating damage numbers */}
              {!extraGame && <DamageNumberContainer damageEvents={damageEvents} className="z-50" />}
              
              {/* Phase indicators */}
              {!extraGame && adversary.phases > 1 && (
                <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 flex gap-2">
                  {Array.from({ length: adversary.phases }).map((_, i) => (
                    <div
                      key={i}
                      className={`w-3 h-3 rounded-full ${
                        i < currentPhaseIndex 
                          ? 'bg-green-500' 
                          : i === currentPhaseIndex
                            ? 'bg-primary animate-pulse'
                            : 'bg-muted'
                      }`}
                    />
                  ))}
                </div>
              )}
              
              {/* The fullscreen game */}
              <div className="flex-1 min-h-0">
                {renderMiniGame()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Regular Dialog for non-fullscreen phases/games */}
      <Dialog open={open && !needsFullscreen} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          hideCloseButton
          className={`sm:max-w-lg p-0 overflow-hidden ${['instructions', 'scores', 'checkin', 'saving', 'result'].includes(phase) ? 'story-menu encounter-menu-shell' : 'bg-background border-border'}`}
        >
          <DialogTitle className="sr-only">Cosmiq games</DialogTitle>
          <DialogDescription className="sr-only">Play your encounter, choose another game, or finish your session.</DialogDescription>
          <motion.div
            className={`relative ${(['game_select', 'instructions', 'scores', 'checkin', 'saving', 'result'].includes(phase)) ? 'min-h-0' : 'min-h-[min(500px,85dvh)]'} max-h-[90dvh] overflow-y-auto flex flex-col`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 24px)' }}
            animate={showScreenShake ? { x: [0, -4, 4, -2, 2, 0] } : {}}
            transition={{ duration: 0.3 }}
          >
            {!['instructions', 'scores', 'checkin', 'saving', 'result'].includes(phase) && <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-accent/5" />}
            
            {/* Floating damage numbers for non-fullscreen games */}
            {phase === 'battle' && !needsFullscreen && !extraGame && (
              <DamageNumberContainer damageEvents={damageEvents} className="z-50" />
            )}
            
            <div className={`relative z-10 flex flex-col h-full ${(['game_select', 'instructions', 'scores', 'checkin', 'saving', 'result'].includes(phase)) ? 'min-h-0' : 'min-h-[min(500px,85dvh)]'}`}>
              <AnimatePresence mode="wait">
                {/* Boss Battle Intro Phase */}
                {phase === 'boss_intro' && isBossBattle && bossBattleContext && (
                  <motion.div
                    key="boss_intro"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <BossBattleIntro
                      context={bossBattleContext}
                      onBeginBattle={handleBossIntroComplete}
                      onCancel={handleBossIntroCancel}
                    />
                  </motion.div>
                )}

                {phase === 'reveal' && (
                  <motion.div
                    key="reveal"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <BattleVSScreen 
                      adversary={adversary}
                      adversaryImageUrl={adversaryImageUrl || undefined}
                      companionImageUrl={encounterCompanionVisual.imageUrl}
                      companionImageFocalX={encounterCompanionVisual.focalX}
                      companionImageFocalY={encounterCompanionVisual.focalY}
                      companionName={resolvedCompanionName}
                      companionStage={companion?.current_stage || 0}
                      onReady={handleBeginBattle}
                      onPass={requestExitEncounter}
                    />
                  </motion.div>
                )}

                {phase === 'instructions' && (
                  <motion.div
                    key={`instructions-${currentPhaseIndex}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    <GameInstructionsOverlay 
                      gameType={getCurrentGameType()}
                      onReady={handleInstructionsReady}
                    />
                  </motion.div>
                )}

                {phase === 'practice' && (
                  <motion.div
                    key={`practice-${currentPhaseIndex}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    <GameSessionProvider forcedPaused={isExitConfirmOpen}><PracticeRoundWrapper
                      gameType={getCurrentGameType()}
                      companionStats={companionStats}
                      onPracticeComplete={handlePracticeComplete}
                      onSkipPractice={handleSkipPractice}
                    /></GameSessionProvider>
                  </motion.div>
                )}

                {phase === 'battle' && !needsFullscreen && (
                  <motion.div
                    key={`battle-${currentPhaseIndex}`}
                    initial={{ opacity: 0, x: 50 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -50 }}
                    className="flex flex-col flex-1 min-h-0"
                  >
                    {/* Battle HP Overlay */}
                    {!extraGame && <BattleOverlay
                      battleState={battleState}
                      adversaryImageUrl={adversaryImageUrl || undefined}
                      adversaryName={adversary.name}
                    />}

                    {!extraGame && adversary.phases > 1 && (
                      <div className="flex justify-center gap-2 py-2">
                        {Array.from({ length: adversary.phases }).map((_, i) => (
                          <div
                            key={i}
                            className={`w-3 h-3 rounded-full ${
                              i < currentPhaseIndex 
                                ? 'bg-green-500' 
                                : i === currentPhaseIndex
                                  ? 'bg-primary animate-pulse'
                                  : 'bg-muted'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    
                    {/* Game container - flex-1 to fill remaining space */}
                    <div className="flex-1 min-h-0">
                      {renderMiniGame()}
                    </div>
                  </motion.div>
                )}

                {phase === 'scores' && scoreRun && <GameHighScoreScreen key={scoreRun.run.id} userId={encounter.user_id} run={scoreRun.run} savedLocally={scoreRun.savedLocally} onContinue={continueAfterScores} />}
                {phase === 'game_select' && <EncounterGamePicker onSelect={selectExtraGame}
                  lastResult={lastExtraResult} saved={!!finalResult}
                  onFinish={() => { setExtraGame(null); if (finalResult) handleClose(); else setPhase('checkin'); }} />}
                {phase === 'checkin' && pendingCompletion && <ResistCheckIn
                  onKeepPlaying={() => setPhase('game_select')}
                  onResisted={() => void saveCompletion({ ...pendingCompletion, resisted: true })}
                  onNotResisted={() => void saveCompletion({ ...pendingCompletion, resisted: false })}
                />}
                {phase === 'saving' && <div className="story-menu encounter-menu space-y-4 p-6 text-center">
                  <h2 className="story-title text-xl">{saveError ? 'Your progress is waiting to save' : 'Saving your progress…'}</h2>
                  {saveError && <><p role="alert" className="text-sm text-muted-foreground">Please check your connection and try again. Retrying won't award the same result twice.</p>
                    <Button className="story-action" disabled={saving} onClick={() => { if (pendingCompletion) void saveCompletion(pendingCompletion); }}>Retry save</Button>
                    {savedOnDevice && <><p className="text-sm text-muted-foreground">Your result is saved on this device. It will retry when you reconnect or return.</p><Button variant="outline" onClick={() => onOpenChange(false)}>Close for now</Button></>}</>}
                </div>}
                {phase === 'result' && finalResult && (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <Button variant="outline" className="story-choice mx-6 mt-5 min-h-11 text-xs text-[#e9d7af]" onClick={() => setPhase('game_select')}>Keep playing · choose any game</Button>
                    <EncounterResultScreen
                      adversary={adversary}
                      result={finalResult.result}
                      resisted={finalResult.resisted}
                      accuracy={finalResult.accuracy}
                      xpEarned={finalResult.xpEarned}
                      xpCapApplied={finalResult.xpCapApplied}
                      onClose={handleClose}
                      retryAvailableAt={
                        finalResult.result === 'fail' && encounter.trigger_type !== 'urge_resist'
                          ? new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString()
                          : undefined
                      }
                      tiltBonus={finalResult.tiltBonus}
                      companionImageUrl={encounterCompanionVisual.imageUrl}
                      companionImageFocalX={encounterCompanionVisual.focalX}
                      companionImageFocalY={encounterCompanionVisual.focalY}
                      companionName={resolvedCompanionName}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={isExitConfirmOpen}
        onOpenChange={(nextOpen) => {
          if (!isPassingEncounter) {
            setIsExitConfirmOpen(nextOpen);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{extraGame ? 'Leave this game?' : 'Pass this encounter and exit?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {extraGame ? 'Your first result is kept. You can choose another game or finish your session.' : 'Leaving now will pass this Astral Encounter. Your current battle progress will be lost.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPassingEncounter}>
              Continue Battle
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isPassingEncounter}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmExit();
              }}
            >
              {isPassingEncounter ? 'Passing...' : extraGame ? 'Choose another game' : 'Pass & Exit'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
