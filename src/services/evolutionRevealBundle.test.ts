import {beforeEach, expect, it, vi} from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({supabase:{rpc}}));
import {isEvolutionRevealBundleReady} from "./evolutionRevealBundle";
beforeEach(() => vi.clearAllMocks());
it.each([null, {ready:false}, {ready:true}])("requires explicit bundle readiness: %j", async data => {
 rpc.mockReturnValue({abortSignal: () => Promise.resolve({data,error:null})});
 expect(await isEvolutionRevealBundleReady("evolution")).toBe(data?.ready===true);
 expect(rpc).toHaveBeenCalledWith("get_evolution_reveal_readiness",{p_evolution_id:"evolution"});
});
it("never announces ready when status is unavailable", async()=>{
 rpc.mockReturnValue({abortSignal: () => Promise.reject(new Error("offline"))});
 expect(await isEvolutionRevealBundleReady("evolution")).toBe(false);
});
