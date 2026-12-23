import { test, expect } from "@playwright/test";

test("날짜별 할 일을 추가하고 완료·수정·삭제한다", async ({ page }) => {
  type Item = {
    id: string;
    taskDate: string;
    title: string;
    isCompleted: boolean;
  };
  const items: Item[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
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
    if (path === "/api/v1/projects") return ok([]);
    if (path === "/api/v1/issues") return ok({ items: [], total: 0 });
    if (path === "/api/v1/notifications")
      return ok({ items: [], unreadCount: 0, hasMore: false });
    if (path === "/api/v1/checklist") {
      if (req.method() === "GET")
        return ok(
          items.filter(
            (item) => item.taskDate === url.searchParams.get("date"),
          ),
        );
      const row = { ...req.postDataJSON(), id: "task", isCompleted: false };
      items.push(row);
      return ok(row);
    }
    if (path === "/api/v1/checklist/task/complete") {
      items[0].isCompleted = req.postDataJSON().isCompleted;
      return ok(true);
    }
    if (path === "/api/v1/checklist/task") {
      if (req.method() === "PUT") items[0].title = req.postDataJSON().title;
      else if (req.method() === "DELETE") items.splice(0, 1);
      return ok(true);
    }
    return route.abort();
  });
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByRole("button", { name: "오늘 체크리스트" }).click();
  await page.getByLabel("할 일 입력").fill("업무 계획 작성");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "할 일", exact: true })
      .getByText("업무 계획 작성"),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "업무 계획 작성 완료" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  await page.getByRole("button", { name: "완료 1", exact: true }).click();
  await expect(page.getByText("업무 계획 작성", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "완료 1", exact: true }).click();
  await page.getByRole("button", { name: "다음 날짜" }).click();
  await expect(page.getByLabel("체크리스트 날짜")).toHaveValue("2028-03-01");
  await expect(page.getByText("업무 계획 작성", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "오늘", exact: true }).click();
  await page.getByRole("checkbox", { name: "업무 계획 작성 완료" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await page.getByRole("button", { name: "업무 계획 작성 수정" }).click();
  await page.getByLabel("할 일 수정").fill("업무 회고");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("업무 회고", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "업무 회고 삭제" }).click();
  await expect(page.getByText("업무 회고", { exact: true })).toHaveCount(0);
});
