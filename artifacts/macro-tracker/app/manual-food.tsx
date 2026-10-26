import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { ActionButton, Card, Field, Heading, SmallTag } from '@/components/MacroUI';
import { useMacro, type MealName } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Platform, Pressable } from 'react-native';

const MEALS: MealName[] = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];

export default function ManualFoodScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ barcode?: string; name?: string; brand?: string }>();
  const { addFood } = useMacro();
  const [name, setName] = useState(typeof params.name === 'string' ? params.name : '');
  const [brand, setBrand] = useState(typeof params.brand === 'string' ? params.brand : '');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [grams, setGrams] = useState('100');
  const [meal, setMeal] = useState<MealName>('الغداء');

  const save = () => {
    if ([calories, protein, carbs, fat].some((value) => !value.trim())) {
      return Alert.alert('الماكروز ناقصة', 'أدخل السعرات والبروتين والكربوهيدرات والدهون من الملصق الغذائي.');
    }
    const values = [calories, protein, carbs, fat, grams].map(Number);
    if (!name.trim()) return Alert.alert('اسم المنتج مطلوب', 'اكتب اسم المنتج أولًا.');
    if (!meal.trim()) return Alert.alert('اسم الوجبة مطلوب', 'اكتب اسمًا للوجبة أو اختر أحد الخيارات.');
    if (values.some((value) => !Number.isFinite(value) || value < 0) || values[4] <= 0) {
      return Alert.alert('تحقق من القيم', 'أدخل أرقامًا صحيحة، والكمية يجب أن تكون أكبر من صفر.');
    }
    addFood(
      {
        id: `manual-${Date.now()}`,
        name: name.trim(),
        brand: brand.trim(),
        calories: values[0],
        protein: values[1],
        carbs: values[2],
        fat: values[3],
        barcode: typeof params.barcode === 'string' ? params.barcode : undefined,
        nutritionComplete: true,
        source: 'manual',
      },
      meal,
      values[4],
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.modalHeader, { paddingTop: topInset + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.close} accessibilityLabel="إغلاق">
          <Feather name="x" size={21} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>منتج جديد</Text>
      </View>
      <KeyboardAwareScrollViewCompat
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 30 }]}
        bottomOffset={70}
        keyboardShouldPersistTaps="handled"
      >
        <Heading
          title={params.name ? 'أكمل بيانات المنتج' : 'أضف بيانات المنتج'}
          subtitle={params.name
            ? 'بيانات الماكروز ناقصة؛ أكملها من الملصق لكل 100 غرام.'
            : 'أدخل القيم لكل 100 غرام من الملصق الغذائي'}
        />
        {params.barcode ? (
          <Card style={styles.barcodeCard}>
            <Feather name="maximize" size={17} color={colors.accentForeground} />
            <Text style={[styles.barcodeText, { color: colors.foreground }]}>{params.barcode}</Text>
            <SmallTag label="باركود" active />
          </Card>
        ) : null}
        <Card style={styles.form}>
          <Field label="اسم المنتج" value={name} onChangeText={setName} placeholder="مثال: زبادي يوناني" testID="manual-name" />
          <Field label="العلامة التجارية (اختياري)" value={brand} onChangeText={setBrand} placeholder="اسم الشركة" testID="manual-brand" />
          <View style={styles.nutrients}>
            <Field label="السعرات" value={calories} onChangeText={setCalories} keyboardType="decimal-pad" placeholder="0" testID="manual-calories" />
            <Field label="البروتين (غ)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="0" testID="manual-protein" />
            <Field label="الكربوهيدرات (غ)" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" placeholder="0" testID="manual-carbs" />
            <Field label="الدهون (غ)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" placeholder="0" testID="manual-fat" />
          </View>
          <Field label="الكمية التي أكلتها (غ)" value={grams} onChangeText={setGrams} keyboardType="decimal-pad" placeholder="100" testID="manual-grams" />
          <Field
            label="اسم الوجبة"
            value={meal}
            onChangeText={setMeal}
            placeholder="مثال: وجبة قبل التمرين"
            maxLength={32}
            testID="manual-meal-name"
          />
          <View style={styles.mealPicker}>
            {MEALS.map((option) => (
              <Pressable key={option} onPress={() => setMeal(option)} testID={`manual-meal-${option}`}>
                <SmallTag label={option} active={meal === option} />
              </Pressable>
            ))}
          </View>
          <ActionButton title="احفظ وأضف إلى يومي" onPress={save} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-manual-food" />
        </Card>
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>راجع الملصق الغذائي؛ تختلف القيم باختلاف نوع المنتج وحجم الحصة.</Text>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  modalHeader: { paddingHorizontal: 20, paddingBottom: 14, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  close: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  content: { paddingHorizontal: 20, gap: 16 },
  barcodeCard: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  barcodeText: { flex: 1, textAlign: 'right', fontSize: 13, fontWeight: '700', marginHorizontal: 12 },
  form: { gap: 14 },
  nutrients: { gap: 12 },
  mealPicker: { flexDirection: 'row-reverse', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
});
