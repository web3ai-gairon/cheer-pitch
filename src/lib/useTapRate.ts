import { useEffect, useRef, useState } from 'react';

const HISTORY_SECONDS = 30;

/**
 * Sample totalTaps every 250ms and return:
 *  - current rate (taps/sec) from the last second window
 *  - history of bucket rates for sparkline rendering (HISTORY_SECONDS slots)
 */
export function useTapRate(totalTaps: number) {
  const [rate, setRate] = useState(0);
  const [history, setHistory] = useState<number[]>(() => Array(HISTORY_SECONDS).fill(0));
  const samplesRef = useRef<{ at: number; total: number }[]>([]);

  useEffect(() => {
    samplesRef.current.push({ at: performance.now(), total: totalTaps });
    // Keep ~32 seconds of samples
    if (samplesRef.current.length > 256) samplesRef.current.splice(0, samplesRef.current.length - 256);
  }, [totalTaps]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now();
      const samples = samplesRef.current;
      // ensure we have a fresh point even when no taps flow
      samples.push({ at: now, total: totalTaps });

      // Compute taps/sec from last 1.0s
      const cutoff1s = now - 1000;
      const earliest1s = samples.find((s) => s.at >= cutoff1s) ?? samples[0];
      const dt = Math.max(0.0001, (now - earliest1s.at) / 1000);
      const dTaps = totalTaps - earliest1s.total;
      setRate(Math.max(0, dTaps / dt));

      // Compute bucket rates for sparkline (1 second per bucket)
      const buckets: number[] = [];
      for (let i = HISTORY_SECONDS - 1; i >= 0; i--) {
        const bucketEnd = now - i * 1000;
        const bucketStart = bucketEnd - 1000;
        let startTotal: number | null = null;
        let endTotal: number | null = null;
        for (const s of samples) {
          if (s.at >= bucketStart && startTotal === null) startTotal = s.total;
          if (s.at <= bucketEnd) endTotal = s.total;
        }
        if (startTotal === null || endTotal === null) {
          buckets.push(0);
        } else {
          buckets.push(Math.max(0, endTotal - startTotal));
        }
      }
      setHistory(buckets);
    }, 250);
    return () => window.clearInterval(id);
  }, [totalTaps]);

  return { rate, history };
}
