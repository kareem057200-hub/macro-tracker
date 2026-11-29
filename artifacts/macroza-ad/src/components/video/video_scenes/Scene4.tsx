import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const CARDS = [
  { title:'كوسة نيئة بالقشر', type:'وجبة محفوظة', color:'#58d1dd' },
  { title:'بيض كامل مسلوق', type:'مفضّلتك', color:'#f25343' },
  { title:'رقائق الشوفان', type:'وصفة سريعة', color:'#95c93d' },
];

export function Scene4() {
  const [heart, setHeart] = useState(false);
  const [fold, setFold] = useState(false);
  useSceneTimer([
    { time: 350, callback: () => setHeart(true) },
    { time: 3250, callback: () => setFold(true) },
  ]);
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background:'#1d2931', color:'#f3ead9' }}
      initial={{ opacity:0, rotateY:-8, scale:.96 }}
      animate={{ opacity:1, rotateY:0, scale:1 }}
      exit={{ opacity:0, rotateY:9, scale:.92 }}
      transition={{ duration:.5, ease:[.22,1,.36,1] }}
    >
      <div className="absolute" style={{ left:'5%', top:'18%', width:'30%', height:'69%', opacity:.78 }}>
        <AppShot src="favorites-screen.jpg" alt="سجل الوجبات مع زر حفظ المفضّلة في ماكروز" className="favorites" />
      </div>
      <div className="absolute" style={{ left:'39%', top:'30%', fontSize:'9vmin', color:'var(--macroza-coral)' }}>
        <motion.span animate={heart?{ scale:[.7,1.25,1], rotate:[-12,8,0] }: {}} transition={{ duration:.65, ease:'backOut' }}>♥</motion.span>
      </div>
      <div className="absolute" style={{ right:'8%', top:'17%', width:'49%' }}>
        <motion.div className="micro-label" style={{ color:'var(--macroza-cyan)', fontSize:'1.7vmin', marginBottom:'2vmin' }} initial={{ opacity:0 }} animate={{ opacity:1 }}>03 / المفضّلة والوصفات</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize:'7.2vmin', lineHeight:1.35 }} initial={{ opacity:0, y:18 }} animate={{ opacity:1, y:0 }} transition={{ delay:.15, duration:.5 }}>اللي تحبه…<br />يرجع أسرع</motion.h2>
        <div style={{ marginTop:'2.2vmin', display:'flex', gap:'1.3vmin', alignItems:'stretch' }}>
          {CARDS.map((card,index) => (
            <motion.div key={card.title} className="flex flex-col justify-between" style={{ flex:1, minHeight:'18vmin', padding:'1.4vmin', borderTop:`.55vmin solid ${card.color}`, background:'rgba(255,255,255,.07)', borderRadius:'0 0 1.5vmin 1.5vmin' }} initial={{ opacity:0, y:22, rotate:index===1?0:3 }} animate={fold?{ opacity:0, y:18, scaleX:.6 }:{ opacity:1, y:0, rotate:0 }} transition={{ delay:.3+index*.16, duration:.45 }}>
              <span className="micro-label" style={{ fontSize:'1.15vmin', color:card.color }}>{card.type}</span>
              <span className="arabic-display" style={{ fontSize:'2.2vmin', lineHeight:1.4 }}>{card.title}</span>
              <span style={{ alignSelf:'flex-end', fontFamily:'var(--font-mono)', color:card.color, fontSize:'1.5vmin' }}>♡  محفوظ</span>
            </motion.div>
          ))}
        </div>
        <motion.p className="m-0" style={{ fontSize:'2.2vmin', marginTop:'2.6vmin', color:'rgba(243,234,217,.75)' }} initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:.85 }}>وجبات ووصفات ترجع لها وقت ما تحتاج</motion.p>
      </div>
      <motion.div className="absolute" style={{ left:'41%', top:'36%', width:'14vmin', height:'14vmin', borderRadius:'2vmin', border:'1px solid var(--macroza-cyan)', transform:'rotate(45deg)' }} animate={fold?{ rotate:[45,0], scale:[1,.15] }: { rotate:[45,48,45] }} transition={{ duration:.7 }} />
    </motion.section>
  );
}
