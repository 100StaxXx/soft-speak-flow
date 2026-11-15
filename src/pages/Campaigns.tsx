import { markCampaignIdeaCreated } from '@/features/campaign-plan/campaignIdeaHistory';
import { CampaignIdeas } from "@/features/campaign-plan/CampaignIdeas";
import { ArcOverview } from "@/features/storybook/ArcOverview";
import { JoinEpicDialog } from "@/components/JoinEpicDialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Plus, Target, Trophy } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import { CinematicPageBackground } from "@/components/CinematicPageBackground";
import { PageInfoButton } from "@/components/PageInfoButton";
import { PageInfoModal } from "@/components/PageInfoModal";
import { CampaignCard } from "@/components/CampaignCard";
import { JourneyTodayQuests } from "@/features/storybook/JourneyTodayQuests";
import { Pathfinder } from "@/components/Pathfinder";
import { CampaignCreatedAnimation } from "@/components/CampaignCreatedAnimation";
import { Button } from "@/components/ui/button";
import { clearShellCardClassName } from "@/components/ui/card";
import { ACTIVE_CAMPAIGN_LIMIT_MESSAGE, hasReachedActiveCampaignLimit } from "@/features/epics/constants";
import { useEpics } from "@/hooks/useEpics";
import { useAuth } from "@/hooks/useAuth";
import { useJourneysCompanionVisual } from "@/hooks/useJourneysCompanionVisual";
import { useMainTabVisibility } from "@/contexts/MainTabVisibilityContext";
import { cn } from "@/lib/utils";
import { getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";
import {
  clearCampaignBuilderDraftSnapshot,
  clearCreationPopupMarker,
  readCampaignBuilderDraftSnapshot,
  readCreationPopupMarker,
  type CampaignBuilderDraftSnapshot,
  writeCreationPopupMarker,
} from "@/utils/creationPopupPersistence";
import { CAMPAIGN_CREATED_ANIMATION_COMPLETE_EVENT } from "@/utils/tutorialEvents";

interface CreatedCampaignData {
  id?: string;
  title: string;
  habits: Array<{ title: string }>;
  manual?: boolean;
}

const CAMPAIGN_CTA_CLASS = "h-11 w-11 shrink-0 rounded-full text-foreground hover:bg-white/10";
const CAMPAIGN_PANEL_CLASS = cn(
  "rounded-[32px] border border-celestial-blue/18",
  clearShellCardClassName,
);

const Campaigns = () => {
  const prefersReducedMotion = useReducedMotion();
  const { isTabActive } = useMainTabVisibility();
  const {
    activeEpics,
    completedEpics,
    isLoading,
    createEpic,
    isCreating,
    renameEpic,
    updateEpicStatus,
  } = useEpics({ enabled: isTabActive });
  const { user } = useAuth();
  const { favoriteColor: companionFavoriteColor } = useJourneysCompanionVisual();
  const companionFrostedThemeStyle = useMemo(
    () => getCompanionFrostedThemeStyle(companionFavoriteColor),
    [companionFavoriteColor],
  );
  const [showPathfinder, setShowPathfinder] = useState(false);
  const [pathfinderSessionKey, setPathfinderSessionKey] = useState(0);
  const [pathfinderResumeDraft, setPathfinderResumeDraft] = useState<CampaignBuilderDraftSnapshot | null>(null);
  const [pathfinderResumeDraftKey, setPathfinderResumeDraftKey] = useState<string | null>(null);
  const [showPageInfo, setShowPageInfo] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [showCreatedAnimation, setShowCreatedAnimation] = useState(false);
  const [createdCampaignData, setCreatedCampaignData] = useState<CreatedCampaignData | null>(null);
  const [createdIdea,setCreatedIdea] = useState<{userId:string;key:string}|null>(null);
  const [openCreatedCampaignId,setOpenCreatedCampaignId] = useState<string|null>(null);
  const clearOpenRequest = useCallback(() => setOpenCreatedCampaignId(null), []);
  const currentUserId = useRef(user?.id); currentUserId.current = user?.id;
  const hasConsumedResumeRef = useRef(false);

  const hasCampaigns = activeEpics.length > 0 || completedEpics.length > 0;
  const hasReachedLimit = hasReachedActiveCampaignLimit(activeEpics.length);

  const openCampaignBuilder = useCallback(() => {
    clearCreationPopupMarker(user?.id, "campaign");
    clearCampaignBuilderDraftSnapshot(user?.id);
    setPathfinderResumeDraft(null);
    setPathfinderResumeDraftKey(null);
    setPathfinderSessionKey((currentKey) => currentKey + 1);
    setShowPathfinder(true);
  }, [user?.id]);

  const openSuggestedCampaign = useCallback((draft: CampaignBuilderDraftSnapshot) => {
    clearCreationPopupMarker(user?.id, "campaign");
    clearCampaignBuilderDraftSnapshot(user?.id);
    setPathfinderResumeDraft(draft);
    setPathfinderResumeDraftKey(`suggestion-${draft.updatedAt}`);
    setPathfinderSessionKey(key => key + 1);
    setShowPathfinder(true);
  }, [user?.id]);

  const clearCampaignCreationPopupState = useCallback(() => {
    clearCreationPopupMarker(user?.id, "campaign");
    clearCampaignBuilderDraftSnapshot(user?.id);
    setPathfinderResumeDraft(null);
    setPathfinderResumeDraftKey(null);
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !showPathfinder) return;

    writeCreationPopupMarker(user.id, {
      surface: "campaign",
      route: "/campaigns",
      selectedDate: null,
      updatedAt: new Date().toISOString(),
    });
  }, [showPathfinder, user?.id]);

  useEffect(() => {
    if (hasConsumedResumeRef.current) return;
    if (!isTabActive) return;
    if (!user?.id) return;
    if (showPathfinder) return;

    const marker = readCreationPopupMarker(user.id);
    if (!marker || marker.surface !== "campaign" || marker.route !== "/campaigns") return;

    hasConsumedResumeRef.current = true;

    const draft = readCampaignBuilderDraftSnapshot(user.id);
    setPathfinderResumeDraft(draft);
    setPathfinderResumeDraftKey(`resume-${marker.updatedAt}`);
    setPathfinderSessionKey((currentKey) => currentKey + 1);
    setShowPathfinder(true);
  }, [isTabActive, showPathfinder, user?.id]);

  const handleCreateCampaign = useCallback(async (data: Parameters<typeof createEpic>[0]) => {
    try {
      const result = await createEpic(data);
      if (currentUserId.current !== user?.id) return;
      if (pathfinderResumeDraft?.sourceIdeaKey && user?.id) {
        markCampaignIdeaCreated(user.id, pathfinderResumeDraft.sourceIdeaKey);
        setCreatedIdea({userId:user.id,key:pathfinderResumeDraft.sourceIdeaKey});
      }
      clearCampaignCreationPopupState();
      setShowPathfinder(false);
      setCreatedCampaignData({
        id: result?.epic?.id,
        title: data.title,
        habits: data.habits.map((habit) => ({ title: habit.title })),
      });
      setShowCreatedAnimation(true);
    } catch (error) {
      console.error("Failed to create campaign:", error);
      throw error;
    }
  }, [clearCampaignCreationPopupState, createEpic, pathfinderResumeDraft?.sourceIdeaKey, user?.id]);

  const handleAnimationComplete = useCallback(() => {
    setShowCreatedAnimation(false);
    setOpenCreatedCampaignId(createdCampaignData?.id ?? null);
    setCreatedCampaignData(null);
    window.dispatchEvent(new CustomEvent(CAMPAIGN_CREATED_ANIMATION_COMPLETE_EVENT));
  }, [createdCampaignData?.id]);

  return (
    <PageTransition mode="instant">
      <CinematicPageBackground preset="campaigns" />
      <div
        className="min-h-screen pb-nav-safe pt-safe px-4 relative z-10"
        style={companionFrostedThemeStyle}
        data-testid="campaigns-theme-scope"
      >
        <div className="mx-auto w-full max-w-[1120px]">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            className="relative mb-6 text-center"
          >
            <div className="absolute right-0 top-0">
              <PageInfoButton onClick={() => setShowPageInfo(true)} />
            </div>
            <h1 className="mt-1 bg-gradient-to-r from-celestial-blue via-sky-300 to-cyan-100 bg-clip-text text-3xl font-semibold tracking-tight text-transparent">
              Journey
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your story, one day at a time.
            </p>
          </motion.div>

          {isTabActive && <>
            <ArcOverview />
            <JourneyTodayQuests />

          </>}

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: prefersReducedMotion ? 0 : 0.08, duration: prefersReducedMotion ? 0 : 0.2 }}
            className="space-y-6"
          >
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-36 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : !hasCampaigns ? (
              <div
                data-testid="campaigns-empty-state-panel"
                className={cn(CAMPAIGN_PANEL_CLASS, "border-dashed px-6 py-12 text-center")}
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-celestial-blue/15 text-celestial-blue">
                  <Target className="h-8 w-8" />
                </div>
                <h2 className="mt-5 text-2xl font-semibold text-foreground">No campaigns yet</h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
                  Bring a bigger goal to life with your own tasks, or ask your companion to help you plan.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  aria-label="Create campaign"
                  data-testid="campaigns-empty-state-button"
                  data-tour="campaign-builder-launcher"
                  className="mt-6 rounded-xl"
                  onClick={openCampaignBuilder}
                >
                  <Plus className="mr-2 h-4 w-4" aria-hidden="true" />Create a campaign
                </Button>
              </div>
            ) : (
                <section data-testid="campaigns-existing-section">
                  <div className="mb-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                      <Target className="h-4 w-4 text-celestial-blue" />
                      <span className="flex-1">Your campaigns</span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Create campaign"
                        data-testid="campaigns-create-button"
                        data-tour="campaign-builder-launcher"
                        className={CAMPAIGN_CTA_CLASS}
                        disabled={hasReachedLimit}
                        onClick={openCampaignBuilder}
                      >
                        <Plus className="h-5 w-5" aria-hidden="true" />
                      </Button>
                    </div>
                      {hasReachedLimit ? (
                        <p className="text-sm text-muted-foreground">
                          {ACTIVE_CAMPAIGN_LIMIT_MESSAGE}
                        </p>
                      ) : null}
                  </div>
                  <div className="space-y-4">
                    {activeEpics.length > 0 ? (
                      activeEpics.map((epic) => (
                        <CampaignCard
                          key={epic.id}
                          compact
                          campaign={epic}
                          openRequest={openCreatedCampaignId===epic.id}
                          onOpenRequestHandled={clearOpenRequest}
                          onRename={async (title) => {
                            await renameEpic({ epicId: epic.id, title });
                          }}
                          onComplete={() => updateEpicStatus({ epicId: epic.id, status: "completed" })}
                          onAbandon={() => updateEpicStatus({ epicId: epic.id, status: "abandoned" })}
                        />
                      ))
                    ) : (
                      <div className="rounded-[24px] border border-celestial-blue/18 bg-celestial-blue/[0.08] px-4 py-6 text-sm text-muted-foreground backdrop-blur-xl">
                        No active campaigns right now. Start one when you want a bigger container than a single quest.
                      </div>
                    )}
                  </div>
                </section>
            )}

            {isTabActive && user && !isLoading && !hasReachedLimit && (
              <CampaignIdeas
                key={user.id}
                userId={user.id}
                createdIdeaKey={createdIdea?.userId === user.id ? createdIdea.key : null}
                existingTitles={[...activeEpics, ...completedEpics].map(epic => epic.title)}
                onDraft={openSuggestedCampaign}
              />
            )}

            {!isLoading && hasCampaigns && (
                <details>
                  <summary className="cursor-pointer py-3 text-sm text-muted-foreground">Completed campaigns ({completedEpics.length})</summary>
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                    <Trophy className="h-4 w-4 text-stardust-gold" />
                    Completed campaigns
                  </div>
                  <div className="space-y-4">
                    {completedEpics.length > 0 ? (
                      completedEpics.map((epic) => (
                        <CampaignCard compact key={epic.id} campaign={epic} />
                      ))
                    ) : (
                      <div className="rounded-[24px] border border-celestial-blue/18 bg-celestial-blue/[0.08] px-4 py-6 text-sm text-muted-foreground backdrop-blur-xl">
                        Completed campaigns will collect here as your long-form wins stack up.
                      </div>
                    )}
                  </div>
                </details>
            )}
          </motion.div>

          <div className="mt-5 flex flex-wrap gap-2"><Button variant="ghost" size="sm" onClick={() => setShowJoin(true)}>Join a campaign</Button></div>

          {showJoin && <JoinEpicDialog open={showJoin} onOpenChange={setShowJoin} />}
          <Pathfinder
            key={pathfinderSessionKey}
            open={showPathfinder}
            onOpenChange={(open) => {
              setShowPathfinder(open);
              if (!open) {
                clearCampaignCreationPopupState();
              }
            }}
            onCreateEpic={handleCreateCampaign}
            onManualCreated={(title, tasks) => {
              setCreatedCampaignData({ title, habits: tasks, manual: true });
              setShowCreatedAnimation(true);
            }}
            isCreating={isCreating}
            resumeDraft={pathfinderResumeDraft}
            resumeDraftKey={pathfinderResumeDraftKey}
            persistenceRoute="/campaigns"
            userId={user?.id}
            showTemplatesFirst={false}
            companionFrostedThemeStyle={companionFrostedThemeStyle}
          />

          <CampaignCreatedAnimation
            isVisible={showCreatedAnimation}
            campaignTitle={createdCampaignData?.title || ""}
            habits={createdCampaignData?.habits || []}
            itemLabel={createdCampaignData?.manual ? "quest" : "ritual"}
            onComplete={handleAnimationComplete}
          />

          <PageInfoModal
            open={showPageInfo}
            onClose={() => setShowPageInfo(false)}
            title="About Journey"
            icon={Target}
            description="One seasonal story brings your quests and campaigns together."
            features={[
              "Build a plan with Planner or schedule your own tasks",
              "Keep campaigns on their own timelines, across seasons",
              "Read daily picture-book Episodes and shape tomorrow",
              "Use campaigns to guide the quests you schedule each day",
            ]}
            tip="Start a campaign when a goal needs structure, rhythm, and consistency over time."
          />
        </div>
      </div>
    </PageTransition>
  );
};

export default Campaigns;
