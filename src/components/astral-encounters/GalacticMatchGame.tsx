import { BoardCompleteCelebration } from './BoardCompleteCelebration';
import { defeatedResult } from './gameLifecycle';
import { gradeRound, roundTarget } from './roundScoring';
import { useRoundTimer } from './useRoundTimer';
import { useGameDefeat, useGameState, withGameSession, useGameSession } from "./GameSession";
import { useState, useEffect, useCallback, useMemo, memo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MiniGameResult } from '@/types/astralEncounters';
import { triggerHaptic } from './gameUtils';
import { playHabitComplete, playMissionComplete } from '@/utils/soundEffects';
import { CountdownOverlay } from './GameHUD';
import { Heart } from 'lucide-react';
import { useMountedRef, useSingleCompletion, useTimerRegistry } from './gameLifecycle';
import { useMaxAspectRect } from './useMaxAspectRect';

interface Card {
  id: string;
  symbolIndex: number;
  isFlipped: boolean;
  isMatched: boolean;
}

import { DamageEvent, GAME_DAMAGE_VALUES } from '@/types/battleSystem';
import { ArcadeDifficulty } from '@/types/arcadeDifficulty';

interface GalacticMatchGameProps {
  companionStats: { mind: number; body: number; soul: number };
  onComplete: (result: MiniGameResult) => void;
  onDamage?: (event: DamageEvent) => void;
  tierAttackDamage?: number;
  difficulty?: ArcadeDifficulty;
  questIntervalScale?: number;
  maxTimer?: number;
  isPractice?: boolean;
  compact?: boolean;
}

// Difficulty config for lives and reveal time
const DIFFICULTY_CONFIG: Record<ArcadeDifficulty, { startLives: number; revealTimeMultiplier: number; startPairs: number }> = {
  beginner: { startLives: 5, revealTimeMultiplier: 1.8, startPairs: 2 },
  easy: { startLives: 4, revealTimeMultiplier: 1.5, startPairs: 2 },
  medium: { startLives: 3, revealTimeMultiplier: 1.2, startPairs: 2 },
  hard: { startLives: 2, revealTimeMultiplier: 1.0, startPairs: 3 },
  master: { startLives: 1, revealTimeMultiplier: 0.75, startPairs: 4 },
};

const MAX_LIVES_BY_DIFFICULTY: Record<ArcadeDifficulty, number> = {
  beginner: 5,
  easy: 4,
  medium: 3,
  hard: 2,
  master: 1,
};


// Cosmic symbols with colors
const COSMIC_SYMBOLS = [
  { emoji: '⭐', name: 'Star', color: '#f8c630' },
  { emoji: '🌙', name: 'Moon', color: '#b3bfcc' },
  { emoji: '☀️', name: 'Sun', color: '#ff9f1a' },
  { emoji: '🪐', name: 'Planet', color: '#8f47d1' },
  { emoji: '🌊', name: 'Nebula', color: '#25d1f4' },
  { emoji: '💫', name: 'Comet', color: '#ed5ea6' },
  { emoji: '🔮', name: 'Crystal', color: '#9952e0' },
  { emoji: '⚡', name: 'Energy', color: '#ffd400' },
  { emoji: '🌟', name: 'Supernova', color: '#ffc34d' },
  { emoji: '🌀', name: 'Vortex', color: '#30abe8' },
  { emoji: '🔥', name: 'Flame', color: '#f45925' },
  { emoji: '❄️', name: 'Frost', color: '#75d1f0' },
  { emoji: '🌸', name: 'Blossom', color: '#e87db3' },
  { emoji: '💎', name: 'Diamond', color: '#80dfff' },
  { emoji: '🍀', name: 'Clover', color: '#33cc33' },
];

const MAX_XP = 150;

