import {
  CalendarDays,
  ChartNoAxesCombined,
  Columns3,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  ListTodo,
  Repeat,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
} from "lucide-react";

export const menus = {
  대시보드: LayoutDashboard,
  "업무 리포트": ChartNoAxesCombined,
  "오늘 체크리스트": ListChecks,
  "칸반 보드": Columns3,
  "업무 캘린더": CalendarDays,
  "프로젝트 관리": FolderKanban,
  "반복 업무": Repeat,
  "전체 이슈": ListTodo,
  "내 담당 이슈": UserRoundCheck,
  휴지통: Trash2,
  "권한 관리": ShieldCheck,
};

export type View = keyof typeof menus;
export type WorkspaceView = View | "마이페이지";
export type WorkspaceUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "USER";
};

const labels = Object.keys(menus) as View[];
export const availableMenus = (role: WorkspaceUser["role"]) =>
  labels.filter((label) => label !== "권한 관리" || role === "ADMIN");

const storageKey = (user: string) => "workspace.hiddenMenus." + user;

export function loadHiddenMenus(user: string): View[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(storageKey(user)) ?? "[]",
    );
    return Array.isArray(value)
      ? labels.filter((label) => value.includes(label))
      : [];
  } catch {
    return [];
  }
}

export function saveHiddenMenus(user: string, hidden: View[]) {
  localStorage.setItem(storageKey(user), JSON.stringify(hidden));
}
