import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const EASE = [.22, 1, .36, 1] as const;

export function Scene4() {
  const [phase, setPhase] = useState(0);
  useSceneTimer([
    { time: 2050, callback: () => setPhase(1) },
    { time: 4200, callback: () => setPhase(2) },
  ]);

  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background: '#183242', color: '#f3ead9' }}
      initial={{ opacity: 0, rotateY: -8, scale: .96 }}
      animate={{ opacity: 1, rotateY: 0, scale: 1 }}
      exit={{ opacity: 0, rotateY: 9, scale: .92, clipPath: 'inset(0 0 0 100%)' }}
      transition={{ duration: .5, ease: EASE }}
    >
      <motion.div className="absolute" style={{ left: '5%', top: '15%', width: '30%', height: '72%', transform: 'rotate(-3deg)' }} animate={{ opacity: phase === 2 ? .22 : 1, scale: phase === 2 ? .9 : 1, x: phase === 2 ? -20 : 0 }} transition={{ duration: .5 }}>
        <AppShot src="exercise-library.png" alt="عرض توضيحي لمكتبة التمارين والبحث والتصفية" className="workout" />
      </motion.div>
      <motion.div className="absolute" style={{ left: '24%', top: '18%', width: '30%', height: '69%', zIndex: 2, transform: 'rotate(3deg)' }} animate={{ opacity: phase === 2 ? .18 : 1, scale: phase === 2 ? .88 : 1, y: phase === 1 ? -10 : 0 }} transition={{ duration: .5 }}>
        <AppShot src="workout-planner-top.png" alt="عرض توضيحي للتخطيط وخيار سؤال المساعد عن جهاز التمرين" className="workout" />
      </motion.div>
      <motion.div className="absolute" style={{ left: '8%', top: '12%', width: '39%', height: '78%', zIndex: 3 }} initial={{ opacity: 0, scale: .9, rotate: -3 }} animate={phase === 2 ? { opacity: 1, scale: 1, rotate: 0 } : { opacity: 0, scale: .9, rotate: -3 }} transition={{ duration: .55, ease: EASE }}>
        <AppShot src="workout-weekly-comparison.png" alt="مقارنة أسبوعية توضيحية بأوزان تجريبية 30 و25 كيلوغرامًا" className="comparison" />
      </motion.div>
      <div className="absolute" style={{ right: '7%', top: '16%', width: '43%' }}>
        <motion.div className="micro-label" style={{ color: 'var(--macroza-cyan)', fontSize: '1.95vmin', marginBottom: '2vmin' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>مكتبة التمارين · تخطيط الأسبوع</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize: '7.2vmin', lineHeight: 1.35 }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15, duration: .5 }}>اختَر تمرينك.<br />وابنِ جدولك.</motion.h2>
        <motion.div className="flex items-center gap-3" style={{ marginTop: '2.7vmin' }} animate={phase >= 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: 16 }} transition={{ duration: .4 }}>
          <span style={{ width: '7vmin', height: '7vmin', borderRadius: '1.8vmin', display: 'grid', placeItems: 'center', background: 'var(--macroza-cyan)', color: '#142b38', fontSize: '3vmin' }}>⌕</span>
          <span className="arabic-display" style={{ fontSize: '2.9vmin' }}>ما عرفت الجهاز؟ اسأل المساعد</span>
        </motion.div>
        <motion.p className="m-0" style={{ fontSize: '2.2vmin', marginTop: '1.5vmin', color: 'rgba(243,234,217,.72)' }} animate={phase >= 1 ? { opacity: 1 } : { opacity: 0 }} transition={{ delay: .15 }}>صوّر الجهاز أو اكتب اسم التمرين</motion.p>
        <motion.div className="flex items-center gap-3" style={{ marginTop: '2.5vmin' }} animate={phase === 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }} transition={{ duration: .4 }}>
          <span style={{ width: '6vmin', height: '6vmin', borderRadius: '50%', border: '1px solid var(--macroza-cyan)', display: 'grid', placeItems: 'center', color: 'var(--macroza-cyan)', fontSize: '2.2vmin' }}>7</span>
          <span className="arabic-display" style={{ fontSize: '3vmin' }}>قارن أداءك كل 7 أيام</span>
        </motion.div>
        <motion.p className="m-0" style={{ fontSize: '1.8vmin', marginTop: '1.1vmin', color: 'var(--macroza-cyan)' }} animate={phase === 2 ? { opacity: 1 } : { opacity: 0 }}>مقارنة تجريبية · 30 و25 كغ</motion.p>
      </div>
      <motion.div className="absolute" style={{ left: '46%', bottom: '10%', width: '10vmin', height: '10vmin', borderRadius: '2vmin', border: '1px solid var(--macroza-cyan)', transform: 'rotate(45deg)' }} animate={{ rotate: [45, 50, 45], scale: phase === 2 ? .72 : 1 }} transition={{ duration: 2.8, repeat: Infinity }} />
    </motion.section>
  );
}
