// @/utils/ui/tag-styles.ts

/**
 * Generate tag styles with appropriate opacity for light/dark modes
 * @param tagColor - Hex color string (e.g., "#FF0000")
 * @param isDark - Whether dark mode is active
 * @returns Object with backgroundColor, borderColor, and hover styles
 */
export function getTagStyles(tagColor: string | null, isDark: boolean = false) {
  if (!tagColor) {
    // Use primary color from CSS variables as fallback
    return {
      backgroundColor: 'oklch(var(--primary) / 0.1)',
      borderColor: 'oklch(var(--primary) / 0.2)',
      '--hover-bg': 'oklch(var(--primary) / 0.4)'
    };
  }

  // Use hex opacity values for better color blending
  const opacity = isDark ? '20' : '08';
  const borderOpacity = isDark ? '40' : '20';

  return {
    backgroundColor: `${tagColor}${opacity}`,
    borderColor: `${tagColor}${borderOpacity}`,
    '--hover-bg': `${tagColor}60`
  };
}

/**
 * Convert hex color to RGBA format
 * @param hexColor - Hex color string
 * @param opacity - Opacity value between 0 and 1
 * @returns RGBA color string
 */
export function hexToRgba(hexColor: string, opacity: number): string {
  // Remove # if present
  const hex = hexColor.replace('#', '');

  // Convert to RGB
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}