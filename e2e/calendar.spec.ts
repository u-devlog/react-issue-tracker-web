import { test, expect } from "@playwright/test";
test("업무 캘린더에서 월·날짜를 이동하고 이슈 상세를 연다", async ({
  page,
}) => {
  const base = {
    type: "TASK",
    createdBy: "user",
    assigneeId: null,
    priority: "HIGH",
    description: "일정 확인",
    createdAt: "2028-02-01T00:00:00Z",
    updatedAt: "2028-02-01T00:00:00Z",
  };
  const rows = [
    {
      ...base,
      id: "late",
      title: "지난 업무",
      status: "OPEN",
      dueDate: "2028-02-15",
    },
    {
      ...base,
      id: "review",
      title: "월말 검토",
      status: "IN_REVIEW",
      dueDate: "2028-02-29",
    },
    {
      ...base,
      id: "next",
      title: "다음 달 일정",
      status: "IN_PROGRESS",
      dueDate: "2028-03-01",
    },
  ];
  const queriedPages: number[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      path = u.pathname;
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
    if (path === "/api/v1/issues") return ok({ total: 0, items: [] });
    if (path === "/api/v1/notifications")
      return ok({ items: [], unreadCount: 0, hasMore: false });
    if (path === "/api/v1/issues/calendar") {
      const from = u.searchParams.get("from")!,
        to = u.searchParams.get("to")!,
        pageNumber = Number(u.searchParams.get("page"));
      if (from === "2028-02-01") {
        expect(to).toBe("2028-02-29");
        queriedPages.push(pageNumber);
      }
      const matching = rows.filter(
        (row) => row.dueDate >= from && row.dueDate <= to,
      );
      return ok({
        total: matching.length,
        pageNumber,
        pageSize: 1,
        items: matching.slice(pageNumber - 1, pageNumber),
      });
    }
    if (path.endsWith("/comments") || path.endsWith("/attachments"))
      return ok({ total: 0, pageNumber: 1, pageSize: 10, items: [] });
    return route.abort();
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByRole("button", { name: "업무 캘린더" }).click();
  await expect(page.getByRole("heading", { name: "2028년 2월" })).toBeVisible();
  const agenda = page.getByRole("region", { name: "선택 날짜 업무" });
  await expect(agenda.getByText("월말 검토", { exact: true })).toBeVisible();
  expect(queriedPages).toEqual([1, 2]);
  await page
    .getByRole("button", { name: "2028-02-15 업무 1건", exact: true })
    .click();
  await expect(agenda.getByText("기한 초과", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "월말 검토 검수 대기", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "이슈" });
  await expect(dialog.getByLabel("제목", { exact: true })).toHaveValue(
    "월말 검토",
  );
  await dialog.getByLabel("닫기").click();
  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(page.getByRole("heading", { name: "2028년 3월" })).toBeVisible();
  await expect(agenda.getByText("다음 달 일정", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "오늘", exact: true }).click();
  await expect(agenda.getByText("월말 검토", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  await page
    .getByRole("button", { name: "2028-02-15 업무 1건", exact: true })
    .click();
  await expect(agenda.getByText("지난 업무", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
