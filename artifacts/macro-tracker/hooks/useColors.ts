import { useColorScheme } from 'react-native';
import colors, { accentSwatches } from '@/constants/colors';
import { useThemePreference } from '@/context/ThemeContext';

/**
 * The selected device-local palette follows the chosen light/dark mode and accent.
 */
export function useColors() {
  const systemScheme = useColorScheme();
  const { theme, colorMode, accent } = useThemePreference();
  const mode = colorMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : colorMode;
  const selected = colors.themes[theme][mode];
  const accentOverride = accentSwatches[accent]?.[mode] ?? {};
  return { ...selected, ...accentOverride, radius: colors.radius };
}
