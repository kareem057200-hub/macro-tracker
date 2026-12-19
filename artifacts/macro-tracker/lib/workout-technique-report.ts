export type TechniqueStatus = 'looks_ok' | 'adjust' | 'unclear';

export type TechniqueFeedback = {
  status: TechniqueStatus;
  feedback: string;
  cue: string;
  confidence: 'low' | 'medium';
  safetyNote: string;
};

export type TechniqueObservation = TechniqueFeedback & {
  setNumber: number;
  reps: number;
  weightKg: number;
  repeatCount: number;
};

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function appendTechniqueObservation(
  current: TechniqueObservation[],
  next: TechniqueFeedback,
  context: Pick<TechniqueObservation, 'setNumber' | 'reps' | 'weightKg'>,
): TechniqueObservation[] {
  const key = `${next.status}|${normalize(next.feedback)}|${normalize(next.cue)}`;
  const existingIndex = current.findIndex((item) =>
    `${item.status}|${normalize(item.feedback)}|${normalize(item.cue)}` === key,
  );

  if (existingIndex >= 0) {
    return current.map((item, index) =>
      index === existingIndex ? { ...item, repeatCount: item.repeatCount + 1 } : item,
    );
  }

  return [...current, { ...next, ...context, repeatCount: 1 }];
}
