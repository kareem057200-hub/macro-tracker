// Node-only test shim for shared mobile helpers. Production code never imports this file.
export const Alert = { alert: () => undefined };
export const AppState = {
  currentState: 'active',
  addEventListener: () => ({ remove: () => undefined }),
};
export const I18nManager = {
  isRTL: false,
  allowRTL: () => undefined,
  forceRTL: () => undefined,
};
export const Platform = {
  OS: 'web',
  select: <T,>(values: Record<string, T>) => values.web ?? values.default,
};
export const StyleSheet = {
  create: <T,>(styles: T) => styles,
  flatten: <T,>(styles: T) => styles,
  hairlineWidth: 1,
};
export const View = () => null;
export const Text = () => null;
export const Pressable = () => null;
export const ActivityIndicator = () => null;
export const ScrollView = () => null;
export const Keyboard = { dismiss: () => undefined };
export type PressableStateCallbackType = { pressed: boolean };
