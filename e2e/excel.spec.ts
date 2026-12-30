import { test, expect } from "@playwright/test";

test("업무 목록과 리포트에서 현재 필터로 엑셀을 다운로드한다", async ({
  page,
}) => {
  const exports: URL[] = [];
  let fail = false;
  const summary = {
    total: 1,
    open: 1,
    inProgress: 0,
    inReview: 0,
    done: 0,
    overdue: 0,
    completionRate: 0,
  };
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const ok = (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
    if (url.pathname.endsWith("/export")) {
      exports.push(url);
      if (fail) return route.fulfill({ status: 500, json: { success: false } });
      return route.fulfill({
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body: Buffer.from("test workbook"),
      });
    }
    switch (url.pathname) {
      case "/api/v1/auth/login":
        return ok({ accessToken: "demo", refreshToken: "test" });
      case "/api/v1/users/me":
        return ok({
          id: "user",
          name: "테스터",
          email: "demo@example.invalid",
          role: "USER",
        });
      case "/api/v1/issues":
        return ok({ total: 0, items: [] });
      case "/api/v1/projects":
        return ok([{ id: "project", name: "운영 프로젝트" }]);
      case "/api/v1/notifications":
        return ok({ items: [], unreadCount: 0, hasMore: false });
      case "/api/v1/issues/report":
        return ok({
          summary,
          projects: [],
          assignees: [],
          assigneeOptions: [{ id: "worker", name: "개발자1" }],
        });
      default:
        return route.abort();
    }
  });

  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  const excel = page.getByRole("button", { name: "엑셀 다운로드" });
  async function download(name: string) {
    const promise = page.waitForEvent("download");
    await excel.click();
    expect((await promise).suggestedFilename()).toBe(name);
  }

  await page.getByLabel("검색", { exact: true }).fill("보고서");
  await page.getByLabel("상태", { exact: true }).selectOption("OPEN");
  await page.getByLabel("우선순위", { exact: true }).selectOption("HIGH");
  await page.getByLabel("프로젝트 필터").selectOption("project");
  await page.getByLabel("정렬", { exact: true }).selectOption("asc");
  fail = true;
  await excel.click();
  await expect(page.getByRole("alert")).toContainText(
    "엑셀 다운로드에 실패했습니다",
  );
  fail = false;
  await download("issues.xlsx");
  const list = exports.at(-1)!;
  expect(list.pathname).toBe("/api/v1/issues/export");
  expect(Object.fromEntries(list.searchParams)).toEqual({
    keyword: "보고서",
    status: "OPEN",
    priority: "HIGH",
    projectId: "project",
    sortBy: "dueDate",
    sortOrder: "asc",
  });

  await page.getByRole("button", { name: "내 담당 이슈", exact: true }).click();
  await download("my-issues.xlsx");
  expect(exports.at(-1)!.searchParams.get("assignedToMe")).toBe("true");

  await page.getByRole("button", { name: "업무 리포트", exact: true }).click();
  await page.getByLabel("프로젝트 필터").selectOption("project");
  await page.getByLabel("업무담당자 필터").selectOption("worker");
  await download("work-report-2028-02-01-2028-02-29.xlsx");
  const report = exports.at(-1)!;
  expect(report.pathname).toBe("/api/v1/issues/report/export");
  expect(Object.fromEntries(report.searchParams)).toEqual({
    from: "2028-02-01",
    to: "2028-02-29",
    projectId: "project",
    assigneeId: "worker",
  });
});
