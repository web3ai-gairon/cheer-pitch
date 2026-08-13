import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TapButton } from '../components/TapButton';
import { FloatingBerries } from '../components/FloatingBerries';
import {
  getPitchStore,
  usePitchState,
  useUserType,
  type PitchOpts,
  type UserType,
} from '../lib/pitchStore';

/**
 * Phones don't render the aggregate — they only need to know the active
 * presenter and status. A slow poll is plenty.
 */
const PHONE_OPTS: PitchOpts = { pollInterval: 2500 };

export function PitchTapPage({ forcedUserType }: { forcedUserType?: UserType }) {
  const state = usePitchState(PHONE_OPTS);
  const [storedUserType, setStoredUserType] = useUserType();
  const [myTaps, setMyTaps] = useState(0);
  const prevActiveRef = useRef<string | null>(null);

  // URL-provided role overrides anything in localStorage. This also
  // persists it so the badge/UI reflects it consistently.
  useEffect(() => {
    if (forcedUserType && storedUserType !== forcedUserType) {
      setStoredUserType(forcedUserType);
    }
  }, [forcedUserType, storedUserType, setStoredUserType]);

  const userType: UserType | null = forcedUserType ?? storedUserType;

  // Reset my personal counter when the active presenter changes.
  useEffect(() => {
    if (prevActiveRef.current !== state.activePresenterId) {
      setMyTaps(0);
      prevActiveRef.current = state.activePresenterId;
    }
  }, [state.activePresenterId]);

  if (!userType) {
    return <UserTypePicker onPick={setStoredUserType} />;
  }

  const active = state.presenters.find((p) => p.id === state.activePresenterId) ?? null;
  const canTap = state.status === 'live' && active != null;

  const onTap = (delta: number) => {
    if (!canTap || !active) return;
    setMyTaps((n) => n + delta);
    getPitchStore(PHONE_OPTS).tap(active.id, userType, delta);
  };

  return (
    <div className="relative h-[100dvh] w-full text-white overflow-hidden">
      <div className="bg-nebula" />
      <FloatingBerries />

      <div className="relative z-10 flex flex-col h-full">
        {/* Top bar — role badge + status pill */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3 safe-top">
          <RoleBadge
            userType={userType}
            onChange={forcedUserType ? undefined : () => setStoredUserType(null)}
          />
          <StatusPill status={state.status} />
        </div>

        {/* Presenter name */}
        <div className="px-4 mt-2 text-center">
          <div className="gacha-label text-[10px] tracking-[0.4em] text-white/50">
            NOW PRESENTING
          </div>
          <div className="mt-1 text-2xl md:text-3xl font-black truncate">
            {active ? active.name : '—'}
          </div>
        </div>

        {/* Tap area or status banner */}
        <div className="flex-1 flex items-center justify-center px-4">
          {canTap ? (
            <TapButton onTap={onTap} disabled={false} />
          ) : (
            <StatusBanner
              status={state.status}
              hasActive={active != null}
            />
          )}
        </div>

        {/* Personal contribution chip */}
        <div className="px-4 pb-6 safe-bottom flex justify-center">
          <div className="rounded-full bg-white/5 backdrop-blur-md border border-white/15 px-6 py-2.5 flex items-center gap-3">
            <span className="gacha-label text-[10px]">あなたのタップ</span>
            <span className="metric-number text-2xl leading-none">
              {myTaps.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function UserTypePicker({ onPick }: { onPick: (t: UserType) => void }) {
  return (
    <div className="relative h-[100dvh] w-full text-white overflow-hidden">
      <div className="bg-nebula" />
      <FloatingBerries />
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-6 gap-8">
        <div className="text-center">
          <div className="gacha-label text-xs tracking-[0.4em] text-white/50">
            SELECT YOUR ROLE
          </div>
          <h1 className="mt-2 text-3xl md:text-4xl font-black">
            あなたは？
          </h1>
          <p className="mt-3 text-white/60 text-sm">
            タップの集計を分けるので選んでください
          </p>
        </div>

        <div className="flex flex-col gap-4 w-full max-w-sm">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => onPick('student')}
            className="rounded-3xl border-2 border-ichigo-400/60 bg-ichigo-500/15 hover:bg-ichigo-500/25 px-6 py-6 text-left"
          >
            <div className="text-2xl font-black">🎓 受講生</div>
            <div className="text-white/60 text-sm mt-1">
              web3・AI概論の受講生の方
            </div>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => onPick('company')}
            className="rounded-3xl border-2 border-gold-400/60 bg-gold-500/15 hover:bg-gold-500/25 px-6 py-6 text-left"
          >
            <div className="text-2xl font-black">💼 企業採用担当者</div>
            <div className="text-white/60 text-sm mt-1">
              ご来場いただいた企業の方
            </div>
          </motion.button>
        </div>

        <p className="text-white/40 text-xs text-center max-w-xs">
          あとで右上のバッジから切り替えられます
        </p>
      </div>
    </div>
  );
}

function RoleBadge({
  userType,
  onChange,
}: {
  userType: UserType;
  /** omit to make the badge a static indicator (URL-locked role). */
  onChange?: () => void;
}) {
  const label = userType === 'student' ? '🎓 受講生' : '💼 企業';
  const tone =
    userType === 'student'
      ? 'border-ichigo-400/50 bg-ichigo-500/15 text-ichigo-100'
      : 'border-gold-400/50 bg-gold-500/15 text-gold-100';
  if (!onChange) {
    return (
      <div
        className={`rounded-full border ${tone} backdrop-blur-md px-3 py-1 text-xs font-bold`}
      >
        {label}
      </div>
    );
  }
  return (
    <button
      onClick={onChange}
      className={`rounded-full border ${tone} backdrop-blur-md px-3 py-1 text-xs font-bold flex items-center gap-2`}
    >
      <span>{label}</span>
      <span className="opacity-50">切替</span>
    </button>
  );
}

function StatusPill({ status }: { status: 'pending' | 'live' | 'ended' }) {
  const label =
    status === 'live' ? 'LIVE' : status === 'ended' ? 'ENDED' : 'STAND BY';
  const tone =
    status === 'live'
      ? 'border-red-400/60 bg-red-500/15 text-red-200'
      : 'border-white/20 bg-white/5 text-white/60';
  return (
    <div
      className={`rounded-full border ${tone} backdrop-blur-md px-3 py-1 text-[10px] font-black tracking-widest flex items-center gap-2`}
    >
      {status === 'live' && (
        <motion.span
          className="inline-block w-2 h-2 rounded-full bg-red-500"
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 1.2, repeat: Infinity }}
          style={{ boxShadow: '0 0 8px #ff0040' }}
        />
      )}
      {label}
    </div>
  );
}

