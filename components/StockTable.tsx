"use client";

import { Suspense, useEffect, useState } from "react";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import LoadingState from "@/components/LoadingState";
import { PaginationBar } from "@/components/PaginationBar";
import { StockToolbar } from "@/components/StockToolbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useStockOverview, useStockQuery } from "@/hooks/useStockQuery";

const changeClassName = "text-right tabular-nums data-[sign=1]:text-emerald-700 data-[sign=-1]:text-rose-700 dark:data-[sign=1]:text-emerald-400 dark:data-[sign=-1]:text-rose-400";

function StocksList() {
  const { query, result, updateQuery, resetFilters } = useStockQuery();
  const { data: overview } = useStockOverview();
  const [search, setSearch] = useState(query.search);
  const [previousSearch, setPreviousSearch] = useState(query.search);

  if (previousSearch !== query.search) {
    setPreviousSearch(query.search);
    setSearch(query.search);
  }

  const pendingSearch = search.trim() !== query.search;
  useEffect(() => {
    if (!pendingSearch) return;
    const timeout = window.setTimeout(() => updateQuery({ search: search.trim() }), 250);
    return () => window.clearTimeout(timeout);
  }, [pendingSearch, search, updateQuery]);

  const { data, isPending, isPlaceholderData, isError, refetch } = result;
  const loading = isPending || isPlaceholderData;

  return (
    <div className="space-y-4">
      <StockToolbar
        query={query}
        search={search}
        overview={overview}
        onSearch={setSearch}
        onChange={(patch) => updateQuery({ ...patch, search: search.trim() })}
        onReset={() => {
          setSearch("");
          resetFilters();
        }}
      />

      {isError && (
        <ErrorState
          message="Không tải được danh sách cổ phiếu."
          label="Thử lại"
          onRetry={() => void refetch()}
        />
      )}

      <div aria-busy={loading}>
        {loading && <LoadingState variant="skeleton-table" rows={6} columns={7} />}
        {!loading && !isError && data?.items.length === 0 && (
          <EmptyState
            message="Không tìm thấy cổ phiếu phù hợp."
            label="Thử lại"
            onRetry={() => {
              setSearch("");
              resetFilters();
            }}
          />
        )}
        {!loading && data && data.items.length > 0 && (
          <div className="rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Mã CP</TableHead>
                  <TableHead>Tên công ty</TableHead>
                  <TableHead>Sàn</TableHead>
                  <TableHead>Ngành</TableHead>
                  <TableHead className="text-right">Giá (USD)</TableHead>
                  <TableHead className="text-right">Thay đổi (USD)</TableHead>
                  <TableHead className="text-right">Thay đổi (%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((stock) => (
                  <TableRow key={stock.id}>
                    <TableCell className="font-bold">{stock.symbol}</TableCell>
                    <TableCell className="min-w-36 whitespace-normal">{stock.company_name}</TableCell>
                    <TableCell>{stock.market || "-"}</TableCell>
                    <TableCell>{stock.industry || "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">{stock.current_price.toFixed(2)}</TableCell>
                    <TableCell className={changeClassName} data-sign={Math.sign(stock.change_amount)}>
                      {stock.change_amount > 0 ? "+" : ""}{stock.change_amount.toFixed(2)}
                    </TableCell>
                    <TableCell className={changeClassName} data-sign={Math.sign(stock.change_percent)}>
                      {stock.change_percent > 0 ? "+" : ""}{stock.change_percent.toFixed(2)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {data && data.total > 0 && (
        <PaginationBar
          page={data.page}
          totalPages={data.total_pages}
          total={data.total}
          disabled={loading || pendingSearch}
          onPageChange={(page) => updateQuery({ page })}
        />
      )}
    </div>
  );
}

export function StockTable({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h2";

  return (
    <Card className="min-w-0 shadow-sm">
      <CardHeader>
        <CardTitle><Heading>Danh sách cổ phiếu</Heading></CardTitle>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Đang tải cổ phiếu...</p>}>
          <StocksList />
        </Suspense>
      </CardContent>
    </Card>
  );
}
