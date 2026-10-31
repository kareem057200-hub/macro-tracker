import { useColorScheme } from 'react-native';
import colors from '@/constants/colors';
import { useThemePreference } from '@/context/ThemeContext';

/**
 * The selected device-local brand palette follows the device's light/dark scheme.
 */
export function useColors() {
  const scheme = useColorScheme();
  const { theme } = useThemePreference();
  const selected = colors.themes[theme];
  return { ...(scheme === 'dark' ? selected.dark : selected.light), radius: colors.radius };
}
