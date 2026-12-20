"use client";

import { Button } from "@/components/ui/button";

interface PaginationBarProps {
  page: number;
  totalPages: number;
  total: number;
  disabled: boolean;
  onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  page, totalPages, total, disabled, onPageChange,
}: PaginationBarProps) {
  const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(totalPages, 5) }, (_, index) => firstPage + index);

  return (
    <nav aria-label="Phân trang cổ phiếu" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        {total} mã - Trang {page} / {totalPages}
      </p>
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={disabled || page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Trước
          </Button>
          {pages.map((number) => (
            <Button
              key={number}
              type="button"
              variant={number === page ? "default" : "outline"}
              className="min-h-11 min-w-11"
              aria-label={"Trang " + number}
              aria-current={number === page ? "page" : undefined}
              disabled={disabled}
              onClick={() => {
                if (number !== page) onPageChange(number);
              }}
            >
              {number}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={disabled || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Sau
          </Button>
        </div>
      )}
    </nav>
  );
}
