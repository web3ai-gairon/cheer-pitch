import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type Props = {
  value: number;
  /** Optional subtitle below the number */
  label?: string;
  /** scale of the number; default 'lg' */
  size?: 'md' | 'lg' | 'xl';
};

const SIZES = {
  md: 'text-7xl md:text-8xl',
  lg: 'text-8xl md:text-9xl',
  xl: 'text-[8rem] md:text-[16rem]',
} as const;

export function TapCounter({ value, label, size = 'lg' }: Props) {
  const [displayed, setDisplayed] = useState(value);
  const targetRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    targetRef.current = value;
    if (rafRef.current != null) return;
    const step = () => {
      setDisplayed((d) => {
        const diff = targetRef.current - d;
        if (Math.abs(diff) < 1) {
          rafRef.current = null;
          return targetRef.current;
        }
        const next = d + Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * 0.18));
        rafRef.current = requestAnimationFrame(step);
        return next;
      });
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [value]);

  return (
    <div className="flex flex-col items-center select-none">
      <motion.div
        key={Math.floor(displayed / 50)}
        initial={{ scale: 1 }}
        animate={{ scale: [1, 1.04, 1] }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className={`${SIZES[size]} gacha-number`}
      >
        {displayed.toLocaleString()}
      </motion.div>
      {label && (
        <AnimatePresence>
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 gacha-label text-xs md:text-sm"
          >
            {label}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
