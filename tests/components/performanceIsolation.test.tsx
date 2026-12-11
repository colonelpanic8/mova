import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render } from "@testing-library/react-native";
import React from "react";
import { Pressable, Text } from "react-native";
import { MD3LightTheme, PaperProvider } from "react-native-paper";

import { HabitGraph } from "@/components/HabitGraph";
import {
  AppSnackbar,
  SnackbarProvider,
  useSnackbar,
} from "@/context/SnackbarContext";
import { TodoEditingProvider, useTodoRowEditing } from "@/hooks/useTodoEditing";
import type { MiniGraphEntry, Todo, WindowSpecStatus } from "@/types/api";
import { getTodoKey } from "@/utils/todoKey";

const mockApi = {
  setTodoState: jest.fn(),
  updateTodo: jest.fn(),
  deleteTodo: jest.fn(),
};

jest.mock("@/context/ApiContext", () => ({
  useApi: () => mockApi,
}));

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    apiUrl: "http://test.local",
    username: "tester",
    isAuthenticated: true,
  }),
}));

jest.mock("@/context/SettingsContext", () => ({
  useSettings: () => ({
    quickScheduleIncludeTime: false,
    useClientCompletionTime: false,
    extendTodayUntilHour: 0,
  }),
}));

jest.mock("@/hooks/useHabitConfig", () => ({
  useHabitConfig: () => ({
    config: null,
    isLoading: false,
    error: null,
    colors: { conforming: "#00B0FF", notConforming: "#F44336" },
    glyphs: { completionNeededToday: "☐", completed: "✓", nextRequired: "☐" },
    refetch: jest.fn(),
    ensureFresh: jest.fn(),
  }),
}));

function makeTodo(id: string, title: string): Todo {
  return {
    id,
    title,
    todo: "TODO",
    tags: null,
    level: 1,
    scheduled: null,
    deadline: null,
    priority: null,
    file: "/test.org",
    pos: 1,
    olpath: null,
    notifyBefore: null,
    category: null,
    effectiveCategory: null,
  };
}

describe("Performance isolation invariants", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("does not re-render useSnackbar consumers when snackbar shows or dismisses", () => {
    let consumerRenders = 0;
    let triggerShow!: (msg: string) => void;
    let triggerDismiss!: () => void;

    const Consumer = React.memo(function Consumer() {
      consumerRenders += 1;
      const { showSnackbar, dismissSnackbar } = useSnackbar();
      triggerShow = showSnackbar;
      triggerDismiss = dismissSnackbar;
      return <Text>consumer</Text>;
    });

    render(
      <PaperProvider theme={MD3LightTheme}>
        <SnackbarProvider>
          <Consumer />
          <AppSnackbar />
        </SnackbarProvider>
      </PaperProvider>,
    );

    expect(consumerRenders).toBe(1);

    act(() => {
      triggerShow("Saved!");
    });
    expect(consumerRenders).toBe(1);

    act(() => {
      triggerDismiss();
    });
    expect(consumerRenders).toBe(1);
  });

  it("re-renders only the mutated todo row when a mutation runs", async () => {
    let resolveMutation!: (value: {
      status: string;
      oldState: string;
      newState: string;
    }) => void;
    mockApi.setTodoState.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMutation = resolve;
        }),
    );

    const todoA = makeTodo("todo-a", "Alpha");
    const todoB = makeTodo("todo-b", "Beta");
    const renderCounts = { "todo-a": 0, "todo-b": 0 };

    const Row = React.memo(function Row({ todo }: { todo: Todo }) {
      const key = getTodoKey(todo) as "todo-a" | "todo-b";
      renderCounts[key] += 1;
      const { isCompleting, quickComplete } = useTodoRowEditing(key);
      return (
        <Pressable
          testID={`complete-${key}`}
          onPress={() => quickComplete(todo, "DONE")}
        >
          <Text>{isCompleting ? `${todo.title}:loading` : todo.title}</Text>
        </Pressable>
      );
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });

    const { getByTestId, getByText } = render(
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={MD3LightTheme}>
          <SnackbarProvider>
            <TodoEditingProvider>
              <Row todo={todoA} />
              <Row todo={todoB} />
            </TodoEditingProvider>
          </SnackbarProvider>
        </PaperProvider>
      </QueryClientProvider>,
    );

    expect(renderCounts["todo-a"]).toBe(1);
    expect(renderCounts["todo-b"]).toBe(1);

    act(() => {
      fireEvent.press(getByTestId("complete-todo-a"));
    });

    expect(getByText("Alpha:loading")).toBeTruthy();
    expect(renderCounts["todo-a"]).toBe(2);
    // Sibling row must NOT re-render when todo-a mutates.
    expect(renderCounts["todo-b"]).toBe(1);

    await act(async () => {
      resolveMutation({
        status: "completed",
        oldState: "TODO",
        newState: "DONE",
      });
    });

    expect(getByText("Alpha")).toBeTruthy();
    expect(renderCounts["todo-a"]).toBe(3);
    // Sibling row still untouched even after completion and snackbar display.
    expect(renderCounts["todo-b"]).toBe(1);
  });

  it("batches HabitGraph cell layout measurements into a single state update", () => {
    const miniGraph: MiniGraphEntry[] = [
      { date: "2026-08-10", conformingRatio: 1, completed: true },
      { date: "2026-08-11", conformingRatio: 1, completed: true },
      {
        date: "2026-08-12",
        conformingRatio: 0.5,
        completed: false,
        completionNeededToday: true,
      },
    ];
    const windowSpecsStatus: WindowSpecStatus[] = [
      {
        conformingRatio: 1,
        completionsInWindow: 2,
        targetRepetitions: 2,
        duration: { days: 3 },
        conformingValue: 1,
        windowStart: "2026-08-10T00:00:00",
        windowEnd: "2026-08-13T00:00:00",
      },
    ];

    // Without windowSpecsStatus, no cell should attach an onLayout handler.
    const withoutBars = render(
      <PaperProvider theme={MD3LightTheme}>
        <HabitGraph miniGraph={miniGraph} />
      </PaperProvider>,
    );
    const graphNodeWithoutBars = withoutBars.getByTestId("habit-graph");
    const layoutNodesWithoutBars = graphNodeWithoutBars.findAll(
      (node) => typeof node.props.onLayout === "function",
    );
    expect(layoutNodesWithoutBars).toHaveLength(0);

    // With windowSpecsStatus, window bars appear only once all cells report layout.
    const withBars = render(
      <PaperProvider theme={MD3LightTheme}>
        <HabitGraph
          miniGraph={miniGraph}
          windowSpecsStatus={windowSpecsStatus}
        />
      </PaperProvider>,
    );
    const graphNodeWithBars = withBars.getByTestId("habit-graph");
    const cells = graphNodeWithBars.findAll(
      (node) =>
        typeof node.props.onLayout === "function" &&
        typeof node.type === "string",
    );
    expect(cells).toHaveLength(3);

    act(() => {
      fireEvent(cells[0], "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 24, height: 24 } },
      });
      fireEvent(cells[1], "layout", {
        nativeEvent: { layout: { x: 27, y: 0, width: 24, height: 24 } },
      });
    });
    expect(withBars.queryByText(/in 3d/)).toBeNull();

    act(() => {
      fireEvent(cells[2], "layout", {
        nativeEvent: { layout: { x: 54, y: 0, width: 28, height: 28 } },
      });
    });
    expect(withBars.getByText(/3d/)).toBeTruthy();
  });
});
