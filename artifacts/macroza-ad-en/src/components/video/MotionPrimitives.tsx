import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'framer-motion';

const IMAGE_BASE = `${import.meta.env.BASE_URL}images/`;

export function MotionStage({
  children,
  paper = false,
  exitRotate = 1.2,
}: {
  children: ReactNode;
  paper?: boolean;
  exitRotate?: number;
}) {
  return (
    <motion.section
      className="film-scene"
      style={{
        color: paper ? 'var(--ink)' : 'var(--paper)',
        background: paper ? 'var(--paper)' : 'var(--deep)',
      }}
      initial={{ opacity: 0, scale: 0.985, clipPath: 'circle(57% at 50% 50%)' }}
      animate={{ opacity: 1, scale: 1, clipPath: 'circle(150% at 50% 50%)' }}
      exit={{ opacity: 0, scale: 1.07, rotate: exitRotate, clipPath: 'circle(0% at 50% 50%)' }}
      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1, opacity: 0.48 }}
        transition={{ duration: 0.52, delay: 0.14 }}
        style={{
          position: 'absolute',
          left: '5.8%',
          right: '5.8%',
          top: '5.3%',
          height: '1px',
          background: 'currentColor',
          transformOrigin: 'left',
          zIndex: 30,
        }}
      />
    </motion.section>
  );
}

export function MotionCapture({
  src,
  alt,
  style,
}: {
  src: string;
  alt: string;
  style?: CSSProperties;
}) {
  return (
    <div className="screen-shell" style={style}>
      <img src={`${IMAGE_BASE}${src}`} alt={alt} draggable={false} />
    </div>
  );
}

export function MotionDemoTag({ style }: { style?: CSSProperties }) {
  return (
    <div
      style={{
        position: 'absolute',
        zIndex: 25,
        left: '6%',
        top: '7%',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.9vmin',
        padding: '0.9vmin 1.35vmin',
        border: '1px solid rgba(73,196,216,.45)',
        borderRadius: '99px',
        background: 'rgba(16,45,63,.9)',
        color: 'var(--paper)',
        font: '700 1.35vmin/1.1 var(--font-display)',
        letterSpacing: '.09em',
        ...style,
      }}
    >
      <span style={{ width: '0.65vmin', height: '0.65vmin', borderRadius: '50%', background: 'var(--cyan)' }} />
      DEMO CAPTURE · SYNTHETIC DATA
    </div>
  );
}

export function Orbit({
  color = 'var(--cyan)',
  size = '40vmin',
  style,
}: {
  color?: string;
  size?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ scale: 0.86, rotate: -22, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 0.8 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: 'absolute',
        width: size,
        height: size,
        border: `1px solid ${color}`,
        borderRadius: '50%',
        ...style,
      }}
    >
      <span style={{ position: 'absolute', width: '1.2vmin', height: '1.2vmin', left: '12%', top: '9%', borderRadius: '50%', background: color }} />
    </motion.div>
  );
}

export function MotionMark({ size = '20vmin', style }: { size?: string; style?: CSSProperties }) {
  return (
    <img
      src={`${IMAGE_BASE}macroza-icon.png`}
      alt="Official Macroza app icon"
      draggable={false}
      style={{ width: size, height: size, objectFit: 'cover', borderRadius: '4vmin', ...style }}
    />
  );
}

export function MotionTitle({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, letterSpacing: '0.04em' }}
      animate={{ opacity: 1, y: 0, letterSpacing: '-0.055em' }}
      transition={{ duration: 0.52, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{
        color: 'inherit',
        font: '700 8.2vmin/.95 var(--font-display)',
        ...style,
      }}
    >
      {children}
    </motion.div>
  );
}
