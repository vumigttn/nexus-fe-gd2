import type { Page, Route } from "@playwright/test";
import type { StockItem, StockOverview } from "@/types/stock";

export const MOCK_STOCKS: StockItem[] = [
  { id: 1, symbol: "AAPL", company_name: "Apple Inc.", market: "NASDAQ", industry: "Technology", current_price: 215.4, change_amount: 3.2, change_percent: 1.51 },
  { id: 2, symbol: "MSFT", company_name: "Microsoft Corporation", market: "NASDAQ", industry: "Technology", current_price: 428.1, change_amount: 5.4, change_percent: 1.28 },
  { id: 3, symbol: "NVDA", company_name: "NVIDIA Corporation", market: "NASDAQ", industry: "Technology", current_price: 138.9, change_amount: 6.1, change_percent: 4.59 },
  { id: 4, symbol: "GOOGL", company_name: "Alphabet Inc.", market: "NASDAQ", industry: "Technology", current_price: 179.2, change_amount: -1.4, change_percent: -0.78 },
  { id: 5, symbol: "AMZN", company_name: "Amazon.com Inc.", market: "NASDAQ", industry: "Consumer", current_price: 194.5, change_amount: 2.0, change_percent: 1.04 },
  { id: 6, symbol: "META", company_name: "Meta Platforms Inc.", market: "NASDAQ", industry: "Technology", current_price: 512.0, change_amount: -8.5, change_percent: -1.63 },
  { id: 7, symbol: "TSLA", company_name: "Tesla Inc.", market: "NASDAQ", industry: "Automotive", current_price: 248.7, change_amount: -11.3, change_percent: -4.35 },
  { id: 8, symbol: "JPM", company_name: "JPMorgan Chase & Co.", market: "NYSE", industry: "Finance", current_price: 204.3, change_amount: 1.8, change_percent: 0.89 },
  { id: 9, symbol: "BAC", company_name: "Bank of America Corp.", market: "NYSE", industry: "Finance", current_price: 41.2, change_amount: 0.0, change_percent: 0.0 },
  { id: 10, symbol: "JNJ", company_name: "Johnson & Johnson", market: "NYSE", industry: "Healthcare", current_price: 158.6, change_amount: -0.9, change_percent: -0.56 },
  { id: 11, symbol: "LLY", company_name: "Eli Lilly and Company", market: "NYSE", industry: "Healthcare", current_price: 892.4, change_amount: 18.2, change_percent: 2.08 },
  { id: 12, symbol: "XOM", company_name: "Exxon Mobil Corp.", market: "NYSE", industry: "Energy", current_price: 116.8, change_amount: -2.1, change_percent: -1.77 },
];

export function buildOverview(stocks: StockItem[] = MOCK_STOCKS): StockOverview {
  const gainers = stocks.filter((s) => s.change_percent > 0).length;
  const losers = stocks.filter((s) => s.change_percent < 0).length;
  const unchanged = stocks.length - gainers - losers;
  const sorted = [...stocks].sort((a, b) => b.change_percent - a.change_percent);
  const industries = Array.from(
    new Set(stocks.map((s) => s.industry).filter((v): v is string => Boolean(v))),
  ).sort();

  return {
    total: stocks.length,
    gainers,
    losers,
    unchanged,
    top_gainer: sorted[0] ?? null,
    top_loser: sorted[sorted.length - 1] ?? null,
    industries,
  };
}

export interface MockApiOptions {
  stocks?: StockItem[];
  failPaginated?: boolean | (() => boolean);
  failOverview?: boolean;
  paginatedDelayMs?: number;
  healthStatus?: "healthy" | "unhealthy";
  failAnalytics?: boolean;
  chatReply?: string;
  failChat?: boolean;
}

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  });
}

function buildAnalyticsResponse(symbols: string[], benchmark: string) {
  const dates = ["2025-01-02", "2025-03-03", "2025-06-02", "2025-09-02", "2025-12-01"];
  const data: Record<string, unknown> = {};

  symbols.forEach((sym, index) => {
    const step = 0.04 + index * 0.015;
    const cumulative_returns: Record<string, number> = {};
    dates.forEach((d, i) => {
      cumulative_returns[d] = Number((i * step).toFixed(4));
    });
    data[sym] = {
      performance: {
        total_return_1y: Number((step * 4).toFixed(4)),
        cumulative_returns,
      },
      trend_indicators: {
        sma_20: 150 + index * 10,
        sma_50: 145 + index * 10,
        rsi_14: 52 + (index % 4) * 5,
        rsi_status: "NEUTRAL",
        macd: { macd_line: 1.2, signal_line: 0.9, histogram: 0.3, is_bullish: true },
      },
      risk_metrics: {
        annual_volatility: Number((0.18 + index * 0.03).toFixed(4)),
        max_drawdown: Number((-0.1 - index * 0.02).toFixed(4)),
        sharpe_ratio: Number((1.1 + index * 0.1).toFixed(2)),
        beta: Number((0.9 + index * 0.08).toFixed(2)),
      },
    };
  });

  return {
    status: "success",
    benchmark_used: benchmark,
    analyzed_stocks_count: Object.keys(data).length,
    data,
  };
}

/**
 * Giả lập toàn bộ API backend (localhost:8000 / 127.0.0.1:8000) và Next API routes
 * để bộ Playwright chạy ổn định, không cần PostgreSQL hay Gemini API key thật.
 */
