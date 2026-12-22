import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, Stage } from './FilmPrimitives';

const statements = [
  'A space for general questions.',
  'Review consent before sharing.',
  'Nothing is sent until you agree.',
];

export function Scene7() {
  const [step, setStep] = useState(0);
  useSceneTimer([
    { time: 1980, callback: () => setStep(1) },
    { time: 3780, callback: () => setStep(2) },
    { time: 6600, callback: () => setStep(3) },
  ]);
  return (
    <Stage exitScale={1.08} exitRotate={0.7}>
      <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: step === 3 ? 0.97 : 1, x: step === 3 ? 16 : 0 }} transition={{ duration: 0.72, delay: step === 3 ? 0 : 0.18 }} style={{ position: 'absolute', right: '12%', top: '9%', width: '35vmin', height: '80vmin', zIndex: 5 }}>
        <AppScreen src="coach-consent-demo.png" alt="Authentic Macroza coach consent screen in Arabic, demo capture" />
      </motion.div>
      <div style={{ position: 'absolute', left: '10%', top: '28%', width: '40%', zIndex: 8 }}>
        <AccentLabel>Privacy before prompts</AccentLabel>
        <h1 className="film-headline" style={{ fontSize: '8.4vmin', marginTop: '3vmin' }}>A coach,<br />with consent.</h1>
        <AnimatePresence mode="wait">
          <motion.p key={step} initial={{ opacity: 0, x: -16 }} animate={{ opacity: step === 3 ? 0 : 1, x: step === 3 ? 12 : 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.32 }} className="film-subline" style={{ marginTop: '4vmin', color: '#b8cecc', fontSize: '3.3vmin' }}>{statements[Math.min(step, 2)]}</motion.p>
        </AnimatePresence>
      </div>
      <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 0.8 }} transition={{ duration: 0.75, delay: 0.4 }} style={{ position: 'absolute', right: '9%', top: '7%', width: '41vmin', height: '84vmin', border: '1px solid var(--cyan)', borderRadius: '3.4vmin', zIndex: 2, pointerEvents: 'none' }} />
      <motion.div initial={{ width: 0 }} animate={{ width: step >= 1 ? '19vmin' : '0' }} transition={{ duration: 0.6 }} style={{ position: 'absolute', left: '50%', top: '70%', height: '1px', background: 'var(--cyan)', transformOrigin: 'left', zIndex: 10 }} />
      <motion.div initial={{ scale: 0, opacity: 0 }} animate={{ scale: step === 3 ? 1 : 0, opacity: step === 3 ? 1 : 0 }} transition={{ duration: 0.42 }} style={{ position: 'absolute', left: '50%', bottom: '12%', width: '3.4vmin', height: '4.8vmin', marginLeft: '-1.7vmin', border: '1px solid var(--cyan)', borderRadius: '65% 65% 65% 0', transform: 'rotate(-45deg)', background: 'var(--ink)', zIndex: 12 }} />
      <DemoChip />
    </Stage>
  );
}
