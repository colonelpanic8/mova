import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { Snackbar, useTheme } from "react-native-paper";

export interface SnackbarState {
  visible: boolean;
  message: string;
  isError: boolean;
}

interface SnackbarActionsValue {
  showSnackbar: (message: string, options?: { isError?: boolean }) => void;
  dismissSnackbar: () => void;
}

const SnackbarStateContext = createContext<SnackbarState | null>(null);
const SnackbarActionsContext = createContext<SnackbarActionsValue | null>(null);

/**
 * Returns stable snackbar action callbacks (`showSnackbar`, `dismissSnackbar`).
 * Separated from snackbar visibility state so callers do not re-render when
 * toasts appear or dismiss.
 */
export function useSnackbar(): SnackbarActionsValue {
  const context = useContext(SnackbarActionsContext);
  if (!context) {
    throw new Error("useSnackbar must be used within a SnackbarProvider");
  }
  return context;
}

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [snackbar, setSnackbar] = useState<SnackbarState>({
    visible: false,
    message: "",
    isError: false,
  });

  const showSnackbar = useCallback(
    (message: string, options?: { isError?: boolean }) => {
      setSnackbar({
        visible: true,
        message,
        isError: options?.isError ?? false,
      });
    },
    [],
  );

  const dismissSnackbar = useCallback(() => {
    setSnackbar((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const actions = useMemo<SnackbarActionsValue>(
    () => ({ showSnackbar, dismissSnackbar }),
    [showSnackbar, dismissSnackbar],
  );

  return (
    <SnackbarActionsContext.Provider value={actions}>
      <SnackbarStateContext.Provider value={snackbar}>
        {children}
      </SnackbarStateContext.Provider>
    </SnackbarActionsContext.Provider>
  );
}

/**
 * Renders the app-wide snackbar. Place it near the bottom of a screen's tree
 * so it appears at the bottom of that screen (e.g. above the tab bar).
 */
export function AppSnackbar() {
  const theme = useTheme();
  const snackbar = useContext(SnackbarStateContext);
  const { dismissSnackbar } = useSnackbar();

  if (!snackbar) {
    throw new Error("AppSnackbar must be used within a SnackbarProvider");
  }

  return (
    <Snackbar
      visible={snackbar.visible}
      onDismiss={dismissSnackbar}
      duration={2000}
      style={
        snackbar.isError ? { backgroundColor: theme.colors.error } : undefined
      }
      testID={snackbar.isError ? "errorSnackbar" : "successSnackbar"}
    >
      {snackbar.message}
    </Snackbar>
  );
}