export async function mockBackendApi(page: Page, options: MockApiOptions = {}) {
  const stocks = options.stocks ?? MOCK_STOCKS;
  const paginatedRequests: URL[] = [];
  const analyticsRequests: URL[] = [];

  await page.route(/^https?:\/\/(localhost|127\.0\.0\.1):8000\/api\/v1\/.*/, async (route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path.endsWith("/stocks/overview")) {
      if (options.failOverview) {
        return fulfillJson(route, { detail: "Overview error" }, 500);
      }
      return fulfillJson(route, buildOverview(stocks));
    }

    if (path.endsWith("/stocks/paginated")) {
      paginatedRequests.push(url);
      if (options.paginatedDelayMs) {
        await new Promise((r) => setTimeout(r, options.paginatedDelayMs));
      }
      const shouldFail =
        typeof options.failPaginated === "function"
          ? options.failPaginated()
          : Boolean(options.failPaginated);
      if (shouldFail) {
        return fulfillJson(route, { detail: "Internal server error" }, 500);
      }

      const pageNum = Math.max(1, Number(url.searchParams.get("page") || "1"));
      const pageSize = Math.max(1, Number(url.searchParams.get("page_size") || "10"));
      const search = (url.searchParams.get("search") || "").trim().toLowerCase();
      const industry = (url.searchParams.get("industry") || "").trim().toLowerCase();
      const movement = url.searchParams.get("movement") || "all";
      const sortBy = url.searchParams.get("sort_by") || "symbol";
      const order = url.searchParams.get("order") || "asc";

      let filtered = [...stocks];
      if (search) {
        filtered = filtered.filter(
          (s) =>
            s.symbol.toLowerCase().includes(search) ||
            s.company_name.toLowerCase().includes(search),
        );
      }
      if (industry) {
        filtered = filtered.filter((s) => (s.industry || "").toLowerCase() === industry);
      }
      if (movement === "gainers") {
        filtered = filtered.filter((s) => s.change_percent > 0);
      } else if (movement === "losers") {
        filtered = filtered.filter((s) => s.change_percent < 0);
      }

      const dir = order === "desc" ? -1 : 1;
      filtered.sort((a, b) => {
        if (sortBy === "current_price") return (a.current_price - b.current_price) * dir;
        if (sortBy === "change_percent") return (a.change_percent - b.change_percent) * dir;
        return a.symbol.localeCompare(b.symbol) * dir;
      });

      const total = filtered.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
      const start = (pageNum - 1) * pageSize;
      const items = filtered.slice(start, start + pageSize);

      return fulfillJson(route, {
        items,
        total,
        page: pageNum,
        page_size: pageSize,
        total_pages: totalPages,
      });
    }

    if (path.endsWith("/stocks/summary")) {
      return fulfillJson(route, {
        stocks_count: stocks.length,
        trading_days: 252,
        latest_data: "2026-12-18",
        status: "Healthy",
      });
    }

    if (path.endsWith("/stocks")) {
      return fulfillJson(route, stocks);
    }

    if (path.endsWith("/data-pipeline/data-pipeline/health")) {
      if (options.healthStatus === "unhealthy") {
        return fulfillJson(route, { status: "unhealthy", message: "Chưa có dữ liệu giá" });
      }
      return fulfillJson(route, {
        status: "healthy",
        latest_price_date: "2026-12-18",
        total_records: stocks.length * 252,
      });
    }

    if (path.endsWith("/analytics/stock-summary")) {
      analyticsRequests.push(url);
      if (options.failAnalytics) {
        return fulfillJson(route, { detail: "Analytics unavailable" }, 500);
      }
      const symbols = url.searchParams.getAll("symbols");
      const benchmark = url.searchParams.get("benchmark_symbol") || "AAPL";
      return fulfillJson(
        route,
        buildAnalyticsResponse(symbols.length ? symbols : ["AAPL", "MSFT", "NVDA"], benchmark),
      );
    }

    return fulfillJson(route, {});
  });

  // Giả lập Next.js API route cho ChatBox AI & Live Chat
  await page.route("**/api/chat", async (route) => {
    if (options.failChat) {
      return fulfillJson(route, { error: "Hệ thống AI đang quá tải, vui lòng thử lại." }, 500);
    }
    return fulfillJson(route, {
      reply:
        options.chatReply ??
        "AAPL hiện giao dịch quanh $215.40 (+1.51%), xu hướng kỹ thuật tích cực và rủi ro ở mức kiểm soát.",
    });
  });

  await page.route("**/api/tickers**", async (route) => {
    return fulfillJson(route, {
      tickers: stocks.map((s) => ({ symbol: s.symbol, name: s.company_name })),
    });
  });

  await page.route("**/api/live-chat/session", async (route) => {
    return fulfillJson(route, { nickname: "QA-Tester" });
  });

  await page.route("**/api/live-chat", async (route) => {
    if (route.request().method() === "GET") {
      return fulfillJson(route, { messages: [] });
    }
    return fulfillJson(route, { ok: true });
  });

  // Ngắt SSE stream để tránh kết nối mở vô hạn khi chạy test nhanh
  await page.route("**/api/prices/stream**", async (route) => {
    return route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: 'data: {"type":"snapshot","prices":{"AAPL":{"price":215.4,"changePercent":1.51}}}\n\n',
    });
  });

  return { paginatedRequests, analyticsRequests };
}
