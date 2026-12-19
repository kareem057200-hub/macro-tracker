import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { MotionCapture, MotionDemoTag, MotionStage, MotionTitle } from './MotionPrimitives';

export function MotionScene4() {
  const [phase, setPhase] = useState(0);
  useSceneTimer([
    { time: 1600, callback: () => setPhase(1) },
    { time: 3000, callback: () => setPhase(2) },
    { time: 4550, callback: () => setPhase(3) },
  ]);
  const words = ['CHOOSE', 'PLAN', 'COMPARE', 'IN SEQUENCE'];
  return (
    <MotionStage exitRotate={1.8}>
      <motion.div initial={{ rotate: -8, x: -20, opacity: 0 }} animate={{ rotate: phase === 3 ? -12 : -4, x: phase === 3 ? -16 : 0, scale: phase === 3 ? 0.96 : 1, opacity: phase >= 2 ? 0 : 1 }} transition={{ duration: 0.58 }} style={{ position: 'absolute', left: '9%', top: '13%', width: '26vmin', height: '72vmin', zIndex: 2 }}>
        <MotionCapture src="exercise-library.png" alt="Macroza exercise library in Arabic, demo capture" />
      </motion.div>
      <motion.div initial={{ y: 38, rotate: 5, opacity: 0 }} animate={{ y: phase === 3 ? -10 : 0, rotate: phase === 3 ? 7 : 2, scale: phase === 3 ? 0.96 : 1, opacity: phase >= 2 ? 0 : 1 }} transition={{ duration: 0.6, delay: 0.18 }} style={{ position: 'absolute', left: '28%', top: '18%', width: '27vmin', height: '73vmin', zIndex: 4 }}>
        <MotionCapture src="workout-planner-top.png" alt="Macroza workout planner in Arabic, demo capture" />
      </motion.div>
      <AnimatePresence>
        {phase >= 2 && (
          <motion.div key="comparison" initial={{ x: 40, rotateY: 16, scale: 0.8, opacity: 0 }} animate={{ x: phase === 3 ? -12 : 0, rotateY: 0, scale: phase === 3 ? 0.92 : 1, opacity: 1 }} exit={{ scale: 0.82, opacity: 0 }} transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'absolute', left: '12%', top: '11%', width: '39vmin', height: '77vmin', zIndex: 6 }}>
            <MotionCapture src="workout-weekly-comparison.png" alt="Macroza weekly comparison in Arabic with synthetic example values" />
          </motion.div>
        )}
      </AnimatePresence>
      <div style={{ position: 'absolute', left: '59%', top: '30%', width: '34%', zIndex: 10 }}>
        <p style={{ color: 'var(--cyan)', margin: 0, font: '700 1.8vmin var(--font-display)', letterSpacing: '.2em' }}>A TRAINING RHYTHM</p>
        <MotionTitle style={{ fontSize: '8vmin', marginTop: '2vmin' }}>Workouts,<br />in motion.</MotionTitle>
        <AnimatePresence mode="wait">
          <motion.p key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} style={{ color: 'var(--cyan)', font: '700 2.1vmin var(--font-display)', letterSpacing: '.16em', marginTop: '3.3vmin' }}>
            {words[phase]}
          </motion.p>
        </AnimatePresence>
      </div>
      {phase >= 2 && <div style={{ position: 'absolute', left: '13%', bottom: '7%', zIndex: 12, padding: '1vmin 1.45vmin', background: 'var(--cyan)', color: 'var(--ink)', borderRadius: '99px', font: '700 1.35vmin var(--font-display)', letterSpacing: '.05em' }}>DEMO COMPARISON · SYNTHETIC SAMPLE</div>}
      <MotionDemoTag />
    </MotionStage>
  );
}
