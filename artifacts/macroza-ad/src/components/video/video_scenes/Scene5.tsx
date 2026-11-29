import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';
import { useState } from 'react';
import { AppShot } from '../AppShot';

export function Scene5() {
  const [focus, setFocus] = useState(0);
  const [complete, setComplete] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  useSceneTimer([
    { time: 1350, callback: () => setFocus(1) },
    { time: 2450, callback: () => setFocus(2) },
    { time: 3400, callback: () => setShowSummary(true) },
    { time: 4700, callback: () => setComplete(true) },
  ]);
  const cues = ['التكرارات', 'الوزن', 'الراحة'];
  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background:'#f3ead9', color:'#182129', perspective:1000 }}
      initial={{ opacity:0, rotateX:6, scale:1.04 }}
      animate={{ opacity:1, rotateX:0, scale:1 }}
      exit={{ opacity:0, scale:1.08, rotateX:-8 }}
      transition={{ duration:.5, ease:[.22,1,.36,1] }}
    >
      <div className="absolute" style={{ left:'7%', top:'15%', width:'32%', height:'77%', transform:'rotate(-3deg)', transformOrigin:'bottom center' }}>
        <AppShot src="workout-screen.jpg" alt="واجهة تسجيل مجموعات التمرين مع تكرارات وأوزان ووقت راحة" className="workout" />
      </div>
      <div className="absolute" style={{ left:'43%', top:'16%', width:'49%' }}>
        <motion.div className="micro-label" style={{ color:'#e65343', fontSize:'1.7vmin', marginBottom:'2.5vmin' }} initial={{ opacity:0 }} animate={{ opacity:1 }}>04 / تمرينك، مجموعةً مجموعة</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize:'7.3vmin', lineHeight:1.33 }} initial={{ opacity:0, y:18 }} animate={{ opacity:1, y:0 }} transition={{ delay:.15, duration:.5 }}>تتبّع تمرينك</motion.h2>
        <div style={{ display:'flex', gap:'1.5vmin', marginTop:'4vmin' }}>
          {cues.map((cue,index) => (
            <motion.div key={cue} className="flex flex-col justify-center" style={{ flex:1, padding:'1.6vmin 1vmin', borderBottom:index===focus?'.7vmin solid var(--macroza-coral)':'.7vmin solid rgba(24,33,41,.18)', background:index===focus?'rgba(242,83,67,.09)':'rgba(24,33,41,.035)' }} animate={{ y:index===focus?-7:0, opacity:index===focus?1:.62 }} transition={{ duration:.3 }}>
              <span className="micro-label" style={{ fontSize:'1.2vmin', color:'#77838a' }}>{cue}</span>
              <strong style={{ fontFamily:'var(--font-mono)', fontSize:'3vmin', marginTop:'.9vmin' }}>{['10','32','1.5'][index]}<small style={{ fontSize:'1.2vmin', marginInlineStart:'.4vmin' }}>{['rep','kg','min'][index]}</small></strong>
            </motion.div>
          ))}
        </div>
        <motion.div className="flex items-center gap-4" style={{ marginTop:'4vmin' }}>
          <motion.div style={{ width:'11vmin', height:'11vmin', borderRadius:'50%', display:'grid', placeItems:'center', background:'conic-gradient(var(--macroza-cyan) 0 71%, rgba(24,33,41,.12) 71% 100%)', padding:'.7vmin' }} animate={complete?{ scale:1.18, rotate:360 }: { rotate:[0,20,0] }} transition={{ duration:1.3 }}>
            <span className="micro-label" style={{ width:'100%', height:'100%', borderRadius:'50%', display:'grid', placeItems:'center', background:'var(--macroza-paper)', fontSize:'1.6vmin' }}>راحة</span>
          </motion.div>
          <motion.div initial={{ opacity:0, y:12 }} animate={showSummary?{ opacity:1, y:0 }:{ opacity:0, y:12 }} transition={{ duration:.4 }}>
            <p className="arabic-display m-0" style={{ fontSize:'3vmin' }}>مجموعة بعد مجموعة</p>
            <p className="m-0" style={{ fontSize:'2vmin', color:'#6f7b82', marginTop:'.8vmin' }}>كل شيء محسوب</p>
          </motion.div>
        </motion.div>
      </div>
      <motion.div className="absolute micro-label" style={{ right:'7%', bottom:'7%', fontSize:'1.4vmin', color:'#69777d' }} animate={complete?{ opacity:0, scale:.7 }:{ opacity:1 }}>SETS  /  REPS  /  REST</motion.div>
    </motion.section>
  );
}
