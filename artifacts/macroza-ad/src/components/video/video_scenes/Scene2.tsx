import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

export function Scene2() {
  const [method, setMethod] = useState(0);
  const methods = ['اكتبها', 'صوّرها', 'سجّلها صوتيًا'];
  useSceneTimer([
    { time: 1250, callback: () => setMethod(1) },
    { time: 2550, callback: () => setMethod(2) },
  ]);
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background: '#132b3a', color: 'var(--macroza-paper)' }}
      initial={{ opacity: 0, scale: .985, x: 12 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 1.025, x: -8 }}
      transition={{ duration:.5, ease:[.22,1,.36,1] }}
    >
      <motion.div className="absolute" style={{ left: '-21vmin', top: '-33vmin', width: '82vmin', height: '82vmin', border: '1px solid rgba(88,209,221,.48)', borderRadius: '50%' }} animate={{ rotate: 360 }} transition={{ duration: 20, repeat: Infinity, ease: 'linear' }} />
      <div className="absolute" style={{ left: '8%', top: '12%', width: '35%', height: '77%' }}>
        <AppShot src="food-ai-entry.png" alt="عرض توضيحي لإضافة وجبة بالكتابة أو الصورة أو الصوت" className="ai" />
      </div>
      <div className="absolute" style={{ right: '8%', top: '18%', width: '45%' }}>
        <motion.div className="micro-label" style={{ fontSize: '1.8vmin', color: 'var(--macroza-cyan)', marginBottom: '2.2vmin' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .2 }}>تسجيل الوجبة</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize: '8.5vmin', lineHeight: 1.25 }} initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .25, duration: .55 }}>وجبتك،<br />بطريقتك</motion.h2>
        <div style={{ marginTop: '3.4vmin', display: 'flex', flexDirection: 'column', gap: '1.2vmin' }}>
          {methods.map((label, index) => (
            <motion.div key={label} className="flex items-center justify-between" style={{ padding: '1.1vmin 1.5vmin', borderBottom: '1px solid rgba(243,234,217,.18)', color: index === method ? 'var(--macroza-paper)' : 'rgba(243,234,217,.48)' }} animate={{ x: index === method ? 0 : 5, opacity: index === method ? 1 : .65 }} transition={{ duration: .3 }}>
              <span className="micro-label" style={{ fontSize: '1.45vmin', color: index === method ? 'var(--macroza-cyan)' : '#748189' }}>0{index + 1}</span><span style={{ fontSize: '3.3vmin', fontWeight: index === method ? 700 : 500 }}>{label}</span><span style={{ color: index === method ? 'var(--macroza-cyan)' : '#748189', fontSize: '2vmin' }}>◦</span>
            </motion.div>
          ))}
        </div>
        <motion.p className="arabic-display m-0" style={{ fontSize: '2.9vmin', marginTop: '3vmin', color: 'var(--macroza-cyan)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .8 }}>ثم تابع المغذّيات في يومك</motion.p>
      </div>
      <motion.div className="absolute" style={{ left: '38%', top: '31%', width: '17vmin', height: '17vmin', borderRadius: '50%', border: '1.1vmin solid var(--macroza-coral)', borderRightColor: 'transparent', borderBottomColor: 'transparent' }} animate={{ rotate: 360, scale: [.92, 1.08, .92] }} transition={{ rotate: { duration: 8, repeat: Infinity, ease: 'linear' }, scale: { duration: 3, repeat: Infinity } }} />
    </motion.section>
  );
}
