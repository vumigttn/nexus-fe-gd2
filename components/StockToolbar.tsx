"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { stockPageSizes, type StockOverview, type StockQuery } from "@/types/stock";

const movements = [
  { value: "all", label: "Tất cả", count: "total" },
  { value: "gainers", label: "Tăng giá", count: "gainers" },
  { value: "losers", label: "Giảm giá", count: "losers" },
] as const;

const sorts = [
  { sortBy: "symbol", order: "asc", label: "Mã (A - Z)" },
  { sortBy: "symbol", order: "desc", label: "Mã (Z - A)" },
  { sortBy: "price", order: "desc", label: "Giá (cao - thấp)" },
  { sortBy: "price", order: "asc", label: "Giá (thấp - cao)" },
  { sortBy: "changePercent", order: "desc", label: "% thay đổi (cao - thấp)" },
  { sortBy: "changePercent", order: "asc", label: "% thay đổi (thấp - cao)" },
] as const;

interface StockToolbarProps {
  query: StockQuery;
  overview?: StockOverview;
  search: string;
  onSearch: (search: string) => void;
  onChange: (patch: Partial<StockQuery>) => void;
  onReset: () => void;
}

export function StockToolbar({
  query, overview, search, onSearch, onChange, onReset,
}: StockToolbarProps) {
  const id = useId();
  const industries = overview?.industries ?? [];
  const selectClassName = "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const sortValue = (sort: Pick<StockQuery, "sortBy" | "order">) =>
    sort.sortBy + ":" + sort.order;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Biến động giá" className="flex flex-wrap gap-2">
        {movements.map(({ value, label, count }) => (
          <Button
            key={value}
            type="button"
            className="min-h-11"
            variant={query.movement === value ? "default" : "outline"}
            aria-pressed={query.movement === value}
            onClick={() => onChange({ movement: value })}
          >
            {overview ? label + " (" + overview[count] + ")" : label}
          </Button>
        ))}
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="grid min-w-0 gap-1.5 text-sm">
          <label htmlFor={id + "-search"}>Mã hoặc tên công ty</label>
          <Input
            id={id + "-search"}
            value={search}
            maxLength={255}
            onChange={(event) => onSearch(event.target.value)}
            className="h-11"
          />
        </div>
        <div className="grid min-w-0 gap-1.5 text-sm">
          <label htmlFor={id + "-industry"}>Ngành</label>
          <select
            id={id + "-industry"}
            className={selectClassName}
            value={query.industry}
            onChange={(event) => onChange({ industry: event.target.value })}
          >
            <option value="">Tất cả ngành</option>
            {query.industry && !industries.includes(query.industry) && (
              <option value={query.industry}>{query.industry}</option>
            )}
            {industries.map((industry) => (
              <option key={industry} value={industry}>{industry}</option>
            ))}
          </select>
        </div>
        <div className="grid min-w-0 gap-1.5 text-sm">
          <label htmlFor={id + "-sort"}>Sắp xếp</label>
          <select
            id={id + "-sort"}
            className={selectClassName}
            value={sortValue(query)}
            onChange={(event) => {
              const sort = sorts.find((option) => sortValue(option) === event.target.value);
              if (sort) onChange({ sortBy: sort.sortBy, order: sort.order });
            }}
          >
            {sorts.map((sort) => (
              <option key={sortValue(sort)} value={sortValue(sort)}>{sort.label}</option>
            ))}
          </select>
        </div>
        <div className="grid min-w-0 gap-1.5 text-sm">
          <label htmlFor={id + "-size"}>Số dòng mỗi trang</label>
          <select
            id={id + "-size"}
            className={selectClassName}
            value={query.pageSize}
            onChange={(event) => onChange({ pageSize: Number(event.target.value) })}
          >
            {stockPageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" className="min-h-11" onClick={onReset}>
          Xóa bộ lọc
        </Button>
      </div>
    </div>
  );
}
