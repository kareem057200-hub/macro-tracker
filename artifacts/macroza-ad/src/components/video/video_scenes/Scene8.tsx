import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

export function Scene8() {
  const [summary, setSummary] = useState(false);
  useSceneTimer([{ time: 3000, callback: () => setSummary(true) }]);
  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background: '#f3ead9', color: '#182129' }}
      initial={{ opacity: 0, clipPath: 'circle(0% at 27% 49%)' }}
      animate={{ opacity: 1, clipPath: 'circle(150% at 27% 49%)' }}
      exit={{ opacity: 0, scale: 1.06, clipPath: 'circle(12% at 50% 50%)' }}
      transition={{ duration: .6, ease: [.22, 1, .36, 1] }}
    >
      <motion.div className="absolute" style={{ left: '7%', top: '14%', width: '29%', height: '73%' }} animate={summary ? { opacity: .45, scale: .92, x: -7 } : { opacity: 1, scale: 1, x: 0 }} transition={{ duration: .5 }}>
        <AppShot src="water-diary-demo.png" alt="عرض توضيحي لتسجيل الماء في اليوم" className="water" />
      </motion.div>
      <motion.div className="absolute" style={{ right: '7%', top: '14%', width: '29%', height: '73%' }} initial={{ opacity: 0, scale: .9, x: 12 }} animate={summary ? { opacity: 1, scale: 1, x: 0 } : { opacity: 0, scale: .9, x: 12 }} transition={{ duration: .55, ease: [.22, 1, .36, 1] }}>
        <AppShot src="food-summary-demo.png" alt="عرض توضيحي لملخص اليوم والسعرات والمغذيات" className="summary" />
      </motion.div>
      <div className="absolute flex flex-col items-center text-center" style={{ left: '39%', top: '31%', width: '22%' }}>
        <motion.div className="micro-label" style={{ fontSize: '1.8vmin', color: '#2c929d' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>روتين يومي</motion.div>
        <motion.h2 key={summary ? 'summary' : 'water'} className="arabic-display m-0" style={{ fontSize: '6.2vmin', lineHeight: 1.4, marginTop: '1.5vmin' }} initial={{ opacity: 0, scale: .94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .4 }}>
          {summary ? <>ملخص<br />يومك</> : <>سجّل<br />الماء</>}
        </motion.h2>
        <motion.div style={{ width: '8vmin', height: '8vmin', marginTop: '2.2vmin', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--macroza-cyan)', color: '#15232b', fontSize: '3.8vmin' }} animate={summary ? { rotate: 45, scale: .9 } : { rotate: 0, scale: 1 }}>
          {summary ? '↗' : '◌'}
        </motion.div>
        <p className="m-0" style={{ fontSize: '1.55vmin', color: '#6d7b80', marginTop: '1.5vmin' }}>عرض توضيحي · بيانات تجريبية</p>
      </div>
      <motion.div className="absolute" style={{ left: '19%', top: '10%', width: '14vmin', height: '14vmin', borderRadius: '50%', border: '1px solid var(--macroza-cyan)' }} animate={{ scale: [1, 1.5], opacity: [.5, 0] }} transition={{ duration: 2, repeat: Infinity }} />
    </motion.section>
  );
}
