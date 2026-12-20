export interface StockPerformanceData {
  total_return_1y?: number;
  cumulative_returns?: Record<string, number>;
}

export interface MacdInfoData {
  macd_line?: number;
  signal_line?: number;
  histogram?: number;
  is_bullish?: boolean;
}

export interface TrendIndicatorsData {
  sma_20?: number;
  sma_50?: number;
  rsi_14?: number;
  rsi_status?: string;
  macd?: MacdInfoData;
}

export interface RiskMetricsData {
  annual_volatility?: number;
  max_drawdown?: number;
  sharpe_ratio?: number;
  beta?: number;
}

export interface StockMetricsData {
  error?: string;
  performance?: StockPerformanceData;
  trend_indicators?: TrendIndicatorsData;
  risk_metrics?: RiskMetricsData;
}

export interface AnalyticsSummaryResponse {
  status: string;
  benchmark_used: string;
  analyzed_stocks_count: number;
  data: Record<string, StockMetricsData>;
}

export const ALL_STANDARD_SECTORS = [
  "Technology",
  "Healthcare",
  "Finance",
  "Energy",
  "Consumer",
  "Communication",
  "Industrials",
  "Materials",
  "Utilities",
  "Real Estate",
] as const;

/**
 * Twelve Data `/stocks` trả về loại chứng khoán (như "Common Stock") trong trường `type`,
 * được backend lưu vào cột `industry`. Các giá trị này không phải ngành nghề kinh doanh.
 */
const NON_SECTOR_INDUSTRY_VALUES = new Set([
  "common stock",
  "ordinary shares",
  "preferred stock",
  "limited partnership",
  "american depositary receipt",
  "american depositary shares",
  "etf",
  "etn",
  "reit",
  "adr",
  "gdr",
  "depositary receipt",
  "mutual fund",
  "closed-end fund",
  "index",
  "warrant",
  "right",
  "unit",
  "etp",
  "n/a",
  "unknown",
  "none",
  "-",
]);

export const DEFAULT_ANALYTICS_SYMBOLS = [
  "AAPL",
  "MSFT",
  "NVDA",
  "GOOGL",
  "META",
  "AMZN",
  "TSLA",
  "WMT",
  "HD",
  "JPM",
  "V",
  "MA",
  "BAC",
  "JNJ",
  "UNH",
  "LLY",
  "ABBV",
  "XOM",
  "CVX",
  "CAT",
  "HON",
  "LIN",
  "NEE",
  "AMT",
];

