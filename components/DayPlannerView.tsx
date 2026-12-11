import {
  DraggablePlannerCard,
  PlannerCard,
  PlannerEntry,
} from "@/components/planner/PlannerCard";
import { ShiftEventsDialog } from "@/components/planner/ShiftEventsDialog";
import { useTodoEditingActions } from "@/hooks/useTodoEditing";
import { getTodayDateString } from "@/utils/dateFormatting";
import {
  buildScheduledTimestamp,
  getPlannerTime,
  getSnappedDropTime,
  isPlanningQueueEntry,
  ScheduleTime,
} from "@/utils/dayPlanning";
import { toDoneStatesSet } from "@/utils/habitAgenda";
import { isHabitTodo } from "@/utils/habits";
import { formatHour, formatTime } from "@/utils/timeFormatting";
import { assignTimelineColumns } from "@/utils/timelineLayout";
import { getTodoKey } from "@/utils/todoKey";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

interface DayPlannerViewProps {
  date: string;
  entries: PlannerEntry[];
  doneStates?: string[];
  startHour?: number;
  endHour?: number;
  hourHeight?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
}

interface TimedEntryBase {
  entry: PlannerEntry;
  time: ScheduleTime;
  totalMinutes: number;
}

interface MeasuredBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function positionTimedEntries(entries: PlannerEntry[], date: string) {
  const timed: TimedEntryBase[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    let time = getPlannerTime(entry, date);
    if (!time && entry.completedAt) {
      const completedDate = new Date(entry.completedAt);
      if (!Number.isNaN(completedDate.getTime())) {
        time = {
          hours: completedDate.getHours(),
          minutes: completedDate.getMinutes(),
        };
      }
    }
    if (!time) continue;
    timed.push({
      entry,
      time,
      totalMinutes: time.hours * 60 + time.minutes,
    });
  }
  return assignTimelineColumns(timed);
}

const EMPTY_DONE_STATES: readonly string[] = [];

