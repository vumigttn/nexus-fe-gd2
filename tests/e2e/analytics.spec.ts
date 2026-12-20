import { expect, test } from "@playwright/test";
import { mockBackendApi } from "./fixtures/mock-api";

test.describe("Trang Phân tích & Biểu đồ (/analytics)", () => {
  test("hiển thị đầy đủ biểu đồ và đổi khung thời gian (30 / 90 / 252 ngày)", async ({ page }) => {
    const { analyticsRequests } = await mockBackendApi(page);
    await page.goto("/analytics");

    await expect(
      page.getByRole("heading", { name: "Phân Tích Tài Chính & Lợi Nhuận Tích Lũy" }),
    ).toBeVisible();
    await expect(page.getByText("Mã Benchmark:")).toBeVisible();
    await expect(page.getByText("Dữ liệu mẫu offline")).toHaveCount(0);

    // Chuyển khung thời gian sang 30 ngày -> gọi lại API với days=30
    await page.getByRole("button", { name: "30 ngày" }).click();
    await expect
      .poll(() => analyticsRequests.some((u) => u.searchParams.get("days") === "30"))
      .toBeTruthy();

    // Chuyển sang 90 ngày -> gọi lại API với days=90
    await page.getByRole("button", { name: "90 ngày" }).click();
    await expect
      .poll(() => analyticsRequests.some((u) => u.searchParams.get("days") === "90"))
      .toBeTruthy();
  });

  test("tự động chuyển sang chế độ dữ liệu mẫu offline khi Backend analytics lỗi", async ({ page }) => {
    await mockBackendApi(page, { failAnalytics: true });
    await page.goto("/analytics");

    await expect(
      page.getByText("Dữ liệu mẫu offline (Backend chưa kết nối)"),
    ).toBeVisible();
    // Trang vẫn render bình thường không bị trắng/crash
    await expect(
      page.getByRole("heading", { name: "Phân Tích Tài Chính & Lợi Nhuận Tích Lũy" }),
    ).toBeVisible();
  });
});
