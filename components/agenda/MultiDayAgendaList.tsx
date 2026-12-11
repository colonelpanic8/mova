import { TodoItem } from "@/components/TodoItem";
import { AgendaEntry, Todo } from "@/services/api";
import { MultiDaySectionItem, toDoneStatesSet } from "@/utils/habitAgenda";
import { isHabitTodo } from "@/utils/habits";
import { getTodoKey } from "@/utils/todoKey";
import React, { useCallback } from "react";
import {
  RefreshControl,
  SectionList,
  SectionListRenderItemInfo,
  StyleSheet,
  View,
} from "react-native";
import { Text, useTheme } from "react-native-paper";

interface MultiDayAgendaListProps {
  sections: MultiDaySectionItem[];
  doneStates: readonly string[] | ReadonlySet<string>;
  /** Habit completion check for a given date (graph/miniGraph resolution). */
  isHabitCompletedOnDate: (entry: Todo, dateString: string) => boolean;
  refreshing: boolean;
  onRefresh: () => void;
}

const multiDayKeyExtractor = (item: AgendaEntry) => getTodoKey(item);

/**
 * The multi-day view: one sticky section per day, with completed items
 * rendered dimmed.
 */
export const MultiDayAgendaList = React.memo(function MultiDayAgendaList({
  sections,
  doneStates,
  isHabitCompletedOnDate,
  refreshing,
  onRefresh,
}: MultiDayAgendaListProps) {
  const theme = useTheme();
  const doneStatesSet = toDoneStatesSet(doneStates);

  const renderItem = useCallback(
    ({
      item,
      section,
    }: SectionListRenderItemInfo<AgendaEntry, MultiDaySectionItem>) => {
      const completed = isHabitTodo(item)
        ? isHabitCompletedOnDate(item, section.dateString)
        : Boolean(item.completedAt || doneStatesSet.has(item.todo));
      return <TodoItem todo={item} opacity={completed ? 0.6 : 1} />;
    },
    [doneStatesSet, isHabitCompletedOnDate],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: MultiDaySectionItem }) => (
      <View
        style={[
          styles.multiDaySectionHeader,
          {
            backgroundColor: section.isToday
              ? theme.colors.primaryContainer
              : theme.colors.surfaceVariant,
          },
        ]}
      >
        <Text
          variant="titleSmall"
          style={{
            color: section.isToday
              ? theme.colors.onPrimaryContainer
              : theme.colors.onSurfaceVariant,
            fontWeight: section.isToday ? "bold" : "normal",
          }}
        >
          {section.title}
          {section.isToday && " (Today)"}
        </Text>
        <Text
          variant="labelSmall"
          style={{
            color: section.isToday
              ? theme.colors.onPrimaryContainer
              : theme.colors.outline,
          }}
        >
          {section.data.length} item
          {section.data.length !== 1 && "s"}
        </Text>
      </View>
    ),
    [
      theme.colors.primaryContainer,
      theme.colors.surfaceVariant,
      theme.colors.onPrimaryContainer,
      theme.colors.onSurfaceVariant,
      theme.colors.outline,
    ],
  );

  return (
    <SectionList<AgendaEntry, MultiDaySectionItem>
      testID="multiDayList"
      sections={sections}
      keyExtractor={multiDayKeyExtractor}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      stickySectionHeadersEnabled={true}
    />
  );
});

const styles = StyleSheet.create({
  multiDaySectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
