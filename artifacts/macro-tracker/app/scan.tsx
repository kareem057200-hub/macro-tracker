'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { fetch as expoFetch } from 'expo/fetch';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMacro } from '@/context/MacroContext';
import { getFoodByBarcode } from '@/lib/foods';
import { normalizeBarcodeDigits } from '@/lib/food-search-normalization';
import { useColors } from '@/hooks/useColors';

const barcodeTypes = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

function BarcodeTools({
  value,
  onChangeText,
  onLookup,
  onPickImage,
  disabled,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onLookup: () => void;
  onPickImage: () => void;
  disabled: boolean;
}) {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle([styles.barcodeTools, { backgroundColor: colors.card, borderColor: colors.border }])}>
      <Text style={logicalStyle([styles.barcodeToolsTitle, { color: colors.foreground }])}>{tx('أدخل الرقم أو اختر صورة')}</Text>
      <View style={logicalStyle(styles.barcodeEntryRow)}>
        <Pressable
          accessibilityRole="button"
          onPress={onLookup}
          disabled={disabled}
          style={logicalStyle([styles.barcodeSearchButton, { backgroundColor: colors.primary, opacity: disabled ? 0.5 : 1 }])}
          testID="lookup-manual-barcode"
        >
          <Feather name="search" size={17} color={colors.primaryForeground} />
          <Text style={logicalStyle([styles.barcodeSearchText, { color: colors.primaryForeground }])}>{tx('بحث')}</Text>
        </Pressable>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onLookup}
          editable={!disabled}
          keyboardType="number-pad"
          returnKeyType="search"
          placeholder={tx('رقم الباركود')}
          placeholderTextColor={colors.mutedForeground}
          style={logicalStyle([styles.barcodeInput, { color: colors.foreground, borderColor: colors.border }])}
          testID="manual-barcode-input"
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onPickImage}
        disabled={disabled}
        style={logicalStyle([styles.imagePickButton, { backgroundColor: colors.accent, opacity: disabled ? 0.5 : 1 }])}
        testID="pick-barcode-image"
      >
        <Feather name="image" size={16} color={colors.accentForeground} />
        <Text style={logicalStyle([styles.imagePickText, { color: colors.accentForeground }])}>{tx('اختر صورة فيها باركود')}</Text>
      </Pressable>
      <Text style={logicalStyle([styles.imagePrivacyNote, { color: colors.mutedForeground }])}>
        {tx('تُرسل الصورة مؤقتًا لخادم التطبيق لاستخراج الرقم، ولا تُحفظ.')}</Text>
    </View>
  );
}

