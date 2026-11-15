import { campaignRitualSuggestions } from '@/features/campaign-plan/ritualSuggestions';
import type { CampaignPlan } from '@/features/campaign-plan/model';
import { CampaignPlanPanel } from '@/features/campaign-plan/CampaignPlanPanel';
import { JointCampaignPanel } from "@/features/joint-campaigns/JointCampaignPanel";
import { MilestoneActivity, OutcomeAfterPractice } from "@/features/campaign-plan/MilestoneActivity";
import { CampaignRitualTransition } from "@/features/campaign-plan/CampaignRitualTransition";
import { milestonePathPositions, sortGoalMilestones } from "@/utils/goalMilestones";
import { GoalNextStep } from "./journey/GoalNextStep";
import { useRitualHistory } from "@/hooks/useRitualHistory";
import { memo, useState, useMemo, useCallback, useEffect, useRef, type CSSProperties } from "react";
import { ManualCampaignTasks } from "@/features/epics/components/ManualCampaignTasks";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Trophy, Flame, Target, Calendar, Share2, Check, Flag, Pencil, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "@/components/ui/sonner";
import { ConstellationTrail } from "./ConstellationTrail";
import { EpicCheckInDrawer } from "./EpicCheckInDrawer";
import { SmartAdjustPlanDrawer } from "./SmartAdjustPlanDrawer";
import { JourneyDetailDrawer } from "./JourneyDetailDrawer";
import { cn } from "@/lib/utils";
import {
  COMPANION_FROSTED_PLANNER_DARK_CLASS,
  COMPANION_FROSTED_THEME_SCOPE_CLASS,
  getCompanionFrostedThemeStyle,
} from "@/lib/companionFrostedTheme";
import { useCompanion } from "@/hooks/useCompanion";
import { useMilestones } from "@/hooks/useMilestones";
import { useSharedCampaignPathMarkers } from "@/hooks/useSharedCampaignPathMarkers";
import { plannerPathfinderTheme } from "@/components/companion/plannerPathfinderTheme";
import { getEpicDaysRemaining, resolveEpicEndDate } from "@/utils/epicDates";
import { safeClipboardWrite, getClipboardErrorMessage } from "@/utils/clipboard";
import { buildEpicInviteLink, buildEpicInviteShareText } from "@/utils/epicInviteShare";

const CAMPAIGN_SHARE_CANCEL_PATTERNS = ["abort", "cancel", "canceled", "cancelled", "dismiss"];

const isCampaignShareCancelled = (error: unknown): boolean => {
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (error instanceof Error && error.name === "AbortError") return true;

  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === "string"
        ? error
        : String(error);

  const normalized = message.toLowerCase();
  return CAMPAIGN_SHARE_CANCEL_PATTERNS.some((pattern) => normalized.includes(pattern));
};

interface Campaign {
  planning_mode?: "rituals" | "manual";
  id: string;
  user_id: string;
  owner_user_id?: string | null;
  title: string;
  description?: string;
  target_days: number;
  start_date: string;
  end_date: string | null;
  status: string;
  xp_reward?: number | null;
  progress_percentage: number;
  milestone_progress_mode?: string;
  is_public?: boolean;
  invite_code?: string;
  theme_color?: string;
  story_seed?: unknown;
  story_type_slug?: string | null;
  book_title?: string | null;
  total_chapters?: number | null;
  epic_habits?: Array<{
    habit_id: string;
    habits: {
      id: string;
      preferred_time?: string | null;
      category?: string | null;
      reminder_enabled?: boolean | null;
      reminder_minutes_before?: number | null;
      created_at?: string | null;
      ritual_settings?: import("@/utils/ritualPlan").RitualSettings | null;
      title: string;
      difficulty: string;
      description?: string;
      frequency?: string;
      estimated_minutes?: number;
      custom_days?: number[] | null;
      custom_month_days?: number[] | null;
    };
  }>;
}

interface CampaignCardProps {
  openRequest?: boolean;
  onOpenRequestHandled?: () => void;
  compact?: boolean;
  campaign: Campaign;
  onRename?: (nextTitle: string) => Promise<void> | void;
  onComplete?: () => void;
  onAbandon?: () => void;
  companionFrostedThemeStyle?: CSSProperties;
}

