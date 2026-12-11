import { useHabitConfig } from "@/hooks/useHabitConfig";
import { MiniGraphEntry, WindowSpecStatus } from "@/services/api";
import { getHabitCellColor } from "@/utils/habitColors";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Text, useTheme } from "react-native-paper";

interface HabitGraphProps {
  miniGraph: MiniGraphEntry[];
  expanded?: boolean;
  onCellPress?: (entry: MiniGraphEntry) => void;
  nextRequiredDate?: string;
  windowSpecsStatus?: WindowSpecStatus[];
}

interface GraphCellProps {
  entry: MiniGraphEntry;
  index: number;
  isToday: boolean;
  isNextRequired: boolean;
  isFuture: boolean;
  primaryColor: string;
  colors: { conforming: string; notConforming: string };
  glyphs: {
    completionNeededToday: string;
    completed: string;
    nextRequired: string;
  };
  onCellPress?: (entry: MiniGraphEntry) => void;
  onCellLayout?: (index: number, event: LayoutChangeEvent) => void;
}

// Convert a duration record to days
function durationToDays(duration: Record<string, number>): number {
  let days = 0;
  if (duration.days) days += duration.days;
  if (duration.weeks) days += duration.weeks * 7;
  if (duration.months) days += duration.months * 30;
  if (duration.years) days += duration.years * 365;
  return days;
}

// Format duration for display
function formatDuration(duration: Record<string, number>): string {
  const parts: string[] = [];
  if (duration.years) {
    parts.push(duration.years === 1 ? "year" : `${duration.years}y`);
  }
  if (duration.months) {
    parts.push(duration.months === 1 ? "month" : `${duration.months}mo`);
  }
  if (duration.weeks) {
    parts.push(duration.weeks === 1 ? "week" : `${duration.weeks}w`);
  }
  if (duration.days) {
    parts.push(duration.days === 1 ? "day" : `${duration.days}d`);
  }
  return parts.join(" ") || "?";
}

interface CellLayout {
  x: number;
  width: number;
}

const GraphCell = React.memo(function GraphCell({
  entry,
  index,
  isToday,
  isNextRequired,
  isFuture,
  primaryColor,
  colors,
  glyphs,
  onCellPress,
  onCellLayout,
}: GraphCellProps) {
  // conformingRatio of -1 indicates "no data" (habit didn't exist yet)
  const isNoData = entry.conformingRatio === -1;
  const backgroundColor = isNoData
    ? "rgba(150, 150, 150, 0.3)"
    : getHabitCellColor(entry.conformingRatio, colors);

  // Show diagonal split for uncompleted today cells with different with/without ratios
  const showDiagonal =
    !isNoData &&
    entry.conformingRatioWith !== undefined &&
    entry.conformingRatioWith !== entry.conformingRatio;
  const diagonalColor = showDiagonal
    ? getHabitCellColor(entry.conformingRatioWith!, colors)
    : null;

  // Extract day number from date string (YYYY-MM-DD)
  const dayNumber = parseInt(entry.date.slice(8, 10), 10);

  // Don't show glyphs for "no data" cells
  let glyph = "";
  if (!isNoData) {
    if (isToday || entry.completionNeededToday) {
      if (entry.completed) {
        glyph = glyphs.completed;
      } else if (entry.completionNeededToday) {
        glyph = glyphs.completionNeededToday;
      }
    } else if (entry.completed) {
      glyph = glyphs.completed;
    } else if (isNextRequired && (isToday || isFuture)) {
      // Only show next required icon on today or future dates, not past
      glyph = glyphs.nextRequired;
    }
  }

  const handlePress = useCallback(() => {
    onCellPress?.(entry);
  }, [onCellPress, entry]);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      onCellLayout?.(index, event);
    },
    [onCellLayout, index],
  );

  return (
    <Pressable
      onPress={!isNoData && onCellPress ? handlePress : undefined}
      onLayout={onCellLayout ? handleLayout : undefined}
      style={({ pressed }) => [
        styles.cell,
        { backgroundColor },
        isToday && [styles.todayCell, { borderColor: primaryColor }],
        isFuture && styles.futureCell,
        isNoData && styles.noDataCell,
        pressed && !isNoData && styles.cellPressed,
      ]}
    >
      {showDiagonal && diagonalColor && (
        <View
          style={[styles.diagonalOverlay, { borderRightColor: diagonalColor }]}
        />
      )}
      <Text
        style={[styles.dayNumber, isNoData && styles.noDataDayNumber]}
        numberOfLines={1}
      >
        {dayNumber}
      </Text>
      {glyph ? (
        <Text style={styles.glyph} numberOfLines={1}>
          {glyph}
        </Text>
      ) : null}
    </Pressable>
  );
});

