import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'framer-motion';

const ASSET_BASE = `${import.meta.env.BASE_URL}images/`;

export function Stage({
  children,
  paper = false,
  exitScale = 1.08,
  exitRotate = 1.4,
}: {
  children: ReactNode;
  paper?: boolean;
  exitScale?: number;
  exitRotate?: number;
}) {
  return (
    <motion.section
      className="film-scene"
      style={{ backgroundColor: paper ? 'var(--paper)' : 'var(--ink)', color: paper ? 'var(--ink)' : 'var(--paper)' }}
      initial={{ opacity: 0, scale: 0.98, clipPath: 'circle(46% at 50% 50%)' }}
      animate={{ opacity: 1, scale: 1, clipPath: 'circle(150% at 50% 50%)' }}
      exit={{ opacity: 0, scale: exitScale, rotate: exitRotate, clipPath: 'circle(0% at 50% 50%)' }}
      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0.9 }}
        animate={{ scaleX: 1, opacity: 0.6 }}
        transition={{ duration: 0.62, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        style={{
          position: 'absolute',
          left: '5.8%',
          right: '5.8%',
          top: '5.4%',
          height: '1px',
          background: 'currentColor',
          transformOrigin: 'left',
          opacity: 0.5,
          zIndex: 31,
        }}
      />
    </motion.section>
  );
}

export function AppScreen({
  src,
  alt,
  style,
  className = '',
}: {
  src: string;
  alt: string;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <div className={`screen-shell ${className}`} style={style}>
      <img src={`${ASSET_BASE}${src}`} alt={alt} draggable={false} />
    </div>
  );
}

export function DemoChip({ light = false }: { light?: boolean }) {
  return (
    <div
      className="demo-chip"
      style={{
        position: 'absolute',
        zIndex: 24,
        right: '6%',
        top: '6.65%',
        color: light ? 'var(--ink)' : 'var(--paper)',
        background: light ? 'rgba(247,236,210,.92)' : 'rgba(16,45,63,.88)',
      }}
    >
      Demo capture · synthetic data
    </div>
  );
}

export function DotOrbit({
  color = 'var(--cyan)',
  size = '26vmin',
  style,
}: {
  color?: string;
  size?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ rotate: -40, scale: 0.82 }}
      animate={{ rotate: 0, scale: [0.96, 1.04, 1] }}
      transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: 'absolute',
        width: size,
        height: size,
        border: `1px solid ${color}`,
        borderRadius: '50%',
        opacity: 0.62,
        boxShadow: `0 0 0 1.3vmin color-mix(in srgb, ${color} 10%, transparent)`,
        ...style,
      }}
    >
      <span style={{ position: 'absolute', width: '1.3vmin', height: '1.3vmin', left: '14%', top: '12%', background: color, borderRadius: '50%' }} />
    </motion.div>
  );
}

export function AccentLabel({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <motion.div
      className="eyebrow"
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.45, delay: 0.38 }}
      style={style}
    >
      {children}
    </motion.div>
  );
}
