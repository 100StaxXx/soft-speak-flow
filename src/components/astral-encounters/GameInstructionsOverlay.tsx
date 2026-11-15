import './encounterMenus.css';
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Zap, 
  Circle, 
  Rocket,
  Sparkles,
  Music,
  Brain,
  Heart,
  Grid3X3,
  Target,
  Layers,
  Smartphone,
  LayoutGrid,
  type LucideIcon
} from "lucide-react";
import { MiniGameType } from "@/types/astralEncounters";

interface GameInstructionsOverlayProps {
  gameType: MiniGameType;
  onReady: () => void;
}

interface GameInstruction {
  icon: LucideIcon;
  title: string;
  goal: string;
  howToPlay: string[];
  statBonus: 'mind' | 'body' | 'soul';
  statIcon: LucideIcon;
}

const GAME_INSTRUCTIONS: Record<MiniGameType, GameInstruction> = {
  word_rush: { icon: Zap, title: 'Word Rush', goal: 'Decode clues and build a word streak.', howToPlay: ['Tap letters in order or use your keyboard', 'Use the clue to find the full word, then submit', 'Three wrong answers end the run', '3 minutes per run. You can skip up to three words'], statBonus: 'mind', statIcon: Brain },
  word_connect: { icon: Sparkles, title: 'Word Connect', goal: 'Clear as many word boards as you can in 3 minutes.', howToPlay: ['Drag through letters, or tap them and choose Connect word', 'Each tile can be used once per word', 'Find the hidden words to unlock the next board; bonus words score too', 'One visible 3-minute clock for the whole run; new boards do not reset it'], statBonus: 'mind', statIcon: Brain },
  number_merge: { icon: Grid3X3, title: 'Number Merge', goal: 'Turn small numbers into something bigger.', howToPlay: ['Swipe the board or use the direction buttons', 'Equal tiles merge once per move; each merge earns its new value', 'A new tile appears after each valid move', 'Keep going beyond 2048; the run ends when no moves remain'], statBonus: 'mind', statIcon: Brain },
  energy_beam: {
    icon: Zap,
    title: "Energy Beam",
    goal: "Clear as many alien waves as you can!",
    howToPlay: [
      "Move left/right to dodge attacks",
      "Auto-fire destroys enemies",
      "Empty hearts end the run and save your earned score",
      "No time limit. Finish any time to bank your score"
    ],
    statBonus: 'body',
    statIcon: Heart,
  },
  tap_sequence: {
    icon: Circle,
    title: "Tap Sequence",
    goal: "Keep learning new patterns and build your best run.",
    howToPlay: [
      "Watch orbs light up in sequence",
      "Numbers hide - tap from memory!",
      "Wrong tap replays the sequence and drains a heart",
      "Empty hearts end the run"
    ],
    statBonus: 'mind',
    statIcon: Brain,
  },
  astral_frequency: {
    icon: Rocket,
    title: "Astral Frequency",
    goal: "Race through the cosmic tunnel!",
    howToPlay: [
      "Swipe or tap ◀ ▶ to switch lanes",
      "🔴 RED ASTEROIDS = DANGER! They cost a heart and break your combo",
      "🟡 GOLD CRYSTALS = Points! Collect them",
      "🔵 CYAN SHIELDS = Protection for 1 hit",
      "No time limit. Speed keeps rising. Finish any time to bank your distance"
    ],
    statBonus: 'soul',
    statIcon: Sparkles,
  },
  eclipse_timing: {
    icon: Music,
    title: "Stellar Beats",
    goal: "Find your rhythm with the beat!",
    howToPlay: [
      "Watch notes scroll down the 3 lanes",
      "Tap the lane when notes reach the glowing line",
      "Chain combos for multiplied points!"
    ],
    statBonus: 'soul',
    statIcon: Sparkles,
  },
  starfall_dodge: {
    icon: Smartphone,
    title: "Starfall Dodge",
    goal: "Dodge and collect through the starfall!",
    howToPlay: [
      "📱 Tilt or swipe to dodge debris",
      "Debris hits cost hearts; empty hearts end the run",
      "Collect 💎 crystals for bonus points",
      "Longer survival and better crystal runs score higher"
    ],
    statBonus: 'body',
    statIcon: Heart,
  },
  soul_serpent: {
    icon: Zap,
    title: "Soul Serpent",
    goal: "Grow your serpent and collect stardust!",
    howToPlay: [
      "Tap the top, bottom, left or right of the play area, or swipe",
      "Collect glowing stardust to grow longer",
      "Self-collisions end the run; finish early whenever you want to save your score"
    ],
    statBonus: 'body',
    statIcon: Heart,
  },
  orb_match: {
    icon: Grid3X3,
    title: "Starburst",
    goal: "Build matches and combos!",
    howToPlay: [
      "Touch and drag any orb across the grid",
      "Orbs swap positions as you pass through",
      "Match 3+ of the same color to score",
      "Chain combos for bonus points!"
    ],
    statBonus: 'soul',
    statIcon: Sparkles,
  },
  galactic_match: {
    icon: Layers,
    title: "Galactic Match",
    goal: "Match pairs, grow the board, and see how far you can go.",
    howToPlay: [
      "All cards revealed at start - MEMORIZE!",
      "Cards hide - match pairs from memory",
      "Wrong matches drain hearts; empty hearts end the run",
      "Keep clearing boards, then choose Finish run to save your score"
    ],
    statBonus: 'mind',
    statIcon: Brain,
  },
  cosmiq_grid: {
    icon: LayoutGrid,
    title: "Cosmiq Grid",
    goal: "Fill the grid with numbers 1-4!",
    howToPlay: [
      "Each row must have 1, 2, 3, 4",
      "Each column must have 1, 2, 3, 4",
      "Each 2×2 box must have 1, 2, 3, 4",
      "Tap a cell, then tap a number to place"
    ],
    statBonus: 'mind',
    statIcon: Brain,
  },
  stellar_flow: {
    icon: Target,
    title: "Pathfinder",
    goal: "Connect matching orbs with flowing paths!",
    howToPlay: [
      "Drag from one orb to its matching pair",
      "Paths cannot cross each other",
      "Fill every cell to complete the puzzle",
      "Faster times = higher scores!"
    ],
    statBonus: 'soul',
    statIcon: Sparkles,
  },
};

