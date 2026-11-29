import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const ICON = `${import.meta.env.BASE_URL}images/macroza-icon.png`;

export function Scene9() {
  const [line, setLine] = useState(0);
  const [settled, setSettled] = useState(false);
  useSceneTimer([
    { time: 2000, callback: () => setLine(1) },
    { time: 3100, callback: () => setSettled(true) },
    { time: 5500, callback: () => setLine(2) },
  ]);
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background: '#f3ead9', color: '#182129' }}
      initial={{ opacity: 0, clipPath: 'circle(12% at 50% 48%)', scale: 1.03 }}
      animate={{ opacity: 1, clipPath: 'circle(150% at 50% 48%)', scale: 1 }}
      exit={{ opacity: 0, scale: 1.03, clipPath: 'circle(10% at 50% 48%)' }}
      transition={{ duration: .6, ease: [.22, 1, .36, 1] }}
    >
      <motion.div className="absolute" style={{ width: '88vmin', height: '88vmin', left: 'calc(50% - 44vmin)', top: 'calc(50% - 44vmin)', borderRadius: '50%', border: '1px solid rgba(24,33,41,.12)' }} animate={{ rotate: -360 }} transition={{ duration: 34, ease: 'linear', repeat: Infinity }} />
      <motion.div className="absolute" style={{ width: '62vmin', height: '62vmin', left: 'calc(50% - 31vmin)', top: 'calc(50% - 31vmin)', borderRadius: '50%', border: '.65vmin solid rgba(242,83,67,.22)', borderTopColor: 'var(--macroza-coral)', borderRightColor: 'var(--macroza-coral)' }} animate={{ rotate: 360 }} transition={{ duration: 11, ease: 'linear', repeat: Infinity }} />
      <motion.div className="absolute final-phone" style={{ left: '8%', top: '14%', width: '23%', height: '70%' }} animate={settled ? { x: -5, scale: .97, rotate: -1 } : { x: 0, scale: 1, rotate: 0 }} transition={{ duration: .65 }}>
        <AppShot src="food-diary-demo.png" alt="واجهة سجل الطعام كاملة في هاتف العرض التوضيحي" className="meals contain" />
      </motion.div>
      <motion.div className="absolute final-phone" style={{ right: '8%', top: '14%', width: '23%', height: '70%' }} animate={settled ? { x: 5, scale: .97, rotate: 1 } : { x: 0, scale: 1, rotate: 0 }} transition={{ duration: .65 }}>
        <AppShot src="workout-planner.png" alt="واجهة تخطيط التمارين كاملة في هاتف العرض التوضيحي" className="workout contain" />
      </motion.div>
      <div className="absolute flex flex-col items-center text-center" style={{ left: '50%', top: '50%', width: '32%', transform: 'translate(-50%,-50%)', zIndex: 3 }}>
        <motion.div style={{ width: '19vmin', height: '19vmin', borderRadius: '4.4vmin', overflow: 'hidden', boxShadow: '0 1.8vmin 5vmin rgba(24,33,41,.18)' }} initial={{ opacity: 0, scale: .72, rotate: -10 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: .75, ease: 'backOut' }}>
          <img src={ICON} alt="أيقونة ماكروز الأصلية" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
        </motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize: '6.2vmin', marginTop: '1.4vmin', lineHeight: 1.15 }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2, duration: .5 }}>ماكروز</motion.h2>
        <motion.p key={line} className="m-0" style={{ fontSize: '2.15vmin', color: '#66757c', marginTop: '1.35vmin', whiteSpace: 'nowrap' }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }}>
          {line === 0 ? 'أكلك. تمرينك. يومك.' : line === 1 ? 'تابع الأكل والتمرين في مكان واحد' : 'تابع يومك بطريقتك'}
        </motion.p>
      </div>
      <motion.div className="micro-label" style={{ position: 'absolute', left: '50%', bottom: '6%', transform: 'translateX(-50%)', fontSize: '1.5vmin', color: '#728087', zIndex: 4 }} animate={settled ? { opacity: 1, y: 0 } : { opacity: .65, y: 4 }}>سجّل • تابع • تمرّن</motion.div>
      <motion.div className="absolute" style={{ width: '2.5vmin', height: '2.5vmin', left: '50%', top: '8%', borderRadius: '50%', background: 'var(--macroza-coral)', transform: 'translateX(-50%)' }} animate={{ scale: [1, 1.22, 1], opacity: [.7, 1, .7] }} transition={{ duration: 1.2, repeat: Infinity }} />
    </motion.section>
  );
}
