import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { MotionCapture, MotionMark, MotionStage, MotionTitle } from './MotionPrimitives';

export function MotionScene6() {
  const [loopPoint, setLoopPoint] = useState(false);
  useSceneTimer([{ time: 4350, callback: () => setLoopPoint(true) }]);
  return (
    <MotionStage paper exitRotate={0}>
      <motion.div initial={{ x: -44, rotate: -4, opacity: 0 }} animate={{ x: loopPoint ? -8 : 0, rotate: -2, opacity: 1 }} transition={{ duration: 0.66, delay: 0.14 }} style={{ position: 'absolute', left: '9%', top: '20%', width: '25vmin', height: '67vmin', zIndex: 4 }}>
        <MotionCapture src="food-diary-demo.png" alt="Macroza food diary capture in Arabic, synthetic demo data" />
      </motion.div>
      <motion.div initial={{ x: 44, rotate: 4, opacity: 0 }} animate={{ x: loopPoint ? 8 : 0, rotate: 2, opacity: 1 }} transition={{ duration: 0.66, delay: 0.28 }} style={{ position: 'absolute', right: '9%', top: '20%', width: '25vmin', height: '67vmin', zIndex: 4 }}>
        <MotionCapture src="workout-planner.png" alt="Macroza workout planner capture in Arabic, synthetic demo data" />
      </motion.div>
      <motion.div initial={{ scale: 0.28, rotate: -18, opacity: 0 }} animate={{ scale: loopPoint ? 0.94 : 1, rotate: loopPoint ? 4 : 0, opacity: 1 }} transition={{ duration: 0.82, delay: 0.34, ease: [0.2, 1, 0.34, 1] }} style={{ position: 'absolute', left: '50%', top: '46%', width: '19vmin', height: '19vmin', marginLeft: '-9.5vmin', marginTop: '-9.5vmin', borderRadius: '4.5vmin', overflow: 'hidden', zIndex: 9, boxShadow: '0 2vmin 7vmin rgba(16,45,63,.2)' }}>
        <MotionMark size="19vmin" style={{ borderRadius: 0 }} />
      </motion.div>
      <div style={{ position: 'absolute', left: '25%', right: '25%', top: '8%', textAlign: 'center', zIndex: 12 }}>
        <p style={{ color: 'var(--coral)', margin: 0, font: '700 1.8vmin var(--font-display)', letterSpacing: '.2em' }}>MACROZA / 01</p>
        <MotionTitle style={{ fontSize: '7.7vmin', marginTop: '1.3vmin' }}>In motion.</MotionTitle>
      </div>
      <motion.div initial={{ scale: 0.16, opacity: 0 }} animate={{ scale: loopPoint ? 0.34 : 1.18, opacity: loopPoint ? 1 : 0.34 }} transition={{ duration: 0.62 }} style={{ position: 'absolute', left: '50%', top: '46%', width: '29vmin', height: '29vmin', marginLeft: '-14.5vmin', marginTop: '-14.5vmin', border: '1px solid var(--coral)', borderRadius: '50%', zIndex: 7 }} />
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: loopPoint ? 0 : 0.72 }} transition={{ duration: 0.35 }} style={{ position: 'absolute', left: '30%', right: '30%', bottom: '10%', margin: 0, color: '#697e7b', font: '500 2.35vmin var(--font-body)', textAlign: 'center', zIndex: 12 }}>
        Food · training · everyday details
      </motion.p>
    </MotionStage>
  );
}
