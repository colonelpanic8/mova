import { DateRange, useFilters } from "@/context/FilterContext";
import { useTemplates } from "@/context/TemplatesContext";
import React, { useCallback, useMemo } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import {
  ActivityIndicator,
  Divider,
  IconButton,
  Modal,
  Portal,
  Switch,
  Text,
  useTheme,
} from "react-native-paper";

interface FilterModalProps {
  visible: boolean;
  onDismiss: () => void;
}

interface FilterOptionProps {
  label: string;
  selected: boolean;
  excluded?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  testID?: string;
}

const FilterOption = React.memo(function FilterOption({
  label,
  selected,
  excluded,
  onPress,
  onLongPress,
  testID,
}: FilterOptionProps) {
  const theme = useTheme();

  let backgroundColor = "transparent";
  let textColor = theme.colors.onSurface;
  let borderColor = theme.colors.outline;

  if (selected) {
    if (excluded) {
      backgroundColor = theme.colors.errorContainer;
      textColor = theme.colors.onErrorContainer;
      borderColor = theme.colors.error;
    } else {
      backgroundColor = theme.colors.primaryContainer;
      textColor = theme.colors.onPrimaryContainer;
      borderColor = theme.colors.primary;
    }
  }

  return (
    <TouchableOpacity
      testID={testID}
      style={[styles.option, { backgroundColor, borderColor }]}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <Text style={{ color: textColor }}>
        {excluded ? `NOT ${label}` : label}
      </Text>
    </TouchableOpacity>
  );
});

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text
        variant="labelLarge"
        style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}
      >
        {title}
      </Text>
      <View style={styles.optionsGrid}>{children}</View>
    </View>
  );
}

export function FilterModal({ visible, onDismiss }: FilterModalProps) {
  if (!visible) return null;
  return <FilterModalContent onDismiss={onDismiss} />;
}

