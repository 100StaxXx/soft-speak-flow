import { WELLBEING_PROMPT_VERSION, type CompanionVideoCategory } from "@/shared/companionWellbeing";

/** Scope cached clips to the account and exact appearance that produced them. */
export const companionVideoQueryKey = (
  userId: string | undefined,
  companionId: string,
  stage: number,
  sourceImageUrl: string,
  category: CompanionVideoCategory,
) => ["companion-video-clip", WELLBEING_PROMPT_VERSION, userId, companionId, stage, sourceImageUrl, category] as const;
