import { DateRange, FilterState } from "@/context/FilterContext";
import { Todo } from "@/services/api";
import { formatLocalDate, getTodayDateString } from "@/utils/dateFormatting";
import { isHabitTodo } from "@/utils/habits";

interface CompiledDateFilter {
  mode: "exact" | "before" | "range";
  exact?: string;
  before?: string;
  start?: string | null;
  end?: string | null;
}

function getStartOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day;
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getEndOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() + (6 - day);
  d.setDate(diff);
  d.setHours(23, 59, 59, 999);
  return d;
}

function compileDateRange(dateRange: DateRange): CompiledDateFilter | null {
  if (!dateRange) return null;

  if (dateRange === "today") {
    return { mode: "exact", exact: getTodayDateString() };
  }

  if (dateRange === "overdue") {
    return { mode: "before", before: getTodayDateString() };
  }

  if (dateRange === "week") {
    const now = new Date();
    return {
      mode: "range",
      start: formatLocalDate(getStartOfWeek(now)),
      end: formatLocalDate(getEndOfWeek(now)),
    };
  }

  if (typeof dateRange === "object") {
    const { start, end } = dateRange;
    if (!start && !end) return null;
    return {
      mode: "range",
      start: start ? formatLocalDate(start) : null,
      end: end ? formatLocalDate(end) : null,
    };
  }

  return null;
}

function matchesCompiledDateRange(
  todo: Todo,
  compiled: CompiledDateFilter,
): boolean {
  const todoDate = todo.scheduled?.date || todo.deadline?.date || null;
  if (!todoDate) {
    return false;
  }

  if (compiled.mode === "exact") {
    return todoDate === compiled.exact;
  }

  if (compiled.mode === "before") {
    return todoDate < compiled.before!;
  }

  if (compiled.start && todoDate < compiled.start) {
    return false;
  }
  if (compiled.end && todoDate > compiled.end) {
    return false;
  }
  return true;
}

export function filterTodos<T extends Todo>(
  todos: T[],
  filters: FilterState,
): T[] {
  // If no filters active, return all todos unchanged
  const hasIncludeTags = filters.tags.include.length > 0;
  const hasExcludeTags = filters.tags.exclude.length > 0;
  const hasStates = filters.states.length > 0;
  const hasPriorities = filters.priorities.length > 0;
  const hasDateRange = filters.dateRange !== null;
  const hasFiles = filters.files.length > 0;
  const hasCategories = filters.categories.length > 0;
  const hideHabits = !filters.showHabits;

  if (
    !hasIncludeTags &&
    !hasExcludeTags &&
    !hasStates &&
    !hasPriorities &&
    !hasDateRange &&
    !hasFiles &&
    !hasCategories &&
    !hideHabits
  ) {
    return todos;
  }

  // Precompute Sets and date bounds once outside the filter loop.
  const includeTagsSet = hasIncludeTags ? new Set(filters.tags.include) : null;
  const excludeTagsSet = hasExcludeTags ? new Set(filters.tags.exclude) : null;
  const statesSet = hasStates ? new Set(filters.states) : null;
  const prioritiesSet = hasPriorities ? new Set(filters.priorities) : null;
  const categoriesSet = hasCategories
    ? new Set(filters.categories.map((cat) => cat.toLowerCase()))
    : null;
  const compiledDateRange = hasDateRange
    ? compileDateRange(filters.dateRange)
    : null;
  const filterFiles = hasFiles ? filters.files : null;

  return todos.filter((todo) => {
    // Filter out habits if showHabits is false
    if (hideHabits && isHabitTodo(todo)) {
      return false;
    }

    // Tag include filter: todo must have at least one of the included tags
    if (includeTagsSet) {
      const todoTags = todo.tags;
      if (!todoTags || todoTags.length === 0) return false;
      let matched = false;
      for (let i = 0; i < todoTags.length; i++) {
        if (includeTagsSet.has(todoTags[i])) {
          matched = true;
          break;
        }
      }
      if (!matched) return false;
    }

    // Tag exclude filter: todo must not have any of the excluded tags
    if (excludeTagsSet) {
      const todoTags = todo.tags;
      if (todoTags && todoTags.length > 0) {
        for (let i = 0; i < todoTags.length; i++) {
          if (excludeTagsSet.has(todoTags[i])) {
            return false;
          }
        }
      }
    }

    // State filter: todo state must be one of the selected states
    if (statesSet && !statesSet.has(todo.todo)) {
      return false;
    }

    // Priority filter: todo priority must be one of the selected priorities
    if (
      prioritiesSet &&
      (!todo.priority || !prioritiesSet.has(todo.priority))
    ) {
      return false;
    }

    // Date range filter (pre-compiled bounds; zero per-item Date allocations)
    if (compiledDateRange) {
      if (!matchesCompiledDateRange(todo, compiledDateRange)) return false;
    }

    // File filter: todo file must match one of the selected files
    if (filterFiles) {
      const file = todo.file;
      if (!file) return false;
      let matched = false;
      for (let i = 0; i < filterFiles.length; i++) {
        if (file.includes(filterFiles[i])) {
          matched = true;
          break;
        }
      }
      if (!matched) return false;
    }

    // Category filter - uses effectiveCategory field from API
    if (categoriesSet) {
      const todoCategory = (todo.effectiveCategory || "").toLowerCase();
      if (!categoriesSet.has(todoCategory)) return false;
    }

    return true;
  });
}
