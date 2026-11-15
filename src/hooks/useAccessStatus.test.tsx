import { act, renderHook } from "@testing-library/react";
import { GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT } from "@/utils/guidedTutorial";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  profileLoading: false,
  accessState: {
    has_access: false,
    access_source: "none",
    trial_ends_at: null,
    subscribed: false,
  },
  accessLoading: false,
  accessError: null as Error | null,
}));

const localStorageState = vi.hoisted(() => ({
  store: new Map<string, string>(),
}));

vi.mock("./useProfile", () => ({
  useProfile: () => ({
    profile: mocks.profile,
    loading: mocks.profileLoading,
  }),
}));

vi.mock("./useAccessState", () => ({
  useAccessState: () => ({
    accessState: mocks.accessState,
    isLoading: mocks.accessLoading,
    error: mocks.accessError,
  }),
}));

import { useAccessStatus } from "./useAccessStatus";

const createProfile = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: "user-1",
  created_at: "2026-02-01T00:00:00.000Z",
  onboarding_data: null,
  ...overrides,
});

const installLocalStorageMock = () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => localStorageState.store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        localStorageState.store.set(key, value);
      },
      removeItem: (key: string) => {
        localStorageState.store.delete(key);
      },
      clear: () => {
        localStorageState.store.clear();
      },
      key: (index: number) => Array.from(localStorageState.store.keys())[index] ?? null,
      get length() {
        return localStorageState.store.size;
      },
    } as Storage,
  });
};

