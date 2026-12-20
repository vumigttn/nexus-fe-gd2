"use client"

import * as React from "react"
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  type ChartConfig,
} from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { Sparkles, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react"


export interface PortfolioItem {
  symbol: string
  name: string
  percentage: number
  quantity?: number
  price?: number
  value?: number
  color?: string
}

export interface StockData {
  id?: number
  symbol: string
  company_name?: string
  current_price?: number
  quantity?: number
  change_percent?: number
  market?: string
}

export interface PortfolioChartProps {
  data?: PortfolioItem[]
  title?: string
  description?: string
  availableStocks?: StockData[]
  interactive?: boolean
  showLegend?: boolean
  donut?: boolean
  className?: string
}

export interface PortfolioIssue {
  line?: number
  symbol?: string
  message: string
}

export interface PortfolioEntry {
  item: PortfolioItem
  line?: number
}

export interface PortfolioResult {
  items: PortfolioItem[]
  totalValue: number
  inputPercentSum: number | null
  errors: PortfolioIssue[]
  warnings: PortfolioIssue[]
}

export interface ParseOptions {
  stocks?: StockData[]
}

export const DEFAULT_TEXT_INPUT = `AAPL 100 300
MSFT 50 500
NVDA 200 100
GOOG 125 200`

export const DEFAULT_PORTFOLIO: PortfolioItem[] = [
  { symbol: "AAPL", name: "Apple Inc.", quantity: 100, price: 300, percentage: 30, value: 30000, color: "#3b82f6" },
  { symbol: "MSFT", name: "Microsoft Corp.", quantity: 50, price: 500, percentage: 25, value: 25000, color: "#10b981" },
  { symbol: "NVDA", name: "NVIDIA Corp.", quantity: 200, price: 100, percentage: 20, value: 20000, color: "#f59e0b" },
  { symbol: "GOOG", name: "Alphabet Inc.", quantity: 125, price: 200, percentage: 25, value: 25000, color: "#8b5cf6" },
]

const PALETTE = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#14b8a6",
]

const EMPTY_STOCKS: StockData[] = []

const SYMBOL_RE = /^[A-Z0-9][A-Z0-9._-]{0,11}$/

const isPositive = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0

export function normalizeSymbol(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .replace(/^\$/, "")
    .toUpperCase()
}

export function parseNumber(raw: string): { value: number; note?: string } | null {
  const s = raw.trim().replace(/^[$₫€£]|[$₫€£]$/g, "").replace(/%$/, "")
  let normalized: string
  let note: string | undefined

  if (/^0[.,]\d+$/.test(s)) {
    normalized = s.replace(",", ".")
  } else if (/^\d+$/.test(s)) {
    normalized = s
  } else if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(s)) {
    normalized = s.replace(/[.,]/, "")
    note = `"${s}" được hiểu là ${normalized} (dấu ${s.includes(".") ? "." : ","} = phân tách hàng nghìn). Muốn số thập phân hãy nhập thêm chữ số hoặc dùng "${s.replace(/[.,]/, ",")}0".`
  } else if (/^(\d+\.\d+|\.\d+)$/.test(s)) {
    normalized = s
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    normalized = s.replace(/,/g, "")
  } else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    normalized = s.replace(/\./g, "").replace(",", ".")
  } else if (/^\d+,\d+$/.test(s)) {
    normalized = s.replace(",", ".")
  } else {
    return null
  }

  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0) return null
  return { value, note }
}

function formatForInput(n: number): string {
  const s = String(n)
  return /^[1-9]\d{0,2}\.\d{3}$/.test(s) ? `${s}0` : s
}

export function roundWeights(weights: number[], decimals = 2): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (weights.length === 0 || sum <= 0) return weights.map(() => 0)

  const factor = 10 ** decimals
  const scaled = weights.map((w) => w * factor)
  const floors = scaled.map(Math.floor)
  let remainder = Math.round(100 * factor) - floors.reduce((a, b) => a + b, 0)

  const order = scaled
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac)

  for (let k = 0; k < order.length && remainder > 0; k++, remainder--) {
    floors[order[k].i] += 1
  }
  return floors.map((f) => f / factor)
}

type BasisKind = "holding" | "value" | "percent"
interface Basis {
  kind: BasisKind
  amount: number
}

