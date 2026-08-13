import { useEffect, useSyncExternalStore } from 'react';
import { supabase, SUPABASE_CONFIGURED } from './supabase';

/**
 * Pitch mode store — 8 fixed presenters (P1..P8), each with independent
 * student_taps + company_taps counters, plus a singleton event row with
 * status + active presenter.
 *
 * Two backends behind an identical API (like sessionStore):
 *   - SupabasePitchStore : production. All writes via RPC, reads via polling.
 *   - LocalPitchStore    : dev fallback (BroadcastChannel + localStorage) so
 *                          you can build the UI without a live Supabase project.
 */

export type UserType = 'student' | 'company';

export type Presenter = {
  id: string;
  displayOrder: number;
  name: string;
  studentTaps: number;
  companyTaps: number;
};

export type PitchStatus = 'pending' | 'live' | 'ended';

export type PitchState = {
  presenters: Presenter[];
  activePresenterId: string | null;
  status: PitchStatus;
  startedAt: number | null;
};

const DEFAULT_PRESENTER_IDS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'] as const;

function defaultPresenters(): Presenter[] {
  return DEFAULT_PRESENTER_IDS.map((id, i) => ({
    id,
    displayOrder: i + 1,
    name: `登壇者${i + 1}`,
    studentTaps: 0,
    companyTaps: 0,
  }));
}

function defaultState(): PitchState {
  return {
    presenters: defaultPresenters(),
    activePresenterId: null,
    status: 'pending',
    startedAt: null,
  };
}

type Listener = () => void;

export interface IPitchStore {
  getSnapshot: () => PitchState;
  subscribe: (l: Listener) => () => void;
  tap(presenterId: string, userType: UserType, delta: number): void;
  setPresenterName(id: string, name: string): Promise<void>;
  setActive(id: string | null): Promise<void>;
  setStatus(status: PitchStatus): Promise<void>;
  resetPresenter(id: string): Promise<void>;
  resetAll(): Promise<void>;
}

abstract class BasePitchStore implements IPitchStore {
  protected state: PitchState = defaultState();
  protected listeners = new Set<Listener>();
  private emitScheduled = false;

  getSnapshot = (): PitchState => this.state;

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  protected emit() {
    if (this.emitScheduled) return;
    this.emitScheduled = true;
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => {
        this.emitScheduled = false;
        for (const l of this.listeners) l();
      });
    } else {
      setTimeout(() => {
        this.emitScheduled = false;
        for (const l of this.listeners) l();
      }, 16);
    }
  }

  protected applyTapLocally(presenterId: string, userType: UserType, delta: number) {
    if (this.state.status !== 'live') return;
    if (this.state.activePresenterId !== presenterId) return;
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) =>
        p.id === presenterId
          ? {
              ...p,
              studentTaps: userType === 'student' ? p.studentTaps + delta : p.studentTaps,
              companyTaps: userType === 'company' ? p.companyTaps + delta : p.companyTaps,
            }
          : p,
      ),
    };
    this.emit();
  }

  abstract tap(presenterId: string, userType: UserType, delta: number): void;
  abstract setPresenterName(id: string, name: string): Promise<void>;
  abstract setActive(id: string | null): Promise<void>;
  abstract setStatus(status: PitchStatus): Promise<void>;
  abstract resetPresenter(id: string): Promise<void>;
  abstract resetAll(): Promise<void>;
}

// ─── Local (mock) backend ────────────────────────────────────────────────────

const LS_KEY = 'pitch:state:v1';
const BC_NAME = 'pitch-mock-store';

function readPersisted(): PitchState {
  if (typeof localStorage === 'undefined') return defaultState();
  const raw = localStorage.getItem(LS_KEY);
  if (!raw) return defaultState();
  try {
    const parsed = JSON.parse(raw) as PitchState;
    // Ensure exactly 8 presenters even if the seed was persisted with fewer.
    if (parsed.presenters?.length === 8) return parsed;
    return defaultState();
  } catch {
    return defaultState();
  }
}

class LocalPitchStore extends BasePitchStore {
  private bc: BroadcastChannel | null = null;

  constructor() {
    super();
    this.state = readPersisted();
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(BC_NAME);
      this.bc.addEventListener('message', (ev: MessageEvent) => {
        if (ev.data?.type === 'state') {
          this.state = ev.data.state as PitchState;
          this.emit();
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (ev) => {
        if (ev.key !== LS_KEY || !ev.newValue) return;
        try {
          this.state = JSON.parse(ev.newValue) as PitchState;
          this.emit();
        } catch {
          /* noop */
        }
      });
    }
  }

  private broadcast() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(this.state));
    } catch {
      /* quota */
    }
    this.bc?.postMessage({ type: 'state', state: this.state });
    this.emit();
  }

  tap(presenterId: string, userType: UserType, delta: number) {
    this.applyTapLocally(presenterId, userType, delta);
    if (this.state.status === 'live' && this.state.activePresenterId === presenterId) {
      this.broadcast();
    }
  }
  async setPresenterName(id: string, name: string) {
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) => (p.id === id ? { ...p, name } : p)),
    };
    this.broadcast();
  }
  async setActive(id: string | null) {
    this.state = { ...this.state, activePresenterId: id };
    this.broadcast();
  }
  async setStatus(status: PitchStatus) {
    this.state = {
      ...this.state,
      status,
      startedAt: status === 'live' && this.state.startedAt == null ? Date.now() : this.state.startedAt,
    };
    this.broadcast();
  }
  async resetPresenter(id: string) {
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) =>
        p.id === id ? { ...p, studentTaps: 0, companyTaps: 0 } : p,
      ),
    };
    this.broadcast();
  }
  async resetAll() {
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) => ({ ...p, studentTaps: 0, companyTaps: 0 })),
    };
    this.broadcast();
  }
}

