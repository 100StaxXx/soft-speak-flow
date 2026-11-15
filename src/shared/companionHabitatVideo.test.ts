import { describe, expect, it } from "vitest";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { PROGRESSION_TIER_BANDS } from "../config/progression";
import { COMPANION_HABITAT_VIDEO_CATALOG, getCompanionHabitatVideoPath, getCompanionHabitatVideoPosterPath, getHabitatVideoPortrait } from "./companionHabitatVideo";

const companion = {
  core_element: "ice", current_stage: 1,
  current_image_url: "https://assets.example.com/scene.png",
  launcher_image_source_url: "https://assets.example.com/scene.png",
  launcher_image_url: "https://assets.example.com/companion_launcher_validated_transparent_stage1.png",
};

describe("shared animated habitat catalog", () => {
  it("preserves Frostwing's approved scene", () => {
    for (const stage of [1, 2, 3, 4]) expect(getCompanionHabitatVideoPath(" ICE ", stage)).toMatch(/ice-hatchling-v3\.mp4$/);
  });
  it.each(["fire", "ice", "storm", "nature", "light", "void"])("ships the correct %s video and poster for every level of every form", element => {
    for (const band of PROGRESSION_TIER_BANDS.filter(band => band.tier !== "egg")) {
      const version = element === "ice" && band.tier === "hatchling" ? "v3" : "v1";
      const stem = `/companion-habitat-videos/${element}-${band.tier}-${version}`;
      for (let stage = band.levelStart; stage <= band.levelEnd; stage++) {
        expect(getCompanionHabitatVideoPath(` ${element.toUpperCase()} `, stage)).toBe(`${stem}.mp4`);
      }
      expect(getCompanionHabitatVideoPosterPath(`${stem}.mp4`)).toBe(`${stem}.webp`);
      for (const ext of ["mp4", "webp"]) expect(statSync(resolve(`public${stem}.${ext}`)).size).toBeGreaterThan(1000);
    }
    expect(Object.keys(COMPANION_HABITAT_VIDEO_CATALOG)).toHaveLength(42);
    expect(new Set(Object.values(COMPANION_HABITAT_VIDEO_CATALOG)).size).toBe(42);
  });
  it("does not manufacture videos for eggs or invalid identities", () => {
    for (const stage of [0, -1, NaN, Infinity]) expect(getCompanionHabitatVideoPath("fire", stage)).toBeNull();
    for (const element of [null, undefined, "unknown", "", "__proto__", "constructor"]) expect(getCompanionHabitatVideoPath(element, 1)).toBeNull();
    expect(getCompanionHabitatVideoPath("fire", 1000)).toBe("/companion-habitat-videos/fire-ascended-v1.mp4");
  });
  it("accepts matching validated cutouts for all elements", () => {
    for (const core_element of ["fire", "storm", "nature", "light", "void"]) {
      expect(getHabitatVideoPortrait({ ...companion, core_element }, companion.current_image_url)).toBe(companion.launcher_image_url);
    }
  });
  it("only selects a matching poster for the generated scene", () => {
    expect(getCompanionHabitatVideoPosterPath(getCompanionHabitatVideoPath("ice", 1)!))
      .toBe("/companion-habitat-videos/ice-hatchling-v3.webp");
    for (const src of ["", "/companion-habitat-videos/ice-hatchling-v2.mp4", "https://example.com/video.mp4"])
      expect(getCompanionHabitatVideoPosterPath(src)).toBeNull();
  });
  it("uses the same character's validated transparent portrait", () => {
    expect(getHabitatVideoPortrait(companion, companion.current_image_url)).toBe(companion.launcher_image_url);
  });
  it.each(["fire", "ice", "storm", "nature", "light", "void"])("shows the %s habitat for a new canonical portrait before its action pack finishes", core_element => {
    const current_image_url = "https://assets.example.com/storage/v1/object/public/evolution-cards/user/evolutions/pet_stage_1_cinema_12345678-1234-1234-1234-123456789abc.png";
    const fresh = { core_element, current_stage: 1, current_image_url };
    expect(getHabitatVideoPortrait(fresh, current_image_url)).toBe(current_image_url);
    expect(getHabitatVideoPortrait(fresh, "old.png")).toBeNull();
    expect(getHabitatVideoPortrait({...fresh, current_stage: 5}, current_image_url)).toBeNull();
    expect(getHabitatVideoPortrait({...fresh, current_image_url: current_image_url.replace("/evolutions/", "/scenes/")}, current_image_url)).toBeNull();
  });
  it("rejects old evolutions, unvalidated or absent cutouts and alternate portraits", () => {
    for (const change of [
      { launcher_image_source_url: "old.png" }, { launcher_image_url: "unvalidated.png" },
      { launcher_image_url: null }, { current_image_url: null }, { current_stage: 0 },
      { core_element: "unknown" },
    ]) expect(getHabitatVideoPortrait({ ...companion, ...change }, companion.current_image_url)).toBeNull();
    expect(getHabitatVideoPortrait(companion, "expressive-portrait.png")).toBeNull();
  });
});
