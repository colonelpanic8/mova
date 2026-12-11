import { StatePill } from "@/components/StatePill";
import { useTodoRowEditing } from "@/hooks/useTodoEditing";
import { DateRelevance, Todo } from "@/services/api";
import { getTodoKey } from "@/utils/todoKey";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo } from "react";
import {
  GestureResponderEvent,
  PanResponder,
  PanResponderGestureState,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { ActivityIndicator, Text, useTheme } from "react-native-paper";

export type PlannerEntry = Todo & {
  completedAt?: string | null;
  dateRelevance?: DateRelevance;
};

function isHorizontalDrag(gesture: PanResponderGestureState): boolean {
  return (
    Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy)
  );
}

function isDragGesture(
  gesture: PanResponderGestureState,
  dragAxis: "horizontal" | "any",
): boolean {
  if (dragAxis === "horizontal") return isHorizontalDrag(gesture);
  return Math.hypot(gesture.dx, gesture.dy) > 6;
}

export const PlannerCard = React.memo(function PlannerCard({
  todo,
  completed = false,
  dragging = false,
}: {
  todo: PlannerEntry;
  completed?: boolean;
  dragging?: boolean;
}) {
  const router = useRouter();
  const theme = useTheme();
  const key = getTodoKey(todo);
  const { isCompleting, isUpdating, handleTodoPress } = useTodoRowEditing(key);

  const openTodo = useCallback(() => {
    router.push({ pathname: "/edit", params: { todo: JSON.stringify(todo) } });
  }, [router, todo]);

  const onStatePress = useCallback(() => {
    handleTodoPress(todo);
  }, [handleTodoPress, todo]);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surfaceVariant,
          borderLeftColor: theme.colors.primary,
          opacity: completed || dragging ? 0.55 : 1,
        },
      ]}
    >
      {todo.todo ? (
        <StatePill
          state={todo.todo}
          selected={false}
          onPress={onStatePress}
          loading={isCompleting}
        />
      ) : null}
      <Pressable
        onPress={openTodo}
        accessibilityRole="button"
        accessibilityLabel={todo.title}
        style={styles.cardTitleButton}
      >
        <Text style={styles.cardTitle} numberOfLines={2}>
          {todo.title}
        </Text>
      </Pressable>
      {isUpdating ? <ActivityIndicator size={14} /> : null}
    </View>
  );
});

export const DraggablePlannerCard = React.memo(function DraggablePlannerCard({
  todo,
  dragging,
  dragAxis,
  testID,
  accessibilityHint,
  onDragStart,
  onDragMove,
  onDragEnd,
}: {
  todo: PlannerEntry;
  dragging: boolean;
  dragAxis: "horizontal" | "any";
  testID: string;
  accessibilityHint: string;
  onDragStart: (todo: PlannerEntry, pageX: number, pageY: number) => void;
  onDragMove: (pageX: number, pageY: number) => void;
  onDragEnd: (pageX: number, pageY: number) => void;
}) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (
          _event: GestureResponderEvent,
          gesture: PanResponderGestureState,
        ) => isDragGesture(gesture, dragAxis),
        onMoveShouldSetPanResponderCapture: (
          _event: GestureResponderEvent,
          gesture: PanResponderGestureState,
        ) => isDragGesture(gesture, dragAxis),
        onPanResponderGrant: (event) => {
          onDragStart(todo, event.nativeEvent.pageX, event.nativeEvent.pageY);
        },
        onPanResponderMove: (event) => {
          onDragMove(event.nativeEvent.pageX, event.nativeEvent.pageY);
        },
        onPanResponderRelease: (event) => {
          onDragEnd(event.nativeEvent.pageX, event.nativeEvent.pageY);
        },
        onPanResponderTerminate: (event) => {
          onDragEnd(event.nativeEvent.pageX, event.nativeEvent.pageY);
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [dragAxis, onDragEnd, onDragMove, onDragStart, todo],
  );

  return (
    <View
      {...responder.panHandlers}
      testID={testID}
      accessibilityHint={accessibilityHint}
    >
      <PlannerCard todo={todo} dragging={dragging} />
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    minHeight: 36,
    marginVertical: 2,
    marginHorizontal: 2,
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderLeftWidth: 3,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardTitle: {
    fontSize: 12,
  },
  cardTitleButton: {
    flex: 1,
  },
});