function basisOf(item: PortfolioItem): Basis | null {
  if (isPositive(item.quantity) && isPositive(item.price)) {
    const amount = item.quantity * item.price
    return Number.isFinite(amount) ? { kind: "holding", amount } : null
  }
  if (isPositive(item.value)) return { kind: "value", amount: item.value }
  if (isPositive(item.percentage)) return { kind: "percent", amount: item.percentage }
  return null
}

export function buildPortfolio(entries: PortfolioEntry[]): PortfolioResult {
  const errors: PortfolioIssue[] = []
  const warnings: PortfolioIssue[] = []
  const seen = new Set<string>()
  const kept: { item: PortfolioItem; symbol: string; basis: Basis }[] = []
  let kind: BasisKind | null = null

  for (const { item, line } of entries) {
    const symbol = normalizeSymbol(item.symbol ?? "")

    if (!SYMBOL_RE.test(symbol)) {
      errors.push({ line, symbol, message: `Mã "${item.symbol}" không hợp lệ (chỉ chữ/số/._-, tối đa 12 ký tự)` })
      continue
    }
    if (seen.has(symbol)) {
      errors.push({ line, symbol, message: `Mã ${symbol} bị trùng — giữ dòng đầu, bỏ dòng này` })
      continue
    }
    const basis = basisOf(item)
    if (!basis) {
      errors.push({ line, symbol, message: `${symbol}: thiếu hoặc sai số lượng/giá (phải > 0)` })
      continue
    }
    if (kind && basis.kind !== kind) {
      errors.push({
        line,
        symbol,
        message: `${symbol}: không trộn dòng "%" với dòng "SL GIÁ" — giữ kiểu của dòng hợp lệ đầu tiên`,
      })
      continue
    }

    kind = basis.kind
    seen.add(symbol)
    kept.push({ item, symbol, basis })
  }

  const total = kept.reduce((s, k) => s + k.basis.amount, 0)
  const weights = roundWeights(kept.map((k) => (k.basis.amount / total) * 100))

  const items: PortfolioItem[] = kept.map((k, i) => ({
    ...k.item,
    symbol: k.symbol,
    name: k.item.name?.trim() || `${k.symbol} Stock`,
    percentage: weights[i],
    value: k.basis.kind === "percent" ? undefined : k.basis.amount,
    color: k.item.color ?? PALETTE[i % PALETTE.length],
  }))

  const inputPercentSum = kind === "percent" ? total : null
  if (inputPercentSum !== null && Math.abs(inputPercentSum - 100) > 0.005) {
    warnings.push({
      message: `Tổng % nhập = ${inputPercentSum.toFixed(2)}% ≠ 100% — đã chuẩn hóa về 100%`,
    })
  }

  return {
    items,
    totalValue: kind === "percent" ? 0 : total,
    inputPercentSum,
    errors,
    warnings,
  }
}

const toEntries = (items: PortfolioItem[]): PortfolioEntry[] => items.map((item) => ({ item }))

