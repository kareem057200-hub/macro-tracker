'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from "@/components/SafeFeather";
import { useColors } from "@/hooks/useColors";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Line, Path } from "react-native-svg";

const steps = [
  {
    key: "waist",
    get label() { return tx("الخصر"); },
    lineY: 138,
    get description() { return tx("لفّ الشريط حول الخصر الطبيعي، وأبقِه أفقيًا دون شدّ زائد."); },
  },
  {
    key: "hips",
    get label() { return tx("الورك"); },
    lineY: 174,
    get description() { return tx("قِس حول أعرض نقطة من الوركين والأرداف."); },
  },
  {
    key: "chest",
    get label() { return tx("الصدر"); },
    lineY: 104,
    get description() { return tx("مرّر الشريط حول الصدر عند أعرض نقطة مع إبقائه أفقيًا."); },
  },
  {
    key: "arm",
    get label() { return tx("الذراع"); },
    lineY: 0,
    get description() { return tx("قِس حول أعرض جزء من العضد والذراع مرتخٍ."); },
  },
] as const;

function MeasurementFigure({ step, muted, accent, fill }: {
  step: number;
  muted: string;
  accent: string;
  fill: string;
}) {
  useUiLanguage();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 240 250" accessibilityLabel={tx('رسم يوضح موضع شريط القياس')}>
      <Circle cx="120" cy="30" r="19" fill={fill} stroke={muted} strokeWidth="2" />
      <Path
        d="M101 55 Q120 49 139 55 L158 73 L151 151 Q148 169 138 183 L102 183 Q92 169 89 151 L82 73 Z"
        fill={fill}
        stroke={muted}
        strokeWidth="2"
      />
      <Path
        d="M99 62 L77 70 Q66 76 62 92 L49 126 Q46 135 54 139 Q61 142 66 132 L83 101"
        fill="none"
        stroke={fill}
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M141 62 L163 70 Q174 76 178 92 L191 126 Q194 135 186 139 Q179 142 174 132 L157 101"
        fill="none"
        stroke={fill}
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M101 177 L97 218 M139 177 L143 218"
        fill="none"
        stroke={fill}
        strokeWidth="22"
        strokeLinecap="round"
      />
      <Path
        d="M97 218 L91 237 M143 218 L149 237"
        fill="none"
        stroke={muted}
        strokeWidth="3"
        strokeLinecap="round"
      />

      {step === 3 ? (
        <Ellipse
          cx="70"
          cy="96"
          rx="17"
          ry="7"
          fill="none"
          stroke={accent}
          strokeWidth="5"
          transform="rotate(-62 70 96)"
        />
      ) : (
        <Line
          x1="85"
          x2="155"
          y1={steps[step].lineY}
          y2={steps[step].lineY}
          stroke={accent}
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      <Circle
        cx={step === 3 ? 70 : 85}
        cy={step === 3 ? 96 : steps[step].lineY}
        r="4"
        fill={accent}
      />
    </Svg>
  );
}

export function MeasurementGuide() {
  useUiLanguage();
  const colors = useColors();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!visible || !playing) return;
    const timer = setInterval(() => setStep((current) => (current + 1) % steps.length), 3600);
    return () => clearInterval(timer);
  }, [visible, playing]);

  const open = () => {
    setStep(0);
    setPlaying(true);
    setVisible(true);
  };
  const selected = steps[step];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('شاهد الدليل المتحرك لمواضع قياس الجسم')}
        onPress={open}
        style={logicalStyle([styles.openButton, { backgroundColor: colors.secondary }])}
        testID="open-measurement-guide"
      >
        <Feather name="play-circle" size={18} color={colors.secondaryForeground} />
        <Text style={logicalStyle([styles.openButtonText, { color: colors.secondaryForeground }])}>
          {tx('شاهد شرح أماكن القياس')}</Text>
      </Pressable>

      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="overFullScreen"
        statusBarTranslucent
        onRequestClose={() => setVisible(false)}
      >
        <SafeAreaView style={logicalStyle([styles.overlay, { backgroundColor: colors.background }])} edges={["top", "bottom"]}>
          <View style={logicalStyle([styles.panel, { backgroundColor: colors.card, borderColor: colors.border }])}>
            <View style={logicalStyle(styles.header)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('إغلاق دليل القياس')}
                onPress={() => setVisible(false)}
                hitSlop={10}
                style={logicalStyle([styles.closeButton, { backgroundColor: colors.secondary }])}
              >
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
              <View style={logicalStyle(styles.headerCopy)}>
                <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('دليل قياس الجسم')}</Text>
                <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>
                  {tx('مواضع الشريط خطوة بخطوة')}</Text>
              </View>
            </View>

            <View style={logicalStyle([styles.figure, { backgroundColor: colors.secondary }])}>
              <MeasurementFigure
                step={step}
                muted={colors.mutedForeground}
                accent={colors.primary}
                fill={colors.card}
              />
              <View style={logicalStyle(styles.stepPills)}>
                {steps.map((item, index) => (
                  <View
                    key={item.key}
                    style={logicalStyle([
                      styles.stepPill,
                      { backgroundColor: index === step ? colors.primary : colors.border },
                    ])}
                  />
                ))}
              </View>
            </View>

            <Text style={logicalStyle([styles.stepLabel, { color: colors.primary }])}>{selected.label}</Text>
            <Text style={logicalStyle([styles.description, { color: colors.foreground }])}>
              {selected.description}
            </Text>
            <Text style={logicalStyle([styles.tip, { color: colors.mutedForeground }])}>
              {tx('قِس بالشريط بمحاذاة الجسم دون ضغط، وسجّل بالسنتيمتر بالطريقة نفسها كل مرة.')}</Text>

            <View style={logicalStyle(styles.controls)}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setStep((step + steps.length - 1) % steps.length)}
                style={logicalStyle([styles.controlButton, { borderColor: colors.border }])}
              >
                <Feather name="chevron-right" size={17} color={colors.foreground} />
                <Text style={logicalStyle([styles.controlText, { color: colors.foreground }])}>{tx('السابق')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={playing ? tx('إيقاف العرض') : tx('تشغيل العرض')}
                onPress={() => setPlaying((value) => !value)}
                style={logicalStyle([styles.playButton, { backgroundColor: colors.secondary }])}
              >
                <Feather name={playing ? "pause" : "play"} size={16} color={colors.secondaryForeground} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setStep((step + 1) % steps.length)}
                style={logicalStyle([styles.controlButton, { borderColor: colors.border }])}
              >
                <Text style={logicalStyle([styles.controlText, { color: colors.foreground }])}>{tx('التالي')}</Text>
                <Feather name="chevron-left" size={17} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  openButton: {
    minHeight: 48,
    marginTop: 16,
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  openButtonText: { fontFamily: "Inter_700Bold", fontSize: 14 },
  overlay: { flex: 1, justifyContent: "center", padding: 18 },
  panel: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  headerCopy: { flex: 1, alignItems: "flex-end" },
  closeButton: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: "Inter_700Bold", fontSize: 19, textAlign: "right" },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 12, textAlign: "right" },
  figure: { height: 255, borderRadius: 22, padding: 8, alignItems: "center" },
  stepPills: { position: "absolute", bottom: 11, flexDirection: "row", gap: 6 },
  stepPill: { width: 22, height: 4, borderRadius: 4 },
  stepLabel: { fontFamily: "Inter_700Bold", fontSize: 18, textAlign: "right", marginTop: 16 },
  description: { fontFamily: "Inter_600SemiBold", fontSize: 14, lineHeight: 25, textAlign: "right", marginTop: 2 },
  tip: { fontFamily: "Inter_400Regular", fontSize: 12, lineHeight: 21, textAlign: "right", marginTop: 8 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, gap: 10 },
  controlButton: {
    minHeight: 44,
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  controlText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  playButton: { width: 46, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
