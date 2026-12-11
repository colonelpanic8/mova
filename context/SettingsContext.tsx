import {
  loadAllSettings,
  setDefaultDoneState as saveDefaultDoneState,
  setExtendTodayUntilHour as saveExtendTodayUntilHour,
  setGroupByCategory as saveGroupByCategory,
  setMultiDayPastDays as saveMultiDayPastDays,
  setMultiDayRangeLength as saveMultiDayRangeLength,
  setQuickScheduleIncludeTime as saveQuickScheduleIncludeTime,
  setShowHabitsInAgenda as saveShowHabitsInAgenda,
  setUseClientCompletionTime as saveUseClientCompletionTime,
  subscribeToServerExtendTodayUntilHour,
} from "@/services/settings";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

interface SettingsContextType {
  quickScheduleIncludeTime: boolean;
  setQuickScheduleIncludeTime: (value: boolean) => Promise<void>;
  showHabitsInAgenda: boolean;
  setShowHabitsInAgenda: (value: boolean) => Promise<void>;
  defaultDoneState: string | null;
  setDefaultDoneState: (value: string | null) => Promise<void>;
  useClientCompletionTime: boolean;
  setUseClientCompletionTime: (value: boolean) => Promise<void>;
  /**
   * Effective org-extend-today-until: hour before which "today" is still
   * yesterday. The server's org config wins; the device value is only a
   * fallback for servers that do not report one.
   */
  extendTodayUntilHour: number;
  /** The server's value, or null when it reports none. */
  serverExtendTodayUntilHour: number | null;
  /** The device fallback, editable in Settings. */
  deviceExtendTodayUntilHour: number;
  setExtendTodayUntilHour: (value: number) => Promise<void>;
  groupByCategory: boolean;
  setGroupByCategory: (value: boolean) => Promise<void>;
  multiDayRangeLength: number;
  setMultiDayRangeLength: (value: number) => Promise<void>;
  multiDayPastDays: number;
  setMultiDayPastDays: (value: number) => Promise<void>;
  isLoading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [quickScheduleIncludeTime, setQuickScheduleIncludeTimeState] =
    useState(false);
  const [showHabitsInAgenda, setShowHabitsInAgendaState] = useState(false);
  const [defaultDoneState, setDefaultDoneStateState] = useState<string | null>(
    null,
  );
  const [useClientCompletionTime, setUseClientCompletionTimeState] =
    useState(true);
  const [deviceExtendTodayUntilHour, setExtendTodayUntilHourState] =
    useState(0);
  const [serverExtendTodayUntilHour, setServerExtendTodayUntilHourState] =
    useState<number | null>(null);
  const [groupByCategory, setGroupByCategoryState] = useState(false);
  const [multiDayRangeLength, setMultiDayRangeLengthState] = useState(7);
  const [multiDayPastDays, setMultiDayPastDaysState] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const multiDayRangeLengthRef = useRef(multiDayRangeLength);
  multiDayRangeLengthRef.current = multiDayRangeLength;
  const multiDayPastDaysRef = useRef(multiDayPastDays);
  multiDayPastDaysRef.current = multiDayPastDays;

  useEffect(() => {
    void loadAllSettings().then((loaded) => {
      setQuickScheduleIncludeTimeState(loaded.quickScheduleIncludeTime);
      setShowHabitsInAgendaState(loaded.showHabitsInAgenda);
      setDefaultDoneStateState(loaded.defaultDoneState);
      setUseClientCompletionTimeState(loaded.useClientCompletionTime);
      setExtendTodayUntilHourState(loaded.deviceExtendTodayUntilHour);
      setServerExtendTodayUntilHourState(loaded.serverExtendTodayUntilHour);
      setGroupByCategoryState(loaded.groupByCategory);
      multiDayRangeLengthRef.current = loaded.multiDayRangeLength;
      setMultiDayRangeLengthState(loaded.multiDayRangeLength);
      multiDayPastDaysRef.current = loaded.multiDayPastDays;
      setMultiDayPastDaysState(loaded.multiDayPastDays);
      setIsLoading(false);
    });
  }, []);

