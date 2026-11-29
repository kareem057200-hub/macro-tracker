import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';

const ASSET = `${import.meta.env.BASE_URL}images/macroza-icon.png`;

export function Scene6() {
  const [settled, setSettled] = useState(false);
  const [line, setLine] = useState(0);
  const [loopBack, setLoopBack] = useState(false);
  useSceneTimer([
    { time: 2000, callback: () => setLine(1) },
    { time: 3100, callback: () => setSettled(true) },
    { time: 4250, callback: () => setLine(2) },
    { time: 5500, callback: () => setLoopBack(true) },
  ]);
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background:'#f3ead9', color:'#182129' }}
      initial={{ opacity:0, clipPath:'circle(12% at 50% 48%)', scale:1.03 }}
      animate={{ opacity:1, clipPath:'circle(150% at 50% 48%)', scale:1 }}
      exit={{ opacity:0, scale:1.06 }}
      transition={{ duration:.6, ease:[.22,1,.36,1] }}
    >
      <motion.div className="absolute" style={{ width:'90vmin', height:'90vmin', left:'calc(50% - 45vmin)', top:'calc(50% - 45vmin)', borderRadius:'50%', border:'1px solid rgba(24,33,41,.13)' }} animate={{ rotate:-360 }} transition={{ duration:32, ease:'linear', repeat:Infinity }} />
      <motion.div className="absolute" style={{ width:'61vmin', height:'61vmin', left:'calc(50% - 30.5vmin)', top:'calc(50% - 30.5vmin)', borderRadius:'50%', border:'.7vmin solid rgba(242,83,67,.24)', borderTopColor:'var(--macroza-coral)', borderRightColor:'var(--macroza-coral)' }} animate={{ rotate:360 }} transition={{ duration:9, ease:'linear', repeat:Infinity }} />
      <motion.div className="absolute" style={{ width:'10vmin', height:'10vmin', left:'calc(74% - 5vmin)', top:'calc(36% - 5vmin)', borderRadius:'50%', background:'var(--macroza-coral)', zIndex:4 }} initial={{ scale:0 }} animate={loopBack?{ scale:18 }:{ scale:0 }} transition={{ duration:.48, ease:[.22,1,.36,1] }} />
      <div className="absolute" style={{ left:'13%', top:'21%', width:'20%', height:'58%', borderRadius:'1.5vmin', overflow:'hidden', boxShadow:'0 2vmin 4vmin rgba(24,33,41,.15)' }}>
        <img src={`${import.meta.env.BASE_URL}images/meals-screen.jpg`} alt="سجل وجبات ماكروز" style={{ width:'100%', height:'100%', objectFit:'cover', objectPosition:'50% 48%' }} />
      </div>
      <div className="absolute" style={{ right:'13%', top:'21%', width:'20%', height:'58%', borderRadius:'1.5vmin', overflow:'hidden', boxShadow:'0 2vmin 4vmin rgba(24,33,41,.15)' }}>
        <img src={`${import.meta.env.BASE_URL}images/workout-screen.jpg`} alt="تتبع مجموعات التمرين في ماكروز" style={{ width:'100%', height:'100%', objectFit:'cover', objectPosition:'50% 42%' }} />
      </div>
      <div className="absolute flex flex-col items-center text-center" style={{ left:'50%', top:'50%', transform:'translate(-50%,-50%)' }}>
        <motion.div style={{ width:'23vmin', height:'23vmin', borderRadius:'5vmin', overflow:'hidden', boxShadow:'0 1.8vmin 5vmin rgba(24,33,41,.2)' }} initial={{ opacity:0, scale:.7, rotate:-12 }} animate={settled?{ opacity:1, scale:1, rotate:0 }: { opacity:1, scale:1, rotate:0 }} transition={{ duration:.8, ease:'backOut' }}>
          <img src={ASSET} alt="أيقونة ماكروز الأصلية" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
        </motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize:'7vmin', marginTop:'1.4vmin', lineHeight:1.15 }} initial={{ opacity:0, y:18 }} animate={{ opacity:1, y:0 }} transition={{ delay:.22, duration:.5 }}>ماكروز</motion.h2>
        <motion.p key={line} className="m-0" style={{ fontSize:'2.5vmin', color:'#66757c', marginTop:'1.4vmin', whiteSpace:'nowrap' }} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ duration:.35 }}>{line===0?'أكلك. تمرينك. يومك.':line===1?'كلّه في ماكروز':'تابع يومك بطريقتك'}</motion.p>
      </div>
      <motion.div className="micro-label" style={{ position:'absolute', left:'50%', bottom:'8%', transform:'translateX(-50%)', fontSize:'1.35vmin', color:'#728087' }} animate={settled?{ opacity:1, y:0 }:{ opacity:.65, y:4 }} transition={{ duration:.5 }}>سجّل • تابع • تمرّن</motion.div>
      <motion.div className="absolute" style={{ width:'3vmin', height:'3vmin', left:'50%', top:'15%', borderRadius:'50%', background:'var(--macroza-coral)', transform:'translateX(-50%)' }} animate={{ scale:[1,1.2,1], opacity:[.75,1,.75] }} transition={{ duration:1.2, repeat:Infinity }} />
    </motion.section>
  );
}
