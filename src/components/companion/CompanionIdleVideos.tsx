import { useCallback, useEffect, useRef, useState } from "react";
import { queryOptions, useQueries, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { getCurrentVisualStageBoundaryLevel } from "@/config/progression";
import { AMBIENT_VIDEO_CATEGORIES, WELLBEING_PROMPT_VERSION, type AmbientVideoCategory } from "@/shared/companionWellbeing";
import { companionVideoQueryKey } from "@/lib/companionVideoQueries";
import { requestWellbeingClip, type WellbeingClip } from "@/services/companionWellbeingVideo";
import { WellbeingVideoPlayer, type CompanionMomentClip, type PlaybackEndReason } from "./WellbeingVideoPlayer";

interface Props { companionId: string; stage: number; sourceImageUrl: string; active: boolean }
export function CompanionIdleVideos(props: Props) {
  const { user } = useAuth();
  const stage = getCurrentVisualStageBoundaryLevel(props.stage);
  return <IdleRotation key={`${user?.id}:${props.companionId}:${stage}:${props.sourceImageUrl}`}
    {...props} stage={stage} userId={user?.id} />;
}

function IdleRotation({ companionId, stage, sourceImageUrl, active, userId }: Props & { userId?: string }) {
  const [pageVisible, setPageVisible] = useState(document.visibilityState !== "hidden");
  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  const canPlay = active && pageVisible;
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [category, setCategory] = useState<AmbientVideoCategory | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [retained, setRetained] = useState<{ key: string; clip: CompanionMomentClip } | null>(null);
  const [decodedKey, setDecodedKey] = useState<string | null>(null);
  const hasPresentedFrame = useRef(false);
  useEffect(() => {
    if (!canPlay) {
      hasPresentedFrame.current = false;
      setRetained(null); setDecodedKey(null); setWaiting(false); setBlocked(false);
    }
  }, [canPlay]);
  const data = useQueries({
    queries: AMBIENT_VIDEO_CATEGORIES.map((category) => queryOptions({
      queryKey: companionVideoQueryKey(userId, companionId, stage, sourceImageUrl, category),
      enabled: Boolean(userId && stage > 0 && sourceImageUrl && canPlay),
      queryFn: async () => {
        const clip = await requestWellbeingClip({ action: "status", companionId, stage, sourceImageUrl, category });
        const prepared = queryClient.getQueryData<WellbeingClip>(
          companionVideoQueryKey(userId, companionId, stage, sourceImageUrl, category),
        );
        // Preparation may finish while this earlier status request is in flight.
        return prepared?.status === "succeeded" && clip.status !== "succeeded" ? prepared : clip;
      },
      // Each ready clip can play immediately; a slow or failed sibling cannot block it.
      // The global preparer seeds this same cache and owns automatic enqueueing.
      staleTime: 20_000, gcTime: 5 * 60_000, retry: false,
      // Status reads are free and idempotent: transient network errors must
      // not strand a new hatch until the user leaves and returns to this tab.
      refetchInterval: (query) => canPlay &&
        !["succeeded", "failed"].includes(query.state.data?.status ?? "") ? 20_000 : false,
      refetchIntervalInBackground: false,
    })),
    combine: (queries) => queries.flatMap((query, index) => query.data
      ? [{ category: AMBIENT_VIDEO_CATEGORIES[index], clip: query.data }] : []),
  });
  const available = (data ?? []).filter(({ clip }) => clip.status === "succeeded" && clip.video_url
    && clip.scene_image_url && clip.prompt_version === WELLBEING_PROMPT_VERSION && !failed.includes(clip.video_url));
  // Newly completed jobs must not change the clip already playing mid-motion.
  const current = available.find((item) => item.category === category) ?? available[0];
  const currentCategory = current?.category;
  useEffect(() => {
    if (currentCategory) setCategory(currentCategory);
  }, [currentCategory]);
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const currentIndex = available.findIndex((item) => item.category === current?.category);
  const next = available[(currentIndex + 1) % (available.length || 1)];
  const currentKey = `${current?.clip.video_url}:${index}`;
  const ended = useCallback((reason?: PlaybackEndReason) => {
    if (reason === "blocked") {
      // A muted replay may be refused after priming (e.g. power restrictions).
      // Keep the good resting frame, not a jump back to a different still.
      if (current && decodedKey === currentKey) setRetained({ key: currentKey, clip: {
        url: current.clip.video_url!, category: current.category, sourceImageUrl,
      } });
      setBlocked(true); setWaiting(false); return;
    }
    if (reason === "failed" && current?.clip.video_url) {
      // A network timeout after decoding must not uncover the original portrait.
      // A failed replacement that never decoded leaves the previous layer intact.
      if (decodedKey === currentKey) setRetained({ key: currentKey, clip: {
        url: current.clip.video_url, category: current.category, sourceImageUrl,
      } });
      setFailed((previous) => [...previous, current.clip.video_url!]);
    }
    setWaiting(true);
  }, [current, currentKey, decodedKey, sourceImageUrl]);
  useEffect(() => {
    if (!waiting || !canPlay) return;
    const timer = setTimeout(() => {
      if (current && decodedKey === currentKey) setRetained({ key: currentKey, clip: {
        url: current.clip.video_url!, category: current.category, sourceImageUrl,
      } });
      setCategory(next?.category ?? null);
      setIndex((previous) => previous + 1); setWaiting(false);
    // These movies include the habitat. A resting delay freezes the whole
    // world, so hand off as soon as the next decoded scene is available.
    }, 0);
    return () => clearTimeout(timer);
  }, [waiting, canPlay, next?.category, current, currentKey, decodedKey, sourceImageUrl]);
  useEffect(() => {
    if (!canPlay || !retained || retained.key === currentKey || decodedKey !== currentKey) return;
    // The incoming decoded surface fades to opaque over 300ms. Keep the outgoing
    // pixels underneath for the whole dissolve, including a small paint margin.
    const timer = setTimeout(() => setRetained(null), 350);
    return () => clearTimeout(timer);
  }, [canPlay, retained?.key, currentKey, decodedKey]);
  if (!canPlay || !userId || (!current && !retained)) return null;
  return <div className="pointer-events-none absolute inset-0 z-10" data-testid="companion-idle-videos">
    {/* The original portrait stays underneath until a real frame is decoded.
        Do not insert a separate scene still during the first video load. */}
    {/* Stable keyed layers: the old decoded frame stays mounted until its
        replacement is decoded. Never flash the differently graded still at rest. */}
    {[...(retained ? [retained] : []), ...(!blocked && current ? [{ key: currentKey, clip: {
      url: current.clip.video_url!, category: current.category, sourceImageUrl,
    } }] : [])].map((layer) => <WellbeingVideoPlayer key={layer.key} automatic holdLastFrame recoverBlockedPlayback
      primeBeforeReveal={!hasPresentedFrame.current}
      clip={layer.clip} onClose={layer.key === currentKey ? ended : () => {}}
      onDecoded={() => {
        if (layer.key !== currentKey) return;
        hasPresentedFrame.current = true;
        setDecodedKey(currentKey);
      }} />)}
    {!blocked && !saveData && decodedKey === currentKey && next && next.clip.video_url !== current?.clip.video_url ? <video aria-hidden="true" tabIndex={-1}
      src={next.clip.video_url!} muted playsInline preload="auto" className="absolute h-px w-px opacity-0 pointer-events-none" /> : null}
  </div>;
}
