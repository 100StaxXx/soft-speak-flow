import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCompanionAnimationPackage, useCompanionAnimationPackageState } from "./useCompanionAnimationPackage";
import { exampleAnimationPackage } from "@/test/fixtures/companionAnimationPackage";
import type { ReactNode } from "react";
const mocks=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:mocks.rpc}}));
const pet={id:"pet",user_id:"85140d6f-680e-4d3d-a36d-017dc49997e0",current_image_url:"https://portrait.example/dragon.png",current_stage:1};
let client:QueryClient;
let response:{data:unknown;error:unknown};
beforeEach(()=>{
  vi.stubEnv("VITE_SUPABASE_URL","https://example.supabase.co");
  client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  response={data:exampleAnimationPackage(),error:null};
  mocks.rpc.mockReset().mockImplementation(()=>({abortSignal:()=>Promise.resolve(response)}));
});
afterEach(()=>{client.clear();onlineManager.setOnline(true);vi.unstubAllEnvs();});
function setup(enabled=true){
  return renderHook(({companion,active})=>useCompanionAnimationPackage(companion,active),{
    initialProps:{companion:pet,active:enabled},
    wrapper:({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
}
describe("remote approved animation loader",()=>{
  it("does not request anything while hidden",()=>{
    const view=setup(false);expect(view.result.current).toBeNull();expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("loads only through the owner-scoped read endpoint",async()=>{
    const view=setup();await waitFor(()=>expect(view.result.current?.id).toBe(exampleAnimationPackage().id));
    expect(mocks.rpc).toHaveBeenCalledWith("get_companion_animation_package",{p_companion_id:pet.id});
  });
  it.each(["preparing", "offline"])("picks up a published pack after %s without leaving the companion", async initial => {
    response = { data: null, error: initial === "offline" ? new Error("offline") : null };
    const view = setup();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(view.result.current).toBeNull();
    response = { data: exampleAnimationPackage(), error: null };
    await act(() => client.refetchQueries({ queryKey: ["companion-animation-package"] }));
    await waitFor(() => expect(view.result.current?.id).toBe(exampleAnimationPackage().id));
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
  it("pins an approved version through visibility changes, preventing scene swaps",async()=>{
    const view=setup();await waitFor(()=>expect(view.result.current).not.toBeNull());
    const first=view.result.current;
    const next=exampleAnimationPackage();const oldId=next.id;next.id="122229f5-e105-425a-8c19-d68c032d890d";
    Object.values(next.assets).forEach(asset=>{asset.url=asset.url.replace(oldId,next.id);});response={data:next,error:null};
    await act(()=>client.invalidateQueries({queryKey:["companion-animation-package"]}));
    expect(view.result.current).toBe(first);
    view.rerender({companion:pet,active:false});expect(view.result.current).toBe(first);
    view.rerender({companion:pet,active:true});expect(view.result.current).toBe(first);
  });
  it("keeps cached approved art on a transient fetch failure",async()=>{
    const view=setup();await waitFor(()=>expect(view.result.current).not.toBeNull());
    const first=view.result.current;response={data:null,error:new Error("offline")};
    await act(()=>client.invalidateQueries({queryKey:["companion-animation-package"]}));
    expect(view.result.current).toBe(first);
  });
  it("honors explicit revocation even while an approved pack is pinned",async()=>{
    const view=setup();await waitFor(()=>expect(view.result.current).not.toBeNull());
    response={data:null,error:null};await act(()=>client.invalidateQueries({queryKey:["companion-animation-package"]}));
    await waitFor(()=>expect(view.result.current).toBeNull());
  });
  it("does not let a malformed replacement discard the last approved package",async()=>{
    const view=setup();await waitFor(()=>expect(view.result.current).not.toBeNull());
    const first=view.result.current;
    response={data:{...exampleAnimationPackage(),frameCount:1},error:null};
    await act(()=>client.invalidateQueries({queryKey:["companion-animation-package"]}));
    expect(view.result.current).toBe(first);
  });
  it.each(["portrait","stage","account"])("never reuses a pack after changing %s",async change=>{
    const view=setup();await waitFor(()=>expect(view.result.current).not.toBeNull());
    const changed={...pet};
    if(change==="portrait") changed.current_image_url+="?evolved";
    if(change==="stage") changed.current_stage=5;
    if(change==="account") changed.user_id="another-user";
    view.rerender({companion:changed,active:true});expect(view.result.current).toBeNull();
    await waitFor(()=>expect(client.isFetching()).toBe(0));expect(view.result.current).toBeNull();
  });
  it("quietly falls back when backend is unavailable",async()=>{
    response={data:null,error:new Error("RPC missing")};const view=setup();
    await waitFor(()=>expect(client.isFetching()).toBe(0));expect(view.result.current).toBeNull();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
});

describe("animation selection readiness", () => {
  const state = () => renderHook(() => useCompanionAnimationPackageState(pet, true), {
    wrapper: ({children}: {children: ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  it.each(["missing", "failed"])("waits for the first lookup and releases fallback when %s", async outcome => {
    let resolve!: (value: {data: unknown; error: unknown}) => void;
    mocks.rpc.mockImplementation(() => ({abortSignal: () => new Promise(done => { resolve = done; })}));
    const view = state();
    expect(view.result.current.isResolving).toBe(true);
    expect(view.result.current.clip).toBeNull();
    await act(async () => resolve({data: null, error: outcome === "failed" ? new Error("offline") : null}));
    await waitFor(() => expect(view.result.current.isResolving).toBe(false));
    expect(view.result.current.clip).toBeNull();
  });
  it("does not strand the portrait when an offline query is paused", () => {
    onlineManager.setOnline(false);
    const view = state();
    expect(view.result.current.isResolving).toBe(false);
    expect(view.result.current.clip).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
