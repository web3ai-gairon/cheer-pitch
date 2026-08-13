import { AnimatePresence, motion } from 'framer-motion';

type Props = {
  triggerKey: number | null;
};

export function ShockwaveRing({ triggerKey }: Props) {
  return (
    <AnimatePresence>
      {triggerKey !== null && (
        <motion.div
          key={triggerKey}
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
        >
          {[0, 0.25, 0.55].map((delay, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full border-[6px]"
              style={{
                borderColor: i === 0 ? '#ffd700' : i === 1 ? '#ff3d80' : '#b48bff',
                boxShadow: `0 0 60px ${i === 0 ? '#ffd700' : i === 1 ? '#ff3d80' : '#b48bff'}, inset 0 0 30px rgba(255,255,255,0.5)`,
              }}
              initial={{ width: 80, height: 80, opacity: 0.95 }}
              animate={{ width: 2400, height: 2400, opacity: 0 }}
              transition={{ duration: 1.6, delay, ease: 'easeOut' }}
            />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
