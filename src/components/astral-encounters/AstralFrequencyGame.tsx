import { AstralExplorerShip, AstralRuins } from './AstralExplorerShip';
import { defeatedResult } from './gameLifecycle';
import { astralFlightSpeed, crossesFlightPlayer } from './arcadePacing';
import { FinishRunButton } from './FinishRunButton';
import { gradeRound } from './roundScoring';
import { useRoundTimer } from './useRoundTimer';
import { useGameLoop } from './gameUtils';
import { useTimerRegistry } from './gameLifecycle';
import { useGameDefeat, useGameState, withGameSession, useGameSession } from "./GameSession";
import { useState, useEffect, useCallback, useRef, memo, Suspense, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { MiniGameResult } from '@/types/astralEncounters';
import { GameHUD, CountdownOverlay, PauseOverlay } from './GameHUD';
import { triggerHaptic } from './gameUtils';

import { DamageEvent, GAME_DAMAGE_VALUES } from '@/types/battleSystem';
import { ArcadeDifficulty } from '@/types/arcadeDifficulty';

interface AstralFrequencyGameProps {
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

// An endless flight with progressively faster obstacles.
const DIFFICULTY_CONFIG = {
  beginner: {
    startSpeed: 16,
    spawnInterval: 1.2,
    obstacleChance: 0.45,
    speedIncrement: 0.15,
  },
  easy: {
    startSpeed: 22,
    spawnInterval: 0.9,
    obstacleChance: 0.55,
    speedIncrement: 0.25,
  },
  medium: {
    startSpeed: 28,
    spawnInterval: 0.7,
    obstacleChance: 0.6,
    speedIncrement: 0.35,
  },
  hard: {
    startSpeed: 35,
    spawnInterval: 0.5,
    obstacleChance: 0.65,
    speedIncrement: 0.45,
  },
  master: {
    startSpeed: 45,
    spawnInterval: 0.35,
    obstacleChance: 0.72,
    speedIncrement: 0.6,
  },
};


const LANE_POSITIONS = [-2.5, 0, 2.5];

// Lightweight luminous gates frame the runway without opaque geometry obscuring the sky.
const Tunnel = memo(({ speed }: { speed: number }) => {
  const gates = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (gates.current) gates.current.position.z = (gates.current.position.z + delta * speed * .5) % 14;
  });
  return <group>
    <group ref={gates}>{Array.from({length:8},(_,index)=><mesh key={index} position={[0,0,-12-index*14]}>
      <torusGeometry args={[8,.025,4,48]}/>
      <meshBasicMaterial color={index%2 ? '#879dea' : '#68c9e5'} transparent opacity={.28}/>
    </mesh>)}</group>
    {LANE_POSITIONS.map((x,index)=><mesh key={index} position={[x,-2.98,-50]}>
      <boxGeometry args={[.035,.025,150]}/><meshBasicMaterial color="#87b7ed" transparent opacity={.65}/>
    </mesh>)}
  </group>;
});
Tunnel.displayName = 'Tunnel';

// Scrolling floor
const ScrollingFloor = memo(({ speed }: { speed: number }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const offsetRef = useRef(0);

  useFrame((_, delta) => {
    if (meshRef.current) {
      offsetRef.current += delta * speed * 0.5;
      (meshRef.current.material as THREE.MeshBasicMaterial).map!.offset.y = offsetRef.current;
    }
  });

  const texture = useMemo(() => {
    const pixels = new Uint8Array(32 * 32 * 4);
    for(let y=0;y<32;y++) for(let x=0;x<32;x++) {
      const index=(y*32+x)*4, edge=x===0||y===0;
      pixels.set(edge ? [54,85,119,255] : [13,24,42,255],index);
    }
    const grid = new THREE.DataTexture(pixels,32,32);
    grid.wrapS=grid.wrapT=THREE.RepeatWrapping;
    grid.repeat.set(8,100);grid.needsUpdate=true;
    return grid;
  },[]);
  useEffect(()=>()=>texture.dispose(),[texture]);

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -3, -50]}>
      <planeGeometry args={[8, 150]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
});
ScrollingFloor.displayName = 'ScrollingFloor';

