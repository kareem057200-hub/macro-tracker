import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

const MEALS = ['الفطور', 'الغداء', 'العشاء'];

export function Scene2() {
  const [meal, setMeal] = useState(0);
  useSceneTimer([
    { time: 1500, callback: () => setMeal(1) },
    { time: 2700, callback: () => setMeal(2) },
  ]);
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background:'#172129', color:'var(--macroza-paper)' }}
      initial={{ opacity:0, scale:1.04, x:18 }}
      animate={{ opacity:1, scale:1, x:0 }}
      exit={{ opacity:0, scale:1.08, x:-16 }}
      transition={{ duration:.5, ease:[.22,1,.36,1] }}
    >
      <motion.div className="absolute" style={{ left:'-20vmin', top:'-35vmin', width:'75vmin', height:'75vmin', border:'1px solid rgba(88,209,221,.48)', borderRadius:'50%' }} animate={{ rotate:360 }} transition={{ duration:20, repeat:Infinity, ease:'linear' }} />
      <div className="absolute" style={{ left:'8%', top:'13%', width:'36%', height:'76%' }}>
        <AppShot src="meals-screen.jpg" alt="تفاصيل سجل الوجبات مع عناصر الوجبة والسعرات" className="meals" />
      </div>
      <div className="absolute" style={{ right:'9%', top:'18%', width:'37%' }}>
        <motion.div className="micro-label" style={{ fontSize:'1.7vmin', color:'var(--macroza-cyan)', marginBottom:'2.5vmin' }} initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:.2 }}>01 / سجل الوجبات</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize:'7.7vmin', lineHeight:1.3 }} initial={{ opacity:0, y:25 }} animate={{ opacity:1, y:0 }} transition={{ delay:.25, duration:.55 }}>كل وجبة<br />في مكانها</motion.h2>
        <div style={{ marginTop:'4vmin', display:'flex', flexDirection:'column', gap:'1.6vmin' }}>
          {MEALS.map((label,index) => (
            <motion.div key={label} className="flex items-center justify-between" style={{ padding:'1.25vmin 1.6vmin', borderBottom:'1px solid rgba(243,234,217,.18)', color:index===meal?'var(--macroza-paper)':'rgba(243,234,217,.48)' }} animate={{ x:index===meal?0:6, opacity:index===meal?1:.68 }} transition={{ duration:.35 }}>
              <span className="micro-label" style={{ fontSize:'1.45vmin' }}>0{index+1}</span><span style={{ fontSize:'3vmin', fontWeight:index===meal?700:500 }}>{label}</span><span style={{ color:index===meal?'var(--macroza-cyan)':'#748189', fontSize:'2vmin' }}>◦</span>
            </motion.div>
          ))}
        </div>
        <motion.p className="arabic-display m-0" style={{ fontSize:'3vmin', marginTop:'4vmin', color:'var(--macroza-cyan)' }} initial={{ opacity:0 }} animate={{ opacity:1 }} transition={{ delay:.8 }}>سعراتك، قدّامك</motion.p>
      </div>
      <motion.div className="absolute" style={{ left:'39%', top:'30%', width:'18vmin', height:'18vmin', borderRadius:'50%', border:'1.1vmin solid var(--macroza-coral)', borderRightColor:'transparent', borderBottomColor:'transparent' }} animate={{ rotate:360, scale:[.92,1.08,.92] }} transition={{ rotate:{duration:8,repeat:Infinity,ease:'linear'}, scale:{duration:3,repeat:Infinity} }} />
    </motion.section>
  );
}
