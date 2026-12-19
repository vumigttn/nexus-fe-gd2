"use client";

import { useState } from "react";
import { AiTab } from "./ai-tab";
import { LiveTab } from "./live-tab";

type TabId = "ai" | "live";

const TABS: { id: TabId; label: string }[] = [
  { id: "ai", label: "Chatbot AI" },
  { id: "live", label: "Live Chat" },
];

export function ChatBox() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabId>("ai");

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {/* Cả hai tab luôn được mount (chỉ ẩn bằng CSS) để giữ nội dung chat khi chuyển tab hoặc đóng khung */}
      <div
        role="dialog"
        aria-label="Chat NEXUS"
        className={`absolute bottom-16 right-0 h-[520px] max-h-[calc(100vh-6rem)] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-xl dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${
          open ? "flex" : "hidden"
        }`}
      >
        <div role="tablist" className="grid grid-cols-2 border-b border-zinc-200 dark:border-zinc-700">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`chat-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`chat-panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`py-3 text-sm font-medium ${
                tab === t.id
                  ? "border-b-2 border-emerald-700 text-emerald-800 dark:text-emerald-300"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {TABS.map((t) => (
          <div
            key={t.id}
            role="tabpanel"
            id={`chat-panel-${t.id}`}
            aria-labelledby={`chat-tab-${t.id}`}
            className={`min-h-0 flex-1 ${tab === t.id ? "block" : "hidden"}`}
          >
            {t.id === "ai" ? <AiTab /> : <LiveTab active={open && tab === "live"} />}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Đóng chat" : "Mở chat"}
        aria-expanded={open}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700 text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />}
        </svg>
      </button>
    </div>
  );
}
