"use client";

import { useMemo, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import {
  Check,
  ChevronDown,
  LineChart as LineChartIcon,
  Search,
  X,
} from "lucide-react";
import type { TooltipContentProps } from "recharts";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface CumulativeReturnsSeries {
  symbol: string;
  sector?: string;
  totalReturn?: number;
}

export interface CumulativeReturnsChartProps {
  chartData: Array<Record<string, string | number | null>>;
  series: CumulativeReturnsSeries[];
  loading?: boolean;
  className?: string;
}

type PresetMode = "featured" | "top5" | "bottom5" | "all" | "custom";

const FEATURED_PRIORITY = [
  "AAPL",
  "MSFT",
  "NVDA",
  "GOOGL",
  "AMZN",
  "META",
  "TSLA",
  "JPM",
  "LLY",
  "CVX",
];

const LINE_COLORS = [
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#dc2626",
  "#0891b2",
  "#db2777",
  "#4f46e5",
  "#65a30d",
  "#ea580c",
  "#0d9488",
  "#7c3aed",
];

const chartConfig = {
  cumulativeReturn: {
    label: "Lợi nhuận tích lũy",
    color: "#2563eb",
  },
} satisfies ChartConfig;

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

function formatFullDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatReturnValue(value: number, withSign = false): string {
  if (!Number.isFinite(value)) return "0%";
  const rounded = Object.is(Number(value.toFixed(2)), -0)
    ? 0
    : Number(value.toFixed(2));
  const formatted = Number.isInteger(rounded)
    ? `${rounded}`
    : Math.abs(rounded) >= 100
      ? rounded.toFixed(1)
      : rounded.toFixed(2);
  const sign = withSign && rounded > 0 ? "+" : "";
  return `${sign}${formatted}%`;
}

function pickFeaturedSymbols(series: CumulativeReturnsSeries[]): string[] {
  if (series.length <= 6) {
    return series.map((item) => item.symbol);
  }

  const available = new Set(series.map((item) => item.symbol));
  const picked: string[] = [];

  for (const sym of FEATURED_PRIORITY) {
    if (available.has(sym) && !picked.includes(sym)) {
      picked.push(sym);
      if (picked.length >= 5) return picked;
    }
  }

  const moderateSorted = [...series]
    .filter((item) => !picked.includes(item.symbol))
    .sort(
      (a, b) =>
        Math.abs((a.totalReturn ?? 0) - 25) -
        Math.abs((b.totalReturn ?? 0) - 25),
    );

  for (const item of moderateSorted) {
    picked.push(item.symbol);
    if (picked.length >= 5) break;
  }

  return picked;
}

function CumulativeReturnsTooltip({
  active,
  label,
  payload,
  highlightedSymbol,
}: TooltipContentProps & { highlightedSymbol: string | null }) {
  if (!active || !payload?.length) {
    return null;
  }

  const validItems = payload
    .filter(
      (entry) =>
        typeof entry.value === "number" && Number.isFinite(entry.value),
    )
    .sort((a, b) => Number(b.value) - Number(a.value));

  if (validItems.length === 0) {
    return null;
  }

  const MAX_TOOLTIP_ROWS = 10;
  const displayedItems = validItems.slice(0, MAX_TOOLTIP_ROWS);
  const hiddenCount = validItems.length - displayedItems.length;

  return (
    <div className="min-w-44 rounded-lg border border-border/60 bg-background/95 px-3 py-2 text-xs shadow-xl backdrop-blur-xs">
      <p className="mb-1.5 border-b border-border/50 pb-1 font-semibold text-foreground tabular-nums">
        {typeof label === "string" ? formatFullDate(label) : String(label ?? "")}
      </p>
      <div className="grid gap-1">
        {displayedItems.map((entry) => {
          const val = Number(entry.value);
          const symbol = String(entry.name ?? entry.dataKey ?? "");
          const isHighlighted = highlightedSymbol === symbol;

          return (
            <div
              key={symbol}
              className={cn(
                "flex items-center justify-between gap-4 rounded px-1 py-0.5",
                isHighlighted && "bg-muted/70 font-semibold",
              )}
            >
              <span className="flex items-center gap-1.5 text-foreground">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: entry.color || "#2563eb" }}
                />
                <span>{symbol}</span>
              </span>
              <span
                className={cn(
                  "font-mono font-medium tabular-nums",
                  val > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : val < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-muted-foreground",
                )}
              >
                {formatReturnValue(val, true)}
              </span>
            </div>
          );
        })}
        {hiddenCount > 0 && (
          <p className="pt-0.5 text-[11px] text-muted-foreground">
            +{hiddenCount} mã khác
          </p>
        )}
      </div>
    </div>
  );
}

