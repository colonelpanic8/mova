import {
  EditModalType,
  TodoEditModals,
} from "@/components/todoEditing/TodoEditModals";
import { useSettings } from "@/context/SettingsContext";
import { AppSnackbar } from "@/context/SnackbarContext";
import {
  ChangeTodoStateOptions,
  useTodoMutationController,
} from "@/hooks/useTodoMutations";
import {
  Timestamp,
  Todo,
  TodoStatesResponse,
  TodoUpdates,
} from "@/services/api";
import { formatLocalDate } from "@/utils/dateFormatting";
import { ScheduleTime } from "@/utils/dayPlanning";
import { dateToTimestamp, timestampToDate } from "@/utils/timestampConversion";
import { getTodoKey } from "@/utils/todoKey";
import {
  MUTATION_COMPLETING,
  MUTATION_DELETING,
  MUTATION_UPDATING,
  TodoMutationStore,
} from "@/utils/todoMutationStore";
import {
  createContext,
  forwardRef,
  ReactNode,
  useCallback,
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Swipeable } from "react-native-gesture-handler";

export interface TodoEditingActionsValue {
  // Swipeable coordination
  /** Register a row's Swipeable; returns an unregister function. */
  registerSwipeable: (key: string, swipeable: Swipeable) => () => void;
  /** Close every registered Swipeable except the given one. */
  closeOtherSwipeables: (key: string) => void;

  // Actions
  handleTodoPress: (todo: Todo) => void;
  scheduleTodo: (todo: Todo, timestamp: Timestamp) => Promise<void>;
  planTodoForDay: (
    todo: Todo,
    date: string,
    time: ScheduleTime,
  ) => Promise<void>;
  scheduleToday: (todo: Todo) => void;
  scheduleTomorrow: (todo: Todo) => void;
  openScheduleModal: (todo: Todo) => void;
  openDeadlineModal: (todo: Todo) => void;
  openPriorityModal: (todo: Todo) => void;
  openDeleteConfirm: (todo: Todo) => void;
  quickComplete: (todo: Todo, state: string, overrideDate?: Date) => void;
}

export interface TodoEditingContextValue extends TodoEditingActionsValue {
  // Loading state per todo key
  completingIds: Set<string>;
  updatingIds: Set<string>;
  deletingIds: Set<string>;
}

export interface TodoRowEditingValue extends TodoEditingActionsValue {
  isCompleting: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
}

interface TodoEditingInternalContextValue extends TodoEditingActionsValue {
  store: TodoMutationStore;
}

const TodoEditingActionsContext =
  createContext<TodoEditingInternalContextValue | null>(null);

function useRequiredEditingInternal(): TodoEditingInternalContextValue {
  const context = useContext(TodoEditingActionsContext);
  if (!context) {
    throw new Error(
      "useTodoEditingContext must be used within a TodoEditingProvider",
    );
  }
  return context;
}

/**
 * Stable editing actions with zero subscription to in-flight mutation state.
 * Ideal for containers like DayPlannerView that dispatch actions without
 * needing per-row loading indicators.
 */
export function useTodoEditingActions(): TodoEditingActionsValue {
  return useRequiredEditingInternal();
}

/**
 * Per-row editing hook: subscribes ONLY to the given todo's key in the
 * mutation store, so mutating one todo re-renders only that row instead of
 * the entire list.
 */
export function useTodoRowEditing(key: string): TodoRowEditingValue {
  const internal = useRequiredEditingInternal();
  const { store } = internal;

  const subscribe = useCallback(
    (listener: () => void) => store.subscribeKey(key, listener),
    [store, key],
  );
  const getSnapshot = useCallback(() => store.getKeyMask(key), [store, key]);
  const mask = useSyncExternalStore(subscribe, getSnapshot);

  return useMemo<TodoRowEditingValue>(
    () => ({
      registerSwipeable: internal.registerSwipeable,
      closeOtherSwipeables: internal.closeOtherSwipeables,
      handleTodoPress: internal.handleTodoPress,
      scheduleTodo: internal.scheduleTodo,
      planTodoForDay: internal.planTodoForDay,
      scheduleToday: internal.scheduleToday,
      scheduleTomorrow: internal.scheduleTomorrow,
      openScheduleModal: internal.openScheduleModal,
      openDeadlineModal: internal.openDeadlineModal,
      openPriorityModal: internal.openPriorityModal,
      openDeleteConfirm: internal.openDeleteConfirm,
      quickComplete: internal.quickComplete,
      isCompleting: (mask & MUTATION_COMPLETING) !== 0,
      isUpdating: (mask & MUTATION_UPDATING) !== 0,
      isDeleting: (mask & MUTATION_DELETING) !== 0,
    }),
    [internal, mask],
  );
}

/**
 * Full editing context including reactive loading sets. Prefer
 * `useTodoRowEditing(key)` in list rows and `useTodoEditingActions()` in
 * action-only consumers to avoid unnecessary re-renders.
 */
