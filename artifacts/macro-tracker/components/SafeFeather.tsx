import React from 'react';
import { Text } from 'react-native';
import { Feather as FontIcon } from '@expo/vector-icons';
import { useFonts } from 'expo-font';

// The library's icon component awaits its font in componentDidMount without
// catching rejection. Mount it only after loading succeeds; a missing decorative
// glyph must not crash an otherwise usable screen on a slow/offline connection.
export function Feather(props: React.ComponentProps<typeof FontIcon>) {
  const [loaded] = useFonts(FontIcon.font);
  if (!loaded) return <Text accessible={false} style={[{ width: props.size ?? 24, height: props.size ?? 24 }, props.style]}>{' '}</Text>;
  return <FontIcon {...props} />;
}
