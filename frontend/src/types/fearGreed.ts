export type FearGreedPoint = {
  date: string;
  spxPrice: number;
  ndxPrice: number;
  spxScore: number;
  ndxScore: number;
  spxOscillator: number;
  ndxOscillator: number;
  vix: number;
  riskAppetite: number;
  bondSpread: number;
};

export type FearGreedLatest = FearGreedPoint & {
  spxLabel: string;
  ndxLabel: string;
};

export type FearGreedResponse = {
  updatedAt: string;
  refreshedForDate: string;
  latest: FearGreedLatest;
  series: FearGreedPoint[];
  errors: string[];
};
