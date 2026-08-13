import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import { tapHaptic } from '../lib/haptics';

type Spark = {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  emoji: string;
};

type Ripple = {
  id: number;
  x: number;
  y: number;
};

type Props = {
  onTap: (delta: number) => void;
  /** Disable input (e.g. session not live) */
  disabled?: boolean;
};

let _id = 0;

const SPARK_EMOJIS = ['✨', '💖', '⭐', '🌟', '🍓'];

export function TapButton({ onTap, disabled }: Props) {
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const pressedRef = useRef(false);
  const lastTapRef = useRef(0);
  const batchRef = useRef(0);
  const flushTimer = useRef<number | null>(null);

  // Spring-driven scale for the squish on tap
  const scaleMV = useMotionValue(1);
  const scaleSpring = useSpring(scaleMV, { stiffness: 700, damping: 22, mass: 0.6 });

  const scheduleFlush = useCallback(() => {
    if (flushTimer.current != null) return;
    flushTimer.current = window.setTimeout(() => {
      flushTimer.current = null;
      const d = batchRef.current;
      batchRef.current = 0;
      if (d > 0) onTap(d);
    }, 80);
  }, [onTap]);

  const fire = useCallback(
    (clientX: number, clientY: number, btnRect: DOMRect) => {
      if (disabled) return;
      const now = performance.now();
      if (now - lastTapRef.current < 33) return; // 30 taps/sec cap
      lastTapRef.current = now;

      batchRef.current += 1;
      scheduleFlush();
      tapHaptic();

      // Spring squish: drop to 0.88 instantly, spring pulls back to 1
      scaleMV.set(0.88);
      window.setTimeout(() => scaleMV.set(1), 70);

      const x = clientX - btnRect.left;
      const y = clientY - btnRect.top;

      // 5 sparks in a radial burst — increment id per spark to avoid collisions
      const newSparks: Spark[] = [];
      const count = 5;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const speed = 70 + Math.random() * 90;
        newSparks.push({
          id: ++_id,
          x,
          y,
          dx: Math.cos(angle) * speed,
          dy: Math.sin(angle) * speed - 20,
          rot: (Math.random() - 0.5) * 90,
          emoji: SPARK_EMOJIS[Math.floor(Math.random() * SPARK_EMOJIS.length)],
        });
      }
      setSparks((prev) => [...prev.slice(-25), ...newSparks]);
      window.setTimeout(() => {
        setSparks((prev) => prev.filter((s) => !newSparks.find((n) => n.id === s.id)));
      }, 750);

      // Ripple ring
      const rid = ++_id;
      setRipples((prev) => [...prev, { id: rid, x, y }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== rid));
      }, 550);
    },
    [disabled, scaleMV, scheduleFlush]
  );

  useEffect(() => {
    return () => {
      if (flushTimer.current != null) clearTimeout(flushTimer.current);
    };
  }, []);

  return (
    <div className="relative flex items-center justify-center w-full">
      {/* Outer pulsing glow */}
      <motion.div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: 'min(96vw, 520px)',
          height: 'min(96vw, 520px)',
          background:
            'radial-gradient(circle, rgba(255,80,130,0.55) 0%, rgba(255,180,80,0.22) 32%, rgba(255,80,130,0) 70%)',
        }}
        animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.button
        onPointerDown={(e) => {
          (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
          pressedRef.current = true;
          const rect = e.currentTarget.getBoundingClientRect();
          fire(e.clientX, e.clientY, rect);
        }}
        onPointerMove={(e) => {
          if (!pressedRef.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (Math.hypot(e.movementX, e.movementY) > 22) {
            fire(e.clientX, e.clientY, rect);
          }
        }}
        onPointerUp={() => {
          pressedRef.current = false;
        }}
        onPointerCancel={() => {
          pressedRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
        disabled={disabled}
        aria-label="いいねを送る"
        className="relative select-none bg-transparent border-none p-0 cursor-pointer"
        style={{
          width: 'min(86vw, 460px)',
          aspectRatio: '1 / 1',
          touchAction: 'manipulation',
          scale: scaleSpring,
        }}
      >
        <img
          src="/ichigo.png"
          alt="ICHIGO"
          draggable={false}
          className="w-full h-full block pointer-events-none"
          style={{
            borderRadius: '50%',
            boxShadow:
              '0 20px 60px rgba(255, 60, 120, 0.55), 0 8px 24px rgba(0, 0, 0, 0.6), inset 0 0 0 4px rgba(255, 255, 255, 0.18)',
          }}
        />

        {/* Ripple rings */}
        <AnimatePresence>
          {ripples.map((r) => (
            <motion.span
              key={r.id}
              initial={{
                width: 28,
                height: 28,
                x: r.x - 14,
                y: r.y - 14,
                opacity: 0.85,
                borderWidth: 3,
              }}
              animate={{
                width: 180,
                height: 180,
                x: r.x - 90,
                y: r.y - 90,
                opacity: 0,
                borderWidth: 1,
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="absolute pointer-events-none rounded-full border-white"
              style={{
                left: 0,
                top: 0,
                boxShadow: '0 0 16px rgba(255,255,255,0.7)',
              }}
            />
          ))}
        </AnimatePresence>

        {/* Sparks */}
        <AnimatePresence>
          {sparks.map((s) => (
            <motion.span
              key={s.id}
              initial={{
                x: s.x,
                y: s.y,
                opacity: 0,
                scale: 0.4,
                rotate: 0,
              }}
              animate={{
                x: s.x + s.dx,
                y: s.y + s.dy,
                opacity: [0, 1, 1, 0],
                scale: [0.4, 1.3, 1.1, 0.7],
                rotate: s.rot,
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="absolute pointer-events-none text-2xl md:text-3xl select-none"
              style={{
                left: 0,
                top: 0,
                filter: 'drop-shadow(0 0 8px rgba(255, 230, 100, 0.9))',
              }}
            >
              {s.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </motion.button>

      {/* Hint */}
      <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 text-center pointer-events-none">
        <p
          className="text-white/80 text-sm tracking-[0.4em] font-bold"
          style={{ fontFamily: 'M PLUS Rounded 1c, system-ui' }}
        >
          TAP TO CHEER ✨
        </p>
      </div>
    </div>
  );
}
