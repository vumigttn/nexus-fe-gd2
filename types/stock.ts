export const stockPageSizes = [5, 10, 20] as const;

export interface StockQuery {
  page: number;
  pageSize: number;
  search: string;
  industry: string;
  movement: "all" | "gainers" | "losers";
  sortBy: "symbol" | "price" | "changePercent";
  order: "asc" | "desc";
}

export interface StockItem {
  id: number;
  symbol: string;
  company_name: string;
  market: string | null;
  industry: string | null;
  current_price: number;
  change_amount: number;
  change_percent: number;
}

export interface PaginatedStocksResponse {
  items: StockItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface StockOverview {
  total: number;
  gainers: number;
  losers: number;
  unchanged: number;
  top_gainer: StockItem | null;
  top_loser: StockItem | null;
  industries: string[];
}
