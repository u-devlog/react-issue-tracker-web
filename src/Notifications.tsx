import { Bell, MessageSquare, UserPlus, CircleCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, cache } from "./api";
import { Button } from "./button";
import type { Issue } from "./Board";

const events = {
  ASSIGNED: { icon: UserPlus, text: "담당 업무가 추가되었습니다." },
  STATUS: { icon: CircleCheck, text: "업무 상태가 변경되었습니다." },
  COMMENT: { icon: MessageSquare, text: "업무에 댓글이 작성되었습니다." },
  REVIEW_REQUEST: { icon: CircleCheck, text: "업무 검수가 요청되었습니다." },
  APPROVED: { icon: CircleCheck, text: "업무 완료가 승인되었습니다." },
  REJECTED: { icon: MessageSquare, text: "업무가 반려되었습니다." },
};
type Notice = {
  id: string;
  issueId: string;
  kind: keyof typeof events;
  title: string;
  createdAt: string;
  isRead: boolean;
};
type Inbox = { unreadCount: number; items: Notice[]; hasMore: boolean };

export function Notifications({
  user,
  openIssue,
}: {
  user: string;
  openIssue: (row: Issue) => void;
}) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const key = ["notifications", user];
  const list = useQuery({
    queryKey: [...key, page],
    gcTime: 0,
    refetchInterval: 30000,
    queryFn: async ({ signal }): Promise<Inbox> =>
      (await api.get("/notifications", { params: { page }, signal })).data.data,
  });
  const count = list.data?.unreadCount ?? 0;
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        bell.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const read = useMutation({
    mutationFn: async (n: Notice) => {
      const row: Issue = (await api.get("/issues/" + n.issueId)).data.data;
      if (!n.isRead) await api.patch("/notifications/" + n.id + "/read");
      return row;
    },
    onSuccess: (row) => {
      setOpen(false);
      openIssue(row);
    },
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  return (
    <div className="relative" ref={root}>
      <button
        ref={bell}
        className="panel relative flex size-10 items-center justify-center hover:bg-indigo-400/10"
        aria-label={"알림, 읽지 않음 " + count + "개"}
        aria-expanded={open}
        onClick={() => {
          if (!open) {
            read.reset();
            setPage(1);
            if (page === 1) void list.refetch();
          }
          setOpen(!open);
        }}
      >
        <Bell />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 text-white font-bold text-xs min-w-5 px-1 leading-5">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
      {open && (
        <section
          aria-label="알림 목록"
          className="panel absolute z-30 right-0 top-12 w-88 max-w-[calc(100vw-2rem)] max-sm:fixed max-sm:top-24 max-sm:right-4 shadow-xl overflow-hidden"
        >
          <h2 className="px-4 py-3 font-bold">
            알림 <span className="muted text-xs ml-1">읽지 않음 {count}개</span>
          </h2>
          {read.error && (
            <p className="px-4 py-2" role="alert">
              업무를 열 수 없습니다. 접근 권한을 확인해 주세요.
            </p>
          )}
          <div className="max-h-[55dvh] overflow-y-auto">
            {list.isPending ? (
              <p className="p-4 muted">불러오는 중…</p>
            ) : list.error ? (
              <Button variant="ghost" onClick={() => list.refetch()}>
                알림 다시 불러오기
              </Button>
            ) : !list.data.items.length ? (
              <p className="p-4 muted text-center">알림이 없습니다.</p>
            ) : (
              list.data.items.map((n) => {
                const { icon: Icon, text } = events[n.kind];
                return (
                  <button
                    key={n.id}
                    disabled={read.isPending}
                    className={
                      "w-full text-left flex gap-3 p-4 border-t border-slate-400/20 hover:bg-indigo-400/15 " +
                      (!n.isRead ? "bg-indigo-500/5" : "")
                    }
                    onClick={() => read.mutate(n)}
                  >
                    <Icon className="shrink-0 mt-0.5" size={18} />
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">{n.title}</strong>
                      {text}
                      <time
                        dateTime={n.createdAt}
                        className="block muted text-xs mt-1"
                      >
                        {new Date(n.createdAt).toLocaleString("ko-KR")}
                      </time>
                    </span>
                    {!n.isRead && (
                      <span className="size-2 rounded-full bg-indigo-500 mt-2">
                        <span className="sr-only">읽지 않음</span>
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
          {(page > 1 || list.data?.hasMore) && (
            <div className="flex justify-between px-2">
              <Button
                variant="ghost"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                이전
              </Button>
              <Button
                variant="ghost"
                disabled={!list.data?.hasMore}
                onClick={() => setPage(page + 1)}
              >
                다음
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
