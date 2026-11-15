import { act, render, screen, waitFor } from "@testing-library/react";
import { GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT } from "@/utils/guidedTutorial";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
  loading: false,
  status: "authenticated" as "loading" | "recovering" | "authenticated" | "unauthenticated",
}));

const profileState = vi.hoisted(() => ({
  profile: {
    id: "user-1",
    onboarding_completed: true,
    created_at: "2026-02-01T00:00:00.000Z",
    onboarding_data: {
      guided_tutorial: { completed: false },
    },
  } as {
    id: string;
    onboarding_completed: boolean;
    created_at: string;
    onboarding_data: Record<string, unknown>;
  },
  loading: false,
}));

const accessState = vi.hoisted(() => ({
  accessState: {
    has_access: false,
    access_source: "none",
    trial_ends_at: null,
    subscribed: false,
  },
  isLoading: false,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => authState,
}));

vi.mock("@/hooks/useProfile", () => ({
  useProfile: () => profileState,
}));

vi.mock("@/hooks/useAccessState", () => ({
  useAccessState: () => accessState,
}));

vi.mock("@/components/Paywall", () => ({
  Paywall: ({ variant }: { variant?: "pre_trial_signup" | "trial_expired" }) => (
    <div>{`Paywall:${variant ?? "pre_trial_signup"}`}</div>
  ),
}));

import { ProtectedRoute } from "./ProtectedRoute";

const renderRoute = () =>
  render(
    <MemoryRouter initialEntries={["/companion"]}>
      <Routes>
        <Route
          path="/companion"
          element={
            <ProtectedRoute>
              <div>Tutorial Complete Screen</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe("ProtectedRoute post-tutorial gating", () => {
  beforeEach(() => {
    localStorage.clear();
    authState.user = { id: "user-1" };
    authState.loading = false;
    authState.status = "authenticated";

    accessState.accessState = {
      has_access: false,
      access_source: "none",
      trial_ends_at: null,
      subscribed: false,
    };
    accessState.isLoading = false;

    profileState.loading = false;
    profileState.profile = {
      id: "user-1",
      onboarding_completed: true,
      created_at: "2026-02-01T00:00:00.000Z",
      onboarding_data: {
        walkthrough_completed: true,
        guided_tutorial: { version: 2, eligible: true, completed: false },
      },
    };
  });

  it.each([{ completed: true }, { dismissed: true }])("opens checkout immediately from a local tutorial exit %j while the server save is pending", (progress) => {
    renderRoute();
    expect(screen.getByText("Tutorial Complete Screen")).toBeInTheDocument();
    act(() => {
      localStorage.setItem("guided_tutorial_progress_user-1", JSON.stringify(progress));
      window.dispatchEvent(new Event(GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT));
    });
    expect(screen.getByText("Paywall:pre_trial_signup")).toBeInTheDocument();
    expect(screen.queryByText("Tutorial Complete Screen")).not.toBeInTheDocument();
  });

  it("shows pre-trial gate right after final closeout completion is persisted", async () => {
    const { rerender } = renderRoute();

    expect(screen.getByText("Tutorial Complete Screen")).toBeInTheDocument();
    expect(screen.queryByText("Paywall:pre_trial_signup")).not.toBeInTheDocument();

    profileState.profile = {
      ...profileState.profile,
      onboarding_data: {
        guided_tutorial: {
          completed: true,
          milestonesCompleted: ["mentor_closeout_message"],
        },
      },
    };

    rerender(
      <MemoryRouter initialEntries={["/companion"]}>
        <Routes>
          <Route
            path="/companion"
            element={
              <ProtectedRoute>
                <div>Tutorial Complete Screen</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Paywall:pre_trial_signup")).toBeInTheDocument();
    });
    expect(screen.queryByText("Tutorial Complete Screen")).not.toBeInTheDocument();
  });

  it("shows checkout for older completed tutorials without a closeout marker", () => {
    profileState.profile = {
      ...profileState.profile,
      onboarding_data: {
        guided_tutorial: { completed: true },
      },
    };

    renderRoute();

    expect(screen.queryByText("Tutorial Complete Screen")).not.toBeInTheDocument();
    expect(screen.getByText("Paywall:pre_trial_signup")).toBeInTheDocument();
  });

  it("still renders trial-expired gate when tutorial is not complete and trial is expired", () => {
    profileState.profile = {
      ...profileState.profile,
      onboarding_data: {
        guided_tutorial: { completed: false },
      },
    };
    accessState.accessState = {
      has_access: false,
      access_source: "none",
      trial_ends_at: "2026-01-08T00:00:00.000Z",
      subscribed: false,
    };

    renderRoute();

    expect(screen.getByText("Paywall:trial_expired")).toBeInTheDocument();
  });

  it("drops the paywall as soon as refreshed promo access is present", async () => {
    profileState.profile = {
      ...profileState.profile,
      onboarding_data: {
        guided_tutorial: {
          completed: true,
          completedSteps: ["mentor_closeout"],
        },
      },
    };

    const { rerender } = renderRoute();

    expect(screen.getByText("Paywall:pre_trial_signup")).toBeInTheDocument();

    accessState.accessState = {
      has_access: true,
      access_source: "promo_code",
      trial_ends_at: null,
      subscribed: true,
    };

    rerender(
      <MemoryRouter initialEntries={["/companion"]}>
        <Routes>
          <Route
            path="/companion"
            element={
              <ProtectedRoute>
                <div>Tutorial Complete Screen</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Tutorial Complete Screen")).toBeInTheDocument();
    });
    expect(screen.queryByText("Paywall:pre_trial_signup")).not.toBeInTheDocument();
  });
});
