import { LinkifiedText } from "@/components/LinkifiedText";
import { StatePill } from "@/components/StatePill";
import { useTodoRowEditing } from "@/hooks/useTodoEditing";
import { Todo } from "@/services/api";
import { getTimeFromEntry } from "@/utils/dayPlanning";
import { toDoneStatesSet } from "@/utils/habitAgenda";
import { formatHour, formatTime } from "@/utils/timeFormatting";
import { assignTimelineColumns } from "@/utils/timelineLayout";
import { getTodoKey } from "@/utils/todoKey";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text, useTheme } from "react-native-paper";

interface DayScheduleViewProps {
  entries: (Todo & { completedAt?: string | null })[];
  doneStates?: string[];
  startHour?: number;
  endHour?: number;
  hourHeight?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
}

type TimedEntry = {
  entry: Todo & { completedAt?: string | null };
  time: { hours: number; minutes: number };
  totalMinutes: number;
};

// Compact todo item for schedule view
const CompactTodoItem = React.memo(function CompactTodoItem({
  todo,
  opacity = 1,
}: {
  todo: Todo & { completedAt?: string | null };
  opacity?: number;
}) {
  const router = useRouter();
  const theme = useTheme();
  const key = getTodoKey(todo);
  const { handleTodoPress, isCompleting } = useTodoRowEditing(key);

  const handlePress = useCallback(() => {
    router.push({
      pathname: "/edit",
      params: {
        todo: JSON.stringify(todo),
      },
    });
  }, [router, todo]);

  const onTodoChipPress = useCallback(() => {
    handleTodoPress(todo);
  }, [handleTodoPress, todo]);

  const time = getTimeFromEntry(todo);

  return (
    <Pressable onPress={handlePress}>
      <View
        style={[
          styles.compactItem,
          {
            backgroundColor: theme.colors.surfaceVariant,
            borderLeftColor: theme.colors.primary,
            opacity,
          },
        ]}
      >
        {todo.todo && (
          <StatePill
            state={todo.todo}
            selected={false}
            onPress={onTodoChipPress}
            loading={isCompleting}
          />
        )}
        <LinkifiedText
          style={[styles.compactTitle, { color: theme.colors.onSurface }]}
          numberOfLines={1}
        >
          {todo.title}
        </LinkifiedText>
        {time && (
          <Text style={[styles.compactTime, { color: theme.colors.primary }]}>
            {formatTime(time.hours, time.minutes)}
          </Text>
        )}
      </View>
    </Pressable>
  );
});

const EMPTY_DONE_STATES: readonly string[] = [];

