import { joinJointCampaign, parseJointInvite } from "@/features/joint-campaigns/api";
import { memo, useState, useEffect } from "react";
import { UsersRound } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { ACTIVE_CAMPAIGN_LIMIT_MESSAGE } from "@/features/epics/constants";

interface JoinEpicDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const JoinEpicDialog = memo(function JoinEpicDialog({ open, onOpenChange }: JoinEpicDialogProps) {
  const [inviteCode, setInviteCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [epicLimitReached, setEpicLimitReached] = useState(false);
  const queryClient = useQueryClient();

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setEpicLimitReached(false);
      setInviteCode("");
    }
  }, [open]);

  const extractInviteCode = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return "";

    const epicCodeMatch = trimmed.match(/EPIC-[A-Z0-9-]+/i);
    if (epicCodeMatch?.[0]) {
      return epicCodeMatch[0].toUpperCase();
    }

    return `EPIC-${trimmed.toUpperCase().replace(/^EPIC-/, "")}`;
  };

  const handleJoinEpic = async () => {
    if (!inviteCode.trim()) {
      toast.error("Please enter an invite code");
      return;
    }

    setIsLoading(true);
    
    try {
      const jointCode = parseJointInvite(inviteCode);
      if (jointCode) {
        await joinJointCampaign(jointCode);
        toast.success("You joined the campaign");
        onOpenChange(false);
        setInviteCode("");
        void queryClient.invalidateQueries({ queryKey: ["epics"] });
        return;
      }
      const normalizedInviteCode = extractInviteCode(inviteCode);
      const { data, error } = await (supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: Array<{
        success: boolean;
        code: string;
        message: string;
        epic_id: string | null;
        epic_title: string | null;
        copied_habit_count: number;
      }> | null; error: { message?: string } | null }>)('join_epic_by_invite_code', {
        p_invite_code: normalizedInviteCode,
      });

      if (error) throw error;

      const result = data?.[0];
      if (!result) {
        throw new Error('Failed to join guild');
      }

      if (!result.success) {
        if (result.code === 'epic_limit_reached') {
          setEpicLimitReached(true);
          toast.error(ACTIVE_CAMPAIGN_LIMIT_MESSAGE);
          return;
        }

        toast.error(result.message || 'Failed to join guild');
        return;
      }

      toast.success(`Joined "${result.epic_title}" guild! 🎯`);
      onOpenChange(false);
      setInviteCode("");
      
      // Refresh epics and habits queries
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      queryClient.invalidateQueries({ queryKey: ["habits"] });
    } catch (error) {
      console.error('Error joining epic:', error);
      toast.error(error instanceof Error ? error.message : "Unable to join this campaign. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="story-menu story-surface w-[calc(100%_-_2rem)] max-h-[85dvh] overflow-y-auto p-6 sm:max-w-md sm:p-7">
        <DialogHeader className="space-y-3 text-left">
          <div aria-hidden="true" className="story-medallion mb-1 flex h-12 w-12 items-center justify-center">
            <UsersRound className="h-5 w-5" />
          </div>
          <DialogTitle className="story-title pr-5 text-2xl">Join a campaign</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Every adventure is better with company. Paste your invitation below to join the group.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 pt-2">
          <div className="story-panel space-y-3 p-4">
            <Label htmlFor="invite-code">Invite Code</Label>
            <Input
              id="invite-code"
              className="min-h-12 rounded-xl border-amber-100/20 bg-slate-950/40 px-3 text-base placeholder:text-slate-400 focus-visible:ring-amber-200/60"
              aria-describedby="invite-code-help"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="Paste invitation link or code"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isLoading) {
                  handleJoinEpic();
                }
              }}
            />
            <p id="invite-code-help" className="text-xs leading-relaxed text-muted-foreground">
              You can paste the full link or just the code
            </p>
          </div>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">
            Your name and shared contributions will be visible to the group.
          </p>
          {epicLimitReached ? (
            <p className="text-sm text-amber-500 text-center py-2">
              {ACTIVE_CAMPAIGN_LIMIT_MESSAGE}
            </p>
          ) : (
            <Button 
              onClick={handleJoinEpic} 
              disabled={isLoading || !inviteCode.trim()}
              className="story-action w-full rounded-full py-3"
            >
              {isLoading ? "Loading..." : "Join campaign"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
});
