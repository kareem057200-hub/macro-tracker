import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

export function Scene7() {
  const [privacy, setPrivacy] = useState(false);
  useSceneTimer([{ time: 2700, callback: () => setPrivacy(true) }]);
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background: '#132b3a', color: 'var(--macroza-paper)' }}
      initial={{ opacity: 0, clipPath: 'circle(10% at 48% 48%)', scale: 1.03 }}
      animate={{ opacity: 1, clipPath: 'circle(150% at 48% 48%)', scale: 1 }}
      exit={{ opacity: 0, scale: 1.05, clipPath: 'inset(0 0 0 100%)' }}
      transition={{ duration: .55, ease: [.22, 1, .36, 1] }}
    >
      <motion.div className="absolute" style={{ left: '10%', top: '12%', width: '35%', height: '77%' }} animate={privacy ? { scale: 1, y: -4 } : { scale: .97, y: 0 }} transition={{ duration: .5 }}>
        <AppShot src="coach-consent-demo.png" alt="شاشة الموافقة التوضيحية لمستشار ماكروز الذكي" className="coach" />
      </motion.div>
      <div className="absolute" style={{ right: '9%', top: '22%', width: '41%' }}>
        <motion.div className="micro-label" style={{ fontSize: '1.9vmin', color: 'var(--macroza-cyan)', marginBottom: '2vmin' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>مساحة للأسئلة العامة</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize: '7.5vmin', lineHeight: 1.35 }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15 }}>مستشارك<br />الذكي</motion.h2>
        <motion.p className="m-0" style={{ fontSize: '2.8vmin', lineHeight: 1.7, marginTop: '2.1vmin', color: 'rgba(243,234,217,.78)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .5 }}>لأسئلة عامة عن الأكل والعادات الصحية.</motion.p>
        <motion.div style={{ height: '1px', width: '80%', background: 'rgba(88,209,221,.5)', marginTop: '3vmin', transformOrigin: 'right' }} animate={privacy ? { scaleX: 1 } : { scaleX: .15 }} transition={{ duration: .7 }} />
        <motion.p className="arabic-display m-0" style={{ fontSize: '3vmin', color: 'var(--macroza-cyan)', marginTop: '2vmin' }} animate={privacy ? { opacity: 1, y: 0 } : { opacity: .3, y: 8 }} transition={{ duration: .4 }}>لا تُرسل بياناتك قبل موافقتك</motion.p>
        <p className="m-0" style={{ fontSize: '1.8vmin', color: 'rgba(243,234,217,.55)', marginTop: '1.5vmin' }}>عرض توضيحي · شاشة الموافقة</p>
      </div>
      <motion.div className="absolute" style={{ width: '13vmin', height: '13vmin', right: '44%', bottom: '8%', borderRadius: '50%', border: '1px solid var(--macroza-cyan)' }} animate={{ scale: [1, 1.15, 1], opacity: [.55, 1, .55] }} transition={{ duration: 2, repeat: Infinity }} />
    </motion.section>
  );
}
