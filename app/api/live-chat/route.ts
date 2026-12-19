import { pool } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSessionId, publicId } from "@/lib/session";
import type { LiveMessage } from "@/lib/live-chat";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TAG_RE = /^[A-Z.]{1,10}$/;
const NAME_RE = /^[\p{L}\p{N} _.-]{2,20}$/u;

type Row = { id: string; authorId: string; author: string; tag: string; text: string; ts: string };

const toMessage = (r: Row): LiveMessage => ({ ...r, ts: Number(r.ts) });

const COLUMNS = `id, author_id AS "authorId", author, tag, text,
  floor(extract(epoch from created_at) * 1000)::bigint AS ts`;

// GET /api/live-chat            -> 50 tin gần nhất
// GET /api/live-chat?after=<ms> -> tin từ mốc đó trở đi (client tự loại tin trùng theo id).
// ts được làm tròn xuống (floor) để lần hỏi sau với ">=" không bao giờ bỏ sót tin cùng mili giây.
export async function GET(request: Request) {
  const afterParam = new URL(request.url).searchParams.get("after");
  const after = afterParam === null ? null : Number(afterParam);
  if (after !== null && !Number.isFinite(after)) {
    return Response.json({ error: "Tham số không hợp lệ." }, { status: 400 });
  }

  const { rows } =
    after === null
      ? await pool.query<Row>(
          `SELECT id, "authorId", author, tag, text, ts FROM
             (SELECT ${COLUMNS}, created_at FROM live_chat_messages
               ORDER BY created_at DESC LIMIT 50) t ORDER BY created_at ASC`,
        )
      : await pool.query<Row>(
          `SELECT ${COLUMNS} FROM live_chat_messages
             WHERE created_at >= to_timestamp($1::double precision / 1000.0)
             ORDER BY created_at ASC LIMIT 100`,
          [after],
        );

  return Response.json({ messages: rows.map(toMessage) });
}

export async function POST(request: Request) {
  const sid = await getSessionId();
  // Tối đa 10 tin / 30 giây cho mỗi phiên, 40 tin / 30 giây cho mỗi địa chỉ IP
  if (!(await rateLimit(`live:sid:${sid}`, 10, 30)) || !(await rateLimit(`live:ip:${clientIp(request)}`, 40, 30))) {
    return Response.json({ error: "Bạn gửi quá nhanh, đợi vài giây rồi thử lại nhé." }, { status: 429 });
  }

  const b = (await request.json().catch(() => null)) as Partial<LiveMessage> | null;
  const id = String(b?.id ?? "");
  const authorId = publicId(sid); // luôn lấy từ phiên do server cấp, bỏ qua mọi giá trị client gửi lên
  const author = String(b?.author ?? "").trim();
  const tag = String(b?.tag ?? "").toUpperCase();
  const text = String(b?.text ?? "").trim();

  // Kiểm tra ở server: không tin giao diện (người dùng có thể gọi API trực tiếp)
  if (!UUID_RE.test(id) || text.length < 1 || text.length > 500) {
    return Response.json({ error: "Tin nhắn không hợp lệ." }, { status: 400 });
  }
  if (!NAME_RE.test(author)) {
    return Response.json({ error: "Tên hiển thị cần 2-20 ký tự (chữ, số, dấu cách, _ . -)." }, { status: 400 });
  }
  if (!TAG_RE.test(tag)) {
    return Response.json({ error: "Bạn cần chọn mã cổ phiếu để gắn tag." }, { status: 400 });
  }

  try {
    await pool.query(
      `INSERT INTO live_chat_messages (id, author_id, author, tag, text)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
      [id, authorId, author, tag, text],
    );
    return Response.json({ ok: true });
  } catch (err) {
    if ((err as { code?: string }).code === "23503") {
      return Response.json({ error: "Mã cổ phiếu không tồn tại." }, { status: 400 });
    }
    console.error("Lỗi khi lưu tin nhắn live chat", err);
    return Response.json({ error: "Không gửi được tin nhắn, thử lại nhé." }, { status: 500 });
  }
}
