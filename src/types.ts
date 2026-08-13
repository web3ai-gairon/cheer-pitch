export type Threshold = {
  taps: number;
  ichigo: number;
};

export type Achievement = {
  taps: number;
  ichigo: number;
  at: number; // epoch ms
};

export type SessionState = {
  code: string;
  presenterName: string;
  status: 'pending' | 'live' | 'ended' | 'paid';
  totalTaps: number;
  ichigoEarned: number;
  participantCount: number;
  thresholds: Threshold[];
  achievements: Achievement[];
  startedAt: number | null;
  endedAt: number | null;
};
