import { motion } from 'framer-motion';
import { VideoPausedContext, useSceneTimer } from '@/lib/video';
import { useContext, useEffect, useRef, useState } from 'react';
import { AppShot } from '../AppShot';

const PUSH_UP_VIDEO = `${import.meta.env.BASE_URL}videos/push-up-tutorial.webm`;
const PUSH_UP_POSTER = `${import.meta.env.BASE_URL}videos/push-up-poster.jpg`;

export function Scene5() {
  const [focus, setFocus] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [leave, setLeave] = useState(false);
  const tutorialRef = useRef<HTMLVideoElement | null>(null);
  const paused = useContext(VideoPausedContext);

  useEffect(() => {
    const video = tutorialRef.current as unknown as {
      currentTime: number;
      pause: () => void;
      play: () => Promise<void>;
    } | null;
    if (!video) return;
    if (paused || video.currentTime >= 5.5) {
      video.pause();
      return;
    }
    video.play().catch(() => {});
  }, [paused]);

  useSceneTimer([
    { time: 950, callback: () => setFocus(1) },
    { time: 1850, callback: () => setFocus(2) },
    { time: 3100, callback: () => setShowSummary(true) },
    { time: 4900, callback: () => setLeave(true) },
    {
      time: 5500,
      callback: () => {
        const video = tutorialRef.current as unknown as { pause: () => void } | null;
        video?.pause();
      },
    },
  ]);
  const cues = ['التكرارات', 'الوزن', 'الراحة'];

  return (
    <motion.section
      className="film-stage absolute inset-0 overflow-hidden"
      style={{ background: '#f3ead9', color: '#182129' }}
      initial={{ opacity: 0, scale: .985, x: 12 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 1.025, x: -8 }}
      transition={{ duration: .5, ease: [.22, 1, .36, 1] }}
    >
      <motion.div className="absolute" style={{ left: '7%', top: '12%', width: '30%', height: '80%', transformOrigin: 'bottom center' }} animate={leave ? { x: -30, rotate: -5, scale: .96 } : { x: 0, rotate: -2, scale: 1 }} transition={{ duration: .55 }}>
        <AppShot src="workout-session-rest.png" alt="عرض توضيحي لجلسة تمرين تعرض المجموعات والتكرارات والوزن ووقت الراحة" className="workout" />
      </motion.div>
      <div className="absolute" style={{ left: '48%', top: '14%', width: '45%' }}>
        <motion.div className="micro-label" style={{ color: '#e65343', fontSize: '1.8vmin', marginBottom: '2vmin' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>جلسة تمرينك</motion.div>
        <motion.h2 className="arabic-display m-0" style={{ fontSize: '7.4vmin', lineHeight: 1.33 }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15, duration: .5 }}>كل تمرين،<br />بتفاصيله</motion.h2>
        <div style={{ display: 'flex', gap: '1.3vmin', marginTop: '3.2vmin' }}>
          {cues.map((cue, index) => (
            <motion.div key={cue} className="flex flex-col justify-center" style={{ flex: 1, padding: '1.4vmin .9vmin', borderBottom: index === focus ? '.7vmin solid var(--macroza-coral)' : '.7vmin solid rgba(24,33,41,.18)', background: index === focus ? 'rgba(242,83,67,.09)' : 'rgba(24,33,41,.035)' }} animate={{ y: index === focus ? -7 : 0, opacity: index === focus ? 1 : .62 }} transition={{ duration: .3 }}>
              <span className="micro-label" style={{ fontSize: '1.35vmin', color: '#77838a' }}>{cue}</span>
              <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '2.8vmin', marginTop: '.9vmin' }}>{['12', '20', '01:30'][index]}<small style={{ fontSize: '1.2vmin', marginInlineStart: '.4vmin' }}>{['تكرار', 'كغ', 'دقيقة'][index]}</small></strong>
            </motion.div>
          ))}
        </div>
        <motion.div className="flex items-center gap-4" style={{ marginTop: '3.5vmin' }}>
          <motion.div style={{ width: '11vmin', height: '11vmin', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'conic-gradient(var(--macroza-cyan) 0 71%, rgba(24,33,41,.12) 71% 100%)', padding: '.7vmin' }} animate={leave ? { scale: 1.12, rotate: 360 } : { rotate: [0, 20, 0] }} transition={{ duration: 1.3 }}>
            <span className="micro-label" style={{ width: '100%', height: '100%', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--macroza-paper)', fontSize: '1.6vmin' }}>راحة</span>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={showSummary ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }} transition={{ duration: .4 }}>
            <p className="arabic-display m-0" style={{ fontSize: '3vmin' }}>مجموعة بعد مجموعة</p>
            <p className="m-0" style={{ fontSize: '2.1vmin', color: '#6f7b82', marginTop: '.8vmin' }}>سجّل التفاصيل وخذ وقت راحتك</p>
          </motion.div>
        </motion.div>
      </div>
      <motion.div className="absolute arabic-display" style={{ right: '7%', bottom: '7%', fontSize: '1.75vmin', color: '#69777d' }} animate={leave ? { opacity: 0, scale: .7 } : { opacity: 1 }}>المجموعات · التكرارات · الأوزان · الراحة</motion.div>
      <motion.aside
        className="absolute"
        style={{ right: '7%', bottom: '10%', width: '25%', zIndex: 4 }}
        initial={{ opacity: 0, y: 14, scale: .97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: .45, duration: .5, ease: [.22, 1, .36, 1] }}
        aria-label="مقتطف تعليمي صامت: رسم حركي مبسط وليس تصوير مدرب"
      >
        <div
          className="arabic-display"
          style={{
            display: 'inline-block',
            marginBottom: '.8vmin',
            padding: '.55vmin 1vmin',
            borderRadius: '99px',
            color: 'var(--macroza-paper)',
            background: '#183242',
            fontSize: '1.65vmin',
            lineHeight: 1.45,
          }}
        >
          رسم حركي مبسّط · ليس تصوير مدرّب
        </div>
        <div
          style={{
            width: '100%',
            aspectRatio: '16 / 9',
            overflow: 'hidden',
            border: '.4vmin solid rgba(24,33,41,.86)',
            borderRadius: '2.4vmin',
            background: 'var(--macroza-paper)',
            boxShadow: '0 1.4vmin 4vmin rgba(24,33,41,.2)',
          }}
        >
          <video
            ref={tutorialRef}
            src={PUSH_UP_VIDEO}
            poster={PUSH_UP_POSTER}
            muted
            autoPlay
            playsInline
            preload="auto"
            aria-label="رسم حركي مبسّط لحركة تمرين الضغط"
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: 'scale(1.8)',
              transformOrigin: '47% 90%',
            }}
          />
        </div>
      </motion.aside>
    </motion.section>
  );
}