// ─── Supabase backend ────────────────────────────────────────────────────────

const DEFAULT_POLL_INTERVAL_MS = 500;
const BATCH_INTERVAL_MS = 500;

export type PitchOpts = {
  /** Polling interval in ms. Stage → 300, admin → 1000, phone → 2500. */
  pollInterval?: number;
};

type PendingTaps = Record<string, { student: number; company: number }>;

class SupabasePitchStore extends BasePitchStore {
  private pending: PendingTaps = {};
  private flushTimer: number | null = null;
  private pollTimer: number | null = null;
  private inFlightFlush = false;
  private destroyed = false;
  private pollIntervalMs: number;

  constructor(opts: PitchOpts = {}) {
    super();
    this.pollIntervalMs = opts.pollInterval ?? DEFAULT_POLL_INTERVAL_MS;
    void this.pollOnce();
    this.startPolling();
  }

  tap(presenterId: string, userType: UserType, delta: number) {
    // Optimistic local update
    this.applyTapLocally(presenterId, userType, delta);
    if (this.state.status !== 'live' || this.state.activePresenterId !== presenterId) {
      return;
    }
    const slot = this.pending[presenterId] ?? { student: 0, company: 0 };
    slot[userType] += delta;
    this.pending[presenterId] = slot;
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (this.flushTimer != null || this.destroyed) return;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, BATCH_INTERVAL_MS);
  }

  private async flush() {
    if (!supabase || this.inFlightFlush) return;
    const snapshot = this.pending;
    this.pending = {};
    this.inFlightFlush = true;
    try {
      const calls: PromiseLike<unknown>[] = [];
      for (const [pid, { student, company }] of Object.entries(snapshot)) {
        if (student > 0) {
          const delta = Math.min(60, student);
          calls.push(
            supabase.rpc('pitch_tap', {
              p_presenter_id: pid,
              p_user_type: 'student',
              p_delta: delta,
            }).then((r) => r),
          );
          // Requeue any leftover above 60 so a burst still lands
          if (student > 60) {
            const rem = student - 60;
            const slot = this.pending[pid] ?? { student: 0, company: 0 };
            slot.student += rem;
            this.pending[pid] = slot;
          }
        }
        if (company > 0) {
          const delta = Math.min(60, company);
          calls.push(
            supabase.rpc('pitch_tap', {
              p_presenter_id: pid,
              p_user_type: 'company',
              p_delta: delta,
            }).then((r) => r),
          );
          if (company > 60) {
            const rem = company - 60;
            const slot = this.pending[pid] ?? { student: 0, company: 0 };
            slot.company += rem;
            this.pending[pid] = slot;
          }
        }
      }
      await Promise.all(calls);
    } catch (e) {
      console.error('[pitch] tap flush failed', e);
    } finally {
      this.inFlightFlush = false;
      if (Object.keys(this.pending).length > 0) this.scheduleFlush();
    }
  }

  private startPolling() {
    if (this.pollTimer != null) return;
    this.pollTimer = window.setInterval(() => void this.pollOnce(), this.pollIntervalMs);
  }

  private async pollOnce() {
    if (!supabase || this.destroyed) return;
    try {
      const [presentersRes, eventRes] = await Promise.all([
        supabase
          .from('pitch_presenters')
          .select('id, display_order, name, student_taps, company_taps')
          .order('display_order', { ascending: true }),
        supabase.from('pitch_event').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (presentersRes.error) {
        console.error('[pitch] presenters poll error', presentersRes.error);
        return;
      }
      if (eventRes.error) {
        console.error('[pitch] event poll error', eventRes.error);
        return;
      }

      const rows = presentersRes.data ?? [];
      if (rows.length === 0) {
        // Schema not applied yet — keep defaults so the UI still renders.
        return;
      }

      // Reconcile server counters + pending optimistic deltas so counters
      // never appear to rewind while a flush is in flight.
      const pendingByPresenter = this.pending;
      const presenters: Presenter[] = rows.map((r) => {
        const pend = pendingByPresenter[r.id] ?? { student: 0, company: 0 };
        return {
          id: r.id as string,
          displayOrder: Number(r.display_order) || 0,
          name: (r.name as string) ?? '',
          studentTaps: (Number(r.student_taps) || 0) + pend.student,
          companyTaps: (Number(r.company_taps) || 0) + pend.company,
        };
      });

      const eventRow = eventRes.data as
        | {
            active_presenter_id: string | null;
            status: PitchStatus | null;
            started_at: string | null;
          }
        | null;

      this.state = {
        presenters,
        activePresenterId: eventRow?.active_presenter_id ?? null,
        status: (eventRow?.status as PitchStatus) ?? 'pending',
        startedAt: eventRow?.started_at ? new Date(eventRow.started_at).getTime() : null,
      };
      this.emit();
    } catch (e) {
      console.error('[pitch] poll error', e);
    }
  }

  async setPresenterName(id: string, name: string) {
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) => (p.id === id ? { ...p, name } : p)),
    };
    this.emit();
    if (!supabase) return;
    const { error } = await supabase.rpc('pitch_set_presenter_name', { p_id: id, p_name: name });
    if (error) console.error('[pitch] setPresenterName failed', error);
  }
  async setActive(id: string | null) {
    this.state = { ...this.state, activePresenterId: id };
    this.emit();
    if (!supabase) return;
    const { error } = await supabase.rpc('pitch_set_active', { p_id: id });
    if (error) console.error('[pitch] setActive failed', error);
  }
  async setStatus(status: PitchStatus) {
    this.state = {
      ...this.state,
      status,
      startedAt: status === 'live' && this.state.startedAt == null ? Date.now() : this.state.startedAt,
    };
    this.emit();
    if (!supabase) return;
    const { error } = await supabase.rpc('pitch_set_status', { p_status: status });
    if (error) console.error('[pitch] setStatus failed', error);
  }
  async resetPresenter(id: string) {
    // Drop any queued taps for this presenter so they don't flush AFTER
    // the reset and immediately un-zero the counter.
    delete this.pending[id];
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) =>
        p.id === id ? { ...p, studentTaps: 0, companyTaps: 0 } : p,
      ),
    };
    this.emit();
    if (!supabase) return;
    const { error } = await supabase.rpc('pitch_reset_presenter', { p_id: id });
    if (error) console.error('[pitch] resetPresenter failed', error);
  }
  async resetAll() {
    // Same reasoning as resetPresenter — clear all queued taps.
    this.pending = {};
    this.state = {
      ...this.state,
      presenters: this.state.presenters.map((p) => ({ ...p, studentTaps: 0, companyTaps: 0 })),
    };
    this.emit();
    if (!supabase) return;
    const { error } = await supabase.rpc('pitch_reset_all');
    if (error) console.error('[pitch] resetAll failed', error);
  }

  destroy() {
    this.destroyed = true;
    if (this.pollTimer != null) clearInterval(this.pollTimer);
    if (this.flushTimer != null) clearTimeout(this.flushTimer);
  }
}

