"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export interface PriceTick {
  symbol: string;
  price: number;
  time: string;
}

export interface LivePriceEntry extends PriceTick {
  openPrice: number;
  previousPrice: number;
  change: number;
  changePercent: number;
}

export type PriceStreamStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export interface UsePriceStreamOptions {
  url?: string;
  symbols?: string[];
  enabled?: boolean;
  maxHistoryPerSymbol?: number;
}

export interface UsePriceStreamResult {
  prices: Record<string, LivePriceEntry>;
  history: Record<string, PriceTick[]>;
  status: PriceStreamStatus;
  error: string | null;
  lastUpdated: string | null;
  streamUrl: string;
  reconnect: () => void;
}

const DEFAULT_PRICE_STREAM_URL =
  process.env.NEXT_PUBLIC_PRICE_STREAM_URL || "/api/prices/stream";
const DEFAULT_MAX_HISTORY = 120;
const RECONNECT_RETRY_MS = 5000;

function buildStreamUrl(baseUrl: string, symbols?: string[]): string {
  const trimmed = baseUrl.trim() || "/api/prices/stream";
  if (!symbols || symbols.length === 0) {
    return trimmed;
  }

  try {
    const isAbsolute = /^https?:\/\//i.test(trimmed);
    const baseOrigin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const parsed = new URL(trimmed, baseOrigin);

    if (!parsed.searchParams.has("symbols")) {
      parsed.searchParams.set("symbols", symbols.join(","));
    }

    return isAbsolute ? parsed.toString() : `${parsed.pathname}${parsed.search}`;
  } catch {
    return trimmed;
  }
}

function isValidPriceTick(payload: unknown): payload is PriceTick {
  if (typeof payload !== "object" || payload === null) return false;
  const candidate = payload as Record<string, unknown>;
  return (
    typeof candidate.symbol === "string" &&
    candidate.symbol.trim().length > 0 &&
    typeof candidate.price === "number" &&
    Number.isFinite(candidate.price) &&
    typeof candidate.time === "string" &&
    candidate.time.trim().length > 0
  );
}

export function usePriceStream({
  url = DEFAULT_PRICE_STREAM_URL,
  symbols,
  enabled = true,
  maxHistoryPerSymbol = DEFAULT_MAX_HISTORY,
}: UsePriceStreamOptions = {}): UsePriceStreamResult {
  const [prices, setPrices] = useState<Record<string, LivePriceEntry>>({});
  const [history, setHistory] = useState<Record<string, PriceTick[]>>({});
  const [status, setStatus] = useState<PriceStreamStatus>(
    enabled ? "connecting" : "disconnected",
  );
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const normalizedSymbolsKey = useMemo(
    () =>
      symbols
        ?.map((item) => item.trim().toUpperCase())
        .filter(Boolean)
        .join(",") ?? "",
    [symbols],
  );

  const allowedSymbols = useMemo(() => {
    if (!normalizedSymbolsKey) return null;
    return new Set(normalizedSymbolsKey.split(","));
  }, [normalizedSymbolsKey]);

  const streamUrl = useMemo(() => {
    const list = normalizedSymbolsKey ? normalizedSymbolsKey.split(",") : undefined;
    return buildStreamUrl(url, list);
  }, [url, normalizedSymbolsKey]);

  const reconnect = useCallback(() => {
    setError(null);
    setStatus("connecting");
    setReconnectNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const source = new EventSource(streamUrl);

    source.onopen = () => {
      if (disposed) return;
      setStatus("connected");
      setError(null);
    };

    source.onmessage = (event) => {
      if (disposed) return;
      try {
        const parsed: unknown = JSON.parse(event.data);
        if (!isValidPriceTick(parsed)) return;

        const symbol = parsed.symbol.trim().toUpperCase();
        if (allowedSymbols && !allowedSymbols.has(symbol)) return;

        const normalizedTick: PriceTick = {
          symbol,
          price: parsed.price,
          time: parsed.time,
        };

        setLastUpdated(normalizedTick.time);

        setPrices((prev) => {
          const existing = prev[symbol];
          const openPrice = existing?.openPrice ?? normalizedTick.price;
          const previousPrice = existing?.price ?? normalizedTick.price;
          const change = Number((normalizedTick.price - openPrice).toFixed(2));
          const changePercent =
            openPrice > 0
              ? Number(((change / openPrice) * 100).toFixed(2))
              : 0;

          return {
            ...prev,
            [symbol]: {
              ...normalizedTick,
              openPrice,
              previousPrice,
              change,
              changePercent,
            },
          };
        });

        setHistory((prev) => {
          const existingSeries = prev[symbol] ?? [];
          const nextSeries = [...existingSeries, normalizedTick];
          const trimmedSeries =
            nextSeries.length > maxHistoryPerSymbol
              ? nextSeries.slice(nextSeries.length - maxHistoryPerSymbol)
              : nextSeries;

          return {
            ...prev,
            [symbol]: trimmedSeries,
          };
        });
      } catch {
        // Ignore malformed non-JSON heartbeat or comment frames
      }
    };

    source.onerror = () => {
      if (disposed) return;
      if (source.readyState === EventSource.CONNECTING) {
        setStatus("reconnecting");
        setError("Mất kết nối tạm thời với luồng giá, đang thử kết nối lại...");
      } else {
        setStatus("error");
        setError("Kết nối luồng giá SSE bị ngắt. Vui lòng thử kết nối lại.");
        source.close();
        if (retryTimer === null) {
          retryTimer = setTimeout(() => {
            if (!disposed) {
              setReconnectNonce((prev) => prev + 1);
            }
          }, RECONNECT_RETRY_MS);
        }
      }
    };

    return () => {
      disposed = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
      source.close();
    };
  }, [enabled, streamUrl, allowedSymbols, maxHistoryPerSymbol, reconnectNonce]);

  const effectiveStatus: PriceStreamStatus = enabled ? status : "disconnected";
  const effectiveError = enabled ? error : null;

  return {
    prices,
    history,
    status: effectiveStatus,
    error: effectiveError,
    lastUpdated,
    streamUrl,
    reconnect,
  };
}
