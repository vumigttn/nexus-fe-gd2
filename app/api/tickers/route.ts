import { listTickers } from "@/lib/stocks";

export async function GET() {
  return Response.json({ tickers: await listTickers() });
}