const STAT_COLORS = {
  mind: '#93c5fd',
  body: '#fda4af',
  soul: '#d8b4fe',
};

export const GameInstructionsOverlay = ({ gameType, onReady }: GameInstructionsOverlayProps) => {
  const reduceMotion = useReducedMotion();
  const instruction = GAME_INSTRUCTIONS[gameType];
  const Icon = instruction.icon;
  const StatIcon = instruction.statIcon;
  const statColor = STAT_COLORS[instruction.statBonus];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="story-menu encounter-menu px-6 py-7 flex flex-col items-center"
    >
      {/* Animated icon */}
      <motion.div
        className="relative mb-6"
        initial={reduceMotion ? false : { scale: .9 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15 }}
      >
        <motion.div
          className="absolute inset-0 rounded-full blur-xl opacity-50"
          style={{ backgroundColor: statColor }}
          animate={reduceMotion ? { opacity: .15 } : { scale: [1, 1.08, 1], opacity: [.12, .2, .12] }}
          transition={{
            duration: 5,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        <div 
          className="encounter-medallion relative p-4 rounded-full"
          style={{ 
            background: `linear-gradient(135deg, ${statColor}40, ${statColor}20)`,
            border: `2px solid ${statColor}60`
          }}
        >
          <Icon 
            className="w-12 h-12" 
            style={{ color: statColor, filter: `drop-shadow(0 0 8px ${statColor})` }}
          />
        </div>
      </motion.div>

      {/* Title */}
      <motion.h3
        className="story-title text-2xl mb-2 text-center"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        {instruction.title}
      </motion.h3>

      {/* Goal */}
      <motion.p
        className="encounter-copy text-sm text-center mb-5"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        {instruction.goal}
      </motion.p>

      {/* How to Play */}
      <motion.div
        className="story-panel w-full space-y-4 mb-5 p-4"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <h4 className="story-eyebrow">
          How to Play
        </h4>
        <div className="space-y-3">
          {instruction.howToPlay.map((step, index) => (
            <motion.div
              key={index}
              className="encounter-copy flex items-start gap-3 text-sm"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + index * 0.1 }}
            >
              <span 
                className="encounter-step mt-0.5 flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold"
              >
                {index + 1}
              </span>
              <span>{step}</span>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Stat bonus indicator */}
      <motion.div
        className="flex items-center gap-2 mb-5 px-4 py-2 rounded-full"
        style={{ 
          backgroundColor: `${statColor}15`,
          border: `1px solid ${statColor}30`
        }}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5 }}
      >
        <StatIcon className="w-4 h-4" style={{ color: statColor }} />
        <span className="text-sm font-medium capitalize" style={{ color: statColor }}>
          {instruction.statBonus} Stat Bonus
        </span>
      </motion.div>

      {/* Ready button */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="w-full"
      >
        <Button
          onClick={onReady}
          size="lg"
          className="story-action min-h-12 w-full px-8"
        >
          Ready!
        </Button>
      </motion.div>
    </motion.div>
  );
};
