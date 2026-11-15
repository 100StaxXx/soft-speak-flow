import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BattleState } from '@/types/battleSystem';
import { BattleHPBar } from './BattleHPBar';
import { BossPortraitWidescreen } from './BossPortraitWidescreen';

interface BattleOverlayProps {
  battleState: BattleState;
  adversaryImageUrl?: string;
  adversaryName: string;
  showScreenShake?: boolean;
  compact?: boolean;
}

export const BattleOverlay = memo(function BattleOverlay({
  battleState,
  adversaryImageUrl,
  adversaryName,
  showScreenShake = false,
  compact = false,
}: BattleOverlayProps) {
  const isLowHP = battleState.playerHPPercent < 25;
  
  return (
    <motion.div
      className="relative w-full shrink-0"
      animate={showScreenShake ? {
        x: [0, -3, 3, -2, 2, 0],
        y: [0, 2, -2, 1, -1, 0],
      } : {}}
      transition={{ duration: 0.3 }}
    >
      {/* Red vignette for low player HP - warning effect */}
      <AnimatePresence>
        {isLowHP && !battleState.isPlayerDefeated && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.3, 0.5, 0.3] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2, repeat: Infinity }}
            className="fixed inset-0 pointer-events-none z-40"
            style={{
              background: 'radial-gradient(ellipse at center, transparent 40%, rgba(220,38,38,0.4) 100%)',
            }}
          />
        )}
      </AnimatePresence>
      
      {/* Boss Fight Header - iPhone Safe Area */}
      <div 
        className="w-full bg-gradient-to-b from-background via-background/95 to-transparent"
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 8px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}
      >
        <div className={compact ? "rhythm-battle-summary px-3 pb-2 pr-16" : "px-2 pt-0.5 pb-1"}>
          {compact ? (
            <div className="mb-1 flex h-10 items-center gap-2">
              {adversaryImageUrl && <img src={adversaryImageUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />}
              <h2 className="truncate text-xs font-bold uppercase tracking-wide text-purple-200">{adversaryName}</h2>
            </div>
          ) : <>

          {/* Large Widescreen Adversary Image */}
          <BossPortraitWidescreen
            imageUrl={adversaryImageUrl}
            name={adversaryName}
            hpPercent={battleState.adversaryHPPercent}
            isDefeated={battleState.isAdversaryDefeated}
          />
          
          {/* Adversary Name - Compact */}
          <motion.div 
            className="flex items-center justify-center gap-1.5 mt-1 mb-0.5"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <span className="text-purple-400 text-xs">⚔️</span>
            <h2 className="text-sm font-bold text-purple-300 tracking-wide uppercase truncate max-w-[200px]">
              {adversaryName}
            </h2>
            <span className="text-purple-400 text-xs">⚔️</span>
          </motion.div>
          
          </>}
          {/* Full-Width Adversary HP Bar */}
          <div className="w-full px-1">
            <BattleHPBar
              currentHP={battleState.adversaryHP}
              maxHP={battleState.adversaryMaxHP}
              isPlayer={false}
              showNumbers={true}
            />
          </div>
          

        </div>
      </div>
    </motion.div>
  );
});
