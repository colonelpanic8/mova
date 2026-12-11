import { HabitGraph } from "@/components/HabitGraph";
import { LinkifiedText } from "@/components/LinkifiedText";
import { StatePill } from "@/components/StatePill";
import { useColorPalette } from "@/context/ColorPaletteContext";
import { useTemplates } from "@/context/TemplatesContext";
import { useEffectiveDoneState } from "@/hooks/useEffectiveDoneState";
import { useTodoRowEditing } from "@/hooks/useTodoEditing";
import { Todo } from "@/services/api";
import { PriorityLevel } from "@/types/colors";
import { withAlpha } from "@/utils/color";
import { getTodayDateString } from "@/utils/dateFormatting";
import { toDoneStatesSet } from "@/utils/habitAgenda";
import { formatRepeater } from "@/utils/repeaterFormatting";
import {
  formatCompletedAt,
  formatTimestampShort as formatTimestamp,
} from "@/utils/timeFormatting";
import { getTodoKey } from "@/utils/todoKey";
import { useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import {
  Chip,
  Divider,
  Icon,
  IconButton,
  Menu,
  Text,
  useTheme,
} from "react-native-paper";

const PRIORITY_LEVELS = new Set<string>(["A", "B", "C", "D", "E"]);
const EMPTY_DONE_STATES: readonly string[] = [];

export interface TodoItemProps {
  todo: Todo & { completedAt?: string | null };
  opacity?: number;
}

export const TodoItem = React.memo(function TodoItem({
  todo,
  opacity = 1,
}: TodoItemProps) {
  const router = useRouter();
  const theme = useTheme();
  const { getActionColor, getPriorityColor } = useColorPalette();
  const key = getTodoKey(todo);
  const {
    isCompleting,
    isUpdating,
    isDeleting,
    registerSwipeable,
    closeOtherSwipeables,
    handleTodoPress,
    scheduleToday,
    scheduleTomorrow,
    openScheduleModal,
    openDeadlineModal,
    openPriorityModal,
    openDeleteConfirm,
    quickComplete,
  } = useTodoRowEditing(key);
  const effectiveDoneState = useEffectiveDoneState();
  const { todoStates } = useTemplates();
  const isDone =
    !!todo.completedAt ||
    (todo.todo != null &&
      toDoneStatesSet(todoStates?.done ?? EMPTY_DONE_STATES).has(todo.todo));

  const internalRef = useRef<Swipeable>(null);
  const [menuVisible, setMenuVisible] = useState(false);

  const openMenu = useCallback(() => setMenuVisible(true), []);
  const closeMenu = useCallback(() => setMenuVisible(false), []);
  const handlePriorityPress = useCallback(
    () => openPriorityModal(todo),
    [openPriorityModal, todo],
  );

  // Tinted badge color; null for unknown priorities (falls back to neutral).
  const upperPriority = todo.priority ? todo.priority.toUpperCase() : null;
  const priorityColor =
    upperPriority && PRIORITY_LEVELS.has(upperPriority)
      ? getPriorityColor(upperPriority as PriorityLevel)
      : null;
  const scheduledOverdue =
    todo.scheduled != null &&
    !todo.completedAt &&
    todo.scheduled.date < getTodayDateString();

  // Register this row's swipeable with the editing context
  useEffect(() => {
    if (internalRef.current) {
      return registerSwipeable(key, internalRef.current);
    }
    return undefined;
  }, [key, registerSwipeable]);

  const onTodoChipPress = useCallback(() => {
    handleTodoPress(todo);
  }, [handleTodoPress, todo]);

  const handlePress = useCallback(() => {
    router.push({
      pathname: "/edit",
      params: {
        todo: JSON.stringify(todo),
      },
    });
  }, [router, todo]);

  // Close all other swipeables when this one starts to open (from swiping)
  const handleSwipeableWillOpen = useCallback(() => {
    closeOtherSwipeables(key);
  }, [key, closeOtherSwipeables]);

  // Create a unique suffix for testIDs based on todo title (sanitized for testID)
  const testIdSuffix = todo.title
    .replace(/[^a-zA-Z0-9]/g, "_")
    .substring(0, 20);

  // Define actions once, used for both swipe and menu
  const quickActions = useMemo(
    () => [
      {
        key: "complete",
        label: "Done",
        icon: "check",
        colorKey: "complete" as const,
        onPress: () => quickComplete(todo, effectiveDoneState),
      },
      {
        key: "today",
        label: "Today",
        icon: "calendar-today",
        colorKey: "today" as const,
        onPress: () => scheduleToday(todo),
      },
      {
        key: "tomorrow",
        label: "Tomorrow",
        icon: "calendar-arrow-right",
        colorKey: "tomorrow" as const,
        onPress: () => scheduleTomorrow(todo),
      },
      {
        key: "schedule",
        label: "Schedule",
        icon: "calendar",
        colorKey: "schedule" as const,
        onPress: () => openScheduleModal(todo),
      },
      {
        key: "deadline",
        label: "Deadline",
        icon: "calendar-clock",
        colorKey: "deadline" as const,
        onPress: () => openDeadlineModal(todo),
      },
      {
        key: "delete",
        label: "Delete",
        icon: "delete",
        color: theme.colors.error,
        onPress: () => openDeleteConfirm(todo),
        isDividerBefore: true,
      },
    ],
    [
      todo,
      theme.colors.error,
      effectiveDoneState,
      quickComplete,
      scheduleToday,
      scheduleTomorrow,
      openScheduleModal,
      openDeadlineModal,
      openDeleteConfirm,
    ],
  );

  // Single-press actions shown on every row, ahead of the overflow menu.
  const inlineActions = useMemo(
    () =>
      quickActions.filter((action) =>
        action.key === "complete" ? !isDone : action.key === "schedule",
      ),
    [quickActions, isDone],
  );

  const renderRightActions = useCallback(() => {
    return (
      <View style={styles.swipeActions}>
        {quickActions.map((action) => (
          <TouchableOpacity
            key={action.key}
            testID={`${action.key}ActionButton_${testIdSuffix}`}
            style={[
              styles.swipeAction,
              {
                backgroundColor:
                  action.color ?? getActionColor(action.colorKey!),
              },
            ]}
            onPress={action.onPress}
          >
            <Text style={styles.swipeActionText}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }, [testIdSuffix, getActionColor, quickActions]);

  return (
    <Swipeable
      ref={internalRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
      onSwipeableWillOpen={handleSwipeableWillOpen}
    >
      <Pressable onPress={handlePress}>
        <View
          style={[
            styles.todoItem,
            {
              borderBottomColor: theme.colors.outlineVariant,
              backgroundColor: theme.colors.background,
              opacity: isUpdating || isDeleting ? 0.6 : opacity,
            },
          ]}
        >
          <View style={styles.todoHeader}>
            {todo.todo && (
              <StatePill
                state={todo.todo}
                dimWhenUnselected={false}
                onPress={onTodoChipPress}
                loading={isCompleting}
              />
            )}
            {todo.priority && todo.priority.trim() && (
              <Chip
                mode="flat"
                compact
                onPress={handlePriorityPress}
                style={[
                  styles.priorityChip,
                  {
                    backgroundColor: priorityColor
                      ? withAlpha(priorityColor, 0.15)
                      : theme.colors.surfaceVariant,
                  },
                ]}
                textStyle={{
                  fontSize: 10,
                  fontWeight: "700",
                  color: priorityColor ?? theme.colors.onSurfaceVariant,
                }}
              >
                {upperPriority}
              </Chip>
            )}
            <LinkifiedText
              variant="bodyMedium"
              style={styles.todoTitle}
              numberOfLines={2}
            >
              {todo.title}
            </LinkifiedText>
            <View style={styles.actionCluster}>
              {inlineActions.map((action) => (
                <IconButton
                  key={action.key}
                  testID={`${action.key}InlineButton_${testIdSuffix}`}
                  icon={action.icon}
                  size={18}
                  iconColor={action.color ?? getActionColor(action.colorKey!)}
                  accessibilityLabel={action.label}
                  disabled={isUpdating || isCompleting}
                  onPress={action.onPress}
                  style={styles.actionButton}
                />
              ))}
              <Menu
                visible={menuVisible}
                onDismiss={closeMenu}
                anchor={
                  <IconButton
                    icon="dots-vertical"
                    size={18}
                    onPress={openMenu}
                    style={styles.actionButton}
                  />
                }
              >
                {menuVisible &&
                  quickActions.map((action) => (
                    <React.Fragment key={action.key}>
                      {action.isDividerBefore && <Divider />}
                      <Menu.Item
                        onPress={() => {
                          setMenuVisible(false);
                          action.onPress();
                        }}
                        title={action.label}
                        leadingIcon={action.icon}
                        titleStyle={
                          action.color ? { color: action.color } : undefined
                        }
                      />
                    </React.Fragment>
                  ))}
              </Menu>
            </View>
          </View>
          {(todo.scheduled ||
            todo.deadline ||
            todo.completedAt ||
            (todo.tags && todo.tags.length > 0)) && (
            <View style={styles.metaRow}>
              <View style={styles.metaLeft}>
                {todo.scheduled && (
                  <View style={styles.metaItem}>
                    <Text
                      style={[
                        styles.metaText,
                        {
                          color: scheduledOverdue
                            ? theme.colors.error
                            : theme.colors.primary,
                          fontWeight: scheduledOverdue ? "600" : "normal",
                        },
                      ]}
                    >
                      S: {formatTimestamp(todo.scheduled)}
                    </Text>
                    {todo.scheduled.repeater && (
                      <View style={styles.repeaterBadge}>
                        <Icon
                          source="repeat"
                          size={12}
                          color={theme.colors.primary}
                        />
                        <Text
                          style={[
                            styles.repeaterText,
                            { color: theme.colors.primary },
                          ]}
                        >
                          {formatRepeater(todo.scheduled.repeater)}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
                {todo.deadline && (
                  <View style={styles.metaItem}>
                    <Text
                      style={[styles.metaText, { color: theme.colors.error }]}
                    >
                      D: {formatTimestamp(todo.deadline)}
                    </Text>
                    {todo.deadline.repeater && (
                      <View style={styles.repeaterBadge}>
                        <Icon
                          source="repeat"
                          size={12}
                          color={theme.colors.error}
                        />
                        <Text
                          style={[
                            styles.repeaterText,
                            { color: theme.colors.error },
                          ]}
                        >
                          {formatRepeater(todo.deadline.repeater)}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
                {todo.completedAt && (
                  <View style={styles.metaItem}>
                    <Text
                      style={[styles.metaText, { color: theme.colors.outline }]}
                    >
                      Completed at {formatCompletedAt(todo.completedAt)}
                    </Text>
                  </View>
                )}
              </View>
              {todo.tags && todo.tags.length > 0 && (
                <View style={styles.tagsContainer}>
                  {todo.tags.map((tag, i) => (
                    <Text
                      key={i}
                      style={[styles.tag, { color: theme.colors.primary }]}
                    >
                      :{tag}:
                    </Text>
                  ))}
                </View>
              )}
            </View>
          )}
          {/* Habit Graph */}
          {todo.isWindowHabit && todo.habitSummary?.miniGraph && (
            <HabitGraph miniGraph={todo.habitSummary.miniGraph} />
          )}
        </View>
      </Pressable>
    </Swipeable>
  );
});

const styles = StyleSheet.create({
  todoItem: {
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  todoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  priorityChip: {
    minHeight: 24,
    justifyContent: "center",
  },
  todoTitle: {
    flex: 1,
  },
  actionCluster: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: -8,
  },
  actionButton: {
    margin: 0,
    width: 32,
    height: 32,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  metaLeft: {
    flexDirection: "row",
    gap: 12,
    flexShrink: 1,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 11,
  },
  repeaterBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  repeaterText: {
    fontSize: 10,
  },
  tagsContainer: {
    flexDirection: "row",
    flexWrap: "nowrap",
    gap: 4,
    marginLeft: 8,
    flexShrink: 0,
  },
  tag: {
    fontSize: 12,
    fontFamily: "monospace",
  },
  swipeActions: {
    flexDirection: "row",
    alignItems: "stretch",
    width: "100%",
    paddingHorizontal: 4,
  },
  swipeAction: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 4,
    marginHorizontal: 2,
    borderRadius: 10,
  },
  swipeActionText: {
    color: "white",
    fontSize: 11,
    fontWeight: "600",
  },
});

export default TodoItem;