function FilterModalContent({ onDismiss }: { onDismiss: () => void }) {
  const theme = useTheme();
  const { filterOptions, isLoading } = useTemplates();
  const {
    filters,
    addTagFilter,
    removeTagFilter,
    addStateFilter,
    removeStateFilter,
    addPriorityFilter,
    removePriorityFilter,
    setDateRangeFilter,
    addCategoryFilter,
    removeCategoryFilter,
    setShowHabits,
  } = useFilters();

  const includedTagSet = useMemo(
    () => new Set(filters.tags.include),
    [filters.tags.include],
  );
  const excludedTagSet = useMemo(
    () => new Set(filters.tags.exclude),
    [filters.tags.exclude],
  );
  const stateSet = useMemo(() => new Set(filters.states), [filters.states]);
  const prioritySet = useMemo(
    () => new Set(filters.priorities),
    [filters.priorities],
  );
  const categorySet = useMemo(
    () => new Set(filters.categories),
    [filters.categories],
  );

  const handleTagPress = useCallback(
    (tag: string) => {
      if (includedTagSet.has(tag) || excludedTagSet.has(tag)) {
        removeTagFilter(tag);
      } else {
        addTagFilter(tag, false);
      }
    },
    [includedTagSet, excludedTagSet, addTagFilter, removeTagFilter],
  );

  const handleTagLongPress = useCallback(
    (tag: string) => {
      if (excludedTagSet.has(tag)) {
        removeTagFilter(tag);
      } else {
        addTagFilter(tag, true);
      }
    },
    [excludedTagSet, addTagFilter, removeTagFilter],
  );

  const handleStatePress = useCallback(
    (state: string) => {
      if (stateSet.has(state)) {
        removeStateFilter(state);
      } else {
        addStateFilter(state);
      }
    },
    [stateSet, addStateFilter, removeStateFilter],
  );

  const handlePriorityPress = useCallback(
    (priority: string) => {
      if (prioritySet.has(priority)) {
        removePriorityFilter(priority);
      } else {
        addPriorityFilter(priority);
      }
    },
    [prioritySet, addPriorityFilter, removePriorityFilter],
  );

  const handleDateRangePress = useCallback(
    (range: DateRange) => {
      const currentRange = filters.dateRange;
      if (typeof currentRange === "string" && currentRange === range) {
        setDateRangeFilter(null);
      } else if (range === currentRange) {
        setDateRangeFilter(null);
      } else {
        setDateRangeFilter(range);
      }
    },
    [filters.dateRange, setDateRangeFilter],
  );

  const handleCategoryPress = useCallback(
    (category: string) => {
      if (categorySet.has(category)) {
        removeCategoryFilter(category);
      } else {
        addCategoryFilter(category);
      }
    },
    [categorySet, addCategoryFilter, removeCategoryFilter],
  );

  const isDateRangeSelected = (range: string) => {
    return typeof filters.dateRange === "string" && filters.dateRange === range;
  };

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.modal,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <View style={styles.header}>
          <Text variant="titleLarge">Add Filter</Text>
          <IconButton
            icon="close"
            onPress={onDismiss}
            testID="filterModalClose"
          />
        </View>
        <Divider />

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : (
          <ScrollView style={styles.scrollView}>
            {/* Habits Toggle */}
            <View style={styles.toggleSection}>
              <Text
                variant="labelLarge"
                style={{ color: theme.colors.onSurfaceVariant }}
              >
                Show Habits
              </Text>
              <Switch
                value={filters.showHabits}
                onValueChange={setShowHabits}
                testID="filterShowHabits"
              />
            </View>
            <Divider style={{ marginBottom: 16 }} />

            {/* Tags Section */}
            {filterOptions?.tags && filterOptions.tags.length > 0 && (
              <Section title="Tags (long press to exclude)">
                {filterOptions.tags.map((tag) => (
                  <FilterOption
                    key={tag}
                    label={`:${tag}:`}
                    selected={
                      includedTagSet.has(tag) || excludedTagSet.has(tag)
                    }
                    excluded={excludedTagSet.has(tag)}
                    onPress={() => handleTagPress(tag)}
                    onLongPress={() => handleTagLongPress(tag)}
                    testID={`filterTag-${tag}`}
                  />
                ))}
              </Section>
            )}

            {/* TODO States Section */}
            {filterOptions?.todoStates &&
              filterOptions.todoStates.length > 0 && (
                <Section title="TODO State">
                  {filterOptions.todoStates.map((state) => (
                    <FilterOption
                      key={state}
                      label={state}
                      selected={stateSet.has(state)}
                      onPress={() => handleStatePress(state)}
                      testID={`filterState-${state}`}
                    />
                  ))}
                </Section>
              )}

            {/* Priority Section */}
            {filterOptions?.priorities &&
              filterOptions.priorities.length > 0 && (
                <Section title="Priority">
                  {filterOptions.priorities.map((priority) => (
                    <FilterOption
                      key={priority}
                      label={`[#${priority}]`}
                      selected={prioritySet.has(priority)}
                      onPress={() => handlePriorityPress(priority)}
                      testID={`filterPriority-${priority}`}
                    />
                  ))}
                </Section>
              )}

            {/* Date Range Section */}
            <Section title="Date Range">
              <FilterOption
                label="Today"
                selected={isDateRangeSelected("today")}
                onPress={() => handleDateRangePress("today")}
                testID="filterDateToday"
              />
              <FilterOption
                label="This Week"
                selected={isDateRangeSelected("week")}
                onPress={() => handleDateRangePress("week")}
                testID="filterDateWeek"
              />
              <FilterOption
                label="Overdue"
                selected={isDateRangeSelected("overdue")}
                onPress={() => handleDateRangePress("overdue")}
                testID="filterDateOverdue"
              />
            </Section>

            {/* Category Section */}
            {filterOptions?.categories &&
              filterOptions.categories.length > 0 && (
                <Section title="Category">
                  {filterOptions.categories.map((category) => (
                    <FilterOption
                      key={category}
                      label={category}
                      selected={categorySet.has(category)}
                      onPress={() => handleCategoryPress(category)}
                      testID={`filterCategory-${category}`}
                    />
                  ))}
                </Section>
              )}
          </ScrollView>
        )}
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    margin: 20,
    borderRadius: 12,
    maxHeight: "80%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
  },
  scrollView: {
    padding: 16,
  },
  loading: {
    padding: 40,
    alignItems: "center",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  option: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  toggleSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
});
