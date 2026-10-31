'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

type Request = {
  title: string; message: string; label: string; destructive?: boolean; onConfirm: () => void;
};

/** Native alerts are inert in Expo web; confirmations must work in both clients. */
export function useWorkoutConfirmation(scope: string) {
  useUiLanguage();
  const colors = useColors();
  const [request, setRequest] = useState<(Request & { scope: string }) | null>(null);
  const requestRef = useRef<(Request & { scope: string }) | null>(null);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  useEffect(() => { requestRef.current = null; setRequest(null); }, [scope]);
  const close = () => { requestRef.current = null; setRequest(null); };
  const confirm = (next: Request) => {
    const pending = { ...next, scope: scopeRef.current };
    requestRef.current = pending;
    setRequest(pending);
  };
  const accept = () => {
    const pending = requestRef.current;
    close(); // Clear synchronously so two rapid presses cannot save a session twice.
    if (pending && pending.scope === scopeRef.current) pending.onConfirm();
  };
  const dialog = (
    <Modal transparent visible={!!request} animationType="fade" onRequestClose={close}>
      <View style={logicalStyle({ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.4)' })}>
        <View accessibilityRole="alert" style={logicalStyle({ width: '100%', maxWidth: 440, borderRadius: 20, padding: 24, gap: 18, backgroundColor: colors.card })}>
          <Text style={logicalStyle({ color: colors.foreground, fontWeight: '700', fontSize: 20, textAlign: 'right' })}>{request?.title}</Text>
          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 15, lineHeight: 25, textAlign: 'right' })}>{request?.message}</Text>
          <Pressable accessibilityRole="button" onPress={accept} testID="workout-confirm-action"
            style={logicalStyle({ padding: 14, borderRadius: 12, backgroundColor: request?.destructive ? colors.destructive : colors.primary })}>
            <Text style={logicalStyle({ color: colors.primaryForeground, fontWeight: '700', textAlign: 'center' })}>{request?.label}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={close} testID="workout-cancel-action" style={logicalStyle({ padding: 12 })}>
            <Text style={logicalStyle({ color: colors.foreground, textAlign: 'center' })}>{tx('متابعة دون تغيير')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
  return { confirm, dialog };
}
