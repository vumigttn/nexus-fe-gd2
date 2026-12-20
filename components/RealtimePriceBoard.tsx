"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Pause,
  Play,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  WifiOff,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  LivePriceEntry,
  PriceStreamStatus,
} from "@/hooks/usePriceStream";
import { cn } from "@/lib/utils";

export interface RealtimePriceBoardProps {
  symbols: string[];
  prices: Record<string, LivePriceEntry>;
  status: PriceStreamStatus;
  error: string | null;
  lastUpdated: string | null;
  enabled: boolean;
  selectedSymbol?: string;
  onSelectSymbol?: (symbol: string) => void;
  onToggleEnabled: () => void;
  onReconnect: () => void;
  className?: string;
}

function formatTickTime(isoString: string | null): string {
  if (!isoString) return "--:--:--";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function StatusIndicator({ status }: { status: PriceStreamStatus }) {
  switch (status) {
    case "connected":
      return (
        <Badge className="gap-1.5 bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/15 dark:text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          Đang cập nhật Live
        </Badge>
      );
    case "connecting":
      return (
        <Badge variant="secondary" className="gap-1.5">
          <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
          Đang kết nối SSE...
        </Badge>
      );
    case "reconnecting":
      return (
        <Badge className="gap-1.5 bg-amber-500/15 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300">
          <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
          Đang kết nối lại...
        </Badge>
      );
    case "error":
      return (
        <Badge className="gap-1.5 bg-rose-600/15 text-rose-700 hover:bg-rose-600/15 dark:text-rose-300">
          <WifiOff className="h-3 w-3" />
          Mất kết nối
        </Badge>
      );
    case "disconnected":
    default:
      return (
        <Badge variant="outline" className="gap-1.5 text-muted-foreground">
          Đã tạm dừng
        </Badge>
      );
  }
}

const DEFAULT_VISIBLE_TILES = 18;

export function RealtimePriceBoard({
  symbols,
  prices,
  status,
  error,
  lastUpdated,
  enabled,
  selectedSymbol,
  onSelectSymbol,
  onToggleEnabled,
  onReconnect,
  className,
}: RealtimePriceBoardProps) {
  const [showAll, setShowAll] = useState(false);

  const visibleSymbols = useMemo(() => {
    if (showAll || symbols.length <= DEFAULT_VISIBLE_TILES) {
      return symbols;
    }
    return symbols.slice(0, DEFAULT_VISIBLE_TILES);
  }, [showAll, symbols]);

  const orderedEntries = useMemo(
    () =>
      visibleSymbols.map((symbol) => ({
        symbol,
        entry: prices[symbol],
      })),
    [visibleSymbols, prices],
  );

  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="h-5 w-5 text-blue-600" />
              Bảng Giá Intraday Thời Gian Thực (SSE)
            </CardTitle>
            <StatusIndicator status={status} />
          </div>
          <CardDescription className="mt-1">
            Cập nhật liên tục qua Server-Sent Events
            {lastUpdated && (
              <span className="ml-2 font-mono text-xs tabular-nums">
                · Lần cuối: {formatTickTime(lastUpdated)}
              </span>
            )}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleEnabled}
          >
            {enabled ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Tạm dừng
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Tiếp tục
              </>
            )}
          </Button>
          {(status === "error" || status === "reconnecting") && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onReconnect}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Kết nối lại
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
          >
            <span>{error}</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onReconnect}
            >
              Thử lại ngay
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {orderedEntries.map(({ symbol, entry }) => {
            const isSelected = selectedSymbol === symbol;
            const change = entry?.change ?? 0;
            const changePercent = entry?.changePercent ?? 0;
            const isUp = change > 0;
            const isDown = change < 0;

            return (
              <button
                key={symbol}
                type="button"
                onClick={() => onSelectSymbol?.(symbol)}
                disabled={!onSelectSymbol}
                className={cn(
                  "flex flex-col rounded-lg border p-3 text-left transition-colors",
                  isSelected
                    ? "border-blue-600/60 bg-blue-500/5 ring-1 ring-blue-600/30"
                    : "border-border bg-background hover:bg-muted/40",
                  !onSelectSymbol && "cursor-default",
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-foreground">
                    {symbol}
                  </span>
                  {entry && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums",
                        isUp
                          ? "text-emerald-600 dark:text-emerald-400"
                          : isDown
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground",
                      )}
                    >
                      {isUp ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : isDown ? (
                        <TrendingDown className="h-3 w-3" />
                      ) : null}
                      {isUp ? "+" : ""}
                      {changePercent.toFixed(2)}%
                    </span>
                  )}
                </div>

                <div className="mt-1.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {entry ? `$${entry.price.toFixed(2)}` : "--"}
                </div>

                <div className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {entry
                    ? `${isUp ? "+" : ""}${change.toFixed(2)} · ${formatTickTime(entry.time)}`
                    : "Đang chờ dữ liệu..."}
                </div>
              </button>
            );
          })}
        </div>

        {symbols.length > DEFAULT_VISIBLE_TILES && (
          <div className="flex justify-center pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll
                ? "Thu gọn bảng giá"
                : `Xem tất cả ${symbols.length} mã (+${symbols.length - DEFAULT_VISIBLE_TILES} mã)`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
