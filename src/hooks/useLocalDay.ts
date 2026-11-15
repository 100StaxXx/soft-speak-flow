import { useEffect, useState } from "react";
import { format } from "date-fns";
import { getEffectiveMissionDate } from "@/utils/timezone";

/** Refresh daily controls at midnight and after the app returns to the foreground. */
export function useLocalDay(mission = false, timezone?: string) {
  const [day, setDay] = useState(() => mission ? getEffectiveMissionDate(timezone) : format(new Date(), "yyyy-MM-dd"));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      setDay(mission ? getEffectiveMissionDate(timezone) : format(new Date(), "yyyy-MM-dd"));
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 50);
      timer = setTimeout(refresh, mission ? 60_000 : midnight.getTime() - Date.now());
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [mission, timezone]);
  // A just-loaded profile timezone must apply on this render, before queries run.
  return mission ? getEffectiveMissionDate(timezone) : day;
}
