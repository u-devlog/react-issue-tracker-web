import { expect, test } from "@playwright/test";

test("이슈 목록은 상세 저장 뒤 첫 페이지로 돌아가고 필터를 유지한다", async ({
  page,
}) => {
  let lastList = new URLSearchParams();
  let savedTitle = "";
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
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
      case "/api/v1/projects":
        return ok([]);
      case "/api/v1/notifications":
        return ok({ unreadCount: 0, hasMore: false, items: [] });
      case "/api/v1/issues": {
        lastList = url.searchParams;
        const secondPage = lastList.get("page") === "2";
        return ok({
          total: 11,
          items: [
            {
              id: secondPage ? "second" : "first",
              title: secondPage ? "두 번째 페이지 이슈" : "첫 페이지 이슈",
              createdBy: "user",
              type: "TASK",
              status: "OPEN",
              priority: "HIGH",
              createdAt: "2026-12-30T00:00:00Z",
              updatedAt: "2026-12-30T00:00:00Z",
            },
          ],
        });
      }
      case "/api/v1/issues/second":
        savedTitle = request.postDataJSON().title;
        return ok(true);
      case "/api/v1/issues/second/comments":
      case "/api/v1/issues/second/attachments":
        return ok({ total: 0, items: [] });
      default:
        return route.abort();
    }
  });

  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("test-only-password");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "업무 메뉴" });
  await page.getByLabel("검색", { exact: true }).fill("이슈");
  await page.getByLabel("우선순위", { exact: true }).selectOption("HIGH");
  await page.getByLabel("정렬", { exact: true }).selectOption("asc");
  await page.getByRole("button", { name: "다음", exact: true }).click();
  await page.getByRole("button", { name: /두 번째 페이지 이슈/ }).click();
  expect(lastList.get("page")).toBe("2");
  expect(lastList.get("sortBy")).toBe("dueDate");
  expect(lastList.get("sortOrder")).toBe("asc");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("제목", { exact: true }).fill("이슈 제목 수정");
  await dialog.getByRole("button", { name: "저장", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /첫 페이지 이슈/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "이전", exact: true }),
  ).toBeDisabled();
  await expect.poll(() => lastList.get("page")).toBe("1");
  expect(savedTitle).toBe("이슈 제목 수정");
  expect(lastList.get("keyword")).toBe("이슈");
  expect(lastList.get("priority")).toBe("HIGH");
  expect(lastList.get("sortOrder")).toBe("asc");

  await nav.getByRole("button", { name: "내 담당 이슈", exact: true }).click();
  await expect.poll(() => lastList.get("assignedToMe")).toBe("true");
  await nav.getByRole("button", { name: "휴지통", exact: true }).click();
  await expect.poll(() => lastList.get("deletedOnly")).toBe("true");
  expect(lastList.get("assignedToMe")).toBeNull();
  expect(lastList.get("sortBy")).toBe("updatedAt");
  await expect(page.getByRole("button", { name: "새 이슈" })).toHaveCount(0);
});
