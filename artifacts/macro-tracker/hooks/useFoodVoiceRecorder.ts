'use no memo';
import { tx, useUiLanguage } from '@/lib/i18n';
import {
  requestRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

export const MAX_FOOD_RECORDING_MS = 45_000;

function removeLocalFile(uri: string | null) {
  if (!uri) return;
  if (Platform.OS === 'web') {
    try { URL.revokeObjectURL(uri); } catch { /* Already released. */ }
    return;
  }
  void FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
}

async function readBase64(uri: string): Promise<string> {
  if (Platform.OS !== 'web') {
    return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  }
  const blob = await (await fetch(uri)).blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read recording'));
    reader.readAsDataURL(blob);
  });
  try { URL.revokeObjectURL(uri); } catch { /* ignore */ }
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : '';
}

export type VoiceResult = { audioBase64: string } | { error: string } | null;

/**
 * Local-only recorder. Never transmits: it returns base64 to the caller,
 * deletes the local file, and stops on unmount. Callers handle consent and upload.
 */
export function useFoodVoiceRecorder(onAutoStop: (result: VoiceResult) => void) {
  useUiLanguage();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recordingRef = useRef(false);
  const startingRef = useRef(false);
  const requestingPermission = useRef(false);
  const stoppingRef = useRef(false);
  const mountedRef = useRef(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped by every stop/unmount so an in-flight start (permission/prepare) can never begin recording afterwards.
  const genRef = useRef(0);
  const autoStopRef = useRef(onAutoStop);
  autoStopRef.current = onAutoStop;
  const [recording, setRecording] = useState(false);
  const [startedAt, setStartedAt] = useState(0);

  const clearTimer = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  };

  /** Stop and return the captured audio (or null if nothing). */
  const stop = useCallback(async (keep: boolean): Promise<VoiceResult> => {
    genRef.current += 1;
    if (!recordingRef.current) return null;
    stoppingRef.current = true;
    recordingRef.current = false;
    clearTimer();
    if (mountedRef.current) setRecording(false);
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      if (!keep || !uri) return null;
      const audioBase64 = await readBase64(uri);
      if (audioBase64.length < 32) return { error: tx('التسجيل قصير جدًا. تحدث لثوانٍ ثم أوقف التسجيل.') };
      if (audioBase64.length > 8_000_000) return { error: tx('التسجيل طويل جدًا. سجّل وصفًا أقصر.') };
      return { audioBase64 };
    } catch {
      return { error: tx('تعذر قراءة التسجيل. حاول مرة أخرى.') };
    } finally {
      removeLocalFile(uri);
      stoppingRef.current = false;
    }
  }, [recorder]);

  const start = useCallback(async (): Promise<string | null> => {
    if (recordingRef.current || startingRef.current || stoppingRef.current) return null;
    startingRef.current = true;
    const gen = ++genRef.current;
    const alive = () => mountedRef.current && genRef.current === gen;
    try {
      requestingPermission.current = true;
      let permission;
      try { permission = await requestRecordingPermissionsAsync(); }
      finally { requestingPermission.current = false; }
      if (!alive()) return null;
      if (!permission.granted) return tx('إذن الميكروفون مرفوض. فعّله من إعدادات الجهاز أو المتصفح ثم حاول.');
      if (Platform.OS !== 'web' && AppState.currentState !== 'active') return tx('ارجع للتطبيق واضغط تسجيل مرة أخرى.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (!alive()) { void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined); return null; }
      await recorder.prepareToRecordAsync();
      if (!alive()) { void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined); return null; }
      recorder.record();
      recordingRef.current = true;
      setRecording(true);
      setStartedAt(Date.now());
      timeoutRef.current = setTimeout(() => {
        void stop(true).then((result) => { if (mountedRef.current) autoStopRef.current(result); });
      }, MAX_FOOD_RECORDING_MS);
      return null;
    } catch {
      recordingRef.current = false;
      setRecording(false);
      return tx('تعذر بدء التسجيل. تحقق من إذن الميكروفون ثم حاول.');
    } finally {
      startingRef.current = false;
    }
  }, [recorder, stop]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      genRef.current += 1;
      clearTimer();
      if (recordingRef.current) {
        recordingRef.current = false;
        void recorder.stop().then(() => removeLocalFile(recorder.uri)).catch(() => undefined);
      }
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    };
  }, [recorder]);

  return { recording, startedAt, start, stop, isRecording: () => recordingRef.current,
    isRequestingPermission: () => requestingPermission.current };
}
