import { act, renderHook, waitFor } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CompanionEvolutionAvailability } from "@/lib/companionEvolutionAvailability";

const mocks = vi.hoisted(() => ({ fetchAvailability: vi.fn() }));
vi.mock("@/services/companionEvolutionAvailability", () => ({
  fetchCompanionEvolutionAvailability: mocks.fetchAvailability,
}));
import { useCompanionEvolutionAvailability } from "./useCompanionEvolutionAvailability";

type Options = Parameters<typeof useCompanionEvolutionAvailability>[0];
const setup = (initialProps: Options = { userId: "owner", companionId: "companion", enabled: true }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const hook = renderHook(props => useCompanionEvolutionAvailability(props), {
    initialProps,
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return { ...hook, client };
};

describe("useCompanionEvolutionAvailability", () => {
  beforeEach(() => { mocks.fetchAvailability.mockReset(); });
  afterEach(() => { onlineManager.setOnline(true); });

  it("does not check unrelated or already-earned reveal flows", () => {
    const { result, client } = setup({ userId: "owner", companionId: "companion", enabled: false });
    expect(result.current.status).toBe("available");
    expect(mocks.fetchAvailability).not.toHaveBeenCalled();
    client.clear();
  });

  it("does not enable evolution while the first availability check is pending", () => {
    mocks.fetchAvailability.mockImplementation(() => new Promise(() => {}));
    const { result, client } = setup();
    expect(result.current.status).toBe("checking");
    expect(result.current.message).toBe("Checking evolution availability…");
    client.clear();
  });

  it("reports the pause and can recover through a read-only availability refresh", async () => {
    mocks.fetchAvailability.mockResolvedValue({ available: false, reason: "cosmiq_cinema_disabled" });
    const { result, client } = setup();
    await waitFor(() => expect(result.current.status).toBe("paused"));
    expect(result.current.message).toContain("earned form are safe");
    mocks.fetchAvailability.mockResolvedValue({ available: true, reason: null });
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.status).toBe("available"));
    client.clear();
  });

  it("fails closed when the service cannot be reached", async () => {
    mocks.fetchAvailability.mockRejectedValue(new Error("offline"));
    const { result, client } = setup();
    await waitFor(() => expect(result.current.status).toBe("unavailable"));
    expect(result.current.message).toContain("could not be checked");
    client.clear();
  });

  it("shows a reconnect message rather than checking indefinitely when opened offline", () => {
    onlineManager.setOnline(false);
    const { result, client } = setup();
    expect(result.current.status).toBe("unavailable");
    expect(result.current.message).toContain("Try again when connected");
    expect(result.current.isChecking).toBe(false);
    expect(mocks.fetchAvailability).not.toHaveBeenCalled();
    client.clear();
  });

  it("does not reuse a late response for a different companion or signed-out owner", async () => {
    let finish!: (value: CompanionEvolutionAvailability) => void;
    mocks.fetchAvailability.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    mocks.fetchAvailability.mockResolvedValue({ available: false, reason: "cosmiq_cinema_disabled" });
    const { result, rerender, client } = setup();
    await waitFor(() => expect(mocks.fetchAvailability).toHaveBeenCalledTimes(1));
    rerender({ userId: "owner", companionId: "replacement", enabled: true });
    await act(async () => finish({ available: true, reason: null }));
    await waitFor(() => expect(result.current.status).toBe("paused"));
    rerender({ userId: undefined, companionId: "replacement", enabled: true });
    expect(result.current.status).toBe("unavailable");
    client.clear();
  });

  it("ignores a late allowed-hatch response after the same companion advances to a paused evolution", async () => {
    let finishHatch!: (value: CompanionEvolutionAvailability) => void;
    let finishEvolution!: (value: CompanionEvolutionAvailability) => void;
    mocks.fetchAvailability
      .mockImplementationOnce(() => new Promise(resolve => { finishHatch = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { finishEvolution = resolve; }));
    const { result, rerender, client } = setup({
      userId: "owner", companionId: "companion", claimedStage: 0, enabled: true,
    });
    await waitFor(() => expect(mocks.fetchAvailability).toHaveBeenCalledTimes(1));

    rerender({ userId: "owner", companionId: "companion", claimedStage: 1, enabled: true });
    await waitFor(() => expect(mocks.fetchAvailability).toHaveBeenCalledTimes(2));
    expect(result.current.status).toBe("checking");

    await act(async () => finishHatch({ available: true, reason: null }));
    expect(result.current.status).toBe("checking");
    await act(async () => finishEvolution({ available: false, reason: "cosmiq_cinema_disabled" }));
    await waitFor(() => expect(result.current.status).toBe("paused"));
    expect(result.current.message).toContain("temporarily paused");
    expect(mocks.fetchAvailability).toHaveBeenCalledTimes(2);
    client.clear();
  });
});
