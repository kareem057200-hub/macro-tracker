import { Feather } from '@/components/SafeFeather';
import { useColors } from '@/hooks/useColors';
import { useUiLanguage, logicalStyle } from '@/lib/i18n';
import { bmiExplanation } from '@/lib/nutrition-calculations';
import { StyleSheet, Text, View } from 'react-native';

export function BmiInterpretation({ bmi, age }: { bmi: number; age: number }) {
  useUiLanguage();
  const colors = useColors();
  const explanation = bmiExplanation(bmi, age);
  return (
    <View
      accessibilityLabel={explanation}
      style={logicalStyle([styles.container, { backgroundColor: colors.secondary, borderColor: colors.border }])}
      testID="bmi-interpretation"
    >
      <Feather name="info" size={16} color={colors.secondaryForeground} />
      <Text style={logicalStyle([styles.text, { color: colors.secondaryForeground }])}>
        {explanation}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 9,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  text: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
