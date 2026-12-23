import { test, expect } from "@playwright/test";

test("로그인 후 만료 토큰을 갱신하고 등록한 이슈를 목록에 표시한다", async ({
  page,
}) => {
  test.setTimeout(60000);
  let refreshCount = 0;
  let read = false;
  let attached = false;
  const items: Record<string, unknown>[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const ok = (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
    if (path === "/api/v1/auth/login" && req.method() === "POST")
      return ok({ accessToken: "expired", refreshToken: "original" });
    if (path === "/api/v1/auth/refresh" && req.method() === "POST") {
      expect(req.postDataJSON()).toEqual({ refreshToken: "original" });
      refreshCount++;
      return ok({ accessToken: "renewed", refreshToken: "rotated" });
    }
    if (req.headers().authorization !== "Bearer renewed")
      return route.fulfill({ status: 401 });
    if (path === "/api/v1/users/me")
      return ok({ id: "user", name: "테스터", role: "USER" });
    if (path === "/api/v1/notifications") {
      return ok({
        unreadCount: read ? 0 : 1,
        hasMore: false,
        items: [
          {
            id: "notice",
            issueId: "issue",
            title: "로그인 화면 개선",
            kind: "COMMENT",
            createdAt: "2026-12-16T00:00:00Z",
            isRead: read,
          },
        ],
      });
    }
    if (
      path === "/api/v1/notifications/notice/read" &&
      req.method() === "PATCH"
    ) {
      read = true;
      return ok(true);
    }
    if (path === "/api/v1/issues/issue/status" && req.method() === "PATCH") {
      items[0].status = req.postDataJSON().status;
      return ok(true);
    }
    if (path === "/api/v1/issues/issue") return ok(items[0]);
    if (path === "/api/v1/issues/issue/attachments") {
      const attachment = {
        id: "file",
        uploaderId: "user",
        fileName: "notes.txt",
        contentType: "text/plain",
        size: 5,
        createdAt: "2026-12-16T00:00:00Z",
      };
      if (req.method() === "POST") {
        expect(req.headers()["content-type"]).toContain("multipart/form-data");
        attached = true;
        return ok(attachment);
      }
      return ok({
        total: attached ? 1 : 0,
        pageNumber: 1,
        pageSize: 10,
        items: attached ? [attachment] : [],
      });
    }
    if (path === "/api/v1/issues/issue/attachments/file") {
      if (req.method() === "DELETE") {
        attached = false;
        return ok(true);
      }
      return route.fulfill({ contentType: "text/plain", body: "notes" });
    }
    if (path === "/api/v1/issues/issue/comments")
      return ok({ total: 0, items: [] });
    if (path === "/api/v1/checklist")
      return ok([
        {
          id: "task",
          taskDate: "2028-02-29",
          title: "개인 할 일",
          isCompleted: false,
        },
      ]);
    if (path === "/api/v1/issues/dashboard") {
      const page = { pageNumber: 1, pageSize: 5, total: 0, items: [] };
      return ok({
        total: 1,
        open: 1,
        inProgress: 0,
        inReview: 0,
        done: 0,
        completionRate: 0,
        overdue: { ...page, total: 1, items },
        upcoming: page,
      });
    }
    if (path === "/api/v1/projects") return ok([]);
    if (path === "/api/v1/issues") {
      if (req.method() === "POST") {
        const row = {
          ...req.postDataJSON(),
          id: "issue",
          createdBy: "user",
          requester: {
            id: "user",
            name: "테스터",
            email: "demo@example.invalid",
          },
          updatedAt: "2026-12-16T00:00:00Z",
        };
        items.push(row);
        return ok(row);
      }
      const filter = new URL(req.url()).searchParams.get("status");
      const rows = items.filter((row) => !filter || row.status === filter);
      return ok({ items: rows, total: rows.length });
    }
    return route.abort();
  });
  await page.clock.setFixedTime(new Date(2028, 1, 29, 12));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("test-only-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByText("새 이슈를 등록해 보세요.")).toBeVisible();
  await page.getByRole("button", { name: "새 이슈" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("제목", { exact: true }).fill("로그인 화면 개선");
  const date = dialog.getByLabel("마감일", { exact: true });
  const badge = dialog.locator(".deadline");
  await date.fill("2028-03-04");
  await expect(badge).toHaveClass(/muted/);
  await date.fill("2028-03-03");
  await expect(badge).toContainText("D-3");
  await expect(badge).toHaveClass(/soon/);
  await date.fill("2028-02-29");
  await expect(badge).toContainText("오늘 마감");
  await date.fill("2028-02-28");
  await expect(badge).toHaveClass(/late/);
  await expect(
    dialog.locator('select[name="status"] option[value="DONE"]'),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: "등록" }).click();
  await expect(page.locator(".issue .deadline")).toContainText("기한 초과");
  await expect(
    page.getByRole("button", { name: /로그인 화면 개선/ }),
  ).toBeVisible();
  await expect(page.locator(".issue")).toContainText("업무요청자 · 테스터");
  await expect(page.locator(".issue")).toContainText("업무담당자 · 미지정");
  await expect(page.locator(".issue")).not.toContainText("@");
  expect(items).toHaveLength(1);
  await page.getByLabel("알림, 읽지 않음 1개").click();
  await page.getByText("업무에 댓글이 작성되었습니다.").click();
  await expect(dialog.getByLabel("제목", { exact: true })).toHaveValue(
    "로그인 화면 개선",
  );
  await expect(page.getByLabel("알림, 읽지 않음 0개")).toBeAttached();
  await expect(dialog.locator(".issue-info")).toContainText(
    "테스터 (demo@example.invalid) · 나",
  );
  await expect(dialog.locator(".issue-info")).toContainText("업무담당자");
  await expect(date).toHaveValue("2028-02-28");
  if (!attached) {
    const section = dialog.getByRole("region", { name: "첨부파일" });
    await section.getByLabel("첨부파일 선택").setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("notes"),
    });
    await section.getByRole("button", { name: "첨부", exact: true }).click();
    await expect(section.getByText("notes.txt", { exact: true })).toBeVisible();
    const download = page.waitForEvent("download");
    await section.getByRole("button", { name: "notes.txt 다운로드" }).click();
    expect((await download).suggestedFilename()).toBe("notes.txt");
    page.once("dialog", (d) => d.accept());
    await section.getByRole("button", { name: "notes.txt 삭제" }).click();
    await expect(section.getByText("notes.txt", { exact: true })).toHaveCount(
      0,
    );
  }
  await dialog.getByRole("button", { name: "마감일 해제" }).click();
  await expect(date).toHaveValue("");
  await expect(badge).toHaveCount(0);
  await dialog.getByLabel("닫기").click();
  await page.getByRole("button", { name: "대시보드" }).click();
  for (const [label, status] of [
    ["진행 중 0건 보기", "IN_PROGRESS"],
    ["검수 대기 0건 보기", "IN_REVIEW"],
    ["완료 0건 보기", "DONE"],
    ["대기 1건 보기", "OPEN"],
    ["전체 이슈 1건 보기", ""],
  ]) {
    await page.getByRole("button", { name: label }).click();
    await expect(page.getByLabel("상태", { exact: true })).toHaveValue(status);
    await expect(page.locator(".issue")).toHaveCount(
      status === "" || status === "OPEN" ? 1 : 0,
    );
    await page.getByRole("button", { name: "대시보드" }).click();
  }
  await expect(page.getByRole("img", { name: "완료율 0%" })).toBeVisible();
  const todayTasks = page.getByRole("region", {
    name: "오늘 할 일",
    exact: true,
  });
  await expect(
    todayTasks.getByText("개인 할 일", { exact: true }),
  ).toBeVisible();
  await expect(
    todayTasks.getByText("로그인 화면 개선", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("region", { name: "기한 초과" })
    .getByText("로그인 화면 개선")
    .click();
  await expect(dialog.locator(".issue-info")).toContainText(
    "테스터 (demo@example.invalid) · 나",
  );
  await expect(dialog.locator(".issue-info")).toContainText("업무담당자");
  await expect(date).toHaveValue("2028-02-28");
  await dialog.getByLabel("닫기").click();
  await page.getByRole("button", { name: "칸반 보드" }).click();
  const column = (name: string) =>
    page.getByRole("region", { name, exact: true });
  const title = "로그인 화면 개선";
  const start = await column("대기").getByText(title).boundingBox();
  const end = await column("진행 중").boundingBox();
  await page.mouse.move(start!.x + 10, start!.y + 5);
  await page.mouse.down();
  await page.mouse.move(end!.x + 60, end!.y + 80, { steps: 15 });
  await page.mouse.up();
  await expect(column("진행 중").getByText(title)).toBeVisible();
  const progress = column("진행 중");
  await progress.getByRole("button", { name: "진행 중 접기" }).click();
  await expect(progress.getByText(title)).toBeHidden();
  await expect(progress.getByRole("heading")).toContainText("1");
  await expect(
    progress.getByRole("button", { name: "진행 중 펼치기" }),
  ).toHaveAttribute("aria-expanded", "false");
  await progress.getByRole("button", { name: "진행 중 펼치기" }).click();
  await expect(progress.getByText(title)).toBeVisible();

  await page.getByLabel(title + " 상태").selectOption("IN_REVIEW");
  await column("검수 대기").getByText(title).click();
  await dialog.getByRole("button", { name: "검수 승인", exact: true }).click();
  await expect(dialog.locator('select[name="status"]')).toHaveValue("DONE");
  expect(refreshCount).toBe(1);
});
