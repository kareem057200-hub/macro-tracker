import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, Stage } from './FilmPrimitives';

export function Scene6() {
  const [sharedView, setSharedView] = useState(false);
  const [copy, setCopy] = useState(0);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 2680, callback: () => setSharedView(true) },
    { time: 4250, callback: () => setCopy(1) },
    { time: 5900, callback: () => setHandoff(true) },
  ]);
  return (
    <Stage exitScale={1.13} exitRotate={-2}>
      <motion.div initial={{ rotate: -9, scale: 0.55, opacity: 0 }} animate={{ rotate: handoff ? 0 : -9, x: handoff ? 38 : 0, scale: handoff ? 0.48 : 1, opacity: handoff ? 0.55 : 0.88 }} transition={{ duration: 0.7, delay: handoff ? 0 : 0.18 }} style={{ position: 'absolute', left: '27%', top: '18%', width: '45vmin', height: '45vmin', background: 'var(--cyan)', borderRadius: '4vmin', zIndex: 1 }} />
      <AnimatePresence mode="wait">
        <motion.div key={sharedView ? 'share' : 'recipes'} initial={{ opacity: 0, rotateY: sharedView ? -20 : 20, scale: 0.95 }} animate={{ opacity: 1, rotateY: handoff ? 3 : 0, x: handoff ? 18 : 0, scale: handoff ? 1.04 : 1 }} exit={{ opacity: 0, rotateY: sharedView ? 20 : -20, scale: 0.96 }} transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'absolute', left: '16%', top: '9%', width: '35vmin', height: '80vmin', zIndex: 6, perspective: '1000px' }}>
          <AppScreen src={sharedView ? 'recipes-share-demo.png' : 'recipes-demo.png'} alt={sharedView ? 'Authentic Macroza recipe sharing screen in Arabic, demo capture' : 'Authentic Macroza saved recipes screen in Arabic, demo capture'} />
        </motion.div>
      </AnimatePresence>
      <div style={{ position: 'absolute', left: '58%', top: '24%', width: '33%', zIndex: 8 }}>
        <AccentLabel>Recipes</AccentLabel>
        <h1 className="film-headline" style={{ marginTop: '3vmin', fontSize: '7.8vmin' }}>Keep a meal<br />as a recipe.</h1>
        <AnimatePresence mode="wait">
          <motion.p key={copy} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35 }} className="film-subline" style={{ marginTop: '4vmin', color: '#bad1d0', fontSize: '3.5vmin' }}>
            {copy === 0 ? 'Share recipes by code.' : 'Search and copy without an account.'}
          </motion.p>
        </AnimatePresence>
        <motion.div animate={{ width: sharedView ? '96%' : '54%' }} transition={{ duration: 0.6 }} style={{ height: '1px', background: 'var(--coral)', marginTop: '3.5vmin' }} />
      </div>
      <DemoChip />
    </Stage>
  );
}
