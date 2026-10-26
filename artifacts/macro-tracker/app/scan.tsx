import { Feather } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMacro } from '@/context/MacroContext';
import { getFoodByBarcode } from '@/lib/foods';
import { useColors } from '@/hooks/useColors';

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const { setSelectedFood } = useMacro();
  const [busy, setBusy] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [message, setMessage] = useState('');

  const scan = async (result: BarcodeScanningResult) => {
    if (busy || scanned) return;
    setScanned(true);
    setBusy(true);
    setMessage('نبحث عن المنتج...');
    try {
      const product = await getFoodByBarcode(result.data);
      if (product) {
        setSelectedFood(product);
        router.back();
        return;
      }
      router.replace({ pathname: '/manual-food', params: { barcode: result.data } });
    } catch {
      setMessage('تعذر الاتصال. تأكد من الإنترنت ثم حاول مجددًا.');
      setBusy(false);
    }
  };

  if (!permission) {
    return <View style={[styles.center, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.primary} /></View>;
  }

  if (!permission.granted) {
    const blocked = permission.status === 'denied' && !permission.canAskAgain;
    return (
      <View style={[styles.permissionScreen, { backgroundColor: colors.background, paddingTop: insets.top + 24 }]}>
        <Pressable style={styles.close} onPress={() => router.back()} accessibilityLabel="إغلاق">
          <Feather name="x" size={23} color={colors.foreground} />
        </Pressable>
        <View style={[styles.permissionIcon, { backgroundColor: colors.accent }]}><Feather name="camera" size={30} color={colors.accentForeground} /></View>
        <Text style={[styles.permissionTitle, { color: colors.foreground }]}>نحتاج إذن الكاميرا</Text>
        <Text style={[styles.permissionText, { color: colors.mutedForeground }]}>استخدم الكاميرا لمسح باركود المنتج والبحث عن قيمه الغذائية.</Text>
        <Pressable
          onPress={() => (blocked && Platform.OS !== 'web' ? Linking.openSettings() : requestPermission())}
          style={[styles.permissionButton, { backgroundColor: colors.primary }]}
          testID="request-camera"
        >
          <Text style={{ color: colors.primaryForeground, fontWeight: '700' }}>{blocked ? 'افتح الإعدادات' : 'السماح بالكاميرا'}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/manual-food')} style={styles.manualLink}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>أدخل بيانات المنتج يدويًا</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.scanner}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'qr'] }}
        onBarcodeScanned={busy || scanned ? undefined : scan}
      />
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 18 }]}>
        <Pressable style={styles.close} onPress={() => router.back()} accessibilityLabel="إغلاق الماسح">
          <Feather name="x" size={22} color="#ffffff" />
        </Pressable>
        <View style={styles.scanTip}>
          <Text style={styles.scanTitle}>وجّه الكاميرا نحو الباركود</Text>
          <Text style={styles.scanSub}>ثبّت المنتج داخل الإطار</Text>
        </View>
        <View style={styles.scanWindow} pointerEvents="none">
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>
        <View style={styles.statusWrap}>
          {busy ? (
            <View style={styles.statusPill}><ActivityIndicator color="#ffffff" /><Text style={styles.statusText}>{message}</Text></View>
          ) : (
            <Text style={styles.statusText}>سيتم البحث في مكتبة المنتجات تلقائيًا</Text>
          )}
          {message.includes('تعذر') ? (
            <Pressable style={[styles.retry, { backgroundColor: colors.primary }]} onPress={() => { setScanned(false); setBusy(false); setMessage(''); }}>
              <Text style={{ color: colors.primaryForeground, fontWeight: '700' }}>حاول مرة أخرى</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => router.push('/manual-food')} style={styles.manualLink}>
            <Text style={styles.manualLight}>إدخال يدوي بدلًا من المسح</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scanner: { flex: 1, backgroundColor: '#101512' },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24 },
  close: { alignSelf: 'flex-start', width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  scanTip: { alignItems: 'center', gap: 6 },
  scanTitle: { color: '#ffffff', fontSize: 21, fontWeight: '800', textAlign: 'center' },
  scanSub: { color: '#e2e6e1', fontSize: 13, textAlign: 'center' },
  scanWindow: { width: 270, height: 190, position: 'relative' },
  corner: { width: 36, height: 36, position: 'absolute', borderColor: '#e6a36d' },
  cornerTL: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 13 },
  cornerTR: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 13 },
  cornerBL: { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 13 },
  cornerBR: { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 13 },
  statusWrap: { minHeight: 120, alignItems: 'center', gap: 12 },
  statusPill: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  statusText: { color: '#ffffff', fontSize: 13, textAlign: 'center' },
  retry: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 15 },
  manualLink: { padding: 8 },
  manualLight: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  permissionScreen: { flex: 1, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center', gap: 14 },
  permissionIcon: { width: 72, height: 72, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  permissionTitle: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  permissionText: { textAlign: 'center', writingDirection: 'rtl', lineHeight: 22, fontSize: 14, marginBottom: 5 },
  permissionButton: { paddingHorizontal: 22, paddingVertical: 14, borderRadius: 16, minWidth: 190, alignItems: 'center' },
});
