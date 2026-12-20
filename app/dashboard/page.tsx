"use client";

import { useIsFetching, useQueryClient, useQuery } from "@tanstack/react-query";
import { StockTable } from "@/components/StockTable";
import { useStockOverview } from "@/hooks/useStockQuery";
import { AppSidebar } from "@/components/app-sidebar";
import { ChartAreaInteractive } from "@/components/chart-area-interactive";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { apiClient } from "@/lib/api";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StockListSearch } from "@/components/StockListSearch";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Minus,
  DollarSign,
  Activity,
  Flame,
  ArrowDownRight,
  Clock,
} from "lucide-react";

interface Health {
  status: string;
  latest_price_date?: string;
  total_records?: number;
}

export default function Page() {
  const { data: metrics, isError: metricsError } = useStockOverview();
  const client = useQueryClient();
  const stocksLoading = useIsFetching({ queryKey: ["stocks"] }) > 0;

  const health = useQuery({
    queryKey: ["data-pipeline", "health"],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<Health | Health[]>(
        "data-pipeline/data-pipeline/health",
        { signal },
      );
      return Array.isArray(data) ? data[0] ?? null : data;
    },
    retry: false,
  });

  function refresh() {
    void client.invalidateQueries({ queryKey: ["stocks"] });
    void health.refetch();
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-6 p-4 lg:p-6">
              {/* HEADER TỔNG QUAN */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b pb-5">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight">
                    Thị Trường Cổ Phiếu Mỹ
                  </h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Tổng quan dữ liệu Realtime & Biến động Top 100 Mã Cổ Phiếu
                    Hàng Đầu
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Button
                    onClick={refresh}
                    disabled={stocksLoading || health.isFetching}
                    variant="outline"
                    size="sm"
                    className="gap-2 shadow-sm"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${(stocksLoading || health.isFetching) ? "motion-safe:animate-spin" : ""}`}
                    />
                    Làm mới dữ liệu
                  </Button>
                  <Card className="rounded-md">
                    <CardHeader className="w-full">
                      <CardContent className="px-0 space-y-1">
                        {health.data?.status === "healthy" ? (
                          <div className="flex items-center gap-1.5 text-sm font-medium">
                            <div className="w-2 h-2 rounded-full bg-green-500"></div>
                            <span>{health.data.total_records}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-sm font-medium">
                            <div className="w-2 h-2 rounded-full bg-red-500"></div>
                            <span>{health.isPending ? "Đang kiểm tra..." : "Không có dữ liệu"}</span>
                          </div>
                        )}

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          <span>{health.data?.latest_price_date || "N/A"}</span>
                        </div>
                      </CardContent>
                    </CardHeader>
                  </Card>
                </div>
              </div>

              {metricsError && <p role="alert" className="text-sm text-destructive">Không tải được thống kê thị trường.</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Tổng Số Mã Theo Dõi
                    </CardTitle>
                    <Activity className="h-4 w-4 text-blue-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{metrics?.total ?? "-"} Mã</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Sàn NASDAQ & NYSE
                    </p>
                  </CardContent>
                </Card>

                <Card className="shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Cân Bằng Thị Trường
                    </CardTitle>
                    <DollarSign className="h-4 w-4 text-emerald-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-emerald-600 flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" /> {metrics?.gainers ?? "-"}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="text-lg font-bold text-rose-600 flex items-center gap-1">
                        <TrendingDown className="h-4 w-4" /> {metrics?.losers ?? "-"}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="text-sm font-medium text-slate-500 flex items-center gap-0.5">
                        <Minus className="h-3 w-3" /> {metrics?.unchanged ?? "-"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Mã Tăng / Mã Giảm / Đi Ngang
                    </p>
                  </CardContent>
                </Card>

                <Card className="shadow-sm border-emerald-100 bg-emerald-50/20">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-emerald-800">
                      Tăng Mạnh Nhất
                    </CardTitle>
                    <Flame className="h-4 w-4 text-emerald-600" />
                  </CardHeader>
                  <CardContent>
                    {metrics?.top_gainer ? (
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-base text-slate-900">
                            {metrics.top_gainer.symbol}
                          </span>
                          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                            +{metrics.top_gainer.change_percent?.toFixed(2)}%
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-1">
                          {metrics.top_gainer.company_name}
                        </p>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">N/A</span>
                    )}
                  </CardContent>
                </Card>

                <Card className="shadow-sm border-rose-100 bg-rose-50/20">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-rose-800">
                      Giảm Mạnh Nhất
                    </CardTitle>
                    <ArrowDownRight className="h-4 w-4 text-rose-600" />
                  </CardHeader>
                  <CardContent>
                    {metrics?.top_loser ? (
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-base text-slate-900">
                            {metrics.top_loser.symbol}
                          </span>
                          <Badge className="bg-rose-600 text-white hover:bg-rose-600">
                            {metrics.top_loser.change_percent?.toFixed(2)}%
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-1">
                          {metrics.top_loser.company_name}
                        </p>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">N/A</span>
                    )}
                  </CardContent>
                </Card>
              </div>

              <ChartAreaInteractive />
              <StockTable />
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}