export default function ScanScreen() {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const { setSelectedFood } = useMacro();
  const cameraRef = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [message, setMessage] = useState('');
  // Failure detection by state, not by matching (translated) message text.
  const scanFailed = !busy && !!message && ![tx('نبحث عن المنتج...'), tx('اختر صورة واضحة للباركود...'), tx('نقرأ الباركود من الصورة...')].includes(message);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [zoom, setZoom] = useState(0);
  const [zoomTrackWidth, setZoomTrackWidth] = useState(0);
  const [availableLenses, setAvailableLenses] = useState<string[]>([]);
  const [selectedLens, setSelectedLens] = useState<string>();
  const [torchOn, setTorchOn] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');

  const updateZoomFromTouch = (event: GestureResponderEvent) => {
    if (zoomTrackWidth <= 0) return;
    const rtlPosition = 1 - event.nativeEvent.locationX / zoomTrackWidth;
    setZoom(Math.max(0, Math.min(1, rtlPosition)));
  };

  const changeFacing = () => {
    setFacing((current) => current === 'back' ? 'front' : 'back');
    setAvailableLenses([]);
    setSelectedLens(undefined);
    setZoom(0);
    setTorchOn(false);
  };

  const lensLabel = (lens: string, index: number) => {
    if (lens.includes('UltraWide')) return tx('واسعة جدًا');
    if (lens.includes('WideAngle')) return tx('واسعة');
    if (lens.includes('Telephoto')) return tx('مقرّبة');
    return tx('عدسة {0}', index + 1);
  };

  const updateAvailableLenses = (lenses: string[]) => {
    setAvailableLenses(lenses);
    setSelectedLens((current) =>
      current && lenses.includes(current)
        ? current
        : lenses.find((lens) => lens.includes('WideAngle')) ?? lenses[0],
    );
  };

  const loadAvailableLenses = () => {
    if (Platform.OS !== 'ios') return;
    void cameraRef.current?.getAvailableLensesAsync()
      .then(updateAvailableLenses)
      .catch(() => setAvailableLenses([]));
  };

  const lookupBarcode = async (value: string) => {
    if (busy || scanned) return;
    const barcode = normalizeBarcodeDigits(value);
    if (!/^(?:\d{8}|\d{12,14})$/.test(barcode)) {
      setMessage(tx('أدخل رقمًا صحيحًا من 8 أو 12 أو 13 أو 14 رقمًا.'));
      return;
    }
    setScanned(true);
    setBusy(true);
    setMessage(tx('نبحث عن المنتج...'));
    try {
      const product = await getFoodByBarcode(barcode);
      if (product) {
        if (product.nutritionComplete === false) {
          router.replace({
            pathname: '/manual-food',
            params: {
              barcode: product.barcode ?? barcode,
              name: product.name,
              brand: product.brand,
            },
          });
          return;
        }
        setSelectedFood(product);
        router.replace('/(tabs)/search');
        return;
      }
      router.replace({ pathname: '/manual-food', params: { barcode } });
    } catch {
      setMessage(tx('تعذر الاتصال. تأكد من الإنترنت ثم حاول مجددًا.'));
      setBusy(false);
      // Keep the camera paused until the user taps Retry; otherwise the same
      // visible barcode immediately launches another request in a loop.
    }
  };

  const scan = (result: BarcodeScanningResult) => {
    void lookupBarcode(result.data);
  };

  const pickBarcodeImage = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(tx('اختر صورة واضحة للباركود...'));
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
        base64: true,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (selection.canceled || !selection.assets[0]) {
        setBusy(false);
        setMessage('');
        return;
      }

      const imageBase64 = selection.assets[0].base64;
      if (!imageBase64) throw new Error(tx('تعذر قراءة الصورة المختارة.'));
      const domain = process.env.EXPO_PUBLIC_DOMAIN;
      if (!domain) throw new Error(tx('تعذر الاتصال بخادم قراءة الباركود.'));

      setMessage(tx('نقرأ الباركود من الصورة...'));
      const response = await expoFetch(`https://${domain}/api/barcode/decode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64 }),
      });
      let data: { barcode?: string; error?: string } | null = null;
      try {
        data = JSON.parse(await response.text()) as { barcode?: string; error?: string };
      } catch {
        data = null;
      }
      if (!response.ok || !data?.barcode) {
        setMessage(data?.error ?? tx('لم نعثر على باركود واضح في الصورة. أدخل الرقم يدويًا أو أعد المحاولة.'));
        setBusy(false);
        return;
      }

      setBarcodeInput(data.barcode);
      setBusy(false);
      setScanned(false);
      await lookupBarcode(data.barcode);
    } catch {
      setMessage(tx('تعذر قراءة الصورة. تحقق من الاتصال أو أدخل رقم الباركود يدويًا.'));
      setBusy(false);
    }
  };

  const barcodeTools = (
    <BarcodeTools
      value={barcodeInput}
      onChangeText={setBarcodeInput}
      onLookup={() => void lookupBarcode(barcodeInput)}
      onPickImage={() => void pickBarcodeImage()}
      disabled={busy}
    />
  );

  if (!permission) {
    return <View style={logicalStyle([styles.center, { backgroundColor: colors.background }])}><ActivityIndicator color={colors.primary} /></View>;
  }

  if (!permission.granted) {
    const blocked = permission.status === 'denied' && !permission.canAskAgain;
    return (
      <View style={logicalStyle([styles.permissionScreen, { backgroundColor: colors.background, paddingTop: insets.top + 24 }])}>
        <Pressable style={logicalStyle(styles.close)} onPress={() => router.back()} accessibilityLabel={tx('إغلاق')}>
          <Feather name="x" size={23} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle([styles.permissionIcon, { backgroundColor: colors.accent }])}><Feather name="camera" size={30} color={colors.accentForeground} /></View>
        <Text style={logicalStyle([styles.permissionTitle, { color: colors.foreground }])}>{tx('نحتاج إذن الكاميرا')}</Text>
        <Text style={logicalStyle([styles.permissionText, { color: colors.mutedForeground }])}>{tx('استخدم الكاميرا لمسح باركود المنتج والبحث عن قيمه الغذائية.')}</Text>
        <Pressable
          onPress={() => (blocked && Platform.OS !== 'web' ? Linking.openSettings() : requestPermission())}
          style={logicalStyle([styles.permissionButton, { backgroundColor: colors.primary }])}
          testID="request-camera"
        >
          <Text style={logicalStyle({ color: colors.primaryForeground, fontWeight: '700' })}>{blocked ? tx('افتح الإعدادات') : tx('السماح بالكاميرا')}</Text>
        </Pressable>
        {barcodeTools}
        <Pressable onPress={() => router.push('/manual-food')} style={logicalStyle(styles.manualLink)}>
          <Text style={logicalStyle({ color: colors.primary, fontWeight: '700' })}>{tx('أدخل بيانات المنتج يدويًا')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={logicalStyle(styles.scanner)}>
      <CameraView
        ref={cameraRef}
        style={logicalStyle(StyleSheet.absoluteFill)}
        facing={facing}
        zoom={zoom}
        selectedLens={Platform.OS === 'ios' ? selectedLens : undefined}
        enableTorch={torchOn && facing === 'back'}
        onCameraReady={loadAvailableLenses}
        onAvailableLensesChanged={Platform.OS === 'ios' ? ({ lenses }) => updateAvailableLenses(lenses) : undefined}
        barcodeScannerSettings={{ barcodeTypes: [...barcodeTypes] }}
        onBarcodeScanned={busy || scanned ? undefined : scan}
      />
      <View style={logicalStyle([styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 18 }])}>
        <Pressable style={logicalStyle(styles.close)} onPress={() => router.back()} accessibilityLabel={tx('إغلاق الماسح')}>
          <Feather name="x" size={22} color={colors.destructiveForeground} />
        </Pressable>
        <View style={logicalStyle(styles.scanTip)}>
          <Text style={logicalStyle([styles.scanTitle, { color: colors.destructiveForeground }])}>{tx('وجّه الكاميرا نحو الباركود')}</Text>
          <Text style={logicalStyle([styles.scanSub, { color: colors.destructiveForeground }])}>{tx('ثبّت المنتج داخل الإطار')}</Text>
        </View>
        <View style={logicalStyle(styles.scanWindow)} pointerEvents="none">
          <View style={logicalStyle([styles.corner, styles.cornerTL, { borderColor: colors.primary }])} />
          <View style={logicalStyle([styles.corner, styles.cornerTR, { borderColor: colors.primary }])} />
          <View style={logicalStyle([styles.corner, styles.cornerBL, { borderColor: colors.primary }])} />
          <View style={logicalStyle([styles.corner, styles.cornerBR, { borderColor: colors.primary }])} />
        </View>
        <View style={logicalStyle(styles.cameraTools)}>
          <View style={logicalStyle(styles.cameraButtons)}>
            {Platform.OS === 'ios' && availableLenses.length > 1 ? (
              <View style={logicalStyle(styles.lensChoices)}>
                {availableLenses.map((lens, index) => (
                  <Pressable
                    key={lens}
                    accessibilityRole="button"
                    accessibilityLabel={tx('اختيار العدسة {0}', lensLabel(lens, index))}
                    onPress={() => setSelectedLens(lens)}
                    style={logicalStyle([styles.lensButton, selectedLens === lens && { backgroundColor: colors.primary }])}
                  >
                    <Text style={logicalStyle([styles.controlLabel, { color: colors.destructiveForeground }, selectedLens === lens && { color: colors.primaryForeground }])}>
                      {lensLabel(lens, index)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={facing === 'back' ? tx('التبديل إلى الكاميرا الأمامية') : tx('التبديل إلى الكاميرا الخلفية')}
              onPress={changeFacing}
              style={logicalStyle(styles.flipButton)}
              testID="switch-camera"
            >
              <Feather name="refresh-cw" size={16} color={colors.destructiveForeground} />
              <Text style={logicalStyle([styles.controlLabel, { color: colors.destructiveForeground }])}>{facing === 'back' ? tx('أمامية') : tx('خلفية')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={torchOn ? tx('إيقاف الفلاش') : tx('تشغيل الفلاش')}
              accessibilityState={{ checked: torchOn, disabled: facing !== 'back' }}
              onPress={() => setTorchOn((current) => !current)}
              disabled={facing !== 'back'}
              style={logicalStyle([styles.flashButton, torchOn && { backgroundColor: colors.primary }, facing !== 'back' && styles.controlDisabled])}
              testID="toggle-flash"
            >
              <Feather name="zap" size={16} color={colors.destructiveForeground} />
            </Pressable>
          </View>
          <View style={logicalStyle(styles.zoomPanel)}>
            <View style={logicalStyle(styles.zoomHeading)}>
              <Text style={logicalStyle([styles.zoomValue, { color: colors.destructiveForeground }])}>{Math.round(zoom * 100)}%</Text>
              <Text style={logicalStyle([styles.zoomTitle, { color: colors.destructiveForeground }])}>{tx('الزوم')}</Text>
            </View>
            <View style={logicalStyle(styles.zoomControl)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('تقليل الزوم')}
                onPress={() => setZoom((value) => Math.max(0, Math.round((value - 0.1) * 10) / 10))}
                style={logicalStyle(styles.zoomButton)}
                testID="zoom-out"
              >
                <Feather name="minus" size={16} color={colors.destructiveForeground} />
              </Pressable>
              <View
                onLayout={(event) => setZoomTrackWidth(event.nativeEvent.layout.width)}
                onStartShouldSetResponder={() => true}
                onMoveShouldSetResponder={() => true}
                onResponderGrant={updateZoomFromTouch}
                onResponderMove={updateZoomFromTouch}
                accessibilityRole="adjustable"
                accessibilityLabel={tx('مستوى الزوم')}
                accessibilityValue={{ min: 0, max: 100, now: Math.round(zoom * 100) }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(event) => {
                  setZoom((value) => Math.max(0, Math.min(1, Math.round((value + (event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)) * 10) / 10)));
                }}
                style={logicalStyle(styles.zoomTrack)}
                testID="zoom-slider"
              >
                <View style={logicalStyle(styles.zoomTrackBackground)} />
                <View pointerEvents="none" style={logicalStyle([styles.zoomTrackFill, { width: zoomTrackWidth * zoom, backgroundColor: colors.primary }])} />
                <View pointerEvents="none" style={logicalStyle([styles.zoomThumb, { left: zoomTrackWidth * zoom, backgroundColor: colors.primary }])} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('زيادة الزوم')}
                onPress={() => setZoom((value) => Math.min(1, Math.round((value + 0.1) * 10) / 10))}
                style={logicalStyle(styles.zoomButton)}
                testID="zoom-in"
              >
                <Feather name="plus" size={16} color={colors.destructiveForeground} />
              </Pressable>
            </View>
            <Text style={logicalStyle([styles.zoomHint, { color: colors.destructiveForeground }])}>{tx('اسحب المؤشر أو استخدم الزرين')}</Text>
          </View>
        </View>
        <View style={logicalStyle(styles.statusWrap)}>
          {busy ? (
                <View style={logicalStyle(styles.statusPill)}><ActivityIndicator color={colors.destructiveForeground} /><Text style={logicalStyle([styles.statusText, { color: colors.destructiveForeground }])}>{message}</Text></View>
          ) : (
            <Text style={logicalStyle([styles.statusText, { color: colors.destructiveForeground }])}>{tx('سيتم البحث في مكتبة المنتجات تلقائيًا')}</Text>
          )}
          {scanFailed ? (
            <Pressable style={logicalStyle([styles.retry, { backgroundColor: colors.primary }])} onPress={() => { setScanned(false); setBusy(false); setMessage(''); }}>
              <Text style={logicalStyle({ color: colors.primaryForeground, fontWeight: '700' })}>{tx('حاول مرة أخرى')}</Text>
            </Pressable>
          ) : null}
          {barcodeTools}
          <Pressable onPress={() => router.push('/manual-food')} style={logicalStyle(styles.manualLink)}>
            <Text style={logicalStyle([styles.manualLight, { color: colors.destructiveForeground }])}>{tx('إدخال بيانات المنتج يدويًا')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scanner: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24 },
  close: { alignSelf: 'flex-start', width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  scanTip: { alignItems: 'center', gap: 6 },
  scanTitle: { fontSize: 21, fontWeight: '800', textAlign: 'center' },
  scanSub: { fontSize: 13, textAlign: 'center' },
  scanWindow: { width: 270, height: 190, position: 'relative' },
  cameraTools: { width: '100%', maxWidth: 340, gap: 10 },
  cameraButtons: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lensChoices: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, flex: 1 },
  lensButton: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.38)' },
  flipButton: { minHeight: 36, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.38)', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
  flashButton: { width: 38, height: 36, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.38)' },
  controlDisabled: { opacity: 0.45 },
  controlLabel: { fontSize: 10, fontWeight: '700' },
  zoomPanel: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.42)', gap: 7 },
  zoomHeading: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  zoomTitle: { fontSize: 11, fontWeight: '700' },
  zoomValue: { fontSize: 10, fontWeight: '700' },
  zoomControl: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  zoomButton: { width: 29, height: 29, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  zoomTrack: { flex: 1, height: 30, justifyContent: 'center' },
  zoomTrackBackground: { position: 'absolute', right: 0, left: 0, height: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.38)' },
  zoomTrackFill: { position: 'absolute', right: 0, height: 4, borderRadius: 3 },
  zoomThumb: { position: 'absolute', width: 16, height: 16, borderRadius: 8, marginLeft: -8, borderWidth: 2 },
  zoomHint: { fontSize: 9, textAlign: 'center' },
  corner: { width: 36, height: 36, position: 'absolute' },
  cornerTL: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 13 },
  cornerTR: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 13 },
  cornerBL: { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 13 },
  cornerBR: { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 13 },
  statusWrap: { width: '100%', alignItems: 'center', gap: 9 },
  statusPill: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  statusText: { fontSize: 13, textAlign: 'center' },
  retry: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 15 },
  manualLink: { padding: 8 },
  manualLight: { fontSize: 13, fontWeight: '700' },
  barcodeTools: { width: '100%', borderWidth: 1, borderRadius: 17, padding: 10, gap: 8 },
  barcodeToolsTitle: { fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  barcodeEntryRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  barcodeInput: { flex: 1, minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, fontSize: 14, textAlign: 'right', writingDirection: 'rtl' },
  barcodeSearchButton: { minHeight: 40, minWidth: 68, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 9 },
  barcodeSearchText: { fontSize: 11, fontWeight: '800' },
  imagePickButton: { minHeight: 38, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7 },
  imagePickText: { fontSize: 11, fontWeight: '800' },
  imagePrivacyNote: { fontSize: 9, textAlign: 'center', writingDirection: 'rtl' },
  permissionScreen: { flex: 1, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center', gap: 14 },
  permissionIcon: { width: 72, height: 72, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  permissionTitle: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  permissionText: { textAlign: 'center', writingDirection: 'rtl', lineHeight: 22, fontSize: 14, marginBottom: 5 },
  permissionButton: { paddingHorizontal: 22, paddingVertical: 14, borderRadius: 16, minWidth: 190, alignItems: 'center' },
});
