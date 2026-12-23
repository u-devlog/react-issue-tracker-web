import { test, expect } from "@playwright/test";
test("프로젝트 등록·연결·화면별 필터 및 보관을 처리한다", async ({ page }) => {
  const projects: {
    id: string;
    name: string;
    description: string;
    archivedAt: string | null;
    canManage: boolean;
    total: number;
    open: number;
    inProgress: number;
    inReview: number;
    done: number;
  }[] = [];
  const rows: Record<string, unknown>[] = [];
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
    if (path === "/api/v1/notifications")
      return ok({ items: [], unreadCount: 0, hasMore: false });
    if (path === "/api/v1/projects") {
      if (req.method() === "POST") {
        projects.push({
          ...req.postDataJSON(),
          id: "project",
          archivedAt: null,
          canManage: true,
          total: 0,
          open: 0,
          inProgress: 0,
          inReview: 0,
          done: 0,
        });
        return ok("project");
      }
      return ok(
        projects.map((p) => ({
          ...p,
          total: rows.filter((r) => r.projectId === p.id).length,
          open: rows.filter((r) => r.projectId === p.id).length,
        })),
      );
    }
    if (path === "/api/v1/projects/project") {
      Object.assign(projects[0], req.postDataJSON());
      return ok(true);
    }
    if (path === "/api/v1/projects/project/archive") {
      projects[0].archivedAt = req.postDataJSON().archived
        ? "2028-02-29T00:00:00Z"
        : null;
      return ok(true);
    }
    if (path === "/api/v1/issues" || path === "/api/v1/issues/calendar") {
      if (req.method() === "POST") {
        const input = req.postDataJSON();
        rows.push({
          ...input,
          id: "issue" + rows.length,
          createdBy: "user",
          projectName: projects.find((p) => p.id === input.projectId)?.name,
          createdAt: "2028-02-29T00:00:00Z",
          updatedAt: "2028-02-29T00:00:00Z",
        });
        return ok(rows.at(-1));
      }
      const project = u.searchParams.get("projectId"),
        status = u.searchParams.get("status");
      const result = rows.filter(
        (r) =>
          (!project || r.projectId === project) &&
          (!status || r.status === status),
      );
      return ok({
        total: result.length,
        items: result,
        pageNumber: 1,
        pageSize: 100,
      });
    }
    return route.abort();
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await page.getByRole("button", { name: "프로젝트 관리" }).click();
  await page.getByRole("button", { name: "새 프로젝트", exact: true }).click();
  await page.getByLabel("프로젝트 이름").fill("웹 개발");
  await page.getByRole("button", { name: "등록", exact: true }).click();
  const project = page.getByRole("region", { name: "웹 개발", exact: true });
  await expect(project).toBeVisible();
  await page.getByRole("button", { name: "웹 개발 수정" }).click();
  await page.getByLabel("프로젝트 설명").fill("프로젝트 소개");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(project.getByText("프로젝트 소개")).toBeVisible();
  await page.getByRole("button", { name: "웹 개발 업무 보기" }).click();
  await expect(page.getByLabel("프로젝트 필터")).toHaveValue("project");
  for (const [title, id] of [
    ["프로젝트 업무", "project"],
    ["일반 업무", ""],
  ]) {
    await page.getByRole("button", { name: "새 이슈" }).click();
    const dialog = page.getByRole("dialog", { name: "이슈" });
    await dialog.getByLabel("제목", { exact: true }).fill(title);
    await dialog.getByLabel("마감일", { exact: true }).fill("2028-02-29");
    await dialog.getByLabel("프로젝트", { exact: true }).selectOption(id);
    await dialog.getByRole("button", { name: "등록", exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.locator(".issue")).toHaveCount(1);
  await page.getByRole("button", { name: "칸반 보드" }).click();
  await page.getByLabel("프로젝트 필터").selectOption("project");
  await expect(page.getByText("프로젝트 업무", { exact: true })).toBeVisible();
  await expect(page.getByText("일반 업무", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "업무 캘린더" }).click();
  await page.getByLabel("프로젝트 필터").selectOption("project");
  const agenda = page.getByRole("region", { name: "선택 날짜 업무" });
  await expect(
    agenda.getByText("프로젝트 업무", { exact: true }),
  ).toBeVisible();
  await expect(agenda.getByText("일반 업무", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "프로젝트 관리" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "웹 개발 보관" }).click();
  await expect(project).toHaveCount(0);
  await page.getByRole("button", { name: "보관됨 1" }).click();
  await expect(project).toBeVisible();
  await page.getByRole("button", { name: "웹 개발 복구" }).click();
  await expect(project).toHaveCount(0);
});
