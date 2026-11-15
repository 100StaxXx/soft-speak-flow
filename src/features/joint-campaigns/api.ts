import { supabase } from "@/integrations/supabase/client";

export interface JointContribution {
  id: string;
  user_id: string;
  status: "invited" | "accepted" | "declined" | "left" | "cancelled";
  completed_at: string | null;
}
export interface JointMilestone {
  id: string;
  source_id: string | null;
  title: string;
  target_date: string | null;
  milestone_percent: number;
  celebrated_at: string | null;
  contributions: JointContribution[];
}
export interface JointCampaign {
  owner_id: string;
  active: boolean;
  invite_code: string | null;
  invite_expires_at: string | null;
  members: { user_id: string; name: string }[];
  milestones: JointMilestone[];
  activity: {
    id: string;
    actor_id: string | null;
    kind:
      | "joined"
      | "assigned"
      | "completed"
      | "reopened"
      | "celebrated"
      | "left"
      | "encouraged";
    title: string | null;
    created_at: string;
  }[];
}
export interface JointPreview {
  id: string;
  title: string;
  target_days: number;
  member_count: number;
}
export type JointAction =
  | "enable"
  | "renew_invite"
  | "close_invite"
  | "assign"
  | "accept"
  | "decline"
  | "complete"
  | "undo"
  | "cancel_assignment"
  | "leave"
  | "encourage";

// Narrow boundary for the additive migration, without regenerating unrelated database types.
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (
    supabase.rpc as unknown as (
      name: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: T; error: { message: string; code?: string } | null }>
  )(name, args);
  if (error) {
    if (error.code === "PGRST202")
      throw new Error(
        "Joint campaigns are not available yet. Your personal campaign is unchanged.",
      );
    throw new Error(error.message);
  }
  return data;
}
export const getJointCampaign = (id: string) =>
  rpc<JointCampaign | null>("cosmiq_joint_snapshot", { p_epic_id: id });
export const getJointPreview = (code: string) =>
  rpc<JointPreview | null>("cosmiq_joint_preview", { p_code: code });
export const joinJointCampaign = (code: string) =>
  rpc<string>("cosmiq_joint_join", { p_code: code });
export const commandJointCampaign = (
  id: string,
  action: JointAction,
  details: Record<string, unknown> = {},
) =>
  rpc<JointCampaign | null>("cosmiq_joint_command", {
    p_epic_id: id,
    p_action: action,
    p_details: details,
  });

export function parseJointInvite(value: string): string | null {
  const trimmed = value.trim();
  const raw = /^CQM-[a-f0-9]{32}$/i.test(trimmed)
    ? trimmed
    : (() => {
        try {
          const url = new URL(trimmed);
          return decodeURIComponent(
            url.pathname.split("/").filter(Boolean).at(-1) ?? "",
          );
        } catch {
          return "";
        }
      })();
  return /^CQM-[a-f0-9]{32}$/i.test(raw) ? raw.toUpperCase() : null;
}

/** Every selected milestone has equal weight; pending/declined assignments still need resolution. */
export function jointProgress(milestones: JointMilestone[]) {
  const active = milestones.map((m) =>
    m.contributions.filter(
      (c) =>
        c.status !== "cancelled" && (c.status !== "left" || c.completed_at),
    ),
  );
  const planned = active.filter((rows) => rows.length > 0);
  const completed = planned.filter((rows) =>
    rows.every((c) => !!c.completed_at),
  ).length;
  const fraction = planned.reduce(
    (sum, rows) =>
      sum + rows.filter((c) => !!c.completed_at).length / rows.length,
    0,
  );
  const percent = planned.length
    ? Math.round((100 * fraction) / planned.length)
    : 0;
  return {
    percent: completed < planned.length ? Math.min(99, percent) : percent,
    completed,
    total: planned.length,
  };
}
