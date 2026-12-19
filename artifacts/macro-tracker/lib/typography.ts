import { getCurrentLanguage } from '@/lib/i18n';

export type AppFontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

const ARABIC_FONTS: Record<AppFontWeight, string> = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
};

const LATIN_FONTS: Record<AppFontWeight, string> = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export function appFont(weight: AppFontWeight = 'regular'): string {
  return getCurrentLanguage() === 'en' ? LATIN_FONTS[weight] : ARABIC_FONTS[weight];
}
