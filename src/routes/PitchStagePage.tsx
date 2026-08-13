import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TapCounter } from '../components/TapCounter';
import { FloatingBerries } from '../components/FloatingBerries';
import { StageScene3D } from '../components/StageScene3D';
import { ShockwaveRing } from '../components/ShockwaveRing';
import { EdgeGlow } from '../components/EdgeGlow';
import { TapRateMeter } from '../components/TapRateMeter';
import { useTapRate } from '../lib/useTapRate';
import {
  usePitchState,
  type PitchOpts,
  type Presenter,
} from '../lib/pitchStore';

/** Stage refreshes 3x/sec for a smooth counter without hammering the DB. */
const STAGE_OPTS: PitchOpts = { pollInterval: 350 };

/**
 * Scale factor mapping pitch taps → 3D basket "virtual taps" so the basket
 * fills nicely for pitch-scale numbers.
 *   BasketBank3D drops 1 berry every 100 virtual taps, max 400 berries.
 *   With scale 20, 2000 pitch taps ⇒ basket full — matches expected scale
 *   for 200 people × ~10 taps each on a hot presenter.
 */
const SCENE_TAP_SCALE = 20;

/** Fire a shockwave every N taps for cadence. */
const MILESTONE_STEP = 100;

function usePreviewState(fake: number, rate: number) {
  const [student, setStudent] = useState(Math.floor(fake * 0.7));
  const [company, setCompany] = useState(Math.floor(fake * 0.3));
  useEffect(() => {
    setStudent(Math.floor(fake * 0.7));
    setCompany(Math.floor(fake * 0.3));
  }, [fake]);
  useEffect(() => {
    if (rate <= 0) return;
    const tickMs = 200;
    const perTickStudent = Math.max(0, Math.round((rate * 0.7 * tickMs) / 1000));
    const perTickCompany = Math.max(0, Math.round((rate * 0.3 * tickMs) / 1000));
    const id = window.setInterval(() => {
      if (perTickStudent > 0) setStudent((n) => n + perTickStudent);
      if (perTickCompany > 0) setCompany((n) => n + perTickCompany);
    }, tickMs);
    return () => window.clearInterval(id);
  }, [rate]);
  return { student, company };
}

