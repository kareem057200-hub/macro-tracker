import type { LibraryExercise } from '@/lib/exercise-library';
import { EXERCISE_MEDIA, exerciseMediaUrl, type ExerciseMedia } from '@/lib/exercise-media';
import { EN_EXERCISE_CATALOG } from '@/lib/exercise-en-source';
import type { AppLanguage } from '@/lib/i18n';

export type EnglishExerciseText = {
  name: string; target: string; secondary: string[]; setup: string; seat: string; steps: string[]; mistakes: string[];
};

export type LocalizedExercise = LibraryExercise & { textLanguage: AppLanguage };

/** Returns display text for the language. IDs, defaults and media keys are never altered. */
export function localizeExercise(exercise: LibraryExercise, lang: AppLanguage): LocalizedExercise {
  if (lang === 'ar') return { ...exercise, textLanguage: 'ar' };
  const en = (EN_EXERCISE_CATALOG as Record<string, EnglishExerciseText | undefined>)[exercise.id];
  if (!en || !en.name || !en.steps?.length) return { ...exercise, name: exercise.englishName || exercise.name, textLanguage: 'ar' };
  return {
    ...exercise,
    name: en.name, target: en.target, secondary: en.secondary ?? [], setup: en.setup, seat: en.seat,
    steps: en.steps, mistakes: en.mistakes ?? [], textLanguage: 'en',
  };
}

export function localizedExerciseName(exercise: LibraryExercise, lang: AppLanguage) {
  if (lang === 'ar') return exercise.name;
  const en = (EN_EXERCISE_CATALOG as Record<string, EnglishExerciseText | undefined>)[exercise.id];
  return en?.name || exercise.englishName || exercise.name;
}

type EnMedia = { audio?: string; video?: string; webVideo?: string; poster?: string };
export type ResolvedMedia = { audio?: string; video?: string; webVideo?: string; poster?: string; kind?: ExerciseMedia['kind']; missingForLanguage: boolean };

/** Picks language-matched media. English mode NEVER returns Arabic narration; missing assets are reported explicitly. */
export function resolveExerciseMedia(id: string, lang: AppLanguage): ResolvedMedia {
  const media = EXERCISE_MEDIA[id] as (ExerciseMedia & { en?: EnMedia }) | undefined;
  if (!media) return { missingForLanguage: false };
  const src: EnMedia | undefined = lang === 'en' ? media.en : media;
  if (lang === 'en' && !src?.audio && !src?.video) return { kind: media.kind, missingForLanguage: true };
  return {
    kind: media.kind,
    audio: exerciseMediaUrl(src?.audio),
    video: exerciseMediaUrl(src?.video),
    webVideo: exerciseMediaUrl(src?.webVideo),
    poster: exerciseMediaUrl(src?.poster),
    missingForLanguage: false,
  };
}
