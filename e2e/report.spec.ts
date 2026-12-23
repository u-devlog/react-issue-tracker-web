import { test, expect } from "@playwright/test";

test("업무 리포트 기간·프로젝트·담당자 필터 및 통계를 확인한다", async ({
  page,
}) => {
  const empty = {
    total: 0,
    open: 0,
    inProgress: 0,
    inReview: 0,
    done: 0,
    overdue: 0,
    completionRate: 0,
  };
  const all = {
    total: 4,
    open: 1,
    inProgress: 1,
    inReview: 0,
    done: 2,
    overdue: 1,
    completionRate: 50,
  };
  const filtered = {
    total: 1,
    open: 0,
    inProgress: 0,
    inReview: 0,
    done: 1,
    overdue: 0,
    completionRate: 100,
  };
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const ok = (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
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
      case "/api/v1/issues/report": {
        const counts =
          url.searchParams.get("from") === "2028-02-23"
            ? empty
            : url.searchParams.has("projectId") &&
                url.searchParams.has("assigneeId")
              ? filtered
              : all;
        return ok({
          summary: counts,
          projects: counts.total
            ? [{ id: "project", name: "운영 프로젝트", counts }]
            : [],
          assignees: counts.total
            ? [{ id: "worker", name: "개발자1", counts }]
            : [],
          assigneeOptions: counts.total
            ? [{ id: "worker", name: "개발자1" }]
            : [],
        });
      }
      default:
        return route.abort();
    }
  });
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByRole("button", { name: "업무 리포트", exact: true }).click();
  await expect(page.getByLabel("시작일")).toHaveValue("2028-02-01");
  await expect(page.getByLabel("종료일")).toHaveValue("2028-02-29");
  await expect(page.getByRole("region", { name: "등록 업무" })).toContainText(
    "4",
  );
  await expect(page.getByRole("region", { name: "완료 업무" })).toContainText(
    "2",
  );
  await expect(page.getByRole("region", { name: "완료율" })).toContainText(
    "50",
  );
  await expect(
    page.getByRole("region", { name: "기한 초과", exact: true }),
  ).toContainText("1");
  await expect(
    page.getByRole("region", { name: "프로젝트별 업무 현황" }),
  ).toContainText("운영 프로젝트");
  await expect(
    page.getByRole("region", { name: "담당자별 업무 현황" }),
  ).toContainText("개발자1");
  await page.getByLabel("프로젝트 필터").selectOption("project");
  await page.getByLabel("업무담당자 필터").selectOption("worker");
  await expect(page.getByRole("region", { name: "완료율" })).toContainText(
    "100",
  );
  await page.getByRole("button", { name: "최근 7일" }).click();
  await expect(page.getByLabel("시작일")).toHaveValue("2028-02-23");
  await expect(page.getByRole("region", { name: "등록 업무" })).toContainText(
    "0",
  );
  await expect(page.getByText("조회된 업무가 없습니다.").first()).toBeVisible();
  await page.getByLabel("종료일").fill("2028-02-22");
  await expect(page.getByRole("alert")).toContainText(
    "조회 기간을 확인해주세요.",
  );
});