// Get level configuration
// Before 3 pairs: 1 puzzle each
// At 3+ pairs: 2 puzzles each (round 1 and round 2)
export const getGalacticLevelConfig = (level: number, _round: number = 1, startPairs: number = 2, revealTimeMultiplier: number = 1.0) => {
  // Calculate pairs based on level progression:
  // Level 1 = startPairs (e.g., 2)
  // Level 2 = startPairs + 1 (e.g., 3) - this is where 2 rounds start if startPairs < 3
  // After reaching 3 pairs, each pair count has 2 rounds
  
  let pairs: number;
  if (startPairs >= 3) {
    // Hard/Master: starts at 3+ pairs, so always 2 rounds per pair count
    // Level 1 = startPairs, Level 2 = startPairs (round 2), Level 3 = startPairs+1, etc.
    pairs = startPairs + Math.floor((level - 1) / 2);
  } else {
    // Beginner/Easy/Medium: starts at 2 pairs
    // Level 1 = 2 pairs (single round)
    // Level 2-3 = 3 pairs (2 rounds)
    // Level 4-5 = 4 pairs (2 rounds), etc.
    if (level === 1) {
      pairs = startPairs; // 2 pairs, single round
    } else {
      // For level 2+, calculate based on 2 rounds per pair count starting at 3 pairs
      pairs = 3 + Math.floor((level - 2) / 2);
    }
  }
  
  pairs = Math.min(pairs, 15); // Cap at 15 pairs
  const totalCards = pairs * 2;
  
  // Calculate optimal grid layout
  let cols: number, rows: number;
  if (totalCards <= 4) { cols = 2; rows = 2; }
  else if (totalCards <= 6) { cols = 3; rows = 2; }
  else if (totalCards <= 8) { cols = 4; rows = 2; }
  else if (totalCards <= 10) { cols = 5; rows = 2; }
  else if (totalCards <= 12) { cols = 4; rows = 3; }
  else if (totalCards <= 16) { cols = 4; rows = 4; }
  else if (totalCards <= 20) { cols = 5; rows = 4; }
  else if (totalCards <= 24) { cols = 6; rows = 4; }
  else if (totalCards <= 30) { cols = 6; rows = 5; }
  else { cols = 6; rows = 5; } // Max grid
  
  // Reveal time scales with cards: 3s base + 0.5s per pair, max 10s, modified by difficulty
  const baseRevealTime = Math.min(3 + (pairs - 2) * 0.5, 10);
  const revealTime = Math.max(1, Math.ceil(baseRevealTime * revealTimeMultiplier) - 1);
  
  return { pairs, cols, rows, revealTime, totalCards };
};

// Memoized card back component
const CardBack = memo(() => (
  <div className="cosmiq-memory-back absolute inset-0 rounded-xl overflow-hidden">
    <svg viewBox="0 0 100 130" aria-hidden="true"><path d="M50 17L82 65L50 113L18 65Z"/><path d="M50 33L72 65L50 97L28 65Z"/><circle cx="50" cy="65" r="18"/><path className="memory-star" d="M50 47L54 61L68 65L54 69L50 83L46 69L32 65L46 61Z"/></svg>
    <span aria-hidden="true" className="memory-corner">✦</span><span aria-hidden="true" className="memory-corner memory-corner-end">✦</span>
  </div>
));
CardBack.displayName = 'CardBack';

// Memoized card face component
const CardFace = memo(({ symbolIndex, symbolFontSize }: { symbolIndex: number; symbolFontSize: number }) => {
  const symbol = COSMIC_SYMBOLS[symbolIndex];
  return (
    <div 
      className="cosmiq-memory-face absolute inset-0 rounded-xl border-2 overflow-hidden flex items-center justify-center"
      style={{ 
        background: `radial-gradient(circle at 40% 25%, ${symbol.color}35, #10192e 75%)`,
        borderColor: `${symbol.color}60`,
        boxShadow: `0 4px 12px #00000030, inset 0 0 0 1px ${symbol.color}30`,
      }}
    >
      <span className="filter drop-shadow-lg leading-none" style={{ fontSize: symbolFontSize }}>{symbol.emoji}</span>
    </div>
  );
});
CardFace.displayName = 'CardFace';

