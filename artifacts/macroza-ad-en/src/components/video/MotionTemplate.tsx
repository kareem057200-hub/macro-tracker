import { useEffect, useRef, type ComponentType } from 'react';
import { AnimatePresence } from 'framer-motion';
import { VideoCanvas, type VideoAspectRatio, useVideoAudio, useVideoPlayer } from '@/lib/video';
import { MotionScene1 } from './MotionScene1';
import { MotionScene2 } from './MotionScene2';
import { MotionScene3 } from './MotionScene3';
import { MotionScene4 } from './MotionScene4';
import { MotionScene5 } from './MotionScene5';
import { MotionScene6 } from './MotionScene6';

export const MOTION_SCENE_DURATIONS = {
  motion1: 4500,
  motion2: 5000,
  motion3: 5000,
  motion4: 5500,
  motion5: 5000,
  motion6: 5000,
};

const VIDEO_ASPECT_RATIO: VideoAspectRatio = '16:9';
const MOTION_SCENES: Record<string, ComponentType> = {
  motion1: MotionScene1,
  motion2: MotionScene2,
  motion3: MotionScene3,
  motion4: MotionScene4,
  motion5: MotionScene5,
  motion6: MotionScene6,
};

const SCENE_START_SEC: Record<string, number> = (() => {
  const starts: Record<string, number> = {};
  let elapsed = 0;
  for (const [key, duration] of Object.entries(MOTION_SCENE_DURATIONS)) {
    starts[key] = elapsed / 1000;
    elapsed += duration;
  }
  return starts;
})();

const AUDIO_SEEK_EPSILON_SEC = 0.18;

export default function MotionTemplate() {
  const { currentSceneKey } = useVideoPlayer({ durations: MOTION_SCENE_DURATIONS, loop: true });
  const { muted, paused } = useVideoAudio();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSceneKeyRef = useRef<string | null>(null);
  const SceneComponent = MOTION_SCENES[currentSceneKey];

  useEffect(() => {
    const audio = audioRef.current as unknown as {
      currentTime: number;
      pause: () => void;
      play: () => Promise<void>;
    } | null;
    if (!audio) return;
    if (paused) {
      audio.pause();
      return;
    }
    if (lastSceneKeyRef.current !== currentSceneKey) {
      lastSceneKeyRef.current = currentSceneKey;
      const target = SCENE_START_SEC[currentSceneKey] ?? 0;
      if (Math.abs(audio.currentTime - target) > AUDIO_SEEK_EPSILON_SEC) {
        audio.currentTime = target;
      }
    }
    audio.play().catch(() => {});
  }, [currentSceneKey, muted, paused]);

  return (
    <VideoCanvas aspectRatio={VIDEO_ASPECT_RATIO} style={{ backgroundColor: 'var(--color-bg-dark)' }}>
      <AnimatePresence mode="sync">
        {SceneComponent && <SceneComponent key={currentSceneKey} />}
      </AnimatePresence>
      <audio
        ref={audioRef}
        src={`${import.meta.env.BASE_URL}audio/bg_music.mp3`}
        preload="auto"
        autoPlay
        muted={muted}
      />
    </VideoCanvas>
  );
}
