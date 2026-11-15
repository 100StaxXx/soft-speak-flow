import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { COMPANION_VIDEO_CATEGORIES, COMPANION_VIDEO_DAILY_LIMIT } from "./companionWellbeing";

it("keeps the new queue constraint and atomic cap aligned with all current clip categories", () => {
  const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20260920223000_companion_loop_videos.sql"), "utf8");
  const categoriesSql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261029020000_evolution_reveal_readiness.sql"), "utf8");
  const allowed = categoriesSql.match(/category IN \(([^)]+)\)/)?.[1].split(",").map((value) => value.trim().replaceAll("'", ""));
  expect(allowed?.sort()).toEqual([...COMPANION_VIDEO_CATEGORIES].sort());
  expect(sql).toContain(`>= ${COMPANION_VIDEO_DAILY_LIMIT} THEN`);
  expect(sql).toContain("pg_advisory_xact_lock");
  expect(sql).toContain("BEFORE INSERT");
  expect(sql).toContain("ADD COLUMN scene_image_url text");
  expect(sql).not.toMatch(/DELETE FROM|TRUNCATE|INSERT INTO|UPDATE public\.cost_guardrail_config/i);
});
