import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useAuth } from '@clerk/expo';
import { useSubmitFoodCorrection } from '@workspace/api-client-react';
import { AppText as Text } from '@/components/AppTypography';
import { ActionButton } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import type { FoodProduct } from '@/lib/foods';
import { tx, logicalStyle } from '@/lib/i18n';
import { parseDecimalInput } from '@/lib/number-input';

export function FoodCorrectionForm({ food }: { food: FoodProduct }) {
  const colors = useColors();
  const { isSignedIn } = useAuth();
  const submit = useSubmitFoodCorrection();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [values, setValues] = useState(['', '', '', '']);
  const basis = food.nutritionBasis === '100ml' ? '100ml' : '100g';
  const labels = [tx('السعرات'), tx('البروتين'), tx('الكربوهيدرات'), tx('الدهون')];

  const send = () => {
    const parsed = values.map(parseDecimalInput);
    if (parsed.some((value) => value === null || !Number.isFinite(value) || value < 0)) {
      setNotice(tx('أدخل القيم الأربع بأرقام غير سالبة.'));
      return;
    }
    const [calories, protein, carbs, fat] = parsed as [number, number, number, number];
    if (calories > 900 || protein > 100 || carbs > 100 || fat > 100 || protein + carbs + fat > 100) {
      setNotice(tx('راجع حدود القيم الغذائية ثم حاول مجددًا.'));
      return;
    }
    submit.mutate({
      data: {
        productName: food.name,
        brand: food.brand,
        ...(food.barcode ? { barcode: food.barcode } : {}),
        ...(food.packageQuantity ? { packageSize: food.packageQuantity } : {}),
        basis,
        oldValues: { calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat },
        values: { calories, protein, carbs, fat },
      },
    }, {
      onSuccess: () => {
        setNotice(tx('وصلنا تصحيحك وبنراجعه.'));
        setOpen(false);
      },
      onError: () => setNotice(tx('تعذر الإرسال. راجع القيم وحاول مرة أخرى.')),
    });
  };

  return (
    <View style={{ gap: 8, marginVertical: 8 }}>
      <Pressable
        accessibilityRole="button"
        testID="report-wrong-values"
        onPress={() => {
          if (!isSignedIn) {
            setNotice(tx('سجّل الدخول لإرسال التصحيح.'));
            return;
          }
          setNotice('');
          setOpen((current) => !current);
        }}
      >
        <Text style={logicalStyle({ color: colors.primary, textAlign: 'center' })}>{tx('السعرات غلط؟ صحّحها')}</Text>
      </Pressable>
      {open ? (
        <>
          <Text style={logicalStyle({ color: colors.mutedForeground, textAlign: 'right' })}>
            {basis === '100ml' ? tx('القيم لكل 100 مل') : tx('القيم لكل 100 غ')}
          </Text>
          {labels.map((label, index) => (
            <TextInput
              key={label}
              placeholder={label}
              placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad"
              value={values[index]}
              onChangeText={(text) => setValues((current) => current.map((value, itemIndex) => itemIndex === index ? text : value))}
              style={{
                borderWidth: 1,
                borderColor: colors.input,
                borderRadius: 12,
                padding: 10,
                color: colors.foreground,
                textAlign: 'right',
              }}
            />
          ))}
          <ActionButton title={tx('أرسل التصحيح')} onPress={send} disabled={submit.isPending} />
        </>
      ) : null}
      {notice ? <Text style={logicalStyle({ color: colors.mutedForeground, textAlign: 'right' })}>{notice}</Text> : null}
    </View>
  );
}
