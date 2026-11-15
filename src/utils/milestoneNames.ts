const MILESTONE_NAMES = ["First Steps", "Finding Your Rhythm", "Building Momentum", "Breaking New Ground", "The Home Stretch", "The Finish Line"] as const;
const STORY_NAMES = ["First Light", "A Path Through the Stars", "Beyond the Familiar", "Crossing the Unknown", "The Turning Point", "The Last Ascent", "A New Horizon"] as const;
function stageIndex(percent: number) {
  const safe = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  return Math.min(5, Math.max(0, Math.round(safe * 6 / 100) - 1));
}
/** Upgrade generated placeholders for display; keep custom outcomes and stored records intact. */
export function milestoneDisplayTitle(title: string | null | undefined, percent: number): string {
  const text = title?.trim() ?? "";
  const generic = /^(?:checkpoint|chapter|milestone)(?:\s+(?:\d+|one|two|three|four|five|six|seven))?(?:\s*[:—-]\s*\?+)?$/i;
  return !text || generic.test(text) || /^the finale$/i.test(text) ? MILESTONE_NAMES[stageIndex(percent)] : title!;
}
/** Spoiler-free names for locked story cards; never reveal an unpublished story blueprint. */
export function storyChapterName(chapter: number, total?: number | null): string {
  if (total && total > 1 && chapter >= total) return STORY_NAMES[STORY_NAMES.length - 1];
  const index = total && total > 1 ? Math.round((Math.max(1, chapter) - 1) * (STORY_NAMES.length - 1) / (total - 1)) : Math.min(STORY_NAMES.length - 1, Math.max(0, chapter - 1));
  return STORY_NAMES[index] ?? STORY_NAMES[0];
}
