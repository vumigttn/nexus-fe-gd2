import { pool } from "@/lib/db";

// Giới hạn tần suất lưu trong Postgres (bảng rate_limit_hits), nên đúng cả khi chạy nhiều instance serverless.
// Trả về true nếu được phép, và ghi nhận lượt này.
export async function rateLimit(key: string, max: number, windowSec: number): Promise<boolean> {
  const { rows } = await pool.query<{ count: string }>(
    `WITH ins AS (INSERT INTO rate_limit_hits (key) VALUES ($1))
     SELECT count(*) FROM rate_limit_hits
      WHERE key = $1 AND created_at > now() - make_interval(secs => $2::double precision)`,
    [key, windowSec],
  );
  if (Math.random() < 0.01) {
    // thỉnh thoảng dọn dữ liệu cũ
    void pool.query("DELETE FROM rate_limit_hits WHERE created_at < now() - interval '1 day'").catch(() => {});
  }
  return Number(rows[0].count) < max; // đếm các lượt TRƯỚC lượt này
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
