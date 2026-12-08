import { StockTable } from "@/components/StockTable";

export default function StocksPage() {
  return (
    <main className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <StockTable standalone />
    </main>
  );
}
