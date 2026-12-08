import { apiClient } from "@/lib/api";
import type { PaginatedStocksResponse, StockOverview, StockQuery } from "@/types/stock";

const sortFields = {
  symbol: "symbol",
  price: "current_price",
  changePercent: "change_percent",
};

export async function fetchStocks(query: StockQuery, signal: AbortSignal) {
  const { data } = await apiClient.get<PaginatedStocksResponse>("stocks/paginated", {
    signal,
    params: {
      page: query.page,
      page_size: query.pageSize,
      search: query.search || undefined,
      industry: query.industry || undefined,
      movement: query.movement,
      sort_by: sortFields[query.sortBy],
      order: query.order,
    },
  });
  return data;
}

export async function fetchStockOverview(signal: AbortSignal) {
  const { data } = await apiClient.get<StockOverview>("stocks/overview", { signal });
  return data;
}
