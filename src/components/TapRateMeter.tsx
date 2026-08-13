import { motion } from 'framer-motion';

type Props = {
  rate: number;
  history: number[];
};

export function TapRateMeter({ rate, history }: Props) {
  const max = Math.max(10, ...history);
  const W = 320;
  const H = 70;
  const pts = history
    .map((v, i) => {
      const x = (i / (history.length - 1)) * W;
      const y = H - (v / max) * (H - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  // Heat color based on rate
  const heatLevel = Math.min(1, rate / 400);
  const heatColor =
    heatLevel < 0.3
      ? '#ff66a0'
      : heatLevel < 0.6
        ? '#ffd700'
        : '#ff3d80';

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-black/40 backdrop-blur-md border border-white/10 px-5 py-3">
      <div className="flex flex-col items-start">
        <div className="text-white/40 text-[10px] uppercase tracking-widest">Tap rate</div>
        <motion.div
          key={Math.floor(rate / 10)}
          initial={{ scale: 1 }}
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 0.25 }}
          className="font-black tabular-nums text-3xl"
          style={{ color: heatColor, textShadow: `0 0 12px ${heatColor}` }}
        >
          {Math.round(rate)}
          <span className="text-sm text-white/40 font-normal ml-1">tap/s</span>
        </motion.div>
      </div>
      <svg width={W} height={H} className="overflow-visible">
        <defs>
          <linearGradient id="rateLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ff3d80" stopOpacity={0.2} />
            <stop offset="80%" stopColor="#ffd700" stopOpacity={1} />
          </linearGradient>
          <linearGradient id="rateFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffd700" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#ff3d80" stopOpacity={0} />
          </linearGradient>
        </defs>
        <polyline
          points={`${pts} ${W},${H} 0,${H}`}
          fill="url(#rateFill)"
          stroke="none"
        />
        <polyline
          points={pts}
          fill="none"
          stroke="url(#rateLine)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: 'drop-shadow(0 0 6px rgba(255,215,0,0.8))' }}
        />
      </svg>
    </div>
  );
}
