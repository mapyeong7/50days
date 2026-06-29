export type DividendMarket = "US" | "JP";

export type DividendContinuityItem = {
  market: DividendMarket;
  ticker: string;
  sourceTicker: string;
  companyName: string;
  localName: string | null;
  tier: string;
  tierLabel: string;
  rank: number;
  dividendGrowthText: string;
  dividendGrowthYears: number | null;
  annualDividendText: string | null;
  sourceYieldText: string | null;
  sourceYieldPct: number | null;
  sector: string;
  note: string | null;
  sourceStatus: string | null;
  price: number | null;
  priceDate: string | null;
  currency: string;
  annualDividendTtm: number | null;
  recentYieldPct: number | null;
  forwardAnnualDividend: number | null;
  forwardYieldPct: number | null;
  manualOverride: boolean;
  manualUpdatedAt: string | null;
  dataStatus: string;
  updatedAt: string;
};

export type DividendContinuitySummary = {
  market: DividendMarket;
  itemCount: number;
  normalCount: number;
  issueCount: number;
  averageRecentYieldPct: number | null;
  averageForwardYieldPct: number | null;
  maxDividendGrowthYears: number | null;
  updatedAt: string;
};

export type DividendContinuityResponse = {
  market: DividendMarket;
  updatedAt: string;
  summary: DividendContinuitySummary;
  errors: string[];
  items: DividendContinuityItem[];
};

export type DividendManualOverridePayload = {
  companyName: string | null;
  sector: string | null;
  tier: string | null;
  dividendGrowthYears: number | null;
  price: number | null;
  priceDate: string | null;
  currency: string | null;
  annualDividendTtm: number | null;
  forwardAnnualDividend: number | null;
};
