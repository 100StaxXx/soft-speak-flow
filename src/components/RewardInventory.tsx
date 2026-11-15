/**
 * Reward Inventory Component
 * View and equip earned epic rewards
 */

import { useState, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, outerShellCardClassName } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Sparkles, Image, Frame, Wand2, Gem } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEpicRewards } from "@/hooks/useEpicRewards";
import type { UserEpicReward, RewardType } from "@/types/epicRewards";
import { Button } from "@/components/ui/button";
import { RARITY_CONFIG } from "@/types/epicRewards";
import type { CompanionLayoutMode } from "@/hooks/useCompanionLayoutMode";

interface RewardInventoryProps {
  className?: string;
  layoutMode?: CompanionLayoutMode;
}

const REWARD_TYPE_ICONS: Record<RewardType, typeof Image> = {
  background: Image,
  frame: Frame,
  effect: Wand2,
  artifact: Gem,
};

const REWARD_TYPE_LABELS: Record<RewardType, string> = {
  background: 'Backgrounds',
  frame: 'Frames',
  effect: 'Effects',
  artifact: 'Artifacts',
};

const rewardPreviewModules = import.meta.glob("/src/assets/rewards/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const rewardPreviewLocalUrls = Object.fromEntries(
  Object.entries(rewardPreviewModules).map(([modulePath, moduleUrl]) => {
    const filename = modulePath.split("/").pop() || "";
    const rewardId = filename.replace(/\.webp$/i, "");
    return [rewardId, moduleUrl];
  }),
) as Record<string, string>;

