import { useState } from "react";
import { ChevronDown, Users, Check, Heart, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useJointCampaign } from "./useJointCampaign";
import { jointProgress, type JointCampaign } from "./api";
import { milestoneDisplayTitle } from "@/utils/milestoneNames";
import { buildEpicInviteLink } from "@/utils/epicInviteShare";
import { toast } from "@/components/ui/sonner";
import type { Milestone } from "@/hooks/useMilestones";

interface Props {
  epicId: string;
  milestones: Milestone[];
  isActive: boolean;
}
const activityText: Record<JointCampaign["activity"][number]["kind"], string> =
  {
    joined: "joined the campaign",
    assigned: "shared a milestone",
    completed: "completed their contribution",
    reopened: "reopened their contribution",
    celebrated: "reached a milestone together",
    left: "left the group",
    encouraged: "is cheering everyone on",
  };

export function JointCampaignPanel({ epicId, milestones, isActive }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [assignee, setAssignee] = useState("everyone");
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const { data, isLoading, error, refetch, mutation, userId } =
    useJointCampaign(epicId, open);
  const owner = data?.owner_id === userId;
  const active = isActive && (data?.active ?? true);
  const busy = mutation.isPending;
  const run = (
    action: Parameters<typeof mutation.mutate>[0]["action"],
    details?: Record<string, unknown>,
  ) => mutation.mutate({ action, details });
  const progress = jointProgress(data?.milestones ?? []);
  const name = (id: string | null) =>
    id === userId
      ? "You"
      : (data?.members.find((m) => m.user_id === id)?.name ?? "A teammate");
  const inviteValid =
    !!data?.invite_code &&
    !!data.invite_expires_at &&
    new Date(data.invite_expires_at).getTime() > Date.now();
  const link = data?.invite_code ? buildEpicInviteLink(data.invite_code) : "";
  return (
    <section
      aria-busy={busy}
      className="rounded-2xl border border-sky-300/25 bg-slate-950/90 text-slate-100"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold"
      >
        <Users className="h-4 w-4 text-sky-300" />
        With others
        <ChevronDown
          className={`ml-auto h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="space-y-4 border-t border-white/10 p-4 text-sm">
          {isLoading ? (
            <p role="status">Loading your group…</p>
          ) : error ? (
            <div role="alert">
              <p>{error.message}</p>
              <Button variant="ghost" onClick={() => void refetch()}>
                Try again
              </Button>
            </div>
          ) : !data ? (
            <>
              <p>
                Invite up to five people to work toward selected milestones
                together. Your campaign layout and personal rituals stay the
                same.
              </p>
              <p className="text-xs text-slate-300">
                Members see the campaign title, description, journey and shared
                milestones. Personal notes, files and rituals stay private. Only
                enable this for a campaign you want to share.
              </p>
              {active && (
                <Button disabled={busy} onClick={() => run("enable")}>
                  Enable private invitations
                </Button>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {data.members.map((m) => (
                  <span
                    key={m.user_id}
                    className="rounded-full bg-sky-300/10 px-3 py-1 text-xs text-sky-100"
                  >
                    {name(m.user_id)}
                    {m.user_id === data.owner_id ? " · Organizer" : ""}
                  </span>
                ))}
              </div>
              <div>
                <div className="mb-2 flex justify-between">
                  <span>
                    Shared milestones · {progress.completed}/{progress.total}
                  </span>
                  <strong>{progress.percent}%</strong>
                </div>
                <Progress
                  value={progress.percent}
                  aria-label="Shared milestone progress"
                />
                <p className="mt-2 text-xs text-slate-300">
                  Your ritual consistency and personal XP stay separate.
                </p>
              </div>
              {owner && active && (
                <div className="space-y-2 rounded-xl border border-white/15 p-3">
                  <p className="font-medium">
                    Private invitation · {data.members.length}/6 people
                  </p>
                  {inviteValid ? (
                    <>
                      <label className="block text-xs text-slate-300">
                        Invite link
                        <input
                          readOnly
                          value={link}
                          onFocus={(event) => event.currentTarget.select()}
                          className="mt-1 block w-full rounded-lg border border-white/20 bg-slate-900 px-2 py-2 text-sm text-white"
                        />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(link);
                              toast.success("Private invitation copied");
                            } catch {
                              toast.info(
                                "Select and copy the invitation above.",
                              );
                            }
                          }}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          Copy invite
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => run("close_invite")}
                        >
                          Close invitation
                        </Button>
                      </div>
                      <p className="text-xs text-slate-300">
                        Anyone with this link can join until{" "}
                        {new Date(data.invite_expires_at!).toLocaleDateString()}
                        . Share it privately.
                      </p>
                    </>
                  ) : (
                    <Button disabled={busy} onClick={() => run("renew_invite")}>
                      Create a new invitation
                    </Button>
                  )}
                </div>
              )}
              {owner && active && (
                <div className="space-y-3">
                  <label className="block">
                    Share an existing milestone
                    <select
                      aria-label="Milestone to share"
                      value={selected}
                      onChange={(e) => setSelected(e.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-white/20 bg-slate-900 px-3 text-white"
                    >
                      <option value="">Choose a milestone</option>
                      {milestones.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    Who will contribute?
                    <select
                      value={assignee}
                      onChange={(e) => setAssignee(e.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-white/20 bg-slate-900 px-3 text-white"
                    >
                      <option value="everyone">
                        Everyone currently in the group
                      </option>
                      {data.members.map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {name(m.user_id)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-xs text-slate-300">
                    Shares the milestone name and target date. Each person
                    accepts their own part. People who join later can be
                    assigned separately. Later edits to personal milestones stay
                    private.
                  </p>
                  <Button
                    disabled={busy || !selected}
                    onClick={() =>
                      run("assign", {
                        milestone_id: selected,
                        members:
                          assignee === "everyone"
                            ? data.members.map((m) => m.user_id)
                            : [assignee],
                      })
                    }
                  >
                    Share milestone
                  </Button>
                </div>
              )}
              {!data.milestones.length && (
                <p className="text-slate-300">
                  Invite your group, then choose which milestones to work on
                  together.
                </p>
              )}
              {data.milestones.map((m) => (
                <article
                  key={m.id}
                  className="space-y-2 rounded-xl border border-white/15 bg-slate-900 p-3"
                >
                  <h4 className="font-semibold">
                    {milestoneDisplayTitle(m.title, m.milestone_percent)}
                  </h4>
                  {m.target_date && (
                    <p className="text-xs text-slate-300">
                      Target{" "}
                      {new Date(
                        `${m.target_date}T12:00:00`,
                      ).toLocaleDateString()}
                    </p>
                  )}
                  {m.contributions
                    .filter((c) => c.status !== "cancelled")
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2"
                      >
                        <span
                          className={
                            c.completed_at ? "line-through text-slate-300" : ""
                          }
                        >
                          {name(c.user_id)} ·{" "}
                          {c.completed_at
                            ? "Done"
                            : c.status === "invited"
                              ? "Awaiting acceptance"
                              : c.status === "declined"
                                ? "Declined"
                                : c.status === "left"
                                  ? "Left group"
                                  : "In progress"}
                        </span>
                        {active &&
                          c.user_id === userId &&
                          (c.status === "invited" ||
                            c.status === "declined") && (
                            <div className="flex gap-2">
                              <Button
                                className="min-h-11"
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  run("accept", { contribution_id: c.id })
                                }
                              >
                                Accept
                              </Button>
                              {c.status === "invited" && (
                                <Button
                                  className="min-h-11"
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={() =>
                                    run("decline", { contribution_id: c.id })
                                  }
                                >
                                  Not now
                                </Button>
                              )}
                            </div>
                          )}
                        {active &&
                          c.user_id === userId &&
                          c.status === "accepted" && (
                            <Button
                              className="min-h-11"
                              size="sm"
                              variant={c.completed_at ? "ghost" : "secondary"}
                              disabled={busy}
                              onClick={() =>
                                run(c.completed_at ? "undo" : "complete", {
                                  contribution_id: c.id,
                                })
                              }
                            >
                              {c.completed_at ? (
                                "Undo"
                              ) : (
                                <>
                                  <Check className="mr-1 h-4 w-4" />
                                  Mark done
                                </>
                              )}
                            </Button>
                          )}
                        {active &&
                          owner &&
                          (c.status === "invited" ||
                            c.status === "declined") && (
                            <Button
                              className="min-h-11"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                run("cancel_assignment", {
                                  contribution_id: c.id,
                                })
                              }
                            >
                              Remove assignment
                            </Button>
                          )}
                      </div>
                    ))}
                </article>
              ))}
              {active && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => run("encourage")}
                >
                  <Heart className="mr-2 h-4 w-4" />
                  Cheer everyone on
                </Button>
              )}
              {data.activity.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Together lately</h4>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {data.activity.slice(0, 6).map((a) => (
                      <li key={a.id}>
                        {name(a.actor_id)} {activityText[a.kind]}
                        {a.title
                          ? ` · ${milestoneDisplayTitle(a.title, data.milestones.find((m) => m.title === a.title)?.milestone_percent ?? 0)}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!owner && (
                <div>
                  {leaveConfirm ? (
                    <>
                      <p className="mb-2">
                        Leave this group? Your personal milestones and completed
                        contributions are kept. Unfinished contributions will
                        leave the shared plan.
                      </p>
                      <Button
                        variant="destructive"
                        disabled={busy}
                        onClick={() =>
                          mutation.mutate(
                            { action: "leave" },
                            {
                              onSuccess: () => {
                                setOpen(false);
                                setLeaveConfirm(false);
                              },
                            },
                          )
                        }
                      >
                        Leave group
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setLeaveConfirm(false)}
                      >
                        Stay
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      onClick={() => setLeaveConfirm(true)}
                    >
                      Leave group
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
