import { getScheduledTimeParts } from "./scheduledTime";
import { getTaskConflictSetForTask, type TaskConflictCandidate } from "./taskTimeConflicts";
import { resolveTimedTaskDurationMinutes } from "./taskDurationLayout";

interface ScheduledTimelineTask extends TaskConflictCandidate {
  startMinute: number;
  endMinute: number;
  visualEndMinute: number;
}

export interface TaskTimelineFlowEntry {
  id: string;
  startMinute: number;
  endMinute: number;
  /** Readable height, capped before the next non-overlapping quest. Never a booking duration. */
  visualEndMinute: number;
  laneIndex: number;
  laneCount: number;
  overlapCount: number;
  gapBeforeMinutes: number;
}

export interface TaskTimelineFlowResult {
  orderedTaskIds: string[];
  byTaskId: Map<string, TaskTimelineFlowEntry>;
}

export interface TaskTimelineLayoutOptions {
  minimumVisualDurationMinutes?: number;
  durationScale?: number;
  fallbackMinutes?: number;
}

const getStartMinute = (value: string | null | undefined): number | null => {
  const parts = getScheduledTimeParts(value);
  if (!parts) return null;
  return (parts.hour * 60) + parts.minute;
};

const buildScheduledTimelineTasks = (
  tasks: TaskConflictCandidate[],
  scheduledTimeOverrides?: Record<string, string | null | undefined>,
  layout: TaskTimelineLayoutOptions = {},
): ScheduledTimelineTask[] => {
  return tasks
    .map((task) => {
      const override = scheduledTimeOverrides?.[task.id];
      const scheduledTime = override !== undefined ? override : task.scheduled_time;
      const startMinute = getStartMinute(scheduledTime);
      if (startMinute === null) return null;

      const duration = resolveTimedTaskDurationMinutes(task.estimated_duration, { fallbackMinutes: layout.fallbackMinutes });
      return {
        ...task,
        startMinute,
        endMinute: startMinute + duration,
        visualEndMinute: startMinute + Math.max(layout.minimumVisualDurationMinutes ?? 0, duration * (layout.durationScale ?? 1)),
      };
    })
    .filter((task): task is ScheduledTimelineTask => task !== null)
    .sort((a, b) => {
      if (a.startMinute !== b.startMinute) return a.startMinute - b.startMinute;
      if (a.endMinute !== b.endMinute) return a.endMinute - b.endMinute;
      return a.id.localeCompare(b.id);
    });
};

export const buildTaskTimelineFlow = (
  tasks: TaskConflictCandidate[],
  scheduledTimeOverrides?: Record<string, string | null | undefined>,
  layout: TaskTimelineLayoutOptions = {},
): TaskTimelineFlowResult => {
  const scheduledTasks = buildScheduledTimelineTasks(tasks, scheduledTimeOverrides, layout);
  // Padding must not make sequential quests look concurrent. Keep real times
  // for lanes, and stop readability padding at the next non-overlapping start.
  for (const task of scheduledTasks) {
    const nextStart = scheduledTasks.find(next => next.startMinute >= task.endMinute)?.startMinute;
    if (nextStart !== undefined) task.visualEndMinute = Math.min(task.visualEndMinute, nextStart);
  }
  const byTaskId = new Map<string, TaskTimelineFlowEntry>();

  if (scheduledTasks.length === 0) {
    return { orderedTaskIds: [], byTaskId };
  }

  const activeLanes: Array<{ id: string; endMinute: number; laneIndex: number }> = [];
  const orderedTaskIds: string[] = [];

  let clusterTaskIds: string[] = [];
  let clusterMaxLaneCount = 0;
  let previousStartMinute: number | null = null;

  const finalizeCluster = () => {
    if (clusterTaskIds.length === 0) return;
    for (const taskId of clusterTaskIds) {
      const existing = byTaskId.get(taskId);
      if (!existing) continue;
      existing.laneCount = Math.max(existing.laneCount, clusterMaxLaneCount);
      byTaskId.set(taskId, existing);
    }
    clusterTaskIds = [];
    clusterMaxLaneCount = 0;
  };

  for (const task of scheduledTasks) {
    for (let index = activeLanes.length - 1; index >= 0; index -= 1) {
      if (activeLanes[index].endMinute <= task.startMinute) {
        activeLanes.splice(index, 1);
      }
    }

    if (activeLanes.length === 0) {
      finalizeCluster();
    }

    const usedLanes = new Set(activeLanes.map((lane) => lane.laneIndex));
    let laneIndex = 0;
    while (usedLanes.has(laneIndex)) {
      laneIndex += 1;
    }

    activeLanes.push({
      id: task.id,
      endMinute: task.endMinute,
      laneIndex,
    });

    clusterTaskIds.push(task.id);
    clusterMaxLaneCount = Math.max(clusterMaxLaneCount, activeLanes.length);
    orderedTaskIds.push(task.id);

    const overlapCount = getTaskConflictSetForTask(task.id, tasks, scheduledTimeOverrides).size;
    const gapBeforeMinutes = previousStartMinute === null
      ? 0
      : Math.max(0, task.startMinute - previousStartMinute);
    previousStartMinute = task.startMinute;

    byTaskId.set(task.id, {
      id: task.id,
      startMinute: task.startMinute,
      endMinute: task.endMinute,
      visualEndMinute: task.visualEndMinute,
      laneIndex,
      laneCount: 1,
      overlapCount,
      gapBeforeMinutes,
    });
  }

  finalizeCluster();

  return {
    orderedTaskIds,
    byTaskId,
  };
};
