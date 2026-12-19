'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { useAuth } from '@clerk/expo';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Camera } from 'expo-camera';
import * as Notifications from 'expo-notifications';
import { ActionButton, Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { enableDevicePush, PUSH_TOKEN_KEY } from '@/lib/device-permissions';

const DISMISS_KEY = 'macro-device-permissions-dismissed-v1';
type Permission = { granted: boolean; canAskAgain: boolean };

/** First-use, nonblocking explanation. Never requests microphone/photos or uploads images. */
export function DevicePermissionCard({ alwaysVisible = false, cameraOnly = false }: { alwaysVisible?: boolean; cameraOnly?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  const { isSignedIn, userId } = useAuth();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [camera, setCamera] = useState<Permission | null>(null);
  const [notifications, setNotifications] = useState<Permission | null>(null);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState<'camera' | 'notifications' | null>(null);
  const [message, setMessage] = useState('');
  const mounted = useRef(true);
  const running = useRef(false);

  const refresh = useCallback(async () => {
    if (Platform.OS === 'web') { setReady(true); return; }
    try {
      const [c, n, token, dismissal] = await Promise.all([
        Camera.getCameraPermissionsAsync(), Notifications.getPermissionsAsync(),
        AsyncStorage.getItem(PUSH_TOKEN_KEY), AsyncStorage.getItem(DISMISS_KEY),
      ]);
      if (!mounted.current) return;
      setCamera(c); setNotifications(n); setRegistered(!!token); setDismissed(dismissal === 'yes');
    } catch {
      if (mounted.current) setMessage(tx('تعذر قراءة حالة الأذونات. يمكنك المحاولة من الأزرار أدناه.'));
    } finally {
      if (mounted.current) setReady(true);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && !running.current) void refresh();
    });
    return () => { mounted.current = false; subscription.remove(); };
  }, [refresh]);

  const request = async (kind: 'camera' | 'notifications') => {
    if (running.current) return;
    running.current = true; setBusy(kind); setMessage('');
    try {
      if (kind === 'notifications') {
        if (!isSignedIn || !userId) throw new Error(tx('سجّل الدخول لتفعيل إشعارات هذا الجهاز.'));
        await enableDevicePush(userId);
        if (mounted.current) { setRegistered(true); setMessage(tx('تم تفعيل الإشعارات وتسجيل الجهاز لاستقبالها.')); }
      } else {
        const current = await Camera.getCameraPermissionsAsync();
        if (!current.granted && !current.canAskAgain) {
          throw new Error(tx('إذن الكاميرا مرفوض. افتح إعدادات الهاتف لتفعيله.'));
        }
        const result = current.granted ? current : await Camera.requestCameraPermissionsAsync();
        if (mounted.current) {
          setCamera(result);
          setMessage(result.granted ? tx('تم السماح بالكاميرا. لن تُفتح إلا عند اختيار التصوير أو مسح الباركود.')
            : tx('لم تسمح بالكاميرا. يمكنك متابعة التسجيل بالكتابة وتفعيلها لاحقًا.'));
        }
      }
    } catch (error) {
      if (mounted.current) setMessage(error instanceof Error ? error.message : tx('تعذر تفعيل الإذن. حاول مرة أخرى.'));
    } finally {
      running.current = false;
      if (mounted.current) { setBusy(null); await refresh(); }
    }
  };
  const dismiss = async () => {
    try {
      await AsyncStorage.setItem(DISMISS_KEY, 'yes');
      if (mounted.current) setDismissed(true);
    } catch { setMessage(tx('تعذر حفظ اختيارك. حاول مرة أخرى.')); }
  };
  if (!ready || (!alwaysVisible && (Platform.OS === 'web' || dismissed ||
    (camera?.granted && notifications?.granted && registered)))) return null;
  const blocked = (camera && !camera.granted && !camera.canAskAgain) ||
    (notifications && !notifications.granted && !notifications.canAskAgain);
  return (
    <View testID="device-permissions-card"><Card>
      <Text style={logicalStyle([s.title, { color: colors.foreground }])}>{tx('أذونات التطبيق')}</Text>
      <Text style={logicalStyle([s.body, { color: colors.mutedForeground }])}>
        {cameraOnly ? tx('اسمح بالكاميرا لتصوير الوجبات ومسح الباركود. لن تُفتح إلا باختيارك.')
          : tx('فعّل الإشعارات لتصلك التنبيهات، واسمح بالكاميرا لتصوير الوجبات ومسح الباركود. الاختيار لك، ويمكنك استخدام التطبيق دون هذه الأذونات.')}
      </Text>
      {Platform.OS === 'web' ? <Text style={logicalStyle([s.body, { color: colors.mutedForeground }])}>{tx('طلبات السماح تظهر في نسخة الهاتف المثبتة. معاينة الويب لا تفعّل إشعارات الهاتف.')}</Text> : (
        <View style={logicalStyle(s.actions)}>
          {!cameraOnly ? <ActionButton title={!isSignedIn ? tx('سجّل الدخول لتفعيل الإشعارات') : notifications?.granted && registered ? tx('الإشعارات مفعّلة') : tx('السماح بالإشعارات')}
            onPress={() => void request('notifications')} disabled={!!busy || !isSignedIn || !!(notifications?.granted && registered)}
            loading={busy === 'notifications'} testID="allow-notifications" /> : null}
          <ActionButton title={camera?.granted ? tx('الكاميرا مسموحة') : tx('السماح بالكاميرا')}
            onPress={() => void request('camera')} disabled={!!busy || camera?.granted}
            loading={busy === 'camera'} testID="allow-camera" secondary />
        </View>
      )}
      {message ? <Text accessibilityLiveRegion="polite" style={logicalStyle([s.body, { color: colors.foreground }])}>{message}</Text> : null}
      {blocked ? <ActionButton title={tx('إعدادات الهاتف')} secondary disabled={!!busy}
        onPress={() => void Linking.openSettings().catch(() => setMessage(tx('افتح إعدادات الهاتف ثم التطبيقات ثم ماكروز ثم الأذونات.')))} /> : null}
      {!alwaysVisible ? <ActionButton title={tx('لاحقًا')} secondary disabled={!!busy} onPress={() => void dismiss()} testID="permissions-later" /> : null}
    </Card></View>
  );
}
const s = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', textAlign: 'right' },
  body: { fontSize: 14, lineHeight: 23, textAlign: 'right', marginTop: 8, marginBottom: 10 },
  actions: { gap: 10 },
});
