import type { CompanionAnimationPackage } from "@/shared/companionAnimationPackage";
import { FROSTWING_PILOT_PORTRAIT, getCompanionForegroundClip } from "@/shared/companionForegroundVideo";

export function exampleAnimationPackage(): CompanionAnimationPackage {
  const pilot = getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 1)!;
  const id = "022229f5-e105-425a-8c19-d68c032d890d", userId = "85140d6f-680e-4d3d-a36d-017dc49997e0";
  const origin = "https://example.supabase.co", sha256 = "a".repeat(64);
  return { schemaVersion:1, pipelineVersion:"alpha-v1", id, sourceImageUrl:"https://portrait.example/dragon.png",
    stage:1,width:640,height:640,fps:24,frameCount:919,actions:structuredClone([...pilot.actions!]),
    assets: Object.fromEntries(Object.entries({hevc:"mov",webm:"webm",poster:"webp"}).map(([format,ext]) =>
      [format,{url:`${origin}/storage/v1/object/public/companion-animation-videos/${userId}/foreground/${id}/${sha256}.${ext}`,sha256,bytes:1000}])) as CompanionAnimationPackage["assets"] };
}
