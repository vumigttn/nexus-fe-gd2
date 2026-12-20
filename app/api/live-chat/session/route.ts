import { getSessionId, publicId } from "@/lib/session";

// Cho trình duyệt biết mã công khai của chính mình (để nhận ra tin nhắn của mình).
export async function GET() {
  return Response.json({ id: publicId(await getSessionId()) });
}