  const setQuickScheduleIncludeTime = useCallback(async (value: boolean) => {
    setQuickScheduleIncludeTimeState(value);
    await saveQuickScheduleIncludeTime(value);
  }, []);

  const setShowHabitsInAgenda = useCallback(async (value: boolean) => {
    setShowHabitsInAgendaState(value);
    await saveShowHabitsInAgenda(value);
  }, []);

  const setDefaultDoneState = useCallback(async (value: string | null) => {
    setDefaultDoneStateState(value);
    await saveDefaultDoneState(value);
  }, []);

  const setUseClientCompletionTime = useCallback(async (value: boolean) => {
    setUseClientCompletionTimeState(value);
    await saveUseClientCompletionTime(value);
  }, []);

  // The metadata fetch mirrors the server's org config into storage; follow it
  // so the effective value updates without a restart.
  useEffect(
    () =>
      subscribeToServerExtendTodayUntilHour(setServerExtendTodayUntilHourState),
    [],
  );

  const setExtendTodayUntilHour = useCallback(async (value: number) => {
    setExtendTodayUntilHourState(value);
    await saveExtendTodayUntilHour(value);
  }, []);

  const setGroupByCategory = useCallback(async (value: boolean) => {
    setGroupByCategoryState(value);
    await saveGroupByCategory(value);
  }, []);

  const setMultiDayRangeLength = useCallback(async (value: number) => {
    multiDayRangeLengthRef.current = value;
    setMultiDayRangeLengthState(value);
    await saveMultiDayRangeLength(value);
    // Auto-cap pastDays if it exceeds new range
    if (multiDayPastDaysRef.current >= value) {
      const cappedPastDays = Math.max(0, value - 1);
      multiDayPastDaysRef.current = cappedPastDays;
      setMultiDayPastDaysState(cappedPastDays);
      await saveMultiDayPastDays(cappedPastDays);
    }
  }, []);

  const setMultiDayPastDays = useCallback(async (value: number) => {
    // Ensure pastDays doesn't exceed rangeLength - 1
    const cappedValue = Math.min(value, multiDayRangeLengthRef.current - 1);
    multiDayPastDaysRef.current = cappedValue;
    setMultiDayPastDaysState(cappedValue);
    await saveMultiDayPastDays(cappedValue);
  }, []);

  const value = useMemo<SettingsContextType>(
    () => ({
      quickScheduleIncludeTime,
      setQuickScheduleIncludeTime,
      showHabitsInAgenda,
      setShowHabitsInAgenda,
      defaultDoneState,
      setDefaultDoneState,
      useClientCompletionTime,
      setUseClientCompletionTime,
      extendTodayUntilHour:
        serverExtendTodayUntilHour ?? deviceExtendTodayUntilHour,
      serverExtendTodayUntilHour,
      deviceExtendTodayUntilHour,
      setExtendTodayUntilHour,
      groupByCategory,
      setGroupByCategory,
      multiDayRangeLength,
      setMultiDayRangeLength,
      multiDayPastDays,
      setMultiDayPastDays,
      isLoading,
    }),
    [
      quickScheduleIncludeTime,
      setQuickScheduleIncludeTime,
      showHabitsInAgenda,
      setShowHabitsInAgenda,
      defaultDoneState,
      setDefaultDoneState,
      useClientCompletionTime,
      setUseClientCompletionTime,
      serverExtendTodayUntilHour,
      deviceExtendTodayUntilHour,
      setExtendTodayUntilHour,
      groupByCategory,
      setGroupByCategory,
      multiDayRangeLength,
      setMultiDayRangeLength,
      multiDayPastDays,
      setMultiDayPastDays,
      isLoading,
    ],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextType {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
