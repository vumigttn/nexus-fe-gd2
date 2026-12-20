import { NextRequest } from "next/server";
import {
  DEFAULT_ANALYTICS_SYMBOLS,
  DEMO_STOCK_PROFILES,
} from "@/lib/analytics-data";

export const dynamic = "force-dynamic";

const DEFAULT_BASE_PRICE = 150;
const MIN_TICK_INTERVAL_MS = 2000;
const MAX_TICK_INTERVAL_MS = 3000;
const WARMUP_POINT_COUNT = 6;
const WARMUP_STEP_MS = 3000;

function parseSymbols(request: NextRequest): string[] {
  const raw = request.nextUrl.searchParams.get("symbols");
  if (!raw) return DEFAULT_ANALYTICS_SYMBOLS;

  const parsed = raw
    .split(",")
    .map((item) => item.trim().toUpperCase())
    .filter((item) => item.length > 0 && item.length <= 16);

  return parsed.length > 0 ? Array.from(new Set(parsed)) : DEFAULT_ANALYTICS_SYMBOLS;
}

function nextRandomPrice(currentPrice: number): number {
  const deltaRatio = (Math.random() - 0.49) * 0.008;
  const next = Math.max(1, currentPrice * (1 + deltaRatio));
  return Number(next.toFixed(2));
}

export async function GET(request: NextRequest) {
  const symbols = parseSymbols(request);
  const encoder = new TextEncoder();

  const currentPrices = new Map<string, number>();
  for (const symbol of symbols) {
    const base = DEMO_STOCK_PROFILES[symbol]?.basePrice ?? DEFAULT_BASE_PRICE;
    currentPrices.set(symbol, base);
  }

  let timerId: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const cleanup = () => {
    closed = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enqueueTick = (symbol: string, price: number, time: string) => {
        if (closed) return;
        const payload = JSON.stringify({ symbol, price, time });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
      };

      const nowMs = Date.now();
      for (let step = WARMUP_POINT_COUNT - 1; step >= 0; step--) {
        const tickTime = new Date(nowMs - step * WARMUP_STEP_MS).toISOString();
        for (const symbol of symbols) {
          const prev = currentPrices.get(symbol) ?? DEFAULT_BASE_PRICE;
          const next = step === WARMUP_POINT_COUNT - 1 ? prev : nextRandomPrice(prev);
          currentPrices.set(symbol, next);
          enqueueTick(symbol, next, tickTime);
        }
      }

      const scheduleNextTick = () => {
        if (closed) return;
        const delayMs = Math.round(
          MIN_TICK_INTERVAL_MS +
            Math.random() * (MAX_TICK_INTERVAL_MS - MIN_TICK_INTERVAL_MS),
        );

        timerId = setTimeout(() => {
          if (closed) return;
          try {
            const tickTime = new Date().toISOString();
            for (const symbol of symbols) {
              const prev = currentPrices.get(symbol) ?? DEFAULT_BASE_PRICE;
              const next = nextRandomPrice(prev);
              currentPrices.set(symbol, next);
              enqueueTick(symbol, next, tickTime);
            }
            scheduleNextTick();
          } catch {
            cleanup();
          }
        }, delayMs);
      };

      scheduleNextTick();

      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Stream already closed by client disconnect
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
