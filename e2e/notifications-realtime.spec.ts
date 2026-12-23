import { test, expect, type WebSocketRoute } from "@playwright/test";

test("실시간 알림 수신과 재연결 시 최신 알림을 조회한다", async ({ page }) => {
  let unread = 0;
  let issueFetches = 0;
  let refreshes = 0;
  const sockets: WebSocketRoute[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const ok = (data: unknown) =>
      route.fulfill({ json: { success: true, data } });
    if (path === "/api/v1/auth/login")
      return ok({
        accessToken: "demo",
        refreshToken: "test",
        expiresAtUtc: "2028-02-29T12:01:00Z",
      });
    if (path === "/api/v1/auth/refresh") {
      expect(req.postDataJSON()).toEqual({ refreshToken: "test" });
      refreshes++;
      return ok({
        accessToken: "renewed",
        refreshToken: "rotated",
        expiresAtUtc: "2028-02-29T12:16:00Z",
      });
    }
    if (path === "/api/v1/users/me")
      return ok({
        id: "user",
        name: "테스터",
        email: "demo@example.invalid",
        role: "USER",
      });
    if (path === "/api/v1/projects") return ok([]);
    if (path === "/api/v1/issues") {
      issueFetches++;
      return ok({ total: 0, items: [] });
    }
    if (path === "/api/v1/checklist") return ok([]);
    if (path === "/api/v1/notifications")
      return ok({
        unreadCount: unread,
        hasMore: false,
        items: unread
          ? [
              {
                id: "notice",
                issueId: "issue",
                kind: "ASSIGNED",
                title: "테스트 업무",
                createdAt: "2026-12-21T00:00:00Z",
                isRead: false,
              },
            ]
          : [],
      });
    if (path === "/api/v1/hubs/notifications/negotiate") {
      expect(req.headers().authorization).toBe(
        refreshes ? "Bearer renewed" : "Bearer demo",
      );
      return route.fulfill({
        json: {
          negotiateVersion: 1,
          connectionId: "connection",
          connectionToken: "token",
          availableTransports: [
            { transport: "WebSockets", transferFormats: ["Text", "Binary"] },
          ],
        },
      });
    }
    return route.abort();
  });
  await page.routeWebSocket("**/api/v1/hubs/notifications?**", (socket) => {
    socket.onMessage((message) => {
      if (typeof message === "string" && message.includes('"protocol"')) {
        socket.send("{}\u001e");
        sockets.push(socket);
      }
    });
  });
  await page.clock.setFixedTime(new Date("2028-02-29T12:00:00Z"));
  await page.goto("/");
  await page.getByLabel("이메일").fill("demo@example.invalid");
  await page.getByLabel("비밀번호").fill("example-test");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect.poll(() => sockets.length).toBe(1);
  await expect.poll(() => issueFetches).toBeGreaterThan(0);
  const previousFetches = issueFetches;
  sockets[0].send('{"type":1,"target":"IssuesChanged","arguments":[]}\u001e');
  await expect.poll(() => issueFetches).toBeGreaterThan(previousFetches);
  const emit = () =>
    sockets
      .at(-1)!
      .send('{"type":1,"target":"NotificationsChanged","arguments":[]}\u001e');
  unread = 1;
  emit();
  await expect(
    page.getByRole("button", { name: "알림, 읽지 않음 1개" }),
  ).toBeVisible();
  emit();
  await page.getByRole("button", { name: "알림, 읽지 않음 1개" }).click();
  await expect(page.getByText("테스트 업무", { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "오늘 체크리스트" }).click();
  await expect(
    page.getByRole("button", { name: "알림, 읽지 않음 1개" }),
  ).toBeVisible();
  expect(sockets.length).toBe(1);
  unread = 2;
  await page.clock.setFixedTime(new Date("2028-02-29T12:02:00Z"));
  sockets[0].close({ code: 1012, reason: "reconnect test" });
  await expect.poll(() => sockets.length).toBe(2);
  expect(refreshes).toBe(1);
  await expect(
    page.getByRole("button", { name: "알림, 읽지 않음 2개" }),
  ).toBeVisible();
});
