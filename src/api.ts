import axios from "axios";
import { QueryClient } from "@tanstack/react-query";
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
export const api = axios.create({ baseURL: "/api/v1", timeout: 15000 });
type Tokens = {
  accessToken: string;
  refreshToken: string;
  expiresAtUtc?: string;
};
let tokens: Tokens | null = JSON.parse(
  sessionStorage.getItem("session") || "null",
);
export const signedIn = () => !!tokens;
function save(next: Tokens) {
  tokens = next;
  sessionStorage.setItem("session", JSON.stringify(next));
}
export async function login(
  input: Record<string, FormDataEntryValue>,
  register: boolean,
) {
  if (register) await api.post("/auth/register", input);
  save(
    (
      await api.post("/auth/login", {
        email: input.email,
        password: input.password,
      })
    ).data.data,
  );
}
function clear() {
  tokens = null;
  sessionStorage.removeItem("session");
  cache.clear();
  window.dispatchEvent(new Event("signed-out"));
}
let refreshing: Promise<void> | undefined;

function refreshAccessToken(): Promise<void> {
  if (refreshing) return refreshing;
  const current = tokens;
  if (!current) return Promise.reject(new Error("Session expired."));
  refreshing = api
    .post("/auth/refresh", { refreshToken: current.refreshToken })
    .then((r) => {
      if (tokens === current) save(r.data.data);
    })
    .catch((error) => {
      if (
        tokens === current &&
        axios.isAxiosError(error) &&
        [400, 401, 403].includes(error.response?.status ?? 0)
      )
        clear();
      throw error;
    })
    .finally(() => {
      refreshing = undefined;
    });
  return refreshing;
}

export async function realtimeAccessToken(): Promise<string> {
  if (refreshing) await refreshing;
  if (!tokens) throw new Error("Session expired.");
  if (
    tokens.expiresAtUtc &&
    Date.parse(tokens.expiresAtUtc) <= Date.now() + 30000
  )
    await refreshAccessToken();
  if (!tokens) throw new Error("Session expired.");
  return tokens.accessToken;
}
export async function logout() {
  await refreshing?.catch(() => {});
  const refreshToken = tokens?.refreshToken;
  clear();
  if (refreshToken)
    await api.post("/auth/logout", { refreshToken }).catch(() => {});
}
api.interceptors.request.use((config) => {
  if (tokens && !config.url?.startsWith("/auth/"))
    config.headers.Authorization = "Bearer " + tokens.accessToken;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    if (
      !tokens ||
      error.response?.status !== 401 ||
      !config?.headers.Authorization ||
      config.retried
    )
      throw error;
    config.retried = true;
    // Requests that failed together share one refresh token rotation.
    if (config.headers.Authorization === "Bearer " + tokens.accessToken) {
      await refreshAccessToken();
    }
    if (!tokens) throw error;
    return api.request(config);
  },
);
export function message(error: unknown) {
  if (!axios.isAxiosError(error)) return "요청을 처리하지 못했습니다.";
  switch (error.response?.status) {
    case 401:
      return "이메일과 비밀번호를 확인하세요.";
    case 403:
      return "권한이 없습니다. 새로고침 후 다시 확인하세요.";
    case 409:
      return error.config?.url?.includes("/issues")
        ? "이슈가 변경됐습니다. 다시 조회하세요."
        : "이미 가입된 이메일입니다.";
    case 400:
      return "입력값을 확인하세요. 업무담당자는 등록된 사용자 ID여야 합니다.";
    case 404:
      return "이슈를 찾을 수 없습니다.";
    default:
      return "서버에 연결할 수 없습니다. 잠시 후 다시 시도하세요.";
  }
}