export function parsePortfolioInput(text: string, options: ParseOptions = {}): PortfolioResult {
  const empty: PortfolioResult = { items: [], totalValue: 0, inputPercentSum: null, errors: [], warnings: [] }
  if (!text || !text.trim()) return empty

  const lookup = new Map<string, StockData>()
  for (const s of options.stocks ?? EMPTY_STOCKS) {
    const sym = normalizeSymbol(s.symbol ?? "")
    if (sym && !lookup.has(sym)) lookup.set(sym, s)
  }

  const entries: PortfolioEntry[] = []
  const lineErrors: PortfolioIssue[] = []
  const lineWarnings: PortfolioIssue[] = []

  const readNumber = (token: string, label: string, line: number, symbol: string): number | null => {
    const parsed = parseNumber(token)
    if (!parsed) {
      lineErrors.push({ line, symbol, message: `${label} "${token}" không hợp lệ (chỉ nhận số dương)` })
      return null
    }
    if (parsed.note) lineWarnings.push({ line, symbol, message: parsed.note })
    return parsed.value
  }

  text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((rawLine, idx) => {
    const line = idx + 1
    const cleaned = rawLine
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/[:=;\t@×]/g, " ")
      .replace(/\s+%/g, "%")
      .trim()

    if (!cleaned || cleaned.startsWith("#") || cleaned.startsWith("//")) return

    const tokens = cleaned.split(/\s+/)
    const symbol = normalizeSymbol(tokens[0])

    if (tokens.length < 2 || tokens.length > 3) {
      lineErrors.push({ line, symbol, message: `Sai định dạng "${rawLine.trim()}" — dùng "MÃ SL GIÁ" hoặc "MÃ 30%"` })
      return
    }
    if (!SYMBOL_RE.test(symbol)) {
      lineErrors.push({ line, symbol, message: `Mã "${tokens[0]}" không hợp lệ (chỉ chữ/số/._-, tối đa 12 ký tự)` })
      return
    }

    const stock = lookup.get(symbol)
    const name = stock?.company_name?.trim() || `${symbol} Stock`

    if (tokens.length === 2 && tokens[1].endsWith("%")) {
      const pct = readNumber(tokens[1].slice(0, -1), "Tỷ lệ", line, symbol)
      if (pct === null) return
      if (pct > 100) {
        lineErrors.push({ line, symbol, message: `${symbol}: tỷ lệ phải trong khoảng (0, 100]%` })
        return
      }
      entries.push({ item: { symbol, name, percentage: pct }, line })
      return
    }

    if (tokens.slice(1).some((t) => t.includes("%"))) {
      lineErrors.push({ line, symbol, message: `${symbol}: số lượng/giá không được chứa "%"` })
      return
    }

    let price: number | null
    if (tokens.length === 2) {
      const looked = stock?.current_price
      if (!isPositive(looked)) {
        lineErrors.push({
          line,
          symbol,
          message: `${symbol}: thiếu giá — nhập "${symbol} SL GIÁ" hoặc "${symbol} 30%"`,
        })
        return
      }
      price = looked
    } else {
      price = readNumber(tokens[2], "Giá", line, symbol)
    }
    const quantity = readNumber(tokens[1], "Số lượng", line, symbol)
    if (quantity === null || price === null) return

    entries.push({ item: { symbol, name, quantity, price, percentage: 0 }, line })
  })

  const built = buildPortfolio(entries)
  const byLine = (a: PortfolioIssue, b: PortfolioIssue) => (a.line ?? 0) - (b.line ?? 0)
  return {
    ...built,
    errors: [...lineErrors, ...built.errors].sort(byLine),
    warnings: [...lineWarnings, ...built.warnings].sort(byLine),
  }
}

export function parsePortfolioText(text: string, options: ParseOptions = {}): PortfolioItem[] {
  return parsePortfolioInput(text, options).items
}

export function aggregateFromStocks(stocks: StockData[], limit = 5): PortfolioItem[] {
  if (!stocks || stocks.length === 0) return []

  const toItem = (s: StockData): PortfolioItem => ({
    symbol: s.symbol,
    name: s.company_name || `${s.symbol} Inc.`,
    quantity: s.quantity ?? 1,
    price: s.current_price,
    percentage: 0,
  })

  const valid = buildPortfolio(toEntries(stocks.map(toItem))).items

  const top = [...valid]
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    .slice(0, limit)
    .map((i) => ({ ...i, color: undefined }))

  return buildPortfolio(toEntries(top)).items
}

