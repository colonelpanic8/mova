/**
 * Shared sweep-line column layout for overlapping timeline events.
 *
 * Used by both DayScheduleView and DayPlannerView to lay out events that occur
 * within `overlapThresholdMinutes` of each other side-by-side in non-overlapping
 * columns.
 */

export interface TimelinePositionedItem {
  column: number;
  totalColumns: number;
}

export const DEFAULT_OVERLAP_THRESHOLD_MINUTES = 30;

/**
 * Assign side-by-side columns to timeline items sorted (or unsorted) by
 * `totalMinutes`. Runs in O(N log N) and assigns consistent `totalColumns`
 * across each connected overlap cluster.
 */
export function assignTimelineColumns<T extends { totalMinutes: number }>(
  items: readonly T[],
  overlapThresholdMinutes: number = DEFAULT_OVERLAP_THRESHOLD_MINUTES,
): (T & TimelinePositionedItem)[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => a.totalMinutes - b.totalMinutes);
  const positioned: (T & TimelinePositionedItem)[] = new Array(sorted.length);

  // Track the latest start time occupying each column within the current
  // connected overlap cluster.
  let clusterStartIndex = 0;
  let columnEndTimes: number[] = [];

  const finalizeCluster = (endIndexExclusive: number) => {
    const totalColumns = Math.max(1, columnEndTimes.length);
    for (let i = clusterStartIndex; i < endIndexExclusive; i++) {
      positioned[i].totalColumns = totalColumns;
    }
  };

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];

    // If this item does not overlap with any active column in the current
    // cluster, close out the cluster and start fresh.
    const overlapsCluster =
      i > clusterStartIndex &&
      item.totalMinutes - sorted[i - 1].totalMinutes < overlapThresholdMinutes;

    if (!overlapsCluster && i > 0) {
      finalizeCluster(i);
      clusterStartIndex = i;
      columnEndTimes = [];
    }

    // Pick the first column whose last item is >= threshold away.
    let column = -1;
    for (let c = 0; c < columnEndTimes.length; c++) {
      if (item.totalMinutes - columnEndTimes[c] >= overlapThresholdMinutes) {
        column = c;
        break;
      }
    }
    if (column === -1) {
      column = columnEndTimes.length;
      columnEndTimes.push(item.totalMinutes);
    } else {
      columnEndTimes[column] = item.totalMinutes;
    }

    positioned[i] = {
      ...item,
      column,
      totalColumns: 1,
    };
  }

  finalizeCluster(sorted.length);
  return positioned;
}
