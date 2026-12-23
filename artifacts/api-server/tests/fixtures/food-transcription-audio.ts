export const audioTestState = {
  conversionCount: 0,
  lastSpeechFormat: '',
  upstreamStatus: null as number | null,
};

export function detectAudioFormat(buffer: Buffer) {
  if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') return 'mp4';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF') return 'wav';
  return 'unknown';
}

export async function ensureCompatibleFormat(buffer: Buffer) {
  audioTestState.conversionCount += 1;
  return { buffer, format: 'wav' as const };
}

export async function speechToText(_buffer: Buffer, format: string) {
  audioTestState.lastSpeechFormat = format;
  if (audioTestState.upstreamStatus !== null) {
    throw Object.assign(new Error('mock transcription failure'), { status: audioTestState.upstreamStatus });
  }
  return { text: 'بيضة مسلوقة', durationSeconds: 3 };
}
