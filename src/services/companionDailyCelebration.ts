import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { CelebrationPreference, CelebrationRecipe, CelebrationFacts } from "@/shared/dailyCelebration";

export type CelebrationSummary = CelebrationFacts;
export interface CelebrationFeedback { rating: number; saved: boolean; watched: boolean; replayed: boolean }
export interface DailyCelebration {
  id: string; effective_day: string; day_end: string; timezone: string; updated_at: string;
  summary: CelebrationSummary;
  appearance: { name: string; image_url: string | null; element: string; stage: number };
  video_url: string | null;
  status?: "draft" | "queued" | "ready"; message?: string | null; recipe?: CelebrationRecipe | null;
  snapshot_at?: string | null; ready_at?: string | null;
  companion_celebration_feedback?: CelebrationFeedback | CelebrationFeedback[] | null;
}

// Kept at the new schema boundary until the generated database types are refreshed.
const db = supabase as SupabaseClient;
export async function refreshDailyCelebration(companionId: string, signal?: AbortSignal): Promise<DailyCelebration> {
  const request = db.rpc("refresh_companion_daily_celebration", { p_companion_id: companionId });
  const { data, error } = await request.abortSignal(signal ?? AbortSignal.timeout(15_000));
  if (error) throw error;
  if (!data?.id || !data?.summary || !data?.appearance) throw new Error("Daily recap unavailable");
  return data as DailyCelebration;
}

export async function recentDailyCelebrations(userId: string, signal?: AbortSignal, savedOnly = false): Promise<DailyCelebration[]> {
  let query = db.from("companion_daily_celebrations")
    .select(`id,effective_day,day_end,timezone,updated_at,summary,appearance,video_url,status,message,recipe,snapshot_at,ready_at,companion_celebration_feedback${savedOnly ? "!inner" : ""}(rating,saved,watched,replayed)`)
    .eq("user_id", userId).eq("status", "ready");
  if (savedOnly) query = query.eq("companion_celebration_feedback.saved", true);
  const { data, error } = await query.order("effective_day", { ascending: false }).limit(30)
    .abortSignal(signal ?? AbortSignal.timeout(15_000));
  if (error) throw error;
  return (data ?? []) as DailyCelebration[];
}

export type ScheduledCelebrationPreference = CelebrationPreference & { next_due_at?: string };
export async function celebrationPreferences(userId: string): Promise<ScheduledCelebrationPreference> {
  // Owner-scoped preferences only. An older server omits ai_messages, allowing
  // existing settings/playback to keep working during a staged rollout.
  const { data, error } = await db.from("companion_celebration_preferences").select("*")
    .eq("user_id", userId).abortSignal(AbortSignal.timeout(15_000)).single();
  if (error) throw error; return data as ScheduledCelebrationPreference;
}
export async function loadDailyCelebration(id: string, userId: string, signal?: AbortSignal): Promise<DailyCelebration> {
  const { data, error } = await db.from("companion_daily_celebrations")
    .select("id,effective_day,day_end,timezone,updated_at,summary,appearance,video_url,status,message,recipe,snapshot_at,ready_at")
    .eq("id",id).eq("user_id",userId).eq("status","ready").abortSignal(signal ?? AbortSignal.timeout(15_000)).single();
  if (error) throw error; return data as DailyCelebration;
}
export async function updateCelebrationPreferences(settings: Partial<CelebrationPreference>, reset = false): Promise<CelebrationPreference> {
  const { data, error } = await db.rpc("update_celebration_preferences", { p_settings: settings, p_reset_memory: reset }).abortSignal(AbortSignal.timeout(15_000));
  if (error) throw error; return data as CelebrationPreference;
}
export async function getCelebrationFeedback(recapId: string): Promise<CelebrationFeedback | null> {
  const { data, error } = await db.from("companion_celebration_feedback").select("rating,saved,watched,replayed").eq("recap_id", recapId).abortSignal(AbortSignal.timeout(15_000)).maybeSingle();
  if (error) throw error; return data as CelebrationFeedback | null;
}
export async function recordCelebrationFeedback(recapId: string, action: "rating" | "save" | "unsave" | "watched" | "replayed", rating = 0): Promise<CelebrationFeedback> {
  const { data, error } = await db.rpc("record_celebration_feedback", { p_recap: recapId, p_action: action, p_rating: rating }).abortSignal(AbortSignal.timeout(15_000));
  if (error) throw error; return data as CelebrationFeedback;
}

export function celebrationStory(summary: CelebrationSummary) {
  const intensity = summary.milestones > 0 || summary.priorities > 0 ? "milestone"
    : summary.total >= 5 ? "bright" : summary.total >= 2 ? "warm" : "gentle";
  const categories = (["mind", "body", "soul"] as const).filter((key) => summary[key] > 0);
  const theme = categories.length > 1 ? "mixed" : categories[0] ?? "everyday";
  const title = summary.total === 0 ? "A quiet moment, just for you"
    : intensity === "milestone" ? "You made room for what matters"
    : summary.total === 1 ? "One small win. Real progress." : "Look at what you made happen";
  const detail = [
    summary.quests ? `${summary.quests} ${summary.quests === 1 ? "quest" : "quests"} completed` : null,
    summary.rituals ? `${summary.rituals} ${summary.rituals === 1 ? "ritual" : "rituals"}` : null,
    summary.priorities ? `${summary.priorities} ${summary.priorities === 1 ? "priority" : "priorities"} finished` : null,
  ].filter(Boolean).join(" · ") || "No completions recorded yet. There’s room to begin again.";
  const focus = { mind: "A little more focus", body: "You showed up for yourself", soul: "Space for connection and creativity",
    mixed: "A little balance, your way", everyday: "Your own pace is enough" }[theme];
  return { intensity, theme, title, detail, focus };
}