function StatusBanner({
  status,
  hasActive,
}: {
  status: 'pending' | 'live' | 'ended';
  hasActive: boolean;
}) {
  if (status === 'live' && !hasActive) {
    return (
      <div className="rounded-3xl border border-white/15 bg-white/5 backdrop-blur-md px-8 py-10 text-center max-w-md">
        <div className="text-5xl mb-4">⏱</div>
        <div className="gacha-label text-base mb-2">次の発表者を選択中</div>
        <div className="text-sm opacity-80">
          運営が発表者を選ぶまでお待ちください
        </div>
      </div>
    );
  }
  const title =
    status === 'pending' ? '準備中…' : status === 'ended' ? '受付終了' : '...';
  const sub =
    status === 'pending'
      ? '運営が「▶ LIVE」を押すまでお待ちください'
      : status === 'ended'
        ? '本日の受付は終了しました'
        : '';
  const tone =
    status === 'pending'
      ? 'border-amber-400/50 bg-amber-500/10 text-amber-200'
      : 'border-white/15 bg-white/5 text-white/70';
  return (
    <div
      className={`rounded-3xl border ${tone} backdrop-blur-md px-8 py-10 text-center max-w-md`}
    >
      <div className="text-6xl mb-4">{status === 'pending' ? '⏳' : '✓'}</div>
      <div className="gacha-label text-base mb-2">{title}</div>
      {sub && <div className="text-sm opacity-80">{sub}</div>}
    </div>
  );
}
