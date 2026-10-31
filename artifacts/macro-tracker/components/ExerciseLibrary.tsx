'use no memo';
import { Feather } from '@/components/SafeFeather';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n, tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { ExerciseGuideContent, GuideHeader, equipmentLabel } from '@/components/ExerciseGuide';
import {
  EQUIPMENT,
  EXERCISE_LIBRARY,
  MUSCLE_GROUPS,
  filterExercises,
  getLibraryExercise,
  type Equipment,
  type LibraryExercise,
  type MuscleGroup,
} from '@/lib/exercise-library';
import { EXERCISE_MEDIA } from '@/lib/exercise-media';
import { useColors } from '@/hooks/useColors';

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={logicalStyle([styles.filterChip, {
        backgroundColor: active ? colors.foreground : colors.card,
        borderColor: active ? colors.foreground : colors.border,
      }])}
    >
      <Text style={logicalStyle([styles.filterText, { color: active ? colors.background : colors.foreground }])}>{label}</Text>
    </Pressable>
  );
}

export default function ExerciseLibraryModal({
  visible,
  onClose,
  onAdd,
  addLabel = tx('أضف للجدول'),
}: {
  visible: boolean;
  onClose: () => void;
  onAdd: (exercises: LibraryExercise[]) => void;
  addLabel?: string;
}) {
  useUiLanguage();
  const colors = useColors();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [videosOnly, setVideosOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [infoId, setInfoId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSelected([]);
      setInfoId(null);
      setQuery('');
      setMuscle(null);
      setEquipment(null);
      setTarget(null);
      setVideosOnly(false);
    }
  }, [visible]);

  const results = useMemo(() => filterExercises({ query, muscle, equipment, target })
    .filter(exercise => !videosOnly || !!EXERCISE_MEDIA[exercise.id]?.video),
  [query, muscle, equipment, target, videosOnly]);
  const targets = useMemo(() => muscle
    ? [...new Set(EXERCISE_LIBRARY.filter(e => e.muscle === muscle).map(e => e.target))]
    : [], [muscle]);
  const changeMuscle = (next: MuscleGroup | null) => { setMuscle(next); setTarget(null); };
  const info = getLibraryExercise(infoId);
  const toggle = (id: string) => setSelected((cur) => cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  const back = () => { if (infoId) setInfoId(null); else onClose(); };
  const submit = () => {
    const items = selected.map((id) => getLibraryExercise(id)).filter((e): e is LibraryExercise => !!e);
    if (items.length) onAdd(items);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={back}>
      <View style={logicalStyle([styles.root, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 24 : insets.top }])}>
        {info ? (
          <>
            <GuideHeader title={t('ex.guideTitle')} onClose={() => setInfoId(null)} backIcon />
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 30 }}>
              <ExerciseGuideContent exercise={info} />
            </ScrollView>
          </>
        ) : (
          <>
            <GuideHeader title={t('ex.libraryTitle')} onClose={onClose} />
            <View style={logicalStyle(styles.controls)}>
              <View style={logicalStyle([styles.search, { backgroundColor: colors.card, borderColor: colors.border }])}>
                <Feather name="search" size={17} color={colors.mutedForeground} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={tx('ابحث: صدر علوي، باي، ليج برس…')}
                  placeholderTextColor={colors.mutedForeground}
                  style={logicalStyle([styles.searchInput, { color: colors.foreground }])}
                  accessibilityLabel={tx('بحث في التمارين')}
                  testID="library-search"
                />
                {query ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={tx('مسح البحث')} onPress={() => setQuery('')} hitSlop={10}>
                    <Feather name="x-circle" size={16} color={colors.mutedForeground} />
                  </Pressable>
                ) : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={logicalStyle(styles.chipScroll)}>
                <FilterChip label={tx('كل العضلات')} active={!muscle} onPress={() => changeMuscle(null)} />
                {MUSCLE_GROUPS.map((m) => (
                  <FilterChip key={m.id} label={m.label} active={muscle === m.id} onPress={() => changeMuscle(muscle === m.id ? null : m.id)} />
                ))}
              </ScrollView>
              {targets.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={logicalStyle(styles.chipScroll)}>
                  <FilterChip label={tx('كل الاستهدافات')} active={!target} onPress={() => setTarget(null)} />
                  {targets.map(t => <FilterChip key={t} label={t} active={target === t} onPress={() => setTarget(target === t ? null : t)} />)}
                </ScrollView>
              ) : null}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={logicalStyle(styles.chipScroll)}>
                <FilterChip label={tx('كل الأدوات')} active={!equipment} onPress={() => setEquipment(null)} />
                {EQUIPMENT.map((e) => (
                  <FilterChip key={e.id} label={e.label} active={equipment === e.id} onPress={() => setEquipment(equipment === e.id ? null : e.id)} />
                ))}
              </ScrollView>
              <View style={logicalStyle(styles.chipRow)}>
                <FilterChip label={tx('كل التمارين ({0})', EXERCISE_LIBRARY.length)} active={!videosOnly} onPress={() => setVideosOnly(false)} />
                <FilterChip label={tx('بفيديو ({0})', Object.values(EXERCISE_MEDIA).filter(item => item.video).length)} active={videosOnly} onPress={() => setVideosOnly(true)} />
              </View>
            </View>
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              scrollEnabled={results.length > 0}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130 + insets.bottom, gap: 8 }}
              ListEmptyComponent={(
                <View style={logicalStyle(styles.empty)}>
                  <Feather name="search" size={22} color={colors.mutedForeground} />
                  <Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>{tx('لا توجد تمارين بهذه الفلاتر. جرّب كلمة أخرى أو أزل فلترًا.')}</Text>
                </View>
              )}
              renderItem={({ item }) => {
                const on = selected.includes(item.id);
                const media = EXERCISE_MEDIA[item.id];
                return (
                  <View style={logicalStyle([styles.row, { backgroundColor: colors.card, borderColor: on ? colors.primary : colors.border }])}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={item.name}
                      onPress={() => toggle(item.id)}
                      style={logicalStyle(styles.rowMain)}
                      testID={`library-select-${item.id}`}
                    >
                      <View style={logicalStyle([styles.check, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent' }])}>
                        {on ? <Feather name="check" size={15} color={colors.primaryForeground} /> : null}
                      </View>
                      <View style={logicalStyle({ flex: 1, gap: 3 })}>
                        <Text style={logicalStyle([styles.rowTitle, { color: colors.foreground }])}>{item.name}</Text>
                        <Text style={logicalStyle([styles.rowMeta, { color: colors.mutedForeground }])}>
                          {item.target} · {equipmentLabel(item)}{media?.video ? tx(' · فيديو') : media?.audio ? tx(' · صوت') : ''}
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tx('طريقة أداء {0}', item.name)}
                      onPress={() => setInfoId(item.id)}
                      style={logicalStyle([styles.infoBtn, { backgroundColor: colors.secondary }])}
                      testID={`library-info-${item.id}`}
                    >
                      <Feather name="info" size={18} color={colors.secondaryForeground} />
                    </Pressable>
                  </View>
                );
              }}
            />
            <View style={logicalStyle([styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 12 }])}>
              {selected.length ? (
                <Pressable accessibilityRole="button" onPress={() => setSelected([])} style={logicalStyle(styles.clear)}>
                  <Text style={logicalStyle({ color: colors.mutedForeground, fontWeight: '700', fontSize: 13 })}>{tx('إلغاء التحديد')}</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                disabled={!selected.length}
                onPress={submit}
                style={logicalStyle([styles.addBtn, { backgroundColor: colors.primary, opacity: selected.length ? 1 : 0.45 }])}
                testID="library-add-selected"
              >
                <Feather name="plus" size={18} color={colors.primaryForeground} />
                <Text style={logicalStyle([styles.addText, { color: colors.primaryForeground }])}>
                  {selected.length ? `${addLabel} (${selected.length})` : tx('اختر تمرينًا أو أكثر')}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  controls: { paddingTop: 12, gap: 8 },
  search: { marginHorizontal: 16, minHeight: 48, borderRadius: 14, borderWidth: 1, flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  searchInput: { flex: 1, fontSize: 15, textAlign: 'right', writingDirection: 'rtl', minHeight: 46 },
  chipScroll: { flexGrow: 0 },
  chipRow: { flexDirection: 'row-reverse', gap: 6, paddingHorizontal: 16, paddingVertical: 2 },
  filterChip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, justifyContent: 'center' },
  filterText: { fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row-reverse', alignItems: 'center', borderWidth: 1.5, borderRadius: 18, paddingLeft: 8, marginTop: 4 },
  rowMain: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 12, minHeight: 64 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  rowMeta: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  infoBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 20 },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingTop: 12, paddingHorizontal: 16, flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  clear: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 6 },
  addBtn: { flex: 1, minHeight: 52, borderRadius: 16, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addText: { fontSize: 15, fontWeight: '800' },
});
