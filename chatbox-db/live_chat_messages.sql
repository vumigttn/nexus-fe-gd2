-- Chạy một lần trên database của NEXUS.
-- Giả định bảng stocks có PRIMARY KEY (hoặc UNIQUE) trên cột symbol.
CREATE TABLE IF NOT EXISTS live_chat_messages (
  id         uuid PRIMARY KEY,
  author_id  text NOT NULL,
  author     text NOT NULL,
  -- Khóa ngoại: database tự từ chối tin nhắn có tag không tồn tại trong bảng stocks
  tag        text NOT NULL REFERENCES stocks(symbol),
  text       text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS live_chat_messages_created_at_idx ON live_chat_messages (created_at);
