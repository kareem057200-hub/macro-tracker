import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AppScreen, DemoChip, Stage } from './FilmPrimitives';

const finalLines = ['Track meals and workouts in one place.', 'Keep an eye on your day, your way.'];

export function Scene9() {
  const [line, setLine] = useState(0);
  useSceneTimer([{ time: 5450, callback: () => setLine(1) }]);
  return (
    <Stage paper exitScale={1.04} exitRotate={0}>
      <motion.div initial={{ x: -55, opacity: 0, rotate: -2 }} animate={{ x: 0, opacity: 1, rotate: -2 }} transition={{ duration: 0.75, delay: 0.12 }} style={{ position: 'absolute', left: '8%', top: '20%', width: '25vmin', height: '68vmin', zIndex: 5 }}>
        <AppScreen src="food-diary-demo.png" alt="Authentic Macroza food diary in Arabic, synthetic demo capture" />
      </motion.div>
      <motion.div initial={{ x: 55, opacity: 0, rotate: 2 }} animate={{ x: 0, opacity: 1, rotate: 2 }} transition={{ duration: 0.75, delay: 0.28 }} style={{ position: 'absolute', right: '8%', top: '20%', width: '25vmin', height: '68vmin', zIndex: 5 }}>
        <AppScreen src="workout-planner.png" alt="Authentic Macroza workout planner in Arabic, synthetic demo capture" />
      </motion.div>
      <motion.div initial={{ scale: 0.4, rotate: -12, opacity: 0 }} animate={{ scale: [0.93, 1.07, 1], rotate: 0, opacity: 1 }} transition={{ duration: 0.95, delay: 0.22, ease: [0.2, 1, 0.35, 1] }} style={{ position: 'absolute', left: '50%', top: '47%', width: '17vmin', height: '17vmin', marginLeft: '-8.5vmin', marginTop: '-8.5vmin', zIndex: 10, borderRadius: '4.4vmin', overflow: 'hidden', boxShadow: '0 2vmin 5vmin rgba(16,45,63,.18)' }}>
        <img src={`${import.meta.env.BASE_URL}images/macroza-icon.png`} alt="Official Macroza app icon" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </motion.div>
      <div style={{ position: 'absolute', left: '22%', right: '22%', top: '9%', zIndex: 12, textAlign: 'center' }}>
        <p className="eyebrow" style={{ color: 'var(--coral)' }}>Macroza</p>
        <h1 className="film-headline" style={{ fontSize: '7.5vmin', marginTop: '1.4vmin' }}>Food. Training. Your day.</h1>
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={line} initial={{ opacity: 0, y: 13 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="film-subline" style={{ position: 'absolute', left: '25%', right: '25%', bottom: '10%', textAlign: 'center', maxWidth: 'unset', color: '#617a79', fontSize: '3.15vmin', zIndex: 12 }}>
          {finalLines[line]}
        </motion.p>
      </AnimatePresence>
      <motion.div initial={{ scale: 0.1, opacity: 0 }} animate={{ scale: [0.6, 1.15, 0.6], opacity: [0.3, 0.8, 0.3] }} transition={{ duration: 2.55, delay: 7.1 }} style={{ position: 'absolute', left: '50%', top: '47%', width: '22vmin', height: '22vmin', marginLeft: '-11vmin', marginTop: '-11vmin', border: '1px solid var(--coral)', borderRadius: '50%', zIndex: 8 }} />
      <DemoChip light />
    </Stage>
  );
}