export const CampaignCard = memo(function CampaignCard({
  compact = false,
  openRequest = false,
  onOpenRequestHandled,
  campaign,
  onRename,
  onComplete,
  onAbandon,
  companionFrostedThemeStyle,
}: CampaignCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  useEffect(() => { if (openRequest && compact) { setDetailsOpen(true); onOpenRequestHandled?.(); } }, [openRequest, compact, onOpenRequestHandled]);
  const [copied, setCopied] = useState(false);
  const [showAbandonDialog, setShowAbandonDialog] = useState(false);
  const [showAdjustDialog, setShowAdjustDialog] = useState(false);
  const ritualHistory = useRitualHistory(campaign.planning_mode !== "manual");
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [renameTitle, setRenameTitle] = useState(campaign.title);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isSharingCampaign, setIsSharingCampaign] = useState(false);
  const shareCampaignInFlightRef = useRef(false);
  
  const { companion } = useCompanion();
  const resolvedCompanionFrostedThemeStyle = useMemo(
    () => companionFrostedThemeStyle ?? getCompanionFrostedThemeStyle(companion?.favorite_color),
    [companionFrostedThemeStyle, companion?.favorite_color],
  );
  const { 
    milestones,
    isLoading: milestonesLoading,
    completeMilestone,
    getJourneyHealth,
    backfillLegacyMilestones,
    isBackfilling,
  } = useMilestones(campaign.id);
  const { markers: sharedPathMarkers } = useSharedCampaignPathMarkers(campaign.id);
  
  const resolvedEndDate = useMemo(() => resolveEpicEndDate(campaign), [campaign]);
  const daysRemaining = useMemo(
    () => getEpicDaysRemaining({
      start_date: campaign.start_date,
      target_days: campaign.target_days,
      end_date: resolvedEndDate,
    }),
    [resolvedEndDate, campaign.start_date, campaign.target_days],
  );
  const isCompleted = campaign.status === "completed";
  const isActive = campaign.status === "active";
  const canManageCampaign = !campaign.owner_user_id || campaign.owner_user_id === campaign.user_id;
  
  // Track if we've attempted backfill to prevent duplicate calls
  const backfillAttempted = useRef(false);
  
  // Auto-backfill milestones for legacy epics
  useEffect(() => {
    if (
      isActive && 
      campaign.story_type_slug && 
      milestones?.length === 0 && 
      !milestonesLoading &&
      !isBackfilling &&
      !backfillAttempted.current
    ) {
      backfillAttempted.current = true;
      backfillLegacyMilestones.mutate({
        epicId: campaign.id,
        targetDays: campaign.target_days,
        startDate: campaign.start_date,
      });
    }
  }, [campaign.id, campaign.story_type_slug, campaign.target_days, campaign.start_date, milestones?.length, isActive, milestonesLoading, isBackfilling, backfillLegacyMilestones]);
  
  const campaignHealth = getJourneyHealth(campaign.start_date, resolvedEndDate ?? undefined);
  const trailMilestones = useMemo(() => {
    if (!milestones || milestones.length === 0) return undefined;
    const positions = milestonePathPositions(milestones, campaign.milestone_progress_mode === "weighted" ? "weighted" : "legacy_checkpoint");
    return milestones.map(m => ({
      id: m.id,
      title: m.title,
      milestone_percent: positions.get(m.id) ?? m.milestone_percent,
      is_postcard_milestone: m.is_postcard_milestone,
      completed_at: m.completed_at,
      description: m.description,
      phase_name: m.phase_name,
      target_date: m.target_date,
      chapter_number: m.chapter_number,
    }));
  }, [milestones, campaign.milestone_progress_mode]);
  const trailCompanionMarkers = useMemo(
    () => sharedPathMarkers.length > 0 ? sharedPathMarkers : undefined,
    [sharedPathMarkers],
  );

  const handleShareCampaign = useCallback(async () => {
    if (!campaign.invite_code || !campaign.is_public) return;
    if (shareCampaignInFlightRef.current) return;

    const inviteLink = buildEpicInviteLink(campaign.invite_code);
    const shareText = buildEpicInviteShareText(campaign.title, campaign.invite_code);
    const shareTitle = `Join ${campaign.title}`;
    const clipboardText = `${shareText}\n\n${inviteLink}`;
    let sharedViaSheet = false;

    shareCampaignInFlightRef.current = true;
    setIsSharingCampaign(true);
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: shareTitle,
          text: shareText,
          url: inviteLink,
          dialogTitle: "Share campaign invite",
        });
        sharedViaSheet = true;
      } else if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: inviteLink,
        });
        sharedViaSheet = true;
      } else {
        const didCopy = await safeClipboardWrite(clipboardText);
        if (!didCopy) {
          throw new Error("Clipboard unavailable");
        }
      }

      setCopied(true);
      toast.success(sharedViaSheet ? "Invite ready to share!" : "Invite link copied!", {
        description: "Friends can open the link directly or use the invite code to join.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      if (isCampaignShareCancelled(error)) {
        return;
      }

      const didCopy = await safeClipboardWrite(clipboardText);
      if (didCopy) {
        setCopied(true);
        toast.info("Couldn't share, but invite link was copied!", {
          description: "Friends can open the link directly or use the invite code to join.",
        });
        setTimeout(() => setCopied(false), 2000);
        return;
      }

      toast.error(
        Capacitor.isNativePlatform()
          ? "Failed to share invite. Please try again."
          : getClipboardErrorMessage(error),
      );
    } finally {
      shareCampaignInFlightRef.current = false;
      setIsSharingCampaign(false);
    }
  }, [campaign.invite_code, campaign.is_public, campaign.title]);

  const openRenameDialog = useCallback(() => {
    setRenameTitle(campaign.title);
    setShowRenameDialog(true);
  }, [campaign.title]);

  const handleRenameSubmit = useCallback(async () => {
    if (!onRename) return;

    const trimmedTitle = renameTitle.trim();
    if (!trimmedTitle || trimmedTitle === campaign.title) return;

    setIsRenaming(true);
    try {
      await onRename(trimmedTitle);
      setShowRenameDialog(false);
    } catch {
      // The mutation hook surfaces the error toast.
    } finally {
      setIsRenaming(false);
    }
  }, [campaign.title, onRename, renameTitle]);

  // Count valid rituals linked to this campaign
  const ritualCount = campaign.epic_habits?.filter(eh => eh.habits)?.length || 0;
  const trimmedRenameTitle = renameTitle.trim();
  const isRenameSaveDisabled = isRenaming || trimmedRenameTitle.length === 0 || trimmedRenameTitle === campaign.title;

  const nextMilestone = sortGoalMilestones(milestones ?? []).find(m => !m.completed_at);
  const campaignRituals = (campaign.epic_habits ?? []).flatMap(link => link.habits ? [{...link.habits,id:link.habit_id}] : []);
  const outcomeMilestones = sortGoalMilestones(milestones ?? []).filter(m => m.measure_kind === "manual" && (!!m.linked_habit_ids?.length || !!m.linked_task_ids?.length));
  const measuredActivity = (m: NonNullable<typeof nextMilestone>) => <MilestoneActivity key={m.id} m={m} rituals={campaignRituals} start={campaign.start_date} canSchedule={isActive && canManageCampaign}/>;
  const renderRituals = (plan: CampaignPlan | null, suggestionsReady = true) => campaign.planning_mode !== "manual" ? (
            <EpicCheckInDrawer key={`rituals-${campaign.id}`}
              epicId={campaign.id}
              habits={(campaign.epic_habits ?? [])
                .filter(eh => eh.habits)
                .map(eh => ({
                  id: eh.habit_id,
                  title: eh.habits?.title || 'Untitled',
                  difficulty: eh.habits?.difficulty || 'medium',
                  description: eh.habits?.description,
                  frequency: eh.habits?.frequency,
                  estimated_minutes: eh.habits?.estimated_minutes,
                  custom_days: eh.habits?.custom_days,
                  custom_month_days: eh.habits?.custom_month_days,
                  preferred_time: eh.habits?.preferred_time,
                  category: eh.habits?.category as "mind" | "body" | "soul" | null,
                  reminder_enabled: eh.habits?.reminder_enabled,
                  ritual_settings: eh.habits?.ritual_settings,
                  created_at: eh.habits?.created_at,
                  reminder_minutes_before: eh.habits?.reminder_minutes_before,
                }))}
              isActive={isActive}
              showAdjustPlan={isActive && canManageCampaign}
              onAdjustPlan={() => setShowAdjustDialog(true)}
              companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}
              inline
              suggestions={canManageCampaign && suggestionsReady ? campaignRitualSuggestions(plan, campaign.title, nextMilestone?.title, (campaign.epic_habits ?? []).filter(link => link.habits).map(link => link.habits.title)) : []}
            />
  ) : null;

  if (compact) return <>
    <section className={cn(COMPANION_FROSTED_THEME_SCOPE_CLASS, "overflow-hidden rounded-2xl border border-white/15 bg-background/30")} style={resolvedCompanionFrostedThemeStyle}>
      <h3 className="px-4 pt-4 text-lg font-semibold">{campaign.title}</h3>
      <div className="relative p-3">
        <div aria-hidden="true" {...{ inert: '' }}>
          <ConstellationTrail progress={campaign.progress_percentage} targetDays={campaign.target_days}
            companionImageUrl={companion?.current_image_url} companionImageFocalX={companion?.current_image_focal_x ?? null}
            companionImageFocalY={companion?.current_image_focal_y ?? null} companionMood={companion?.current_mood}
            showCompanion companionMarkers={trailCompanionMarkers} milestones={trailMilestones} epicId={campaign.id} />
        </div>
        <button type="button" aria-label={`Open campaign: ${campaign.title}`} onClick={() => setDetailsOpen(true)}
          className="absolute inset-0 z-40 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <span className="absolute bottom-5 right-5 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs text-white">Explore campaign →</span>
        </button>
      </div>
    </section>
    <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
      <DialogContent className={cn(COMPANION_FROSTED_PLANNER_DARK_CLASS, plannerPathfinderTheme.portalSurface, "campaign-adventure max-h-[88dvh] overflow-y-auto p-3 pt-10 sm:max-w-xl")} style={resolvedCompanionFrostedThemeStyle}>
        <DialogTitle className="sr-only">{campaign.title}</DialogTitle>
        <DialogDescription className="sr-only">Milestones, rituals, invitations, and campaign settings.</DialogDescription>
        {detailsOpen && <CampaignCard campaign={campaign} onRename={onRename} onComplete={onComplete} onAbandon={onAbandon} companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle} />}
      </DialogContent>
    </Dialog>
  </>;

  return (
    <>
      <motion.div
        transition={{ duration: 0.3 }}
        data-testid="campaign-card-shell"
        className={cn(
          COMPANION_FROSTED_THEME_SCOPE_CLASS,
          COMPANION_FROSTED_PLANNER_DARK_CLASS,
          "campaign-adventure backdrop-blur-sm border border-border/30 rounded-2xl p-4",
        )}
        style={resolvedCompanionFrostedThemeStyle}
      >
        <div className="space-y-4">
          <header className="space-y-3" data-testid="campaign-detail-header">
            <Badge variant="outline" className={cn("w-fit text-xs", isCompleted
              ? "border-amber-300/40 bg-amber-950 text-amber-100"
              : isActive ? "border-emerald-300/40 bg-emerald-950 text-emerald-100"
              : "border-slate-400/40 bg-slate-800 text-slate-100")}>
              {isCompleted ? "Legendary" : isActive ? "Active" : "Abandoned"}
            </Badge>
            <div className="flex items-start gap-2">
              {isCompleted ? <Trophy className="mt-1 h-5 w-5 shrink-0 text-yellow-400" /> : <Target className="mt-1 h-5 w-5 shrink-0 text-primary" />}
              <h3 className="min-w-0 break-words text-lg font-bold">{campaign.title}</h3>
            </div>
            {campaign.description && <p className="text-sm text-muted-foreground">{campaign.description}</p>}
            <div className="flex flex-wrap gap-2">
              {isActive && canManageCampaign && onRename && (
                <Button type="button" variant="ghost" size="icon" onClick={openRenameDialog}
                  className="h-11 w-11 text-muted-foreground" title="Rename campaign" aria-label="Rename campaign">
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
              {campaign.invite_code && campaign.is_public && (
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 text-muted-foreground" title={copied ? "Copied" : "Share campaign"}
                  onClick={handleShareCampaign} disabled={isSharingCampaign} aria-label="Share campaign invite">
                  {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                </Button>
              )}
            </div>
          </header>

          {/* Constellation Trail Progress */}
          <ConstellationTrail 
            progress={campaign.progress_percentage} 
            targetDays={campaign.target_days}
            className="mb-3"
            companionImageUrl={companion?.current_image_url}
            companionImageFocalX={companion?.current_image_focal_x ?? null}
            companionImageFocalY={companion?.current_image_focal_y ?? null}
            companionMood={companion?.current_mood}
            showCompanion={true}
            companionMarkers={trailCompanionMarkers}
            milestones={trailMilestones}
            epicId={campaign.id}
          />


          {/* Compact Stats Bar */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3 px-1">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {campaign.target_days}d total
          </span>
          <span className="text-muted-foreground/30">•</span>
          <span className="flex items-center gap-1">
            <Flame className="w-3 h-3 text-orange-500" />
            {isCompleted ? "Done!" : daysRemaining === null ? "Timeline pending" : `${daysRemaining}d left`}
          </span>
          <span className="text-muted-foreground/30">•</span>
          {isActive && canManageCampaign && campaignHealth && campaignHealth.progressDelta < -10 ? <button type="button" className="min-h-11 text-left text-amber-200 underline underline-offset-4" onClick={()=>setShowAdjustDialog(true)}>Review your timeline</button> : <span className="text-sky-100">One step at a time</span>}

          </div>

          {campaign.planning_mode === "manual" && <ManualCampaignTasks epicId={campaign.id} progress={campaign.progress_percentage} />}

          {isActive && canManageCampaign && <CampaignPlanPanel epicId={campaign.id} title={campaign.title} description={campaign.description} nextMilestone={nextMilestone?.title} renderRituals={renderRituals}
            afterPractice={isActive && canManageCampaign && outcomeMilestones.some(m=>!m.completed_at && !m.outcome_prompt_dismissed) && <OutcomeAfterPractice milestones={outcomeMilestones} confirm={milestoneId => completeMilestone.mutateAsync({milestoneId,epicId:campaign.id})}/>}/>}
          {isActive && canManageCampaign && campaign.planning_mode !== "manual" && <CampaignRitualTransition
            milestones={milestones ?? []} habits={(campaign.epic_habits ?? []).flatMap(link => link.habits ? [link.habits] : [])} />}
          {campaign.planning_mode === "manual" && !!milestones?.length && <section className="campaign-panel space-y-3" aria-label="Campaign milestones">
            <h3 className="font-serif text-xl">Milestones</h3>
            {sortGoalMilestones(milestones).map(m => <div key={m.id}>
              <strong>{m.title}</strong>{m.completed_at && <span> · Reached</span>}
              {m.done_when && <p className="text-sm">{m.done_when}</p>}
              {m.target_date && <p className="text-sm">Target {m.target_date}</p>}
              {m.measure_kind === "task_completions" && measuredActivity(m)}
              {isActive && canManageCampaign && !m.completed_at && !m.auto_complete && <Button variant="outline"
                disabled={completeMilestone.isPending} onClick={() => completeMilestone.mutate({milestoneId:m.id, epicId:campaign.id})}>Confirm {m.title}</Button>}
            </div>)}</section>}
          {isActive && !canManageCampaign && renderRituals(null)}
          <JointCampaignPanel epicId={campaign.id} milestones={milestones ?? []} isActive={isActive} />
          {campaign.planning_mode !== "manual" && <section className="campaign-panel space-y-3" aria-label="Campaign milestones">
            <div className="flex items-center justify-between gap-3"><h3 className="font-serif text-xl text-amber-50">Milestones</h3><span className="text-xs text-sky-200">{milestones?.filter(m => m.completed_at).length || 0} of {milestones?.length || 0} reached</span></div>
            <GoalNextStep activity={nextMilestone?.measure_kind === "ritual_completions" ? measuredActivity(nextMilestone) : undefined} milestones={milestones ?? []}
            rituals={(campaign.epic_habits ?? []).filter(link => link.habits).map(link => ({ ...link.habits, id: link.habit_id }))}
            completions={ritualHistory.completions} historyReady={ritualHistory.historyReady} />
            {milestonesLoading ? <p role="status" className="text-sm">Loading milestones…</p> : !milestones?.length ? <p className="text-sm text-slate-300">Give this campaign a few clear steps to work toward.</p> : <ol className="space-y-3">{[...milestones].filter(m=>!m.completed_at && m.id !== nextMilestone?.id).sort((a,b)=>a.milestone_percent-b.milestone_percent).slice(0,2).map(m => <li key={m.id} className="flex items-start gap-3 rounded-xl bg-slate-950/30 p-3">
              {m.completed_at ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"/> : <Flag className="mt-0.5 h-4 w-4 shrink-0 text-sky-200"/>}
              <div className="min-w-0"><p className="text-sm font-semibold">{m.title}</p>{m.done_when && <p className="mt-1 text-xs text-slate-300">{m.done_when}</p>}{m.target_date && <p className="mt-1 text-xs text-slate-400">Target {new Date(`${m.target_date.slice(0,10)}T12:00:00`).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</p>}</div>
            </li>)}</ol>}
            <JourneyDetailDrawer epicId={campaign.id} habits={(campaign.epic_habits ?? []).filter(link=>link.habits).map(link=>({id:link.habit_id,title:link.habits.title}))} epicTitle={campaign.title} epicGoal={campaign.description} currentDeadline={resolvedEndDate ?? undefined} companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}>
              <Button variant="outline" className="min-h-11 w-full">Manage milestones</Button>
            </JourneyDetailDrawer>
          </section>}

          {/* Complete Button (only at 100%) */}
          {isActive && canManageCampaign && campaign.progress_percentage >= 100 && onComplete && (
            <Button
              onClick={onComplete}
              className="w-full bg-gradient-to-r from-stardust-gold to-amber-500 hover:from-stardust-gold/90 hover:to-amber-500/90 text-black font-bold"
            >
              <Trophy className="w-4 h-4 mr-2" />
              Complete Campaign
            </Button>
          )}

          {isActive && canManageCampaign && onAbandon && (
            <div className="border-t border-border/40 pt-4" data-testid="campaign-management-footer">
              <Button type="button" variant="ghost" title="Abandon campaign"
                onClick={() => setShowAbandonDialog(true)} className="min-h-11 gap-2 text-rose-300 hover:bg-rose-950 hover:text-rose-100">
                <Flag className="h-4 w-4" /> Abandon campaign
              </Button>
            </div>
          )}

          {/* Abandon Dialog */}
          <AlertDialog open={showAbandonDialog} onOpenChange={setShowAbandonDialog}>
            <AlertDialogContent
              className={cn(COMPANION_FROSTED_PLANNER_DARK_CLASS, plannerPathfinderTheme.portalSurface)}
              data-testid="campaign-abandon-dialog"
              style={resolvedCompanionFrostedThemeStyle}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Abandon this campaign?</AlertDialogTitle>
                <AlertDialogDescription>
                  You'll lose progress on "{campaign.title}". This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep Going</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setShowAbandonDialog(false);
                    onAbandon?.();
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Abandon
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Smart Adjust Plan Drawer */}
          <SmartAdjustPlanDrawer
            open={showAdjustDialog}
            onOpenChange={setShowAdjustDialog}
            epicId={campaign.id}
            epicTitle={campaign.title}
            completionData={ritualHistory.completions}
            historyReady={ritualHistory.historyReady}
            habits={(campaign.epic_habits ?? []).filter(link => link.habits).map(link => ({ ...link.habits, id: link.habit_id }))}
            companionFrostedThemeStyle={resolvedCompanionFrostedThemeStyle}
          />
        </div>
      </motion.div>

      <Dialog
        open={showRenameDialog}
        onOpenChange={(open) => {
          if (!isRenaming) {
            setShowRenameDialog(open);
          }
        }}
      >
        <DialogContent
          className={cn(COMPANION_FROSTED_PLANNER_DARK_CLASS, plannerPathfinderTheme.portalSurface, "sm:max-w-md")}
          data-testid="campaign-rename-dialog"
          hideCloseButton={isRenaming}
          style={resolvedCompanionFrostedThemeStyle}
        >
          <DialogHeader>
            <DialogTitle>Rename campaign</DialogTitle>
            <DialogDescription>
              Give this campaign a clearer title. Your progress and rituals will stay the same.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor={`rename-campaign-${campaign.id}`} className="text-sm font-medium">
              Campaign name
            </label>
            <Input
              id={`rename-campaign-${campaign.id}`}
              value={renameTitle}
              onChange={(event) => setRenameTitle(event.target.value)}
              disabled={isRenaming}
              placeholder="Name your campaign"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRenameDialog(false)}
              disabled={isRenaming}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleRenameSubmit()}
              disabled={isRenameSaveDisabled}
            >
              {isRenaming ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
});
