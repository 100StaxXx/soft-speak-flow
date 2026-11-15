export interface CompanionForegroundAction {
  id: string;
  startFrame: number;
  endFrame: number;
  guardEndFrame: number;
}
export interface CompanionForegroundClip {
  id: string;
  poster: string;
  hevc: string;
  webm: string;
  duration: number;
  fps?: number;
  actions?: readonly CompanionForegroundAction[];
}

// Pilot only: this animation belongs to this exact portrait, not every ice pet.
export const FROSTWING_PILOT_PORTRAIT = "https://opbfpbbqvuksuvmtmssd.supabase.co/storage/v1/object/public/evolution-cards/85140d6f-680e-4d3d-a36d-017dc49997e0/evolutions/022229f5-e105-425a-8c19-d68c032d890d_stage_1_cinema_5bad6799-7a6b-481d-a6d4-9f0bc4f259d7.png";
const base = "/companion-foreground-videos/frostwing-actions-v3";
const pilot: CompanionForegroundClip = {
  id: "frostwing-actions-v3", poster: `${base}.webp`,
  hevc: `${base}.mov`, webm: `${base}.webm`, duration: 919 / 24, fps: 24,
  actions: [
    { id: "idle_greet", startFrame: 0, endFrame: 96, guardEndFrame: 120 },
    { id: "idle_look", startFrame: 121, endFrame: 217, guardEndFrame: 241 },
    { id: "body", startFrame: 242, endFrame: 362, guardEndFrame: 386 },
    { id: "idle_breathe", startFrame: 387, endFrame: 483, guardEndFrame: 507 },
    { id: "mind", startFrame: 508, endFrame: 628, guardEndFrame: 652 },
    { id: "idle_rest", startFrame: 653, endFrame: 749, guardEndFrame: 773 },
    { id: "soul", startFrame: 774, endFrame: 894, guardEndFrame: 918 },
  ],
};

// Exact-appearance binding: never substitute Ignirath for another user's pet.
export const IGNIRATH_PILOT_PORTRAIT = "https://opbfpbbqvuksuvmtmssd.supabase.co/storage/v1/object/public/evolution-cards/0f9c1df8-7c44-43cb-8851-766ec5c57794/evolutions/eae15795-bb17-42b2-8e91-c36726719dab_stage_1_cinema_2cb5586f-5a4e-4b7f-bada-7999620d42fa.png";
const ignirathBase = "/companion-foreground-videos/ignirath-actions-v1";
const ignirath: CompanionForegroundClip = {
  id: "ignirath-actions-v1", poster: `${ignirathBase}.webp`,
  hevc: `${ignirathBase}.mov`, webm: `${ignirathBase}.webm`,
  duration: 919 / 24, fps: 24, actions: pilot.actions,
};

// Reviewed seven-action pack for this exact Form 2 appearance. Full-scene
// wellbeing/focus clips remain separate; they are never ambient background layers.
export const FROSTWING_FORM2_PORTRAIT = "https://opbfpbbqvuksuvmtmssd.supabase.co/storage/v1/object/public/evolution-cards/85140d6f-680e-4d3d-a36d-017dc49997e0/evolutions/022229f5-e105-425a-8c19-d68c032d890d_stage_5_cinema_3db1b78b-9896-4ef6-8d70-37b8f3b944f2.png";
const form2Base = "/companion-foreground-videos/frostwing-form2-actions-v1";
const frostwingForm2: CompanionForegroundClip = {
  id: "frostwing-form2-actions-v1", poster: `${form2Base}.webp`,
  hevc: `${form2Base}.mov`, webm: `${form2Base}.webm`, duration: 919 / 24, fps: 24, actions: pilot.actions,
};

export function getCompanionForegroundClip(sourceImageUrl?: string | null, stage = 0): CompanionForegroundClip | null {
  if (!Number.isFinite(stage) || stage < 1) return null;
  if (sourceImageUrl === FROSTWING_FORM2_PORTRAIT && stage >= 5 && stage < 13) return frostwingForm2;
  if (stage >= 5) return null;
  if (sourceImageUrl === FROSTWING_PILOT_PORTRAIT) return pilot;
  if (sourceImageUrl === IGNIRATH_PILOT_PORTRAIT) return ignirath;
  return null;
}

/** Fail closed if a browser decodes color but silently discards the alpha layer. */
export function videoFrameHasAlpha(video: HTMLVideoElement): boolean {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 32; canvas.height = 32;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return false;
    context.drawImage(video, 0, 0, 32, 32);
    const alpha = (x: number, y: number) => context.getImageData(x, y, 1, 1).data[3];
    // Transparent margins AND meaningful opaque coverage. No anatomy-specific
    // probe point: a dragon's wing gap is not an alpha-decoder failure.
    const pixels = context.getImageData(0, 0, 32, 32).data;
    let opaque = 0;
    for (let p = 3; p < pixels.length; p += 4) if (pixels[p] > 200) opaque++;
    return alpha(1, 1) < 16 && alpha(30, 30) < 16 && alpha(30, 1) < 16 && alpha(1, 30) < 16
      && opaque >= 50 && opaque <= 850;
  } catch { return false; }
}
