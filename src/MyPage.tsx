import { menus, type View, type WorkspaceUser } from "./workspaceMenu";

export function MyPage({
  me,
  available,
  hidden,
  setVisible,
  storageError,
}: {
  me: WorkspaceUser;
  available: View[];
  hidden: View[];
  setVisible: (menu: View, visible: boolean) => void;
  storageError: boolean;
}) {
  return (
    <main className="min-w-0 flex-1 w-full max-w-6xl mx-auto px-5 py-8 md:p-12">
      <h1 className="mb-5">마이페이지</h1>
      <section className="panel p-5 mb-4" aria-label="내 정보">
        <h2 className="text-base font-bold mb-2">내 정보</h2>
        <p className="font-semibold">{me.name}</p>
        <p className="muted wrap-anywhere">
          {me.email} · {me.role === "ADMIN" ? "관리자" : "일반 사용자"}
        </p>
      </section>
      <section className="panel p-5" aria-label="메뉴 설정">
        <h2 className="text-base font-bold">메뉴 설정</h2>
        <p className="muted text-sm mt-1 mb-4">
          사이드바에 표시할 메뉴를 선택하세요. 이 브라우저에 저장됩니다.
        </p>
        {storageError && <p role="alert">메뉴 설정을 저장하지 못했습니다.</p>}
        <div className="grid sm:grid-cols-2 gap-2">
          {available.map((label) => {
            const Icon = menus[label];
            return (
              <label
                key={label}
                className="mb-0! flex! cursor-pointer items-center gap-3 rounded-lg border border-slate-400/25 px-3 py-2.5"
              >
                <Icon size={17} className="muted" />
                <span className="flex-1">{label}</span>
                <input
                  type="checkbox"
                  className="mt-0! size-4 w-4! shrink-0 accent-indigo-600"
                  checked={!hidden.includes(label)}
                  onChange={(event) =>
                    setVisible(label, event.currentTarget.checked)
                  }
                />
              </label>
            );
          })}
        </div>
      </section>
    </main>
  );
}