export const RewardInventory = memo(({ className, layoutMode = "mobile" }: RewardInventoryProps) => {
  const { userRewards, equipReward, isEquipping, isLoading, isError, retry } = useEpicRewards();
  const [activeTab, setActiveTab] = useState<RewardType>('background');
  const isDesktop = layoutMode === "desktop";

  // Group user rewards by type
  const groupedRewards = userRewards.reduce((acc, reward) => {
    const type = reward.epic_rewards?.reward_type;
    if (type) {
      if (!acc[type]) acc[type] = [];
      acc[type].push(reward);
    }
    return acc;
  }, {} as Record<RewardType, UserEpicReward[]>);

  const populatedTypes = (Object.keys(REWARD_TYPE_LABELS) as RewardType[]).filter(type => groupedRewards[type]?.length);
  const selectedTab = populatedTypes.includes(activeTab) ? activeTab : populatedTypes[0];

  const handleToggleEquip = (userReward: UserEpicReward) => {
    if (isEquipping || userReward.epic_rewards?.reward_type === 'artifact') return;
    equipReward({ 
      rewardId: userReward.reward_id, 
      equip: !userReward.is_equipped 
    });
  };

  if (isLoading) {
    return (
      <Card className={cn("p-6", outerShellCardClassName, className)}>
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </Card>
    );
  }

  if (isError) return <Card className={cn("p-6", outerShellCardClassName, className)} role="alert">
    <p>We couldn't load your keepsakes. Your collection is still saved.</p>
    <Button variant="outline" onClick={() => void retry()}>Try again</Button>
  </Card>;

  return (
    <Card className={cn("overflow-hidden", outerShellCardClassName, className)}>
      <div className="p-5 border-b border-white/10 bg-gradient-to-br from-primary/10 via-transparent to-amber-200/5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-lg">Keepsakes</h3>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {userRewards.length > 0 ? `${userRewards.length} collected along the way` : 'Little reminders of how far you have come.'}
        </p>
      </div>

      {populatedTypes.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">
        <Gem aria-hidden="true" className="mx-auto mb-3 h-8 w-8 text-amber-200/60" />
        <p>Keepsakes are occasional surprises, not another checklist.</p>
        <p className="mt-2">Your collection will grow as you go.</p>
      </div> : <Tabs value={selectedTab} onValueChange={(v) => setActiveTab(v as RewardType)}>
        <TabsList className="w-full justify-start rounded-none border-b border-border/50 bg-transparent p-0">
          {populatedTypes.map((type) => {
            const Icon = REWARD_TYPE_ICONS[type];
            const count = groupedRewards[type]?.length || 0;
            return (
              <TabsTrigger
                key={type}
                value={type}
                aria-label={REWARD_TYPE_LABELS[type]}
                className="flex-1 rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent py-3"
              >
                <Icon className="w-4 h-4 mr-1.5" />
                <span className="hidden sm:inline">{REWARD_TYPE_LABELS[type]}</span>
                {count > 0 && (
                  <Badge variant="secondary" className="ml-1.5 h-5 px-1.5 text-xs">
                    {count}
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {populatedTypes.map((type) => (
          <TabsContent key={type} value={type} className="p-4 mt-0">
            <div className={cn("grid gap-3", isDesktop ? "grid-cols-3 xl:grid-cols-4" : "grid-cols-2 sm:grid-cols-3")}>
              <AnimatePresence mode="popLayout">
                {/* Unlocked rewards */}
                {groupedRewards[type]?.map((userReward) => (
                  <RewardCard
                    key={userReward.id}
                    userReward={userReward}
                    isEquipped={userReward.is_equipped}
                    onToggleEquip={() => handleToggleEquip(userReward)}
                    isEquipping={isEquipping}
                  />
                ))}
                
              </AnimatePresence>
            </div>

          </TabsContent>
        ))}
      </Tabs>}
    </Card>
  );
});

RewardInventory.displayName = 'RewardInventory';

interface RewardCardProps {
  userReward: UserEpicReward;
  isEquipped: boolean;
  onToggleEquip: () => void;
  isEquipping: boolean;
}

const RewardCard = ({ userReward, isEquipped, onToggleEquip, isEquipping }: RewardCardProps) => {
  const [previewFailed, setPreviewFailed] = useState(false);
  const reward = userReward.epic_rewards;
  if (!reward) return null;

  const rarityConfig = RARITY_CONFIG[reward.rarity];
  // Local bundled preview is fastest (no network). Remote URL remains fallback.
  const previewUrl = rewardPreviewLocalUrls[reward.id] || reward.image_url || null;
  const canEquip = reward.reward_type !== 'artifact';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
    >
      <Card
        className={cn(
          "relative rounded-2xl p-3 transition-colors border",
          isEquipped 
            ? "border-amber-200/40 bg-amber-200/5"
            : "border-white/10 bg-black/10"
        )}
      >
        {/* Equipped indicator */}
        {isEquipped && (
          <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
            <Check className="w-4 h-4 text-primary-foreground" />
          </div>
        )}

        {/* Reward preview */}
        <div 
          className={cn(
            "aspect-square rounded-lg mb-2 flex items-center justify-center",
            "bg-gradient-to-br",
            rarityConfig.bgClass
          )}
        >
          {previewUrl && !previewFailed ? (
            <img
              src={previewUrl}
              alt={reward.name}
              className="h-full w-full rounded-lg object-cover"
              loading="lazy"
              decoding="async"
              onError={() => setPreviewFailed(true)}
            />
          ) : reward.reward_type === 'artifact' && reward.css_effect?.icon ? (
            <span className="text-4xl">{reward.css_effect.icon}</span>
          ) : (
            <Sparkles 
              className="w-8 h-8" 
              style={{ color: rarityConfig.color }} 
            />
          )}
        </div>

        {/* Reward info */}
        <p className="font-medium text-sm truncate">{reward.name}</p>
        <p 
          className="text-xs truncate"
          style={{ color: rarityConfig.color }}
        >
          {rarityConfig.label}
        </p>

        {canEquip ? <Button
          type="button"
          variant="outline"
          className="mt-3 w-full rounded-xl"
          aria-label={`${isEquipped ? 'Unequip' : 'Equip'} ${reward.name}`}
          aria-pressed={isEquipped}
          disabled={isEquipping}
          onClick={onToggleEquip}
        >{isEquipped ? 'Unequip' : 'Equip'}</Button> :
          <p className="mt-3 text-xs text-muted-foreground">Collectible keepsake</p>}

        {isEquipping && (
          <div className="absolute inset-0 bg-background/50 flex items-center justify-center rounded-lg">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
          </div>
        )}
      </Card>
    </motion.div>
  );
};
