import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const EASE = [.22, 1, .36, 1] as const;

export function Scene6() {
  const [share, setShare] = useState(false);
  useSceneTimer([{ time: 2600, callback: () => setShare(true) }]);
  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background: '#f3ead9', color: '#182129' }}
      initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
      animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
      exit={{ opacity: 0, scale: 1.05, clipPath: 'circle(12% at 50% 50%)' }}
      transition={{ duration: .55, ease: EASE }}
    >
      <motion.div className="absolute" style={{ left: '8%', top: '13%', width: '27%', height: '74%' }} animate={share ? { opacity: .28, scale: .92, x: -10 } : { opacity: 1, scale: 1, x: 0 }} transition={{ duration: .5 }}>
        <AppShot src="recipes-demo.png" alt="عرض توضيحي لقائمة الوصفات المحفوظة" className="recipe" />
      </motion.div>
      <motion.div className="absolute" style={{ left: '32%', top: '14%', width: '27%', height: '73%', zIndex: 2 }} initial={{ opacity: 0, x: 18, rotate: 2 }} animate={share ? { opacity: 1, x: 0, rotate: 0 } : { opacity: 0, x: 18, rotate: 2 }} transition={{ duration: .55, ease: EASE }}>
        <AppShot src="recipes-share-demo.png" alt="واجهة مشاركة الوصفات بالرمز في وضع العرض التوضيحي" className="recipe" />
      </motion.div>
      <div className="absolute" style={{ right: '7%', top: '22%', width: '35%' }}>
        <motion.div className="micro-label" style={{ color: '#e65343', fontSize: '1.9vmin', marginBottom: '2.1vmin' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>من وجباتك إلى وصفاتك</motion.div>
        <motion.h2 key={share ? 'share' : 'save'} className="arabic-display m-0" style={{ fontSize: '7.4vmin', lineHeight: 1.34 }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }}>
          {share ? <>وصفاتك،<br />قابلة للمشاركة</> : <>وصفاتك،<br />محفوظة</>}
        </motion.h2>
        <motion.p className="arabic-display m-0" style={{ fontSize: '3vmin', marginTop: '2.4vmin', color: '#53636b' }} animate={share ? { opacity: 1, y: 0 } : { opacity: .75, y: 0 }} transition={{ duration: .4 }}>
          {share ? 'شارك الوصفة برمز؛ البحث والنسخ متاحان بدون حساب' : 'احفظ وجباتك كـوصفات وارجع لها'}
        </motion.p>
        <motion.div style={{ width: '19vmin', height: '.7vmin', marginTop: '3vmin', borderRadius: '99px', background: 'var(--macroza-coral)', transformOrigin: 'right' }} animate={share ? { scaleX: 1 } : { scaleX: .38 }} transition={{ duration: .5 }} />
      </div>
      <motion.div className="absolute" style={{ left: '52%', bottom: '9%', width: '11vmin', height: '11vmin', border: '1px solid var(--macroza-coral)', borderRadius: '50%' }} animate={{ scale: [1, 1.45], opacity: [.55, 0] }} transition={{ duration: 1.8, repeat: Infinity }} />
    </motion.section>
  );
}