// Obstacle component - LARGER and more obvious
interface ObstacleProps {
  id: string;
  lane: number;
  z: number;
  type: 'asteroid' | 'crystal' | 'shield';
  onCollect?: () => void;
  onHit?: () => void;
}

const Obstacle = memo(({ lane, z, type }: Omit<ObstacleProps, 'id' | 'onCollect' | 'onHit'>) => {
  const groupRef = useRef<THREE.Group>(null);
  
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.x += delta * 2;
      groupRef.current.rotation.y += delta * 1.5;
    }
  });

  // MUCH LARGER sizes for visibility
  const size = type === 'asteroid' ? 1.2 : type === 'crystal' ? 0.8 : 0.9;
  
  return (
    <group ref={groupRef} position={[LANE_POSITIONS[lane], -1.5, z]}>
      {type === 'asteroid' && (
        <>
          {/* Main asteroid - red spiky */}
          <mesh>
            <dodecahedronGeometry args={[size]} />
            <meshStandardMaterial color="#655252" roughness={.95} metalness={.15} flatShading />
          </mesh>
          {/* Glowing danger outline */}
          <mesh>
            <dodecahedronGeometry args={[size * 1.15]} />
            <meshBasicMaterial color="#f59371" transparent opacity={0.18} wireframe />
          </mesh>
          {/* Pulsing glow */}
          <mesh>
            <sphereGeometry args={[size * 1.4, 8, 8]} />
            <meshBasicMaterial color="#eb7c55" transparent opacity={0.06} />
          </mesh>
        </>
      )}
      {type === 'crystal' && (
        <>
          {/* Golden crystal */}
          <mesh>
            <octahedronGeometry args={[size]} />
            <meshStandardMaterial color="#ffcc73" emissive="#bb6d15" emissiveIntensity={.65} metalness={.65} roughness={.18}/>
          </mesh>
          {/* Sparkle glow */}
          <mesh>
            <octahedronGeometry args={[size * 1.2]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.4} wireframe />
          </mesh>
          {/* Light emission */}
          <pointLight color="#fbbf24" intensity={2} distance={5} />
        </>
      )}
      {type === 'shield' && (
        <>
          {/* Cyan shield orb */}
          <mesh>
            <icosahedronGeometry args={[size]} />
            <meshStandardMaterial color="#58dae5" emissive="#088fb4" emissiveIntensity={.7} metalness={.55} roughness={.18}/>
          </mesh>
          {/* Shield ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[size * 1.3, 0.1, 8, 16]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.6} />
          </mesh>
          {/* Glow */}
          <mesh>
            <sphereGeometry args={[size * 1.5, 8, 8]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.2} />
          </mesh>
          <pointLight color="#22d3ee" intensity={2} distance={5} />
        </>
      )}
    </group>
  );
});
Obstacle.displayName = 'Obstacle';

// Game scene that handles all 3D logic
interface GameSceneProps {
  gameState: 'countdown' | 'playing' | 'paused' | 'complete';
  playerLane: number;
  hasShield: boolean;
  speed: number;
  obstacles: Array<{ id: string; lane: number; z: number; type: 'asteroid' | 'crystal' | 'shield' }>;
}