describe("useAccessStatus", () => {
  beforeEach(() => {
    installLocalStorageMock();
    localStorageState.store.clear();
    mocks.profileLoading = false;
    mocks.accessLoading = false;
    mocks.accessError = null;
    mocks.accessState = {
      has_access: false,
      access_source: "none",
      trial_ends_at: null,
      subscribed: false,
    };
    mocks.profile = createProfile();
  });

  it("fails closed while profile or entitlement state is loading", () => {
    mocks.profileLoading = true;
    mocks.accessLoading = true;

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.loading).toBe(true);
    expect(result.current.hasAccess).toBe(false);
  });

  it("does not grant an implicit entitlement when the authenticated profile is missing", () => {
    mocks.profile = null;

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("none");
    expect(result.current.error).toBe(true);
  });

  it("shows checkout for completed tutorials even without legacy closeout markers", () => {
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: { completed: true },
      },
    });

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("pre_trial_signup");
  });

  it("does not sell a subscription when access verification failed", () => {
    mocks.profile = createProfile({ onboarding_data: { guided_tutorial: {
      completed: true, milestonesCompleted: ["mentor_closeout_message"],
    } } });
    mocks.accessError = new Error("Network unavailable");
    const { result } = renderHook(() => useAccessStatus());
    expect(result.current.hasAccess).toBe(false);
    expect(result.current.error).toBe(true);
    expect(result.current.gateReason).toBe("none");
  });

  it("honors verified subscription access even if the profile is temporarily missing", () => {
    mocks.profile = null;
    mocks.accessState = { has_access: true, access_source: "subscription", subscribed: true, trial_ends_at: null };
    const { result } = renderHook(() => useAccessStatus());
    expect(result.current.hasAccess).toBe(true);
  });

  it("does not offer a new trial to an expired trial after tutorial closeout", () => {
    mocks.profile = createProfile({ onboarding_data: { guided_tutorial: {
      completed: true, milestonesCompleted: ["mentor_closeout_message"],
    } } });
    mocks.accessState.trial_ends_at = "2020-01-01T00:00:00Z";
    const { result } = renderHook(() => useAccessStatus());
    expect(result.current.gateReason).toBe("trial_expired");
  });

  it("returns pre-trial signup gate after final tutorial closeout when trial has not started", () => {
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: {
          completed: true,
          milestonesCompleted: ["mentor_closeout_message"],
        },
      },
    });

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("pre_trial_signup");
  });

  it("allows access during active trial", () => {
    mocks.accessState = {
      has_access: true,
      access_source: "trial",
      trial_ends_at: "2026-03-01T00:00:00.000Z",
      subscribed: false,
    };

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(true);
    expect(result.current.isInTrial).toBe(true);
    expect(result.current.gateReason).toBe("none");
  });

  it("blocks access when trial is expired and user is not subscribed", () => {
    mocks.accessState = {
      has_access: false,
      access_source: "none",
      trial_ends_at: "2026-01-08T00:00:00.000Z",
      subscribed: false,
    };

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.trialExpired).toBe(true);
    expect(result.current.gateReason).toBe("trial_expired");
  });

  it("keeps access when user is subscribed regardless of trial state", () => {
    mocks.accessState = {
      has_access: true,
      access_source: "subscription",
      trial_ends_at: null,
      subscribed: true,
    };
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: {
          completed: true,
          milestonesCompleted: ["mentor_closeout_message"],
        },
      },
    });

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(true);
    expect(result.current.accessSource).toBe("subscription");
    expect(result.current.gateReason).toBe("none");
  });

  it("keeps an active trial accessible after final tutorial closeout", () => {
    mocks.accessState = {
      has_access: true,
      access_source: "trial",
      trial_ends_at: "2026-03-01T00:00:00.000Z",
      subscribed: false,
    };
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: {
          completed: true,
          milestonesCompleted: ["mentor_closeout_message"],
        },
      },
    });

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(true);
    expect(result.current.isInTrial).toBe(true);
    expect(result.current.accessSource).toBe("trial");
    expect(result.current.gateReason).toBe("none");
  });

  it("shows pre-trial signup gate from local final closeout completion before profile refresh", () => {
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: { completed: false },
      },
    });
    globalThis.localStorage?.setItem?.(
      "guided_tutorial_progress_user-1",
      JSON.stringify({ completed: true, completedSteps: ["mentor_closeout"] })
    );

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("pre_trial_signup");
  });

  it("shows checkout from local completion before the profile catches up", () => {
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: { completed: false },
      },
    });
    globalThis.localStorage?.setItem?.(
      "guided_tutorial_progress_user-1",
      JSON.stringify({ completed: true })
    );

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("pre_trial_signup");
  });

  it("shows checkout when the user skips the tutorial", () => {
    mocks.profile = createProfile({
      onboarding_data: {
        guided_tutorial: { completed: false, dismissed: true },
      },
    });

    const { result } = renderHook(() => useAccessStatus());

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("pre_trial_signup");
  });

  it("limits free preview to an active tutorial without calling it an entitlement", () => {
    mocks.profile = createProfile({ onboarding_completed: true, onboarding_data: {
      walkthrough_completed: true,
      guided_tutorial: { version: 2, eligible: true, completed: false },
    } });
    const { result } = renderHook(() => useAccessStatus());
    expect(result.current.hasAccess).toBe(true);
    expect(result.current.hasEntitlement).toBe(false);
    act(() => {
      localStorage.setItem("guided_tutorial_progress_user-1", JSON.stringify({ dismissed: true }));
      window.dispatchEvent(new Event(GUIDED_TUTORIAL_PROGRESS_CHANGED_EVENT));
    });
    expect(result.current.hasAccess).toBe(false);
    expect(result.current.gateReason).toBe("pre_trial_signup");
  });

  it.each([null, { eligible: false }, { version: 1, eligible: true }])(
    "does not grant indefinite access to an established account with inactive tutorial progress: %j", (guided_tutorial) => {
      mocks.profile = createProfile({ onboarding_completed: true, onboarding_data: {
        walkthrough_completed: true, guided_tutorial,
      } });
      const { result } = renderHook(() => useAccessStatus());
      expect(result.current.hasAccess).toBe(false);
      expect(result.current.hasEntitlement).toBe(false);
    },
  );
  it("opens completed onboarding with a server manual entitlement", () => {
    mocks.profile = createProfile({ onboarding_completed: true,
      onboarding_data: { walkthrough_completed: true, guided_tutorial: { completed: true } } });
    mocks.accessState = { has_access: true, access_source: "manual", subscribed: true, trial_ends_at: null };
    const { result } = renderHook(() => useAccessStatus());
    expect(result.current.hasAccess).toBe(true);
    expect(result.current.hasEntitlement).toBe(true);
    expect(result.current.accessSource).toBe("manual");
    expect(result.current.gateReason).toBe("none");
  });

});
