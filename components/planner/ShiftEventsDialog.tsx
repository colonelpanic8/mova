import { PlatformDatePicker } from "@/components/PlatformDatePicker";
import { PlannerEntry } from "@/components/planner/PlannerCard";
import { Timestamp, Todo } from "@/services/api";
import {
  buildScheduledTimestamp,
  getPlannerTime,
  ScheduleTime,
  scheduleTimeToMinutes,
  shiftScheduleDateTime,
} from "@/utils/dayPlanning";
import { isHabitTodo } from "@/utils/habits";
import { formatTime } from "@/utils/timeFormatting";
import { useCallback, useMemo, useState } from "react";
import { StyleSheet } from "react-native";
import { Button, Dialog, Portal, Text, useTheme } from "react-native-paper";

interface ShiftCandidate {
  entry: PlannerEntry;
  shiftedDate: string;
  shiftedTime: ScheduleTime;
}

function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} hr`;
  return `${hours} hr ${minutes} min`;
}

function timeOnDate(date: string, time: ScheduleTime): Date {
  return new Date(
    `${date}T${String(time.hours).padStart(2, "0")}:${String(time.minutes).padStart(2, "0")}:00`,
  );
}

function timeFromMinutes(totalMinutes: number): ScheduleTime {
  const clampedMinutes = Math.max(0, Math.min(24 * 60 - 1, totalMinutes));
  return {
    hours: Math.floor(clampedMinutes / 60),
    minutes: clampedMinutes % 60,
  };
}

export interface ShiftEventsDialogProps {
  visible: boolean;
  date: string;
  entries: PlannerEntry[];
  doneStatesSet: ReadonlySet<string>;
  scheduleTodo: (todo: Todo, timestamp: Timestamp) => Promise<void>;
  planTodoForDay: (
    todo: Todo,
    date: string,
    time: ScheduleTime,
  ) => Promise<void>;
  onDismiss: () => void;
}

export function ShiftEventsDialog(props: ShiftEventsDialogProps) {
  if (!props.visible) return null;
  return <ShiftEventsDialogContent {...props} />;
}

function ShiftEventsDialogContent({
  date,
  entries,
  doneStatesSet,
  scheduleTodo,
  planTodoForDay,
  onDismiss,
}: ShiftEventsDialogProps) {
  const theme = useTheme();
  const [shiftTimePicker, setShiftTimePicker] = useState<
    "cutoff" | "target" | null
  >(null);
  const [shiftCutoff, setShiftCutoff] = useState<ScheduleTime>({
    hours: 12,
    minutes: 0,
  });
  const [shiftTarget, setShiftTarget] = useState<ScheduleTime>({
    hours: 12,
    minutes: 15,
  });
  const [shifting, setShifting] = useState(false);

  const affectedShiftEntries = useMemo(() => {
    const cutoffMinutes = scheduleTimeToMinutes(shiftCutoff);

    return entries.reduce<{ entry: PlannerEntry; time: ScheduleTime }[]>(
      (affected, entry) => {
        if (entry.completedAt || doneStatesSet.has(entry.todo)) {
          return affected;
        }
        const time = getPlannerTime(entry, date);
        if (!time || scheduleTimeToMinutes(time) < cutoffMinutes) {
          return affected;
        }
        affected.push({ entry, time });
        return affected;
      },
      [],
    );
  }, [date, entries, doneStatesSet, shiftCutoff]);

  const shiftDeltaMinutes =
    scheduleTimeToMinutes(shiftTarget) - scheduleTimeToMinutes(shiftCutoff);

  const shiftCandidates = useMemo(
    () =>
      affectedShiftEntries.reduce<ShiftCandidate[]>((candidates, item) => {
        const shifted = shiftScheduleDateTime(
          date,
          item.time,
          shiftDeltaMinutes,
        );
        if (shifted) {
          candidates.push({
            entry: item.entry,
            shiftedDate: shifted.date,
            shiftedTime: shifted.time,
          });
        }
        return candidates;
      }, []),
    [affectedShiftEntries, date, shiftDeltaMinutes],
  );

  const canConfirmShift =
    shiftDeltaMinutes !== 0 && affectedShiftEntries.length > 0;
  const crossDayShiftCount = shiftCandidates.filter(
    ({ shiftedDate }) => shiftedDate !== date,
  ).length;

  const handleShiftTimeSelected = useCallback(
    (selectedTime: Date) => {
      const selected = {
        hours: selectedTime.getHours(),
        minutes: selectedTime.getMinutes(),
      };
      if (shiftTimePicker === "cutoff") {
        const currentDelta = shiftDeltaMinutes || 15;
        setShiftCutoff(selected);
        setShiftTarget(
          timeFromMinutes(scheduleTimeToMinutes(selected) + currentDelta),
        );
      } else if (shiftTimePicker === "target") {
        setShiftTarget(selected);
      }
      setShiftTimePicker(null);
    },
    [shiftDeltaMinutes, shiftTimePicker],
  );

  const handleDismiss = useCallback(() => {
    if (shifting) return;
    setShiftTimePicker(null);
    onDismiss();
  }, [shifting, onDismiss]);

  const confirmShift = useCallback(async () => {
    if (!canConfirmShift || shifting) return;
    setShifting(true);
    try {
      await Promise.all(
        shiftCandidates.map(({ entry, shiftedDate, shiftedTime }) =>
          isHabitTodo(entry)
            ? planTodoForDay(entry, shiftedDate, shiftedTime)
            : scheduleTodo(
                entry,
                buildScheduledTimestamp(entry, shiftedDate, shiftedTime),
              ),
        ),
      );
      onDismiss();
    } finally {
      setShifting(false);
    }
  }, [
    canConfirmShift,
    onDismiss,
    planTodoForDay,
    scheduleTodo,
    shiftCandidates,
    shifting,
  ]);

  return (
    <>
      <Portal>
        <Dialog visible onDismiss={handleDismiss} testID="plannerShiftDialog">
          <Dialog.Title>Shift events</Dialog.Title>
          <Dialog.Content>
            <Text variant="labelLarge">Move events at or after</Text>
            <Button
              mode="outlined"
              icon="clock-outline"
              onPress={() => setShiftTimePicker("cutoff")}
              style={styles.shiftTimeButton}
              testID="plannerShiftCutoffButton"
            >
              {formatTime(shiftCutoff.hours, shiftCutoff.minutes)}
            </Button>

            <Text variant="labelLarge">Shift that time to</Text>
            <Button
              mode="outlined"
              icon="clock-fast"
              onPress={() => setShiftTimePicker("target")}
              style={styles.shiftTimeButton}
              testID="plannerShiftTargetButton"
            >
              {formatTime(shiftTarget.hours, shiftTarget.minutes)}
            </Button>

            <Text
              variant="bodyMedium"
              style={{ color: theme.colors.onSurfaceVariant }}
              testID="plannerShiftSummary"
            >
              {affectedShiftEntries.length === 0
                ? "No unfinished timed events are at or after this cutoff."
                : shiftDeltaMinutes === 0
                  ? "Choose a different target time to shift these events."
                  : `${shiftCandidates.length} unfinished ${
                      shiftCandidates.length === 1 ? "event" : "events"
                    } at or after ${formatTime(
                      shiftCutoff.hours,
                      shiftCutoff.minutes,
                    )} will move ${formatDuration(
                      Math.abs(shiftDeltaMinutes),
                    )} ${shiftDeltaMinutes > 0 ? "later" : "earlier"}.${
                      crossDayShiftCount > 0
                        ? ` ${crossDayShiftCount} will move to another day.`
                        : ""
                    }`}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button disabled={shifting} onPress={handleDismiss}>
              Cancel
            </Button>
            <Button
              loading={shifting}
              disabled={shifting || !canConfirmShift}
              onPress={() => void confirmShift()}
              testID="plannerShiftConfirmButton"
            >
              Confirm shift
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {shiftTimePicker !== null && (
        <PlatformDatePicker
          mode="time"
          visible
          value={timeOnDate(
            date,
            shiftTimePicker === "target" ? shiftTarget : shiftCutoff,
          )}
          onChange={handleShiftTimeSelected}
          onDismiss={() => setShiftTimePicker(null)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  shiftTimeButton: {
    alignSelf: "flex-start",
    marginTop: 6,
    marginBottom: 18,
  },
});