export const SYMBOL_SECTOR_MAP: Record<string, string> = {
  // Technology
  AAPL: "Technology",
  MSFT: "Technology",
  NVDA: "Technology",
  AVGO: "Technology",
  AMD: "Technology",
  CSCO: "Technology",
  ORCL: "Technology",
  ADBE: "Technology",
  CRM: "Technology",
  INTC: "Technology",
  QCOM: "Technology",
  TXN: "Technology",
  IBM: "Technology",
  NOW: "Technology",
  INTU: "Technology",
  AMAT: "Technology",
  MU: "Technology",
  LRCX: "Technology",
  KLAC: "Technology",
  SNPS: "Technology",
  CDNS: "Technology",
  PANW: "Technology",
  CRWD: "Technology",
  PLTR: "Technology",
  SNOW: "Technology",
  NET: "Technology",
  DDOG: "Technology",
  ZS: "Technology",
  SHOP: "Technology",
  ACN: "Technology",
  P: "Technology",
  Q: "Technology",
  S: "Technology",
  G: "Technology",
  U: "Technology",
  AI: "Technology",
  AZ: "Technology",
  BL: "Technology",
  BB: "Technology",
  BR: "Technology",
  CD: "Technology",
  // Communication
  GOOGL: "Communication",
  GOOG: "Communication",
  META: "Communication",
  DIS: "Communication",
  NFLX: "Communication",
  CMCSA: "Communication",
  T: "Communication",
  VZ: "Communication",
  TMUS: "Communication",
  CHTR: "Communication",
  EA: "Communication",
  TTWO: "Communication",
  SPOT: "Communication",
  ROKU: "Communication",
  AD: "Communication",
  BZ: "Communication",
  // Consumer
  AMZN: "Consumer",
  TSLA: "Consumer",
  WMT: "Consumer",
  HD: "Consumer",
  PG: "Consumer",
  KO: "Consumer",
  PEP: "Consumer",
  COST: "Consumer",
  MCD: "Consumer",
  NKE: "Consumer",
  SBUX: "Consumer",
  LOW: "Consumer",
  TGT: "Consumer",
  BKNG: "Consumer",
  TJX: "Consumer",
  MDLZ: "Consumer",
  CL: "Consumer",
  CMG: "Consumer",
  MAR: "Consumer",
  F: "Consumer",
  GM: "Consumer",
  PM: "Consumer",
  MO: "Consumer",
  EL: "Consumer",
  H: "Consumer",
  W: "Consumer",
  AS: "Consumer",
  BH: "Consumer",
  BJ: "Consumer",
  M: "Consumer",
  AN: "Consumer",
  DG: "Consumer",
  BQ: "Consumer",
  BC: "Consumer",
  BG: "Consumer",
  // Finance
  JPM: "Finance",
  V: "Finance",
  MA: "Finance",
  BAC: "Finance",
  "BRK.A": "Finance",
  "BRK.B": "Finance",
  WFC: "Finance",
  GS: "Finance",
  MS: "Finance",
  BLK: "Finance",
  AXP: "Finance",
  C: "Finance",
  SCHW: "Finance",
  SPGI: "Finance",
  CB: "Finance",
  PGR: "Finance",
  COF: "Finance",
  PYPL: "Finance",
  USB: "Finance",
  PNC: "Finance",
  MCO: "Finance",
  ICE: "Finance",
  CME: "Finance",
  L: "Finance",
  AB: "Finance",
  AX: "Finance",
  DB: "Finance",
  BX: "Finance",
  BY: "Finance",
  CM: "Finance",
  BK: "Finance",
  BN: "Finance",
  CG: "Finance",
  // Healthcare
  JNJ: "Healthcare",
  UNH: "Healthcare",
  LLY: "Healthcare",
  ABBV: "Healthcare",
  PFE: "Healthcare",
  MRK: "Healthcare",
  TMO: "Healthcare",
  ABT: "Healthcare",
  AMGN: "Healthcare",
  DHR: "Healthcare",
  BMY: "Healthcare",
  GILD: "Healthcare",
  ISRG: "Healthcare",
  VRTX: "Healthcare",
  CVS: "Healthcare",
  CI: "Healthcare",
  MDT: "Healthcare",
  SYK: "Healthcare",
  BSX: "Healthcare",
  REGN: "Healthcare",
  ZTS: "Healthcare",
  A: "Healthcare",
  CV: "Healthcare",
  DH: "Healthcare",
  // Energy
  XOM: "Energy",
  CVX: "Energy",
  COP: "Energy",
  SLB: "Energy",
  EOG: "Energy",
  OXY: "Energy",
  MPC: "Energy",
  PSX: "Energy",
  VLO: "Energy",
  HAL: "Energy",
  KMI: "Energy",
  WMB: "Energy",
  E: "Energy",
  AR: "Energy",
  AM: "Energy",
  BP: "Energy",
  BE: "Energy",
  // Industrials
  CAT: "Industrials",
  HON: "Industrials",
  BA: "Industrials",
  GE: "Industrials",
  UPS: "Industrials",
  UNP: "Industrials",
  RTX: "Industrials",
  LMT: "Industrials",
  DE: "Industrials",
  MMM: "Industrials",
  ETN: "Industrials",
  ADP: "Industrials",
  FDX: "Industrials",
  CSX: "Industrials",
  NSC: "Industrials",
  NOC: "Industrials",
  GD: "Industrials",
  UBER: "Industrials",
  TCM: "Industrials",
  R: "Industrials",
  J: "Industrials",
  CW: "Industrials",
  BW: "Industrials",
  BV: "Industrials",
  AP: "Industrials",
  CP: "Industrials",
  CR: "Industrials",
  // Materials
  LIN: "Materials",
  APD: "Materials",
  SHW: "Materials",
  FCX: "Materials",
  NEM: "Materials",
  ECL: "Materials",
  DD: "Materials",
  DOW: "Materials",
  NUE: "Materials",
  PPG: "Materials",
  B: "Materials",
  AA: "Materials",
  AG: "Materials",
  CX: "Materials",
  DC: "Materials",
  CC: "Materials",
  CE: "Materials",
  CF: "Materials",
  // Utilities
  NEE: "Utilities",
  DUK: "Utilities",
  SO: "Utilities",
  D: "Utilities",
  AEP: "Utilities",
  EXC: "Utilities",
  SRE: "Utilities",
  XEL: "Utilities",
  ED: "Utilities",
  AWK: "Utilities",
  // Real Estate
  AMT: "Real Estate",
  PLD: "Real Estate",
  EQIX: "Real Estate",
  CCI: "Real Estate",
  SPG: "Real Estate",
  O: "Real Estate",
  PSA: "Real Estate",
  DLR: "Real Estate",
  WELL: "Real Estate",
  Z: "Real Estate",
};

