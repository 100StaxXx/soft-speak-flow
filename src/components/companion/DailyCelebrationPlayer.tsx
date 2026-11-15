import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import {
  CelebrationHabitatAtmosphere,
  CelebrationHabitatBackdrop,
} from "./CelebrationHabitatMotion";
import "./celebration.css";
import type { DailyCelebration } from "@/services/companionDailyCelebration";
import {
  chooseCelebrationRecipe,
  celebrationRecapMessage,
} from "@/shared/dailyCelebration";

/** Explicit-play composition. The habitat remains mounted through every media transition. */
export function DailyCelebrationPlayer(
  { recap, sound = false, onWatched }: {
    recap: DailyCelebration;
    sound?: boolean;
    onWatched?: () => void;
  },
) {
  const reduced = useReducedMotion();
  const [finished, setFinished] = useState(false),
    [videoFailed, setVideoFailed] = useState(false),
    [videoPlaying, setVideoPlaying] = useState(false);
  const [imageFailed, setImageFailed] = useState(false),
    [hidden, setHidden] = useState(document.hidden);
  const audio = useRef<HTMLAudioElement>(null), watched = useRef(onWatched);
  watched.current = onWatched;
  const recipe = recap.recipe ??
    chooseCelebrationRecipe(recap.summary, recap.effective_day);
  const message = celebrationRecapMessage(recap.message, recipe, recap.appearance.name);
  useEffect(() => {
    const listener = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  }, []);
  useEffect(() => {
    if (hidden || finished) return;
    const timer = setTimeout(() => {
      setFinished(true);
      watched.current?.();
    }, 8000);
    return () => clearTimeout(timer);
  }, [hidden, finished]);
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.volume = 0.16;
    if (sound && !hidden && !finished) void element.play().catch(() => {});
    else element.pause();
    return () => element.pause();
  }, [sound, hidden, finished]);
  const animate = !reduced && !finished && !hidden;
  const motionValues = recipe.motion === "bounce"
    ? { y: [0, -13, 0, -5, 0], rotate: [0, -2, 2, 0], scale: [1, 1.025, 1] }
    : recipe.motion === "sway"
    ? { y: [0, -3, 0], rotate: [-1.5, 1.5, -1.5], scale: [1, 1.02, 1] }
    : {
      y: [0, recipe.motion === "glow" ? -8 : -3, 0],
      rotate: [0, 0, 0],
      scale: [1, recipe.motion === "glow" ? 1.055 : 1.015, 1],
    };
  return (
    <div
      className="min-w-0"
      data-theme={recipe.theme}
      data-pattern={recipe.pattern}
      data-style={recipe.style}
    >
      <div className="celebration-scene">
        <CelebrationHabitatBackdrop
          element={recap.appearance.element}
          stage={recap.appearance.stage}
          active={animate}
        />
        {recap.appearance.image_url && !imageFailed
          ? (
            <motion.img
              src={recap.appearance.image_url}
              alt={recap.appearance.name || "Your companion"}
              className="absolute inset-0 h-full w-full object-contain"
              onError={() => setImageFailed(true)}
              animate={animate ? motionValues : { y: 0, rotate: 0, scale: 1 }}
              transition={{
                duration: recipe.motion === "bounce" ? 2.6 : 3.8,
                repeat: animate ? Infinity : 0,
                ease: "easeInOut",
              }}
            />
          )
          : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Sparkles
                className="h-16 w-16 text-amber-100"
                aria-label="A moment to celebrate"
              />
            </div>
          )}
        {recap.video_url && !reduced && !videoFailed && !finished && !hidden &&
          (
            <video
              aria-label="Saved companion animation"
              src={recap.video_url}
              autoPlay
              muted
              playsInline
              className={"absolute inset-0 h-full w-full object-contain transition-opacity " +
                (videoPlaying ? "opacity-100" : "opacity-0")}
              onPlaying={() => setVideoPlaying(true)}
              onEnded={() => setVideoFailed(true)}
              onError={() => setVideoFailed(true)}
              onStalled={() => setVideoFailed(true)}
            />
          )}
        <CelebrationHabitatAtmosphere
          element={recap.appearance.element}
          stage={recap.appearance.stage}
          active={animate}
        />
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          {[{ x: 9, y: 32 }, { x: 88, y: 24 }, { x: 16, y: 78 }, {
            x: 84,
            y: 73,
          }].map(({ x, y }, i) => (
            <span
              key={i}
              className="celebration-firefly"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                fontSize: i % 2 ? 13 : 18,
                opacity: 0.65,
              }}
            >
              ✦
            </span>
          ))}
        </div>
        {animate && (
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            {Array.from(
              {
                length: recipe.pattern === "milestone"
                  ? 12
                  : recipe.style === "calm"
                  ? 4
                  : 7,
              },
              (_, i) => (
                <motion.span
                  key={i}
                  className={"absolute " + (recipe.theme === "body"
                    ? "text-rose-100"
                    : recipe.theme === "mind"
                    ? "text-sky-100"
                    : "text-amber-100")}
                  style={{
                    left: `${8 + (i * 17 + recipe.variant * 11) % 84}%`,
                    top: `${20 + (i * 13) % 65}%`,
                    fontSize: recipe.pattern === "milestone" ? 22 : 15,
                  }}
                  animate={{
                    y: [10, -30],
                    opacity: [0, 0.8, 0],
                    scale: [0.5, 1, 0.6],
                  }}
                  transition={{ delay: i * 0.17, duration: 3, repeat: 1 }}
                >
                  ✦
                </motion.span>
              ),
            )}
          </div>
        )}
      </div>
      <section className="celebration-recap" aria-label="Your day in review" aria-live="polite">
        <p>{message}</p>
      </section>
      {sound && (
        <audio
          ref={audio}
          src={recipe.music === "adventure"
            ? "/sounds/encounter-music.mp3"
            : "/sounds/ambient-calm.mp3"}
          preload="none"
        />
      )}
    </div>
  );
}
