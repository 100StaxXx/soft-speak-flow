import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Companion } from "@/hooks/useCompanion";
import { clearLocalEvolutionPresentationGuards, markEvolutionPresentedLocally } from "@/lib/evolutionPresentation";
const mocks = vi.hoisted(() => ({ read:vi.fn(), from:vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({supabase:{from:mocks.from}}));
import { loadCompanionRevealPresentation } from "./companionRevealPresentation";
import { deriveCompanionDisplayState } from "@/lib/companionDisplayState";
const companion={id:"c",user_id:"u",current_stage:1,current_image_url:"hatched.png",core_element:"nature",current_xp:10} as Companion;
const evolution={id:"e",stage:1,image_url:"hatched.png",animation_status:"succeeded",animation_video_url:"hatch.mp4",animation_presented_at:null};
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();clearLocalEvolutionPresentationGuards();const q={select:()=>q,eq:()=>q,maybeSingle:mocks.read};mocks.from.mockReturnValue(q);mocks.read.mockResolvedValue({data:evolution,error:null});});
describe("unwatched evolution presentation",()=>{
 it("does not resolve the companion until its presentation status has loaded",async()=>{
  let finish!:(v:unknown)=>void; mocks.read.mockImplementationOnce(()=>new Promise(r=>{finish=r}));
  let resolved=false;const request=loadCompanionRevealPresentation(companion).then(v=>{resolved=true;return v});
  await Promise.resolve();expect(resolved).toBe(false);
  finish({data:evolution,error:null});const result=await request;
  expect(result?.current_stage).toBe(1);
  expect(deriveCompanionDisplayState({companion:result,nextEvolutionXP:120,progressToNext:0,canEvolve:false}).displayCompanion?.current_stage).toBe(0);
 });
 it("fails closed on a transient metadata error instead of exposing the new form",async()=>{
  mocks.read.mockResolvedValueOnce({data:null,error:new Error("offline")});
  await expect(loadCompanionRevealPresentation(companion)).rejects.toThrow("offline");
  expect((await loadCompanionRevealPresentation(companion))?.pending_reveal?.evolutionId).toBe("e");
 });
 it("does not hide a hatch whose video finished during the read",async()=>{
  let finish!:(v:unknown)=>void;mocks.read.mockImplementationOnce(()=>new Promise(r=>{finish=r}));
  const request=loadCompanionRevealPresentation(companion);
  markEvolutionPresentedLocally("u","e");finish({data:evolution,error:null});
  expect((await request)?.pending_reveal).toBeNull();
 });
 it("keeps presentation receipts scoped to the signed-in account",async()=>{
  markEvolutionPresentedLocally("other","e");
  expect((await loadCompanionRevealPresentation(companion))?.pending_reveal).not.toBeNull();
 });
 it("does not regress a server-confirmed watched evolution or a legacy non-cinematic form",async()=>{
  mocks.read.mockResolvedValueOnce({data:{...evolution,animation_presented_at:"2026-10-30"},error:null});
  expect((await loadCompanionRevealPresentation(companion))?.pending_reveal).toBeNull();
  mocks.read.mockResolvedValueOnce({data:{...evolution,animation_status:null,animation_video_url:null},error:null});
  expect((await loadCompanionRevealPresentation(companion))?.pending_reveal).toBeNull();
 });
 it("holds a newly persisted hatch even before animation metadata arrives",async()=>{
  mocks.read.mockResolvedValueOnce({data:{...evolution,animation_status:null,animation_video_url:null,evolved_at:new Date().toISOString()},error:null});
  expect((await loadCompanionRevealPresentation(companion))?.pending_reveal).toMatchObject({previousStage:0,newStage:1});
 });
 it("restores the previous visual boundary for later forms",async()=>{
  mocks.read.mockResolvedValueOnce({data:{...evolution,stage:13},error:null}).mockResolvedValueOnce({data:{image_url:"form2.png"},error:null});
  expect((await loadCompanionRevealPresentation({...companion,current_stage:13}))?.pending_reveal).toMatchObject({previousStage:5,previousImageUrl:"form2.png"});
 });
});
