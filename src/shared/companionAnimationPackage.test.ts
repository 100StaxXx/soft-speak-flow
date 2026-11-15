import { describe, expect, it, vi } from "vitest";
import { animationPackageClip, animationVisualStage, parseAnimationPackage } from "./companionAnimationPackage";
import { videoFrameHasAlpha } from "./companionForegroundVideo";
import { exampleAnimationPackage } from "@/test/fixtures/companionAnimationPackage";
const expected = {sourceImageUrl:"https://portrait.example/dragon.png",stage:3,storageOrigin:"https://example.supabase.co",userId:"85140d6f-680e-4d3d-a36d-017dc49997e0"};
describe("appearance-bound animation packages",()=>{
  it("validates all seven actions and maps to existing seamless player",()=>{
    const pack = parseAnimationPackage(exampleAnimationPackage(),expected)!;
    expect(pack).not.toBeNull(); expect(animationPackageClip(pack).duration).toBe(919/24);
  });
  it.each([0,1,4,5,12,13,20,21,35,36,55,56,80,81])("maps level %i to its visual form",level=>{
    expect(animationVisualStage(level)).toBe([81,56,36,21,13,5,1].find(n=>level>=n)??0);
  });
  it.each(["source", "stage", "owner", "origin"])("rejects a different %s",key=>{
    const input={...expected};
    if(key==="source") input.sourceImageUrl+="?new";
    if(key==="stage") input.stage=5;
    if(key==="owner") input.userId="another-user";
    if(key==="origin") input.storageOrigin="https://other.supabase.co";
    expect(parseAnimationPackage(exampleAnimationPackage(),input)).toBeNull();
  });
  it.each(["gap", "short_guard", "duplicate", "duration", "checksum", "query", "protocol", "pipeline", "bytes"])("rejects malformed %s",kind=>{
    const pack=exampleAnimationPackage();
    if(kind==="gap") pack.actions[1].startFrame++;
    if(kind==="short_guard") pack.actions[0].guardEndFrame--;
    if(kind==="duplicate") pack.actions[1].id=pack.actions[0].id;
    if(kind==="duration") pack.frameCount++;
    if(kind==="checksum") pack.assets.hevc.sha256="b".repeat(64);
    if(kind==="query") pack.assets.poster.url+="?expires=soon";
    if(kind==="protocol") pack.assets.webm.url=pack.assets.webm.url.replace("https:","http:");
    if(kind==="pipeline") Object.assign(pack,{pipelineVersion:"unknown"});
    if(kind==="bytes") pack.assets.webm.bytes=65*1024*1024;
    expect(parseAnimationPackage(pack,expected)).toBeNull();
  });
});
describe("anatomy-independent alpha probe",()=>{
  it.each(["wing_gap","empty","opaque"])("handles %s",kind=>{
    const pixels=new Uint8ClampedArray(32*32*4);
    for(let y=5;y<25;y++) for(let x=5;x<15;x++) pixels[(y*32+x)*4+3]=255;
    if(kind==="empty") pixels.fill(0);
    if(kind==="opaque") for(let p=3;p<pixels.length;p+=4) pixels[p]=255;
    const spy=vi.spyOn(HTMLCanvasElement.prototype,"getContext").mockReturnValue({drawImage:()=>{},getImageData:(x:number,y:number,w:number)=>({data:w===32?pixels:pixels.slice((y*32+x)*4,(y*32+x)*4+4)})} as unknown as CanvasRenderingContext2D);
    expect(videoFrameHasAlpha(document.createElement("video"))).toBe(kind==="wing_gap"); spy.mockRestore();
  });
});
