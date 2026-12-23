'use client';
/**
 * Framer Motion building blocks used across the app:
 *  - <Reveal>: fades/slides content in when it scrolls into view (with an optional delay for staggering)
 *  - <Stagger>/<StaggerItem>: a list whose children arrive one after another
 *  - <Lift>: a card that rises a little under the pointer
 *  - <Float>: a gentle loop for the hero's floating cards
 *  - <CountUp>: a number that counts to its new value
 * Everything respects the visitor's "reduce motion" setting.
 */
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({ children, delay = 0, y = 18, className = '' }: { children: React.ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({ children, className = '', gap = 0.06 }: { children: React.ReactNode; className?: string; gap?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.ul
      className={className}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </motion.ul>
  );
}

export function StaggerItem({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.li className={className} variants={{ hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } } }}>
      {children}
    </motion.li>
  );
}

export function Lift({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className} whileHover={{ y: -6 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }}>
      {children}
    </motion.div>
  );
}

export function Float({ children, className = '', delay = 0, distance = 10 }: { children: React.ReactNode; className?: string; delay?: number; distance?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24, scale: 0.96 }}
      animate={reduce ? undefined : { opacity: 1, y: [0, -distance, 0], scale: 1 }}
      transition={{ opacity: { duration: 0.6, delay }, scale: { duration: 0.6, delay }, y: { duration: 5, delay: delay + 0.6, repeat: Infinity, ease: 'easeInOut' } }}
    >
      {children}
    </motion.div>
  );
}

export function CountUp({ value, className = '' }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(from.current, value, { duration: 0.9, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) });
    from.current = value;
    return () => controls.stop();
  }, [value, inView]);
  return <span ref={ref} className={className}>{shown}</span>;
}
