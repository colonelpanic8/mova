import { PlatformDatePicker } from "@/components/PlatformDatePicker";
import { DeleteConfirmDialog } from "@/components/todoEditing/DeleteConfirmDialog";
import { PrioritySelectModal } from "@/components/todoEditing/PrioritySelectModal";
import { StateChangeModal } from "@/components/todoEditing/StateChangeModal";
import {
  Timestamp,
  Todo,
  TodoStatesResponse,
  TodoUpdates,
} from "@/services/api";
import { dateToTimestamp } from "@/utils/timestampConversion";
import { useRef } from "react";

export type EditModalType =
  | "schedule"
  | "deadline"
  | "scheduleTime"
  | "deadlineTime"
  | "priority"
  | "state"
  | "quickScheduleTime"
  | null;

export interface TodoEditModalsProps {
  modalType: EditModalType;
  editingTodo: Todo | null;
  /** Base date for the schedule/deadline date+time flow. */
  selectedDate: Date;
  /** Base date for the quick-schedule (Today/Tomorrow) time step. */
  quickScheduleDate: Date;
  deleteConfirmTodo: Todo | null;
  todoStates?: TodoStatesResponse | null;
  /** When true, picking a date continues to a time-picking step. */
  quickScheduleIncludeTime: boolean;
  onClose: () => void;
  /** Move from the date step to the time step of the schedule/deadline flow. */
  onAdvanceToTimeStep: (date: Date) => void;
  onUpdateTodo: (todo: Todo, updates: TodoUpdates) => void;
  onQuickSchedule: (todo: Todo, timestamp: Timestamp) => void;
  onConfirmState: (state: string, overrideDate: Date | null) => void;
  onSavePriority: (priority: string | null) => void;
  onConfirmDelete: (todo: Todo) => void;
  onDismissDelete: () => void;
}

/**
 * All modals/pickers for the todo editing flows. Rendered once by
 * TodoEditingProvider; which one is visible is driven by `modalType`.
 */
export function TodoEditModals({
  modalType,
  editingTodo,
  selectedDate,
  quickScheduleDate,
  deleteConfirmTodo,
  todoStates,
  quickScheduleIncludeTime,
  onClose,
  onAdvanceToTimeStep,
  onUpdateTodo,
  onQuickSchedule,
  onConfirmState,
  onSavePriority,
  onConfirmDelete,
  onDismissDelete,
}: TodoEditModalsProps) {
  const isDateModal = modalType === "schedule" || modalType === "deadline";
  const isTimeModal =
    modalType === "scheduleTime" || modalType === "deadlineTime";

  // Date picked for schedule/deadline: either continue to the time step or
  // save the date-only timestamp immediately.
  const handleDatePicked = (date: Date) => {
    if (!editingTodo || !isDateModal) return;
    if (quickScheduleIncludeTime) {
      onAdvanceToTimeStep(date);
    } else {
      onClose();
      const fieldName = modalType === "schedule" ? "scheduled" : "deadline";
      onUpdateTodo(editingTodo, { [fieldName]: dateToTimestamp(date, false) });
    }
  };

  // Time picked for schedule/deadline: save date + time.
  const handleTimePicked = (date: Date) => {
    if (!editingTodo || !isTimeModal) return;
    onClose();
    const fieldName = modalType === "scheduleTime" ? "scheduled" : "deadline";
    onUpdateTodo(editingTodo, { [fieldName]: dateToTimestamp(date, true) });
  };

  // Time picked after a quick Today/Tomorrow schedule: re-schedule with time.
  const handleQuickTimePicked = (date: Date) => {
    if (!editingTodo) return;
    onClose();
    onQuickSchedule(editingTodo, dateToTimestamp(date, true));
  };

  // Mount Paper modals/dialogs lazily on first open so screens don't hold
  // hidden Portals on initial render, while staying mounted after first open
  // so Paper's fade-out dismiss animation completes cleanly.
  const mountedPriorityRef = useRef(false);
  const mountedStateRef = useRef(false);
  const mountedDeleteRef = useRef(false);
  if (modalType === "priority") mountedPriorityRef.current = true;
  if (modalType === "state") mountedStateRef.current = true;
  if (deleteConfirmTodo !== null) mountedDeleteRef.current = true;

  if (
    modalType === null &&
    deleteConfirmTodo === null &&
    !mountedPriorityRef.current &&
    !mountedStateRef.current &&
    !mountedDeleteRef.current
  ) {
    return null;
  }

  return (
    <>
      {/* Schedule/Deadline date step */}
      {isDateModal && (
        <PlatformDatePicker
          mode="date"
          visible
          value={selectedDate}
          onChange={handleDatePicked}
          onDismiss={onClose}
        />
      )}

      {/* Schedule/Deadline time step */}
      {isTimeModal && (
        <PlatformDatePicker
          mode="time"
          visible
          value={selectedDate}
          onChange={handleTimePicked}
          onDismiss={onClose}
        />
      )}

      {/* Quick Schedule (Today/Tomorrow) time step */}
      {modalType === "quickScheduleTime" && (
        <PlatformDatePicker
          mode="time"
          visible
          value={quickScheduleDate}
          onChange={handleQuickTimePicked}
          onDismiss={onClose}
        />
      )}

      {mountedPriorityRef.current && (
        <PrioritySelectModal
          visible={modalType === "priority"}
          initialPriority={editingTodo?.priority || ""}
          onDismiss={onClose}
          onSave={onSavePriority}
        />
      )}

      {mountedStateRef.current && (
        <StateChangeModal
          visible={modalType === "state"}
          todo={editingTodo}
          todoStates={todoStates}
          onDismiss={onClose}
          onConfirm={onConfirmState}
        />
      )}

      {mountedDeleteRef.current && (
        <DeleteConfirmDialog
          todo={deleteConfirmTodo}
          onDismiss={onDismissDelete}
          onConfirm={onConfirmDelete}
        />
      )}
    </>
  );
}
