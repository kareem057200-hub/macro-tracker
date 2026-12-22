import * as ImageManipulator from 'expo-image-manipulator';

export type UploadImageOptions = {
  maxWidth?: number;
  compress?: number;
  sourceWidth?: number;
};

export async function compressImageForUpload(
  uri: string,
  options: UploadImageOptions = {},
) {
  const maxWidth = Math.max(1, Math.round(options.maxWidth ?? 1280));
  const compress = Math.min(1, Math.max(0, options.compress ?? 0.72));
  const actions = options.sourceWidth && options.sourceWidth > maxWidth
    ? [{ resize: { width: maxWidth } }]
    : [];

  return ImageManipulator.manipulateAsync(uri, actions, {
    compress,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
}
