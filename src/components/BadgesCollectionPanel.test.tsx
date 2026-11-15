import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: { id: "user-1" },
  achievements: [] as Array<{ achievement_type: string; earned_at: string }>,
  achievementsError: null as null | { code?: string; message?: string; details?: string | null; hint?: string | null },
  rpc: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => mocks.rpc(...args),
    from: (table: string) => {
      if (table === "achievements") {
        return {
          select: () => ({
            eq: async () => ({ data: mocks.achievements, error: mocks.achievementsError }),
          }),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  },
}));

import { BadgesCollectionPanel } from "@/components/BadgesCollectionPanel";

const renderPanel = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <BadgesCollectionPanel />
    </QueryClientProvider>,
  );
};

describe("BadgesCollectionPanel", () => {
  beforeEach(() => {
    mocks.achievements = [];
    mocks.achievementsError = null;
    mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders badges without the Evolutions moments section", async () => {
    renderPanel();

    expect(await screen.findByText("Your Badges")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByRole("region", { name: /evolutions/i })).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /watch stage/i })).not.toBeInTheDocument();
  });

  it("still renders when the achievements table has not reached the schema cache yet", async () => {
    mocks.achievementsError = {
      code: "PGRST205",
      message: "Could not find the table 'public.achievements' in the schema cache",
      details: null,
      hint: null,
    };

    renderPanel();

    expect(await screen.findByText("Your Badges")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /evolutions/i })).not.toBeInTheDocument();
  });
  it("uses the new bundled art in the tile and enlarged accessible detail", async () => {
    mocks.achievements = [{ achievement_type: "first_epic", earned_at: "2026-09-20" }];
    renderPanel();
    const tile = await screen.findByRole("button", { name: "Epic Starter, bronze" });
    expect(within(tile).getByRole("img")).toHaveAttribute("src", "/badges-v2/starpaths.webp");
    fireEvent.click(tile);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("img")).toHaveClass("h-40", "w-40");
    expect(within(dialog).getByRole("img")).toHaveAttribute("src", "/badges-v2/starpaths.webp");
  });

  it("preserves the eight starter goals when expanded collections are unavailable", async () => {
    renderPanel();
    await screen.findByText("Your Badges");
    expect(screen.getAllByRole("button").filter(button => button.getAttribute('aria-label')?.includes(':'))).toHaveLength(8);
    expect(screen.getByText('Journey Finisher')).toBeInTheDocument();
    expect(screen.queryByText('???')).not.toBeInTheDocument();
    expect(screen.queryByText('Fortnight Force')).not.toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('sync_core_badges');
  });

  it("keeps earned retired badges and recognizes legacy aliases", async () => {
    mocks.achievements = [
      { achievement_type: 'two_week_streak', earned_at: '2026-09-20' },
      { achievement_type: 'first_mission', earned_at: '2026-09-20' },
    ];
    renderPanel();
    await screen.findByText('Earlier badges (1)');
    expect(screen.getByRole('button', { name: 'Quest Beginner, bronze' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Earlier badges (1)'));
    expect(screen.getByRole('button', { name: 'Fortnight Force, gold' })).toBeInTheDocument();
  });

  it("keeps the accessible badge detail usable when its bundled art fails", async () => {
    mocks.achievements = [{ achievement_type: 'first_epic', earned_at: '2026-09-20' }];
    renderPanel();
    const tile = await screen.findByRole('button', { name: 'Epic Starter, bronze' });
    fireEvent.error(within(tile).getByRole('img'));
    expect(within(tile).queryByRole('img')).not.toBeInTheDocument();
    fireEvent.click(tile);
    expect(screen.getByRole('dialog')).toHaveTextContent('Epic Starter');
  });
});
