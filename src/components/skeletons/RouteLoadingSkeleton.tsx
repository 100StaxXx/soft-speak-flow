import { CompanionSkeleton } from "@/components/CompanionSkeleton";
import { IndexPageSkeleton } from "@/components/skeletons/IndexPageSkeleton";
import { JourneysPageSkeleton } from "@/components/skeletons/JourneysPageSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

const TAB_LABELS: Record<string, string> = {
  "/": "Guide",
  "/mentor": "Guide",
  "/journeys": "Agenda",
  "/campaigns": "Journey",
  "/companion": "Companion",
};

export const RouteLoadingSkeleton = ({ path, label }: { path: string; label?: string }) => (
  <div role="status" className="motion-reduce:[&_*]:!animate-none">
    <span className="sr-only">{label ?? (TAB_LABELS[path] ? `Loading ${TAB_LABELS[path]}` : "Loading...")}</span>
    <div aria-hidden="true">
      {(path === "/" || path === "/mentor") && <IndexPageSkeleton />}
      {path === "/journeys" && <JourneysPageSkeleton />}
      {!TAB_LABELS[path] && (
        <div className="min-h-screen space-y-4 px-4 pt-safe">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      )}
      {path === "/campaigns" && (
        <div className="mx-auto min-h-screen w-full max-w-[1120px] space-y-6 px-4 pt-safe pb-nav-safe">
          <div className="space-y-2">
            <Skeleton className="mx-auto h-9 w-28" />
            <Skeleton className="mx-auto h-5 w-48" />
          </div>
          <Skeleton className="h-48 rounded-[28px]" />
          <Skeleton className="h-36 rounded-[28px]" />
        </div>
      )}
      {path === "/companion" && (
        <div className="min-h-screen space-y-4 px-4 pt-safe pb-nav-safe">
          <Skeleton className="h-8 w-36" />
          <CompanionSkeleton />
        </div>
      )}
    </div>
  </div>
);
