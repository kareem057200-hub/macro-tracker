import { Alert as NativeAlert, Platform, type AlertButton } from 'react-native';

// React Native Web ignores Alert.alert, so map it to the browser dialogs.
function webAlert(title: string, message?: string, buttons?: AlertButton[]) {
  const text = [title, message].filter(Boolean).join('\n\n');
  const actions = (buttons ?? []).filter((button) => button.style !== 'cancel');
  const cancel = (buttons ?? []).find((button) => button.style === 'cancel');
  if (!buttons || buttons.length < 2) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  const chosen = actions.find((button) => window.confirm(`${text}\n\n${button.text ?? ''}`));
  (chosen ?? cancel)?.onPress?.();
}

export const Alert: { alert: typeof NativeAlert.alert } = {
  alert: (title, message, buttons, options) =>
    Platform.OS === 'web' ? webAlert(title, message, buttons) : NativeAlert.alert(title, message, buttons, options),
};
