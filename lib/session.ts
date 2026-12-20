import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Phiên ẩn danh (chưa có đăng nhập): server cấp một mã ngẫu nhiên, ký bằng SESSION_SECRET và lưu trong
// cookie HttpOnly. Người dùng không thể tự đặt hay giả mã của người khác, khác với mã sinh từ trình duyệt.
// Giới hạn: xóa cookie/đổi trình duyệt là thành phiên mới, nên đây chỉ để chống giả mạo và chống spam cơ bản.
const COOKIE = "nexus_sid";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("Thiếu SESSION_SECRET (tối thiểu 16 ký tự) trong .env.local");
  return s;
}

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function getSessionId(): Promise<string> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (raw) {
    const [id, sig] = raw.split(".");
    if (id && sig && safeEqual(sig, sign(id))) return id;
  }
  const id = randomUUID();
  jar.set(COOKIE, `${id}.${sign(id)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}

// Mã công khai hiển thị cho người khác (và lưu trong database). Không suy ngược được ra mã phiên.
export const publicId = (sessionId: string) => sign(`pub:${sessionId}`).slice(0, 16);
