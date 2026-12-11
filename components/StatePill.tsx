import { useColorPalette } from "@/context/ColorPaletteContext";
import { getContrastColor } from "@/utils/color";
import React, { useMemo } from "react";
import { StyleSheet } from "react-native";
import { Chip } from "react-native-paper";

interface StatePillProps {
  state: string;
  selected?: boolean;
  dimWhenUnselected?: boolean;
  onPress?: () => void;
  loading?: boolean;
}

export const StatePill = React.memo(function StatePill({
  state,
  selected = true,
  dimWhenUnselected = true,
  onPress,
  loading = false,
}: StatePillProps) {
  const { getTodoStateColor } = useColorPalette();

  const backgroundColor = getTodoStateColor(state);
  const textColor = getContrastColor(backgroundColor);
  const textStyle = useMemo(
    () => ({ fontSize: 10, color: textColor }),
    [textColor],
  );

  return (
    <Chip
      mode="flat"
      compact
      onPress={loading ? undefined : onPress}
      style={[
        styles.chip,
        { backgroundColor },
        !selected && dimWhenUnselected && styles.unselected,
        loading && styles.loading,
      ]}
      textStyle={textStyle}
    >
      {loading ? "..." : state}
    </Chip>
  );
});

const styles = StyleSheet.create({
  chip: {
    minHeight: 24,
    justifyContent: "center",
  },
  unselected: {
    opacity: 0.5,
  },
  loading: {
    opacity: 0.6,
  },
});