export function PitchStagePage() {
  const state = usePitchState(STAGE_OPTS);

  const params = new URLSearchParams(
    typeof window !== 'undefined' ? window.location.search : '',
  );
  const fake = Math.max(0, Number(params.get('fake') ?? '0'));
  const simRate = Math.max(0, Number(params.get('rate') ?? '0'));
  const isPreview = fake > 0 || simRate > 0;
  const preview = usePreviewState(fake, simRate);

  const active = state.presenters.find((p) => p.id === state.activePresenterId) ?? null;
  const activeStudent = isPreview ? preview.student : active?.studentTaps ?? 0;
  const activeCompany = isPreview ? preview.company : active?.companyTaps ?? 0;
  const activeTotal = activeStudent + activeCompany;

  // Live pace for pulsing scene + rate meter
  const { rate, history } = useTapRate(activeTotal);
  const pulseIntensity = Math.min(1, rate / 200);

  // Milestone celebrations — every MILESTONE_STEP taps for the active presenter
  const [shockKey, setShockKey] = useState<number | null>(null);
  const [edgeGlow, setEdgeGlow] = useState(false);
  const [banner, setBanner] = useState<{ n: number; at: number } | null>(null);
  const lastMilestoneRef = useRef(0);

  // Reset milestone tracker when presenter switches so the next speaker
  // gets celebrations from 100 again.
  const prevActiveRef = useRef<string | null>(null);
  useEffect(() => {
    if (prevActiveRef.current !== state.activePresenterId) {
      lastMilestoneRef.current = 0;
      setBanner(null);
      prevActiveRef.current = state.activePresenterId;
    }
  }, [state.activePresenterId]);

  useEffect(() => {
    const crossed = Math.floor(activeTotal / MILESTONE_STEP);
    if (crossed > lastMilestoneRef.current && activeTotal > 0) {
      lastMilestoneRef.current = crossed;
      const at = Date.now();
      setShockKey(at);
      setEdgeGlow(true);
      window.setTimeout(() => setEdgeGlow(false), 1600);
      setBanner({ n: crossed * MILESTONE_STEP, at });
      window.setTimeout(() => setBanner((b) => (b?.at === at ? null : b)), 1800);
    }
  }, [activeTotal]);

  return (
    <div className="relative h-[100dvh] w-full text-white overflow-hidden">
      <div className="bg-nebula" />

      {/* 3D scene layer — full-bleed, behind everything */}
      <div className="absolute inset-0">
        <StageScene3D
          totalTaps={activeTotal * SCENE_TAP_SCALE}
          ichigoEarned={activeTotal}
          pulseIntensity={pulseIntensity}
          lastAchievementAt={shockKey ?? 0}
          tier={Math.min(20, Math.floor(activeTotal / MILESTONE_STEP))}
          anticipation={Math.min(1, (activeTotal % MILESTONE_STEP) / MILESTONE_STEP)}
        />
      </div>

      {/* Center vignette so the counter is legible over the 3D scene */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.55) 85%)',
        }}
      />

      <FloatingBerries count={20} />

      {/* Top strip — LIVE badge + preview badge */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3">
        <StatusBadge status={state.status} />
        {isPreview && (
          <div className="rounded-full bg-purple-500/30 backdrop-blur-md border border-purple-300/60 px-3 py-1 text-[10px] font-black tracking-widest text-purple-100">
            👁 PREVIEW
          </div>
        )}
      </div>

      {/* Center stage — all UI overlays */}
      <div className="relative z-20 flex flex-col h-full pt-16 pb-6 px-8 pointer-events-none">
        {/* Presenter name — huge */}
        <div className="text-center">
          <div className="gacha-label text-xs md:text-sm">NOW PRESENTING</div>
          <AnimatePresence mode="wait">
            <motion.div
              key={active?.id ?? 'none'}
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="mt-2 text-5xl md:text-7xl font-black leading-tight"
              style={{
                textShadow:
                  '0 4px 0 rgba(20,0,12,0.9), 0 6px 16px rgba(0,0,0,0.7), 0 0 28px rgba(255,150,90,0.35)',
              }}
            >
              {active ? active.name : '—'}
            </motion.div>
          </AnimatePresence>
          {active && (
            <div className="mt-1 text-white/50 text-xs tracking-[0.4em] font-mono">
              #{String(active.displayOrder).padStart(2, '0')} / 8
            </div>
          )}
        </div>

        {/* Total counter — dead center, absolutely gigantic */}
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="gacha-label text-sm md:text-base">TOTAL 🍓 いいね</div>
          <motion.div
            animate={{ scale: [1, 1 + pulseIntensity * 0.03, 1] }}
            transition={{ duration: 0.35, ease: 'easeOut', repeat: Infinity }}
          >
            <TapCounter value={activeTotal} size="xl" />
          </motion.div>

          {/* Breakdown row — smaller, right below */}
          <div className="mt-2 flex items-center gap-6 md:gap-10">
            <BreakdownCard
              label="受講生"
              icon="🎓"
              value={activeStudent}
              tone="ichigo"
            />
            <div className="text-white/25 text-2xl font-black">+</div>
            <BreakdownCard
              label="企業担当者"
              icon="💼"
              value={activeCompany}
              tone="gold"
            />
          </div>
        </div>

        {/* Bottom band: tap-rate meter + presenter mini board */}
        <div className="flex flex-col items-center gap-3">
          <TapRateMeter rate={rate} history={history} />
          <PresenterMiniBoard
            presenters={state.presenters}
            activeId={state.activePresenterId}
          />
        </div>
      </div>

      {/* Milestone banner (top center, non-blocking) */}
      <MilestoneBanner banner={banner} />

      {/* Big-ass effects */}
      <ShockwaveRing triggerKey={shockKey} />
      <EdgeGlow active={edgeGlow} />
    </div>
  );
}

function StatusBadge({ status }: { status: 'pending' | 'live' | 'ended' }) {
  const label =
    status === 'live' ? '● LIVE' : status === 'ended' ? '■ ENDED' : '○ STAND BY';
  const tone =
    status === 'live'
      ? 'border-red-400/60 bg-red-500/20 text-red-100'
      : status === 'ended'
        ? 'border-white/25 bg-white/10 text-white/70'
        : 'border-amber-400/50 bg-amber-500/10 text-amber-200';
  return (
    <div
      className={`rounded-full border ${tone} backdrop-blur-md px-4 py-1.5 text-xs font-black tracking-[0.35em]`}
    >
      {label}
    </div>
  );
}

