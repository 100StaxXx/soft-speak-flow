import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bookmark,
  Check,
  History,
  Play,
  Settings2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { Companion } from "@/hooks/useCompanion";
import { Dialog } from "@/components/ui/dialog";
import { CelebrationDialogContent } from "./CelebrationDialogContent";
import { DailyCelebrationPlayer } from "./DailyCelebrationPlayer";
import { CelebrationSettings } from "./CelebrationSettings";
import {
  type CelebrationFeedback,
  celebrationPreferences,
  type DailyCelebration,
  getCelebrationFeedback,
  loadDailyCelebration,
  recentDailyCelebrations,
  recordCelebrationFeedback,
  refreshDailyCelebration,
  updateCelebrationPreferences,
} from "@/services/companionDailyCelebration";
import {
  type CelebrationPreference,
  celebrationTitle,
  DEFAULT_CELEBRATION_PREFERENCES,
} from "@/shared/dailyCelebration";
export { DailyCelebrationPlayer } from "./DailyCelebrationPlayer";

const EMPTY_FEEDBACK: CelebrationFeedback = {
  rating: 0,
  saved: false,
  watched: false,
  replayed: false,
};
const iconButton = "celebration-icon";

export function DailyCelebrationCard(
  { companion, isActive }: { companion: Companion | null; isActive: boolean },
) {
  const { user } = useAuth();
  const client = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [, updateClock] = useState(0);
  const [open, setOpen] = useState(false),
    [page, setPage] = useState<"player" | "menu" | "history" | "settings">(
      "player",
    );
  const [selected, setSelected] = useState<DailyCelebration | null>(null),
    [savedOnly, setSavedOnly] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [playKey, setPlayKey] = useState(0);
  const played = useRef(new Set<string>());
  const identity = [
    user?.id,
    companion?.id,
    companion?.current_stage,
    companion?.current_image_url,
  ].join(":");
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const enabled = isActive &&
    Boolean(user?.id && companion && companion.current_stage >= 1);
  const linkedId = new URLSearchParams(location.search).get("celebration");
  const openedLink = useRef("");
  const linked = useQuery({
    queryKey: ["linked-celebration", user?.id, linkedId],
    enabled: enabled && Boolean(linkedId && /^[a-f0-9-]{36}$/i.test(linkedId)),
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => loadDailyCelebration(linkedId!, user!.id, signal),
  });
  const today = useQuery({
    queryKey: ["companion-daily-celebration", identity],
    enabled,
    queryFn: ({ signal }) =>
      refreshDailyCelebration(
        companion!.id,
        AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      ),
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: true,
    // The entry point is hidden while queued, so refresh without opening a dialog.
    // React Query pauses this interval when the app is backgrounded.
    refetchInterval: (query) =>
      query.state.data?.status === "queued"
        ? (Date.now() - Date.parse(query.state.data.snapshot_at ?? "") < 180_000
          ? 15_000
          : 60_000)
        : false,
  });
  const preferences = useQuery({
    queryKey: ["celebration-preferences", user?.id],
    enabled: enabled && Boolean(today.data),
    queryFn: () => celebrationPreferences(user!.id),
    staleTime: 60_000,
    retry: false,
  });
  const history = useQuery({
    queryKey: ["companion-daily-celebration-history", user?.id, savedOnly],
    enabled: enabled && open && page === "history",
    queryFn: ({ signal }) =>
      recentDailyCelebrations(user!.id, signal, savedOnly),
    staleTime: 30_000,
    retry: false,
  });
  const recap = selected ?? today.data;
  const pref = preferences.data ?? DEFAULT_CELEBRATION_PREFERENCES;
  const todayReady = today.data?.status === "ready" &&
    Date.parse(today.data.day_end) > Date.now();
  const feedback = useQuery({
    queryKey: ["celebration-feedback", user?.id, recap?.id],
    enabled: enabled && open && recap?.status === "ready",
    queryFn: () => getCelebrationFeedback(recap!.id),
    staleTime: 30_000,
    retry: false,
  });
  const reaction = feedback.data ?? EMPTY_FEEDBACK;
  useEffect(() => {
    setOpen(false);
    setSelected(null);
    setPage("player");
    setError("");
    setNotice("");
    setBusy(false);
    played.current.clear();
    openedLink.current = "";
  }, [identity, isActive]);
  useEffect(() => {
    if (enabled && linked.data && openedLink.current !== linked.data.id) {
      openedLink.current = linked.data.id;
      setSelected(linked.data);
      setPage("player");
      setOpen(true);
    }
  }, [enabled, linked.data]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!enabled || params.get("celebration") !== "menu") return;
    setSelected(null);
    setPage("menu");
    setOpen(true);
    params.delete("celebration");
    navigate({ pathname: location.pathname, search: params.toString() }, {
      replace: true,
    });
  }, [enabled, location.pathname, location.search, navigate]);
  useEffect(() => {
    if (
      !enabled || today.data?.status !== "draft" || !preferences.data?.enabled
    ) return;
    // The server supplies the timezone/DST-aware due instant. No all-day polling.
    const delay = Date.parse(preferences.data.next_due_at ?? "") - Date.now();
    if (!Number.isFinite(delay) || delay > 2_147_000_000) return;
    const timer = setTimeout(() => {
      void today.refetch().then(() => preferences.refetch());
    }, Math.max(0, delay) + 1000);
    return () => clearTimeout(timer);
  }, [
    enabled,
    today.data?.status,
    preferences.data?.enabled,
    preferences.data?.next_due_at,
    today.refetch,
    preferences.refetch,
  ]);
  useEffect(() => {
    if (!enabled || !today.data?.day_end) return;
    const delay = Date.parse(today.data.day_end) - Date.now();
    if (delay < 0 || delay > 2_147_000_000) return;
    const timer = setTimeout(() => {
      updateClock((value) => value + 1);
      setSelected(null);
      void today.refetch().then(() => preferences.refetch());
    }, delay + 1000);
    return () => clearTimeout(timer);
  }, [enabled, today.data?.day_end, today.refetch, preferences.refetch]);
  const sendFeedback = async (
    action: "rating" | "save" | "unsave" | "watched" | "replayed",
    rating = 0,
  ) => {
    if (!recap || recap.status !== "ready") return;
    const startIdentity = identity;
    const id = recap.id;
    try {
      const updated = await recordCelebrationFeedback(id, action, rating);
      if (identityRef.current !== startIdentity) return;
      client.setQueryData(["celebration-feedback", user?.id, id], updated);
      if (action === "save" || action === "unsave") {
        void client.invalidateQueries({
          queryKey: ["companion-daily-celebration-history", user?.id],
        });
      }
    } catch {
      if (
        identityRef.current === startIdentity && action !== "watched" &&
        action !== "replayed"
      ) setError("Couldn’t save that yet. Please try again when connected.");
    }
  };
  const changeSettings = async (
    patch: Partial<CelebrationPreference>,
    reset = false,
  ) => {
    const startIdentity = identity;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (patch.notifications && user?.id) {
        const { initializeNativePush } = await import(
          "@/utils/nativePushNotifications"
        );
        await initializeNativePush(user.id);
      }
      const updated = await updateCelebrationPreferences(patch, reset);
      if (identityRef.current !== startIdentity) return;
      client.setQueryData(["celebration-preferences", user?.id], updated);
      if (reset) {
        setNotice(
          "Learned preferences reset. Your saved moments are still here.",
        );
      }
    } catch {
      if (identityRef.current === startIdentity) {
        setError("Couldn’t save your settings. Please try again.");
      }
    } finally {
      if (identityRef.current === startIdentity) setBusy(false);
    }
  };
  const watch = (value: DailyCelebration) => {
    setSelected(value);
    setPage("player");
    setPlayKey((key) => key + 1);
  };
  if (!user || !companion || companion.current_stage < 1) return null;
  return (
    <>
      {todayReady && (
        <div
          className="flex justify-center py-1"
          aria-label="Today's celebration"
        >
          <button
            type="button"
            disabled={!enabled}
            onClick={() => {
              setSelected(null);
              setPage("player");
              setOpen(true);
              setError("");
              if (today.isError) {
                void today.refetch();
              }
            }}
            className="group relative inline-flex min-h-11 items-center gap-2.5 overflow-hidden rounded-full border border-amber-100/35 bg-gradient-to-r from-amber-200/15 via-yellow-100/10 to-teal-100/15 px-6 py-2.5 text-sm font-medium text-amber-50 shadow-[0_0_24px_rgba(255,214,102,0.10)] backdrop-blur-md transition hover:border-amber-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-40"
          >
            <Sparkles
              className="h-4 w-4 text-amber-200"
              aria-hidden="true"
            />Celebrate today
            {today.data?.status === "ready" && (
              <span
                aria-label="Ready"
                className="h-1.5 w-1.5 rounded-full bg-amber-200"
              />
            )}
          </button>
        </div>
      )}
      <Dialog open={open && isActive} onOpenChange={setOpen}>
        <CelebrationDialogContent
          page={page}
          title={recap ? celebrationTitle(recap) : "Our little moment"}
          optionsLabel={page === "player"
            ? "Celebration options"
            : page === "menu" && recap?.status === "ready"
            ? "Back to celebration"
            : page === "menu"
            ? "Close evening moments"
            : "Back to evening options"}
          onOptions={() => {
            if (page === "menu" && recap?.status !== "ready") {
              setOpen(false);
            } else setPage(page === "menu" ? "player" : "menu");
            setError("");
          }}
        >
          {page === "menu" && (
            <div className="space-y-2">
              <button
                className="flex min-h-12 w-full items-center gap-3 rounded-xl p-3 hover:bg-white/10"
                disabled={recap?.status !== "ready"}
                onClick={() => {
                  setPlayKey((key) => key + 1);
                  setPage("player");
                }}
                aria-label="Replay moment"
              >
                <Play className="h-4 w-4" />Replay moment
              </button>
              <button
                className="flex min-h-12 w-full items-center gap-3 rounded-xl p-3 hover:bg-white/10"
                disabled={busy || !preferences.data}
                onClick={() => void changeSettings({ sound: !pref.sound })}
              >
                {pref.sound
                  ? <Volume2 className="h-4 w-4" />
                  : <VolumeX className="h-4 w-4" />}
                {pref.sound ? "Mute music" : "Play quiet music"}
              </button>
              <button
                className="flex min-h-12 w-full items-center gap-3 rounded-xl p-3 hover:bg-white/10"
                onClick={() => {
                  setSavedOnly(false);
                  setPage("history");
                }}
              >
                <History className="h-4 w-4" />Recent moments
              </button>
              <button
                className="flex min-h-12 w-full items-center gap-3 rounded-xl p-3 hover:bg-white/10"
                onClick={() => {
                  setSavedOnly(true);
                  setPage("history");
                }}
              >
                <Bookmark className="h-4 w-4" />Saved moments
              </button>
              <button
                className="flex min-h-12 w-full items-center gap-3 rounded-xl p-3 hover:bg-white/10"
                onClick={() => setPage("settings")}
              >
                <Settings2 className="h-4 w-4" />Evening settings
              </button>
            </div>
          )}
          {page === "settings" && (preferences.isError
            ? (
              <button
                className="min-h-11 underline"
                onClick={() => void preferences.refetch()}
              >
                Couldn’t load settings. Try again
              </button>
            )
            : !preferences.data
            ? <p role="status">Loading your preferences…</p>
            : (
              <CelebrationSettings
                value={pref}
                busy={busy}
                onChange={changeSettings}
                onReset={() => void changeSettings({}, true)}
              />
            ))}
          {page === "history" && (
            <div className="space-y-2">
              {history.isError
                ? (
                  <button
                    className="min-h-11 underline"
                    onClick={() => void history.refetch()}
                  >
                    Couldn’t load your moments. Try again
                  </button>
                )
                : history.isPending
                ? <p role="status">Opening your collection…</p>
                : !history.data?.length
                ? (
                  <p className="py-6 text-center text-sm text-white/60">
                    {savedOnly
                      ? "Your saved moments will live here."
                      : "Your evening moments will gather here."}
                  </p>
                )
                : history.data.map((value) => (
                  <button
                    key={value.id}
                    onClick={() => watch(value)}
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-white/10 px-4 text-left text-sm hover:bg-white/5"
                  >
                    <span>{value.effective_day}</span>
                    <Play className="h-4 w-4 text-amber-200" />
                  </button>
                ))}
            </div>
          )}
          {page === "player" && (recap?.status === "ready"
            ? (
              <>
                <DailyCelebrationPlayer
                  key={[recap.id, recap.status, playKey].join(":")}
                  recap={recap}
                  sound={pref.sound}
                  onWatched={() => {
                    void sendFeedback(
                      played.current.has(recap.id) ? "replayed" : "watched",
                    );
                    played.current.add(recap.id);
                  }}
                />
                <div className="flex items-center justify-between gap-1 border-t border-amber-100/10 pt-2">
                  <div className="flex items-center">
                    <button
                      className={iconButton}
                      disabled={recap.status !== "ready"}
                      aria-label="Like this moment"
                      aria-pressed={reaction.rating === 1}
                      onClick={() =>
                        void sendFeedback(
                          "rating",
                          reaction.rating === 1 ? 0 : 1,
                        )}
                    >
                      <ThumbsUp
                        className={"h-4 w-4 " + (reaction.rating === 1
                          ? "fill-amber-200/25 text-amber-200"
                          : "")}
                      />
                    </button>
                    <button
                      className={iconButton}
                      disabled={recap.status !== "ready"}
                      aria-label="Not for me"
                      aria-pressed={reaction.rating === -1}
                      onClick={() =>
                        void sendFeedback(
                          "rating",
                          reaction.rating === -1 ? 0 : -1,
                        )}
                    >
                      <ThumbsDown
                        className={"h-4 w-4 " + (reaction.rating === -1
                          ? "fill-white/25 text-white"
                          : "")}
                      />
                    </button>
                    <button
                      className={iconButton}
                      disabled={recap.status !== "ready"}
                      aria-label={reaction.saved
                        ? "Unsave moment"
                        : "Save moment"}
                      aria-pressed={reaction.saved}
                      onClick={() =>
                        void sendFeedback(reaction.saved ? "unsave" : "save")}
                    >
                      <Bookmark
                        className={"h-4 w-4 " + (reaction.saved
                          ? "fill-amber-200/30 text-amber-200"
                          : "")}
                      />
                    </button>
                  </div>
                  <button
                    onClick={() => setOpen(false)}
                    className="celebration-done inline-flex min-h-11 items-center gap-1 rounded-full px-5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                  >
                    <Check className="h-4 w-4" />Done
                  </button>
                </div>
              </>
            )
            : (
              <div className="py-8 text-center text-sm">
                {today.isError
                  ? (
                    <>
                      <p>Couldn’t sync your moment. Your progress is safe.</p>
                      <button
                        className="mt-3 min-h-11 underline"
                        onClick={() => void today.refetch()}
                      >
                        Try again
                      </button>
                    </>
                  )
                  : (
                    <p>Your evening moment will appear here when it’s ready.</p>
                  )}
              </div>
            ))}
          {error && (
            <p role="alert" className="text-center text-xs text-rose-200">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-center text-xs text-amber-100">
              {notice}
            </p>
          )}
        </CelebrationDialogContent>
      </Dialog>
    </>
  );
}
