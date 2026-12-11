import type { FilterState } from "@/context/FilterContext";
import type { Todo } from "@/types/api";
import { filterTodos } from "@/utils/filterTodos";

const baseFilters: FilterState = {
  tags: { include: [], exclude: [] },
  states: [],
  priorities: [],
  dateRange: null,
  files: [],
  categories: [],
  showHabits: true,
};

function makeTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    todo: "TODO",
    title: "Task",
    tags: null,
    level: 1,
    scheduled: null,
    deadline: null,
    priority: null,
    file: "/org/inbox.org",
    pos: 1,
    id: null,
    olpath: null,
    notifyBefore: null,
    category: null,
    effectiveCategory: null,
    ...overrides,
  };
}

describe("filterTodos", () => {
  it("returns the original array reference when no filters are active", () => {
    const todos = [makeTodo({ title: "A" }), makeTodo({ title: "B" })];
    expect(filterTodos(todos, baseFilters)).toBe(todos);
  });

  it("filters by include and exclude tags", () => {
    const todos = [
      makeTodo({ title: "Work", tags: ["work", "urgent"] }),
      makeTodo({ title: "Work muted", tags: ["work", "someday"] }),
      makeTodo({ title: "Home", tags: ["home"] }),
    ];

    const filtered = filterTodos(todos, {
      ...baseFilters,
      tags: { include: ["work"], exclude: ["someday"] },
    });
    expect(filtered.map((t) => t.title)).toEqual(["Work"]);
  });

  it("filters by state, priority, file, category (case-insensitive), and habits", () => {
    const todos = [
      makeTodo({
        title: "Match",
        todo: "NEXT",
        priority: "A",
        file: "/org/projects.org",
        effectiveCategory: "Projects",
      }),
      makeTodo({
        title: "Habit",
        todo: "NEXT",
        priority: "A",
        file: "/org/projects.org",
        effectiveCategory: "Projects",
        isWindowHabit: true,
      }),
      makeTodo({
        title: "Wrong priority",
        todo: "NEXT",
        priority: "C",
        file: "/org/projects.org",
        effectiveCategory: "Projects",
      }),
    ];

    const filtered = filterTodos(todos, {
      ...baseFilters,
      states: ["NEXT"],
      priorities: ["A"],
      files: ["projects.org"],
      categories: ["projects"],
      showHabits: false,
    });
    expect(filtered.map((t) => t.title)).toEqual(["Match"]);
  });

  it("filters by today, overdue, and custom date ranges", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-08-15T12:00:00"));
    try {
      const todos = [
        makeTodo({ title: "Past", scheduled: { date: "2026-08-14" } }),
        makeTodo({ title: "Today", scheduled: { date: "2026-08-15" } }),
        makeTodo({ title: "Future", deadline: { date: "2026-08-20" } }),
        makeTodo({ title: "Undated" }),
      ];

      expect(
        filterTodos(todos, { ...baseFilters, dateRange: "today" }).map(
          (t) => t.title,
        ),
      ).toEqual(["Today"]);

      expect(
        filterTodos(todos, { ...baseFilters, dateRange: "overdue" }).map(
          (t) => t.title,
        ),
      ).toEqual(["Past"]);

      expect(
        filterTodos(todos, {
          ...baseFilters,
          dateRange: {
            start: new Date("2026-08-15T00:00:00"),
            end: new Date("2026-08-20T00:00:00"),
          },
        }).map((t) => t.title),
      ).toEqual(["Today", "Future"]);
    } finally {
      jest.useRealTimers();
    }
  });
});
