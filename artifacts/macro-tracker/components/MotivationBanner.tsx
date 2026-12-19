'use no memo';
import { tx, txArray, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';

const MESSAGE_INDEX_KEY = 'macro-motivation-index-v1';
type MotivationTopic = 'daily' | 'food' | 'movement';
const messages: Record<MotivationTopic, string[]> = {
  daily: txArray([
    'يومك ما يحتاج الكمال؛ خطوة صغيرة تكفي 🌱',
    'كل رجعة بداية جديدة، خذها على راحتك ✨',
    'اهتم بالعادات اللي تقدر تكررها 💛',
    'تقدمك يبنى بهدوء، لا تقارنه بأحد 🌿',
  ]),
  food: txArray([
    'وجبة متوازنة أهم من وجبة مثالية 🍽️',
    'سجّل اللي تتذكره، وعدّل الكمية متى احتجت 🥗',
    'كل وجبة فرصة تفهم عاداتك أكثر 💚',
    'خذها خطوة خطوة؛ اختياراتك اليومية تصنع الفرق ✨',
  ]),
  movement: txArray([
    'تمرينك على مقاس طاقتك اليوم 💪',
    'خطوة ورا خطوة تصنع فرقًا؛ خلك فخورًا 🎯',
    'الراحة جزء من التقدم، لا تستعجل جسمك 🌿',
    'حركة بسيطة اليوم أحسن من انتظار الوقت المثالي ⚡',
  ]),
};

export function MotivationBanner({
  topic = 'daily',
  compact = false,
}: {
  topic?: MotivationTopic;
  compact?: boolean;
}) {
  useUiLanguage();
  const colors = useColors();
  const topicMessages = messages[topic];
  const [message, setMessage] = useState(topicMessages[0]);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    const storageKey = topic === 'daily' ? MESSAGE_INDEX_KEY : `${MESSAGE_INDEX_KEY}:${topic}`;
    const showNext = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const savedIndex = await AsyncStorage.getItem(storageKey);
        const previousIndex = savedIndex === null ? -1 : Number(savedIndex);
        const nextIndex = Number.isInteger(previousIndex)
          ? (previousIndex + 1) % topicMessages.length
          : 0;
        await AsyncStorage.setItem(storageKey, `${nextIndex}`);
        if (active) setMessage(topicMessages[nextIndex]);
      } catch {
        if (active) setMessage(topicMessages[Math.floor(Math.random() * topicMessages.length)]);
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
  }, [topic, topicMessages]);

  const icon = topic === 'food' ? 'coffee' : topic === 'movement' ? 'activity' : 'sun';
  const iconColor = topic === 'food' ? colors.protein : topic === 'movement' ? colors.carbs : colors.accentForeground;

  return (
    <Card style={logicalStyle([styles.card, compact && styles.compactCard, { backgroundColor: colors.accent, borderColor: colors.border }])}>
      <View style={logicalStyle([styles.icon, compact && styles.compactIcon, { backgroundColor: colors.card }])}>
        <Feather name={icon} size={compact ? 15 : 17} color={iconColor} />
      </View>
      <View style={logicalStyle(styles.copy)}>
        {!compact ? <Text style={logicalStyle([styles.eyebrow, { color: colors.accentForeground }])}>{tx('رسالة اليوم ✨')}</Text> : null}
        <Text style={logicalStyle([styles.message, compact && styles.compactMessage, { color: colors.foreground }])}>{message}</Text>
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
    borderWidth: 1,
  },
  compactCard: {
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactIcon: {
    width: 30,
    height: 30,
    borderRadius: 11,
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
  compactMessage: {
    fontSize: 12,
    lineHeight: 18,
  },
});
