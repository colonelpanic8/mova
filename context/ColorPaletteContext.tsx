/**
 * Color Palette Context
 *
 * Provides customizable colors for TODO states and action buttons.
 * Supports both theme-referenced colors (adapt to light/dark) and custom hex colors.
 */

import {
  ActionButtonType,
  ColorPaletteConfig,
  ColorValue,
  DEFAULT_COLOR_PALETTE,
  generateRandomColor,
  getThemeColorKey,
  HabitColorConfig,
  isThemeReference,
  PriorityLevel,
  ThemeColorKey,
} from "@/types/colors";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
import { useTheme } from "react-native-paper";
import { getAutoColorForCategory } from "../utils/categoryColors";

const STORAGE_KEY = "mova_color_palette";

export function mergeWithDefaultPalette(
  parsed: Partial<ColorPaletteConfig>,
): ColorPaletteConfig {
  return {
    ...DEFAULT_COLOR_PALETTE,
    ...parsed,
    todoStateColors: {
      ...DEFAULT_COLOR_PALETTE.todoStateColors,
      ...parsed.todoStateColors,
    },
    actionColors: {
      ...DEFAULT_COLOR_PALETTE.actionColors,
      ...parsed.actionColors,
    },
    priorityColors: {
      ...DEFAULT_COLOR_PALETTE.priorityColors,
      ...parsed.priorityColors,
    },
    habitColors: {
      ...DEFAULT_COLOR_PALETTE.habitColors,
      ...parsed.habitColors,
    },
  };
}

interface ColorPaletteContextType {
  // Raw configuration
  config: ColorPaletteConfig;
  isLoading: boolean;

  // Resolved color getters (resolve theme references to actual colors)
  getTodoStateColor: (keyword: string) => string;
  getActionColor: (action: ActionButtonType) => string;
  getPriorityColor: (priority: PriorityLevel) => string;
  getHabitColors: () => { conforming: string; notConforming: string };
  getCategoryColor: (category: string) => string;

  // Get all configured todo states (for settings UI)
  getConfiguredTodoStates: () => string[];

  // Updaters
  setTodoStateColor: (keyword: string, color: ColorValue) => Promise<void>;
  removeTodoStateColor: (keyword: string) => Promise<void>;
  setActionColor: (
    action: ActionButtonType,
    color: ColorValue,
  ) => Promise<void>;
  setPriorityColor: (
    priority: PriorityLevel,
    color: ColorValue,
  ) => Promise<void>;
  setHabitColor: (
    key: keyof HabitColorConfig,
    color: ColorValue,
  ) => Promise<void>;
  setCategoryColor: (category: string, color: ColorValue) => Promise<void>;
  clearCategoryColor: (category: string) => Promise<void>;
  randomizeTodoStateColors: (states: string[]) => Promise<void>;
  resetToDefaults: () => Promise<void>;
  /** Replace the palette with a server-stored config (merged with defaults). */
  hydrateFromRemote: (remote: Partial<ColorPaletteConfig>) => Promise<void>;
}

const ColorPaletteContext = createContext<ColorPaletteContextType | undefined>(
  undefined,
);

