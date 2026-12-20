import { expect, test } from "@playwright/test";
import { mockBackendApi } from "./fixtures/mock-api";

test.describe("Dashboard & Quản lý danh sách cổ phiếu", () => {
  test("trang chủ (/) hiển thị KPI tổng quan và bảng cổ phiếu", async ({ page }) => {
    await mockBackendApi(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Thị Trường Cổ Phiếu Mỹ" })).toBeVisible();
    await expect(page.getByText("12 Mã", { exact: true })).toBeVisible();
    await expect(page.getByText("NVDA").first()).toBeVisible();
    await expect(page.getByText("TSLA").first()).toBeVisible();

    // Bảng cổ phiếu mặc định hiển thị 5 dòng (page_size=5) trên tổng 12 mã -> 3 trang
    await expect(page.locator("tbody tr")).toHaveCount(5);
    await expect(page.getByText("12 mã - Trang 1 / 3")).toBeVisible();
  });

  test("trang /dashboard hiển thị trạng thái dữ liệu (Data Health) và bảng cổ phiếu", async ({ page }) => {
    await mockBackendApi(page, { healthStatus: "healthy" });
    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Thị Trường Cổ Phiếu Mỹ" })).toBeVisible();
    await expect(page.getByText("3024")).toBeVisible();
    await expect(page.getByText("2026-12-18")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(5);
  });

  test("tìm kiếm cổ phiếu có debounce và lọc đúng kết quả", async ({ page }) => {
    const { paginatedRequests } = await mockBackendApi(page);
    await page.goto("/stocks");

    await expect(page.locator("tbody tr")).toHaveCount(5);
    const countBefore = paginatedRequests.length;

    const searchInput = page.getByLabel("Mã hoặc tên công ty");
    await searchInput.fill("NVDA");

    // Sau debounce (~250ms), bảng chỉ còn đúng dòng NVDA
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody")).toContainText("NVDA");
    await expect(page.locator("tbody")).toContainText("NVIDIA Corporation");
    expect(paginatedRequests.length - countBefore).toBeLessThanOrEqual(2);
  });

  test("lọc theo Biến động giá (Tăng giá / Giảm giá / Tất cả)", async ({ page }) => {
    await mockBackendApi(page);
    await page.goto("/stocks");

    const gainersBtn = page.getByRole("button", { name: /Tăng giá/ });
    await gainersBtn.click();
    await expect(gainersBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("6 mã - Trang 1 / 2")).toBeVisible();
    await expect(page.locator("tbody")).not.toContainText("TSLA");

    const losersBtn = page.getByRole("button", { name: /Giảm giá/ });
    await losersBtn.click();
    await expect(losersBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("5 mã - Trang 1 / 1")).toBeVisible();
    await expect(page.locator("tbody")).toContainText("TSLA");
    await expect(page.locator("tbody")).not.toContainText("NVDA");
  });

  test("lọc theo Ngành, Sắp xếp, Phân trang và Xóa bộ lọc", async ({ page }) => {
    await mockBackendApi(page);
    await page.goto("/stocks");

    // Lọc ngành Technology (5 mã)
    await page.getByLabel("Ngành").selectOption("Technology");
    await expect(page.getByText("5 mã - Trang 1 / 1")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(5);

    // Sắp xếp theo Giá (cao - thấp): META ($512.00) phải đứng đầu
    await page.getByLabel("Sắp xếp").selectOption("price:desc");
    await expect(page.locator("tbody tr").first()).toContainText("META");

    // Xóa bộ lọc -> quay về toàn bộ 12 mã (mặc định 5 dòng/trang -> 3 trang)
    await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
    await expect(page.getByText("12 mã - Trang 1 / 3")).toBeVisible();

    // Bấm chuyển sang Trang 2 rồi quay lại Trang 1
    await page.getByRole("button", { name: "Sau" }).click();
    await expect(page.getByText("12 mã - Trang 2 / 3")).toBeVisible();
    await expect(page.getByRole("button", { name: "Trang 2" })).toHaveAttribute("aria-current", "page");

    await page.getByRole("button", { name: "Trước" }).click();
    await expect(page.getByText("12 mã - Trang 1 / 3")).toBeVisible();

    // Đổi số dòng mỗi trang = 10 -> còn 2 trang, hiển thị 10 dòng
    await page.getByLabel("Số dòng mỗi trang").selectOption("10");
    await expect(page.getByText("12 mã - Trang 1 / 2")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(10);
  });

  test("EmptyState: tìm mã không tồn tại hiện thông báo và nút Thử lại khôi phục danh sách", async ({ page }) => {
    await mockBackendApi(page);
    await page.goto("/stocks");

    await page.getByLabel("Mã hoặc tên công ty").fill("KHONGTONTAI999");

    await expect(page.getByRole("status")).toContainText("Không tìm thấy cổ phiếu phù hợp.");
    const retryBtn = page.getByRole("button", { name: "Thử lại" });
    await expect(retryBtn).toBeVisible();

    // Bấm Thử lại -> xóa bộ lọc/từ khóa và hiển thị lại bảng cổ phiếu
    await retryBtn.click();
    await expect(page.getByLabel("Mã hoặc tên công ty")).toHaveValue("");
    await expect(page.locator("tbody tr")).toHaveCount(5);
  });

  test("ErrorState: khi API lỗi hiện cảnh báo và bấm Thử lại để tải lại thành công", async ({ page }) => {
    let shouldFail = true;
    await mockBackendApi(page, { failPaginated: () => shouldFail });
    await page.goto("/stocks");

    const alert = page.getByRole("alert").filter({ hasText: "Không tải được danh sách cổ phiếu." });
    await expect(alert).toBeVisible();

    // Cho API phục hồi rồi bấm Thử lại
    shouldFail = false;
    await alert.getByRole("button", { name: "Thử lại" }).click();

    await expect(page.locator("tbody tr")).toHaveCount(5);
    await expect(page.locator("tbody")).toContainText("AAPL");
  });

  test("LoadingState: hiển thị trạng thái đang tải (aria-busy) khi API phản hồi chậm", async ({ page }) => {
    await mockBackendApi(page, { paginatedDelayMs: 600 });
    await page.goto("/stocks");

    await expect(page.locator('[aria-busy="true"]')).toBeVisible();
    await expect(page.locator('[aria-busy="false"]')).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(5);
  });
});
