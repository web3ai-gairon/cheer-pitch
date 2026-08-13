import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getPitchStore,
  usePitchState,
  type PitchOpts,
  type PitchStatus,
  type Presenter,
} from '../lib/pitchStore';
import { SUPABASE_CONFIGURED } from '../lib/supabase';

const ADMIN_OPTS: PitchOpts = { pollInterval: 1000 };

export function PitchAdminPage() {
  const state = usePitchState(ADMIN_OPTS);
  const store = getPitchStore(ADMIN_OPTS);

  const totals = useMemo(() => {
    let student = 0;
    let company = 0;
    for (const p of state.presenters) {
      student += p.studentTaps;
      company += p.companyTaps;
    }
    return { student, company, total: student + company };
  }, [state.presenters]);

  return (
    <div className="relative h-[100dvh] w-full text-white overflow-y-auto">
      <div className="bg-nebula" />
      <div className="relative z-10 max-w-5xl mx-auto p-6 space-y-6">
        <Header />

        <StatusCard status={state.status} onChange={(s) => void store.setStatus(s)} />

        <ActivePresenterCard
          presenters={state.presenters}
          activeId={state.activePresenterId}
          onSelect={(id) => void store.setActive(id)}
        />

        <TotalsCard {...totals} />

        <PresentersTable
          presenters={state.presenters}
          activeId={state.activePresenterId}
          onRenamePresenter={(id, name) => void store.setPresenterName(id, name)}
          onResetPresenter={(id) => void store.resetPresenter(id)}
        />

        <ExportCard presenters={state.presenters} />

        <DangerZone onResetAll={() => void store.resetAll()} />

        <UrlsCard />
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────

function Header() {
  return (
    <header>
      <div className="flex items-center gap-2 text-white/50 text-xs uppercase tracking-widest">
        <span>Pitch Cheer</span>
        <span>/</span>
        <span>Admin</span>
        <span
          className={`inline-block w-2 h-2 rounded-full ${
            SUPABASE_CONFIGURED ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
        />
        <span className="normal-case tracking-normal text-white/60">
          {SUPABASE_CONFIGURED ? 'Supabase 接続' : 'ローカル mock (env未設定)'}
        </span>
      </div>
      <h1 className="text-3xl font-black mt-1">ピッチ発表 — 運営コンソール</h1>
      <p className="text-white/60 text-sm mt-1">
        8人の発表者 × 受講生/企業の2軸で盛り上がりを集計。データは自動でSupabaseに保存されます。
      </p>
    </header>
  );
}

function StatusCard({
  status,
  onChange,
}: {
  status: PitchStatus;
  onChange: (s: PitchStatus) => void;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="font-bold text-lg mb-3">ステータス</h2>
      <div className="flex flex-wrap gap-2">
        {(['pending', 'live', 'ended'] as const).map((s) => (
          <button
            key={s}
            onClick={() => onChange(s)}
            className={`rounded-xl px-4 py-2 font-bold border transition-colors ${
              status === s
                ? 'bg-ichigo-500 border-ichigo-300'
                : 'bg-black/30 border-white/15 hover:bg-white/10'
            }`}
          >
            {s === 'live'
              ? '▶ LIVE (受付開始)'
              : s === 'ended'
                ? '■ ENDED (全体終了)'
                : '⏳ PENDING (待機)'}
          </button>
        ))}
      </div>
      <div className="text-white/50 text-xs mt-3">
        タップ受付は <code>LIVE</code> のときのみ。
        発表者切替は下の「現在の発表者」ですぐに反映されます。
      </div>
    </section>
  );
}

function ActivePresenterCard({
  presenters,
  activeId,
  onSelect,
}: {
  presenters: Presenter[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <section className="rounded-2xl border border-ichigo-400/40 bg-ichigo-500/10 p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold text-lg">現在の発表者</h2>
        {activeId && (
          <button
            onClick={() => onSelect(null)}
            className="text-xs text-white/60 hover:text-white/90 underline"
          >
            解除
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {presenters.map((p) => {
          const isActive = p.id === activeId;
          return (
            <button
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={`rounded-xl border-2 px-3 py-3 text-left transition-colors ${
                isActive
                  ? 'border-ichigo-300 bg-ichigo-500/25'
                  : 'border-white/15 bg-black/20 hover:border-white/40 hover:bg-white/5'
              }`}
            >
              <div className="text-[10px] font-mono text-white/50 tracking-widest">
                #{String(p.displayOrder).padStart(2, '0')} · {p.id}
              </div>
              <div className="font-bold truncate">{p.name || `登壇者${p.displayOrder}`}</div>
              <div className="text-white/50 text-xs mt-1">
                🎓 {p.studentTaps.toLocaleString()} / 💼 {p.companyTaps.toLocaleString()}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function TotalsCard({
  student,
  company,
  total,
}: {
  student: number;
  company: number;
  total: number;
}) {
  return (
    <section className="grid grid-cols-3 gap-4">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div className="text-white/50 text-xs uppercase tracking-widest">Total (全員 × 全発表者)</div>
        <div className="font-black text-4xl tabular-nums mt-1">
          {total.toLocaleString()}
        </div>
      </div>
      <div className="rounded-2xl border border-ichigo-400/40 bg-ichigo-500/10 p-5">
        <div className="text-ichigo-200 text-xs uppercase tracking-widest">🎓 受講生 合計</div>
        <div className="font-black text-4xl tabular-nums mt-1 text-ichigo-200">
          {student.toLocaleString()}
        </div>
      </div>
      <div className="rounded-2xl border border-gold-400/40 bg-gold-500/10 p-5">
        <div className="text-gold-300 text-xs uppercase tracking-widest">💼 企業 合計</div>
        <div className="font-black text-4xl tabular-nums mt-1 text-gold-300">
          {company.toLocaleString()}
        </div>
      </div>
    </section>
  );
}

function PresentersTable({
  presenters,
  activeId,
  onRenamePresenter,
  onResetPresenter,
}: {
  presenters: Presenter[];
  activeId: string | null;
  onRenamePresenter: (id: string, name: string) => void;
  onResetPresenter: (id: string) => void;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="font-bold text-lg mb-3">発表者一覧 (8人)</h2>
      <div className="space-y-2">
        {presenters.map((p) => (
          <PresenterRow
            key={p.id}
            presenter={p}
            isActive={p.id === activeId}
            onRename={(name) => onRenamePresenter(p.id, name)}
            onReset={() => {
              if (
                confirm(
                  `「${p.name || p.id}」の集計をゼロに戻します。よろしいですか?`,
                )
              ) {
                onResetPresenter(p.id);
              }
            }}
          />
        ))}
      </div>
    </section>
  );
}

function PresenterRow({
  presenter,
  isActive,
  onRename,
  onReset,
}: {
  presenter: Presenter;
  isActive: boolean;
  onRename: (name: string) => void;
  onReset: () => void;
}) {
  const [name, setName] = useState(presenter.name);
  useEffect(() => {
    setName(presenter.name);
  }, [presenter.name]);
  const dirty = name !== presenter.name;
  const total = presenter.studentTaps + presenter.companyTaps;

  return (
    <div
      className={`grid grid-cols-[3rem_1fr_9rem_5rem] md:grid-cols-[3rem_1fr_10rem_10rem_6rem] gap-2 items-center rounded-xl border px-3 py-2 ${
        isActive
          ? 'border-ichigo-400/70 bg-ichigo-500/10'
          : 'border-white/10 bg-black/20'
      }`}
    >
      <div className="text-[10px] md:text-xs font-mono text-white/50 text-center">
        #{String(presenter.displayOrder).padStart(2, '0')}
      </div>
      <div className="flex items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => dirty && onRename(name)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="flex-1 min-w-0 rounded-lg bg-black/40 border border-white/15 px-3 py-1.5 text-sm"
          placeholder={`登壇者${presenter.displayOrder}`}
        />
        {dirty && (
          <button
            onClick={() => onRename(name)}
            className="text-xs bg-ichigo-500/70 hover:bg-ichigo-500 rounded px-2 py-1 font-bold"
          >
            保存
          </button>
        )}
      </div>
      <div className="hidden md:flex items-center gap-2 text-sm">
        <span className="text-ichigo-300 font-bold tabular-nums">
          🎓 {presenter.studentTaps.toLocaleString()}
        </span>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-gold-300 font-bold tabular-nums">
          💼 {presenter.companyTaps.toLocaleString()}
        </span>
      </div>
      <div className="flex items-center gap-2 justify-between">
        <span className="text-white/70 text-sm tabular-nums">
          合計 <span className="font-black text-white">{total.toLocaleString()}</span>
        </span>
        <button
          onClick={onReset}
          className="text-white/40 hover:text-rose-300 text-xs"
          title="この発表者の集計をゼロに戻す"
        >
          ↺
        </button>
      </div>
    </div>
  );
}

function ExportCard({ presenters }: { presenters: Presenter[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  const tsv = useMemo(() => {
    const header = ['#', 'ID', '発表者名', '受講生タップ', '企業タップ', '合計'].join('\t');
    const rows = presenters
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((p) =>
        [
          p.displayOrder,
          p.id,
          p.name,
          p.studentTaps,
          p.companyTaps,
          p.studentTaps + p.companyTaps,
        ].join('\t'),
      )
      .join('\n');
    return `${header}\n${rows}`;
  }, [presenters]);

  const csv = useMemo(() => {
    // CSV — same as TSV but comma-delimited + quote name
    const header = ['#', 'ID', '発表者名', '受講生タップ', '企業タップ', '合計'].join(',');
    const esc = (s: string) => `"${s.replaceAll('"', '""')}"`;
    const rows = presenters
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((p) =>
        [
          p.displayOrder,
          p.id,
          esc(p.name),
          p.studentTaps,
          p.companyTaps,
          p.studentTaps + p.companyTaps,
        ].join(','),
      )
      .join('\n');
    return `${header}\n${rows}`;
  }, [presenters]);

  const copyTsv = async () => {
    try {
      await navigator.clipboard.writeText(tsv);
      setCopied('tsv');
      window.setTimeout(() => setCopied(null), 1500);
    } catch (e) {
      alert(`コピー失敗: ${(e as Error).message}`);
    }
  };

  const downloadCsv = () => {
    const stamp = new Date()
      .toISOString()
      .slice(0, 19)
      .replaceAll(':', '-')
      .replaceAll('T', '_');
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pitch-cheer_${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="font-bold text-lg mb-2">エクスポート (SS/CSV)</h2>
      <p className="text-white/60 text-xs mb-3">
        Google Spreadsheet に貼り付けるなら「TSVコピー」→そのままセルに貼付。
        バックアップは CSV ダウンロードで手元に残せます。
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={copyTsv}
          className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2 font-bold"
        >
          📋 TSVコピー (Sheetsに貼付)
          {copied === 'tsv' && <span className="ml-2 text-xs">✔</span>}
        </button>
        <button
          onClick={downloadCsv}
          className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2 font-bold"
        >
          📥 CSVダウンロード
        </button>
      </div>
      <details className="mt-3">
        <summary className="text-white/50 text-xs cursor-pointer hover:text-white/80">
          プレビュー (最新の集計)
        </summary>
        <pre className="mt-2 max-h-64 overflow-auto text-[11px] bg-black/50 rounded-lg p-3 border border-white/10 whitespace-pre">
{tsv}
        </pre>
      </details>
    </section>
  );
}

function DangerZone({ onResetAll }: { onResetAll: () => void }) {
  return (
    <section className="rounded-2xl border border-rose-400/30 bg-rose-500/5 p-5">
      <h2 className="font-bold text-lg mb-2 text-rose-200">Danger Zone</h2>
      <p className="text-white/60 text-xs mb-3">
        全発表者の集計をゼロに戻します (テスト後の本番前などに使用)。
        操作は取り消せません。
      </p>
      <button
        onClick={() => {
          if (
            confirm(
              '⚠️ 全8人の集計をゼロに戻します。本当によろしいですか?\n(先に「TSVコピー」でバックアップ推奨)',
            )
          ) {
            onResetAll();
          }
        }}
        className="rounded-xl border border-rose-400/40 bg-rose-500/10 hover:bg-rose-500/25 px-4 py-2 font-bold text-rose-100"
      >
        ⚠ 全集計をリセット
      </button>
    </section>
  );
}

function UrlsCard() {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="font-bold text-lg mb-3">URL</h2>
      <div className="space-y-2 text-sm font-mono">
        <UrlRow label="🎓 受講生タップ" href="/s" tone="ichigo" />
        <UrlRow label="💼 企業タップ" href="/c" tone="gold" />
        <UrlRow label="ステージ大画面" href="/stage" />
        <UrlRow label="この管理画面" href="/admin" />
        <UrlRow label="タップ (選択式・admin用)" href="/tap" tone="dim" />
      </div>
      <div className="mt-3 text-xs text-white/60 space-y-1">
        <div>
          <span className="text-ichigo-300 font-bold">受講生には <code>/s</code></span>、
          <span className="text-gold-300 font-bold">企業担当者には <code>/c</code></span>
          をQRで配布。役割はURLに固定されるので、受講生が誤って企業側を押すことはありません。
        </div>
        <div className="text-white/40">
          <code>/tap</code> は選択式のフォールバック (admin用テスト)。本番配布は避けてください。
        </div>
      </div>
      <div className="mt-3">
        <Link
          to="/admin"
          className="text-xs text-white/50 hover:text-white/80 underline"
        >
          ← 旧 Cheer セッション一覧
        </Link>
      </div>
    </section>
  );
}

function UrlRow({
  label,
  href,
  tone,
}: {
  label: string;
  href: string;
  tone?: 'ichigo' | 'gold' | 'dim';
}) {
  const linkClass =
    tone === 'ichigo'
      ? 'text-ichigo-300 hover:text-ichigo-200 underline font-bold'
      : tone === 'gold'
        ? 'text-gold-300 hover:text-gold-200 underline font-bold'
        : tone === 'dim'
          ? 'text-white/40 hover:text-white/70 underline'
          : 'text-ichigo-300 hover:text-ichigo-200 underline';
  return (
    <div className="flex items-center gap-3">
      <span className="text-white/60 w-56 font-sans text-xs uppercase tracking-widest">
        {label}
      </span>
      <a className={linkClass} href={href} target="_blank">
        {href}
      </a>
    </div>
  );
}
