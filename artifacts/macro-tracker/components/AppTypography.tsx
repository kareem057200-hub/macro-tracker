import React, { forwardRef } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  type TextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { appFont, type AppFontWeight } from '@/lib/typography';
import { useUiLanguage } from '@/lib/i18n';

function fontWeight(style: TextStyle | undefined): AppFontWeight {
  const family = style?.fontFamily ?? '';
  const weight = String(style?.fontWeight ?? '');
  const hint = `${family} ${weight}`.toLowerCase();
  if (/(semibold|semi-bold|600)/.test(hint)) return 'semibold';
  if (/(bold|700|800|900)/.test(hint)) return 'bold';
  if (/(medium|500)/.test(hint)) return 'medium';
  return 'regular';
}

function localizedFontStyle(
  style: TextProps['style'] | TextInputProps['style'],
): TextProps['style'] {
  const flattened = StyleSheet.flatten(style);
  if (flattened?.fontFamily?.toLowerCase().includes('mono')) return style;
  return [style, { fontFamily: appFont(fontWeight(flattened)) }];
}

export function AppText(props: TextProps) {
  useUiLanguage();
  const { style, ...textProps } = props;
  return <NativeText {...textProps} style={localizedFontStyle(style)} />;
}

export const AppTextInput = forwardRef<TextInput, TextInputProps>(function AppTextInput(props, ref) {
  useUiLanguage();
  const { style, ...inputProps } = props;
  return <NativeTextInput {...inputProps} ref={ref} style={localizedFontStyle(style)} />;
});
