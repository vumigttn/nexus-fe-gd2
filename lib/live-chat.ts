export type LiveMessage = {
  id: string;
  authorId: string;
  author: string;
  tag: string; // mã cổ phiếu, bắt buộc
  text: string;
  ts: number; // mili giây
};

export type LiveTransport = {
  send: (m: LiveMessage) => Promise<void>; // ném lỗi nếu server từ chối
  close: () => void;
};

const POLL_MS = 3000;

// Live chat qua PostgreSQL: gửi bằng POST, nhận bằng cách hỏi server mỗi vài giây (polling).
// Cách này chạy được trên Vercel (không cần WebSocket) và có sẵn lịch sử tin nhắn.
// Khi cần realtime thật sự, thay hàm này bằng Ably/Pusher/Supabase Realtime nhưng giữ
// nguyên kiểu LiveTransport thì live-tab.tsx không phải sửa.
export function connectLiveChat(onMessage: (m: LiveMessage) => void): LiveTransport {
  let lastTs: number | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function poll() {
    if (!document.hidden) {
      try {
        const url = lastTs === null ? "/api/live-chat" : `/api/live-chat?after=${lastTs}`;
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok && !stopped) {
          const data = (await res.json()) as { messages: LiveMessage[] };
          for (const m of data.messages) {
            onMessage(m); // nơi nhận tự loại tin trùng theo id
            lastTs = Math.max(lastTs ?? 0, m.ts);
          }
        }
      } catch {
        // mất mạng tạm thời: lần poll sau thử lại
      }
    }
    if (!stopped) timer = setTimeout(poll, POLL_MS);
  }
  void poll();

  return {
    async send(m) {
      const res = await fetch("/api/live-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(m),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Không gửi được tin nhắn.");
      }
    },
    close() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