// Match effect particles
const MatchEffect = memo(({ color }: { color: string }) => (
  <motion.div 
    className="absolute inset-0 pointer-events-none"
    initial={{ opacity: 1 }}
    animate={{ opacity: 0 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.5 }}
  >
    {[...Array(8)].map((_, i) => (
      <motion.div
        key={i}
        className="absolute w-2 h-2 rounded-full"
        style={{ 
          backgroundColor: color,
          left: '50%',
          top: '50%',
        }}
        initial={{ scale: 0, x: '-50%', y: '-50%' }}
        animate={{
          scale: [0, 1, 0],
          x: `${Math.cos(i * Math.PI / 4) * 40 - 50}%`,
          y: `${Math.sin(i * Math.PI / 4) * 40 - 50}%`,
        }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
    ))}
  </motion.div>
));
MatchEffect.displayName = 'MatchEffect';

type GamePhase = 'complete' | 'countdown' | 'revealing' | 'hiding' | 'playing' | 'levelComplete';

interface LevelCompleteSnapshot {
  token: number;
  level: number;
  round: number;
  pairs: number;
  combo: number;
  scoreWithBonus: number;
}

const GalacticMatchGameContent = ({
  companionStats: _companionStats,
  onComplete,
  onDamage,
  tierAttackDamage = 15,
  difficulty = 'medium',
  questIntervalScale: _questIntervalScale = 0,
  maxTimer,
  isPractice = false,
  compact = false,
}: GalacticMatchGameProps) => {
  const mountedRef = useMountedRef();
  const { completeOnce } = useSingleCompletion(onComplete);
  const { registerTimeout, clearTimer } = useTimerRegistry();
  const diffConfig = DIFFICULTY_CONFIG[difficulty];
  const maxLives = MAX_LIVES_BY_DIFFICULTY[difficulty];
  const [level, setLevel] = useState(1);
  const [round, setRound] = useState(1); // Track round within pair count (1 or 2)
  const [lives, setLives] = useState(diffConfig.startLives);
  const [phase, setPhase] = useGameState<GamePhase | 'paused'>('countdown');
  const [cards, setCards] = useState<Card[]>([]);
  const [flippedCards, setFlippedCards] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const lockedRef = useRef(false);
  const flippedRef = useRef<string[]>([]);
  const matchedCardIds = useRef(new Set<string>());
  const pointerStart = useRef<{ id: string; x: number; y: number; pointer: number } | null>(null);
  const lastPointerTap = useRef<{ id: string; at: number } | null>(null);
  const setBoardLocked = useCallback((locked: boolean) => { lockedRef.current=locked; setIsLocked(locked); }, []);
  const [matchEffects, setMatchEffects] = useState<{ id: string; color: string }[]>([]);
  const [revealCountdown, setRevealCountdown] = useState(0);
  const [mistakesThisLevel, setMistakesThisLevel] = useState(0);
  const [wrongMatchesTotal, setWrongMatchesTotal] = useState(0);
  const [totalPairs, setTotalPairs] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const phaseRef = useRef<GamePhase | 'paused'>('countdown');
  const levelCompleteTokenRef = useRef(0);
  const pendingLevelCompleteRef = useRef<LevelCompleteSnapshot | null>(null);
  
  useRoundTimer(phase, () => {
    setPhase('complete');
    const { accuracy, result } = gradeRound(totalPairs, roundTarget('pairs', difficulty, maxTimer), 0,
      totalPairs + wrongMatchesTotal > 0 ? totalPairs / (totalPairs + wrongMatchesTotal) : 0);
    completeOnce({ success: result !== 'fail', accuracy, result, highScoreValue: level,
      gameStats: { level, score, maxCombo: bestCombo } });
  }, maxTimer, isPractice);

  const config = useMemo(() => getGalacticLevelConfig(level, round, diffConfig.startPairs, diffConfig.revealTimeMultiplier), [level, round, diffConfig]);
  const { hostRef: boardHostRef, rect: boardRect } = useMaxAspectRect(config.cols, config.rows);

  const symbolFontSize = useMemo(() => {
    const cellWidth = boardRect.width / config.cols;
    const cellHeight = boardRect.height / config.rows;
    const cellSize = Math.min(cellWidth, cellHeight);
    return Math.max(22, Math.min(56, cellSize * 0.5));
  }, [boardRect.height, boardRect.width, config.cols, config.rows]);

  useEffect(() => {
    phaseRef.current = phase;
    if (phase !== 'levelComplete') {
      pendingLevelCompleteRef.current = null;
    }
  }, [phase]);

  // Initialize/shuffle cards for current level
  const initializeCards = useCallback((startFlipped: boolean = false) => {
    matchedCardIds.current.clear(); flippedRef.current = [];
    const symbolIndices = Array.from({ length: config.pairs }, (_, i) => i % COSMIC_SYMBOLS.length);
    const cardPairs = [...symbolIndices, ...symbolIndices];
    
    // Fisher-Yates shuffle
    for (let i = cardPairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cardPairs[i], cardPairs[j]] = [cardPairs[j], cardPairs[i]];
    }

    setCards(cardPairs.map((symbolIndex, i) => ({
      id: `card-${level}-${i}`,
      symbolIndex,
      isFlipped: startFlipped,
      isMatched: false,
    })));
    setFlippedCards([]);
    setMatchedPairs(0);
    setCombo(0);
  }, [config.pairs, level]);

  const resetTransientBoardState = useCallback(() => {
    setBoardLocked(false);
    flippedRef.current = [];
    setFlippedCards([]);
    setMatchEffects([]);
  }, []);

  const advanceFromLevelComplete = useCallback((snapshot: LevelCompleteSnapshot) => {
    if (!mountedRef.current || phaseRef.current !== 'levelComplete') return;

    const pending = pendingLevelCompleteRef.current;
    if (!pending || pending.token !== snapshot.token) return;

    // Invalidate token immediately to avoid timer+button double-advance races.
    pendingLevelCompleteRef.current = null;
    resetTransientBoardState();

    // Determine if we should repeat this pair count or advance
    const shouldRepeat = snapshot.pairs >= 3 && snapshot.round === 1;
    const nextLevel = snapshot.level + 1;
    const nextRound = shouldRepeat ? 2 : 1;
    const nextConfig = getGalacticLevelConfig(
      nextLevel,
      nextRound,
      diffConfig.startPairs,
      diffConfig.revealTimeMultiplier,
    );

    matchedCardIds.current.clear();
    // Generate new shuffled cards for next level, starting flipped for memorization
    const symbolIndices = Array.from({ length: nextConfig.pairs }, (_, i) => i % COSMIC_SYMBOLS.length);
    const cardPairs = [...symbolIndices, ...symbolIndices];
    for (let i = cardPairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cardPairs[i], cardPairs[j]] = [cardPairs[j], cardPairs[i]];
    }

    setCards(cardPairs.map((symbolIndex, i) => ({
      id: `card-${nextLevel}-${i}`,
      symbolIndex,
      isFlipped: true, // Start flipped for memorization
      isMatched: false,
    })));
    setFlippedCards([]);
    setMatchedPairs(0);
    setMistakesThisLevel(0);
    setCombo(0);

    setLevel(nextLevel);
    setRound(nextRound);
    setPhase('revealing');
    setRevealCountdown(Math.ceil(nextConfig.revealTime));
  }, [
    diffConfig.revealTimeMultiplier,
    diffConfig.startPairs,
    mountedRef,
    resetTransientBoardState,
  ]);

  const handleContinueFromLevelComplete = useCallback(() => {
    const pending = pendingLevelCompleteRef.current;
    if (!pending) return;
    advanceFromLevelComplete(pending);
  }, [advanceFromLevelComplete]);

  // Initialize cards only for first level (subsequent levels handled by phase transitions)
  useEffect(() => {
    if (level === 1) {
      initializeCards();
    }
  }, []);

  const handleCountdownComplete = useCallback(() => {
    initializeCards(true);
    setPhase('revealing');
    setRevealCountdown(Math.ceil(config.revealTime));
  }, [initializeCards, setPhase, config.revealTime]);

  // Reveal countdown
  useEffect(() => {
    if (phase !== 'revealing') return;
    
    if (revealCountdown > 0) {
      const timer = registerTimeout(() => {
        if (!mountedRef.current || phaseRef.current !== 'revealing') return;
        setRevealCountdown(revealCountdown - 1);
      }, 1000);
      return () => clearTimer(timer);
    } else {
      // Hide all unmatched cards and start playing (keep matched cards visible)
      setPhase('hiding');
      registerTimeout(() => {
        if (!mountedRef.current || phaseRef.current !== 'hiding') return;
        setCards(prev => prev.map(c => ({ 
          ...c, 
          isFlipped: c.isMatched // Only matched cards stay flipped
        })));
        registerTimeout(() => {
          if (!mountedRef.current || phaseRef.current !== 'hiding') return;
          setPhase('playing');
        }, 400);
      }, 200);
    }
  }, [revealCountdown, phase, registerTimeout, clearTimer, mountedRef]);

  // Handle level complete
  useEffect(() => {
    if (phase !== 'playing') return;
    
    if (matchedPairs === config.pairs) {
      playMissionComplete();
      triggerHaptic('success');
      setPhase('levelComplete');
      
      // MILESTONE DAMAGE: Deal damage only on level complete
      const perfectLevel = mistakesThisLevel === 0;
      const damageAmount = perfectLevel 
        ? (GAME_DAMAGE_VALUES.galactic_match.perfectLevel as number)
        : (GAME_DAMAGE_VALUES.galactic_match.levelComplete as number);
      onDamage?.({ target: 'adversary', amount: damageAmount, source: perfectLevel ? 'perfect_level' : 'level_complete' });
      
      // Add level completion bonus
      const levelBonus = 15 * level;
      const scoreWithBonus = score + levelBonus;
      setScore(scoreWithBonus);

      const snapshot: LevelCompleteSnapshot = {
        token: levelCompleteTokenRef.current + 1,
        level,
        round,
        pairs: config.pairs,
        combo,
        scoreWithBonus,
      };
      levelCompleteTokenRef.current = snapshot.token;
      pendingLevelCompleteRef.current = snapshot;
      
      // Move to next level/round after delay
      registerTimeout(() => {
        advanceFromLevelComplete(snapshot);
      }, 3000);
    }
  }, [matchedPairs, config.pairs, phase, level, round, mistakesThisLevel, onDamage, score, combo, registerTimeout, advanceFromLevelComplete, isPractice, totalPairs, wrongMatchesTotal, bestCombo, completeOnce, setPhase]);

  const finishRun = useCallback((defeated = false) => {
    if (phaseRef.current === 'complete' || (!defeated && (phaseRef.current === 'countdown' || phaseRef.current === 'paused'))) return;
    phaseRef.current = 'complete'; pendingLevelCompleteRef.current = null;
    setPhase('complete');
    const grade = gradeRound(totalPairs, Math.max(1, totalPairs), 0,
      totalPairs / Math.max(1, totalPairs + wrongMatchesTotal));
    const outcome = { ...grade, highScoreValue: score, gameStats: { level, score, maxCombo: bestCombo } };
    completeOnce(defeated ? defeatedResult(outcome) : outcome);
  }, [totalPairs, wrongMatchesTotal, score, level, bestCombo, setPhase, completeOnce]);

  useGameDefeat(() => finishRun(true));

  // Keep selection synchronous so rapid taps cannot race React renders.
  useEffect(() => { flippedRef.current = flippedCards; }, [flippedCards]);
  const handleCardClick = useCallback((cardId: string) => {
    if (lockedRef.current || phaseRef.current !== 'playing' || flippedRef.current.length >= 2 || flippedRef.current.includes(cardId)) return;
    
    const card = cards.find(c => c.id === cardId);
    if (!card || card.isFlipped || card.isMatched || matchedCardIds.current.has(cardId)) return;

    triggerHaptic('light');

    // Flip the card
    setCards(prev => prev.map(c => 
      c.id === cardId ? { ...c, isFlipped: true } : c
    ));

    const newFlipped = [...flippedRef.current, cardId];
    flippedRef.current = newFlipped;
    setFlippedCards(newFlipped);

    // Check for match when 2 cards are flipped
    if (newFlipped.length === 2) {
      setBoardLocked(true);
      
      const [firstId, secondId] = newFlipped;
      const firstCard = cards.find(c => c.id === firstId)!;
      const secondCard = cards.find(c => c.id === secondId)!;

      if (firstCard.symbolIndex === secondCard.symbolIndex) {
        // Match found! (No per-match damage anymore - only on level complete)
        const newCombo = combo + 1;
        const comboMultiplier = Math.min(3, 1 + newCombo * 0.5);
        const basePoints = 10 + level * 2;
        const points = Math.round(basePoints * comboMultiplier);
        
        playHabitComplete();
        triggerHaptic('success');

        setCombo(newCombo);
        setBestCombo(prev => Math.max(prev, newCombo));
        setScore(prev => prev + points);
        setMatchedPairs(prev => prev + 1);
        setTotalPairs(prev => prev + 1);

        // Add match effect
        const color = COSMIC_SYMBOLS[firstCard.symbolIndex].color;
        setMatchEffects(prev => [...prev, { id: firstId, color }, { id: secondId, color }]);

        // Commit a correct pair immediately; its visual effect must not block the next tap.
        matchedCardIds.current.add(firstId); matchedCardIds.current.add(secondId);
        setCards(prev => prev.map(c => c.id === firstId || c.id === secondId ? { ...c, isMatched: true } : c));
        flippedRef.current = []; setFlippedCards([]); setBoardLocked(false);
        registerTimeout(() => {
          if (mountedRef.current) setMatchEffects(prev => prev.filter(e => e.id !== firstId && e.id !== secondId));
        }, 400);
      } else {
        // No match - lose a life and show all cards again!
        const newLives = lives - 1;
        setLives(newLives);
        setCombo(0);
        setMistakesThisLevel(prev => prev + 1);
        setWrongMatchesTotal(prev => prev + 1);
        triggerHaptic('error');
        
        // Player takes damage from adversary attack
        onDamage?.({ target: 'player', amount: tierAttackDamage, source: 'wrong_match' });

        // Check for game over first
        if (newLives <= 0) {
          finishRun(true);
        } else {
          // Show all unmatched cards again for re-memorization
          registerTimeout(() => {
            if (!mountedRef.current || phaseRef.current !== 'playing') return;
            // Flip all unmatched cards face-up (keep matched ones as matched)
            setCards(prev => prev.map(c => ({
              ...c,
              isFlipped: c.isMatched || true, // Show all cards
            })));
            flippedRef.current = []; setFlippedCards([]);
            
            // Calculate reveal time based on remaining cards
            const unmatchedCount = cards.filter(c => !c.isMatched).length;
            const revealTime = Math.max(1, Math.ceil(Math.min(1.5 + (unmatchedCount / 4) * 0.5, 3)) - 1); // 1.5-3 seconds
            
            setRevealCountdown(Math.ceil(revealTime));
            setPhase('revealing');
            setBoardLocked(false);
          }, 800);
        }
      }
    }
  }, [cards, flippedCards, isLocked, phase, combo, lives, level, onDamage, tierAttackDamage, registerTimeout, mountedRef, finishRun]);

  // Grid style
  const gridStyle = useMemo(() => ({
    gridTemplateColumns: `repeat(${config.cols}, 1fr)`,
    gridTemplateRows: `repeat(${config.rows}, 1fr)`,
  }), [config.cols, config.rows]);

  return (
    <div
      data-testid="galactic-match-root"
      className={`w-full h-full flex flex-col items-center flex-1 min-h-0 ${compact ? 'gap-1 p-1' : 'gap-2 p-3'} select-none`}
    >
      {/* Header with level, lives, and score - compact mode support */}
      <div className="cosmiq-memory-status w-full flex items-center justify-between text-xs">
        <div className="flex items-center gap-1">
          <motion.span 
            key={`${level}-${round}`}
            initial={{ scale: 1.5, color: 'hsl(var(--primary))' }}
            animate={{ scale: 1, color: 'hsl(var(--foreground))' }}
            className={`font-bold ${compact ? 'text-sm' : 'text-base'}`}
          >
            {`Board ${level}`}
          </motion.span>

        </div>

        {/* Lives - compact */}
        <div className="flex items-center gap-0.5">
          {[...Array(maxLives)].map((_, i) => (
            <motion.div
              key={i}
              initial={false}
              animate={{ 
                scale: i < lives ? 1 : 0.8,
                opacity: i < lives ? 1 : 0.3,
              }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              <Heart 
                className={`w-4 h-4 ${i < lives ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`}
              />
            </motion.div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Score:</span>
          <motion.span 
            key={score}
            initial={{ scale: 1.3, color: 'hsl(var(--primary))' }}
            animate={{ scale: 1, color: 'hsl(var(--foreground))' }}
            className="font-bold"
          >
            {score}
          </motion.span>
        </div>
      </div>

      {/* Combo indicator - compact */}
      <AnimatePresence>
        {combo > 1 && phase === 'playing' && (
          <motion.div
            initial={{ scale: 0, y: -10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            className="px-2 py-0.5 bg-yellow-500/20 rounded-full text-yellow-400 text-xs font-bold"
          >
            🔥 {combo}x COMBO!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pairs progress - compact */}
      <div className="w-full flex items-center gap-1.5">
        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-cyan-500 to-purple-500"
            initial={{ width: 0 }}
            animate={{ width: `${(matchedPairs / config.pairs) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        <span className="text-[10px] text-muted-foreground">{matchedPairs}/{config.pairs}</span>
      </div>

      <AnimatePresence>
        {phase === 'revealing' && (
          <motion.div
            data-testid="galactic-match-reveal-chip"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex w-full justify-center"
          >
            <motion.div
              className="rounded-full bg-cyan-500/90 px-4 py-1.5 text-xs font-bold text-white shadow-lg"
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 0.5, repeat: Infinity }}
            >
              MEMORIZE!
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card grid */}
      <div ref={boardHostRef} className="w-full flex-1 min-h-0 overflow-y-auto overscroll-contain flex items-start justify-center px-2 pb-2">
        <div 
          className="relative w-full mx-auto my-auto shrink-0"
          style={{ maxWidth: Math.max(boardRect.width, config.cols * 44 + (config.cols - 1) * 4), height: Math.max(boardRect.height, config.rows * 44 + (config.rows - 1) * 4) }}
        >
        {phase === 'countdown' && <CountdownOverlay title="Galactic Match" hint="Remember the symbols. Find each pair." count={3} onComplete={handleCountdownComplete} />}

        {/* Hiding transition */}
        <AnimatePresence>
          {phase === 'hiding' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
            >
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.5, opacity: 0 }}
                className="text-4xl font-bold text-primary"
              >
                GO!
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Level complete overlay */}
        <AnimatePresence>
          {phase === 'levelComplete' && (
            <BoardCompleteCelebration
              level={level}
              pairs={config.pairs}
              bonus={15 * level}
              score={score}
              perfect={mistakesThisLevel === 0}
              onContinue={handleContinueFromLevelComplete}
            />
          )}
        </AnimatePresence>

        {/* Cards */}
        <div 
          className="grid gap-1 sm:gap-1.5 w-full h-full"
          style={gridStyle}
        >
          {cards.map((card, index) => (
            <motion.button
              key={card.id}
              type="button"
              onPointerDown={event => {
                if (event.button !== 0 || event.isPrimary === false) return;
                pointerStart.current = { id: card.id, x: event.clientX, y: event.clientY, pointer: event.pointerId };
                event.currentTarget.setPointerCapture?.(event.pointerId);
              }}
              onPointerCancel={event => { if(pointerStart.current?.pointer !== event.pointerId)return; pointerStart.current = null; lastPointerTap.current = { id: card.id, at: performance.now() }; }}
              onPointerUp={event => {
                const start = pointerStart.current;
                if (!start || start.id !== card.id || start.pointer !== event.pointerId) return;
                pointerStart.current = null;
                lastPointerTap.current = { id: card.id, at: performance.now() };
                if (Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 18) handleCardClick(card.id);
              }}
              onClick={event => {
                const last = lastPointerTap.current;
                if (event.detail === 0 || !last || last.id !== card.id || performance.now() - last.at > 600) handleCardClick(card.id);
              }}
              aria-label={card.isFlipped || card.isMatched ? `Card ${index + 1}: ${COSMIC_SYMBOLS[card.symbolIndex].emoji}${card.isMatched ? ", matched" : ""}` : `Reveal card ${index + 1}`}
              disabled={card.isFlipped || card.isMatched || isLocked || phase !== 'playing'}
              className="relative w-full h-full min-h-11 min-w-11 touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
              style={{ perspective: '1000px' }}
              whileTap={phase === 'playing' ? { scale: 0.95 } : undefined}
            >
              <motion.div
                className="absolute inset-0 preserve-3d pointer-events-none"
                initial={false}
                animate={{ 
                  rotateY: card.isFlipped || card.isMatched ? 180 : 0,
                  opacity: card.isMatched ? 0.3 : 1,
                  scale: card.isMatched ? 0.9 : 1,
                }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* Card back */}
                <div 
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <CardBack />
                </div>
                
                {/* Card face */}
                <div 
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                >
                  <CardFace symbolIndex={card.symbolIndex} symbolFontSize={symbolFontSize} />
                </div>
              </motion.div>

              {/* Match effect */}
              <AnimatePresence>
                {matchEffects.find(e => e.id === card.id) && (
                  <MatchEffect color={matchEffects.find(e => e.id === card.id)!.color} />
                )}
              </AnimatePresence>
            </motion.button>
          ))}
        </div>
        </div>
      </div>

      {!isPractice && <button type="button" onClick={() => finishRun()} disabled={phase === 'countdown' || phase === 'complete'} className="cosmiq-finish-run min-h-11 w-full shrink-0 rounded-xl border border-cyan-200/25 bg-cyan-300/10 text-sm font-semibold text-cyan-100 disabled:opacity-40">Finish run &amp; see scores</button>}
      {/* Practice indicator - hidden in compact */}
      {isPractice && !compact && (
        <div className="text-xs text-muted-foreground">
          Practice Round - Get familiar with the mechanics!
        </div>
      )}
    </div>
  );
};



export const GalacticMatchGame = withGameSession(GalacticMatchGameContent, "galactic_match");

export default GalacticMatchGame;
