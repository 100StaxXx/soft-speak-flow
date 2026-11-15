import { defeatedResult } from './gameLifecycle';
import { FinishRunButton } from './FinishRunButton';
import { SerpentTouchControls } from './SerpentTouchControls';
import { gradeRound, roundTarget } from './roundScoring';
import { useRoundTimer } from './useRoundTimer';
import { SerpentAvatar } from './SerpentAvatar';
import { useMaxAspectRect } from './useMaxAspectRect';
import { useTimerRegistry } from './gameLifecycle';
import { useGameDefeat, useGameState, withGameSession, useGameSession } from "./GameSession";
import { useState, useEffect, useCallback, useRef, memo, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { MiniGameResult } from '@/types/astralEncounters';
import { GameHUD, CountdownOverlay, PauseOverlay } from './GameHUD';
import { triggerHaptic } from './gameUtils';
import { GameStyleWrapper } from './GameStyles';

import { DamageEvent, GAME_DAMAGE_VALUES } from '@/types/battleSystem';
import { ArcadeDifficulty } from '@/types/arcadeDifficulty';

interface SoulSerpentGameProps {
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

// Difficulty config for speed adjustments
const DIFFICULTY_CONFIG: Record<ArcadeDifficulty, { baseSpeed: number }> = {
  beginner: { baseSpeed: 400 },
  easy: { baseSpeed: 320 },
  medium: { baseSpeed: 260 },
  hard: { baseSpeed: 200 },
  master: { baseSpeed: 160 },
};


interface Position {
  x: number;
  y: number;
}

interface TrailParticle {
  id: string;
  x: number;
  y: number;
  opacity: number;
  scale: number;
  createdAt: number;
}

type Direction = 'up' | 'down' | 'left' | 'right';

const GRID_SIZE = 10;
const DEFAULT_CELL_SIZE = 28; // Default cell size
const CELL_SIZE = DEFAULT_CELL_SIZE; // Used by sub-components
const TRAIL_LIFETIME = 600;
const MAX_TRAIL_PARTICLES = 30;

// Swipe indicator component
const SwipeIndicator = memo(({ direction, visible }: { direction: Direction | null; visible: boolean }) => {
  if (!visible || !direction) return null;
  
  const icons: Record<Direction, typeof ArrowUp> = {
    up: ArrowUp,
    down: ArrowDown,
    left: ArrowLeft,
    right: ArrowRight,
  };
  const Icon = icons[direction];
  
  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
      initial={{ opacity: 0, scale: 1.5 }}
      animate={{ opacity: 0.8, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ duration: 0.2 }}
    >
      <div className="p-4 rounded-full bg-primary/30 backdrop-blur-sm">
        <Icon className="w-12 h-12 text-primary" />
      </div>
    </motion.div>
  );
});
SwipeIndicator.displayName = 'SwipeIndicator';

// Swipe hint for first-time players
const SwipeHint = memo(({ show }: { show: boolean }) => (
  <AnimatePresence>
    {show && (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="absolute bottom-2 left-0 right-0 text-center z-20"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/20 border border-primary/30">
          <span className="text-xs text-violet-100">Tap any edge to turn · or swipe</span>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
));
SwipeHint.displayName = 'SwipeHint';

// Trail particle component
const TrailParticleComponent = memo(({ particle }: { particle: TrailParticle }) => (
  <motion.div
    className="absolute rounded-full pointer-events-none"
    style={{
      left: particle.x * CELL_SIZE + CELL_SIZE / 2,
      top: particle.y * CELL_SIZE + CELL_SIZE / 2,
      width: (CELL_SIZE - 6) * particle.scale,
      height: (CELL_SIZE - 6) * particle.scale,
      transform: 'translate(-50%, -50%)',
      background: `radial-gradient(circle, hsl(var(--primary) / ${particle.opacity * 0.6}) 0%, hsl(var(--accent) / ${particle.opacity * 0.3}) 50%, transparent 100%)`,
      filter: 'blur(2px)',
    }}
    initial={{ opacity: particle.opacity, scale: particle.scale }}
    animate={{ opacity: 0, scale: 0.2 }}
    transition={{ duration: TRAIL_LIFETIME / 1000, ease: 'easeOut' }}
  />
));
TrailParticleComponent.displayName = 'TrailParticleComponent';

// Read positions and progress together so a committed step cannot use the preceding frame's fraction.
interface SerpentFrame {
  previousSnake: Position[];
  snake: Position[];
  direction: Direction;
  interpolation: number;
}
const AnimatedSerpent = memo(({ frameRef, playing }: {
  frameRef: { current: SerpentFrame }; playing: boolean;
}) => {
  const [snapshot, setSnapshot] = useState(frameRef.current);
  useEffect(() => {
    setSnapshot(frameRef.current);
    if (!playing) return;
    let frame: number;
    const animate = () => { setSnapshot(frameRef.current); frame = requestAnimationFrame(animate); };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [playing, frameRef]);
  return <SerpentAvatar {...snapshot} cellSize={CELL_SIZE} gridSize={GRID_SIZE} />;
});
AnimatedSerpent.displayName = 'AnimatedSerpent';

// Stardust component
const Stardust = memo(({ position }: { position: Position }) => (
  <motion.div
    className="absolute"
    style={{
      left: position.x * CELL_SIZE,
      top: position.y * CELL_SIZE,
      width: CELL_SIZE,
      height: CELL_SIZE,
    }}
  >
    <motion.div
      className="relative w-full h-full flex items-center justify-center"
      animate={{ 
        rotate: 360,
        scale: [0.9, 1.3, 0.9],
      }}
      transition={{ 
        rotate: { duration: 3, repeat: Infinity, ease: "linear" },
        scale: { duration: 1, repeat: Infinity }
      }}
    >
      <div 
        className="w-[90%] h-[90%] rounded-full"
        style={{ 
          background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
          boxShadow: '0 0 15px #fbbf24, 0 0 25px #fbbf24, 0 0 35px #fbbf24' 
        }}
      />
      <span className="absolute text-sm">✨</span>
    </motion.div>
  </motion.div>
));
Stardust.displayName = 'Stardust';

const SoulSerpentGameContent = ({
  companionStats: _companionStats,
  onComplete,
  onDamage,
  tierAttackDamage = 15,
  difficulty = 'medium',
  questIntervalScale = 0,
  maxTimer,
  isPractice = false,
  compact = false,
}: SoulSerpentGameProps) => {
  const { registerTimeout, registerInterval, clearTimer } = useTimerRegistry();
  const [gameState, setGameState] = useGameState<'countdown' | 'playing' | 'paused' | 'complete'>('countdown');
  const [snake, setSnake] = useState<Position[]>([{ x: 5, y: 5 }]);
  const [stardust, setStardust] = useState<Position>({ x: 7, y: 5 });
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [shake, setShake] = useState(false);
  const [showCollect, setShowCollect] = useState(false);
  const [trailParticles, setTrailParticles] = useState<TrailParticle[]>([]);
  const [swipeIndicator, setSwipeIndicator] = useState<Direction | null>(null);
  const [showSwipeHint, setShowSwipeHint] = useState(true);
  const frameRef = useRef<SerpentFrame>({ previousSnake: snake, snake, direction: 'right', interpolation: 0 });
  const accumulatorRef = useRef(0);
  
  const snakeRef = useRef<Position[]>(snake);
  const trailCleanupRef = useRef<NodeJS.Timeout | null>(null);
  const directionRef = useRef<Direction>('right');
  const lastDirectionRef = useRef<Direction>('right'); // Track last applied direction
  const directionQueueRef = useRef<Direction[]>([]); // Queue for buffered inputs
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const particleIdRef = useRef(0);
  const swipeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const hasCompletedRef = useRef(false);

  const completeGame = useCallback((result: MiniGameResult) => {
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    onComplete(result);
  }, [onComplete]);

  useEffect(() => {
    snakeRef.current = snake;
  }, [snake]);

  // Dynamic cell size based on viewport
  const cellSize = CELL_SIZE;
  const { hostRef: boardHostRef, rect: boardRect } = useMaxAspectRect(1, 1);
  
  // Speed based on difficulty (slower for smoother feel)
  const diffConfig = DIFFICULTY_CONFIG[difficulty];
  const adjustedSpeed = diffConfig.baseSpeed * (1 - questIntervalScale * 0.1);
  const gameSpeed = Math.max(120, adjustedSpeed);

  // Add trail particle when snake moves
  const addTrailParticle = useCallback((position: Position, snakeLength: number) => {
    const newParticle: TrailParticle = {
      id: `trail-${particleIdRef.current++}`,
      x: position.x,
      y: position.y,
      opacity: Math.min(0.8, 0.4 + snakeLength * 0.05),
      scale: Math.min(1.2, 0.6 + snakeLength * 0.05),
      createdAt: Date.now(),
    };
    
    setTrailParticles(prev => {
      const updated = [...prev, newParticle];
      if (updated.length > MAX_TRAIL_PARTICLES) {
        return updated.slice(-MAX_TRAIL_PARTICLES);
      }
      return updated;
    });
  }, []);

  // Clean up expired trail particles
  useEffect(() => {
    trailCleanupRef.current = registerInterval(() => {
      const now = Date.now();
      setTrailParticles(prev => 
        prev.filter(p => now - p.createdAt < TRAIL_LIFETIME)
      );
    }, 100);
    
    return () => {
      if (trailCleanupRef.current) {
        clearTimer(trailCleanupRef.current);
      }
    };
  }, []);

  const spawnStardust = useCallback((currentSnake: Position[]) => {
    const occupied = new Set(currentSnake.map(({ x, y }) => `${x}:${y}`));
    const available: Position[] = [];
    for (let y = 0; y < GRID_SIZE; y++) for (let x = 0; x < GRID_SIZE; x++) {
      if (!occupied.has(`${x}:${y}`)) available.push({ x, y });
    }
    return available[Math.floor(Math.random() * available.length)] ?? currentSnake[0];
  }, []);

  // Grade the collected stardust independently of how the run ends.
  const calculateAccuracy = useCallback((finalScore: number): { accuracy: number; result: 'perfect' | 'good' | 'fail' } => {
    return gradeRound(finalScore, roundTarget('serpent', difficulty, maxTimer));
  }, [difficulty, maxTimer]);

  const finishRun = useCallback((defeated = false) => {
    if(hasCompletedRef.current || (!defeated && (gameState === 'countdown' || gameState === 'paused')))return;
    setGameState('complete');
    const { accuracy, result } = calculateAccuracy(score);
    const outcome: MiniGameResult = { success: result !== 'fail', accuracy, result, highScoreValue: score, gameStats: { score } };
    completeGame(defeated ? defeatedResult(outcome) : outcome);
  }, [gameState,calculateAccuracy,score,completeGame,setGameState]);
  useGameDefeat(() => finishRun(true));
  useRoundTimer(gameState, finishRun, maxTimer, isPractice);

  const moveSnake = useCallback(() => {
    if (gameState !== 'playing' || hasCompletedRef.current) return;

    // Process direction queue
    if (directionQueueRef.current.length > 0) {
      const nextDirection = directionQueueRef.current.shift()!;
      directionRef.current = nextDirection;
      lastDirectionRef.current = nextDirection;
    }

    const prevSnake = snakeRef.current;
    if (prevSnake.length === 0) return;

    const head = prevSnake[0];
    const currentDirection = directionRef.current;
    addTrailParticle(head, prevSnake.length);

    let newHead: Position;
    switch (currentDirection) {
      case 'up':
        newHead = { x: head.x, y: head.y - 1 };
        break;
      case 'down':
        newHead = { x: head.x, y: head.y + 1 };
        break;
      case 'left':
        newHead = { x: head.x - 1, y: head.y };
        break;
      case 'right':
        newHead = { x: head.x + 1, y: head.y };
        break;
      default:
        newHead = { x: head.x + 1, y: head.y };
    }

    // Wrap-around walls
    if (newHead.x < 0) newHead.x = GRID_SIZE - 1;
    if (newHead.x >= GRID_SIZE) newHead.x = 0;
    if (newHead.y < 0) newHead.y = GRID_SIZE - 1;
    if (newHead.y >= GRID_SIZE) newHead.y = 0;

    // Self collision = game over (check against body, not including tail that will be removed)
    const bodyToCheck = prevSnake.slice(0, -1); // Exclude tail since it moves
    if (bodyToCheck.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
      triggerHaptic('error');
      setShake(true);
      registerTimeout(() => setShake(false), 300);

      onDamage?.({ target: 'player', amount: tierAttackDamage, source: 'collision' });
      finishRun(true);
      return;
    }

    const newSnake = [newHead, ...prevSnake];

    // Check stardust collection
    if (newHead.x === stardust.x && newHead.y === stardust.y) {
      const newScore = score + 1;

      // MILESTONE DAMAGE: Deal damage every 5 stardust collected (faster pacing)
      if (newScore > 0 && newScore % 5 === 0) {
        onDamage?.({ target: 'adversary', amount: GAME_DAMAGE_VALUES.soul_serpent.scoreMilestone, source: 'score_milestone' });
      }

      setScore(newScore);
      if (newScore > highScore) {
        setHighScore(newScore);
      }
      setStardust(spawnStardust(newSnake));
      setShowCollect(true);
      triggerHaptic('medium');
      registerTimeout(() => setShowCollect(false), 300);
      setSnake(newSnake); // Grow snake
      snakeRef.current = newSnake;
      frameRef.current = { previousSnake: prevSnake, snake: newSnake, direction: currentDirection, interpolation: 0 };
      return;
    }

    newSnake.pop(); // Remove tail if no food eaten
    setSnake(newSnake);
    snakeRef.current = newSnake;
    
    frameRef.current = { previousSnake: prevSnake, snake: newSnake, direction: currentDirection, interpolation: 0 };
  }, [addTrailParticle, calculateAccuracy, completeGame, gameState, highScore, onDamage, score, finishRun, spawnStardust, stardust, tierAttackDamage]);

  const moveSnakeRef = useRef(moveSnake);
  moveSnakeRef.current = moveSnake;
  // Game loop with smooth interpolation
  useEffect(() => {
    if (gameState !== 'playing') return;
    
    let lastTime = performance.now();
    // Preserve partial progress across a pause; only the wall-clock origin resets.
    
    const gameLoop = (currentTime: number) => {
      const deltaTime = Math.min(50, currentTime - lastTime);
      lastTime = currentTime;
      accumulatorRef.current += deltaTime;
      if (accumulatorRef.current >= gameSpeed) {
        moveSnakeRef.current();
        accumulatorRef.current %= gameSpeed;
      }
      frameRef.current = { ...frameRef.current, interpolation: accumulatorRef.current / gameSpeed };

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };
    
    animationFrameRef.current = requestAnimationFrame(gameLoop);
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [gameState, gameSpeed]);

  // Handle direction changes with queue to prevent retreating
  const changeDirection = useCallback((newDirection: Direction) => {
    if(gameState !== 'playing')return;
    const opposites: Record<Direction, Direction> = {
      up: 'down',
      down: 'up',
      left: 'right',
      right: 'left',
    };
    
    // Get the effective current direction (last in queue, or current if queue empty)
    const effectiveDirection = directionQueueRef.current.length > 0 
      ? directionQueueRef.current[directionQueueRef.current.length - 1] 
      : lastDirectionRef.current;
    
    // Don't allow reversing into yourself
    if (opposites[newDirection] === effectiveDirection) {
      return; // Block reverse direction
    }
    
    // Don't queue the same direction twice
    if (newDirection === effectiveDirection) {
      return;
    }
    
    // Add to queue (max 2 buffered inputs)
    if (directionQueueRef.current.length < 2) {
      directionQueueRef.current.push(newDirection);
    }
    
    triggerHaptic('light');
    
    setSwipeIndicator(newDirection);
    if (swipeTimeoutRef.current) {
      clearTimer(swipeTimeoutRef.current);
    }
    swipeTimeoutRef.current = registerTimeout(() => {
      setSwipeIndicator(null);
    }, 200);
    
    if (showSwipeHint) {
      setShowSwipeHint(false);
    }
  }, [showSwipeHint,gameState,clearTimer,registerTimeout]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;
      
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          changeDirection('up');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          changeDirection('down');
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          changeDirection('left');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          changeDirection('right');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, changeDirection]);

  const handleCountdownComplete = useCallback(() => {
    setGameState('playing');
  }, []);

  useEffect(() => {
    return () => {
      if (swipeTimeoutRef.current) {
        clearTimer(swipeTimeoutRef.current);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  const gridPixelSize = GRID_SIZE * cellSize;

  return (
    <GameStyleWrapper>
      <div className={`flex flex-1 min-h-0 w-full flex-col items-center relative ${shake ? 'animate-shake' : ''}`}>
        {/* Countdown Overlay */}
        {gameState === 'countdown' && (
          <CountdownOverlay title="Soul Serpent" hint="Collect stardust. Find your flow." count={3} onComplete={handleCountdownComplete} />
        )}

        {/* Pause Overlay */}
        <AnimatePresence>
          {gameState === 'paused' && (
            <PauseOverlay onResume={() => setGameState('playing')} />
          )}
        </AnimatePresence>

        {/* Game HUD */}
        <GameHUD
          title="Soul Serpent"
          subtitle="Survive as long as possible!"
          score={score}
          showCombo={true}
          combo={snake.length - 1}
          primaryStat={{ value: snake.length, label: 'Length', color: 'hsl(var(--primary))' }}
          isPaused={gameState === 'paused'}
          onPauseToggle={() => setGameState(gameState === 'paused' ? 'playing' : 'paused')}
          compact={compact}
        />


        {/* Scale a single logical grid so the snake, food, and hit targets stay aligned. */}
        <div ref={boardHostRef} className="relative flex flex-1 min-h-0 w-full items-center justify-center bg-slate-950/30 px-2 py-2">
        <div className="relative" style={{ width: boardRect.width, height: boardRect.height }}>
        <motion.div
          ref={gameAreaRef}
          className="cosmiq-serpent-board relative rounded-xl overflow-hidden cursor-pointer select-none touch-none"
          style={{
            width: gridPixelSize,
            height: gridPixelSize,
            transform: `scale(${boardRect.width / gridPixelSize})`,
            transformOrigin: 'top left',
            background: 'radial-gradient(ellipse at 45% 0%, #213b47, #111b2d 75%)',
            border: '2px solid hsl(var(--border) / 0.5)',
            boxShadow: '0 0 30px hsl(var(--primary) / 0.1), inset 0 0 50px hsl(var(--background) / 0.5)',
          }}
        >
          {/* Swipe indicator */}
          <AnimatePresence>
            <SwipeIndicator direction={swipeIndicator} visible={swipeIndicator !== null} />
          </AnimatePresence>

          {/* Swipe hint */}
          <SwipeHint show={showSwipeHint && gameState === 'playing'} />

          {/* Nebula background effect */}
          <div 
            className="absolute inset-0 opacity-30"
            style={{
              background: `
                radial-gradient(circle at 20% 30%, hsl(var(--primary) / 0.3) 0%, transparent 40%),
                radial-gradient(circle at 80% 70%, hsl(var(--accent) / 0.3) 0%, transparent 40%)
              `,
            }}
          />

          {/* Grid pattern */}
          <div 
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: `
                linear-gradient(hsl(var(--border) / 0.4) 1px, transparent 1px),
                linear-gradient(90deg, hsl(var(--border) / 0.4) 1px, transparent 1px)
              `,
              backgroundSize: `${cellSize}px ${cellSize}px`,
            }}
          />

          {/* Trail particles */}
          <AnimatePresence>
            {trailParticles.map(particle => (
              <TrailParticleComponent key={particle.id} particle={particle} />
            ))}
          </AnimatePresence>

          {/* Stardust */}
          <Stardust position={stardust} />

          {/* Continuous Serpent */}
          <AnimatedSerpent frameRef={frameRef} playing={gameState === 'playing'} />

          {/* Collection effect */}
          <AnimatePresence>
            {showCollect && (
              <motion.div
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.5 }}
                transition={{ duration: 0.3 }}
              >
                <span className="text-4xl">✨</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        </div>
        <SerpentTouchControls onDirection={changeDirection} disabled={gameState !== 'playing'}/>
        </div>
        <p className="my-1 shrink-0 text-xs text-muted-foreground text-center pointer-events-none">Tap top, bottom, left or right · or swipe</p>
        {!isPractice&&<FinishRunButton onFinish={finishRun} disabled={gameState==='countdown'||gameState==='complete'||gameState==='paused'}/>}

        {/* CSS animations */}
        <style>{`
          @keyframes shake {
            0%, 100% { transform: translateX(0); }
            10%, 30%, 50%, 70%, 90% { transform: translateX(-3px); }
            20%, 40%, 60%, 80% { transform: translateX(3px); }
          }
          .animate-shake { animation: shake 0.3s ease-in-out; }
        `}</style>
      </div>
    </GameStyleWrapper>
  );
};

export const SoulSerpentGame = withGameSession(SoulSerpentGameContent, "soul_serpent");
