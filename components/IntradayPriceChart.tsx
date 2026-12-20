"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  AreaSeries,
  ColorType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { CandlestickChart } from "lucide-react";
import { useTheme } from "next-themes";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  LivePriceEntry,
  PriceStreamStatus,
  PriceTick,
} from "@/hooks/usePriceStream";
import { cn } from "@/lib/utils";

export interface IntradayPriceChartProps {
  symbols: string[];
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  history: Record<string, PriceTick[]>;
  latestPrice?: LivePriceEntry;
  status: PriceStreamStatus;
  className?: string;
}

interface ChartPoint {
  time: UTCTimestamp;
  value: number;
}

function toChartSeriesData(ticks: PriceTick[]): ChartPoint[] {
  const bySecond = new Map<number, number>();

  for (const tick of ticks) {
    const ms = Date.parse(tick.time);
    if (!Number.isFinite(ms) || !Number.isFinite(tick.price)) continue;
    const sec = Math.floor(ms / 1000);
    bySecond.set(sec, tick.price);
  }

  return Array.from(bySecond.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([sec, value]) => ({
      time: sec as UTCTimestamp,
      value,
    }));
}

export function IntradayPriceChart({
  symbols,
  selectedSymbol,
  onSelectSymbol,
  history,
  latestPrice,
  status,
  className,
}: IntradayPriceChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const previousSymbolRef = useRef<string>(selectedSymbol);

  const seriesData = useMemo(
    () => toChartSeriesData(history[selectedSymbol] ?? []),
    [history, selectedSymbol],
  );

  const symbolItems = useMemo(
    () => symbols.map((sym) => ({ label: sym, value: sym })),
    [symbols],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 320,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#64748b",
        fontFamily: "var(--font-sans), sans-serif",
      },
      grid: {
        vertLines: {
          color: "rgba(15, 23, 42, 0.06)",
        },
        horzLines: {
          color: "rgba(15, 23, 42, 0.06)",
        },
      },
      rightPriceScale: {
        borderVisible: false,
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: true,
        tickMarkFormatter: (time: number) => {
          const d = new Date(time * 1000);
          return d.toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });
        },
      },
      localization: {
        timeFormatter: (time: number) => {
          const d = new Date(time * 1000);
          return d.toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });
        },
      },
      crosshair: {
        horzLine: {
          labelBackgroundColor: "#0f172a",
        },
        vertLine: {
          labelBackgroundColor: "#0f172a",
        },
      },
    });

    const areaSeries = chart.addSeries(AreaSeries, {
      lineColor: "#2563eb",
      topColor: "rgba(37, 99, 235, 0.24)",
      bottomColor: "rgba(37, 99, 235, 0.01)",
      lineWidth: 2,
      priceFormat: {
        type: "price",
        precision: 2,
        minMove: 0.01,
      },
    });

    chartRef.current = chart;
    seriesRef.current = areaSeries;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextWidth = Math.floor(entry.contentRect.width);
      if (nextWidth > 0) {
        chart.applyOptions({ width: nextWidth });
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    chart.applyOptions({
      layout: {
        textColor: isDark ? "#a1a1aa" : "#64748b",
      },
      grid: {
        vertLines: {
          color: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(15, 23, 42, 0.06)",
        },
        horzLines: {
          color: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(15, 23, 42, 0.06)",
        },
      },
      crosshair: {
        horzLine: {
          labelBackgroundColor: isDark ? "#1e293b" : "#0f172a",
        },
        vertLine: {
          labelBackgroundColor: isDark ? "#1e293b" : "#0f172a",
        },
      },
    });

    series.applyOptions({
      topColor: isDark
        ? "rgba(37, 99, 235, 0.35)"
        : "rgba(37, 99, 235, 0.24)",
      bottomColor: isDark
        ? "rgba(37, 99, 235, 0.02)"
        : "rgba(37, 99, 235, 0.01)",
    });
  }, [isDark]);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    series.setData(seriesData);

    const symbolChanged = previousSymbolRef.current !== selectedSymbol;
    previousSymbolRef.current = selectedSymbol;

    if (seriesData.length > 0 && (symbolChanged || seriesData.length <= 10)) {
      chart.timeScale().fitContent();
    } else if (seriesData.length > 10) {
      chart.timeScale().scrollToRealTime();
    }
  }, [seriesData, selectedSymbol]);

  const change = latestPrice?.change ?? 0;
  const changePercent = latestPrice?.changePercent ?? 0;
  const isUp = change > 0;
  const isDown = change < 0;

  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CandlestickChart className="h-5 w-5 text-blue-600" />
              Biểu Đồ Giá Intraday (TradingView Lightweight Charts)
            </CardTitle>
            <Badge variant="secondary" className="font-mono text-xs tabular-nums">
              {seriesData.length} điểm SSE
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Đường giá vẽ trực tiếp từ luồng dữ liệu SSE{" "}
            <span className="font-semibold text-foreground">
              {selectedSymbol}
            </span>
            {latestPrice && (
              <span className="ml-2 inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
                <span className="font-bold text-foreground">
                  ${latestPrice.price.toFixed(2)}
                </span>
                <span
                  className={cn(
                    "font-semibold",
                    isUp
                      ? "text-emerald-600 dark:text-emerald-400"
                      : isDown
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-muted-foreground",
                  )}
                >
                  ({isUp ? "+" : ""}
                  {change.toFixed(2)} / {isUp ? "+" : ""}
                  {changePercent.toFixed(2)}%)
                </span>
              </span>
            )}
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            Mã theo dõi:
          </span>
          <Select
            value={selectedSymbol}
            onValueChange={(val) => {
              if (val) onSelectSymbol(val);
            }}
            items={symbolItems}
          >
            <SelectTrigger size="sm" className="h-8 min-w-[120px] bg-background">
              <SelectValue placeholder="Chọn mã..." />
            </SelectTrigger>
            <SelectContent align="end">
              {symbols.map((sym) => (
                <SelectItem key={sym} value={sym}>
                  {sym}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent>
        <div className="relative h-[320px] w-full">
          <div ref={containerRef} className="h-full w-full" />
          {seriesData.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
              {status === "error"
                ? "Không có dữ liệu từ luồng SSE."
                : `Đang chờ dữ liệu giá Intraday cho ${selectedSymbol}...`}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
