"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { fetchStockOverview, fetchStocks } from "@/lib/stockApi";
import { stockPageSizes, type StockQuery } from "@/types/stock";

const defaultQuery: StockQuery = {
  page: 1,
  pageSize: stockPageSizes[0],
  search: "",
  industry: "",
  movement: "all",
  sortBy: "symbol",
  order: "asc",
};

const marketQueryOptions = {
  refetchInterval: 30_000,
  staleTime: 15_000,
  retry: false,
};

function readQuery(params: Pick<URLSearchParams, "get">): StockQuery {
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const movement = params.get("movement");
  const sortBy = params.get("sortBy");

  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : defaultQuery.page,
    pageSize: stockPageSizes.find((size) => size === pageSize) ?? defaultQuery.pageSize,
    search: (params.get("search") ?? "").trim().slice(0, 255),
    industry: (params.get("industry") ?? "").slice(0, 255),
    movement: movement === "gainers" || movement === "losers" ? movement : "all",
    sortBy: sortBy === "price" || sortBy === "changePercent" ? sortBy : "symbol",
    order: params.get("order") === "desc" ? "desc" : "asc",
  };
}

export function useStockOverview() {
  return useQuery({
    ...marketQueryOptions,
    queryKey: ["stocks", "overview"],
    queryFn: ({ signal }) => fetchStockOverview(signal),
  });
}

function updateQuery(patch: Partial<StockQuery>) {
  const url = new URL(window.location.href);
  const next = {
    ...readQuery(url.searchParams),
    ...patch,
    page: patch.page ?? defaultQuery.page,
  };

  for (const key of Object.keys(defaultQuery) as Array<keyof StockQuery>) {
    if (next[key] === defaultQuery[key]) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, String(next[key]));
    }
  }

  const href = url.pathname + url.search + url.hash;
  if (url.href !== window.location.href) {
    window.history.pushState(null, "", href);
  }
}

export function useStockQuery() {
  const params = useSearchParams();
  const query = readQuery(params);
  const result = useQuery({
    ...marketQueryOptions,
    queryKey: ["stocks", "page", query],
    queryFn: ({ signal }) => fetchStocks(query, signal),
    placeholderData: keepPreviousData,
  });

  return { query, result, updateQuery, resetFilters: () => updateQuery(defaultQuery) };
}
