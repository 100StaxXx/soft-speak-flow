import { describe, expect, it, vi } from "vitest";
import { exchangeAppleIdentityToken } from "./appleSignInExchange";

describe("Apple token exchange", () => {
  it("makes only one request when the transport fails", async () => {
    const exchange = vi.fn().mockRejectedValue(new TypeError("Load failed"));
    await expect(exchangeAppleIdentityToken(exchange)).rejects.toThrow("Load failed");
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("returns a server error after one request so the user can retry", async () => {
    const result = { error: { status: 503 } };
    const exchange = vi.fn().mockResolvedValue(result);
    expect(await exchangeAppleIdentityToken(exchange)).toBe(result);
    expect(exchange).toHaveBeenCalledTimes(1);
  });
  it("returns a successful exchange", async () => {
    const result = { data: { session: { user: { id: "same-user" } } }, error: null };
    const exchange = vi.fn().mockResolvedValue(result);
    expect(await exchangeAppleIdentityToken(exchange)).toBe(result);
    expect(exchange).toHaveBeenCalledTimes(1);
  });
});
