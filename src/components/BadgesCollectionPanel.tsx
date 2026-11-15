import { BadgeCollections } from '@/features/badges/BadgeCollections';
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "./ui/card";
import { Badge } from "./ui/badge";
import { Skeleton } from "./ui/skeleton";
import { Award } from "lucide-react";
import { BADGE_CATALOG, BadgeCategory, CATEGORY_LABELS, BadgeDefinition } from "@/data/badgeCatalog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import type { CompanionLayoutMode } from "@/hooks/useCompanionLayoutMode";
import { normalizeAchievementType } from "@/lib/achievementTypes";
import { isSupabaseMissingRelationError } from "@/utils/supabaseSchemaErrors";
import { isCoreBadge } from "@/config/collectionMilestones";
import { Button } from "./ui/button";

type FilterCategory = 'all' | BadgeCategory;

interface BadgesCollectionPanelProps {
  layoutMode?: CompanionLayoutMode;
}

export const BadgesCollectionPanel = ({ layoutMode = "mobile" }: BadgesCollectionPanelProps) => {
  const { user } = useAuth();
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [selectedBadge, setSelectedBadge] = useState<{ badge: BadgeDefinition; earned: boolean } | null>(null);
  const isDesktop = layoutMode === "desktop";

  const { data: earnedAchievements, isLoading, isError, refetch } = useQuery({
    queryKey: ["achievements", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user?.id) return [];
      // Quiet reconciliation of the eight milestones only; never rolls gifts.
      try {
        const { error: syncError } = await supabase.rpc("sync_core_badges");
        if (syncError) throw syncError;
      } catch (syncError) {
        // Older servers or a failed reconciliation must not hide earned history.
        console.warn("Core badge sync deferred", syncError);
      }
      const { data, error } = await supabase
        .from("achievements")
        .select("achievement_type, earned_at")
        .eq("user_id", user.id);
      if (isSupabaseMissingRelationError(error, "achievements")) {
        return [];
      }
      if (error) throw error;
      return data || [];
    },
  });

  const earnedTypes = useMemo(() => {
    return new Set(
      (earnedAchievements ?? [])
        .map((achievement) => normalizeAchievementType(achievement.achievement_type))
        .filter(Boolean),
    );
  }, [earnedAchievements]);

  const availableBadges = useMemo(() => BADGE_CATALOG.filter(b =>
    isCoreBadge(b.achievementType) || earnedTypes.has(b.achievementType)
  ), [earnedTypes]);
  // A category can disappear after switching accounts. Do not leave a blank tab.
  const effectiveFilter = availableBadges.some(b => b.category === activeFilter) ? activeFilter : 'all';
  const filteredBadges = useMemo(() => effectiveFilter === 'all' ? availableBadges
    : availableBadges.filter(b => b.category === effectiveFilter), [effectiveFilter, availableBadges]);

  const earnedBadges = useMemo(() => {
    return filteredBadges.filter(b => earnedTypes.has(b.achievementType) && isCoreBadge(b.achievementType));
  }, [filteredBadges, earnedTypes]);
  const earlierBadges = filteredBadges.filter(b => earnedTypes.has(b.achievementType) && !isCoreBadge(b.achievementType));

  const lockedBadges = useMemo(() => {
    return filteredBadges.filter(b => !earnedTypes.has(b.achievementType));
  }, [filteredBadges, earnedTypes]);

  const totalEarned = BADGE_CATALOG.filter(b => earnedTypes.has(b.achievementType)).length;

  const filterCategories: FilterCategory[] = [
    'all',
    'streaks',
    'companion',
    'starpaths',
    'challenges',
    'firsts',
    'special',
    'astral',
  ];

  if (isLoading) {
    return (
      <div className="space-y-4 mt-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isError) return <Card className="p-6" role="alert">
    <p>We couldn't load your badges. Your earned badges are still saved.</p>
    <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
  </Card>;

  return (
    <div className={`space-y-6 ${isDesktop ? "mt-0" : "mt-6"}`}>
      {/* Header Stats */}
      <Card className="rounded-3xl p-5 bg-gradient-to-br from-primary/10 via-black/20 to-amber-200/5 border-white/10">
        <div className="flex items-center gap-3 mb-2">
          <Award className="h-6 w-6 text-primary" />
          <h3 className="text-lg font-semibold">Your Badges</h3>
        </div>
        <p className="text-2xl font-bold">
          <span className="text-primary">{totalEarned}</span>
          <span className="text-muted-foreground text-lg font-normal"> earlier badges earned</span>
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Your first milestones and the adventures beyond them.</p>
      </Card>

      {/* Filter Tabs */}
      <div className={`flex gap-2 pb-2 ${isDesktop ? "flex-wrap overflow-visible" : "overflow-x-auto scrollbar-hide"}`}>
        {filterCategories.filter(cat => cat === 'all' || availableBadges.some(b => b.category === cat)).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveFilter(cat)}
            aria-pressed={effectiveFilter === cat}
            className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              effectiveFilter === cat
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary/50 text-muted-foreground hover:bg-secondary'
            }`}
          >
            {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Earned Badges */}
      {earnedBadges.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            Milestones reached
          </h4>
          <div className={`grid gap-3 ${isDesktop ? "grid-cols-4 xl:grid-cols-5" : "grid-cols-3 sm:grid-cols-4"}`}>
            {earnedBadges.map((badge) => (
              <BadgeCard key={badge.id} badge={badge} earned onSelect={(b) => setSelectedBadge({ badge: b, earned: true })} />
            ))}
          </div>
        </div>
      )}

      {/* Locked Badges */}
      {lockedBadges.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            Still to come
          </h4>
          <div className={`grid gap-3 ${isDesktop ? "grid-cols-4 xl:grid-cols-5" : "grid-cols-3 sm:grid-cols-4"}`}>
            {lockedBadges.map((badge) => (
              <BadgeCard key={badge.id} badge={badge} earned={false} onSelect={(b) => setSelectedBadge({ badge: b, earned: false })} />
            ))}
          </div>
        </div>
      )}

      {earlierBadges.length > 0 && <details className="rounded-2xl border border-white/10 bg-black/10 p-4">
        <summary className="cursor-pointer text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Earlier badges ({earlierBadges.length})</summary>
        <p className="mt-2 text-xs text-muted-foreground">Part of your story. Always yours.</p>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {earlierBadges.map(badge => <BadgeCard key={badge.id} badge={badge} earned onSelect={b => setSelectedBadge({ badge: b, earned: true })} />)}
        </div>
      </details>}

      {filteredBadges.length === 0 && (
        <Card className="p-8 text-center">
          <Award className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-muted-foreground">No badges in this category yet</p>
        </Card>
      )}

      <BadgeCollections key={user?.id || "signed-out"} />

      {/* Badge Detail Dialog */}
      <Dialog open={!!selectedBadge} onOpenChange={() => setSelectedBadge(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-[340px] rounded-2xl border-white/10 bg-[#141c22]/95 font-body backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle className="text-center">
              {selectedBadge?.badge.title}
            </DialogTitle>
          </DialogHeader>
          {selectedBadge && (
            <div className="text-center space-y-4 py-2">
              <div className={`text-6xl ${selectedBadge.earned ? '' : 'grayscale'}`}>
                {selectedBadge.earned ? (
                  <BadgePreview badge={selectedBadge.badge} className="h-40 w-40 rounded-2xl mx-auto object-contain" />
                ) : (
                  <BadgePreview badge={selectedBadge.badge} className="h-40 w-40 rounded-2xl mx-auto object-contain opacity-60" />
                )}
              </div>
              {selectedBadge.earned ? (
                <>
                  <p className="text-muted-foreground">{selectedBadge.badge.description}</p>
                  <Badge 
                    className="capitalize bg-white/5 text-muted-foreground border-white/10"
                  >
                    {selectedBadge.badge.tier}
                  </Badge>
                </>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium">How to unlock:</p>
                  <p className="text-muted-foreground">{selectedBadge.badge.unlockHint}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

interface BadgeCardProps {
  badge: BadgeDefinition;
  earned: boolean;
  onSelect: (badge: BadgeDefinition) => void;
}

const BadgeCard = ({ badge, earned, onSelect }: BadgeCardProps) => {
  return (
    <button
      type="button"
      aria-label={earned ? `${badge.title}, ${badge.tier}` : `${badge.title}: ${badge.unlockHint}`}
      onClick={() => onSelect(badge)}
      className={`relative rounded-xl border p-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        earned
          ? 'bg-black/20 border-white/10 hover:bg-white/5'
          : 'bg-black/10 border-white/5 text-muted-foreground hover:bg-white/5'
      }`}
    >
      {/* Badge Icon */}
      <div className={`text-3xl mb-2 ${earned ? '' : 'grayscale'}`}>
        {earned ? (
          <BadgePreview badge={badge} className="h-20 w-20 max-w-full rounded-xl mx-auto object-contain" />
        ) : (
          <BadgePreview badge={badge} className="h-20 w-20 max-w-full rounded-xl mx-auto object-contain opacity-50" />
        )}
      </div>

      {/* Badge Title */}
      <p className={`text-xs font-medium line-clamp-2 ${earned ? 'text-foreground' : 'text-muted-foreground'}`}>
        {badge.title}
      </p>

      {/* Tier Indicator */}
      {earned && (
        <span className="mt-1 block text-[10px] capitalize text-muted-foreground">{badge.tier}</span>
      )}
    </button>
  );
};

const BadgePreview = ({ badge, className }: { badge: BadgeDefinition; className?: string }) => {
  const [failed, setFailed] = useState(false);
  const previewUrl = badge.image_url || null;

  if (previewUrl && !failed) {
    return (
      <img
        src={previewUrl}
        alt={badge.title}
        className={className}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }

  return <span className={`inline-flex items-center justify-center ${className ?? ""}`}><Award aria-label={badge.title} className="h-8 w-8 text-muted-foreground" /></span>;
};
