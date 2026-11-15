import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCompanionEvolutionAvailability, requireCompanionEvolutionAvailable } from "./companionEvolutionAvailability";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));

describe("companion evolution availability", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses only the dedicated read-only endpoint", async () => {
    mocks.invoke.mockResolvedValue({ data: { available: true, reason: null }, error: null });
    await expect(requireCompanionEvolutionAvailable()).resolves.toBeUndefined();
    expect(mocks.invoke).toHaveBeenCalledExactlyOnceWith("get-companion-evolution-status", { body: {} });
  });

  it("preserves the explicit pause and rejects starting an evolution", async () => {
    mocks.invoke.mockResolvedValue({ data: { available: false, reason: "cosmiq_cinema_disabled" }, error: null });
    await expect(requireCompanionEvolutionAvailable()).rejects.toThrow("Your XP and earned form are safe");
  });

  it.each([
    { data: null, error: new Error("404 endpoint not deployed") },
    { data: null, error: new Error("offline") },
    { data: { evolved: true }, error: null },
  ])("fails closed on missing, unreachable or invalid status without falling back to a mutation", async (response) => {
    mocks.invoke.mockResolvedValue(response);
    await expect(fetchCompanionEvolutionAvailability()).rejects.toThrow("availability could not be checked");
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke.mock.calls[0][0]).toBe("get-companion-evolution-status");
  });
});