const COMPANY_SECTOR_KEYWORDS: Array<{ sector: string; pattern: RegExp }> = [
  {
    sector: "Healthcare",
    pattern:
      /\b(pharma|pharmaceuticals?|biotech|bio|therapeutics|medical|health|healthcare|hospital|diagnostics|oncology|clinic|medtech|surgical|biosciences)\b/i,
  },
  {
    sector: "Finance",
    pattern:
      /\b(bank|bancorp|financial|finance|insurance|capital|credit|mortgage|asset management|securities|investment|holdings? corp|payments?)\b/i,
  },
  {
    sector: "Energy",
    pattern:
      /\b(energy|oil|gas|petroleum|pipeline|refining|drilling|oilfield|fuels?|exploration|crude)\b/i,
  },
  {
    sector: "Utilities",
    pattern:
      /\b(utilities|utility|electric|power|water|grid|natural gas)\b/i,
  },
  {
    sector: "Real Estate",
    pattern:
      /\b(realty|real estate|properties|property|reit|towers?|storage|apartments?)\b/i,
  },
  {
    sector: "Materials",
    pattern:
      /\b(materials|chemicals?|mining|metals?|steel|copper|gold|aluminum|industrial gases|coatings)\b/i,
  },
  {
    sector: "Industrials",
    pattern:
      /\b(aerospace|defense|aviation|airlines?|railroad|freight|logistics|machinery|industrial|manufacturing|engineering|construction|transport)\b/i,
  },
  {
    sector: "Communication",
    pattern:
      /\b(communications?|telecom|wireless|media|entertainment|broadcasting|streaming|publishing|interactive)\b/i,
  },
  {
    sector: "Technology",
    pattern:
      /\b(technologies|technology|software|semiconductor|micro|chips?|cloud|cyber|security|systems|networks?|data|computing|digital)\b/i,
  },
  {
    sector: "Consumer",
    pattern:
      /\b(retail|stores?|foods?|beverage|restaurant|apparel|footwear|motors?|automotive|hotels?|resorts?|cruise|consumer|supermarket)\b/i,
  },
];

export function isValidIndustryLabel(industry?: string | null): boolean {
  const trimmed = industry?.trim();
  if (!trimmed) return false;
  return !NON_SECTOR_INDUSTRY_VALUES.has(trimmed.toLowerCase());
}

export function inferSectorFromCompanyName(
  companyName?: string | null,
): string | undefined {
  const trimmed = companyName?.trim();
  if (!trimmed) return undefined;

  for (const rule of COMPANY_SECTOR_KEYWORDS) {
    if (rule.pattern.test(trimmed)) {
      return rule.sector;
    }
  }

  return undefined;
}

export function resolveStockSector(
  symbol: string,
  industryBySymbol?: Record<string, string>,
  companyNameBySymbol?: Record<string, string>,
): string | undefined {
  const normalized = symbol.trim().toUpperCase();
  const apiIndustry = industryBySymbol?.[normalized]?.trim();
  if (apiIndustry && isValidIndustryLabel(apiIndustry)) {
    return apiIndustry;
  }

  if (SYMBOL_SECTOR_MAP[normalized]) {
    return SYMBOL_SECTOR_MAP[normalized];
  }

  return inferSectorFromCompanyName(companyNameBySymbol?.[normalized]);
}

