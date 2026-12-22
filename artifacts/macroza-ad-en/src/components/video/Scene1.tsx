import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, DotOrbit, Stage } from './FilmPrimitives';

export function Scene1() {
  const [beat, setBeat] = useState(0);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 1100, callback: () => setBeat(1) },
    { time: 2050, callback: () => setBeat(2) },
    { time: 3200, callback: () => setHandoff(true) },
  ]);

  const lines = ['Food.', 'Training.', 'Your day,\nin one place.'];
  return (
    <Stage paper exitScale={1.12} exitRotate={-1.2}>
      <motion.div
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.94, 1.06, 1], opacity: 0.16 }}
        transition={{ duration: 0.9, ease: [0.2, 1, 0.35, 1] }}
        style={{ position: 'absolute', width: '58vmin', height: '58vmin', borderRadius: '50%', background: 'var(--coral)', right: '34%', top: '18%' }}
      />
      <div style={{ position: 'absolute', left: '8%', top: '24%', width: '38%', zIndex: 5 }}>
        <AccentLabel>Macroza · a daily overview</AccentLabel>
        <AnimatePresence mode="wait">
        <motion.h1
            key={beat}
            className="film-headline"
            initial={{ opacity: 0, y: 26, clipPath: 'inset(100% 0 0 0)' }}
            animate={{ opacity: 1, y: 0, clipPath: 'inset(0% 0 0 0)' }}
            exit={{ opacity: 0, y: -18, clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            style={{ marginTop: '3vmin', fontSize: beat === 2 ? '7.1vmin' : '13vmin', whiteSpace: 'pre-line', lineHeight: 0.88 }}
          >
        {lines[beat]}
          </motion.h1>
        </AnimatePresence>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }} className="film-subline" style={{ marginTop: '2.3vmin', color: '#637e7e' }}>
          Food, training, and the little details of your day.
        </motion.p>
      </div>
      <DotOrbit color="var(--coral)" size="45vmin" style={{ right: '37.3%', top: '25%' }} />
      <motion.div initial={{ x: 90, y: 25, rotate: 5, opacity: 0 }} animate={{ x: handoff ? 18 : 0, y: 0, rotate: handoff ? 3.5 : 2.2, scale: handoff ? 1.04 : 1, opacity: 1 }} transition={{ duration: 0.8, delay: handoff ? 0 : 0.2, ease: [0.2, 1, 0.35, 1] }} style={{ position: 'absolute', right: '16%', top: '11%', width: '25vmin', height: '77vmin', zIndex: 6 }}>
        <AppScreen src="food-summary-demo.png" alt="Authentic Macroza daily summary screenshot in Arabic, demo data" />
      </motion.div>
      <motion.div initial={{ x: 40, y: 75, rotate: 4, opacity: 0 }} animate={{ x: handoff ? 24 : 0, y: 0, rotate: handoff ? -5 : -3.5, scale: handoff ? 1.05 : 1, opacity: 1 }} transition={{ duration: 0.72, delay: handoff ? 0 : 0.52, ease: [0.2, 1, 0.35, 1] }} style={{ position: 'absolute', right: '5.8%', top: '24%', width: '23vmin', height: '69vmin', zIndex: 9 }}>
        <AppScreen src="food-diary-demo.png" alt="Authentic Macroza food diary screenshot in Arabic, demo data" />
      </motion.div>
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.48, duration: 0.55 }} style={{ position: 'absolute', right: '16%', top: '46%', width: '27vmin', height: '1px', zIndex: 12, background: 'var(--cyan)', transformOrigin: 'left' }} />
      <DemoChip light />
    </Stage>
  );
}
