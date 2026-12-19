import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { MotionMark, MotionStage, MotionTitle } from './MotionPrimitives';

export function MotionScene1() {
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([{ time: 3250, callback: () => setHandoff(true) }]);
  return (
    <MotionStage paper exitRotate={-1.8}>
      <motion.div
        initial={{ scale: 0.1, opacity: 0 }}
        animate={{ scale: [0.8, 1.1, 1], opacity: 1 }}
        transition={{ duration: 0.82, ease: [0.2, 1, 0.34, 1] }}
        style={{ position: 'absolute', left: '50%', top: '47%', width: '58vmin', height: '58vmin', marginLeft: '-29vmin', marginTop: '-29vmin', borderRadius: '50%', background: 'var(--coral)', opacity: 0.9 }}
      />
      <motion.div
        initial={{ rotate: -38, scale: 0.4, opacity: 0 }}
        animate={{ rotate: handoff ? 24 : 0, scale: handoff ? 1.3 : 1, opacity: handoff ? 0 : 0.82 }}
        transition={{ duration: handoff ? 0.85 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        style={{ position: 'absolute', left: '50%', top: '47%', width: '52vmin', height: '52vmin', marginLeft: '-26vmin', marginTop: '-26vmin', border: '1px solid var(--cyan)', borderRadius: '50%', zIndex: 3 }}
      />
      <motion.div
        initial={{ rotate: 32, scale: 0.3, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 0.94 }}
        transition={{ duration: 0.78, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
        style={{ position: 'absolute', left: '50%', top: '47%', width: '35vmin', height: '35vmin', marginLeft: '-17.5vmin', marginTop: '-17.5vmin', border: '1.3vmin solid var(--sage)', borderRadius: '48% 52% 46% 54%', zIndex: 5 }}
      />
      <motion.div
        initial={{ scale: 0.2, rotate: -16, opacity: 0 }}
        animate={{ scale: handoff ? 0.92 : 1, rotate: handoff ? -4 : 0, opacity: 1 }}
        transition={{ duration: 0.7, delay: handoff ? 0 : 0.2 }}
        style={{ position: 'absolute', left: '50%', top: '47%', width: '19vmin', height: '19vmin', marginLeft: '-9.5vmin', marginTop: '-9.5vmin', zIndex: 8, borderRadius: '4.5vmin', overflow: 'hidden', boxShadow: '0 2vmin 7vmin rgba(16,45,63,.22)' }}
      >
        <MotionMark size="19vmin" style={{ borderRadius: 0 }} />
      </motion.div>
      <div style={{ position: 'absolute', left: '8%', top: '22%', width: '32%', zIndex: 10 }}>
        <p style={{ margin: 0, color: 'var(--coral)', font: '700 1.9vmin/1.2 var(--font-display)', letterSpacing: '.18em' }}>AN INDEPENDENT</p>
        <MotionTitle style={{ marginTop: '1.4vmin', fontSize: '7.5vmin' }}>MOTION<br />FILM</MotionTitle>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: handoff ? 0 : 0.72 }} transition={{ duration: 0.45 }} style={{ color: '#667c79', font: '500 2.3vmin/1.3 var(--font-body)', letterSpacing: '.08em', marginTop: '2.6vmin' }}>MACROZA / 01</motion.p>
      </div>
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: handoff ? 1.2 : 0.65 }}
        transition={{ duration: 0.6 }}
        style={{ position: 'absolute', right: '12%', top: '47%', width: '27vmin', height: '1px', background: 'var(--cyan)', transformOrigin: 'left', zIndex: 2 }}
      />
    </MotionStage>
  );
}
