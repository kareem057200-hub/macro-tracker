import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { MotionCapture, MotionDemoTag, MotionStage, MotionTitle } from './MotionPrimitives';

const captures = [
  { src: 'recipes-demo.png', alt: 'Macroza recipes screen in Arabic, demo capture', label: 'RECIPES' },
  { src: 'water-diary-demo.png', alt: 'Macroza water diary in Arabic, synthetic demo data', label: 'WATER' },
  { src: 'coach-consent-demo.png', alt: 'Macroza coach consent screen in Arabic, demo capture', label: 'COACH' },
];

export function MotionScene5() {
  const [index, setIndex] = useState(0);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 1450, callback: () => setIndex(1) },
    { time: 2750, callback: () => setIndex(2) },
    { time: 4200, callback: () => setHandoff(true) },
  ]);
  return (
    <MotionStage paper exitRotate={-1}>
      <div style={{ position: 'absolute', left: '8%', top: '25%', width: '28%', zIndex: 12 }}>
        <p style={{ color: 'var(--coral)', margin: 0, font: '700 1.8vmin var(--font-display)', letterSpacing: '.18em' }}>SMALL PIECES</p>
        <MotionTitle style={{ fontSize: '7.7vmin', marginTop: '1.8vmin' }}>A routine<br />takes shape.</MotionTitle>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={captures[index].src} initial={{ x: 30, rotateY: 16, scale: 0.88, opacity: 0 }} animate={{ x: handoff ? 18 : 0, rotateY: handoff ? 4 : 0, scale: handoff ? 0.95 : 1, opacity: 1 }} exit={{ x: -24, rotateY: -15, scale: 0.9, opacity: 0 }} transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'absolute', left: '42%', top: '10%', width: '28vmin', height: '77vmin', zIndex: 7 }}>
          <MotionCapture src={captures[index].src} alt={captures[index].alt} />
        </motion.div>
      </AnimatePresence>
      <AnimatePresence mode="wait">
        <motion.div key={captures[index].label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: handoff ? 0 : 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }} style={{ position: 'absolute', right: '10%', top: '45%', color: 'var(--ink)', font: '700 7vmin/.95 var(--font-display)', letterSpacing: '-.06em', zIndex: 9 }}>
          {captures[index].label}
        </motion.div>
      </AnimatePresence>
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: handoff ? 1 : 0.58 }} transition={{ duration: 0.55 }} style={{ position: 'absolute', left: '40%', top: '83%', width: '43vmin', height: '1px', background: 'var(--cyan)', transformOrigin: 'left', zIndex: 10 }} />
      <MotionDemoTag />
    </MotionStage>
  );
}
