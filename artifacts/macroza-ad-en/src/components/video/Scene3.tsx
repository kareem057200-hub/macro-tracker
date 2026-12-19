import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, Stage } from './FilmPrimitives';

export function Scene3() {
  const [saved, setSaved] = useState(false);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 780, callback: () => setSaved(true) },
    { time: 2600, callback: () => setSaved(false) },
    { time: 4100, callback: () => setHandoff(true) },
  ]);

  return (
    <Stage paper exitScale={1.12} exitRotate={-2}>
      <motion.div initial={{ opacity: 0, scale: 0.94, rotate: -2 }} animate={{ opacity: 1, scale: handoff ? 0.96 : saved ? 0.97 : 1, rotate: handoff ? -4 : saved ? -4 : -2, x: handoff ? -22 : saved ? -14 : 0 }} transition={{ duration: 0.72 }} style={{ position: 'absolute', left: '14%', top: '9%', width: '36vmin', height: '80vmin', zIndex: 6 }}>
        <AppScreen src="food-favorites-demo.png" alt="Authentic Macroza favorites list in Arabic, demo capture" />
      </motion.div>
      <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: [0.88, 1.06, 1], opacity: 0.9 }} transition={{ duration: 0.8, delay: 0.28 }} style={{ position: 'absolute', left: '36%', top: '35%', width: '16vmin', height: '16vmin', border: '1px solid var(--coral)', borderRadius: '50%', zIndex: 2 }} />
      <div style={{ position: 'absolute', left: '59%', top: '22%', width: '32%', zIndex: 7 }}>
        <AccentLabel>Saved foods</AccentLabel>
        <h1 className="film-headline" style={{ marginTop: '3vmin', fontSize: '7.8vmin' }}>Keep what<br />you return to.</h1>
        <AnimatePresence mode="wait">
          <motion.p key={saved ? 'saved' : 'again'} className="film-subline" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }} style={{ marginTop: '4vmin', color: '#647d7c', fontSize: '3.3vmin' }}>
            {saved ? 'Save a food.' : 'Find it again when you need it.'}
          </motion.p>
        </AnimatePresence>
        <motion.div initial={{ width: 0 }} animate={{ width: '72%' }} transition={{ delay: 0.72, duration: 0.6 }} style={{ height: '0.65vmin', background: 'var(--coral)', marginTop: '3vmin', borderRadius: '99px' }} />
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 0.2, 0.2] }} transition={{ duration: 1.4, delay: 0.35 }} style={{ position: 'absolute', right: '4%', bottom: '-12%', width: '46vmin', height: '46vmin', borderRadius: '50%', background: 'var(--cyan)' }} />
      <DemoChip light />
    </Stage>
  );
}
