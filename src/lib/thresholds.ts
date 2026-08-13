import type { Threshold } from '../types';

/**
 * Every headline number below can be overridden per deployment via Vite env
 * vars (see .env.example) — re-theme an event without touching code.
 */
const envNum = (raw: string | undefined, fallback: number): number => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Announced MAX — half to presenter, half split among all participants. */
export const MAX_TAPS = envNum(import.meta.env.VITE_MAX_TAPS, 40000);
/** Step at which a new color/celebration threshold fires. */
export const TIER_STEP = envNum(import.meta.env.VITE_TIER_STEP, 1000);
/** Total participants — denominator for the per-person share preview. */
export const PARTICIPANT_TOTAL = envNum(import.meta.env.VITE_PARTICIPANT_TOTAL, 100);

/**
 * Hidden / secret cap.
 *   - The announced maximum on stage is MAX_TAPS.
 *   - Crossing BREAK_POINT shatters the gauge (BreakOverlay) and reveals the
 *     SECRET tier, which raises the distributed amount to SECRET_MAX.
 *   - Set both equal to MAX_TAPS to disable the secret mechanic entirely.
 */
export const BREAK_POINT = envNum(import.meta.env.VITE_BREAK_POINT, 50000);
export const SECRET_MAX = envNum(import.meta.env.VITE_SECRET_MAX, 50000);

/**
 * TIER_STEP-sized thresholds from TIER_STEP up to MAX_TAPS, plus a hidden
 * SECRET tier at SECRET_MAX (the bonus reveal).
 *
 * The SECRET threshold is what makes the "✦ SECRET" entry pop into the
 * ACHIEVEMENTS list when crossed.
 */
export const DEFAULT_THRESHOLDS: Threshold[] = [
  ...Array.from({ length: Math.floor(MAX_TAPS / TIER_STEP) }, (_, i) => ({
    taps: (i + 1) * TIER_STEP,
    ichigo: (i + 1) * TIER_STEP,
  })),
  // SECRET bonus tier (only when it extends past the announced MAX)
  ...(SECRET_MAX > MAX_TAPS ? [{ taps: SECRET_MAX, ichigo: SECRET_MAX }] : []),
];

export function currentTier(totalTaps: number, thresholds: Threshold[]): {
  achievedIchigo: number;
  nextTarget: Threshold | null;
  prevTarget: Threshold | null;
  progressToNext: number; // 0..1
} {
  let achievedIchigo = 0;
  let prevTarget: Threshold | null = null;
  let nextTarget: Threshold | null = null;

  for (const t of thresholds) {
    if (totalTaps >= t.taps) {
      achievedIchigo = Math.max(achievedIchigo, t.ichigo);
      prevTarget = t;
    } else {
      nextTarget = t;
      break;
    }
  }

  let progressToNext = 1;
  if (nextTarget) {
    const base = prevTarget?.taps ?? 0;
    progressToNext = Math.min(1, (totalTaps - base) / (nextTarget.taps - base));
  }

  return { achievedIchigo, nextTarget, prevTarget, progressToNext };
}

/**
 * Gacha-style tier info for stage rendering.
 *  - `tierIndex`     : 0 (まだ何も達成してない) / 1 (一つ目達成) / ...
 *  - `anticipation`  : 次のしきい値までの 0..1 進捗
 *                      (鍋カプの「もうちょい…!」のドキドキ度)
 *  - `isMaxTier`     : 最高ランク到達済み
 */
export function tierInfo(totalTaps: number, thresholds: Threshold[]) {
  let tierIndex = 0;
  let prevBase = 0;
  let nextTarget: Threshold | null = thresholds[0] ?? null;

  for (let i = 0; i < thresholds.length; i++) {
    if (totalTaps >= thresholds[i].taps) {
      tierIndex = i + 1;
      prevBase = thresholds[i].taps;
      nextTarget = thresholds[i + 1] ?? null;
    } else {
      nextTarget = thresholds[i];
      break;
    }
  }

  const isMaxTier = nextTarget == null;
  const anticipation = isMaxTier
    ? 1
    : Math.min(1, Math.max(0, (totalTaps - prevBase) / (nextTarget!.taps - prevBase)));

  return { tierIndex, anticipation, nextTarget, prevBase, isMaxTier };
}
