import { useEffect, useRef, useState } from "react";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Copy,
  LogOut,
  UserRound,
  Ellipsis,
  Sun,
  Moon,
  Layers,
} from "lucide-react";
import { logout } from "./api";

import {
  menus,
  type View,
  type WorkspaceUser,
  type WorkspaceView,
} from "./workspaceMenu";

type Props = {
  me: WorkspaceUser;
  view: WorkspaceView;
  visibleMenus: View[];
  navigate: (v: WorkspaceView) => void;
  dark: boolean;
  toggle: () => void;
};
export function Sidebar({
  me,
  view,
  visibleMenus,
  navigate,
  dark,
  toggle,
}: Props) {
  const [collapsed, collapse] = useState(localStorage.sidebar === "compact");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const profile = useRef<HTMLDetailsElement>(null);
  const mobile = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function dismiss(e: Event) {
      if (profile.current && !profile.current.contains(e.target as Node))
        profile.current.open = false;
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && profile.current) profile.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const compact = collapsed && !open;
  const Theme = dark ? Sun : Moon;
  const close = () => {
    mobile.current?.close();
    setOpen(false);
  };
  const contents = (
    <div className="rail">
      <div className="flex items-center justify-between mb-8">
        {!compact && (
          <strong className="flex items-center gap-2 text-lg tracking-tight">
            <Layers
              size={32}
              className="bg-indigo-600 text-white rounded-lg p-1.5"
            />
            업무관리시스템
          </strong>
        )}
        <button
          className="rail-toggle"
          title={
            open ? "메뉴 닫기" : compact ? "사이드바 펼치기" : "사이드바 접기"
          }
          onClick={() => {
            if (open) return close();
            localStorage.sidebar = collapsed ? "wide" : "compact";
            collapse(!collapsed);
          }}
        >
          {open ? <X /> : compact ? <PanelLeftOpen /> : <PanelLeftClose />}
        </button>
      </div>
      <nav aria-label="업무 메뉴" className="grid gap-1">
        {!compact && <small>워크스페이스</small>}
        {visibleMenus.map((label) => {
          const Icon = menus[label];
          return (
            <div
              key={label}
              className={label === "권한 관리" ? "admin-section" : ""}
            >
              {label === "권한 관리" && !compact && <small>관리</small>}
              <button
                title={label}
                aria-label={label}
                aria-current={view === label ? "page" : undefined}
                onClick={() => {
                  navigate(label);
                  close();
                }}
              >
                <Icon />
                {!compact && label}
              </button>
            </div>
          );
        })}
      </nav>
      <div className="grow" />
      <button onClick={toggle} title="테마 전환" aria-label="테마 전환">
        <Theme />
        {!compact && (dark ? "라이트 모드" : "다크 모드")}
      </button>
      <details
        ref={profile}
        className="relative border-t border-slate-400/25 pt-4 mt-3"
        onToggle={(e) => {
          if (!e.currentTarget.open) {
            setCopied(false);
          }
        }}
      >
        <summary
          title="내 계정"
          aria-label="내 계정"
          className="cursor-pointer flex items-center gap-2"
        >
          <span className="size-9 rounded-full bg-indigo-500/15 text-indigo-500 font-bold grid place-items-center shrink-0">
            {me.name.slice(0, 1)}
          </span>
          {!compact && (
            <>
              <span className="flex-1 min-w-0">
                <b className="block truncate">{me.name}</b>
                <span className="muted text-xs truncate block">{me.email}</span>
              </span>
              <Ellipsis size={17} />
            </>
          )}
        </summary>
        <div className="panel absolute bottom-full left-0 p-2 w-56 shadow-xl z-10">
          <button
            aria-current={view === "마이페이지" ? "page" : undefined}
            onClick={() => {
              if (profile.current) profile.current.open = false;
              navigate("마이페이지");
              close();
            }}
          >
            <UserRound />
            마이페이지
          </button>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(me.id);
                setCopied(true);
              } catch {
                prompt("내 ID", me.id);
              }
            }}
          >
            <Copy />
            {copied ? "복사 완료" : "ID 복사"}
          </button>
          <button onClick={() => logout()}>
            <LogOut />
            로그아웃
          </button>
        </div>
      </details>
    </div>
  );
  return (
    <>
      <aside className={"desktop-rail " + (compact ? "compact" : "")}>
        {!open && contents}
      </aside>
      <header className="md:hidden flex items-center gap-3 p-4 border-b border-slate-400/25">
        <button
          aria-label="메뉴 열기"
          onClick={() => {
            setOpen(true);
            mobile.current?.showModal();
          }}
        >
          <Menu />
        </button>
        <strong>업무관리시스템</strong>
      </header>
      <dialog ref={mobile} className="drawer" onClose={() => setOpen(false)}>
        {open && contents}
      </dialog>
    </>
  );
}
