import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const fromMock = vi.fn();
  const invokeMock = vi.fn();

  return {
    fromMock,
    invokeMock,
    cachedRows: [] as Array<{ image_url: string; variant_index: number }>,
    cacheError: null as { message: string } | null,
    selectResponses: {} as Record<string, Array<{ data: unknown; error: { message: string; code?: string } | null }>>,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.fromMock,
    functions: {
      invoke: mocks.invokeMock,
    },
  },
}));

import { useAdversaryImage } from "./useAdversaryImage";

const createAdversaryImagesBuilder = () => {
  const builder: Record<string, unknown> = {};
  const returnBuilder = () => builder;
  let selectedColumns = "";
  const filters: Record<string, unknown> = {};

  const execute = () => {
    const queued = mocks.selectResponses[selectedColumns]?.shift();
    if (queued) {
      return {
        data: queued.data,
        error: queued.error,
      };
    }

    if (selectedColumns === "variant_index") {
      return {
        data: mocks.cachedRows.map((row) => ({ variant_index: row.variant_index })),
        error: mocks.cacheError,
      };
    }

    if (selectedColumns === "image_url, variant_index") {
      const variantFilter = filters.variant_index;
      const row = typeof variantFilter === "number"
        ? mocks.cachedRows.find((candidate) => candidate.variant_index === variantFilter) ?? null
        : mocks.cachedRows[0] ?? null;
      return {
        data: row ? [row] : [],
        error: mocks.cacheError,
      };
    }

    if (selectedColumns === "image_url") {
      const row = mocks.cachedRows[0];
      return {
        data: row ? [{ image_url: row.image_url }] : [],
        error: mocks.cacheError,
      };
    }

    return {
      data: mocks.cachedRows,
      error: mocks.cacheError,
    };
  };

  builder.select = vi.fn((columns: string) => {
    selectedColumns = columns;
    return returnBuilder();
  });
  builder.eq = vi.fn((column: string, value: unknown) => {
    filters[column] = value;
    return returnBuilder();
  });
  builder.order = vi.fn(async () => {
    return execute();
  });

  return builder;
};

const hashString = (value: string) => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash * 31) + value.charCodeAt(index)) >>> 0;
  }
  return hash;
};

const queueSelectResponse = (
  columns: string,
  response: { data: unknown; error: { message: string; code?: string } | null },
) => {
  if (!mocks.selectResponses[columns]) {
    mocks.selectResponses[columns] = [];
  }

  mocks.selectResponses[columns].push(response);
};

