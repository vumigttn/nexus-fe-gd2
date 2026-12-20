# Kiểm thử tự động giao diện (Playwright E2E) – Nexus Frontend

Bộ test Playwright kiểm thử tự động các luồng chính trên giao diện Nexus.
Mặc định test giả lập API backend ở tầng mạng trình duyệt nên **chạy được ngay mà không cần bật PostgreSQL/FastAPI hay Gemini API key**.

## Chạy trên máy

```bash
npm install
npx playwright install chromium   # chỉ cần chạy 1 lần đầu
npm run test:e2e                  # chạy toàn bộ test tự động
npm run test:e2e:report           # mở báo cáo HTML chi tiết
```

Nếu muốn chạy kiểm thử vào một môi trường đã deploy sẵn:

```bash
PLAYWRIGHT_BASE_URL=https://your-deployed-url.com npm run test:e2e
```

## Chạy tự động trên GitHub

File `.github/workflows/ci.yml` tự động chạy TypeScript check (`tsc --noEmit`), build Next.js (`npm run build`), và toàn bộ test Playwright mỗi lần push hoặc mở Pull Request. Báo cáo HTML & JUnit XML được tải lên ở mục **Artifacts** trong tab **Actions**.

## Các kịch bản kiểm thử

| File | Luồng kiểm thử |
|---|---|
| `tests/e2e/dashboard.spec.ts` | Trang chủ `/`, `/dashboard`, `/stocks`: KPI cards, Data Health, tìm kiếm có debounce, lọc Tăng/Giảm, lọc Ngành, Sắp xếp, Phân trang, Xóa bộ lọc, `EmptyState` + nút Thử lại, `ErrorState` + retry, `LoadingState` skeleton |
| `tests/e2e/analytics.spec.ts` | Trang `/analytics`: tải biểu đồ, đổi khung thời gian (`30` / `90` / `252` ngày), fallback chế độ dữ liệu mẫu offline khi BE lỗi |
| `tests/e2e/chatbox.spec.ts` | `ChatBox`: mở/đóng hộp thoại, gửi câu hỏi AI và nhận phản hồi, giữ tin nhắn khi chuyển tab `Chatbot AI` ↔ `Live Chat`, báo lỗi & giữ input khi API lỗi |
