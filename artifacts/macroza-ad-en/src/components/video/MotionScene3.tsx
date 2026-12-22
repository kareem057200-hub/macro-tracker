import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { MotionCapture, MotionDemoTag, MotionStage, MotionTitle, Orbit } from './MotionPrimitives';

export function MotionScene3() {
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([{ time: 4000, callback: () => setHandoff(true) }]);
  return (
    <MotionStage paper exitRotate={-1.6}>
      <Orbit color="var(--coral)" size="53vmin" style={{ left: '9%', top: '21%' }} />
      <motion.div initial={{ x: -36, rotate: -5, opacity: 0 }} animate={{ x: handoff ? -16 : 0, scale: handoff ? 0.96 : 1, rotate: handoff ? -2 : -3, opacity: 1 }} transition={{ duration: 0.7 }} style={{ position: 'absolute', left: '18%', top: '9%', width: '34vmin', height: '80vmin', zIndex: 6 }}>
        <MotionCapture src="food-favorites-demo.png" alt="Macroza favorites screen in Arabic, synthetic demo data" />
      </motion.div>
      <motion.div
        initial={{ scale: 0.3, rotate: -28, opacity: 0 }}
        animate={{ scale: handoff ? 1.3 : 1, rotate: handoff ? 45 : 0, opacity: handoff ? 0.2 : 1 }}
        transition={{ duration: 0.6 }}
        style={{ position: 'absolute', left: '39%', top: '33%', width: '13vmin', height: '13vmin', border: '1px solid var(--coral)', borderRadius: '50%', zIndex: 4 }}
      />
      <div style={{ position: 'absolute', left: '62%', top: '27%', width: '31%', zIndex: 8 }}>
        <p style={{ color: 'var(--coral)', margin: 0, font: '700 1.8vmin var(--font-display)', letterSpacing: '.2em' }}>A SMALL RETURN</p>
        <MotionTitle style={{ fontSize: '8.3vmin', marginTop: '2vmin' }}>Keep a<br />favorite close.</MotionTitle>
        <AnimatePresence mode="wait">
          <motion.p key={handoff ? 'handoff' : 'save'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} style={{ color: '#6e807b', font: '500 2.8vmin/1.2 var(--font-body)', marginTop: '3.3vmin' }}>
            {handoff ? 'Saved food, ready to find again.' : 'SAVE · RETURN'}
          </motion.p>
        </AnimatePresence>
      </div>
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: handoff ? 1 : 0.48 }} transition={{ duration: 0.55 }} style={{ position: 'absolute', left: '59%', top: '69%', height: '1px', width: '29vmin', background: 'var(--cyan)', transformOrigin: 'left' }} />
      <MotionDemoTag style={{ color: 'var(--paper)' }} />
    </MotionStage>
  );
}
