import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { getJointPreview, joinJointCampaign } from "./api";

export function JointCampaignJoin({ code }: { code: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const preview = useQuery({
    queryKey: ["joint-invite", code, user?.id],
    queryFn: () => getJointPreview(code),
    enabled: !!user,
    retry: 1,
  });
  const join = useMutation({
    mutationFn: () => joinJointCampaign(code),
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["epics"] });
      toast.success("You joined the campaign");
      navigate("/campaigns");
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return (
    <main className="min-h-screen bg-slate-950 px-4 pb-nav-safe pt-safe-lg text-slate-100">
      <div className="mx-auto mt-8 max-w-md space-y-5 rounded-3xl border border-sky-300/25 bg-slate-900 p-6">
        <p className="text-sm text-sky-200">Private campaign invitation</p>
        <h1 className="text-2xl font-bold">Work toward something together</h1>
        {!user ? (
          <>
            <p>Sign in to view and accept this invitation.</p>
            <Button
              onClick={() =>
                navigate(
                  `/auth?returnTo=${encodeURIComponent(`/join/${code}`)}`,
                )
              }
            >
              Sign in to continue
            </Button>
          </>
        ) : preview.isLoading ? (
          <p role="status">Loading invitation…</p>
        ) : preview.error ? (
          <>
            <p role="alert">{preview.error.message}</p>
            <Button onClick={() => void preview.refetch()}>Try again</Button>
          </>
        ) : !preview.data ? (
          <>
            <p>
              This invitation has expired or was closed. Ask the organizer for a
              new link.
            </p>
            <Button onClick={() => navigate("/campaigns")}>
              Your campaigns
            </Button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-semibold">{preview.data.title}</h2>
            <p>
              {preview.data.member_count}/6 people · {preview.data.target_days}{" "}
              days
            </p>
            <p className="text-sm text-slate-300">
              Your display name and shared contributions are visible to the
              group. Your personal rituals, notes and files stay private. You
              choose whether to accept each milestone assignment.
            </p>
            <Button
              className="w-full"
              disabled={join.isPending}
              onClick={() => join.mutate()}
            >
              {join.isPending ? "Joining…" : "Join campaign"}
            </Button>
            <Button
              className="w-full"
              variant="ghost"
              disabled={join.isPending}
              onClick={() => navigate("/campaigns")}
            >
              Not now
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