interface DemoSeedProfile {
  annualReturn: number;
  volatility: number;
  beta: number;
  sharpe: number;
  rsi: number;
  bullish: boolean;
  basePrice: number;
}

export const DEMO_STOCK_PROFILES: Record<string, DemoSeedProfile> = {
  AAPL: {
    annualReturn: 0.242,
    volatility: 0.218,
    beta: 1.0,
    sharpe: 1.06,
    rsi: 58.4,
    bullish: true,
    basePrice: 228.5,
  },
  MSFT: {
    annualReturn: 0.278,
    volatility: 0.204,
    beta: 0.94,
    sharpe: 1.24,
    rsi: 61.2,
    bullish: true,
    basePrice: 424.2,
  },
  NVDA: {
    annualReturn: 0.684,
    volatility: 0.436,
    beta: 1.68,
    sharpe: 1.49,
    rsi: 66.8,
    bullish: true,
    basePrice: 138.4,
  },
  GOOGL: {
    annualReturn: 0.312,
    volatility: 0.258,
    beta: 1.12,
    sharpe: 1.13,
    rsi: 55.9,
    bullish: true,
    basePrice: 176.8,
  },
  META: {
    annualReturn: 0.462,
    volatility: 0.354,
    beta: 1.32,
    sharpe: 1.27,
    rsi: 62.5,
    bullish: true,
    basePrice: 592.3,
  },
  AMZN: {
    annualReturn: 0.348,
    volatility: 0.289,
    beta: 1.21,
    sharpe: 1.15,
    rsi: 59.1,
    bullish: true,
    basePrice: 207.6,
  },
  TSLA: {
    annualReturn: 0.415,
    volatility: 0.512,
    beta: 1.84,
    sharpe: 0.81,
    rsi: 63.4,
    bullish: true,
    basePrice: 342.1,
  },
  WMT: {
    annualReturn: 0.285,
    volatility: 0.168,
    beta: 0.62,
    sharpe: 1.42,
    rsi: 64.1,
    bullish: true,
    basePrice: 91.4,
  },
  HD: {
    annualReturn: 0.198,
    volatility: 0.214,
    beta: 0.96,
    sharpe: 0.88,
    rsi: 54.8,
    bullish: true,
    basePrice: 408.2,
  },
  JPM: {
    annualReturn: 0.224,
    volatility: 0.186,
    beta: 0.88,
    sharpe: 1.09,
    rsi: 54.3,
    bullish: true,
    basePrice: 239.4,
  },
  V: {
    annualReturn: 0.176,
    volatility: 0.162,
    beta: 0.81,
    sharpe: 0.96,
    rsi: 51.7,
    bullish: true,
    basePrice: 311.8,
  },
  MA: {
    annualReturn: 0.204,
    volatility: 0.174,
    beta: 0.85,
    sharpe: 1.05,
    rsi: 55.2,
    bullish: true,
    basePrice: 521.6,
  },
  BAC: {
    annualReturn: 0.264,
    volatility: 0.242,
    beta: 1.14,
    sharpe: 1.01,
    rsi: 57.6,
    bullish: true,
    basePrice: 45.8,
  },
  JNJ: {
    annualReturn: 0.068,
    volatility: 0.134,
    beta: 0.54,
    sharpe: 0.42,
    rsi: 44.6,
    bullish: false,
    basePrice: 156.2,
  },
  UNH: {
    annualReturn: 0.148,
    volatility: 0.194,
    beta: 0.69,
    sharpe: 0.71,
    rsi: 49.2,
    bullish: false,
    basePrice: 582.5,
  },
  LLY: {
    annualReturn: 0.436,
    volatility: 0.308,
    beta: 0.76,
    sharpe: 1.34,
    rsi: 60.4,
    bullish: true,
    basePrice: 814.5,
  },
  ABBV: {
    annualReturn: 0.184,
    volatility: 0.188,
    beta: 0.65,
    sharpe: 0.89,
    rsi: 52.8,
    bullish: true,
    basePrice: 189.4,
  },
  XOM: {
    annualReturn: 0.132,
    volatility: 0.226,
    beta: 0.78,
    sharpe: 0.56,
    rsi: 47.8,
    bullish: false,
    basePrice: 118.9,
  },
  CVX: {
    annualReturn: 0.094,
    volatility: 0.211,
    beta: 0.74,
    sharpe: 0.44,
    rsi: 43.1,
    bullish: false,
    basePrice: 158.4,
  },
  CAT: {
    annualReturn: 0.256,
    volatility: 0.268,
    beta: 1.09,
    sharpe: 0.91,
    rsi: 56.3,
    bullish: true,
    basePrice: 388.7,
  },
  HON: {
    annualReturn: 0.142,
    volatility: 0.184,
    beta: 0.87,
    sharpe: 0.72,
    rsi: 51.1,
    bullish: true,
    basePrice: 224.6,
  },
  LIN: {
    annualReturn: 0.168,
    volatility: 0.164,
    beta: 0.79,
    sharpe: 0.93,
    rsi: 53.5,
    bullish: true,
    basePrice: 461.2,
  },
  NEE: {
    annualReturn: 0.156,
    volatility: 0.228,
    beta: 0.68,
    sharpe: 0.64,
    rsi: 48.9,
    bullish: false,
    basePrice: 77.4,
  },
  AMT: {
    annualReturn: 0.114,
    volatility: 0.236,
    beta: 0.82,
    sharpe: 0.45,
    rsi: 46.2,
    bullish: false,
    basePrice: 204.8,
  },
};