export function useTodoEditingContext(): TodoEditingContextValue {
  const internal = useRequiredEditingInternal();
  const { completingIds, updatingIds, deletingIds } = useSyncExternalStore(
    internal.store.subscribeAll,
    internal.store.getSetsSnapshot,
  );

  return useMemo<TodoEditingContextValue>(
    () => ({
      completingIds,
      updatingIds,
      deletingIds,
      registerSwipeable: internal.registerSwipeable,
      closeOtherSwipeables: internal.closeOtherSwipeables,
      handleTodoPress: internal.handleTodoPress,
      scheduleTodo: internal.scheduleTodo,
      planTodoForDay: internal.planTodoForDay,
      scheduleToday: internal.scheduleToday,
      scheduleTomorrow: internal.scheduleTomorrow,
      openScheduleModal: internal.openScheduleModal,
      openDeadlineModal: internal.openDeadlineModal,
      openPriorityModal: internal.openPriorityModal,
      openDeleteConfirm: internal.openDeleteConfirm,
      quickComplete: internal.quickComplete,
    }),
    [completingIds, updatingIds, deletingIds, internal],
  );
}

interface ModalHostHandle {
  openEditModal: (todo: Todo, type: EditModalType) => void;
  openQuickScheduleTime: (todo: Todo, date: Date) => void;
  openDeleteConfirm: (todo: Todo) => void;
}

interface TodoEditingModalHostProps {
  todoStates?: TodoStatesResponse | null;
  quickScheduleIncludeTime: boolean;
  scheduleTodo: (todo: Todo, timestamp: Timestamp) => Promise<void>;
  updateTodo: (todo: Todo, updates: TodoUpdates) => Promise<void>;
  changeTodoState: (
    todo: Todo,
    state: string,
    options: ChangeTodoStateOptions,
  ) => Promise<void>;
  deleteTodo: (todo: Todo) => Promise<void>;
}

/**
 * Isolates modal orchestration state in a sibling leaf so opening or closing
 * any edit modal never re-renders TodoEditingProvider or its list children.
 */
const TodoEditingModalHost = forwardRef<
  ModalHostHandle,
  TodoEditingModalHostProps
>(function TodoEditingModalHost(
  {
    todoStates,
    quickScheduleIncludeTime,
    scheduleTodo,
    updateTodo,
    changeTodoState,
    deleteTodo,
  },
  ref,
) {
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [modalType, setModalType] = useState<EditModalType>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [quickScheduleDate, setQuickScheduleDate] = useState<Date>(
    () => new Date(),
  );
  const [deleteConfirmTodo, setDeleteConfirmTodo] = useState<Todo | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      openEditModal: (todo, type) => {
        setEditingTodo(todo);
        setModalType(type);
        if (type === "schedule" || type === "deadline") {
          const existingTs =
            type === "schedule" ? todo.scheduled : todo.deadline;
          setSelectedDate(timestampToDate(existingTs) ?? new Date());
        }
      },
      openQuickScheduleTime: (todo, date) => {
        setQuickScheduleDate(date);
        setEditingTodo(todo);
        setModalType("quickScheduleTime");
      },
      openDeleteConfirm: (todo) => {
        setDeleteConfirmTodo(todo);
      },
    }),
    [],
  );

  const closeEditModal = useCallback(() => {
    setEditingTodo(null);
    setModalType(null);
  }, []);

  const handleConfirmState = useCallback(
    (state: string, overrideDate: Date | null) => {
      if (!editingTodo) return;
      closeEditModal();
      void changeTodoState(editingTodo, state, {
        overrideDate,
        successSuffix: overrideDate
          ? ` (as of ${formatLocalDate(overrideDate)})`
          : "",
        failureMessage: "Failed to change state",
        failureLog: "Failed to change todo state:",
      });
    },
    [editingTodo, closeEditModal, changeTodoState],
  );

  const handleSavePriority = useCallback(
    async (priority: string | null) => {
      if (!editingTodo) return;
      await updateTodo(editingTodo, { priority });
      closeEditModal();
    },
    [editingTodo, updateTodo, closeEditModal],
  );

  const handleConfirmDelete = useCallback(
    (todo: Todo) => {
      setDeleteConfirmTodo(null);
      void deleteTodo(todo);
    },
    [deleteTodo],
  );

  const handleDismissDelete = useCallback(() => {
    setDeleteConfirmTodo(null);
  }, []);

  const handleAdvanceToTimeStep = useCallback((date: Date) => {
    setSelectedDate(date);
    setModalType((prev) =>
      prev === "schedule" ? "scheduleTime" : "deadlineTime",
    );
  }, []);

  return (
    <TodoEditModals
      modalType={modalType}
      editingTodo={editingTodo}
      selectedDate={selectedDate}
      quickScheduleDate={quickScheduleDate}
      deleteConfirmTodo={deleteConfirmTodo}
      todoStates={todoStates}
      quickScheduleIncludeTime={quickScheduleIncludeTime}
      onClose={closeEditModal}
      onAdvanceToTimeStep={handleAdvanceToTimeStep}
      onUpdateTodo={updateTodo}
      onQuickSchedule={scheduleTodo}
      onConfirmState={handleConfirmState}
      onSavePriority={handleSavePriority}
      onConfirmDelete={handleConfirmDelete}
      onDismissDelete={handleDismissDelete}
    />
  );
});