export function ColorPaletteProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ColorPaletteConfig>(
    DEFAULT_COLOR_PALETTE,
  );
  const configRef = useRef<ColorPaletteConfig>(config);
  configRef.current = config;
  const [isLoading, setIsLoading] = useState(true);
  const theme = useTheme();

  // Load saved configuration on mount
  useEffect(() => {
    loadConfig();

    async function loadConfig() {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as ColorPaletteConfig;
          // Merge with defaults to handle new fields in updates
          const merged = mergeWithDefaultPalette(parsed);
          configRef.current = merged;
          setConfig(merged);
        }
      } catch (error) {
        console.error("Failed to load color palette:", error);
      } finally {
        setIsLoading(false);
      }
    }
  }, []);

  const saveConfig = useCallback(async (newConfig: ColorPaletteConfig) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
      configRef.current = newConfig;
      setConfig(newConfig);
    } catch (error) {
      console.error("Failed to save color palette:", error);
      throw error;
    }
  }, []);

  // Resolve a color value (handles theme references)
  const resolveColor = useCallback(
    (colorValue: ColorValue): string => {
      if (isThemeReference(colorValue)) {
        const key = getThemeColorKey(colorValue);
        if (key) {
          const colors = theme.colors as Record<ThemeColorKey, string>;
          return colors[key] ?? colorValue;
        }
      }
      return colorValue;
    },
    [theme.colors],
  );

  const getTodoStateColor = useCallback(
    (keyword: string): string => {
      if (!keyword) {
        return resolveColor(
          config.todoStateColors["DEFAULT"] ||
            DEFAULT_COLOR_PALETTE.todoStateColors["DEFAULT"],
        );
      }
      const upperKeyword = keyword.toUpperCase();
      const colorValue =
        config.todoStateColors[upperKeyword] ||
        config.todoStateColors["DEFAULT"] ||
        DEFAULT_COLOR_PALETTE.todoStateColors["DEFAULT"];
      return resolveColor(colorValue);
    },
    [config.todoStateColors, resolveColor],
  );

  const getActionColor = useCallback(
    (action: ActionButtonType): string => {
      return resolveColor(config.actionColors[action]);
    },
    [config.actionColors, resolveColor],
  );

  const getPriorityColor = useCallback(
    (priority: PriorityLevel): string => {
      return resolveColor(config.priorityColors[priority]);
    },
    [config.priorityColors, resolveColor],
  );

  const resolvedHabitColors = useMemo(
    () => ({
      conforming: resolveColor(config.habitColors.conforming),
      notConforming: resolveColor(config.habitColors.notConforming),
    }),
    [config.habitColors, resolveColor],
  );

  const getHabitColors = useCallback(
    (): {
      conforming: string;
      notConforming: string;
    } => resolvedHabitColors,
    [resolvedHabitColors],
  );

  const getCategoryColor = useCallback(
    (category: string): string => {
      const override = config.categoryColors[category];
      if (override) {
        return resolveColor(override);
      }
      return getAutoColorForCategory(category);
    },
    [config.categoryColors, resolveColor],
  );

  const getConfiguredTodoStates = useCallback((): string[] => {
    return Object.keys(config.todoStateColors).filter(
      (key) => key !== "DEFAULT",
    );
  }, [config.todoStateColors]);

  const setTodoStateColor = useCallback(
    async (keyword: string, color: ColorValue) => {
      const current = configRef.current;
      const newConfig = {
        ...current,
        todoStateColors: {
          ...current.todoStateColors,
          [keyword.toUpperCase()]: color,
        },
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const removeTodoStateColor = useCallback(
    async (keyword: string) => {
      const upperKeyword = keyword.toUpperCase();
      // Don't allow removing DEFAULT
      if (upperKeyword === "DEFAULT") {
        return;
      }
      const current = configRef.current;
      const { [upperKeyword]: _, ...rest } = current.todoStateColors;
      const newConfig = {
        ...current,
        todoStateColors: rest,
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const setActionColor = useCallback(
    async (action: ActionButtonType, color: ColorValue) => {
      const current = configRef.current;
      const newConfig = {
        ...current,
        actionColors: {
          ...current.actionColors,
          [action]: color,
        },
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const setPriorityColor = useCallback(
    async (priority: PriorityLevel, color: ColorValue) => {
      const current = configRef.current;
      const newConfig = {
        ...current,
        priorityColors: {
          ...current.priorityColors,
          [priority]: color,
        },
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const setHabitColor = useCallback(
    async (key: keyof HabitColorConfig, color: ColorValue) => {
      const current = configRef.current;
      const newConfig = {
        ...current,
        habitColors: {
          ...current.habitColors,
          [key]: color,
        },
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const setCategoryColor = useCallback(
    async (category: string, color: ColorValue) => {
      const current = configRef.current;
      const newConfig = {
        ...current,
        categoryColors: {
          ...current.categoryColors,
          [category]: color,
        },
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const clearCategoryColor = useCallback(
    async (category: string) => {
      const current = configRef.current;
      const { [category]: _, ...rest } = current.categoryColors;
      const newConfig = {
        ...current,
        categoryColors: rest,
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const randomizeTodoStateColors = useCallback(
    async (states: string[]) => {
      const current = configRef.current;
      const newTodoStateColors = { ...current.todoStateColors };
      for (const state of states) {
        const upperState = state.toUpperCase();
        if (upperState !== "DEFAULT") {
          newTodoStateColors[upperState] = generateRandomColor();
        }
      }
      const newConfig = {
        ...current,
        todoStateColors: newTodoStateColors,
      };
      await saveConfig(newConfig);
    },
    [saveConfig],
  );

  const resetToDefaults = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    configRef.current = DEFAULT_COLOR_PALETTE;
    setConfig(DEFAULT_COLOR_PALETTE);
  }, []);

  const hydrateFromRemote = useCallback(
    async (remote: Partial<ColorPaletteConfig>) => {
      const merged = mergeWithDefaultPalette(remote);
      if (JSON.stringify(merged) === JSON.stringify(configRef.current)) {
        return;
      }
      await saveConfig(merged);
    },
    [saveConfig],
  );

  const value = useMemo<ColorPaletteContextType>(
    () => ({
      config,
      isLoading,
      getTodoStateColor,
      getActionColor,
      getPriorityColor,
      getHabitColors,
      getCategoryColor,
      getConfiguredTodoStates,
      setTodoStateColor,
      removeTodoStateColor,
      setActionColor,
      setPriorityColor,
      setHabitColor,
      setCategoryColor,
      clearCategoryColor,
      randomizeTodoStateColors,
      resetToDefaults,
      hydrateFromRemote,
    }),
    [
      config,
      isLoading,
      getTodoStateColor,
      getActionColor,
      getPriorityColor,
      getHabitColors,
      getCategoryColor,
      getConfiguredTodoStates,
      setTodoStateColor,
      removeTodoStateColor,
      setActionColor,
      setPriorityColor,
      setHabitColor,
      setCategoryColor,
      clearCategoryColor,
      randomizeTodoStateColors,
      resetToDefaults,
      hydrateFromRemote,
    ],
  );

  return (
    <ColorPaletteContext.Provider value={value}>
      {children}
    </ColorPaletteContext.Provider>
  );
}

export function useColorPalette() {
  const context = useContext(ColorPaletteContext);
  if (context === undefined) {
    throw new Error(
      "useColorPalette must be used within a ColorPaletteProvider",
    );
  }
  return context;
}
