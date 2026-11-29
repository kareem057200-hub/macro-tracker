import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

export function Scene3() {
  const [saved, setSaved] = useState(false);
  const [caption, setCaption] = useState(false);
  useSceneTimer([
    { time: 500, callback: () => setSaved(true) },
    { time: 2100, callback: () => setCaption(true) },
  ]);
  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background: '#f2e9d8', color: '#182129' }}
      initial={{ opacity: 0, clipPath: 'inset(0 0 0 100%)' }}
      animate={{ opacity: 1, clipPath: 'inset(0 0 0 0%)' }}
      exit={{ opacity: 0, scale: 1.07, clipPath: 'circle(15% at 50% 50%)' }}
      transition={{ duration:.55, ease:[.22,1,.36,1] }}
    >
      <div className="absolute" style={{ left: '8%', top: '13%', width: '36%', height: '76%' }}>
        <AppShot src="food-favorites-demo.png" alt="عرض توضيحي لقائمة الوجبات المفضلة في ماكروز" className="favorites" />
      </div>
      <div className="absolute" style={{ right: '8%', top: '19%', width: '45%' }}>
        <motion.div className="micro-label" style={{ color: '#e75645', fontSize: '1.8vmin', marginBottom: '2.4vmin' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .2 }}>وجباتك المفضّلة</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize: '8vmin', lineHeight: 1.3 }} initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .25, duration: .55 }}>اللي تحفظه،<br />تلقاه بسهولة</motion.h2>
        <motion.div className="flex items-center gap-4" style={{ marginTop: '4vmin' }} initial={{ opacity: 0, y: 10 }} animate={saved ? { opacity: 1, y: 0, scale: [1, 1.04, 1] } : { opacity: 0, y: 10 }} transition={{ delay: .1, duration: .55 }}>
          <span style={{ width: '8vmin', height: '8vmin', borderRadius: '50%', background: 'var(--macroza-coral)', color: 'var(--macroza-paper)', display: 'grid', placeItems: 'center', fontSize: '4vmin' }}>♡</span>
          <span className="arabic-display" style={{ fontSize: '3.3vmin' }}>حفظ الوجبات المفضّلة</span>
        </motion.div>
        <motion.p className="m-0" style={{ fontSize: '2.6vmin', color: '#68767d', marginTop: '2.6vmin' }} initial={{ opacity: 0 }} animate={caption ? { opacity: 1 } : { opacity: 0 }} transition={{ duration: .3 }}>ارجع لها وقت ما تحتاج</motion.p>
      </div>
      <motion.div className="absolute" style={{ width: '18vmin', height: '18vmin', left: '39%', top: '30%', border: '1px solid #f25343', borderRadius: '50%' }} animate={{ scale: [1, 1.65], opacity: [.55, 0] }} transition={{ duration: 1.8, repeat: Infinity, delay: .2 }} />
    </motion.section>
  );
}
