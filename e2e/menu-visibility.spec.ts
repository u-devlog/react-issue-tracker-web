import { expect, test } from "@playwright/test";

test("사이드바 표시 설정을 계정별로 저장하고 숨긴 메뉴를 복원한다", async ({
  page,
}) => {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const ok = (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
    switch (new URL(request.url()).pathname) {
      case "/api/v1/auth/login":
        return ok({
          accessToken: request.postDataJSON().email,
          refreshToken: "test",
        });
      case "/api/v1/auth/logout":
        return ok(true);
      case "/api/v1/users/me": {
        const admin =
          request.headers().authorization === "Bearer admin@example.invalid";
        return ok({
          id: admin ? "admin" : "user",
          name: admin ? "관리자" : "테스터",
          email: admin ? "admin@example.invalid" : "user@example.invalid",
          role: admin ? "ADMIN" : "USER",
        });
      }
      case "/api/v1/issues":
        return ok({ items: [], total: 0 });
      case "/api/v1/projects":
        return ok([]);
      case "/api/v1/notifications":
        return ok({ items: [], unreadCount: 0, hasMore: false });
      default:
        return route.abort();
    }
  });

  const nav = page.getByRole("navigation", { name: "업무 메뉴" });
  const report = nav.getByRole("button", { name: "업무 리포트", exact: true });
  const roles = nav.getByRole("button", { name: "권한 관리", exact: true });
  const reportSetting = page.getByRole("checkbox", {
    name: "업무 리포트",
    exact: true,
  });
  async function login(email: string) {
    await page.getByLabel("이메일").fill(email);
    await page.getByLabel("비밀번호").fill("example-test");
    await page.getByRole("button", { name: "로그인", exact: true }).click();
  }
  async function settings() {
    await page.getByLabel("내 계정", { exact: true }).click();
    await page.getByRole("button", { name: "마이페이지", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "마이페이지" }),
    ).toBeVisible();
  }

  await page.goto("/");
  await login("user@example.invalid");
  await expect(report).toBeVisible();
  await expect(roles).toHaveCount(0);
  await settings();
  await expect(page.getByRole("checkbox", { name: "권한 관리" })).toHaveCount(
    0,
  );
  await reportSetting.uncheck();
  await expect(report).toHaveCount(0);
  await page.reload();
  await expect(nav).toBeVisible();
  await expect(report).toHaveCount(0);
  await settings();
  await expect(reportSetting).not.toBeChecked();

  await page.getByLabel("내 계정", { exact: true }).click();
  await page.getByRole("button", { name: "로그아웃" }).click();
  await login("admin@example.invalid");
  await expect(report).toBeVisible();
  await expect(roles).toBeVisible();
  await settings();
  await expect(reportSetting).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "권한 관리" })).toBeChecked();

  await page.getByLabel("내 계정", { exact: true }).click();
  await page.getByRole("button", { name: "로그아웃" }).click();
  await login("user@example.invalid");
  await settings();
  await expect(reportSetting).not.toBeChecked();
  await reportSetting.check();
  await expect(report).toBeVisible();
});
