// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
import { parseDecimalInput } from './number-input.ts';

const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};
export type SetTarget = { reps: number; weightKg: number; restSeconds: number };
export type TargetDraft = { reps: string; weightKg: string; restMinutes: string };
export type TargetErrors = { reps?: string; weightKg?: string; restMinutes?: string };

export const MAX_SETS = 20;
export const MAX_REPS = 100;

function boundedSetCount(value: number): number {
  return Number.isFinite(value) && Number.isInteger(value)
    ? Math.min(MAX_SETS, Math.max(1, value))
    : 1;
}

export function minutesText(seconds: number) {
  const m = seconds / 60;
  return Number.isInteger(m) ? `${m}` : m.toFixed(1);
}

export function draftFromTarget(t: SetTarget): TargetDraft {
  return { reps: String(t.reps), weightKg: String(t.weightKg), restMinutes: minutesText(t.restSeconds) };
}

/** Rows for an existing plan exercise: per-set targets if present & complete, else aggregate repeated. */
export function draftsFromPlanExercise(ex: { sets: number; reps: number; weightKg: number; restSeconds: number; setTargets?: SetTarget[] }): TargetDraft[] {
  return Array.from({ length: boundedSetCount(ex.sets) }, (_, i) =>
    draftFromTarget(ex.setTargets?.[i] ?? { reps: ex.reps, weightKg: ex.weightKg, restSeconds: ex.restSeconds }));
}

/** Copy targets into new actual log rows; never share completion or target objects. */
export function buildWorkoutSets(
  ex: { sets: number; reps: number; weightKg: number; restSeconds: number; setTargets?: SetTarget[] },
  makeId: () => string,
) {
  return Array.from({ length: boundedSetCount(ex.sets) }, (_, i) => ({
    id: makeId(),
    reps: ex.setTargets?.[i]?.reps ?? ex.reps,
    weightKg: ex.setTargets?.[i]?.weightKg ?? ex.weightKg,
    restSeconds: ex.setTargets?.[i]?.restSeconds ?? ex.restSeconds,
    completed: false,
  }));
}

/** Parse a set count; null when not an integer 1..MAX_SETS. */
export function parseSetCount(text: string): number | null {
  const n = parseDecimalInput(text);
  return n !== null && Number.isInteger(n) && n >= 1 && n <= MAX_SETS ? n : null;
}

/** Resize keeping existing rows; new rows copy the last row (or fallback). */
export function resizeTargets(rows: TargetDraft[], count: number, fallback: TargetDraft): TargetDraft[] {
  if (count <= rows.length) return rows.slice(0, count);
  const seed = rows[rows.length - 1] ?? fallback;
  return [...rows, ...Array.from({ length: count - rows.length }, () => ({ ...seed }))];
}

export function validateTarget(row: TargetDraft, hold = false): { errors: TargetErrors; value: SetTarget | null } {
  const errors: TargetErrors = {};
  const reps = parseDecimalInput(row.reps);
  const weight = parseDecimalInput(row.weightKg);
  const rest = parseDecimalInput(row.restMinutes);
  if (reps === null || !Number.isInteger(reps) || reps < 1 || reps > (hold ? 3600 : MAX_REPS)) errors.reps = hold ? tx('ثوانٍ صحيحة من 1 إلى 3600') : tx('عدد صحيح من 1 إلى 100');
  if (weight === null || weight > 1000) errors.weightKg = tx('رقم من 0 فأكثر');
  if (rest === null || rest > 30) errors.restMinutes = tx('من 0 إلى 30 د');
  if (Object.keys(errors).length) return { errors, value: null };
  return { errors, value: { reps: reps!, weightKg: weight!, restSeconds: Math.round(rest! * 60) } };
}

/** Session field validation; returns Arabic error or null and parsed value. */
export function validateSessionField(field: 'reps' | 'weightKg' | 'restMinutes', text: string, hold = false): { error: string | null; value: number | null } {
  const v = parseDecimalInput(text);
  if (v === null) return { error: tx('أدخل رقمًا صالحًا'), value: null };
  if (field === 'reps' && !Number.isInteger(v)) return { error: tx('عدد صحيح بدون كسور'), value: null };
  if (field === 'reps' && (v < 1 || v > (hold ? 3600 : MAX_REPS))) {
    return { error: hold ? tx('ثوانٍ صحيحة من 1 إلى 3600') : tx('عدد صحيح من 1 إلى 100'), value: null };
  }
  if (field === 'restMinutes' && v > 30) return { error: tx('الراحة حتى 30 دقيقة'), value: null };
  if (field === 'weightKg' && v > 1000) return { error: tx('وزن غير منطقي'), value: null };
  return { error: null, value: v };
}

export type ProposalReply = {
  title: string;
  days: { dayNumber: number; title: string; exercises: { libraryId: string; sets: number; reps: number; restSeconds: number; note: string }[] }[];
};

/** Explicit day counts in conversation update the visible preference as well. */
export function weeklyDaysFromMessage(message: string): number | null {
  const value = message.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا');
  const words: Record<string, number> = {
    واحد: 1, واحدة: 1, اثنين: 2, اثنان: 2, ثلاثة: 3, ثلاث: 3,
    اربعة: 4, اربع: 4, خمسة: 5, خمس: 5, ستة: 6, ست: 6, سبعة: 7, سبع: 7,
  };
  const matches = [...value.matchAll(/(\d{1,2}|واحد|واحدة|اثنين|اثنان|ثلاثة|ثلاث|اربعة|اربع|خمسة|خمس|ستة|ست|سبعة|سبع)\s*(?:ايام|يوم|days?\b|بالاسبوع|في الاسبوع)/g)];
  if (!matches.length) return /يومين/.test(value) ? 2 : null;
  const raw = matches.at(-1)![1];
  const count = words[raw] ?? Number(raw);
  return count >= 1 && count <= 7 ? count : null;
}

/** Convert approved proposal into new plans. Unknown library IDs are skipped; empty days dropped. */
export function plansFromProposal(
  reply: ProposalReply,
  resolve: (id: string) => { id: string; name: string } | undefined,
  makeId: () => string,
  nowIso: string,
) {
  return reply.days.map((day) => {
    const exercises = day.exercises.flatMap((ex) => {
      const lib = resolve(ex.libraryId);
      if (!lib) return [];
      const sets = boundedSetCount(ex.sets);
      const reps = Number.isInteger(ex.reps) ? Math.min(MAX_REPS, Math.max(1, ex.reps)) : 10;
      const target: SetTarget = { reps, weightKg: 0, restSeconds: ex.restSeconds };
      return [{
        id: makeId(), name: lib.name, libraryId: lib.id,
        sets, reps, weightKg: 0, restSeconds: ex.restSeconds,
        setTargets: Array.from({ length: sets }, () => ({ ...target })),
      }];
    });
    return { id: makeId(), name: tx('اليوم {0} · {1}', day.dayNumber, day.title).slice(0, 60), createdAt: nowIso, exercises };
  }).filter((p) => p.exercises.length > 0);
}
