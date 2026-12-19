import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { MotionCapture, MotionDemoTag, MotionStage, MotionTitle, Orbit } from './MotionPrimitives';

export function MotionScene2() {
  const [phase, setPhase] = useState(0);
  useSceneTimer([
    { time: 1350, callback: () => setPhase(1) },
    { time: 3050, callback: () => setPhase(2) },
    { time: 4100, callback: () => setPhase(3) },
  ]);
  return (
    <MotionStage exitRotate={1.7}>
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 0.12 }} transition={{ duration: 0.75 }} style={{ position: 'absolute', left: '8%', top: '16%', width: '64vmin', height: '64vmin', borderRadius: '50%', background: 'var(--cyan)' }} />
      <Orbit size="67vmin" style={{ left: '8%', top: '12%' }} />
      <motion.div initial={{ x: -50, rotate: -4, opacity: 0 }} animate={{ x: phase === 3 ? -14 : 0, rotate: phase === 3 ? -5 : -2, scale: phase === 3 ? 0.97 : 1, opacity: 1 }} transition={{ duration: 0.72, delay: phase === 3 ? 0 : 0.16 }} style={{ position: 'absolute', left: '18%', top: '10%', width: '24vmin', height: '78vmin', zIndex: 5 }}>
        <MotionCapture src="food-summary-demo.png" alt="Macroza daily summary app capture in Arabic, synthetic demo data" />
      </motion.div>
      <motion.div initial={{ x: 50, rotate: 6, opacity: 0 }} animate={{ x: phase === 3 ? 20 : 0, rotate: phase === 3 ? 8 : 3, scale: phase === 3 ? 1.04 : 1, opacity: 1 }} transition={{ duration: 0.72, delay: 0.4 }} style={{ position: 'absolute', left: '39%', top: '20%', width: '23vmin', height: '69vmin', zIndex: 7 }}>
        <MotionCapture src="food-diary-demo.png" alt="Macroza food diary app capture in Arabic, synthetic demo data" />
      </motion.div>
      <div style={{ position: 'absolute', left: '68%', top: '32%', width: '26%', zIndex: 10 }}>
        <MotionTitle style={{ fontSize: '8.7vmin' }}>A day<br />takes shape.</MotionTitle>
        <AnimatePresence mode="wait">
          <motion.div key={phase >= 2 ? 'day' : 'food'} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.3 }} style={{ marginTop: '2.4vmin', color: 'var(--cyan)', font: '700 2.1vmin var(--font-display)', letterSpacing: '.17em' }}>
            {phase >= 2 ? 'DAY / OVERVIEW' : 'FOOD / LOG'}
          </motion.div>
        </AnimatePresence>
      </div>
      <MotionDemoTag />
    </MotionStage>
  );
}
