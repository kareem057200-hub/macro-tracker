import { useColorScheme } from 'react-native';
import colors from '@/constants/colors';

const palettes = {
  light: { ...colors.light, radius: colors.radius },
  dark: { ...colors.dark, radius: colors.radius },
};
/**
 * Returns the design tokens for the current color scheme.
 *
 * The returned object contains all color tokens for the active palette
 * plus scheme-independent values like `radius`.
 *
 * Switches between the light and dark palettes based on device appearance.
 */
export function useColors() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? palettes.dark : palettes.light;
}
