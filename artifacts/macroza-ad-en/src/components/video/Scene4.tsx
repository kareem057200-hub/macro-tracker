import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, Stage } from './FilmPrimitives';

const PUSH_UP_CLIP = `${import.meta.env.BASE_URL}video/push-up-dd22586d84ba12ed.webm`;

type ExerciseVideoNode = {
  currentTime: number;
  readyState: number;
  pause: () => void;
  play: () => Promise<void>;
  addEventListener: (type: 'loadedmetadata', listener: () => void, options?: { once?: boolean }) => void;
  removeEventListener: (type: 'loadedmetadata', listener: () => void) => void;
};

export function Scene4() {
  const [compare, setCompare] = useState(false);
  const [copy, setCopy] = useState(0);
  const [handoff, setHandoff] = useState(false);
  const [showMotionClip, setShowMotionClip] = useState(false);
  const motionClipRef = useRef<ExerciseVideoNode | null>(null);
  useSceneTimer([
    { time: 800, callback: () => setShowMotionClip(true) },
    { time: 2420, callback: () => setCopy(1) },
    { time: 4260, callback: () => setCopy(2) },
    { time: 4200, callback: () => setShowMotionClip(false) },
    { time: 4400, callback: () => setCompare(true) },
    { time: 6900, callback: () => setHandoff(true) },
  ]);

  useEffect(() => {
    const video = motionClipRef.current;
    if (!video) return;
    if (!showMotionClip) {
      video.pause();
      return;
    }

    const startExcerpt = () => {
      video.currentTime = 15;
      video.play().catch(() => {});
    };

    if (video.readyState >= 1) {
      startExcerpt();
    } else {
      video.addEventListener('loadedmetadata', startExcerpt, { once: true });
    }
    return () => video.removeEventListener('loadedmetadata', startExcerpt);
  }, [showMotionClip]);

  const headings = ['Choose a workout.', 'Shape your schedule.', 'Compare weeks.'];
  return (
    <Stage exitScale={1.12} exitRotate={-1.5}>
      <motion.div initial={{ x: -24, opacity: 0, rotate: -3 }} animate={{ x: 0, opacity: compare ? 0 : 1, rotate: -3 }} transition={{ duration: 0.55, delay: 0.15 }} style={{ position: 'absolute', left: '6%', top: '13%', width: '28vmin', height: '72vmin', zIndex: 2 }}>
        <AppScreen src="exercise-library.png" alt="Authentic Macroza exercise library in Arabic, demo capture" />
      </motion.div>
      <motion.div initial={{ y: 35, opacity: 0, rotate: 2 }} animate={{ y: 0, opacity: compare ? 0 : 1, rotate: 2 }} transition={{ duration: 0.6, delay: 0.42 }} style={{ position: 'absolute', left: '27%', top: '20%', width: '29vmin', height: '72vmin', zIndex: 4 }}>
        <AppScreen src="workout-planner-top.png" alt="Authentic Macroza workout planning screen in Arabic, demo capture" />
      </motion.div>
      <AnimatePresence>
        {compare && (
          <motion.div initial={{ scale: 0.72, rotateX: 12, opacity: 0 }} animate={{ scale: handoff ? 1.06 : 1, rotateX: 0, x: handoff ? 16 : 0, opacity: 1 }} exit={{ scale: 1.16, opacity: 0 }} transition={{ duration: 0.66, ease: [0.2, 1, 0.35, 1] }} style={{ position: 'absolute', left: '8%', top: '11%', width: '39vmin', height: '77vmin', zIndex: 7, transformOrigin: 'center' }}>
            <AppScreen src="workout-weekly-comparison.png" alt="Authentic Macroza weekly comparison in Arabic; example weights are synthetic" />
          </motion.div>
        )}
      </AnimatePresence>
      <div style={{ position: 'absolute', left: '59%', top: '20%', width: '33%', zIndex: 10 }}>
        <AccentLabel>Workout planning</AccentLabel>
        <AnimatePresence mode="wait">
          <motion.h1 key={copy} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.38 }} className="film-headline" style={{ marginTop: '3vmin', fontSize: '7.7vmin' }}>{headings[copy]}</motion.h1>
        </AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.p key={copy} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="film-subline" style={{ marginTop: '3vmin', color: '#b7cecc', fontSize: '3vmin' }}>
            {copy === 0 ? 'Browse an exercise library.' : copy === 1 ? 'Ask about unfamiliar equipment.' : 'A comparison view with synthetic sample values.'}
          </motion.p>
        </AnimatePresence>
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: compare ? 1 : 0.55 }} transition={{ duration: 0.55 }} style={{ width: '100%', height: '1px', background: 'var(--cyan)', marginTop: '4vmin', transformOrigin: 'left' }} />
      </div>
      <AnimatePresence>
        {showMotionClip && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            style={{ position: 'absolute', left: '59%', top: '54%', width: '33%', zIndex: 9 }}
          >
            <div style={{ marginBottom: '0.8vmin', color: 'var(--paper)', font: '700 1.5vmin var(--font-display)', letterSpacing: '.09em', textTransform: 'uppercase' }}>
              Simplified illustrated motion
              <span style={{ display: 'block', marginTop: '0.35vmin', color: '#b7cecc', font: '500 1.25vmin var(--font-body)', letterSpacing: '.02em', textTransform: 'none' }}>
                Illustration only · not trainer footage
              </span>
            </div>
            <div style={{ overflow: 'hidden', aspectRatio: '16 / 9', border: '1px solid rgba(242,236,219,.48)', borderRadius: '1.3vmin', background: 'var(--paper)', boxShadow: '0 1.4vmin 3.2vmin rgba(8,25,36,.28)' }}>
              <video
                ref={(element) => {
                  motionClipRef.current = element as unknown as ExerciseVideoNode | null;
                }}
                src={PUSH_UP_CLIP}
                aria-label="Muted excerpt from the Macroza push-up exercise illustration, simplified illustrated motion and not trainer footage"
                muted
                playsInline
                preload="auto"
                controls={false}
                onTimeUpdate={() => {
                  const video = motionClipRef.current;
                  if (video && video.currentTime >= 18.4) {
                    video.pause();
                    video.currentTime = 18.4;
                  }
                }}
                style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {compare && <div style={{ position: 'absolute', left: '12%', bottom: '7%', zIndex: 12, padding: '1.1vmin 1.7vmin', color: 'var(--ink)', background: 'var(--cyan)', borderRadius: '99px', font: '700 1.55vmin var(--font-display)', letterSpacing: '.06em' }}>DEMO COMPARISON · SYNTHETIC SAMPLE · 30 / 25 KG</div>}
      <DemoChip />
    </Stage>
  );
}