export function DayScheduleView({
  entries,
  doneStates = EMPTY_DONE_STATES as string[],
  startHour = 0,
  endHour = 24,
  hourHeight = 60,
  refreshing = false,
  onRefresh,
}: DayScheduleViewProps) {
  const theme = useTheme();
  const doneStatesSet = toDoneStatesSet(doneStates);

  // Separate entries by timed/untimed
  // Timed entries include: scheduled/deadline times, or completion time for completed items
  const { positionedEntries, untimedEntries } = useMemo(() => {
    const timed: TimedEntry[] = [];
    const untimed: (Todo & { completedAt?: string | null })[] = [];

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      // First try scheduled/deadline time
      let time = getTimeFromEntry(entry);

      // If no scheduled time but completed, use completion time
      if (!time && entry.completedAt) {
        const completedDate = new Date(entry.completedAt);
        if (!isNaN(completedDate.getTime())) {
          time = {
            hours: completedDate.getHours(),
            minutes: completedDate.getMinutes(),
          };
        }
      }

      if (time) {
        const totalMinutes = time.hours * 60 + time.minutes;
        timed.push({ entry, time, totalMinutes });
      } else if (!entry.completedAt && !doneStatesSet.has(entry.todo)) {
        // Only untimed active items go to the "All Day" section
        untimed.push(entry);
      }
      // Completed untimed items with no completion time are excluded from schedule view
    }

    return {
      positionedEntries: assignTimelineColumns(timed),
      untimedEntries: untimed,
    };
  }, [entries, doneStatesSet]);

  const totalHours = endHour - startHour;
  const totalHeight = totalHours * hourHeight;

  // Generate hour markers
  const hourMarkers = useMemo(() => {
    const markers = [];
    for (let hour = startHour; hour <= endHour; hour++) {
      markers.push(hour);
    }
    return markers;
  }, [startHour, endHour]);

  // Calculate position for a time
  const getPositionForTime = (hours: number, minutes: number): number => {
    const totalMinutes = (hours - startHour) * 60 + minutes;
    const maxMinutes = totalHours * 60;
    return Math.max(
      0,
      Math.min(totalHeight, (totalMinutes / maxMinutes) * totalHeight),
    );
  };

  // Get current time indicator position
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const showCurrentTime = currentHour >= startHour && currentHour < endHour;
  const currentTimePosition = showCurrentTime
    ? getPositionForTime(currentHour, currentMinute)
    : 0;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        ) : undefined
      }
    >
      {/* Timeline section */}
      <View style={[styles.timeline, { height: totalHeight }]}>
        {/* Hour markers and grid lines */}
        {hourMarkers.map((hour) => {
          const position = getPositionForTime(hour, 0);
          const isMidnight = hour === 0 || hour === 24;
          return (
            <View key={hour} style={[styles.hourRow, { top: position }]}>
              <Text
                style={[
                  styles.hourLabel,
                  {
                    color: isMidnight
                      ? theme.colors.primary
                      : theme.colors.outline,
                    fontWeight: isMidnight ? "600" : "400",
                  },
                ]}
              >
                {formatHour(hour)}
              </Text>
              <View
                style={[
                  styles.hourLine,
                  {
                    backgroundColor: isMidnight
                      ? theme.colors.primary
                      : theme.colors.outlineVariant,
                    height: isMidnight ? 1 : StyleSheet.hairlineWidth,
                  },
                ]}
              />
            </View>
          );
        })}

        {/* Current time indicator */}
        {showCurrentTime && (
          <View style={[styles.currentTimeRow, { top: currentTimePosition }]}>
            <View
              style={[
                styles.currentTimeDot,
                { backgroundColor: theme.colors.error },
              ]}
            />
            <View
              style={[
                styles.currentTimeLine,
                { backgroundColor: theme.colors.error },
              ]}
            />
          </View>
        )}

        {/* Timed entries */}
        {positionedEntries.map(({ entry, time, column, totalColumns }) => {
          const position = getPositionForTime(time.hours, time.minutes);
          const widthPercent = 100 / totalColumns;
          const leftPercent = (column / totalColumns) * 100;
          const isCompleted = Boolean(
            entry.completedAt || doneStatesSet.has(entry.todo),
          );

          return (
            <View
              key={getTodoKey(entry)}
              style={[
                styles.timedEntry,
                {
                  top: position,
                  width: `${widthPercent}%` as const,
                  left: `${leftPercent}%` as const,
                },
              ]}
            >
              <CompactTodoItem todo={entry} opacity={isCompleted ? 0.6 : 1} />
            </View>
          );
        })}
      </View>

      {/* Untimed entries section - shown after the timeline */}
      {untimedEntries.length > 0 && (
        <View style={styles.untimedSection}>
          <View
            style={[
              styles.untimedHeader,
              { backgroundColor: theme.colors.surfaceVariant },
            ]}
          >
            <Text
              variant="labelMedium"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              All Day / No Time
            </Text>
          </View>
          {untimedEntries.map((entry) => (
            <CompactTodoItem key={getTodoKey(entry)} todo={entry} opacity={1} />
          ))}
        </View>
      )}

      {/* Empty state for timed section */}
      {positionedEntries.length === 0 && untimedEntries.length === 0 && (
        <View style={styles.emptyState}>
          <Text variant="bodyLarge" style={{ opacity: 0.6 }}>
            No items for today
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  untimedSection: {
    marginTop: 16,
  },
  untimedHeader: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  completedDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
    marginVertical: 4,
  },
  timeline: {
    position: "relative",
    marginLeft: 60,
    marginRight: 8,
  },
  hourRow: {
    position: "absolute",
    left: -60,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    height: 0,
  },
  hourLabel: {
    width: 52,
    fontSize: 11,
    textAlign: "right",
    paddingRight: 8,
  },
  hourLine: {
    flex: 1,
  },
  currentTimeRow: {
    position: "absolute",
    left: -8,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    height: 0,
    zIndex: 10,
  },
  currentTimeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: -4,
  },
  currentTimeLine: {
    flex: 1,
    height: 2,
  },
  timedEntry: {
    position: "absolute",
    paddingRight: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 48,
  },
  compactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 6,
    marginVertical: 1,
    marginHorizontal: 2,
    borderRadius: 4,
    borderLeftWidth: 3,
  },
  compactTime: {
    fontSize: 10,
    fontWeight: "500",
    flexShrink: 0,
  },
  compactTitle: {
    fontSize: 12,
    flex: 1,
  },
});

export default DayScheduleView;
