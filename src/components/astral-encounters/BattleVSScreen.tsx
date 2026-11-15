import { useReducedMotion, motion } from "framer-motion";
import { Skull, Sparkles, Zap, SkipForward } from "lucide-react";
import { Adversary, AdversaryTier } from "@/types/astralEncounters";
import { Button } from "@/components/ui/button";
import { getStageName } from "@/config/companionStages";
import { formatDisplayLabel } from "@/lib/utils";
import { CompanionImage, CompanionPortraitShell } from "@/components/CompanionImage";
import { isCompanionSceneImageSource, shouldContainCompanionSceneImage } from "@/lib/companionImageFocal";
import "./battleVS.css";

interface BattleVSScreenProps {
  companionImageUrl?: string;
  companionImageFocalX?: number | null;
  companionImageFocalY?: number | null;
  companionName?: string;
  companionStage?: number;
  adversary: Adversary;
  adversaryImageUrl?: string;
  onReady: () => void;
  onPass?: () => void | Promise<void>;
}
const TIER_COLORS: Record<AdversaryTier, string> = {
  common: "#b6c6dc", uncommon: "#75e5b1", rare: "#7cbcff", epic: "#c797ff", legendary: "#ffd57c",
};

export const BattleVSScreen = ({ companionImageUrl, companionImageFocalX, companionImageFocalY,
  companionName = "Companion", companionStage = 0, adversary, adversaryImageUrl, onReady, onPass,
}: BattleVSScreenProps) => {
  const reduced = useReducedMotion();
  const contained = shouldContainCompanionSceneImage(companionImageUrl);
  const portrait = isCompanionSceneImageSource(companionImageUrl) && !contained;
  const companion = companionImageUrl ? <CompanionImage src={companionImageUrl} alt={companionName}
    fit={portrait ? "portrait" : contained ? "contain" : "cover"}
    focalX={companionImageFocalX} focalY={companionImageFocalY} className="h-full w-full" />
    : <Sparkles className="h-16 w-16" />;
  const enter = (side: number) => ({ initial: reduced ? false as const : { x: side * 90, opacity: 0 },
    animate: { x: 0, opacity: 1 }, transition: { type: "spring" as const, stiffness: 190, damping: 23, delay: .08 } });
  return <section className="cosmiq-versus" aria-label="Encounter matchup">
    <div className="cosmiq-versus-backdrop" aria-hidden="true"><i /><i /><i /></div>
    <header className="cosmiq-versus-heading"><span><Zap size={13} /> ASTRAL ENCOUNTER</span>
      <span style={{ color: TIER_COLORS[adversary.tier] || TIER_COLORS.common }}>{formatDisplayLabel(adversary.tier)}</span>
    </header>
    <div className="cosmiq-versus-arena">
      <motion.div {...enter(-1)} className="cosmiq-fighter cosmiq-fighter-ally">
        <div className="cosmiq-fighter-label">YOUR COMPANION</div>
        <div className="cosmiq-fighter-portrait">
          {portrait && companionImageUrl ? <CompanionPortraitShell src={companionImageUrl} className="h-full w-full">{companion}</CompanionPortraitShell> : companion}
        </div>
        <div className="cosmiq-fighter-name"><strong>{companionName}</strong><span>{getStageName(companionStage)}</span></div>
      </motion.div>
      <div className="cosmiq-versus-center" aria-hidden="true">
        <div className="cosmiq-versus-slash" />
        <motion.b initial={reduced ? false : { scale: 2.4, opacity: 0, rotate: -14 }}
          animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ type: "spring", stiffness: 240, damping: 15, delay: .22 }}>VS</motion.b>
      </div>
      <motion.div {...enter(1)} className="cosmiq-fighter cosmiq-fighter-rival">
        <div className="cosmiq-fighter-label">THE CHALLENGE</div>
        <div className="cosmiq-fighter-portrait">{adversaryImageUrl
          ? <img src={adversaryImageUrl} alt={adversary.name} className="h-full w-full object-cover" />
          : <Skull className="h-16 w-16" />}</div>
        <div className="cosmiq-fighter-name"><strong>{adversary.name}</strong><span>{formatDisplayLabel(adversary.theme)}</span></div>
      </motion.div>
    </div>
    <div className="cosmiq-versus-details">
      <div className="cosmiq-versus-stats">{[
        { label: "Phases", value: adversary.phases },
        { label: "Essence", value: formatDisplayLabel(adversary.statType) },
        { label: "Boost", value: `+${adversary.statBoost}` },
      ].map(stat => <div key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong></div>)}</div>
      <p>{adversary.lore}</p>
      <div className="cosmiq-versus-actions">{onPass && <Button onClick={onPass} variant="ghost" className="cosmiq-versus-pass"><SkipForward size={17} /> Pass</Button>}
        <Button onClick={onReady} className="cosmiq-versus-begin"><Zap size={18} /> Begin Harmonization</Button>
      </div>
    </div>
  </section>;
};
