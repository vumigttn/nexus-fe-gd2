import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, findSymbols, loadStocks } from "@/lib/chat-context";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSessionId } from "@/lib/session";

const client = new Anthropic(); // đọc ANTHROPIC_API_KEY từ .env.local
const MODEL = "claude-sonnet-5-5";
const MAX_HISTORY = 20;
const MAX_CHARS = 1500;
const DAILY_LIMIT = Number(process.env.CHAT_DAILY_LIMIT ?? 2000); // trần toàn site mỗi ngày, để chặn hóa đơn API vượt tầm kiểm soát

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { messages?: unknown } | null;
  const raw = Array.isArray(body?.messages) ? body.messages : [];

  const history: Msg[] = [];
  for (const m of raw.slice(-MAX_HISTORY)) {
    const role = (m as Msg)?.role;
    const content = String((m as Msg)?.content ?? "").trim().slice(0, MAX_CHARS);
    if ((role === "user" || role === "assistant") && content) history.push({ role, content });
  }
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") {
    return Response.json({ error: "Tin nhắn không hợp lệ." }, { status: 400 });
  }

  try {
    const sid = await getSessionId();
    if (!(await rateLimit(`chat:sid:${sid}`, 8, 60)) || !(await rateLimit(`chat:ip:${clientIp(request)}`, 20, 60))) {
      return Response.json({ error: "Bạn hỏi hơi nhanh, đợi một chút rồi thử lại nhé." }, { status: 429 });
    }
    if (!(await rateLimit("chat:global", DAILY_LIMIT, 86400))) {
      return Response.json({ error: "Chatbot đã hết lượt hỏi hôm nay, bạn quay lại vào ngày mai nhé." }, { status: 429 });
    }

    const userTexts = history.filter((m) => m.role === "user").map((m) => m.content);
    const symbols = await findSymbols(userTexts.slice(-3));
    const stocks = await loadStocks(symbols);

    const resp = await client.messages.create({
      model: MODEL,
      max_tokens: 800,
      system: buildSystemPrompt(stocks, new Date().toISOString().slice(0, 10)),
      messages: history,
    });
    const block = resp.content.find((b) => b.type === "text");
    return Response.json({ reply: block && block.type === "text" ? block.text : "" });
  } catch (err) {
    console.error("Lỗi khi gọi Claude API", err);
    return Response.json({ error: "Bot đang bận, bạn thử lại sau nhé." }, { status: 500 });
  }
}