function getRsiStatus(rsi: number): string {
  if (rsi >= 70) return "Overbought";
  if (rsi <= 30) return "Oversold";
  return "Neutral";
}

export function createDemoAnalyticsResponse(
  symbols: string[],
  benchmark: string,
  days: number,
): AnalyticsSummaryResponse {
  const periodFactor = days / 252;
  const pointCount = Math.min(Math.max(Math.round(days / 6), 10), 42);
  const referenceDate = new Date("2026-12-01T00:00:00Z");

  const dates: string[] = [];
  for (let i = pointCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setUTCDate(referenceDate.getUTCDate() - Math.round((i * days) / pointCount));
    dates.push(d.toISOString().slice(0, 10));
  }

  const data: Record<string, StockMetricsData> = {};

  symbols.forEach((symbol, index) => {
    const profile = DEMO_STOCK_PROFILES[symbol] ?? {
      annualReturn: 0.16,
      volatility: 0.24,
      beta: 1.0,
      sharpe: 0.75,
      rsi: 50,
      bullish: true,
      basePrice: 120,
    };

    const scaledReturn = Number((profile.annualReturn * periodFactor).toFixed(4));
    const adjustedVol = Number(
      (profile.volatility * (days === 30 ? 0.94 : days === 90 ? 0.98 : 1)).toFixed(4),
    );
    const cumulative_returns: Record<string, number> = {};

    dates.forEach((date, stepIdx) => {
      const progress = stepIdx / Math.max(dates.length - 1, 1);
      const wave =
        Math.sin((stepIdx + 1) * 0.65 + index * 0.9) *
        adjustedVol *
        0.09 *
        Math.sin(progress * Math.PI);
      const value = progress === 0 ? 0 : scaledReturn * progress + wave;
      cumulative_returns[date] = Number(value.toFixed(4));
    });

    const rsiAdjusted = Number(
      Math.min(78, Math.max(24, profile.rsi + (days === 30 ? 2.1 : days === 90 ? 0.8 : 0))).toFixed(2),
    );

    data[symbol] = {
      performance: {
        total_return_1y: scaledReturn,
        cumulative_returns,
      },
      risk_metrics: {
        annual_volatility: adjustedVol,
        sharpe_ratio: Number(
          (profile.sharpe * (days === 30 ? 0.92 : 1)).toFixed(2),
        ),
        beta: profile.beta,
        max_drawdown: Number((-adjustedVol * 0.45).toFixed(4)),
      },
      trend_indicators: {
        rsi_14: rsiAdjusted,
        rsi_status: getRsiStatus(rsiAdjusted),
        macd: {
          is_bullish: profile.bullish,
        },
      },
    };
  });

  return {
    status: "demo",
    benchmark_used: benchmark,
    analyzed_stocks_count: Object.keys(data).length,
    data,
  };
}
