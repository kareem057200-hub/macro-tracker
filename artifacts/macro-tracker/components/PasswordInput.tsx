'use no memo';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Feather } from '@/components/SafeFeather';
import { useColors } from '@/hooks/useColors';
import { tx, logicalStyle } from '@/lib/i18n';

export function PasswordInput(props: Omit<TextInputProps, 'secureTextEntry'>) {
  const colors = useColors();
  const [visible, setVisible] = useState(false);

  return (
    <View style={logicalStyle(styles.container)}>
      <TextInput
        {...props}
        secureTextEntry={!visible}
        style={logicalStyle([
          styles.input,
          {
            borderColor: colors.input,
            backgroundColor: colors.card,
            color: colors.foreground,
          },
          props.style,
        ])}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? tx('إخفاء كلمة المرور') : tx('إظهار كلمة المرور')}
        accessibilityState={{ selected: visible }}
        hitSlop={10}
        onPress={() => setVisible((current) => !current)}
        style={logicalStyle(styles.toggle)}
      >
        <Feather
          name={visible ? 'eye-off' : 'eye'}
          size={18}
          color={colors.mutedForeground}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'relative', justifyContent: 'center' },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingStart: 44,
    paddingEnd: 15,
    fontSize: 15,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  toggle: { position: 'absolute', start: 14, padding: 4 },
});
