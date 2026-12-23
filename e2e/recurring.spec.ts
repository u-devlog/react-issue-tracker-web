import { test, expect } from "@playwright/test";
test("반복 업무 일정 등록·수정·중지·재개를 관리한다", async ({ page }) => {
  const schedules: Record<string, unknown>[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const ok = (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
    if (path === "/api/v1/auth/login")
      return ok({ accessToken: "demo", refreshToken: "test" });
    if (path === "/api/v1/users/me")
      return ok({
        id: "user",
        name: "테스터",
        email: "demo@example.invalid",
        role: "USER",
      });
    if (path === "/api/v1/issues") return ok({ total: 0, items: [] });
    if (path === "/api/v1/projects") return ok([]);
    if (path === "/api/v1/notifications")
      return ok({ items: [], unreadCount: 0, hasMore: false });
    if (path === "/api/v1/recurring-tasks") {
      if (req.method() === "POST") {
        schedules.push({
          ...req.postDataJSON(),
          id: "schedule",
          ownerId: "user",
          active: true,
          nextDate: "2028-02-29",
        });
        return ok("schedule");
      }
      return ok(schedules);
    }
    if (path === "/api/v1/recurring-tasks/schedule") {
      Object.assign(schedules[0], req.postDataJSON());
      return ok(true);
    }
    if (path === "/api/v1/recurring-tasks/schedule/active") {
      schedules[0].active = req.postDataJSON().active;
      return ok(true);
    }
    return route.abort();
  });
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByRole("button", { name: "반복 업무", exact: true }).click();
  await page.getByRole("button", { name: "새 반복 업무", exact: true }).click();
  await page.getByLabel("반복 업무 제목").fill("월간 보고서");
  await page.getByLabel("반복 주기").selectOption("MONTHLY");
  await expect(page.getByLabel("시작일")).toHaveValue("2028-02-29");
  await page.getByRole("button", { name: "등록", exact: true }).click();
  const card = page.getByRole("article", { name: "월간 보고서", exact: true });
  await expect(card).toContainText("매월");
  await expect(card).toContainText("2028-02-29");
  await page.getByRole("button", { name: "월간 보고서 수정" }).click();
  await page.getByLabel("반복 주기").selectOption("WEEKLY");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(card).toContainText("매주");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "월간 보고서 중지" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "중지 1", exact: true }).click();
  await expect(card).toContainText("중지됨");
  await page.getByRole("button", { name: "월간 보고서 재개" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "활성 1", exact: true }).click();
  await expect(card).toBeVisible();
});
