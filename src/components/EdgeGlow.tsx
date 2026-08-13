import { AnimatePresence, motion } from 'framer-motion';

type Props = {
  /** True while a celebration is happening */
  active: boolean;
};

export function EdgeGlow({ active }: Props) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-40"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 3, times: [0, 0.2, 0.7, 1] }}
        >
          {/* Outer rainbow gold edge */}
          <div
            className="absolute inset-0"
            style={{
              boxShadow:
                'inset 0 0 60px 12px rgba(255,215,0,0.7), inset 0 0 200px 40px rgba(255,61,128,0.45)',
            }}
          />
          {/* Animated holo border */}
          <motion.div
            className="absolute inset-0"
            animate={{
              background: [
                'conic-gradient(from 0deg at 50% 50%, transparent 0%, rgba(255,215,0,0.0) 100%)',
                'conic-gradient(from 360deg at 50% 50%, rgba(255,215,0,0.7) 0%, rgba(255,61,128,0.5) 30%, rgba(180,139,255,0.6) 60%, rgba(255,215,0,0.7) 100%)',
                'conic-gradient(from 720deg at 50% 50%, rgba(255,215,0,0.0) 0%, transparent 100%)',
              ],
            }}
            transition={{ duration: 3, ease: 'easeInOut' }}
            style={{ mixBlendMode: 'screen', maskImage: 'radial-gradient(circle, transparent 60%, black 90%)' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