export const HabitGraph = React.memo(function HabitGraph({
  miniGraph,
  expanded = false,
  onCellPress,
  nextRequiredDate,
  windowSpecsStatus,
}: HabitGraphProps) {
  const theme = useTheme();
  const { colors, glyphs } = useHabitConfig();
  const needsWindowBars = Boolean(
    windowSpecsStatus && windowSpecsStatus.length > 0,
  );
  const graphLength = miniGraph?.length ?? 0;

  // Accumulate per-cell layouts in a ref and flush to React state ONCE when
  // all cells have reported (or when a measured cell actually changes),
  // eliminating the N-render cascade on mount.
  const pendingLayoutsRef = useRef<Map<number, CellLayout>>(new Map());
  const measuredLengthRef = useRef(graphLength);
  if (measuredLengthRef.current !== graphLength) {
    measuredLengthRef.current = graphLength;
    pendingLayoutsRef.current = new Map();
  }

  const [cellLayouts, setCellLayouts] = useState<Map<number, CellLayout>>(
    () => new Map(),
  );

  const handleCellLayout = useCallback(
    (index: number, event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      const pending = pendingLayoutsRef.current;
      const existing = pending.get(index);
      if (existing && existing.x === x && existing.width === width) {
        return;
      }
      pending.set(index, { x, width });
      if (pending.size === measuredLengthRef.current) {
        setCellLayouts(new Map(pending));
      }
    },
    [],
  );

  const layoutCallback = needsWindowBars ? handleCellLayout : undefined;

  const { windowBars, rowWidth } = useMemo(() => {
    if (
      !needsWindowBars ||
      !windowSpecsStatus ||
      !miniGraph ||
      cellLayouts.size !== miniGraph.length
    ) {
      return { windowBars: [], rowWidth: 0 };
    }

    const parsedDates = miniGraph.map((e) => new Date(e.date + "T00:00:00"));
    const bars = [...windowSpecsStatus]
      .sort((a, b) => durationToDays(a.duration) - durationToDays(b.duration))
      .map((specStatus) => {
        // Use backend-provided window boundaries instead of recalculating
        const windowStart = new Date(specStatus.windowStart);
        const windowEnd = new Date(specStatus.windowEnd);

        let startCellIndex = -1;
        let endCellIndex = -1;

        for (let i = 0; i < parsedDates.length; i++) {
          const cellDate = parsedDates[i];
          // windowEnd is exclusive (assessment-end = midnight of next day)
          // so use < instead of <= to exclude the next day's cell
          if (cellDate >= windowStart && cellDate < windowEnd) {
            if (startCellIndex === -1) startCellIndex = i;
            endCellIndex = i;
          }
        }

        if (startCellIndex === -1) return null;

        const startLayout = cellLayouts.get(startCellIndex);
        const endLayout = cellLayouts.get(endCellIndex);
        if (!startLayout || !endLayout) return null;

        const left = startLayout.x;
        const right = endLayout.x + endLayout.width;
        const width = right - left;

        return { specStatus, left, width, startCellIndex, endCellIndex };
      })
      .filter((bar): bar is NonNullable<typeof bar> => bar !== null);

    const lastLayout = cellLayouts.get(miniGraph.length - 1);
    const width = lastLayout ? lastLayout.x + lastLayout.width : 0;

    return { windowBars: bars, rowWidth: width };
  }, [needsWindowBars, windowSpecsStatus, miniGraph, cellLayouts]);

  if (!miniGraph || miniGraph.length === 0) {
    return null;
  }

  // Find today's index (entry with completionNeededToday defined)
  const todayIndex = miniGraph.findIndex(
    (e) => e.completionNeededToday !== undefined,
  );
  const effectiveTodayIndex =
    todayIndex >= 0 ? todayIndex : miniGraph.length - 1;

  return (
    <View style={styles.outerContainer} testID="habit-graph">
      <View style={[styles.row, expanded && styles.expandedContainer]}>
        {miniGraph.map((entry, index) => (
          <GraphCell
            key={entry.date}
            entry={entry}
            index={index}
            isToday={index === effectiveTodayIndex}
            isNextRequired={entry.date === nextRequiredDate}
            isFuture={index > effectiveTodayIndex}
            primaryColor={theme.colors.primary}
            colors={colors}
            glyphs={glyphs}
            onCellPress={onCellPress}
            onCellLayout={layoutCallback}
          />
        ))}
      </View>
      {windowBars.length > 0 && rowWidth > 0 && (
        <View style={[styles.windowBarsContainer, { width: rowWidth }]}>
          {windowBars.map((bar, index) => {
            const { specStatus } = bar;
            const barColor = getHabitCellColor(
              specStatus.conformingRatio,
              colors,
            );
            const isConforming =
              specStatus.conformingRatio >= specStatus.conformingValue;

            return (
              <View key={index} style={styles.windowBarRow}>
                <View
                  style={[
                    styles.windowBar,
                    {
                      left: bar.left,
                      width: bar.width,
                      backgroundColor: barColor,
                      borderColor: barColor,
                    },
                  ]}
                >
                  <Text style={styles.windowBarText} numberOfLines={1}>
                    <Text
                      style={{
                        color: isConforming ? "#FFFFFF" : "#FFCCCC",
                        fontWeight: "700",
                      }}
                    >
                      {specStatus.completionsInWindow}
                    </Text>
                    <Text style={{ color: "rgba(255,255,255,0.6)" }}>/</Text>
                    <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
                      {specStatus.targetRepetitions}
                    </Text>
                    <Text style={{ color: "rgba(255,255,255,0.6)" }}>
                      {" "}
                      for{" "}
                    </Text>
                    <Text
                      style={{
                        color: isConforming ? "#FFFFFF" : "#FFCCCC",
                        fontWeight: "700",
                      }}
                    >
                      {(specStatus.conformingRatio * 100).toFixed(1)}%
                    </Text>
                    <Text style={{ color: "rgba(255,255,255,0.6)" }}> in </Text>
                    <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
                      {formatDuration(specStatus.duration)}
                    </Text>
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  outerContainer: {
    backgroundColor: "rgba(155, 77, 184, 0.15)", // Mova purple with transparency
    padding: 6,
    borderRadius: 8,
    alignItems: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  expandedContainer: {
    flexWrap: "wrap",
  },
  cell: {
    width: 24,
    height: 24,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  todayCell: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderRadius: 5,
  },
  futureCell: {
    opacity: 0.4,
  },
  noDataCell: {
    opacity: 0.5,
  },
  noDataDayNumber: {
    color: "rgba(255, 255, 255, 0.6)",
  },
  cellPressed: {
    opacity: 0.6,
  },
  // Top-right triangle overlay using CSS border trick.
  // Size matches cell content area (24x24 for both normal and today cells).
  diagonalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    borderRightWidth: 24,
    borderBottomWidth: 24,
    borderRightColor: "transparent",
    borderBottomColor: "transparent",
  },
  dayNumber: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  glyph: {
    position: "absolute",
    bottom: -2,
    right: -2,
    fontSize: 10,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  windowBarsContainer: {
    marginTop: 6,
    gap: 4,
  },
  windowBarRow: {
    height: 18,
    position: "relative",
  },
  windowBar: {
    position: "absolute",
    height: 18,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  windowBarText: {
    fontSize: 10,
    fontWeight: "500",
  },
});

export default HabitGraph;
