import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

export function Scene3() {
  const [scan, setScan] = useState(false);
  const [quantity, setQuantity] = useState(false);
  const [editable, setEditable] = useState(false);
  useSceneTimer([
    { time: 1050, callback: () => setScan(true) },
    { time: 2550, callback: () => setQuantity(true) },
    { time: 4000, callback: () => setEditable(true) },
  ]);
  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background:'#f2e9d8', color:'#182129' }}
      initial={{ opacity:0, clipPath:'inset(0 0 0 100%)' }}
      animate={{ opacity:1, clipPath:'inset(0 0 0 0%)' }}
      exit={{ opacity:0, scale:1.07, clipPath:'circle(15% at 50% 50%)' }}
      transition={{ duration:.55, ease:[.22,1,.36,1] }}
    >
      <div className="absolute" style={{ left:'7%', top:'18%', width:'35%', height:'71%' }}>
        <AppShot src="ai-estimate-screen.jpg" alt="تقدير الطعام في تطبيق ماكروز: تحليل تقديري لوجبة وصافي المغذيات" className="ai" />
        <motion.div className="absolute" style={{ left:'-3%', right:'-3%', height:'1.3vmin', background:'var(--macroza-cyan)', boxShadow:'0 0 3vmin rgba(88,209,221,.7)' }} initial={{ top:'6%', opacity:0 }} animate={scan?{ top:'87%', opacity:[0,1,1,0] }:{}} transition={{ duration:1.15, ease:'linear' }} />
      </div>
      <div className="absolute" style={{ right:'9%', top:'19%', width:'39%' }}>
        <motion.div className="micro-label" style={{ color:'#e75645', fontSize:'1.7vmin', marginBottom:'2.5vmin' }} initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:.2 }}>02 / تقدير بالصورة</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize:'8.2vmin', lineHeight:1.25 }} initial={{ opacity:0, scale:.9 }} animate={{ opacity:1, scale:1 }} transition={{ delay:.25, duration:.55 }}>صوّر أكلك<br />والباقي أسهل</motion.h2>
        <motion.div className="flex items-center gap-4" style={{ marginTop:'4vmin' }} initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ delay:1.8 }}>
          <span style={{ width:'9vmin', height:'9vmin', borderRadius:'50%', border:'1.15vmin solid var(--macroza-cyan)', borderRightColor:'transparent', display:'grid', placeItems:'center', fontFamily:'var(--font-mono)', fontSize:'2vmin' }}>AI</span>
          <span className="arabic-display" style={{ fontSize:'3.2vmin' }}>تقدير ذكي</span>
        </motion.div>
        <motion.div className="flex items-center gap-3" style={{ marginTop:'3.5vmin' }} initial={{ opacity:0 }} animate={quantity?{ opacity:1, x:[0,8,0], scale:[1,1.07,1] }: { opacity:0 }} transition={{ duration:.55 }}>
          <span style={{ width:'2vmin', height:'2vmin', background:'var(--macroza-coral)', borderRadius:'50%' }} />
          <span style={{ fontSize:'3.25vmin', fontWeight:700 }}>وعدّل الكمية</span>
        </motion.div>
        <motion.p className="m-0" style={{ fontSize:'2.25vmin', color:'#68767d', marginTop:'2vmin' }} initial={{ opacity:0 }} animate={editable?{ opacity:1 }:{ opacity:0 }} transition={{ duration:.3 }}>التقدير قابل للتعديل دائمًا</motion.p>
      </div>
      <motion.div className="absolute" style={{ width:'18vmin', height:'18vmin', left:'39%', top:'30%', border:'1px solid #f25343', borderRadius:'50%' }} animate={{ scale:[1,1.65], opacity:[.55,0] }} transition={{ duration:1.8, repeat:Infinity, delay:.2 }} />
    </motion.section>
  );
}
