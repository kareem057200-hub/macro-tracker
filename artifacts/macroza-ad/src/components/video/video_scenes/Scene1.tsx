import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const COPY = ['وش أكلت اليوم؟', 'وش تمرّنت؟', 'يومك أوضح مع ماكروز'];

export function Scene1() {
  const [beat, setBeat] = useState(0);
  useSceneTimer([
    { time: 850, callback: () => setBeat(1) },
    { time: 1850, callback: () => setBeat(2) },
  ]);

  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background: 'var(--macroza-paper)', color: 'var(--macroza-ink)' }}
      initial={{ opacity: 0, clipPath: 'circle(0% at 74% 45%)' }}
      animate={{ opacity: 1, clipPath: 'circle(150% at 74% 45%)' }}
      exit={{ opacity: 0, scale: 1.08, clipPath: 'circle(18% at 72% 55%)' }}
      transition={{ duration: .55, ease: [.22, 1, .36, 1] }}
    >
      <motion.div className="absolute" style={{ width: '78vmin', height: '78vmin', right: '-15vmin', top: '-8vmin', borderRadius: '50%', background: 'var(--macroza-coral)' }} animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 2.4, repeat: Infinity }} />
      <motion.div className="absolute" style={{ width: '64vmin', height: '64vmin', right: '-1vmin', top: '0vmin', borderRadius: '50%', border: '1px solid rgba(255,255,255,.48)' }} animate={{ rotate: 360 }} transition={{ duration: 24, ease: 'linear', repeat: Infinity }} />
      <div className="absolute" style={{ right: '8%', top: '14%', width: '31%', height: '75%', transform: 'rotate(3deg)' }}>
        <AppShot src="food-summary-demo.png" alt="عرض توضيحي لسجل اليوم والمغذيات في ماكروز" className="meals" />
      </div>
      <motion.div className="absolute" style={{ left: '53%', top: '28%', width: '18%', height: '53%', transform: 'rotate(-7deg)', zIndex: 2 }} initial={{ y: 48, opacity: 0, scale: .88 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: .35, duration: .65, ease: [.22, 1, .36, 1] }}>
        <AppShot src="food-diary-demo.png" alt="عرض توضيحي لسجل الوجبات اليومية" className="meals" />
      </motion.div>
      <div className="absolute flex flex-col items-start" style={{ left: '7%', top: '25%', width: '43%' }}>
        <motion.p className="micro-label m-0" style={{ fontSize: '1.8vmin', color: '#65747b' }} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .15, duration: .4 }}>ماكروز · للأكل والتمرين</motion.p>
        <motion.h1 key={beat} className="arabic-display m-0" style={{ fontSize: beat === 2 ? '7.7vmin' : '8.6vmin', lineHeight: 1.28, marginTop: '1.7vmin', maxWidth: '100%' }} initial={{ opacity: 0, y: 24, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .38, ease: [.2, .8, .2, 1] }}>{COPY[beat]}</motion.h1>
        <motion.div className="mt-5 flex items-center gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .3 }}>
          <span style={{ width: '5.5vmin', height: '5.5vmin', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--macroza-cyan)', color: '#15232b', fontSize: '2.6vmin' }}>↗</span>
          <span style={{ fontSize: '2.3vmin', fontWeight: 600 }}>سجّل، تابع، وخطّط</span>
        </motion.div>
      </div>
      <motion.div className="absolute" style={{ width: '12vmin', height: '12vmin', left: '46%', bottom: '8%', borderRadius: '50%', border: '2px solid var(--macroza-cyan)' }} animate={{ scale: [1, 1.16, 1], opacity: [.55, 1, .55] }} transition={{ duration: 1.2, repeat: Infinity }} />
    </motion.section>
  );
}
