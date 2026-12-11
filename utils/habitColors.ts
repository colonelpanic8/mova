const parsedHexCache = new Map<string, readonly [number, number, number]>();

function parseHexTuple(hex: string): readonly [number, number, number] {
  let cached = parsedHexCache.get(hex);
  if (!cached) {
    cached = [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
    if (parsedHexCache.size >= 64) {
      parsedHexCache.clear();
    }
    parsedHexCache.set(hex, cached);
  }
  return cached;
}

/**
 * Linearly interpolate between two hex colors.
 * @param color1 Starting hex color (e.g., "#ff0000")
 * @param color2 Ending hex color (e.g., "#00ff00")
 * @param ratio Value between 0 and 1 (0 = color1, 1 = color2)
 * @returns Interpolated hex color
 */
export function lerpColor(
  color1: string,
  color2: string,
  ratio: number,
): string {
  const [r1, g1, b1] = parseHexTuple(color1);
  const [r2, g2, b2] = parseHexTuple(color2);

  const r = Math.round(r1 + (r2 - r1) * ratio);
  const g = Math.round(g1 + (g2 - g1) * ratio);
  const b = Math.round(b1 + (b2 - b1) * ratio);

  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

export interface HabitColors {
  conforming: string;
  notConforming: string;
}

export const DEFAULT_HABIT_COLORS: HabitColors = {
  conforming: "#00B0FF", // Bright blue
  notConforming: "#F44336", // Red
};

/**
 * Get the background color for a habit graph cell based on conforming ratio.
 * @param conformingRatio Value between 0 and 1
 * @param colors Habit color configuration
 * @returns Hex color string
 */
export function getHabitCellColor(
  conformingRatio: number,
  colors: HabitColors = DEFAULT_HABIT_COLORS,
): string {
  const clampedRatio = Math.max(0, Math.min(1, conformingRatio));
  return lerpColor(colors.notConforming, colors.conforming, clampedRatio);
}
