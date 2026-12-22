import { router, type Href } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@/components/SafeFeather';
import { LanguageToggle, UpdateBanner } from '@/components/AppChrome';
import { useColors } from '@/hooks/useColors';
import { useI18n , logicalStyle} from '@/lib/i18n';
import { GUIDE, type GuideTask } from '@/lib/guide-content';
import { normalizeExerciseSearch } from '@/lib/exercise-library';

export default function GuideScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const i = useI18n();
  const { t, language, row, textAlign, writingDirection } = i;
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const text = { textAlign, writingDirection } as const;

  const groups = useMemo(() => {
    const q = normalizeExerciseSearch(query.trim());
    if (!q) return GUIDE;
    return GUIDE.map((g) => ({
      ...g,
      tasks: g.tasks.filter((task) => normalizeExerciseSearch(
        [task.title.ar, task.title.en, task.summary.ar, task.summary.en, task.keywords].join(' '),
      ).includes(q)),
    })).filter((g) => g.tasks.length);
  }, [query]);
  const count = groups.reduce((n, g) => n + g.tasks.length, 0);

  return (
    <View style={logicalStyle([styles.page, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 67 : insets.top }])}>
      <View style={logicalStyle([styles.header, { flexDirection: row, borderBottomColor: colors.border }])}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          style={logicalStyle([styles.iconBtn, { backgroundColor: colors.muted }])}
        >
          <Feather name={i.backIcon} size={19} color={colors.foreground} />
        </Pressable>
        <Text style={logicalStyle([styles.headerTitle, text, { color: colors.foreground }])}>{t('guide.title')}</Text>
        <LanguageToggle />
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={logicalStyle([styles.lede, text, { color: colors.mutedForeground }])}>{t('guide.subtitle')}</Text>
        <View style={logicalStyle([styles.search, { flexDirection: row, backgroundColor: colors.card, borderColor: colors.input }])}>
          <Feather name="search" size={17} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('guide.search')}
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel={t('guide.searchA11y')}
            style={logicalStyle([styles.searchInput, text, { color: colors.foreground }])}
            returnKeyType="search"
            testID="guide-search"
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => setQuery('')} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
        </View>
        {query ? <Text style={logicalStyle([styles.meta, text, { color: colors.mutedForeground }])}>{t('guide.results', { count })}</Text> : null}

        {count === 0 ? (
          <View style={logicalStyle([styles.empty, { borderColor: colors.border }])}>
            <Feather name="compass" size={22} color={colors.mutedForeground} />
            <Text style={logicalStyle([styles.meta, { color: colors.mutedForeground, textAlign: 'center' }])}>{t('guide.empty')}</Text>
          </View>
        ) : null}

        {groups.map((group) => (
          <View key={group.id} style={logicalStyle({ gap: 10 })}>
            <Text style={logicalStyle([styles.groupTitle, text, { color: colors.primary }])}>{group.title[language]}</Text>
            <View style={logicalStyle([styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }])}>
              {group.tasks.map((task, index) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  first={index === 0}
                  open={openId === task.id || (!!query && count <= 3)}
                  onToggle={() => setOpenId(openId === task.id ? null : task.id)}
                />
              ))}
            </View>
          </View>
        ))}

        <View style={logicalStyle({ gap: 10 })}>
          <Text style={logicalStyle([styles.groupTitle, text, { color: colors.primary }])}>{t('guide.updatesSection')}</Text>
          <UpdateBanner alwaysShow />
          <Text style={logicalStyle([styles.meta, text, { color: colors.mutedForeground }])}>{t('guide.privacyNote')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function TaskRow({ task, first, open, onToggle }: { task: GuideTask; first: boolean; open: boolean; onToggle: () => void }) {
  const colors = useColors();
  const { t, language, row, textAlign, writingDirection } = useI18n();
  const text = { textAlign, writingDirection } as const;
  return (
    <View style={logicalStyle([styles.task, !first && { borderTopWidth: 1, borderTopColor: colors.border }])}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={logicalStyle(({ pressed }) => [styles.taskHead, { flexDirection: row, opacity: pressed ? 0.75 : 1 }])}
        testID={`guide-task-${task.id}`}
      >
        <View style={logicalStyle([styles.taskIcon, { backgroundColor: colors.accent }])}>
          <Feather name={task.icon as React.ComponentProps<typeof Feather>['name']} size={17} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle({ flex: 1, gap: 2 })}>
          <Text style={logicalStyle([styles.taskTitle, text, { color: colors.foreground }])}>{task.title[language]}</Text>
          <Text style={logicalStyle([styles.meta, text, { color: colors.mutedForeground }])}>{task.summary[language]}</Text>
        </View>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.mutedForeground} />
      </Pressable>
      {open ? (
        <View style={logicalStyle(styles.taskBody)}>
          {task.steps.map((step, i) => (
            <View key={step.en} style={logicalStyle([styles.step, { flexDirection: row }])}>
              <View style={logicalStyle([styles.stepNum, { backgroundColor: colors.secondary }])}>
                <Text style={logicalStyle({ color: colors.secondaryForeground, fontWeight: '800', fontSize: 11.5 })}>{i + 1}</Text>
              </View>
              <Text style={logicalStyle([styles.stepText, text, { color: colors.foreground }])}>{step[language]}</Text>
            </View>
          ))}
          {task.href ? (
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push(task.href as Href)}
              style={logicalStyle(({ pressed }) => [styles.openBtn, { flexDirection: row, backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 }])}
            >
              <Text style={logicalStyle({ color: colors.primaryForeground, fontWeight: '800', fontSize: 14 })}>{t('common.open')}</Text>
              <Feather name={language === 'ar' ? 'arrow-left' : 'arrow-right'} size={15} color={colors.primaryForeground} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  iconBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '800' },
  lede: { fontSize: 14.5, lineHeight: 22 },
  search: { alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, minHeight: 50 },
  searchInput: { flex: 1, fontSize: 15.5, paddingVertical: 10 },
  meta: { fontSize: 12.5, lineHeight: 19 },
  empty: { alignItems: 'center', gap: 10, padding: 24, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed' },
  groupTitle: { fontSize: 12.5, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  groupCard: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  task: { paddingHorizontal: 14 },
  taskHead: { alignItems: 'center', gap: 12, paddingVertical: 14, minHeight: 56 },
  taskIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  taskTitle: { fontSize: 15, fontWeight: '800' },
  taskBody: { gap: 10, paddingBottom: 16 },
  step: { gap: 10, alignItems: 'flex-start' },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepText: { flex: 1, fontSize: 14, lineHeight: 22 },
  openBtn: { alignSelf: 'stretch', minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
});