export interface TodoEditingProviderProps {
  children: ReactNode;
  onTodoUpdated?: (todo: Todo, updates: Partial<Todo>) => void;
  todoStates?: TodoStatesResponse | null;
}

export function TodoEditingProvider({
  children,
  onTodoUpdated,
  todoStates,
}: TodoEditingProviderProps) {
  const { quickScheduleIncludeTime } = useSettings();
  const mutations = useTodoMutationController({ onTodoUpdated });
  const {
    store,
    scheduleTodo,
    planTodoForDay,
    updateTodo,
    changeTodoState,
    deleteTodo,
  } = mutations;

  const modalHostRef = useRef<ModalHostHandle>(null);

  // Swipeable rows register themselves so actions can close them
  const swipeableRefs = useRef<Map<string, Swipeable>>(new Map());

  const registerSwipeable = useCallback((key: string, swipeable: Swipeable) => {
    swipeableRefs.current.set(key, swipeable);
    return () => {
      swipeableRefs.current.delete(key);
    };
  }, []);

  const closeOtherSwipeables = useCallback((key: string) => {
    swipeableRefs.current.forEach((swipeable, refKey) => {
      if (refKey !== key) {
        swipeable.close();
      }
    });
  }, []);

  const closeSwipeable = useCallback((todo: Todo) => {
    swipeableRefs.current.get(getTodoKey(todo))?.close();
  }, []);

  const openEditModal = useCallback(
    (todo: Todo, type: EditModalType) => {
      closeSwipeable(todo);
      modalHostRef.current?.openEditModal(todo, type);
    },
    [closeSwipeable],
  );

  const handleTodoPress = useCallback(
    (todo: Todo) => openEditModal(todo, "state"),
    [openEditModal],
  );
  const openScheduleModal = useCallback(
    (todo: Todo) => openEditModal(todo, "schedule"),
    [openEditModal],
  );
  const openDeadlineModal = useCallback(
    (todo: Todo) => openEditModal(todo, "deadline"),
    [openEditModal],
  );
  const openPriorityModal = useCallback(
    (todo: Todo) => openEditModal(todo, "priority"),
    [openEditModal],
  );

  // Schedule for a date immediately; optionally follow up with a time picker.
  const quickSchedule = useCallback(
    (todo: Todo, date: Date) => {
      closeSwipeable(todo);
      date.setSeconds(0, 0);
      void scheduleTodo(todo, dateToTimestamp(date, false));
      if (quickScheduleIncludeTime) {
        modalHostRef.current?.openQuickScheduleTime(todo, date);
      }
    },
    [closeSwipeable, scheduleTodo, quickScheduleIncludeTime],
  );

  const scheduleToday = useCallback(
    (todo: Todo) => quickSchedule(todo, new Date()),
    [quickSchedule],
  );

  const scheduleTomorrow = useCallback(
    (todo: Todo) => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      quickSchedule(todo, tomorrow);
    },
    [quickSchedule],
  );

  const quickComplete = useCallback(
    (todo: Todo, state: string, overrideDate?: Date) => {
      closeSwipeable(todo);
      void changeTodoState(todo, state, {
        overrideDate,
        successSuffix: overrideDate
          ? ` (${formatLocalDate(overrideDate)})`
          : "",
        failureMessage: "Failed to complete",
        failureLog: "Failed to quick complete:",
      });
    },
    [closeSwipeable, changeTodoState],
  );

  const openDeleteConfirm = useCallback(
    (todo: Todo) => {
      closeSwipeable(todo);
      modalHostRef.current?.openDeleteConfirm(todo);
    },
    [closeSwipeable],
  );

  const contextValue = useMemo<TodoEditingInternalContextValue>(
    () => ({
      store,
      registerSwipeable,
      closeOtherSwipeables,
      handleTodoPress,
      scheduleTodo,
      planTodoForDay,
      scheduleToday,
      scheduleTomorrow,
      openScheduleModal,
      openDeadlineModal,
      openPriorityModal,
      openDeleteConfirm,
      quickComplete,
    }),
    [
      store,
      registerSwipeable,
      closeOtherSwipeables,
      handleTodoPress,
      scheduleTodo,
      planTodoForDay,
      scheduleToday,
      scheduleTomorrow,
      openScheduleModal,
      openDeadlineModal,
      openPriorityModal,
      openDeleteConfirm,
      quickComplete,
    ],
  );

  return (
    <TodoEditingActionsContext.Provider value={contextValue}>
      {children}
      <TodoEditingModalHost
        ref={modalHostRef}
        todoStates={todoStates}
        quickScheduleIncludeTime={quickScheduleIncludeTime}
        scheduleTodo={scheduleTodo}
        updateTodo={updateTodo}
        changeTodoState={changeTodoState}
        deleteTodo={deleteTodo}
      />
      <AppSnackbar />
    </TodoEditingActionsContext.Provider>
  );
}
