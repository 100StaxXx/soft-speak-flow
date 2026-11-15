import { z } from "zod";
import { AMBIENT_VIDEO_CATEGORIES } from "./companionWellbeing";
import type { CompanionForegroundAction, CompanionForegroundClip } from "./companionForegroundVideo";

export const ANIMATION_PIPELINE_VERSION = "alpha-v1";
export const ANIMATION_ACTIONS = AMBIENT_VIDEO_CATEGORIES;
export function animationVisualStage(level: number): number {
  return [81, 56, 36, 21, 13, 5, 1].find(stage => level >= stage) ?? 0;
}
const asset = z.object({ url: z.string().url(), sha256: z.string().regex(/^[a-f0-9]{64}$/), bytes: z.number().int().min(1).max(64 * 1024 * 1024) });
const schema = z.object({
  schemaVersion: z.literal(1), pipelineVersion: z.literal(ANIMATION_PIPELINE_VERSION),
  id: z.string().uuid(), sourceImageUrl: z.string().min(1), stage: z.number().int(),
  width: z.literal(640), height: z.literal(640), fps: z.literal(24), frameCount: z.number().int().min(1).max(2400),
  actions: z.array(z.object({ id: z.enum(ANIMATION_ACTIONS), startFrame: z.number().int().nonnegative(),
    endFrame: z.number().int().positive(), guardEndFrame: z.number().int().positive() })).length(7),
  assets: z.object({ hevc: asset, webm: asset, poster: asset }),
});
export interface CompanionAnimationPackage {
  schemaVersion: 1; pipelineVersion: typeof ANIMATION_PIPELINE_VERSION; id: string;
  sourceImageUrl: string; stage: number; width: 640; height: 640; fps: 24; frameCount: number;
  actions: CompanionForegroundAction[];
  assets: Record<"hevc" | "webm" | "poster", { url: string; sha256: string; bytes: number }>;
}

/** A ready flag alone is not enough: validate appearance, all actions, and trusted storage. */
export function parseAnimationPackage(value: unknown, expected: {
  sourceImageUrl: string; stage: number; storageOrigin: string; userId: string;
}): CompanionAnimationPackage | null {
  const result = schema.safeParse(value);
  if (!result.success) return null;
  const pack = result.data;
  if (pack.sourceImageUrl !== expected.sourceImageUrl || pack.stage !== animationVisualStage(expected.stage) || pack.stage < 1) return null;
  let cursor = 0;
  for (const [index, action] of pack.actions.entries()) {
    const frames = ["mind", "body", "soul"].includes(action.id) ? 120 : 96;
    if (action.id !== ANIMATION_ACTIONS[index] || action.startFrame !== cursor
      || action.endFrame - action.startFrame !== frames || action.guardEndFrame - action.endFrame !== 24) return null;
    cursor = action.guardEndFrame + 1;
  }
  if (cursor !== pack.frameCount) return null;
  for (const [format, item] of Object.entries(pack.assets)) {
    const url = new URL(item.url);
    const extension = { hevc: "mov", webm: "webm", poster: "webp" }[format];
    const prefix = `/storage/v1/object/public/companion-animation-videos/${expected.userId}/foreground/${pack.id}/`;
    if (url.protocol !== "https:" || url.origin !== expected.storageOrigin || url.username || url.password || url.search || url.hash
      || url.pathname !== `${prefix}${item.sha256}.${extension}`) return null;
  }
  // The runtime schema makes every field mandatory even in consumers compiled
  // with strictNullChecks disabled (where Zod inference treats keys as optional).
  return pack as CompanionAnimationPackage;
}

export function animationPackageClip(pack: CompanionAnimationPackage): CompanionForegroundClip {
  return { id: pack.id, poster: pack.assets.poster.url, hevc: pack.assets.hevc.url, webm: pack.assets.webm.url,
    fps: pack.fps, duration: pack.frameCount / pack.fps, actions: pack.actions };
}