export function CumulativeReturnsChart({
  chartData,
  series,
  loading = false,
  className,
}: CumulativeReturnsChartProps) {
  const [presetMode, setPresetMode] = useState<PresetMode>("featured");
  const [customSymbols, setCustomSymbols] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);
  const [pinnedSymbol, setPinnedSymbol] = useState<string | null>(null);

  const seriesBySymbol = useMemo(() => {
    const map = new Map<string, CumulativeReturnsSeries>();
    for (const item of series) {
      map.set(item.symbol, item);
    }
    return map;
  }, [series]);

  const activeSymbols = useMemo(() => {
    if (series.length === 0) return [];

    if (presetMode === "featured") {
      return pickFeaturedSymbols(series);
    }

    if (presetMode === "top5") {
      return [...series]
        .sort((a, b) => (b.totalReturn ?? -Infinity) - (a.totalReturn ?? -Infinity))
        .slice(0, 5)
        .map((item) => item.symbol);
    }

    if (presetMode === "bottom5") {
      return [...series]
        .sort((a, b) => (a.totalReturn ?? Infinity) - (b.totalReturn ?? Infinity))
        .slice(0, 5)
        .map((item) => item.symbol);
    }

    if (presetMode === "all") {
      return series.map((item) => item.symbol);
    }

    const available = new Set(series.map((item) => item.symbol));
    const filteredCustom = customSymbols.filter((sym) => available.has(sym));
    return filteredCustom.length > 0
      ? filteredCustom
      : pickFeaturedSymbols(series);
  }, [series, presetMode, customSymbols]);

  const colorBySymbol = useMemo(() => {
    const map = new Map<string, string>();
    activeSymbols.forEach((sym, idx) => {
      map.set(sym, LINE_COLORS[idx % LINE_COLORS.length]);
    });
    return map;
  }, [activeSymbols]);

  const highlightedSymbol = useMemo(() => {
    const candidate = hoveredSymbol ?? pinnedSymbol;
    if (!candidate) return null;
    return activeSymbols.includes(candidate) ? candidate : null;
  }, [hoveredSymbol, pinnedSymbol, activeSymbols]);

  const yDomain = useMemo<[number, number]>(() => {
    if (chartData.length === 0 || activeSymbols.length === 0) {
      return [-10, 50];
    }

    let minVal = 0;
    let maxVal = 0;

    for (const row of chartData) {
      for (const sym of activeSymbols) {
        const val = row[sym];
        if (typeof val === "number" && Number.isFinite(val)) {
          if (val < minVal) minVal = val;
          if (val > maxVal) maxVal = val;
        }
      }
    }

    const span = Math.max(maxVal - minVal, 10);
    const pad = span * 0.1;
    const step = span > 200 ? 50 : span > 60 ? 20 : 10;

    return [
      Math.floor((minVal - pad) / step) * step,
      Math.ceil((maxVal + pad) / step) * step,
    ];
  }, [chartData, activeSymbols]);

  const filteredPickerSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...series].sort(
      (a, b) => (b.totalReturn ?? -Infinity) - (a.totalReturn ?? -Infinity),
    );
    if (!q) return sorted;
    return sorted.filter(
      (item) =>
        item.symbol.toLowerCase().includes(q) ||
        (item.sector?.toLowerCase().includes(q) ?? false),
    );
  }, [series, searchQuery]);

  const handleToggleSymbol = (symbol: string) => {
    setPresetMode("custom");
    setCustomSymbols((prev) => {
      const base =
        presetMode === "custom" && prev.length > 0 ? prev : activeSymbols;
      if (base.includes(symbol)) {
        if (base.length <= 1) return base;
        return base.filter((item) => item !== symbol);
      }
      return [...base, symbol];
    });
  };

  const handleSelectPreset = (nextMode: Exclude<PresetMode, "custom">) => {
    setPresetMode(nextMode);
    setPinnedSymbol(null);
    setHoveredSymbol(null);
  };

  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
            <LineChartIcon className="h-5 w-5 text-blue-600" />
            Biểu Đồ So Sánh Lợi Nhuận Tích Lũy Cumulative Returns (%)
            {series.length > 0 && (
              <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                {activeSymbols.length}/{series.length} mã
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="mt-1">
            Mặc định hiển thị 5 mã tiêu biểu để tránh chồng chéo; di chuột vào
            tên mã để làm nổi bật từng đường.
          </CardDescription>
        </div>

        {series.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap rounded-lg bg-muted p-1 text-xs font-medium">
              {[
                { id: "featured" as const, label: "Tiêu biểu (5)" },
                { id: "top5" as const, label: "Top 5" },
                { id: "bottom5" as const, label: "Yếu nhất (5)" },
                { id: "all" as const, label: `Tất cả (${series.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectPreset(tab.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 transition-all",
                    presetMode === tab.id
                      ? "bg-background font-semibold text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Popover.Root>
              <Popover.Trigger
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5",
                )}
              >
                <span>Chọn mã</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner align="end" sideOffset={6} className="z-50">
                  <Popover.Popup className="w-72 rounded-xl border border-border bg-popover p-2.5 text-popover-foreground shadow-lg outline-none">
                    <div className="relative mb-2">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm mã hoặc ngành..."
                        className="h-7.5 pl-8 text-xs"
                      />
                    </div>
                    <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>Đã chọn {activeSymbols.length} mã</span>
                      <button
                        type="button"
                        onClick={() => handleSelectPreset("featured")}
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Về 5 mã tiêu biểu
                      </button>
                    </div>
                    <div className="max-h-60 space-y-0.5 overflow-y-auto pr-1">
                      {filteredPickerSeries.map((item) => {
                        const checked = activeSymbols.includes(item.symbol);
                        const ret = item.totalReturn;
                        return (
                          <button
                            key={item.symbol}
                            type="button"
                            onClick={() => handleToggleSymbol(item.symbol)}
                            className={cn(
                              "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                              checked
                                ? "bg-muted/80 font-medium text-foreground"
                                : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "flex h-4 w-4 items-center justify-center rounded border",
                                  checked
                                    ? "border-blue-600 bg-blue-600 text-white"
                                    : "border-input bg-background",
                                )}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                              <span className="font-semibold text-foreground">
                                {item.symbol}
                              </span>
                              {item.sector && (
                                <span className="text-[10px] text-muted-foreground">
                                  {item.sector}
                                </span>
                              )}
                            </span>
                            {typeof ret === "number" && Number.isFinite(ret) && (
                              <span
                                className={cn(
                                  "font-mono text-[11px] tabular-nums",
                                  ret > 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : ret < 0
                                      ? "text-rose-600 dark:text-rose-400"
                                      : "text-muted-foreground",
                                )}
                              >
                                {formatReturnValue(ret, true)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {filteredPickerSeries.length === 0 && (
                        <p className="py-4 text-center text-xs text-muted-foreground">
                          Không tìm thấy mã phù hợp.
                        </p>
                      )}
                    </div>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        {activeSymbols.length > 0 && (
          <div
            className={cn(
              "flex flex-wrap items-center gap-1.5",
              activeSymbols.length > 16 &&
                "max-h-24 overflow-y-auto rounded-lg border border-border/50 bg-muted/20 p-2",
            )}
          >
            {activeSymbols.map((sym) => {
              const color = colorBySymbol.get(sym) ?? "#2563eb";
              const totalRet = seriesBySymbol.get(sym)?.totalReturn;
              const isHighlighted = highlightedSymbol === sym;
              const isDimmed =
                highlightedSymbol !== null && highlightedSymbol !== sym;

              return (
                <div
                  key={sym}
                  onMouseEnter={() => setHoveredSymbol(sym)}
                  onMouseLeave={() => setHoveredSymbol(null)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs transition-all",
                    isHighlighted
                      ? "border-foreground/40 bg-background font-semibold shadow-xs"
                      : "border-border bg-background/80 hover:border-foreground/30",
                    isDimmed && "opacity-45",
                  )}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPinnedSymbol((prev) => (prev === sym ? null : sym))
                    }
                    className="inline-flex items-center gap-1.5"
                    title="Bấm để ghim nổi bật đường này"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-semibold text-foreground">{sym}</span>
                    {typeof totalRet === "number" && Number.isFinite(totalRet) && (
                      <span
                        className={cn(
                          "font-mono text-[11px] tabular-nums",
                          totalRet > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : totalRet < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground",
                        )}
                      >
                        {formatReturnValue(totalRet, true)}
                      </span>
                    )}
                  </button>
                  {activeSymbols.length > 1 && activeSymbols.length <= 16 && (
                    <button
                      type="button"
                      onClick={() => handleToggleSymbol(sym)}
                      className="ml-0.5 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title={`Ẩn ${sym}`}
                      aria-label={`Ẩn ${sym}`}
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
            {activeSymbols.length > 10 && (
              <span className="w-full text-[11px] text-muted-foreground">
                Đang vẽ {activeSymbols.length} đường — giữ dưới 8 mã để so sánh
                dễ nhìn nhất.
              </span>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex h-[360px] items-center justify-center text-sm text-muted-foreground">
            Đang tải biểu đồ...
          </div>
        ) : chartData.length === 0 || activeSymbols.length === 0 ? (
          <div className="flex h-[360px] items-center justify-center text-sm text-muted-foreground">
            Không có dữ liệu chuỗi thời gian
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="h-[360px] w-full min-w-0 text-foreground"
          >
            <LineChart
              data={chartData}
              margin={{ top: 12, right: 20, left: 4, bottom: 8 }}
            >
              <CartesianGrid
                stroke="var(--border)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                minTickGap={48}
                tickFormatter={formatShortDate}
                tick={{ fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
              />
              <YAxis
                width={54}
                domain={yDomain}
                tickFormatter={(val: number) => formatReturnValue(val)}
                tick={{ fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
              />
              <ReferenceLine
                y={0}
                stroke="var(--muted-foreground)"
                strokeDasharray="4 4"
                strokeOpacity={0.7}
              />
              <Tooltip
                content={(props) => (
                  <CumulativeReturnsTooltip
                    {...props}
                    highlightedSymbol={highlightedSymbol}
                  />
                )}
              />
              {activeSymbols.map((symbol) => {
                const color = colorBySymbol.get(symbol) ?? "#2563eb";
                const isHighlighted = highlightedSymbol === symbol;
                const isDimmed =
                  highlightedSymbol !== null && highlightedSymbol !== symbol;

                return (
                  <Line
                    key={symbol}
                    type="monotone"
                    dataKey={symbol}
                    name={symbol}
                    stroke={color}
                    strokeWidth={
                      isHighlighted ? 3 : activeSymbols.length > 12 ? 1.5 : 2.2
                    }
                    strokeOpacity={isDimmed ? 0.16 : 1}
                    dot={false}
                    activeDot={{ r: isHighlighted ? 5 : 4 }}
                    isAnimationActive={false}
                  />
                );
              })}
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
