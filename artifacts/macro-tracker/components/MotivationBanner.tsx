'use no memo';
import { tx, txArray, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';

const MESSAGE_INDEX_KEY = 'macro-motivation-index-v1';
const messages = txArray([
  'كل خطوة صغيرة تسجلها اليوم تقرّبك من عادة أثبت.',
  'الاستمرار أهم من اليوم المثالي؛ ارجع لخطتك بهدوء.',
  'تقدمك لا يُقاس برقم واحد. اهتم بعاداتك وستأتي النتائج.',
  'وجبة متوازنة وماء كافٍ ونوم جيد: أساس قوي ليومك.',
  'خذ وقتك. التغيير الصحي رحلة تبنيها يومًا بعد يوم.',
  'احتفل بالتزامك اليوم، حتى لو كانت الخطوة بسيطة.',
  'الراحة جزء من التمرين، والاستمرارية جزء من النجاح.',
  'اختر اليوم خطوة واحدة تستطيع تكرارها غدًا.',
  'جسمك يستحق رعاية هادئة، لا ضغطًا أو مقارنة.',
  'التسجيل يساعدك على الفهم، وليس على الحكم على نفسك.',
  'أنت تبني أسلوب حياة يناسبك، وليس سباقًا مع أحد.',
  'ابدأ من حيث أنت، وبالوتيرة التي تستطيع الاستمرار عليها.',
]);

export function MotivationBanner() {
  useUiLanguage();
  const colors = useColors();
  const [message, setMessage] = useState(messages[0]);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    const showNext = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const savedIndex = await AsyncStorage.getItem(MESSAGE_INDEX_KEY);
        const previousIndex = savedIndex === null ? -1 : Number(savedIndex);
        const nextIndex = Number.isInteger(previousIndex)
          ? (previousIndex + 1) % messages.length
          : 0;
        await AsyncStorage.setItem(MESSAGE_INDEX_KEY, `${nextIndex}`);
        if (active) setMessage(messages[nextIndex]);
      } catch {
        if (active) setMessage(messages[Math.floor(Math.random() * messages.length)]);
      } finally {
        busy.current = false;
      }
    };

    void showNext();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void showNext();
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return (
    <Card style={logicalStyle([styles.card, { backgroundColor: colors.accent }])}>
      <View style={logicalStyle([styles.icon, { backgroundColor: colors.card }])}>
        <Feather name="sun" size={17} color={colors.accentForeground} />
      </View>
      <View style={logicalStyle(styles.copy)}>
        <Text style={logicalStyle([styles.eyebrow, { color: colors.accentForeground }])}>{tx('رسالة اليوم ✨')}</Text>
        <Text style={logicalStyle([styles.message, { color: colors.foreground }])}>{message}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 13,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 3,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
  },
  message: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
  },
});