const GameScene = ({ gameState, playerLane, hasShield, speed, obstacles }: GameSceneProps) => {
  const { camera } = useThree();
  
  // Set up camera
  useEffect(() => {
    camera.position.set(0, 2, 10);
    camera.lookAt(0, 0, -10);
  }, [camera]);


  return (
    <>
      {/* Ambient lighting */}
      <ambientLight intensity={0.45} />
      <pointLight position={[0, 5, 10]} intensity={1.2} color="#b6cbff" />
      
      {/* Background stars */}
      <Stars />
      <AstralRuins />
      <directionalLight position={[-6,12,-8]} intensity={2.2} color="#e9dcff" />
      
      {/* Tunnel */}
      <Tunnel speed={speed} />
      <ScrollingFloor speed={speed} />
      
      {/* Player */}
      <AstralExplorerShip lane={playerLane} hasShield={hasShield} />
      
      {/* Obstacles */}
      {obstacles.map(obs => (
        <MovingObstacle key={obs.id} {...obs} />
      ))}
    </>
  );
};

// Moving obstacle wrapper - position now controlled by parent state
const MovingObstacle = memo(({ lane, z, type }: {
  lane: number; z: number; type: 'asteroid' | 'crystal' | 'shield';
}) => {
  const group = useRef<THREE.Group>(null);
  const initialZ = useRef(z);
  useFrame((_, delta) => { if (group.current) group.current.position.z = THREE.MathUtils.damp(group.current.position.z, z, 45, delta); });
  return (
    <group ref={group} position={[0, 0, initialZ.current]}>
      <Obstacle lane={lane} z={0} type={type} />
    </group>
  );
});
MovingObstacle.displayName = 'MovingObstacle';

// Stars background
const Stars = memo(() => {
  const starsRef = useRef<THREE.Points>(null);
  
  const positions = useMemo(() => {
  const positions = new Float32Array(1000 * 3);
  for (let i = 0; i < 1000; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 100;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 50 + 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 200 - 50;
  }

  return positions;
  }, []);

  useFrame((_, delta) => {
    if (starsRef.current) {
      starsRef.current.rotation.z += delta * 0.02;
    }
  });

  return (
    <points ref={starsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.2} color="#ffffff" transparent opacity={0.8} />
    </points>
  );
});
Stars.displayName = 'Stars';

// UI Overlay for score/lives - fullscreen positioning, compact mode support
const GameUI = memo(({ score, lives, combo, hasShield, distance, compact = false }: { 
  score: number; lives: number; combo: number; hasShield: boolean; distance: number; compact?: boolean;
}) => (
  <div className={`absolute ${compact ? 'top-1 left-1 right-1' : 'top-2 left-2 right-2'} flex justify-between items-start pointer-events-none z-10 safe-area-inset-top`}>
    <div className="flex flex-col gap-1">
      <div className="bg-black/60 backdrop-blur-sm rounded-lg px-2 py-0.5">
        <span className={`text-yellow-400 font-bold ${compact ? 'text-sm' : 'text-base'}`}>{score}</span>
        {!compact && <span className="text-[10px] text-muted-foreground ml-0.5">pts</span>}
      </div>
      <div className="bg-black/60 backdrop-blur-sm rounded-lg px-2 py-0.5">
        <span className={`text-cyan-400 font-bold ${compact ? 'text-sm' : 'text-base'}`}>{Math.round(distance)}</span>
        {!compact && <span className="text-[10px] text-muted-foreground ml-0.5">m</span>}
      </div>
      {combo > 1 && (
        <motion.div 
          className="bg-purple-500/60 backdrop-blur-sm rounded-lg px-2 py-0.5"
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
        >
          <span className={`text-white font-bold ${compact ? 'text-sm' : 'text-base'}`}>{combo}x</span>
          {!compact && <span className="text-[10px] text-purple-200 ml-0.5">combo</span>}
        </motion.div>
      )}
    </div>
    <div className="flex items-center gap-1">
      {hasShield && (
        <motion.div 
          className="bg-cyan-500/60 backdrop-blur-sm rounded-lg px-1.5 py-0.5"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
        >
          <span className={compact ? 'text-sm' : 'text-lg'}>🛡️</span>
        </motion.div>
      )}
      <div className="flex gap-0.5 bg-black/60 backdrop-blur-sm rounded-lg px-1.5 py-0.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <motion.span 
            key={i} 
            className={`${compact ? 'text-sm' : 'text-lg'} ${i < lives ? '' : 'grayscale opacity-30'}`}
            animate={i < lives ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 0.3 }}
          >
            ❤️
          </motion.span>
        ))}
      </div>
    </div>
  </div>
));
GameUI.displayName = 'GameUI';

