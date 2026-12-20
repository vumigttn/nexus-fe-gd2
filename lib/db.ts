import { Pool } from "pg";

// Dùng chung một Pool cho cả dự án. Khi chạy `next dev`, module bị nạp lại nhiều lần,
// nên giữ Pool trên globalThis để không mở thêm kết nối mỗi lần.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL, // ví dụ postgres://user:pass@host:5432/nexus?sslmode=require
    max: 5,
  });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;