// ─── Factory + hooks ─────────────────────────────────────────────────────────

const stores = new Map<string, IPitchStore>();

function cacheKey(opts?: PitchOpts) {
  return `pitch::${opts?.pollInterval ?? DEFAULT_POLL_INTERVAL_MS}`;
}

export function getPitchStore(opts?: PitchOpts): IPitchStore {
  const key = cacheKey(opts);
  let s = stores.get(key);
  if (!s) {
    s = SUPABASE_CONFIGURED ? new SupabasePitchStore(opts) : new LocalPitchStore();
    stores.set(key, s);
  }
  return s;
}

export function usePitchState(opts?: PitchOpts): PitchState {
  const store = getPitchStore(opts);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

// ─── User type persistence (student vs company) ──────────────────────────────

const USER_TYPE_KEY = 'pitch:userType:v1';

export function getUserType(): UserType | null {
  if (typeof localStorage === 'undefined') return null;
  const v = localStorage.getItem(USER_TYPE_KEY);
  return v === 'student' || v === 'company' ? v : null;
}

export function setUserType(t: UserType | null) {
  if (typeof localStorage === 'undefined') return;
  if (t == null) localStorage.removeItem(USER_TYPE_KEY);
  else localStorage.setItem(USER_TYPE_KEY, t);
  // notify any hook listeners in the same tab
  window.dispatchEvent(new Event('pitch:userType'));
}

export function useUserType(): [UserType | null, (t: UserType | null) => void] {
  const subscribe = (cb: () => void) => {
    window.addEventListener('pitch:userType', cb);
    window.addEventListener('storage', cb);
    return () => {
      window.removeEventListener('pitch:userType', cb);
      window.removeEventListener('storage', cb);
    };
  };
  const value = useSyncExternalStore(subscribe, getUserType, () => null);
  return [value, setUserType];
}

// Ensures the initial value re-reads after mount (SSR-safe placeholder above)
export function useUserTypeReady() {
  useEffect(() => {
    // triggers a re-render on mount so getUserType() returns real value
    window.dispatchEvent(new Event('pitch:userType'));
  }, []);
}