// Lane controls - fullscreen positioning, compact
const LaneControls = memo(({ onLeft, onRight }: { onLeft: () => void; onRight: () => void }) => (
  <div className="absolute bottom-4 left-3 right-3 flex justify-between z-10 safe-area-inset-bottom">
    <button
      className="w-20 h-20 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center active:bg-white/30 transition-colors border border-white/20"
      onPointerDown={onLeft}
    >
      <span className="text-3xl text-white">◀</span>
    </button>
    <button
      className="w-20 h-20 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center active:bg-white/30 transition-colors border border-white/20"
      onPointerDown={onRight}
    >
      <span className="text-3xl text-white">▶</span>
    </button>
  </div>
));
LaneControls.displayName = 'LaneControls';

// Main endless game component
const AstralFrequencyGameContent = ({
  companionStats: _companionStats,
  onComplete,
  onDamage,
  tierAttackDamage = 15,
  difficulty = 'medium',
  maxTimer,
  isPractice = false,
  compact = false,
}: AstralFrequencyGameProps) => {
  const config = DIFFICULTY_CONFIG[difficulty];
  const hasCompletedRef = useRef(false);
  
  const { registerTimeout, clearTimer } = useTimerRegistry();
  // Game state
  const [gameState, setGameState] = useGameState<'countdown' | 'playing' | 'paused' | 'complete'>('countdown');
  const [score, setScore] = useState(0);
  const [distance, setDistance] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  
  const { duration: roundSeconds } = useRoundTimer(gameState, () => setGameState('complete'), maxTimer, isPractice);

  // Player state
  const [playerLane, setPlayerLane] = useState(1);
  const [hasShield, setHasShield] = useState(false);
  const [lives, setLives] = useState(3);
  const [showDamageFlash, setShowDamageFlash] = useState(false);
  
  // Game objects
  const [obstacles, setObstacles] = useState<Array<{ id: string; lane: number; z: number; type: 'asteroid' | 'crystal' | 'shield' }>>([]);
  const [speed, setSpeed] = useState(config.startSpeed);
  
  // Refs
  const gameStateRef = useRef(gameState);
  const playerLaneRef = useRef(playerLane);
  const hasShieldRef = useRef(hasShield);
  const livesRef = useRef(lives);
  const lastSpawnRef = useRef(0);
  const simulationObjects = useRef<typeof obstacles>([]);
  const distanceRef = useRef(0);
  const lastPublish = useRef(0);
  const spawnElapsed = useRef(0);
  const touchStartRef = useRef<{ x: number } | null>(null);
  const speedRef = useRef(speed);
  const activeSecondsRef = useRef(0);
  const damageFlashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const defeatedRef = useRef(false);
  
  // Sync refs
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { playerLaneRef.current = playerLane; }, [playerLane]);
  useEffect(() => { hasShieldRef.current = hasShield; }, [hasShield]);
  useEffect(() => { livesRef.current = lives; }, [lives]);

  useEffect(() => {
    return () => {
      if (damageFlashTimeoutRef.current) {
        clearTimer(damageFlashTimeoutRef.current);
      }
    };
  }, []);

  const triggerDamageFlash = useCallback(() => {
    setShowDamageFlash(true);
    if (damageFlashTimeoutRef.current) {
      clearTimer(damageFlashTimeoutRef.current);
    }
    damageFlashTimeoutRef.current = registerTimeout(() => {
      setShowDamageFlash(false);
      damageFlashTimeoutRef.current = null;
    }, 200);
  }, []);

  const endDefeatedRun = useCallback(() => {
    if (defeatedRef.current) return;
    defeatedRef.current = true;
    livesRef.current = 0;
    setLives(0);
    gameStateRef.current = 'complete';
    setGameState('complete');
    triggerHaptic('heavy');
  }, [setGameState]);
  useGameDefeat(endDefeatedRun);
  
  const handleCountdownComplete = useCallback(() => {
    setGameState('playing');
  }, []);

  const handlePauseToggle = useCallback(() => {
    setGameState((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
  }, []);
  
  const changeLane = useCallback((direction: -1 | 1) => {
    if (gameStateRef.current !== 'playing') return;
    setPlayerLane(prev => Math.max(0, Math.min(2, prev + direction)));
    triggerHaptic('light');
  }, []);
  
  // Touch controls
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = { x: e.touches[0].clientX };
  }, []);
  
  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    if (Math.abs(deltaX) > 30) {
      changeLane(deltaX > 0 ? 1 : -1);
    }
    touchStartRef.current = null;
  }, [changeLane]);
  
  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a') changeLane(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') changeLane(1);
      if (e.key === 'Escape') setGameState('paused');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [changeLane]);
  
  // Handle obstacle interactions
  const handleObstaclePass = useCallback((id: string, type: string) => {
    if (defeatedRef.current || gameStateRef.current !== 'playing') return;
    simulationObjects.current = simulationObjects.current.filter(o => o.id !== id);
    setObstacles([...simulationObjects.current]);
    
    if (type === 'asteroid') {
      if (hasShieldRef.current) {
        hasShieldRef.current = false;
        setHasShield(false);
        triggerHaptic('medium');
      } else {
        // Trigger damage flash animation without stacking multiple timers.
        triggerDamageFlash();
        
        // Player takes damage from collision
        onDamage?.({ target: 'player', amount: tierAttackDamage, source: 'collision' });
        
        if (livesRef.current <= 1) {
          endDefeatedRun();
        } else {
          livesRef.current -= 1;
          setLives(prev => prev - 1);
        }
        setCombo(0);
        triggerHaptic('heavy');
      }
    } else if (type === 'crystal') {
      const points = 10 * (1 + combo * 0.1);
      setScore(prev => prev + Math.round(points));
      setCombo(prev => {
        const newCombo = prev + 1;
        setMaxCombo(max => Math.max(max, newCombo));
        return newCombo;
      });
      triggerHaptic('light');
      // Crystal collection no longer deals damage - distance milestone-based only
    } else if (type === 'shield') {
      hasShieldRef.current = true;
      setHasShield(true);
      triggerHaptic('medium');
    }
  }, [combo, onDamage, tierAttackDamage, triggerDamageFlash]);
  
  // Simulate with elapsed time, publishing only 30 snapshots/second to React.
  useGameLoop((delta, time) => {
    if (defeatedRef.current || gameStateRef.current !== 'playing') return;
    const previous = distanceRef.current;
    distanceRef.current += speedRef.current * delta;
    if (Math.floor(distanceRef.current / 100) > Math.floor(previous / 100)) {
      onDamage?.({ target: 'adversary', amount: GAME_DAMAGE_VALUES.astral_frequency.distanceMilestone, source: 'distance_milestone' });
    }
    activeSecondsRef.current += delta;
    speedRef.current = astralFlightSpeed(config.startSpeed, config.speedIncrement, activeSecondsRef.current);
    const nextObjects: typeof obstacles = [];
    for (const obstacle of simulationObjects.current) {
      const nextZ = obstacle.z + speedRef.current * delta * 1.5;
      if (crossesFlightPlayer(obstacle.z, nextZ) && obstacle.lane === playerLaneRef.current) {
        handleObstaclePass(obstacle.id, obstacle.type);
      } else if (nextZ < 15) {
        nextObjects.push({ ...obstacle, z: nextZ });
      }
    }
    simulationObjects.current = nextObjects;
    if (defeatedRef.current) return;
    spawnElapsed.current += delta;
    if (spawnElapsed.current >= config.spawnInterval) {
      spawnElapsed.current %= config.spawnInterval;
      const roll = Math.random();
      simulationObjects.current.push({ id: `${time}-${Math.random()}`, lane: Math.floor(Math.random() * 3), z: -80,
        type: roll < config.obstacleChance ? 'asteroid' : roll < 0.95 ? 'crystal' : 'shield' });
    }
    if (time - lastPublish.current >= 1000 / 30) {
      lastPublish.current = time;
      setDistance(distanceRef.current);
      setSpeed(speedRef.current);
      setObstacles([...simulationObjects.current]);
    }
  }, gameState === 'playing');

  // Complete game - calculate result based on distance and score
  useEffect(() => {
    if (gameState !== 'complete') return;
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    
    // Scale to this difficulty's travel speed, and cap progress before recovery penalties.
    const { accuracy, result } = gradeRound(distanceRef.current, config.startSpeed * (isPractice ? roundSeconds : 60), 0);

    const outcome: MiniGameResult = {
      success: result !== 'fail',
      accuracy,
      result,
      highScoreValue: distanceRef.current,
      gameStats: {
        distance: Math.floor(distanceRef.current),
        score,
        maxCombo,
        livesRemaining: lives,
      },
    };
    onComplete(defeatedRef.current ? defeatedResult(outcome) : outcome);
  }, [gameState, score, distance, difficulty, onComplete, maxCombo, lives, config.startSpeed, roundSeconds, isPractice]);
  
  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2">
    <div 
      className="relative flex-1 min-h-0 overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 3D Canvas - Full screen */}
      <Canvas
        dpr={[1, 1.5]}
        frameloop={gameState === "playing" ? "always" : "demand"}
        camera={{ fov: 75, near: 0.1, far: 200 }}
        style={{ 
          background: 'transparent',
          position: 'absolute',
          inset: 0,
        }}
      >
        <Suspense fallback={null}>
          <GameScene
            gameState={gameState}
            playerLane={playerLane}
            hasShield={hasShield}
            speed={speed}
            obstacles={obstacles}
          />
        </Suspense>
      </Canvas>
      
      {/* HUD overlay */}
      {compact ? (
        <GameHUD
          title="Cosmiq Dash"
          subtitle={`${Math.floor(distance)}m traversed`}
          score={score}
          combo={combo}
          showCombo={true}
          primaryStat={{ value: lives, label: 'Lives', color: 'hsl(0, 84%, 60%)' }}
          isPaused={gameState === 'paused'}
          onPauseToggle={handlePauseToggle}
          compact
        />
      ) : (
        <GameUI score={score} lives={lives} combo={combo} hasShield={hasShield} distance={distance} compact={compact} />
      )}
      
      {/* Controls - positioned at bottom */}
      <LaneControls 
        onLeft={() => changeLane(-1)} 
        onRight={() => changeLane(1)} 
      />
      
      {/* Damage flash overlay */}
      <AnimatePresence>
        {showDamageFlash && (
          <motion.div 
            className="absolute inset-0 bg-red-500/40 pointer-events-none z-30"
            initial={{ opacity: 0.8 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>
      
      {/* Overlays */}
      <AnimatePresence>
        {gameState === 'countdown' && (
          <CountdownOverlay title="Astral Frequency" hint="Change lanes. Follow the crystals." count={3} onComplete={handleCountdownComplete} />
        )}
        {gameState === 'paused' && (
          <PauseOverlay onResume={() => setGameState('playing')} />
        )}
      </AnimatePresence>
    </div>
    {!isPractice && <FinishRunButton disabled={gameState !== 'playing'} onFinish={() => {
      if (gameStateRef.current !== 'playing') return;
      gameStateRef.current = 'complete';
      setGameState('complete');
    }} />}
    </div>
  );
};

export const AstralFrequencyGame = withGameSession(AstralFrequencyGameContent, "astral_frequency");
