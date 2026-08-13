import { useMemo } from 'react';
import { motion } from 'framer-motion';

type Berry = {
  id: number;
  left: number; // 0..1
  size: number;
  delay: number;
  duration: number;
  emoji: string;
};

const POOL = ['🍓', '✨', '💖', '⭐'];

type Props = {
  count?: number;
};

export function FloatingBerries({ count = 14 }: Props) {
  const berries = useMemo<Berry[]>(() => {
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: Math.random(),
      size: 16 + Math.random() * 28,
      delay: Math.random() * 8,
      duration: 10 + Math.random() * 12,
      emoji: POOL[Math.floor(Math.random() * POOL.length)],
    }));
  }, [count]);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {berries.map((b) => (
        <motion.div
          key={b.id}
          className="absolute"
          style={{
            left: `${b.left * 100}%`,
            bottom: '-10vh',
            fontSize: `${b.size}px`,
            filter: 'drop-shadow(0 0 12px rgba(255,61,128,0.45))',
            opacity: 0.55,
          }}
          initial={{ y: 0 }}
          animate={{
            y: ['0vh', '-110vh'],
            x: [0, 30, -30, 0],
            rotate: [0, 20, -10, 0],
          }}
          transition={{
            duration: b.duration,
            delay: b.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          {b.emoji}
        </motion.div>
      ))}
    </div>
  );
}
