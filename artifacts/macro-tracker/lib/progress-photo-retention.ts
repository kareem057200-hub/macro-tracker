export function orphanedProgressPhotoUris(
  folder: string,
  fileNames: string[],
  savedPhotoValues: Array<string | null>,
): string[] {
  const referenced = new Set<string>();
  for (const value of savedPhotoValues) {
    if (value === null) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    for (const photo of parsed) {
      if (!photo || typeof photo.uri !== 'string') return [];
      referenced.add(photo.uri);
    }
  }
  return fileNames
    .filter((name) => /^\d+-[a-z0-9]+\.jpg$/i.test(name))
    .map((name) => `${folder}${name}`)
    .filter((uri) => !referenced.has(uri));
}