const formatPct = (n: number) => `${n.toFixed(2)}%`
const formatMoney = (n: number) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`

export function PortfolioChart({
  data,
  title = "Portfolio Allocation",
  description = "Tỉ lệ phân bổ danh mục cổ phiếu",
  availableStocks = EMPTY_STOCKS,
  interactive = true,
  showLegend = true,
  donut = true,
  className,
}: PortfolioChartProps) {
  const [sourceMode, setSourceMode] = React.useState<"text" | "website" | "manual">("text")
  const [inputText, setInputText] = React.useState<string>(DEFAULT_TEXT_INPUT)
  const [chartTitle, setChartTitle] = React.useState<string>(title)
  const [manualItems, setManualItems] = React.useState<PortfolioItem[]>(data || DEFAULT_PORTFOLIO)
  const [donutMode, setDonutMode] = React.useState<boolean>(donut)

  const parsedResult = React.useMemo(
    () => parsePortfolioInput(inputText, { stocks: availableStocks }),
    [inputText, availableStocks]
  )

  const fallbackResult = React.useMemo(
    () => buildPortfolio(toEntries(data || DEFAULT_PORTFOLIO)),
    [data]
  )

  const manualResult = React.useMemo(
    () => buildPortfolio(toEntries(manualItems)),
    [manualItems]
  )

  const usingFallback = sourceMode === "text" && parsedResult.items.length === 0
  const result: PortfolioResult =
    sourceMode === "text" ? (usingFallback ? fallbackResult : parsedResult) : manualResult
  const issues = sourceMode === "text" ? parsedResult : manualResult

  const chartData = React.useMemo(() => {
    return result.items.map((item, index) => ({
      ...item,
      color: item.color || PALETTE[index % PALETTE.length],
      fill: item.color || PALETTE[index % PALETTE.length],
    }))
  }, [result])

  const sumWeights = React.useMemo(
    () => result.items.reduce((acc, curr) => acc + curr.percentage, 0),
    [result]
  )
  const showInputSum = result.inputPercentSum !== null
  const shownSum = showInputSum ? (result.inputPercentSum as number) : sumWeights
  const sumOk = Math.abs(shownSum - 100) < 0.005
  const totalValue = result.totalValue

  const handleLoadFromWebsite = React.useCallback(() => {
    setSourceMode("website")
    if (availableStocks.length > 0) {
      const aggregated = aggregateFromStocks(availableStocks)
      if (aggregated.length === 0) return
      setManualItems(aggregated)
      const textFormatted = aggregated
        .map((i) => `${i.symbol} ${formatForInput(i.quantity ?? 1)} ${formatForInput(i.price ?? 0)}`)
        .join("\n")
      setInputText(textFormatted)
    }
  }, [availableStocks])

  const chartConfig = React.useMemo(() => {
    const config: ChartConfig = {
      percentage: { label: "Allocation %" },
    }
    chartData.forEach((item) => {
      config[item.symbol] = {
        label: `${item.symbol} (${item.name})`,
        color: item.color,
      }
    })
    return config
  }, [chartData])

  const renderIssue = (i: PortfolioIssue) => (i.line ? `Dòng ${i.line}: ` : "") + i.message
  const showIssueBox =
    issues.errors.length > 0 || issues.warnings.length > 0 || (usingFallback && inputText.trim().length > 0)

  return (
    <div className={cn("space-y-6 w-full max-w-2xl mx-auto", className)}>
      {}
      {interactive && (
        <Card className="border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">

                </CardTitle>
                <CardDescription className="text-xs">
                  Nhập thông số tùy chỉnh hoặc tự động tổng hợp từ website
                </CardDescription>
              </div>

              {}
              <div className="flex items-center gap-1 bg-slate-200/60 dark:bg-slate-800 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSourceMode("text")}
                  className={cn(
                    "px-2.5 py-1 text-xs font-semibold rounded-md transition-all",
                    sourceMode === "text"
                      ? "bg-white dark:bg-slate-900 text-blue-600 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  )}
                >
                  Tùy chỉnh
                </button>
                <button
                  type="button"
                  onClick={handleLoadFromWebsite}
                  className={cn(
                    "px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1",
                    sourceMode === "website" || sourceMode === "manual"
                      ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  )}
                >
                  <Sparkles className="h-3 w-3 text-amber-500" />
                  Từ Website
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            <div className="space-y-1">
              <Label htmlFor="chart-title-input" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Tạo biểu đồ:
              </Label>
              <Input
                id="chart-title-input"
                value={chartTitle}
                onChange={(e) => setChartTitle(e.target.value)}
                placeholder="Portfolio Allocation"
                className="bg-white dark:bg-slate-950 text-xs font-mono"
              />
            </div>

            {sourceMode === "text" ? (
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <Label htmlFor="chart-data-input" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Danh mục (MÃ SỐ_LƯỢNG GIÁ):
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setInputText(DEFAULT_TEXT_INPUT)}
                    className="text-[11px] text-muted-foreground hover:text-foreground h-5 px-1.5"
                  >
                    <RefreshCw className="h-3 w-3 mr-1" /> Mẫu ban đầu
                  </Button>
                </div>
                <textarea
                  id="chart-data-input"
                  rows={5}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={`AAPL 100 300\nMSFT 50 500\nVNM 1,000 65.5\nNVDA 20%`}
                  aria-invalid={issues.errors.length > 0}
                  className="w-full rounded-md border border-input bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono shadow-2xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                />
                <p className="text-[11px] text-muted-foreground">
                  Tỷ trọng = (SL × Giá) / Tổng giá trị. Dòng dạng <code>MÃ 30%</code> vẫn dùng được nhưng không trộn với dòng SL × Giá.
                </p>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Đã tổng hợp tỷ trọng từ dữ liệu Website ({chartData.length} mã cổ phiếu)
                  </span>
                  {availableStocks.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={handleLoadFromWebsite}
                      className="text-xs border-emerald-300 h-6"
                    >
                      Làm mới
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {chartData.map((item) => (
                    <Badge key={item.symbol} variant="outline" className="bg-white dark:bg-slate-900 text-xs font-mono">
                      {item.symbol}: <strong className="ml-1 text-emerald-600">{formatPct(item.percentage)}</strong>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {showIssueBox && (
              <div
                role="alert"
                className="space-y-1 rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20 p-2 text-[11px]"
              >
                {usingFallback && inputText.trim().length > 0 && (
                  <p className="flex items-start gap-1.5 text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                    Chưa có dòng hợp lệ — đang hiển thị danh mục mặc định.
                  </p>
                )}
                {issues.errors.slice(0, 5).map((e, i) => (
                  <p key={`e-${i}`} className="flex items-start gap-1.5 text-red-600 dark:text-red-400">
                    <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                    {renderIssue(e)}
                  </p>
                ))}
                {issues.errors.length > 5 && (
                  <p className="text-red-600 dark:text-red-400">… và {issues.errors.length - 5} lỗi khác</p>
                )}
                {issues.warnings.slice(0, 3).map((w, i) => (
                  <p key={`w-${i}`} className="text-amber-800 dark:text-amber-300">
                    ⚠ {renderIssue(w)}
                  </p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-[11px]">Kiểu biểu đồ:</span>
                <Button
                  type="button"
                  size="xs"
                  variant={donutMode ? "default" : "outline"}
                  onClick={() => setDonutMode(true)}
                  className="h-6 text-[11px]"
                >
                  Donut
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant={!donutMode ? "default" : "outline"}
                  onClick={() => setDonutMode(false)}
                  className="h-6 text-[11px]"
                >
                  Pie
                </Button>
              </div>

              <div className="flex items-center gap-1.5 text-muted-foreground font-mono text-[11px]">
                <span>{showInputSum ? "Tổng % nhập:" : "Tổng tỷ trọng:"}</span>
                <span
                  className={cn(
                    "font-bold px-1.5 py-0.5 rounded-sm",
                    sumOk
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  )}
                >
                  {formatPct(shownSum)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="flex flex-col shadow-xs border-slate-200 dark:border-slate-800">
        <CardHeader className="items-center pb-2 text-center">
          <CardTitle className="text-xl font-bold tracking-tight text-foreground">
            {chartTitle || title}
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            {description}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex-1 pb-4">
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[290px] w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const item = payload[0].payload as (PortfolioItem & { color: string })
                    return (
                      <div className="rounded-lg border border-border/50 bg-background px-3 py-2 shadow-xl text-xs space-y-1">
                        <div className="flex items-center gap-2 font-semibold">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.symbol}</span>
                          <span className="text-muted-foreground font-normal">
                            ({item.name})
                          </span>
                        </div>
                        <div className="flex justify-between items-center gap-4 text-muted-foreground">
                          <span>Tỷ trọng:</span>
                          <span className="font-bold text-foreground">
                            {formatPct(item.percentage)}
                          </span>
                        </div>
                        {item.quantity !== undefined && item.price !== undefined && (
                          <div className="flex justify-between items-center gap-4 text-muted-foreground">
                            <span>SL × Giá:</span>
                            <span className="font-mono text-foreground">
                              {item.quantity.toLocaleString()} × {formatMoney(item.price)}
                            </span>
                          </div>
                        )}
                        {item.value !== undefined && (
                          <div className="flex justify-between items-center gap-4 text-muted-foreground">
                            <span>Giá trị:</span>
                            <span className="font-mono font-medium text-foreground">
                              {formatMoney(item.value)}
                            </span>
                          </div>
                        )}
                      </div>
                    )
                  }}
                />
                <Pie
                  data={chartData}
                  dataKey="percentage"
                  nameKey="symbol"
                  cx="50%"
                  cy="50%"
                  innerRadius={donutMode ? 65 : 0}
                  outerRadius={95}
                  paddingAngle={donutMode ? 3 : 0}
                  strokeWidth={2}
                  stroke="var(--background)"
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.symbol} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </ChartContainer>

          {showLegend && (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 pt-4 border-t border-border/50">
              {chartData.map((item) => (
                <div
                  key={item.symbol}
                  className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold truncate text-foreground">
                      {item.symbol}
                    </span>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      {formatPct(item.percentage)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {totalValue > 0 && (
            <div className="mt-3 text-center text-xs text-muted-foreground">
              Tổng giá trị:{" "}
              <span className="font-bold font-mono text-foreground">
                {formatMoney(totalValue)}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default PortfolioChart