/**
 * Color utility functions
 */

/**
 * Parse a hex color string to RGB values
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  // Remove # if present
  const cleanHex = hex.replace(/^#/, "");

  // Handle shorthand (#RGB) and full (#RRGGBB) formats
  let fullHex = cleanHex;
  if (cleanHex.length === 3) {
    fullHex = cleanHex
      .split("")
      .map((c) => c + c)
      .join("");
  }

  if (fullHex.length !== 6) {
    return null;
  }

  const result = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

/**
 * Calculate relative luminance of a color
 * Based on WCAG 2.0 formula
 */
function getLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const sRGB = c / 255;
    return sRGB <= 0.03928
      ? sRGB / 12.92
      : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Determine if a color is light or dark based on luminance
 */
export function isLightColor(color: string): boolean {
  const rgb = hexToRgb(color);
  if (!rgb) {
    // Default to assuming light if we can't parse
    return true;
  }
  const luminance = getLuminance(rgb.r, rgb.g, rgb.b);
  return luminance > 0.179; // Threshold for WCAG AA contrast
}

const contrastCache = new Map<string, string>();
const withAlphaCache = new Map<string, string>();
const MAX_COLOR_CACHE_ENTRIES = 256;

/**
 * Get a contrasting text color (black or white) for a given background color
 */
export function getContrastColor(backgroundColor: string): string {
  const cached = contrastCache.get(backgroundColor);
  if (cached !== undefined) return cached;
  const result = isLightColor(backgroundColor) ? "#000000" : "#FFFFFF";
  if (contrastCache.size >= MAX_COLOR_CACHE_ENTRIES) {
    contrastCache.clear();
  }
  contrastCache.set(backgroundColor, result);
  return result;
}

/**
 * Lighten or darken a color by a percentage
 * @param color Hex color string
 * @param percent Positive to lighten, negative to darken (-100 to 100)
 */
export function adjustColorBrightness(color: string, percent: number): string {
  const rgb = hexToRgb(color);
  if (!rgb) {
    return color;
  }

  const adjust = (value: number) => {
    const delta =
      percent > 0 ? (255 - value) * (percent / 100) : value * (percent / 100);
    return Math.round(Math.min(255, Math.max(0, value + delta)));
  };

  const r = adjust(rgb.r);
  const g = adjust(rgb.g);
  const b = adjust(rgb.b);

  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

/**
 * Return the color with the given alpha applied. Accepts #rgb/#rrggbb hex
 * and rgb()/rgba() strings; falls back to the input color when unparseable.
 */
export function withAlpha(color: string, alpha: number): string {
  const key = `${color}|${alpha}`;
  const cached = withAlphaCache.get(key);
  if (cached !== undefined) return cached;

  let result: string;
  const rgbMatch = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    result = `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${alpha})`;
  } else {
    const rgb = hexToRgb(color);
    result = rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})` : color;
  }

  if (withAlphaCache.size >= MAX_COLOR_CACHE_ENTRIES) {
    withAlphaCache.clear();
  }
  withAlphaCache.set(key, result);
  return result;
}
