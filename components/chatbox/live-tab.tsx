"use client";

import { FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { connectLiveChat, type LiveMessage, type LiveTransport } from "@/lib/live-chat";
import type { Ticker } from "@/lib/stocks";

type Item = { msg: LiveMessage; mine: boolean };

// Biệt danh lưu trong localStorage (chưa có đăng nhập). Danh tính thật do server cấp qua cookie phiên.
const NAME_KEY = "nexus-nickname";
const NAME_EVENT = "nexus-nickname-change";
const NAME_RE = /^[\p{L}\p{N} _.-]{2,20}$/u;

function subscribeName(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(NAME_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(NAME_EVENT, cb);
  };
}
function readName(): string | null {
  try {
    return localStorage.getItem(NAME_KEY);
  } catch {
    return null;
  }
}
function writeName(name: string | null) {
  try {
    if (name) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    /* trình duyệt chặn localStorage: bỏ qua */
  }
  window.dispatchEvent(new Event(NAME_EVENT));
}

const shortId = (id: string) => `#${id.slice(0, 4)}`;

export function LiveTab({ active }: { active: boolean }) {
  const nickname = useSyncExternalStore(subscribeName, readName, () => null);
  const [draftName, setDraftName] = useState("");
  const [myId, setMyId] = useState<string | null>(null);
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [messages, setMessages] = useState<Item[]>([]);
  const [tag, setTag] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState(""); // ở chế độ chọn tag: mã đang gõ; sau khi có tag: nội dung tin
  const transport = useRef<LiveTransport | null>(null);
  const chips = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/tickers")
      .then((r) => r.json())
      .then((d: { tickers: Ticker[] }) => setTickers(d.tickers))
      .catch(() => setTickers([]));
  }, []);

  // Chỉ kết nối (và hỏi server định kỳ) khi người dùng đang mở tab Live Chat và đã có biệt danh
  const ready = active && !!nickname;
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let t: LiveTransport | null = null;

    fetch("/api/live-chat/session")
      .then((r) => r.json())
      .then((d: { id: string }) => {
        if (cancelled) return;
        setMyId(d.id);
        t = connectLiveChat((m) =>
          setMessages((prev) =>
            prev.some((i) => i.msg.id === m.id)
              ? prev // đã có (tin của chính mình đã hiện sẵn lúc gửi)
              : [...prev, { msg: m, mine: m.authorId === d.id }],
          ),
        );
        transport.current = t;
      })
      .catch(() => setError("Không kết nối được live chat."));

    return () => {
      cancelled = true;
      t?.close();
      transport.current = null;
    };
  }, [ready]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const suggestions = useMemo(() => {
    if (tag) return [];
    const q = value.trim().toLowerCase();
    if (!q) return tickers;
    return tickers.filter(
      (t) => t.symbol.toLowerCase().startsWith(q) || t.name.toLowerCase().includes(q),
    );
  }, [tickers, value, tag]);

  function pickTag(symbol: string) {
    setTag(symbol);
    setValue("");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!tag) {
      // Chưa có tag: Enter chỉ chọn tag khi chỉ còn đúng một gợi ý
      if (suggestions.length === 1) pickTag(suggestions[0].symbol);
      return;
    }
    const text = value.trim();
    if (!text || !nickname) return;
    if (!myId || !transport.current) {
      setError("Chưa kết nối live chat, đợi một chút rồi thử lại.");
      return;
    }
    const msg: LiveMessage = {
      id: crypto.randomUUID(),
      authorId: myId, // chỉ để hiện tạm; server luôn ghi đè bằng mã từ phiên của nó
      author: nickname,
      tag,
      text,
      ts: Date.now(),
    };
    const sentTag = tag;

    setMessages((prev) => [...prev, { msg, mine: true }]);
    setError(null);
    setTag(null); // mỗi tin nhắn phải chọn lại tag
    setValue("");

    try {
      await transport.current.send(msg);
    } catch (err) {
      // Server từ chối: gỡ tin vừa hiện và trả lại nội dung để người dùng gửi lại
      setMessages((prev) => prev.filter((i) => i.msg.id !== msg.id));
      setTag(sentTag);
      setValue(text);
      setError(err instanceof Error ? err.message : "Không gửi được tin nhắn.");
    }
  }

  if (!nickname) {
    const name = draftName.trim();
    return (
      <form
        className="flex h-full flex-col justify-center gap-3 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (NAME_RE.test(name)) writeName(name);
        }}
      >
        <label htmlFor="nexus-nick" className="text-sm font-medium">
          Chọn tên hiển thị để tham gia thảo luận
        </label>
        <input
          id="nexus-nick"
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          maxLength={20}
          placeholder="Ví dụ: Lan, Minh_VN"
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          2-20 ký tự (chữ, số, dấu cách, _ . -). Mỗi người có thêm một mã ngắn đi kèm tên để không ai giả danh được bạn.
        </p>
        <button
          type="submit"
          disabled={!NAME_RE.test(name)}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Vào chat
        </button>
      </form>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-1.5 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
        <span>
          Bạn là <b className="text-zinc-900 dark:text-zinc-100">{nickname}</b> {myId && shortId(myId)}
        </span>
        <button type="button" onClick={() => writeName(null)} className="underline">
          Đổi tên
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
        {messages.length === 0 && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Chưa có tin nhắn. Chọn một mã cổ phiếu để bắt đầu thảo luận.
          </p>
        )}
        {messages.map(({ msg: m, mine }) => (
          <div key={m.id} className={`flex gap-2 ${mine ? "flex-row-reverse" : ""}`}>
            <div
              aria-hidden
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold dark:bg-zinc-700"
            >
              {m.author.slice(0, 1).toUpperCase()}
            </div>
            <div className={`max-w-[80%] ${mine ? "items-end text-right" : ""}`}>
              <p className="mb-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {m.author} {shortId(m.authorId)}
              </p>
              <div
                className={`inline-block rounded-2xl px-3 py-2 text-left text-sm ${
                  mine
                    ? "bg-emerald-700 text-white"
                    : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                }`}
              >
                <span className="mr-2 rounded bg-black/15 px-1.5 py-0.5 text-xs font-semibold">@{m.tag}</span>
                <span className="whitespace-pre-wrap break-words">{m.text}</span>
              </div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="border-t border-zinc-200 dark:border-zinc-700">
        {!tag && (
          <div className="flex items-center gap-1 px-2 pt-2">
            <div ref={chips} className="flex flex-1 gap-2 overflow-x-auto pb-2" role="list" aria-label="Gợi ý mã cổ phiếu">
              {suggestions.length === 0 && (
                <span className="py-1 text-xs text-zinc-500">Không có mã nào khớp.</span>
              )}
              {suggestions.map((t) => (
                <button
                  key={t.symbol}
                  type="button"
                  role="listitem"
                  title={t.name}
                  onClick={() => pickTag(t.symbol)}
                  className="shrink-0 rounded-full border border-emerald-700 px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
                >
                  @{t.symbol}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Xem thêm mã"
              onClick={() => chips.current?.scrollBy({ left: 160, behavior: "smooth" })}
              className="mb-2 h-7 w-7 shrink-0 rounded-full border border-zinc-300 text-sm dark:border-zinc-600"
            >
              →
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="mx-2 mt-2 rounded-lg bg-red-100 px-3 py-2 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
            {error}
          </p>
        )}
        <form onSubmit={onSubmit} className="flex items-center gap-2 p-2">
          {tag ? (
            <button
              type="button"
              onClick={() => setTag(null)}
              aria-label={`Bỏ tag ${tag}, chọn mã khác`}
              className="shrink-0 rounded bg-emerald-700 px-2 py-1 text-xs font-semibold text-white"
            >
              @{tag} ✕
            </button>
          ) : (
            <span aria-hidden className="shrink-0 pl-1 text-lg font-semibold text-emerald-700">
              @
            </span>
          )}
          <input
            value={value}
            onChange={(e) =>
              setValue(tag ? e.target.value : e.target.value.replace(/^@/, "").replace(/[^A-Za-z. ]/g, ""))
            }
            maxLength={tag ? 500 : 20}
            placeholder={tag ? "Soạn tin tại đây" : "Nhập mã để gắn tag, ví dụ AAPL"}
            aria-label={tag ? "Nội dung tin nhắn" : "Mã cổ phiếu cần gắn tag"}
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          />
          <button
            type="submit"
            disabled={!tag || !value.trim()}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Gửi
          </button>
        </form>
      </div>
    </div>
  );
}
