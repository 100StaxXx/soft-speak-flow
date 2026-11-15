import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.restoreAllMocks());

const mocks = vi.hoisted(() => {
  const fromMock = vi.fn();

  return {
    fromMock,
    persistCompletion: vi.fn(),
    isMacSession: vi.fn(),
    insertPayload: null as Record<string, unknown> | null,
    recentEncounterRows: [] as Array<Record<string, unknown>>,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.fromMock,
  },
}));

vi.mock('@/services/encounterCompletion', () => ({ persistEncounterCompletion: mocks.persistCompletion }));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({
    companion: { id: "companion-1" },
  }),
}));

vi.mock("@/hooks/useXPRewards", () => ({
  useXPRewards: () => ({
    awardCustomXP: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/hooks/useAchievements", () => ({
  useAchievements: () => ({
    checkAdversaryDefeatAchievements: vi.fn().mockResolvedValue({
      shouldRollLoot: false,
      lootTier: null,
    }),
  }),
}));

vi.mock("@/hooks/useLivingCompanion", () => ({
  useLivingCompanionSafe: () => ({
    triggerResistVictory: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/utils/platformTargets", () => ({
  isMacSession: mocks.isMacSession,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import * as adversaryGeneratorModule from "@/utils/adversaryGenerator";
import { useAstralEncounters } from "@/hooks/useAstralEncounters";
import { generateAdversary } from "@/utils/adversaryGenerator";
import { RESIST_RANDOM_MINIGAME_POOL, type Adversary } from "@/types/astralEncounters";
import { toast } from "sonner";

const COMMON_DISTRACTION_POOL = [
  "Riftling Wisp",
  "Riftling Shade",
  "Riftling Specter",
  "Riftling Phantom",
  "Scatter Wisp",
  "Scatter Shade",
  "Scatter Specter",
  "Scatter Phantom",
  "Flickering Wisp",
  "Flickering Shade",
  "Flickering Specter",
  "Flickering Phantom",
  "Wandering Wisp",
  "Wandering Shade",
  "Wandering Specter",
  "Wandering Phantom",
];

const createEncounterRow = (id: string, name: string, miniGameType = "tap_sequence") => ({
  id,
  user_id: "user-1",
  companion_id: "companion-1",
  adversary_name: name,
  adversary_theme: "distraction",
  adversary_tier: "common",
  adversary_lore: "Stored lore",
  mini_game_type: miniGameType,
  trigger_type: "quest_milestone",
  trigger_source_id: null,
  result: null,
  accuracy_score: null,
  xp_earned: 0,
  essence_earned: null,
  stat_boost_type: null,
  stat_boost_amount: 0,
  phases_completed: 0,
  total_phases: 1,
  started_at: new Date().toISOString(),
  completed_at: null,
  retry_available_at: null,
  created_at: new Date().toISOString(),
});

const getSelectResultForTable = (table: string) => {
  if (table === "astral_encounters") {
    return { data: mocks.recentEncounterRows, error: null };
  }

  return { data: [], error: null };
};

const createFromBuilder = (table: string) => {
  const builder: Record<string, unknown> = {};

  const returnBuilder = () => builder;
  const resolveSelect = () => getSelectResultForTable(table);

  builder.select = vi.fn(returnBuilder);
  builder.eq = vi.fn(returnBuilder);
  builder.is = vi.fn(returnBuilder);
  builder.in = vi.fn(returnBuilder);
  builder.order = vi.fn(returnBuilder);
  builder.limit = vi.fn(async () => resolveSelect());
  builder.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
  builder.update = vi.fn(returnBuilder);
  builder.delete = vi.fn(returnBuilder);
  builder.insert = vi.fn((payload: Record<string, unknown>) => {
    mocks.insertPayload = payload;
    return builder;
  });
  builder.single = vi.fn(async () => {
    if (table === "astral_encounters") {
      const adversaryName = typeof mocks.insertPayload?.adversary_name === "string"
        ? mocks.insertPayload.adversary_name
        : "Spawned Enemy";

      return {
        data: {
          ...createEncounterRow("enc-new", adversaryName),
          ...mocks.insertPayload,
        },
        error: null,
      };
    }

    return { data: null, error: null };
  });

  // Support `await supabase.from(...).select(...).eq(...).order(...)` chains.
  builder.then = (resolve: (value: { data: unknown; error: unknown }) => unknown) =>
    resolve(resolveSelect());

  return builder;
};

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

const withMockedRandom = async (value: number, run: () => void | Promise<void>) => {
  const randomSpy = vi.spyOn(Math, "random").mockReturnValue(value);
  try {
    await run();
  } finally {
    randomSpy.mockRestore();
  }
};

describe("generateAdversary reusable roster", () => {
  it("returns valid adversaries across tier paths", async () => {
    await withMockedRandom(0, () => {
      const common = generateAdversary("quest_milestone");
      const uncommon = generateAdversary("epic_checkpoint", 40);
      const rare = generateAdversary("epic_checkpoint", 50);
      const epic = generateAdversary("epic_checkpoint", 75);
      const legendary = generateAdversary("epic_checkpoint", 100);

      expect(common.tier).toBe("common");
      expect(uncommon.tier).toBe("uncommon");
      expect(rare.tier).toBe("rare");
      expect(epic.tier).toBe("epic");
      expect(legendary.tier).toBe("legendary");

      [common, uncommon, rare, epic, legendary].forEach((adversary) => {
        expect(adversary.name.length).toBeGreaterThan(0);
        expect(adversary.lore.length).toBeGreaterThan(0);
      });
    });
  });

  it("honors avoidNames when alternate names exist", async () => {
    await withMockedRandom(0, () => {
      const adversary = generateAdversary(
        "urge_resist",
        undefined,
        "distraction",
        undefined,
        { avoidNames: ["Riftling Wisp"] },
      );

      expect(adversary.theme).toBe("distraction");
      expect(adversary.name).not.toBe("Riftling Wisp");
      expect(COMMON_DISTRACTION_POOL).toContain(adversary.name);
    });
  });

  it("falls back safely when all candidates are excluded", async () => {
    await withMockedRandom(0, () => {
      const adversary = generateAdversary(
        "urge_resist",
        undefined,
        "distraction",
        undefined,
        { avoidNames: COMMON_DISTRACTION_POOL },
      );

      expect(adversary.theme).toBe("distraction");
      expect(COMMON_DISTRACTION_POOL).toContain(adversary.name);
      expect(adversary.lore.length).toBeGreaterThan(0);
    });
  });

  it("uses only the resist random mini-game pool for urge_resist encounters", async () => {
    await withMockedRandom(0, () => {
      const adversary = generateAdversary("urge_resist", undefined, "distraction");

      expect(RESIST_RANDOM_MINIGAME_POOL).toContain(adversary.miniGameType);
    });
  });

  it("avoids the last two mini-games for urge_resist when alternatives exist", async () => {
    await withMockedRandom(0, () => {
      const adversary = generateAdversary(
        "urge_resist",
        undefined,
        "distraction",
        undefined,
        { recentMiniGames: ["energy_beam", "tap_sequence"] },
      );

      expect(adversary.miniGameType).toBe("word_rush");
      expect(adversary.miniGameType).not.toBe("energy_beam");
      expect(adversary.miniGameType).not.toBe("tap_sequence");
    });
  });

  it("falls back to full resist mini-game pool when recent history excludes all options", async () => {
    await withMockedRandom(0, () => {
      const adversary = generateAdversary(
        "urge_resist",
        undefined,
        "distraction",
        undefined,
        { recentMiniGames: [...RESIST_RANDOM_MINIGAME_POOL] },
      );

      expect(adversary.miniGameType).toBe(RESIST_RANDOM_MINIGAME_POOL[0]);
      expect(RESIST_RANDOM_MINIGAME_POOL).toContain(adversary.miniGameType);
    });
  });
});

it('selects all eleven games across 8000 new Resist sessions without repeating the last two', () => {
  let seed=0x12345678;
  const random=vi.spyOn(Math,'random').mockImplementation(() => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; });
  const seen=new Map<string,number>(); let recent: typeof RESIST_RANDOM_MINIGAME_POOL[number][]=[];
  try {
    for (let i=0;i<8000;i++) {
      const game=generateAdversary('urge_resist',undefined,'distraction',undefined,{recentMiniGames:recent}).miniGameType;
      expect(recent).not.toContain(game); expect(RESIST_RANDOM_MINIGAME_POOL).toContain(game);
      seen.set(game,(seen.get(game)??0)+1); recent=[game,...recent].slice(0,2);
    }
    expect(seen.size).toBe(RESIST_RANDOM_MINIGAME_POOL.length); for (const count of seen.values()) expect(count).toBeGreaterThan(500);
  } finally { random.mockRestore(); }
});

describe("useAstralEncounters roster integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.persistCompletion.mockReset();
    mocks.isMacSession.mockReset();
    mocks.isMacSession.mockReturnValue(false);
    mocks.insertPayload = null;
    mocks.recentEncounterRows = [
      createEncounterRow("enc-1", "Enemy 1", "orb_match"),
      createEncounterRow("enc-2", "Enemy 2", "energy_beam"),
      createEncounterRow("enc-3", "Enemy 3", "invalid_mini_game"),
      ...Array.from({ length: 9 }, (_, index) =>
        createEncounterRow(`enc-${index + 4}`, `Enemy ${index + 4}`),
      ),
    ];
    mocks.fromMock.mockImplementation((table: string) => createFromBuilder(table));
  });

  it("passes recent 10 adversary names into generateAdversary options", async () => {
    const generatedAdversary: Adversary = {
      name: "Reusable Wisp",
      theme: "distraction",
      tier: "common",
      lore: "Reusable lore",
      miniGameType: "tap_sequence",
      phases: 1,
      essenceName: "Focus Essence",
      essenceDescription: "Reusable essence description",
      statType: "mind",
      statBoost: 1,
    };

    const generateAdversarySpy = vi
      .spyOn(adversaryGeneratorModule, "generateAdversary")
      .mockReturnValue(generatedAdversary);

    const { result } = renderHook(() => useAstralEncounters(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.encounters?.length).toBe(12);
    });

    await act(async () => {
      await result.current.startEncounterAsync({
        triggerType: "quest_milestone",
      });
    });

    expect(generateAdversarySpy).toHaveBeenCalledTimes(1);
    expect(generateAdversarySpy.mock.calls[0][4]).toEqual({
      avoidNames: [
        "Enemy 1",
        "Enemy 2",
        "Enemy 3",
        "Enemy 4",
        "Enemy 5",
        "Enemy 6",
        "Enemy 7",
        "Enemy 8",
        "Enemy 9",
        "Enemy 10",
      ],
      recentMiniGames: ["orb_match", "energy_beam"],
      recentThemes: Array(12).fill("distraction"),
    });

    expect(mocks.insertPayload).toMatchObject({
      adversary_name: generatedAdversary.name,
      adversary_theme: generatedAdversary.theme,
      adversary_tier: generatedAdversary.tier,
      adversary_lore: generatedAdversary.lore,
      mini_game_type: generatedAdversary.miniGameType,
    });
  });

  it("returns unsupported_platform on Mac sessions without querying pending encounters", async () => {
    mocks.isMacSession.mockReturnValue(true);

    const { result } = renderHook(() => useAstralEncounters(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mocks.fromMock).toHaveBeenCalledTimes(3);
    });

    const fromCallCountBefore = mocks.fromMock.mock.calls.length;

    let triggerResult;

    await act(async () => {
      triggerResult = await result.current.checkEncounterTrigger("quest_milestone");
    });

    expect(triggerResult).toEqual({
      ok: false,
      started: false,
      resumed: false,
      reason: "unsupported_platform",
    });
    expect(mocks.fromMock).toHaveBeenCalledTimes(fromCallCountBefore);
    expect(mocks.insertPayload).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("blocks raw encounter starts on Mac sessions", async () => {
    mocks.isMacSession.mockReturnValue(true);

    const { result } = renderHook(() => useAstralEncounters(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mocks.fromMock).toHaveBeenCalledTimes(3);
    });

    const fromCallCountBefore = mocks.fromMock.mock.calls.length;
    let thrownError: unknown = null;

    await act(async () => {
      try {
        await result.current.startEncounterAsync({
          triggerType: "quest_milestone",
        });
      } catch (error) {
        thrownError = error;
      }
    });

    expect(thrownError).toMatchObject({ code: "unsupported_platform" });
    expect(mocks.fromMock).toHaveBeenCalledTimes(fromCallCountBefore);
    expect(mocks.insertPayload).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });
  it('resumes the same habit without drawing another game', async () => {
    mocks.recentEncounterRows=[{...createEncounterRow('pending','Saved enemy','orb_match'),trigger_type:'urge_resist',trigger_source_id:'habit-1'}];
    const {result}=renderHook(()=>useAstralEncounters(),{wrapper:createWrapper()});
    let outcome;
    await act(async()=>{outcome=await result.current.checkEncounterTrigger('urge_resist','habit-1');});
    expect(outcome).toMatchObject({ok:true,resumed:true,started:false});
    expect(mocks.insertPayload).toBeNull(); expect(result.current.activeEncounter?.adversary.miniGameType).toBe('orb_match');
  });
  it('never attributes another habit’s pending session to the newly tapped habit', async () => {
    mocks.recentEncounterRows=[{...createEncounterRow('pending','Saved enemy','orb_match'),trigger_type:'urge_resist',trigger_source_id:'habit-1'}];
    const {result}=renderHook(()=>useAstralEncounters(),{wrapper:createWrapper()});
    let outcome;
    await act(async()=>{outcome=await result.current.checkEncounterTrigger('urge_resist','habit-2');});
    expect(outcome).toMatchObject({ok:false,reason:'different_pending'}); expect(mocks.insertPayload).toBeNull();
    await act(async()=>{outcome=await result.current.checkEncounterTrigger('urge_resist','habit-2',undefined,'anxiety',undefined,{replacePending:true});});
    expect(outcome).toMatchObject({ok:true,started:true,resumed:false});
    expect(mocks.insertPayload).toMatchObject({trigger_source_id:'habit-2',trigger_type:'urge_resist'});
  });

  it('does not abandon an unsaved result when another habit is selected', async () => {
    localStorage.setItem('cosmiq:encounter-results:user-1',JSON.stringify([{encounterId:'pending',accuracy:90,phasesCompleted:1,usedTiltControls:false,resisted:true}]));
    mocks.persistCompletion.mockRejectedValue(new Error('offline'));
    const {result}=renderHook(()=>useAstralEncounters(),{wrapper:createWrapper()});
    let outcome;
    await act(async()=>{outcome=await result.current.checkEncounterTrigger('urge_resist','habit-2',undefined,'anxiety',undefined,{replacePending:true});});
    expect(outcome).toMatchObject({ok:false,reason:'save_pending'}); expect(mocks.insertPayload).toBeNull();
    expect(localStorage.getItem('cosmiq:encounter-results:user-1')).toContain('pending');
    localStorage.clear();
  });

});

it('rotates all eleven challenger themes independently of the bad habit category', () => {
  const recent: string[] = [];
  const names: string[] = [];
  for (let n=0; n<44; n++) {
    const adversary = generateAdversary('urge_resist', undefined, 'distraction', undefined, {recentThemes: recent.slice(0,10), avoidNames: names.slice(0,10)});
    expect(recent.slice(0,10)).not.toContain(adversary.theme);
    expect(names.slice(0,10)).not.toContain(adversary.name);
    recent.unshift(adversary.theme); names.unshift(adversary.name);
  }
  expect(new Set(recent.slice(0,11)).size).toBe(11);
});
