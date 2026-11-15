import { describe, expect, it, vi } from "vitest";
import { withCompanionProgressionHeader } from "./companionProgressionFetch";

describe("companion progression capability", () => {
  const origin = "https://example.supabase.co";
  it("opts in only owned new-companion creation while retaining authorization", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response());
    const fetcher = withCompanionProgressionHeader(request, origin);
    await fetcher(`${origin}/rest/v1/rpc/create_companion_if_not_exists`, { method: "POST", headers: { Authorization: "Bearer test" } });
    const headers = new Headers(request.mock.calls[0][1]?.headers);
    expect(headers.get("x-cosmiq-progression-schema")).toBe("2");
    expect(headers.get("Authorization")).toBe("Bearer test");
  });
  it("does not affect auth, edge CORS, other projects, or existing companion updates", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response());
    const fetcher = withCompanionProgressionHeader(request, origin);
    for (const url of [`${origin}/auth/v1/token`, `${origin}/functions/v1/generate-companion-evolution`,
      `${origin}/rest/v1/user_companion`, "https://other.supabase.co/rest/v1/rpc/create_companion_if_not_exists"]) {
      const init = { method: "POST" };
      await fetcher(url, init);
      expect(request).toHaveBeenLastCalledWith(url, init);
    }
  });
});
