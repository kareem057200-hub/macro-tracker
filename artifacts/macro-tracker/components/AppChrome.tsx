import { isProminent } from '@/lib/update-policy';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@/components/SafeFeather';
import { useColors } from '@/hooks/useColors';
import { useI18n , logicalStyle} from '@/lib/i18n';
import { useAppUpdates } from '@/lib/app-updates';

/** Compact top switch. Shows the language you will switch TO, like the store reference. */
export function LanguageToggle({ testID = 'language-toggle' }: { testID?: string }) {
  const colors = useColors();
  const { t, toggleLanguage, language } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('lang.a11y')}
      testID={testID}
      hitSlop={6}
      onPress={toggleLanguage}
      style={logicalStyle(({ pressed }) => [styles.toggle, { borderColor: colors.primary, backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 }])}
    >
      <Feather name="globe" size={13} color={colors.primary} />
      <Text style={logicalStyle([styles.toggleText, { color: colors.primary }])}>{language === 'ar' ? 'EN' : 'ع'}</Text>
    </Pressable>
  );
}

/** Non-blocking update notice. Renders nothing unless an update needs the user's decision. */
export function UpdateBanner({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const colors = useColors();
  const { t, row, textAlign, writingDirection } = useI18n();
  const { phase, deferred, check, download, install, defer } = useAppUpdates();
  const text = { textAlign, writingDirection } as const;

  const prominent = isProminent(phase, deferred);
  if (!alwaysShow && !prominent) return null;

  let icon: React.ComponentProps<typeof Feather>['name'] = 'refresh-cw';
  let title = t('upd.idle');
  let body: string | null = null;
  if (phase === 'unsupported') { icon = 'info'; title = t('upd.unsupported'); }
  else if (phase === 'checking') { title = t('upd.checking'); }
  else if (phase === 'available') { icon = 'download-cloud'; title = t('upd.available'); body = t('upd.availableBody'); }
  else if (phase === 'downloading') { title = t('upd.downloading'); }
  else if (phase === 'ready') { icon = 'check-circle'; title = t('upd.ready'); body = t('upd.readyBody'); }
  else if (phase === 'error') { icon = 'alert-circle'; title = t('upd.error'); }
  else if (phase === 'offline') { icon = 'wifi-off'; title = t('upd.offline'); }

  const tint = phase === 'error' ? colors.destructive : colors.primary;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={logicalStyle([styles.banner, { backgroundColor: prominent ? colors.accent : colors.card, borderColor: prominent ? tint : colors.border }])}
    >
      <View style={logicalStyle([styles.bannerHead, { flexDirection: row }])}>
        {phase === 'checking' || phase === 'downloading'
          ? <ActivityIndicator size="small" color={tint} />
          : <Feather name={icon} size={18} color={tint} />}
        <View style={logicalStyle({ flex: 1, gap: 3 })}>
          <Text style={logicalStyle([styles.bannerTitle, text, { color: colors.foreground }])}>{title}</Text>
          {body ? <Text style={logicalStyle([styles.bannerBody, text, { color: colors.mutedForeground }])}>{body}</Text> : null}
        </View>
        {phase === 'available' && !alwaysShow ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('upd.a11yDismiss')} hitSlop={8} onPress={defer}>
            <Feather name="x" size={16} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      <View style={logicalStyle([styles.actions, { flexDirection: row }])}>
        {phase === 'available' ? (
          <>
            <Btn label={t('upd.download')} onPress={() => { void download(); }} primary testID="update-download" />
            {!alwaysShow ? <Btn label={t('upd.defer')} onPress={defer} /> : null}
          </>
        ) : phase === 'ready' ? (
          <>
            <Btn label={t('upd.install')} onPress={install} primary testID="update-install" />
            {!alwaysShow ? <Btn label={t('common.later')} onPress={defer} /> : null}
          </>
        ) : phase === 'error' || phase === 'offline' ? (
          <Btn label={t('common.retry')} onPress={() => { void check(true); }} primary />
        ) : phase === 'idle' && alwaysShow ? (
          <Btn label={t('upd.checkNow')} onPress={() => { void check(true); }} testID="update-check" />
        ) : null}
      </View>
    </View>
  );
}

function Btn({ label, onPress, primary, testID }: { label: string; onPress: () => void; primary?: boolean; testID?: string }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      style={logicalStyle(({ pressed }) => [styles.btn, { backgroundColor: primary ? colors.primary : colors.muted, opacity: pressed ? 0.8 : 1 }])}
    >
      <Text style={logicalStyle({ color: primary ? colors.primaryForeground : colors.foreground, fontWeight: '800', fontSize: 13.5 })}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingHorizontal: 11, borderRadius: 18, borderWidth: 1.5 },
  toggleText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  banner: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 12 },
  bannerHead: { alignItems: 'flex-start', gap: 10 },
  bannerTitle: { fontSize: 14.5, fontWeight: '800', lineHeight: 21 },
  bannerBody: { fontSize: 12.5, lineHeight: 19 },
  actions: { gap: 8, flexWrap: 'wrap' },
  btn: { minHeight: 42, paddingHorizontal: 16, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
