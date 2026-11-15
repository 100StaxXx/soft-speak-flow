import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ANIMATION_ACTIONS } from "./companionAnimationPackage";
import { FROSTWING_FORM2_PORTRAIT, FROSTWING_PILOT_PORTRAIT, IGNIRATH_PILOT_PORTRAIT, getCompanionForegroundClip } from "./companionForegroundVideo";

describe("approved Frostwing action pack", () => {
  const pack = getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 1)!;
  const encoded = JSON.parse(readFileSync(resolve("public/companion-foreground-videos/frostwing-actions-v3.json"), "utf8"));
  it("matches all encoded segment boundaries exactly", () => {
    expect(pack.fps).toBe(encoded.fps);
    expect(pack.duration).toBe(encoded.frameCount / encoded.fps);
    expect(pack.actions).toEqual(encoded.segments);
    expect(pack.actions!.map(action => action.id).sort()).toEqual([...ANIMATION_ACTIONS].sort());
  });
  it("provides contiguous segments with a full neutral guard after every action", () => {
    let cursor = 0;
    for (const action of pack.actions!) {
      expect(action.startFrame).toBe(cursor);
      expect(action.endFrame).toBeGreaterThan(action.startFrame);
      expect(action.guardEndFrame - action.endFrame).toBe(24);
      cursor = action.guardEndFrame + 1;
    }
    expect(cursor).toBe(encoded.frameCount);
  });
  it("ships both codecs and the matching poster locally", () => {
    for (const asset of [pack.hevc, pack.webm, pack.poster]) {
      expect(asset).toMatch(/^\/companion-foreground-videos\/frostwing-actions-v3\./);
      expect(statSync(resolve(`public${asset}`)).size).toBeGreaterThan(1000);
    }
  });
  it("never assigns Frostwing assets to another portrait or evolution form", () => {
    expect(getCompanionForegroundClip(`${FROSTWING_PILOT_PORTRAIT}?different`, 1)).toBeNull();
    expect(getCompanionForegroundClip(null, 1)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 5)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 0)).toBeNull();
  });
});

describe("appearance-bound Ignirath action pack", () => {
  const pack = getCompanionForegroundClip(IGNIRATH_PILOT_PORTRAIT, 1)!;
  const encoded = JSON.parse(readFileSync(resolve("public/companion-foreground-videos/ignirath-actions-v1.json"), "utf8"));
  it("matches all seven encoded actions and matching local assets", () => {
    expect(pack.actions).toEqual(encoded.segments);
    expect(pack.fps).toBe(encoded.fps);
    expect(pack.duration).toBe(encoded.frameCount / encoded.fps);
    for (const asset of [pack.hevc, pack.webm, pack.poster]) {
      expect(asset).toMatch(/^\/companion-foreground-videos\/ignirath-actions-v1\./);
      expect(statSync(resolve(`public${asset}`)).size).toBeGreaterThan(1000);
    }
  });
  it("never gives another appearance Ignirath's character", () => {
    for (const stage of [0, -1, 5, 13, 81, NaN, Infinity]) expect(getCompanionForegroundClip(IGNIRATH_PILOT_PORTRAIT, stage)).toBeNull();
    expect(getCompanionForegroundClip(`${IGNIRATH_PILOT_PORTRAIT}?changed`, 1)).toBeNull();
    expect(getCompanionForegroundClip("https://assets.example.com/another-fire-dragon.png", 1)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 1)!.id).toBe("frostwing-actions-v3");
    expect(getCompanionForegroundClip(IGNIRATH_PILOT_PORTRAIT, 4)).toBe(pack);
  });
});

describe("Form 2 transparent action pack", () => {
  it("uses both verified codecs and their matching decoded poster only for the reviewed appearance", () => {
    const pack = getCompanionForegroundClip(FROSTWING_FORM2_PORTRAIT, 5)!;
    const encoded = JSON.parse(readFileSync(resolve("public/companion-foreground-videos/frostwing-form2-actions-v1.json"), "utf8"));
    expect(pack.duration).toBe(encoded.frameCount / encoded.fps);
    expect(pack.actions).toEqual(encoded.segments);
    expect(pack.actions).toHaveLength(7);
    for (const asset of [pack.hevc, pack.webm, pack.poster]) expect(statSync(resolve(`public${asset}`)).size).toBeGreaterThan(1000);
    expect(getCompanionForegroundClip(FROSTWING_FORM2_PORTRAIT, 12)).toBe(pack);
    for (const stage of [0, 1, 4, 13, 21, NaN, Infinity]) expect(getCompanionForegroundClip(FROSTWING_FORM2_PORTRAIT, stage)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_FORM2_PORTRAIT + "?changed", 5)).toBeNull();
  });
});