describe("useAdversaryImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.cachedRows = [];
    mocks.cacheError = null;
    mocks.selectResponses = {};
    mocks.fromMock.mockImplementation((table: string) => {
      if (table === "adversary_images") {
        return createAdversaryImagesBuilder();
      }
      throw new Error(`Unexpected table: ${table}`);
    });
    mocks.invokeMock.mockResolvedValue({
      data: { imageUrl: "https://example.com/generated.png" },
      error: null,
    });
  });

  it("selects deterministic cached variant by encounter seed and does not top up when full", async () => {
    mocks.cachedRows = [
      { image_url: "https://example.com/v0.png", variant_index: 0 },
      { image_url: "https://example.com/v1.png", variant_index: 1 },
      { image_url: "https://example.com/v2.png", variant_index: 2 },
    ];

    const seed = "encounter-123";
    const expectedIndex = hashString(seed) % mocks.cachedRows.length;
    const expectedUrl = mocks.cachedRows[expectedIndex].image_url;

    const { result, rerender } = renderHook(
      (props: { seed: string }) =>
        useAdversaryImage({
          theme: "distraction",
          tier: "common",
          name: "Frantic Shade",
          selectionSeed: props.seed,
          targetVariants: 3,
        }),
      {
        initialProps: { seed },
      },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.imageUrl).toBe(expectedUrl);
    expect(mocks.invokeMock).not.toHaveBeenCalled();

    rerender({ seed });
    await waitFor(() => {
      expect(result.current.imageUrl).toBe(expectedUrl);
    });
  });

  it("returns fallback immediately on cache miss and starts background top-up", async () => {
    let resolveInvoke: ((value: unknown) => void) | null = null;
    mocks.invokeMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveInvoke = resolve;
        }),
    );

    const { result } = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-a",
        tier: "common",
        name: "Missing Variant",
        selectionSeed: "enc-a",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.imageUrl).toBeNull();
    expect(mocks.invokeMock).toHaveBeenCalledTimes(1);
    expect(mocks.invokeMock).toHaveBeenCalledWith("generate-adversary-image", {
      body: {
        theme: "resist-theme-a",
        tier: "common",
        name: "Missing Variant",
        targetVariants: 3,
        selectionSeed: "enc-a",
      },
    });

    resolveInvoke?.({
      data: { imageUrl: "https://example.com/later.png" },
      error: null,
    });

    await waitFor(() => {
      expect(result.current.imageUrl).toBe("https://example.com/later.png");
    });
  });

  it("falls back to legacy schema query when variant_index column is missing", async () => {
    queueSelectResponse("variant_index", {
      data: null,
      error: {
        code: "42703",
        message: "column adversary_images.variant_index does not exist",
      },
    });
    queueSelectResponse("image_url", {
      data: [{ image_url: "https://example.com/legacy.png" }],
      error: null,
    });

    const { result } = renderHook(() =>
      useAdversaryImage({
        theme: "legacy-theme-a",
        tier: "common",
        name: "Legacy Shade",
        selectionSeed: "legacy-seed",
        targetVariants: 1,
      }),
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.imageUrl).toBe("https://example.com/legacy.png");
    expect(result.current.error).toBeNull();
    expect(mocks.invokeMock).not.toHaveBeenCalled();
  });

  it("dedupes background top-up requests per theme+tier while request is in flight", async () => {
    mocks.cachedRows = [];
    let resolveInvoke: ((value: unknown) => void) | null = null;
    mocks.invokeMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveInvoke = resolve;
        }),
    );

    const first = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-b",
        tier: "uncommon",
        name: "First",
        selectionSeed: "enc-b-1",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(first.result.current.isLoading).toBe(false);
    });
    expect(mocks.invokeMock).toHaveBeenCalledTimes(1);

    const second = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-b",
        tier: "uncommon",
        name: "Second",
        selectionSeed: "enc-b-2",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(second.result.current.isLoading).toBe(false);
    });
    expect(mocks.invokeMock).toHaveBeenCalledTimes(1);

    resolveInvoke?.({
      data: { imageUrl: "https://example.com/later-inflight.png" },
      error: null,
    });

    first.unmount();
    second.unmount();
  });

  it("retries top-up on subsequent mount when successful top-up still leaves cache incomplete", async () => {
    mocks.cachedRows = [];
    mocks.invokeMock.mockResolvedValue({
      data: { imageUrl: "https://example.com/generated-once.png" },
      error: null,
    });

    const first = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-partial",
        tier: "common",
        name: "Partial One",
        selectionSeed: "partial-1",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(first.result.current.isLoading).toBe(false);
    });
    await waitFor(() => {
      expect(mocks.invokeMock).toHaveBeenCalledTimes(1);
    });

    first.unmount();

    const second = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-partial",
        tier: "common",
        name: "Partial Two",
        selectionSeed: "partial-2",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(second.result.current.isLoading).toBe(false);
    });
    await waitFor(() => {
      expect(mocks.invokeMock).toHaveBeenCalledTimes(2);
    });
  });

  it("retries top-up on subsequent mount after a failed top-up attempt", async () => {
    mocks.cachedRows = [];
    mocks.invokeMock
      .mockRejectedValueOnce(new Error("top-up failed"))
      .mockResolvedValueOnce({
        data: { imageUrl: "https://example.com/retry.png" },
        error: null,
      });

    const first = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-retry",
        tier: "common",
        name: "Retry One",
        selectionSeed: "retry-1",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(first.result.current.isLoading).toBe(false);
    });
    await waitFor(() => {
      expect(mocks.invokeMock).toHaveBeenCalledTimes(1);
    });

    first.unmount();

    const second = renderHook(() =>
      useAdversaryImage({
        theme: "resist-theme-retry",
        tier: "common",
        name: "Retry Two",
        selectionSeed: "retry-2",
        targetVariants: 3,
      }),
    );

    await waitFor(() => {
      expect(second.result.current.isLoading).toBe(false);
    });
    await waitFor(() => {
      expect(mocks.invokeMock).toHaveBeenCalledTimes(2);
    });
  });
});
