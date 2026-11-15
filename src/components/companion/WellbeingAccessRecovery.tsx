import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppleSubscription } from "@/hooks/useAppleSubscription";

/** Restore uses the existing signed-transaction verification, never a local access grant. */
export function WellbeingAccessRecovery({ onRestored }: { onRestored: () => void }) {
  const navigate = useNavigate();
  const { handleRestore, loading, isAvailable } = useAppleSubscription();
  const [notice, setNotice] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  return <div className="space-y-2" role="status">
    <p>New companion videos need verified trial or subscription access. Your activities and daily celebration are still available.</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" className="min-h-11 underline" onClick={() => navigate("/premium")}>View plans and trial options</button>
      {isAvailable && <button type="button" disabled={loading} className="min-h-11 underline disabled:opacity-50" onClick={async () => {
        setNotice(null);
        const restored = await handleRestore("companion_video");
        if (!mounted.current) return;
        if (restored) onRestored();
        else setNotice("Access isn't confirmed yet. If Apple already completed your purchase, try restoring again in a moment; you don't need to buy again.");
      }}>{loading ? "Restoring…" : "Restore Purchases"}</button>}
    </div>
    {notice && <p>{notice}</p>}
  </div>;
}