export function DayPlannerView({
  date,
  entries,
  doneStates = EMPTY_DONE_STATES as string[],
  startHour = 0,
  endHour = 24,
  hourHeight = 60,
  refreshing = false,
  onRefresh,
}: DayPlannerViewProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { scheduleTodo, planTodoForDay } = useTodoEditingActions();
  const rootRef = useRef<View>(null);
  const timelineRef = useRef<View>(null);
  const timelineScrollRef = useRef<ScrollView>(null);
  const rootBox = useRef<MeasuredBox | null>(null);
  const timelineBox = useRef<MeasuredBox | null>(null);
  const scrollOffset = useRef(0);
  const dragEntryRef = useRef<PlannerEntry | null>(null);
  // Drive the floating drag ghost position via Animated.ValueXY so pointer
  // moves run without triggering React re-renders of the timeline.
  const dragGhostPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [dragEntry, setDragEntry] = useState<PlannerEntry | null>(null);
  const [dropPreview, setDropPreview] = useState<ScheduleTime | null>(null);
  const [shiftDialogVisible, setShiftDialogVisible] = useState(false);

  const doneStatesSet = toDoneStatesSet(doneStates);
  const queueWidth = Math.max(148, Math.min(320, width * 0.36));
  const queueWidthRef = useRef(queueWidth);
  queueWidthRef.current = queueWidth;

  const { positionedEntries, untimedEntries } = useMemo(() => {
    const untimed = entries.filter(
      (entry) =>
        isPlanningQueueEntry(entry, date) &&
        !entry.completedAt &&
        !doneStatesSet.has(entry.todo),
    );
    return {
      positionedEntries: positionTimedEntries(entries, date),
      untimedEntries: untimed,
    };
  }, [date, entries, doneStatesSet]);

  const openShiftDialog = useCallback(() => {
    setShiftDialogVisible(true);
  }, []);

  const dismissShiftDialog = useCallback(() => {
    setShiftDialogVisible(false);
  }, []);

  const totalHeight = (endHour - startHour) * hourHeight;
  const hourMarkers = useMemo(
    () =>
      Array.from(
        { length: endHour - startHour + 1 },
        (_, index) => startHour + index,
      ),
    [endHour, startHour],
  );

  const positionForTime = useCallback(
    (time: ScheduleTime) =>
      ((time.hours - startHour) * 60 + time.minutes) * (hourHeight / 60),
    [hourHeight, startHour],
  );

  useEffect(() => {
    const now = new Date();
    const suggestedHour =
      date === getTodayDateString()
        ? Math.max(startHour, now.getHours() - 1)
        : Math.max(startHour, 7);
    const openingHour = Math.min(endHour - 1, suggestedHour);
    const y = Math.max(0, (openingHour - startHour) * hourHeight);
    timelineScrollRef.current?.scrollTo({ y, animated: false });
    scrollOffset.current = y;
  }, [date, endHour, hourHeight, startHour]);

  const measureRoot = useCallback(() => {
    rootRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      rootBox.current = { x, y, width: measuredWidth, height: measuredHeight };
    });
  }, []);

  const measureTimeline = useCallback(() => {
    timelineRef.current?.measureInWindow(
      (x, y, measuredWidth, measuredHeight) => {
        timelineBox.current = {
          x,
          y,
          width: measuredWidth,
          height: measuredHeight,
        };
      },
    );
  }, []);

  const previewForPoint = useCallback(
    (pageX: number, pageY: number) => {
      const box = timelineBox.current;
      if (!box || pageX < box.x || pageX > box.x + box.width) return null;
      return getSnappedDropTime({
        dropY: pageY,
        viewportTop: box.y,
        viewportHeight: box.height,
        scrollOffset: scrollOffset.current,
        startHour,
        endHour,
        hourHeight,
      });
    },
    [endHour, hourHeight, startHour],
  );

  const updateGhostPosition = useCallback(
    (pageX: number, pageY: number) => {
      const origin = rootBox.current ?? { x: 0, y: 0, width: 0, height: 0 };
      dragGhostPos.setValue({
        x: pageX - origin.x - queueWidthRef.current / 2,
        y: pageY - origin.y - 24,
      });
    },
    [dragGhostPos],
  );

  const updateDropPreviewIfChanged = useCallback(
    (next: ScheduleTime | null) => {
      setDropPreview((prev) => {
        if (prev === next) return prev;
        if (
          prev &&
          next &&
          prev.hours === next.hours &&
          prev.minutes === next.minutes
        ) {
          return prev;
        }
        return next;
      });
    },
    [],
  );

  const handleDragStart = useCallback(
    (entry: PlannerEntry, pageX: number, pageY: number) => {
      measureRoot();
      measureTimeline();
      dragEntryRef.current = entry;
      updateGhostPosition(pageX, pageY);
      setDragEntry(entry);
      updateDropPreviewIfChanged(previewForPoint(pageX, pageY));
    },
    [
      measureRoot,
      measureTimeline,
      previewForPoint,
      updateDropPreviewIfChanged,
      updateGhostPosition,
    ],
  );

  const handleDragMove = useCallback(
    (pageX: number, pageY: number) => {
      updateGhostPosition(pageX, pageY);
      updateDropPreviewIfChanged(previewForPoint(pageX, pageY));
    },
    [previewForPoint, updateDropPreviewIfChanged, updateGhostPosition],
  );

  const handleDragEnd = useCallback(
    (pageX: number, pageY: number) => {
      const time = previewForPoint(pageX, pageY);
      const entry = dragEntryRef.current;
      if (entry && time) {
        if (isHabitTodo(entry)) {
          void planTodoForDay(entry, date, time);
        } else {
          void scheduleTodo(entry, buildScheduledTimestamp(entry, date, time));
        }
      }
      dragEntryRef.current = null;
      setDragEntry(null);
      setDropPreview(null);
    },
    [date, planTodoForDay, previewForPoint, scheduleTodo],
  );

  const handleTimelineScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffset.current = event.nativeEvent.contentOffset.y;
    },
    [],
  );

  const now = new Date();
  const showCurrentTime =
    date === getTodayDateString() &&
    now.getHours() >= startHour &&
    now.getHours() < endHour;
  const currentTime = { hours: now.getHours(), minutes: now.getMinutes() };
  const draggedKey = dragEntry ? getTodoKey(dragEntry) : null;

  return (
    <View
      ref={rootRef}
      testID="dayPlannerView"
      style={styles.container}
      onLayout={measureRoot}
    >
      <View
        style={[
          styles.plannerToolbar,
          { borderBottomColor: theme.colors.outlineVariant },
        ]}
      >
        <Button
          compact
          icon="clock-outline"
          mode="text"
          onPress={openShiftDialog}
          testID="plannerShiftButton"
        >
          Shift events
        </Button>
      </View>
      <View style={styles.columns}>
        <View
          ref={timelineRef}
          testID="plannerTimeline"
          style={styles.timelineViewport}
          onLayout={measureTimeline}
        >
          <ScrollView
            ref={timelineScrollRef}
            style={styles.timelineScroll}
            scrollEnabled={!dragEntry}
            onScroll={handleTimelineScroll}
            scrollEventThrottle={16}
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              ) : undefined
            }
          >
            <View style={[styles.timeline, { height: totalHeight }]}>
              {hourMarkers.map((hour) => {
                const top = (hour - startHour) * hourHeight;
                const isMidnight = hour === 0 || hour === 24;
                return (
                  <View key={hour} style={[styles.hourRow, { top }]}>
                    <Text
                      style={[
                        styles.hourLabel,
                        {
                          color: isMidnight
                            ? theme.colors.primary
                            : theme.colors.outline,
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
                        },
                      ]}
                    />
                  </View>
                );
              })}

              {showCurrentTime ? (
                <View
                  style={[
                    styles.currentTimeRow,
                    { top: positionForTime(currentTime) },
                  ]}
                >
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
              ) : null}

              {dropPreview ? (
                <View
                  testID="plannerDropPreview"
                  style={[
                    styles.dropPreview,
                    {
                      top: positionForTime(dropPreview),
                      borderColor: theme.colors.primary,
                      backgroundColor: theme.colors.primaryContainer,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dropPreviewLabel,
                      { color: theme.colors.onPrimaryContainer },
                    ]}
                  >
                    {formatTime(dropPreview.hours, dropPreview.minutes)}
                  </Text>
                </View>
              ) : null}

              {positionedEntries.map(
                ({ entry, time, column, totalColumns }) => {
                  const key = getTodoKey(entry);
                  const completed = Boolean(
                    entry.completedAt || doneStatesSet.has(entry.todo),
                  );
                  return (
                    <View
                      key={key}
                      style={[
                        styles.timedEntry,
                        {
                          top: positionForTime(time),
                          left: `${(column / totalColumns) * 100}%`,
                          width: `${100 / totalColumns}%`,
                        },
                      ]}
                    >
                      {completed ? (
                        <PlannerCard todo={entry} completed />
                      ) : (
                        <DraggablePlannerCard
                          todo={entry}
                          dragging={draggedKey === key}
                          dragAxis="any"
                          testID={`plannerTimelineItem-${key}`}
                          accessibilityHint="Drag to another time slot to reschedule"
                          onDragStart={handleDragStart}
                          onDragMove={handleDragMove}
                          onDragEnd={handleDragEnd}
                        />
                      )}
                    </View>
                  );
                },
              )}
            </View>
          </ScrollView>
        </View>

        <View
          testID="plannerQueue"
          style={[
            styles.queue,
            {
              width: queueWidth,
              borderLeftColor: theme.colors.outlineVariant,
              backgroundColor: theme.colors.surface,
            },
          ]}
        >
          <View
            style={[
              styles.queueHeader,
              { borderBottomColor: theme.colors.outlineVariant },
            ]}
          >
            <Text variant="titleSmall">No time</Text>
            <Text
              variant="bodySmall"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              Drag onto the timeline
            </Text>
          </View>
          <ScrollView
            contentContainerStyle={styles.queueContent}
            scrollEnabled={!dragEntry}
          >
            {untimedEntries.length === 0 ? (
              <Text
                testID="plannerQueueEmpty"
                variant="bodyMedium"
                style={[
                  styles.queueEmpty,
                  { color: theme.colors.onSurfaceVariant },
                ]}
              >
                Everything has a time
              </Text>
            ) : (
              untimedEntries.map((entry) => {
                const key = getTodoKey(entry);
                return (
                  <DraggablePlannerCard
                    key={key}
                    todo={entry}
                    dragging={draggedKey === key}
                    dragAxis="horizontal"
                    testID={`plannerQueueItem-${key}`}
                    accessibilityHint="Drag left onto a time slot to schedule"
                    onDragStart={handleDragStart}
                    onDragMove={handleDragMove}
                    onDragEnd={handleDragEnd}
                  />
                );
              })
            )}
          </ScrollView>
        </View>
      </View>

      {dragEntry ? (
        <Animated.View
          pointerEvents="none"
          testID="plannerDragGhost"
          style={[
            styles.dragGhost,
            {
              width: queueWidth - 16,
              backgroundColor: theme.colors.elevation.level3,
              borderColor: theme.colors.primary,
              transform: dragGhostPos.getTranslateTransform(),
            },
          ]}
        >
          <Text numberOfLines={1}>{dragEntry.title}</Text>
        </Animated.View>
      ) : null}

      <ShiftEventsDialog
        visible={shiftDialogVisible}
        date={date}
        entries={entries}
        doneStatesSet={doneStatesSet}
        scheduleTodo={scheduleTodo}
        planTodoForDay={planTodoForDay}
        onDismiss={dismissShiftDialog}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
  },
  columns: {
    flex: 1,
    flexDirection: "row",
  },
  plannerToolbar: {
    minHeight: 40,
    alignItems: "flex-start",
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  timelineViewport: {
    flex: 1,
  },
  timelineScroll: {
    flex: 1,
  },
  timeline: {
    position: "relative",
    marginLeft: 58,
    marginRight: 8,
  },
  hourRow: {
    position: "absolute",
    left: -58,
    right: 0,
    height: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  hourLabel: {
    width: 50,
    paddingRight: 8,
    textAlign: "right",
    fontSize: 11,
  },
  hourLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  currentTimeRow: {
    position: "absolute",
    left: -8,
    right: 0,
    height: 0,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 4,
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
  queue: {
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  queueHeader: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  queueContent: {
    padding: 6,
  },
  queueEmpty: {
    paddingHorizontal: 8,
    paddingVertical: 20,
    textAlign: "center",
  },
  dropPreview: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 30,
    marginTop: -15,
    borderWidth: 1,
    borderRadius: 5,
    justifyContent: "center",
    zIndex: 3,
  },
  dropPreviewLabel: {
    paddingHorizontal: 6,
    fontSize: 11,
    fontWeight: "600",
  },
  dragGhost: {
    position: "absolute",
    left: 0,
    top: 0,
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderRadius: 7,
    justifyContent: "center",
    zIndex: 20,
    elevation: 8,
  },
});

export default DayPlannerView;
