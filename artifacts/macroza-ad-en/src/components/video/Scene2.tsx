import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, Stage } from './FilmPrimitives';

const options = ['Type it.', 'Photograph it.', 'Describe it by voice.'];

export function Scene2() {
  const [step, setStep] = useState(0);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 1320, callback: () => setStep(1) },
    { time: 2520, callback: () => setStep(2) },
    { time: 3770, callback: () => setStep(3) },
    { time: 4220, callback: () => setHandoff(true) },
  ]);

  return (
    <Stage exitScale={1.1} exitRotate={1.8}>
      <motion.div initial={{ x: -30, opacity: 0 }} animate={{ x: handoff ? -18 : 0, scale: handoff ? 1.04 : 1, rotate: handoff ? 1.5 : 0, opacity: 1 }} transition={{ delay: handoff ? 0 : 0.22, duration: 0.65 }} style={{ position: 'absolute', left: '11%', top: '11%', width: '37vmin', height: '78vmin', zIndex: 5 }}>
        <AppScreen src="food-ai-entry.png" alt="Authentic Macroza meal-entry screen in Arabic, shown as a demo capture" />
      </motion.div>
      <motion.div initial={{ rotate: -18, scale: 0.7, opacity: 0 }} animate={{ rotate: handoff ? 24 : 0, scale: handoff ? 1.24 : 1, opacity: handoff ? 0 : 1 }} transition={{ delay: handoff ? 0 : 0.22, duration: 0.8 }} style={{ position: 'absolute', width: '51vmin', height: '51vmin', borderRadius: '50%', border: '1px solid rgba(73,196,216,.45)', left: '4%', top: '20%', zIndex: 1 }} />
      <div style={{ position: 'absolute', left: '55%', top: '21%', width: '36%', zIndex: 9 }}>
        <AccentLabel>Food logging</AccentLabel>
        <h1 className="film-headline" style={{ marginTop: '3vmin', fontSize: '8.8vmin' }}>Log it<br />your way.</h1>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.28 }} style={{ minHeight: '13vmin', marginTop: '4.2vmin', display: 'flex', alignItems: 'center', gap: '2vmin' }}>
            <span style={{ font: '600 5vmin/1 var(--font-display)', color: 'var(--cyan)' }}>0{Math.min(step + 1, 3)}</span>
            <p className="film-subline" style={{ color: 'var(--paper)', fontSize: '4.1vmin' }}>{options[Math.min(step, 2)]}</p>
          </motion.div>
        </AnimatePresence>
        <motion.div animate={{ width: `${(Math.min(step + 1, 3) / 3) * 100}%` }} transition={{ duration: 0.35 }} style={{ height: '2px', background: 'var(--cyan)', marginTop: '1vmin' }} />
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: step >= 3 ? 1 : 0.65, y: 0 }} className="film-subline" style={{ marginTop: '3.4vmin', color: '#a9c0bf', fontSize: '2.7vmin' }}>
          Then review the entry in your day.
        </motion.p>
      </div>
      <motion.div animate={{ rotate: [0, 360] }} transition={{ duration: 22, repeat: Infinity, ease: 'linear' }} style={{ position: 'absolute', left: '42%', top: '22%', width: '2vmin', height: '2vmin', border: '2px solid var(--coral)', borderRadius: '50%' }} />
      <DemoChip />
    </Stage>
  );
}
