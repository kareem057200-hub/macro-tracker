import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, DotOrbit, Stage } from './FilmPrimitives';

export function Scene8() {
  const [summary, setSummary] = useState(false);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 2920, callback: () => setSummary(true) },
    { time: 6900, callback: () => setHandoff(true) },
  ]);
  return (
    <Stage exitScale={1.1} exitRotate={1.1}>
      <DotOrbit color="var(--cyan)" size="18vmin" style={{ left: '46%', top: '41%' }} />
      <motion.div initial={{ scale: 0.72, opacity: 0 }} animate={{ scale: handoff ? 0.97 : 1, x: handoff ? 18 : 0, opacity: 1 }} transition={{ duration: 0.7, delay: 0.15 }} style={{ position: 'absolute', left: '13%', top: '12%', width: '29vmin', height: '75vmin', zIndex: 6 }}>
        <AppScreen src="water-diary-demo.png" alt="Authentic Macroza water diary and daily view in Arabic, synthetic demo data" />
      </motion.div>
      <AnimatePresence mode="wait">
        {summary && (
          <motion.div key="summary" initial={{ x: 40, scale: 0.86, opacity: 0 }} animate={{ x: handoff ? -18 : 0, scale: handoff ? 0.97 : 1, opacity: 1 }} exit={{ x: 20, scale: 1.06, opacity: 0 }} transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'absolute', right: '13%', top: '12%', width: '29vmin', height: '75vmin', zIndex: 7 }}>
            <AppScreen src="food-summary-demo.png" alt="Authentic Macroza daily summary in Arabic, synthetic demo data" />
          </motion.div>
        )}
      </AnimatePresence>
      <div style={{ position: 'absolute', left: '49%', top: '34%', width: '30%', zIndex: 8 }}>
        <AccentLabel>Daily rhythm</AccentLabel>
        <AnimatePresence mode="wait">
          <motion.h1 key={summary ? 'overview' : 'water'} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.4 }} className="film-headline" style={{ fontSize: '7.5vmin', marginTop: '3vmin' }}>
            {summary ? <>Your day,<br />in view.</> : <>Water,<br />as you go.</>}
          </motion.h1>
        </AnimatePresence>
        <p className="film-subline" style={{ color: '#b6cecc', marginTop: '3vmin', fontSize: '3.1vmin' }}>{summary ? 'Review your daily overview.' : 'Log water through the day.'}</p>
      </div>
      <motion.div initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: 1.25 }} style={{ position: 'absolute', left: '38%', top: '49%', width: '20vmin', height: '17vmin', borderTop: '1px solid var(--cyan)', borderRadius: '50%', transform: 'rotate(14deg)', zIndex: 4 }} />
      <DemoChip />
    </Stage>
  );
}
