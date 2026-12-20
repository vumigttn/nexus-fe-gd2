"use client";

import React, { useId, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

export interface StockItem {
  symbol?: string;
  ticker?: string;
  company_name?: string;
  name?: string;
  current_price?: number;
  price?: number;
  change_percent?: number;
  change?: string;
}

interface StockSearchProps {
  stocks?: StockItem[];
}

export default function StockSearch({ stocks = [] }: StockSearchProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listboxId = useId();
  const debouncedSearchValue = useDebouncedValue(searchTerm);
  const debouncedSearchTerm = searchTerm.trim() ? debouncedSearchValue : "";
  const isSearchPending =
    searchTerm.trim().toLowerCase() !==
    debouncedSearchTerm.trim().toLowerCase();

  const filteredStocks = useMemo(() => {
    const query = debouncedSearchTerm.trim().toLowerCase();
    if (!query) return [];

    return stocks
      .filter((stock) => {
        const ticker = (stock.symbol || stock.ticker || "").toLowerCase();
        const name = (stock.company_name || stock.name || "").toLowerCase();
        return ticker.includes(query) || name.includes(query);
      });
  }, [debouncedSearchTerm, stocks]);

  const selectStock = (stock: StockItem) => {
    setSearchTerm(stock.symbol || stock.ticker || "");
    setIsFocused(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsFocused(false);
      setActiveIndex(-1);
      return;
    }

    if (isSearchPending || !filteredStocks.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setIsFocused(true);
      setActiveIndex((index) => (index + 1) % filteredStocks.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setIsFocused(true);
      setActiveIndex((index) =>
        index <= 0 ? filteredStocks.length - 1 : index - 1,
      );
    } else if (
      event.key === "Enter" &&
      (activeIndex >= 0 || filteredStocks.length === 1)
    ) {
      event.preventDefault();
      selectStock(filteredStocks[activeIndex >= 0 ? activeIndex : 0]);
    }
  };

  return (
    <div className="relative w-full max-w-md">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          role="combobox"
          aria-label="Tìm cổ phiếu theo mã hoặc tên công ty"
          aria-autocomplete="list"
          aria-expanded={isFocused && Boolean(searchTerm.trim())}
          aria-controls={listboxId}
          aria-activedescendant={
            activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
          }
          autoComplete="off"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setActiveIndex(-1);
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={handleKeyDown}
          placeholder="Tìm mã hoặc tên công ty..."
          className="w-full appearance-none rounded-md border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-slate-900 shadow-sm transition-all placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        {searchTerm && (
          <button
            type="button"
            aria-label="Xóa nội dung tìm kiếm"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setSearchTerm("");
              setActiveIndex(-1);
              setIsFocused(true);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>

      {isFocused && searchTerm.trim() && (
        <div
          className={`absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900 ${
            isSearchPending ? "delayed-search-loading" : ""
          }`}
        >
          {isSearchPending ? (
            <div
              id={listboxId}
              role="status"
              className="flex items-center justify-center gap-2 p-4 text-sm text-slate-500 dark:text-slate-400"
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
              />
              Đang tìm...
            </div>
          ) : filteredStocks.length > 0 ? (
            <>
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Kết quả tìm cổ phiếu"
                className="max-h-60 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800"
              >
                {filteredStocks.map((stock, index) => {
                  const ticker = stock.symbol || stock.ticker || "";
                  const name = stock.company_name || stock.name || "";
                  const price = stock.current_price ?? stock.price;

                  return (
                    <li
                      key={ticker || index}
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={activeIndex === index}
                      className={`flex cursor-pointer items-center justify-between px-4 py-3 ${
                        activeIndex === index
                          ? "bg-slate-100 dark:bg-slate-800"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectStock(stock)}
                    >
                      <div>
                        <span className="mr-2 font-bold text-slate-900 dark:text-slate-100">
                          {ticker}
                        </span>
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          — {name}
                        </span>
                      </div>
                      {price !== undefined && (
                        <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          ${price.toFixed(2)}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p
                aria-live="polite"
                className="border-t px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
              >
                Hiển thị {filteredStocks.length} mã phù hợp
              </p>
            </>
          ) : (
            <div
              id={listboxId}
              role="status"
              className="p-4 text-center text-sm text-slate-500 dark:text-slate-400"
            >
              Không tìm thấy mã cổ phiếu phù hợp
            </div>
          )}
        </div>
      )}
    </div>
  );
}