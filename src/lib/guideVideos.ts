import { resolveMentorSlugAlias } from "@/lib/mentorRoster";

// Bundled, silent loops are only loaded when the portrait is expanded.
const GUIDE_VIDEOS: Partial<Record<NonNullable<ReturnType<typeof resolveMentorSlugAlias>>, string>> = {
  sage: "/videos/guides/sage.mp4",
  lyra: "/videos/guides/lyra.mp4",
  icon: "/videos/guides/icon.mp4",
  operator: "/videos/guides/operator.mp4",
  rival: "/videos/guides/rival.mp4",
  charles: "/videos/guides/charles.mp4",
  princess: "/videos/guides/princess.mp4",
};

export function getGuideVideo(slug: string): string | undefined {
  const canonicalSlug = resolveMentorSlugAlias(slug);
  return canonicalSlug ? GUIDE_VIDEOS[canonicalSlug] : undefined;
}