function BreakdownCard({
  label,
  icon,
  value,
  tone,
}: {
  label: string;
  icon: string;
  value: number;
  tone: 'ichigo' | 'gold';
}) {
  const border =
    tone === 'ichigo'
      ? 'border-ichigo-400/60 bg-ichigo-500/15'
      : 'border-gold-400/60 bg-gold-500/15';
  const numberColor = tone === 'ichigo' ? 'gacha-number--pink' : 'gacha-number';
  return (
    <motion.div
      className={`rounded-2xl border-2 ${border} backdrop-blur-md px-5 md:px-7 py-3 md:py-4 flex flex-col items-center min-w-[9rem] md:min-w-[12rem]`}
      animate={{ scale: [1, 1.02, 1] }}
      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      style={{
        boxShadow:
          tone === 'ichigo'
            ? '0 0 32px rgba(255,61,128,0.25)'
            : '0 0 32px rgba(255,215,0,0.22)',
      }}
    >
      <div className="flex items-center gap-2 text-[10px] md:text-xs font-black tracking-[0.3em] text-white/70">
        <span className="text-base md:text-lg">{icon}</span>
        <span>{label}</span>
      </div>
      <div className={`${numberColor} text-3xl md:text-5xl mt-1`}>
        {value.toLocaleString()}
      </div>
    </motion.div>
  );
}

function PresenterMiniBoard({
  presenters,
  activeId,
}: {
  presenters: Presenter[];
  activeId: string | null;
}) {
  const sorted = useMemo(
    () => [...presenters].sort((a, b) => a.displayOrder - b.displayOrder),
    [presenters],
  );
  return (
    <div className="w-full">
      <div className="gacha-label text-[10px] mb-2 text-center">
        ALL PRESENTERS
      </div>
      <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
        {sorted.map((p) => {
          const isActive = p.id === activeId;
          const total = p.studentTaps + p.companyTaps;
          return (
            <MiniCell
              key={p.id}
              presenter={p}
              total={total}
              isActive={isActive}
            />
          );
        })}
      </div>
    </div>
  );
}

function MiniCell({
  presenter,
  total,
  isActive,
}: {
  presenter: Presenter;
  total: number;
  isActive: boolean;
}) {
  const [displayed, setDisplayed] = useState(total);
  const targetRef = useRef(total);
  const rafRef = useRef<number | null>(null);
  useEffect(() => {
    targetRef.current = total;
    if (rafRef.current != null) return;
    const step = () => {
      setDisplayed((d) => {
        const diff = targetRef.current - d;
        if (Math.abs(diff) < 1) {
          rafRef.current = null;
          return targetRef.current;
        }
        const next = d + Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * 0.2));
        rafRef.current = requestAnimationFrame(step);
        return next;
      });
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [total]);

  return (
    <div
      className={`rounded-xl border ${
        isActive
          ? 'border-ichigo-400/80 bg-ichigo-500/20 shadow-[0_0_20px_rgba(255,61,128,0.45)]'
          : 'border-white/15 bg-white/5'
      } backdrop-blur-md px-2 py-2 flex flex-col items-center gap-0.5 relative`}
    >
      {isActive && (
        <motion.span
          className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500"
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 1.2, repeat: Infinity }}
          style={{ boxShadow: '0 0 8px #ff0040' }}
        />
      )}
      <div className="text-[9px] font-mono text-white/40 tracking-widest">
        #{String(presenter.displayOrder).padStart(2, '0')}
      </div>
      <div className="text-xs md:text-sm font-black truncate w-full text-center">
        {presenter.name || `登壇者${presenter.displayOrder}`}
      </div>
      <div className="text-white/80 metric-number text-base md:text-xl">
        {displayed.toLocaleString()}
      </div>
      <div className="flex items-center gap-1 text-[9px] font-bold">
        <span className="text-ichigo-300">🎓{presenter.studentTaps.toLocaleString()}</span>
        <span className="text-white/25">/</span>
        <span className="text-gold-400">💼{presenter.companyTaps.toLocaleString()}</span>
      </div>
    </div>
  );
}

/**
 * Non-blocking milestone banner at the top of the screen (below the LIVE
 * pill). Slides in, sits for ~1.5s, slides out. Shockwave + edge-glow
 * handle the big-effect layer separately.
 */
function MilestoneBanner({
  banner,
}: {
  banner: { n: number; at: number } | null;
}) {
  return (
    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.at}
            initial={{ opacity: 0, y: -12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="rounded-full backdrop-blur-md px-6 py-2 border-2 border-gold-400/70 bg-gradient-to-r from-ichigo-500/30 via-gold-500/30 to-ichigo-500/30 flex items-center gap-3"
            style={{
              boxShadow:
                '0 0 40px rgba(255,215,0,0.45), 0 4px 20px rgba(0,0,0,0.6)',
            }}
          >
            <span className="text-lg">🎉</span>
            <span
              className="holo-shimmer text-xl md:text-2xl font-black tracking-widest"
              style={{
                filter:
                  'drop-shadow(0 2px 0 rgba(20,0,12,0.9)) drop-shadow(0 0 12px rgba(255,215,80,0.7))',
              }}
            >
              🍓 {banner.n.toLocaleString()}
            </span>
            <span className="text-xs font-bold text-white/70 tracking-widest">
              REACHED
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
