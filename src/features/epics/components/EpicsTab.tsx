import { useAuth } from "@/hooks/useAuth";
import { memo, useState, useCallback } from "react";
import { CampaignCard } from "@/components/CampaignCard";
import { Pathfinder } from "@/components/Pathfinder";
import { JoinEpicDialog } from "@/components/JoinEpicDialog";
import { EpicsTutorialModal } from "@/components/EpicsTutorialModal";
import { CampaignEmptyStateModal } from "./CampaignEmptyStateModal";
import { CampaignCreatedAnimation } from "@/components/CampaignCreatedAnimation";
import { useEpics } from "@/hooks/useEpics";
import { useFirstTimeModal } from "@/hooks/useFirstTimeModal";
import { HelpCircle, Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ACTIVE_CAMPAIGN_LIMIT, hasReachedActiveCampaignLimit } from "@/features/epics/constants";

interface CreatedCampaignData {
  title: string;
  habits: Array<{ title: string }>;
}

export const EpicsTab = memo(function EpicsTab() {
  const { user } = useAuth();
  const { activeEpics, completedEpics, isLoading, createEpic, isCreating, updateEpicStatus } = useEpics();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [showTemplatesFirst, setShowTemplatesFirst] = useState(false);
  const [joinEpicDialogOpen, setJoinEpicDialogOpen] = useState(false);
  const [showCreatedAnimation, setShowCreatedAnimation] = useState(false);
  const [createdCampaignData, setCreatedCampaignData] = useState<CreatedCampaignData | null>(null);
  const {
    showModal: showTutorial,
    dismissModal: dismissTutorial,
    openModal: openTutorial,
  } = useFirstTimeModal("epics");

  const hasCampaigns = activeEpics.length > 0 || completedEpics.length > 0;

  const handleAddCampaign = useCallback(() => {
    setShowTemplatesFirst(false);
    setWizardOpen(true);
  }, []);

  const handleCreateEpic = useCallback(async (data: Parameters<typeof createEpic>[0]) => {
    try {
      // Wait for mutation to complete
      await createEpic(data);
      // Close wizard after successful creation
      setWizardOpen(false);
      // Store data for celebration animation
      setCreatedCampaignData({
        title: data.title,
        habits: data.habits.map(h => ({ title: h.title })),
      });
      // Show celebration
      setShowCreatedAnimation(true);
    } catch (error) {
      // Error is already handled by the mutation's onError
      console.error('Failed to create campaign:', error);
      throw error;
    }
  }, [createEpic]);

  const handleAnimationComplete = useCallback(() => {
    setShowCreatedAnimation(false);
    setCreatedCampaignData(null);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openTutorial}
          className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          aria-label="Replay campaigns tutorial"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          Tutorial
        </button>
      </div>
      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div
            key="skeleton"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {/* Inline skeleton for tab content */}
            {[1, 2].map((i) => (
              <div key={i} className="rounded-2xl border border-border/50 overflow-hidden animate-pulse">
                <div className="h-32 bg-muted/20" />
                <div className="p-4 space-y-3">
                  <div className="h-6 w-2/3 bg-muted/30 rounded" />
                  <div className="h-4 w-1/2 bg-muted/20 rounded" />
                  <div className="h-2 w-full bg-muted/20 rounded-full" />
                </div>
              </div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            {/* Full-screen empty state modal */}
            <CampaignEmptyStateModal
              open={!hasCampaigns}
              onLaunch={handleAddCampaign}
            />

            {/* Active Campaigns */}
            {activeEpics.map((epic, index) => (
              <motion.div
                key={epic.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <CampaignCard
                  campaign={epic}
                  onComplete={() => updateEpicStatus({ epicId: epic.id, status: "completed" })}
                  onAbandon={() => updateEpicStatus({ epicId: epic.id, status: "abandoned" })}
                />
              </motion.div>
            ))}

            {/* Completed Campaigns */}
            {completedEpics.map((epic, index) => (
              <motion.div
                key={epic.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: (activeEpics.length + index) * 0.05 }}
              >
                <CampaignCard campaign={epic} />
              </motion.div>
            ))}

            {/* Subtle Add Button - Only when has campaigns and under limit */}
            {hasCampaigns && !hasReachedActiveCampaignLimit(activeEpics.length) && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleAddCampaign}
                aria-label={`Create campaign (${ACTIVE_CAMPAIGN_LIMIT} max active)`}
                className="mx-auto flex items-center justify-center w-10 h-10 text-muted-foreground/50 hover:text-muted-foreground transition-all"
              >
                <Plus className="w-4 h-4" />
              </motion.button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pathfinder */}
      <Pathfinder
        userId={user?.id}
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onCreateEpic={handleCreateEpic}
        isCreating={isCreating}
        showTemplatesFirst={showTemplatesFirst}
      />

      {/* Join Epic Dialog */}
      <JoinEpicDialog
        open={joinEpicDialogOpen}
        onOpenChange={setJoinEpicDialogOpen}
      />
      
      {/* First-time Tutorial Modal */}
      <EpicsTutorialModal open={showTutorial} onClose={dismissTutorial} />

      {/* Campaign Created Celebration */}
      <CampaignCreatedAnimation
        isVisible={showCreatedAnimation}
        campaignTitle={createdCampaignData?.title || ''}
        habits={createdCampaignData?.habits || []}
        onComplete={handleAnimationComplete}
      />
    </div>
  );
});
