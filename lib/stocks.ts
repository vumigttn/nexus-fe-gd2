import { pool } from "@/lib/db";

export type Ticker = { symbol: string; name: string };

// Dữ liệu một mã đưa cho chatbot. Không chứa id/public_id nội bộ.
export type Stock = Ticker & {
  market: string | null;
  security_type: string | null; // cột `industry` trong database thực chất là loại chứng khoán (Common Stock, REIT...)
  description?: string;
  current_price: number | null;
  change_amount: number | null;
  change_percent: number | null; // % thay đổi so với phiên trước
  history_latest_date: string | null; // ngày mới nhất có trong stock_price_history
  price_history: PriceStats | string; // chuỗi = lý do không có dữ liệu
};

export type PriceStats = {
  trading_days_used: number;
  latest_date: string;
  latest_close: number | null;
  change_5d_pct: number | null;
  change_1m_pct: number | null;
  change_3m_pct: number | null;
  high_52w: number | null;
  low_52w: number | null;
  avg_volume_30d: number | null;
  last_10_closes: { date: string; close: number | null }[];
};

type StockRow = {
  id: number;
  symbol: string;
  company_name: string;
  market: string | null;
  industry: string | null;
  description: string | null;
  current_price: string | null;
  change_amount: string | null;
  change_percent: string | null;
};

type BarRow = {
  date: string;
  high_price: string | null;
  low_price: string | null;
  close_price: string | null;
  volume: number | null;
};

const num = (v: string | number | null | undefined): number | null =>
  v === null || v === undefined ? null : Number(v);

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function listTickers(): Promise<Ticker[]> {
  const { rows } = await pool.query<Ticker>(
    "SELECT symbol, company_name AS name FROM stocks ORDER BY symbol",
  );
  return rows;
}

// "Apple" -> AAPL: so khớp từ đầu tiên của tên công ty (không phân biệt hoa thường)
export async function findSymbolsByName(words: string[]): Promise<string[]> {
  if (!words.length) return [];
  const { rows } = await pool.query<{ symbol: string }>(
    `SELECT symbol FROM stocks
      WHERE lower(regexp_replace(split_part(company_name, ' ', 1), '[^A-Za-z0-9]', '', 'g')) = ANY($1)
      ORDER BY symbol`,
    [words.map((w) => w.toLowerCase())],
  );
  return rows.map((r) => r.symbol);
}

function changePct(latest: number | null, past: number | null): number | null {
  return latest !== null && past !== null && past !== 0 ? round2(((latest - past) / past) * 100) : null;
}

function summarize(bars: BarRow[]): PriceStats {
  // bars đã sắp xếp mới nhất trước
  const closes = bars.map((b) => num(b.close_price));
  const latest = closes[0];
  const highs = bars.map((b) => num(b.high_price)).filter((v): v is number => v !== null);
  const lows = bars.map((b) => num(b.low_price)).filter((v): v is number => v !== null);
  const vols = bars.slice(0, 30).map((b) => b.volume).filter((v): v is number => v !== null);

  return {
    trading_days_used: bars.length,
    latest_date: bars[0].date,
    latest_close: latest,
    change_5d_pct: changePct(latest, closes[5] ?? null),
    change_1m_pct: changePct(latest, closes[21] ?? null),
    change_3m_pct: changePct(latest, closes[63] ?? null),
    high_52w: highs.length ? Math.max(...highs) : null,
    low_52w: lows.length ? Math.min(...lows) : null,
    avg_volume_30d: vols.length ? Math.round(vols.reduce((a, b) => a + b, 0) / vols.length) : null,
    last_10_closes: bars.slice(0, 10).map((b) => ({ date: b.date, close: num(b.close_price) })),
  };
}

export async function getStock(symbol: string): Promise<Stock | null> {
  const { rows } = await pool.query<StockRow>(
    `SELECT id, symbol, company_name, market, industry, description,
            current_price, change_amount, change_percent
       FROM stocks WHERE symbol = $1 LIMIT 1`,
    [symbol.toUpperCase()],
  );
  const s = rows[0];
  if (!s) return null;

  const { rows: bars } = await pool.query<BarRow>(
    `SELECT to_char(date, 'YYYY-MM-DD') AS date, high_price, low_price, close_price, volume
       FROM stock_price_history WHERE stock_id = $1
       ORDER BY date DESC LIMIT 252`,
    [s.id],
  );

  return {
    symbol: s.symbol,
    name: s.company_name,
    market: s.market,
    security_type: s.industry,
    ...(s.description ? { description: s.description } : {}),
    current_price: num(s.current_price),
    change_amount: num(s.change_amount),
    change_percent: num(s.change_percent),
    history_latest_date: bars[0]?.date ?? null,
    price_history: bars.length
      ? summarize(bars)
      : "NEXUS chưa có dữ liệu lịch sử giá cho mã này",
  };
}
