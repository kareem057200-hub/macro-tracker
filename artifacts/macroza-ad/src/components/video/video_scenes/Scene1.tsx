import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const COPY = ['وش أكلت؟', 'سجّلها.', 'وتابع يومك.'];

export function Scene1() {
  const [beat, setBeat] = useState(0);
  const [brandVisible, setBrandVisible] = useState(false);
  useSceneTimer([
    { time: 1150, callback: () => setBeat(1) },
    { time: 2300, callback: () => setBeat(2) },
    { time: 3100, callback: () => setBrandVisible(true) },
  ]);
  return (
    <motion.section
      className="film-stage film-grain absolute inset-0 overflow-hidden"
      style={{ background: 'var(--macroza-paper)', color: 'var(--macroza-ink)' }}
      initial={{ opacity: 0, clipPath: 'circle(0% at 74% 36%)' }}
      animate={{ opacity: 1, clipPath: 'circle(150% at 74% 36%)' }}
      exit={{ opacity: 0, scale: 1.08, clipPath: 'circle(18% at 72% 55%)' }}
      transition={{ duration: .58, ease: [0.22, 1, .36, 1] }}
    >
      <div className="absolute" style={{ width:'82vmin', height:'82vmin', right:'-16vmin', top:'-9vmin', borderRadius:'50%', background:'var(--macroza-coral)' }} />
      <motion.div className="absolute" style={{ width:'60vmin', height:'60vmin', right:'-3vmin', top:'3vmin', borderRadius:'50%', border:'1px solid rgba(255,255,255,.38)' }} animate={{ rotate: 360 }} transition={{ duration: 24, ease:'linear', repeat:Infinity }} />
      <div className="absolute" style={{ right:'8%', top:'20%', width:'30%', height:'70%' }}>
        <AppShot src="meals-screen.jpg" alt="واجهة سجل الوجبات في تطبيق ماكروز" className="meals" />
      </div>
      <div className="absolute flex flex-col items-start" style={{ left:'8%', top:'25%', width:'43%' }}>
        <motion.p className="micro-label m-0" style={{ fontSize:'1.6vmin', color:'#65747b' }} initial={{ opacity:0, x:-20 }} animate={{ opacity:1, x:0 }} transition={{ delay:.2, duration:.45 }}>MACROZA · يومك بين يديك</motion.p>
        <motion.h1 key={beat} className="arabic-display m-0" style={{ fontSize:'12vmin', lineHeight:1.15, marginTop:'1.2vmin', maxWidth:'100%' }} initial={{ opacity:0, y:24, scale:.94 }} animate={{ opacity:1, y:0, scale:1 }} transition={{ duration:.4, ease:[.2,.8,.2,1] }}>{COPY[beat]}</motion.h1>
        <motion.div className="mt-5 flex items-center gap-3" initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:.45 }}>
          <span style={{ width:'5.5vmin', height:'5.5vmin', borderRadius:'50%', display:'grid', placeItems:'center', background:'var(--macroza-cyan)', color:'#15232b', fontSize:'2.6vmin' }}>↗</span>
          <span style={{ fontSize:'2.2vmin', fontWeight:600 }}>أكلك وتمرينك… في مكان واحد</span>
        </motion.div>
        <motion.div className="micro-label" style={{ marginTop:'7vmin', fontSize:'2.1vmin', color:'var(--macroza-coral)', fontWeight:500 }} initial={{ opacity:0, y:12 }} animate={brandVisible?{ opacity:1, y:0 }: { opacity:0, y:12 }}>ماكروز</motion.div>
      </div>
      <motion.div className="absolute" style={{ width:'12vmin', height:'12vmin', left:'46%', bottom:'9%', borderRadius:'50%', border:'2px solid var(--macroza-cyan)' }} animate={{ scale:[1,1.18,1], opacity:[.6,1,.6] }} transition={{ duration:1.3, repeat:Infinity }} />
    </motion.section>
  );
}
