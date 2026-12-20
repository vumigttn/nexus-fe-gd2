import { expect, test } from "@playwright/test";
import { mockBackendApi } from "./fixtures/mock-api";

test.describe("ChatBox Thông Minh (AI Advisor & Live Chat)", () => {
  test("mở ChatBox, gửi câu hỏi cho Chatbot AI và nhận phản hồi", async ({ page }) => {
    const reply = "AAPL có xu hướng tăng tích cực (+1.51%), RSI ở vùng trung tính.";
    await mockBackendApi(page, { chatReply: reply });
    await page.goto("/stocks");

    // Mở khung chat
    await page.getByRole("button", { name: "Mở chat" }).click();
    const dialog = page.getByRole("dialog", { name: "Chat NEXUS" });
    await expect(dialog).toBeVisible();

    // Gửi câu hỏi
    const input = dialog.getByLabel("Tin nhắn cho chatbot");
    await input.fill("Phân tích giúp mình mã AAPL");
    await dialog.getByRole("button", { name: "Gửi" }).click();

    await expect(dialog).toContainText("Phân tích giúp mình mã AAPL");
    await expect(dialog).toContainText(reply);

    // Chuyển sang tab Live Chat rồi quay lại Chatbot AI -> nội dung vẫn được giữ nguyên
    await dialog.getByRole("tab", { name: "Live Chat" }).click();
    await expect(dialog.getByRole("tab", { name: "Live Chat" })).toHaveAttribute("aria-selected", "true");

    await dialog.getByRole("tab", { name: "Chatbot AI" }).click();
    await expect(dialog).toContainText(reply);

    // Đóng khung chat
    await page.getByRole("button", { name: "Đóng chat" }).click();
    await expect(dialog).toBeHidden();
  });

  test("khi API /api/chat lỗi hiện cảnh báo và giữ lại tin nhắn để gửi lại", async ({ page }) => {
    await mockBackendApi(page, { failChat: true });
    await page.goto("/stocks");

    await page.getByRole("button", { name: "Mở chat" }).click();
    const dialog = page.getByRole("dialog", { name: "Chat NEXUS" });

    const input = dialog.getByLabel("Tin nhắn cho chatbot");
    await input.fill("Đánh giá mã NVDA");
    await dialog.getByRole("button", { name: "Gửi" }).click();

    await expect(dialog.getByRole("alert")).toContainText("Hệ thống AI đang quá tải");
    // Giữ nguyên text trong input để người dùng không phải gõ lại
    await expect(input).toHaveValue("Đánh giá mã NVDA");
  });
});
