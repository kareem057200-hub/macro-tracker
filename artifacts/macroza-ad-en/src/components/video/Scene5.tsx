import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { AccentLabel, AppScreen, DemoChip, Stage } from './FilmPrimitives';

const beats = ['Reps.', 'Weight.', 'Rest.'];

export function Scene5() {
  const [detail, setDetail] = useState(0);
  useSceneTimer([
    { time: 880, callback: () => setDetail(1) },
    { time: 1820, callback: () => setDetail(2) },
    { time: 3220, callback: () => setDetail(3) },
    { time: 5000, callback: () => setDetail(4) },
  ]);
  return (
    <Stage paper exitScale={1.1} exitRotate={2}>
      <motion.div initial={{ opacity: 0, x: -32, rotate: 1.5 }} animate={{ opacity: 1, x: detail === 4 ? -16 : 0, scale: detail === 4 ? 0.97 : 1, rotate: detail === 4 ? 0 : 1.5 }} transition={{ duration: 0.68, delay: detail === 4 ? 0 : 0.2 }} style={{ position: 'absolute', left: '13%', top: '9%', width: '35vmin', height: '80vmin', zIndex: 5 }}>
        <AppScreen src="workout-session-rest.png" alt="Authentic Macroza workout session in Arabic; example screen values" />
      </motion.div>
      <div style={{ position: 'absolute', left: '58%', top: '23%', width: '33%', zIndex: 8 }}>
        <AccentLabel>During a session</AccentLabel>
        <h1 className="film-headline" style={{ marginTop: '3vmin', fontSize: '7.4vmin' }}>Every set,<br />with its details.</h1>
        <AnimatePresence mode="wait">
          <motion.div key={detail} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.3 }} style={{ marginTop: '5vmin', display: 'flex', alignItems: 'center', gap: '2vmin' }}>
            <span style={{ color: 'var(--coral)', font: '700 5.2vmin/1 var(--font-display)' }}>{detail === 0 ? '01' : detail === 1 ? '02' : detail === 2 ? '03' : '→'}</span>
            <p className="film-subline" style={{ fontSize: '4.4vmin' }}>{detail < 3 ? beats[detail] : 'Set by set.'}</p>
          </motion.div>
        </AnimatePresence>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: detail === 3 ? 1 : 0.65 }} className="film-subline" style={{ color: '#697f7e', fontSize: '2.8vmin', marginTop: '3.4vmin' }}>Track reps and weight, with room to rest.</motion.p>
      </div>
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.5, delay: 0.75 }} style={{ position: 'absolute', left: '22%', top: '80%', width: '51vmin', height: '15vmin', borderTop: '1px solid var(--cyan)', borderRadius: '50%', transform: 'rotate(-9deg)', transformOrigin: 'left center', opacity: 0.8 }} />
      <DemoChip light />
    </Stage>
  );
}
