import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { Layers, ArrowRight, Moon, Sun } from "lucide-react";
import { api, cache, login, message, signedIn } from "./api";
import { Button } from "./button";
import { useNotificationConnection } from "./notificationConnection";
import { Board } from "./Board";
import type { Issue } from "./issue";
import { Sidebar } from "./Sidebar";
import { MyPage } from "./MyPage";
import {
  availableMenus,
  loadHiddenMenus,
  saveHiddenMenus,
  type View,
  type WorkspaceUser,
  type WorkspaceView,
} from "./workspaceMenu";
import "./style.css";

const logo = (
  <strong className="flex items-center gap-2 text-lg tracking-tight">
    <Layers className="bg-indigo-600 text-white rounded-lg p-1.5" size={34} />
    Issue Tracker
  </strong>
);
function Auth({ done }: { done: () => void }) {
  const [register, set] = useState(false);
  const auth = useMutation({
    mutationFn: (data: FormData) => login(Object.fromEntries(data), register),
    onSuccess: done,
  });
  return (
    <main className="welcome grid place-items-center min-h-dvh p-5">
      <form
        className="panel w-full max-w-sm p-8 shadow-xl shadow-indigo-900/5"
        onSubmit={(e) => {
          e.preventDefault();
          auth.mutate(new FormData(e.currentTarget));
        }}
      >
        {logo}
        <h1 className="mt-8">{register ? "회원가입" : "로그인"}</h1>
        <p className="muted mb-6">
          {register
            ? "이슈를 관리할 계정을 만드세요."
            : "로그인하고 내 이슈를 확인하세요."}
        </p>
        {register && (
          <label>
            이름
            <input name="name" required maxLength={80} autoComplete="name" />
          </label>
        )}
        <label>
          이메일
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="name@example.com"
          />
        </label>
        <label>
          비밀번호
          <input
            name="password"
            required
            type="password"
            minLength={register ? 10 : 1}
            maxLength={128}
            autoComplete={register ? "new-password" : "current-password"}
            placeholder={register ? "10자 이상" : "비밀번호 입력"}
          />
        </label>
        {auth.error && <p role="alert">{message(auth.error)}</p>}
        <Button disabled={auth.isPending} className="w-full mt-2">
          {register ? "가입하고 시작하기" : "로그인"}
          <ArrowRight />
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={auth.isPending}
          className="mt-3 w-full"
          onClick={() => {
            auth.reset();
            set(!register);
          }}
        >
          {register ? "로그인으로 돌아가기" : "새 계정 만들기"}
        </Button>
      </form>
    </main>
  );
}
function Workspace({
  me,
  dark,
  toggle,
}: {
  me: WorkspaceUser;
  dark: boolean;
  toggle: () => void;
}) {
  const [{ view, initialStatus, initialProject }, setView] = useState<{
    view: WorkspaceView;
    initialStatus: Issue["status"] | "";
    initialProject: string;
  }>({ view: "전체 이슈", initialStatus: "", initialProject: "" });
  const [hidden, setHidden] = useState(() => loadHiddenMenus(me.id));
  const [storageError, setStorageError] = useState(false);
  const available = availableMenus(me.role);
  const activeView =
    view === "권한 관리" && me.role !== "ADMIN" ? "전체 이슈" : view;
  const navigate = (
    view: WorkspaceView,
    initialStatus: Issue["status"] | "" = "",
    initialProject = "",
  ) => setView({ view, initialStatus, initialProject });

  function setVisible(menu: View, visible: boolean) {
    const next = visible
      ? hidden.filter((label) => label !== menu)
      : [...hidden, menu];
    try {
      saveHiddenMenus(me.id, next);
      setHidden(next);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  return (
    <div className="md:flex min-h-dvh">
      <Sidebar
        me={me}
        view={activeView}
        visibleMenus={available.filter((label) => !hidden.includes(label))}
        navigate={navigate}
        dark={dark}
        toggle={toggle}
      />
      {activeView === "마이페이지" ? (
        <MyPage
          me={me}
          available={available}
          hidden={hidden}
          setVisible={setVisible}
          storageError={storageError}
        />
      ) : (
        <Board
          view={activeView}
          key={me.role + activeView + initialStatus + initialProject}
          initialProject={initialProject}
          openProject={(id) => navigate("전체 이슈", "", id)}
          initialStatus={initialStatus}
          openList={(status) => navigate("전체 이슈", status)}
          openChecklist={() => navigate("오늘 체크리스트")}
          user={me.id}
          admin={me.role === "ADMIN"}
        />
      )}
    </div>
  );
}

function App() {
  const [active, set] = useState(signedIn);
  const [dark, toggle] = useState(localStorage.theme === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    const end = () => set(false);
    window.addEventListener("signed-out", end);
    return () => window.removeEventListener("signed-out", end);
  }, []);
  const me = useQuery({
    queryKey: ["me"],
    enabled: active,
    queryFn: async () =>
      (await api.get<{ data: WorkspaceUser }>("/users/me")).data.data,
  });
  useNotificationConnection(active ? me.data?.id : undefined);
  if (!active)
    return (
      <>
        <div className="absolute right-4 top-4">
          <Button
            variant="ghost"
            aria-label="테마 전환"
            onClick={() => toggle(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
        </div>
        <Auth done={() => set(true)} />
      </>
    );
  if (me.data)
    return (
      <Workspace
        key={me.data.id}
        me={me.data}
        dark={dark}
        toggle={() => toggle(!dark)}
      />
    );
  return (
    <p className="p-8">
      {me.error ? message(me.error) : "불러오는 중…"}
      {me.error && <Button onClick={() => me.refetch()}>재시도</Button>}
    </p>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <App />
  </QueryClientProvider>,
);
