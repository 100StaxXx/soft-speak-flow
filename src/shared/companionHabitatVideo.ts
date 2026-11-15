import { getCompanionHabitatPath } from "./companionHabitat";

/** Bundled media only: no per-account generation or guessed/unavailable URLs. */
export const COMPANION_HABITAT_VIDEO_CATALOG: Readonly<Record<string, string>> = {
  "/companion-habitats/ice.webp": "ice-hatchling-v3",
  "/companion-habitats/fire.webp": "fire-hatchling-v1",
  "/companion-habitats/storm.webp": "storm-hatchling-v1",
  "/companion-habitats/nature.webp": "nature-hatchling-v1",
  "/companion-habitats/light.webp": "light-hatchling-v1",
  "/companion-habitats/void.webp": "void-hatchling-v1",
  "/companion-habitats/fire-initiate.webp": "fire-initiate-v1",
  "/companion-habitats/ice-initiate.webp": "ice-initiate-v1",
  "/companion-habitats/storm-initiate.webp": "storm-initiate-v1",
  "/companion-habitats/nature-initiate.webp": "nature-initiate-v1",
  "/companion-habitats/light-initiate.webp": "light-initiate-v1",
  "/companion-habitats/void-initiate.webp": "void-initiate-v1",
  "/companion-habitats/fire-awakened.webp": "fire-awakened-v1",
  "/companion-habitats/ice-awakened.webp": "ice-awakened-v1",
  "/companion-habitats/storm-awakened.webp": "storm-awakened-v1",
  "/companion-habitats/nature-awakened.webp": "nature-awakened-v1",
  "/companion-habitats/light-awakened.webp": "light-awakened-v1",
  "/companion-habitats/void-awakened.webp": "void-awakened-v1",
  "/companion-habitats/fire-guardian.webp": "fire-guardian-v1",
  "/companion-habitats/ice-guardian.webp": "ice-guardian-v1",
  "/companion-habitats/storm-guardian.webp": "storm-guardian-v1",
  "/companion-habitats/nature-guardian.webp": "nature-guardian-v1",
  "/companion-habitats/light-guardian.webp": "light-guardian-v1",
  "/companion-habitats/void-guardian.webp": "void-guardian-v1",
  "/companion-habitats/fire-champion.webp": "fire-champion-v1",
  "/companion-habitats/ice-champion.webp": "ice-champion-v1",
  "/companion-habitats/storm-champion.webp": "storm-champion-v1",
  "/companion-habitats/nature-champion.webp": "nature-champion-v1",
  "/companion-habitats/light-champion.webp": "light-champion-v1",
  "/companion-habitats/void-champion.webp": "void-champion-v1",
  "/companion-habitats/fire-mythic.webp": "fire-mythic-v1",
  "/companion-habitats/ice-mythic.webp": "ice-mythic-v1",
  "/companion-habitats/storm-mythic.webp": "storm-mythic-v1",
  "/companion-habitats/nature-mythic.webp": "nature-mythic-v1",
  "/companion-habitats/light-mythic.webp": "light-mythic-v1",
  "/companion-habitats/void-mythic.webp": "void-mythic-v1",
  "/companion-habitats/fire-ascended.webp": "fire-ascended-v1",
  "/companion-habitats/ice-ascended.webp": "ice-ascended-v1",
  "/companion-habitats/storm-ascended.webp": "storm-ascended-v1",
  "/companion-habitats/nature-ascended.webp": "nature-ascended-v1",
  "/companion-habitats/light-ascended.webp": "light-ascended-v1",
  "/companion-habitats/void-ascended.webp": "void-ascended-v1",
};

/** Use the claimed appearance's tier, not its earned-but-unclaimed XP level. */
export function getCompanionHabitatVideoPath(element?: string | null, stage = 0): string | null {
  const habitat = getCompanionHabitatPath(element, stage);
  const asset = habitat ? COMPANION_HABITAT_VIDEO_CATALOG[habitat] : null;
  return asset ? `/companion-habitat-videos/${asset}.mp4` : null;
}

/** A frame of the generated scene keeps disabled/failed playback visually consistent. */
export function getCompanionHabitatVideoPosterPath(src: string): string | null {
  const asset = Object.values(COMPANION_HABITAT_VIDEO_CATALOG)
    .find(name => src === `/companion-habitat-videos/${name}.mp4`);
  return asset ? `/companion-habitat-videos/${asset}.webp` : null;
}

export function getHabitatVideoPortrait(companion: {
  core_element?: string | null;
  current_stage: number;
  current_image_url?: string | null;
  launcher_image_url?: string | null;
  launcher_image_source_url?: string | null;
}, displayedPortrait?: string | null): string | null {
  if (!getCompanionHabitatVideoPath(companion.core_element, companion.current_stage)) return null;
  if (!companion.current_image_url || displayedPortrait !== companion.current_image_url) return null;
  // Canonical cinema portraits are generated as transparent PNGs; the scenic
  // endpoints used for video are separate files. They need no second launcher
  // cutout or finished action pack before showing their elemental habitat.
  try {
    const path = new URL(companion.current_image_url).pathname;
    const canonical = path.match(/\/storage\/v1\/object\/public\/evolution-cards\/[^/]+\/evolutions\/[^/]+_stage_(\d+)_cinema_[a-f0-9-]{36}\.png$/i);
    if (canonical && getCompanionHabitatVideoPath(companion.core_element, Number(canonical[1]))
      === getCompanionHabitatVideoPath(companion.core_element, companion.current_stage)) {
      return companion.current_image_url;
    }
  } catch { /* Noncanonical/local assets use the existing cutout contract. */ }
  // Legacy scene art must use a matching transparent cutout, never an older form.
  if (companion.launcher_image_source_url !== companion.current_image_url
    || !companion.launcher_image_url?.includes("_launcher_validated_transparent_stage")) return null;
  return companion.launcher_image_url;
}
