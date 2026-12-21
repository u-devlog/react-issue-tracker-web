import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { api, cache } from "./api";
import { Button } from "./button";
import { Notifications } from "./Notifications";
import type { Issue } from "./Board";

type Item = {
  id: string;
  taskDate: string;
  title: string;
  isCompleted: boolean;
};
type Change =
  | { action: "create"; title: string }
  | { action: "rename"; id: string; title: string }
  | { action: "complete"; id: string; isCompleted: boolean }
  | { action: "delete"; id: string };

const formatDay = (day: number) => new Date(day).toISOString().slice(0, 10);
const checklistKey = (user: string, date: string) => ["checklist", user, date];
function useChecklistItems(user: string, date: string) {
  return useQuery({
    queryKey: checklistKey(user, date),
    queryFn: async ({ signal }): Promise<Item[]> =>
      (await api.get("/checklist", { params: { date }, signal })).data.data,
  });
}
const completeItem = (id: string, isCompleted: boolean) =>
  api.patch("/checklist/" + id + "/complete", { isCompleted });

export function TodayChecklist({
  user,
  today,
  openChecklist,
}: {
  user: string;
  today: number;
  openChecklist: () => void;
}) {
  const date = formatDay(today);
  const list = useChecklistItems(user, date);
  const items = list.data ?? [];
  const done = items.filter((item) => item.isCompleted).length;
  const rate = items.length ? Math.round((done * 100) / items.length) : 0;
  const change = useMutation({
    mutationFn: ({ id, isCompleted }: { id: string; isCompleted: boolean }) =>
      completeItem(id, isCompleted),
    onSuccess: () =>
      cache.invalidateQueries({
        queryKey: checklistKey(user, date),
        exact: true,
      }),
  });
  const ordered = [
    ...items.filter((item) => !item.isCompleted),
    ...items.filter((item) => item.isCompleted),
  ];
  return (
    <section className="panel p-5 my-5" aria-label="오늘 할 일">
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="font-bold text-lg">오늘 할 일</h2>
          <p className="muted text-xs mt-1">개인 체크리스트</p>
        </div>
        <Button variant="ghost" onClick={openChecklist}>
          체크리스트 <ChevronRight size={16} />
        </Button>
      </div>
      {list.isPending ? (
        <p>불러오는 중…</p>
      ) : list.error ? (
        <p role="alert">
          체크리스트를 불러오지 못했습니다.{" "}
          <Button variant="ghost" onClick={() => list.refetch()}>
            다시 시도
          </Button>
        </p>
      ) : (
        <>
          <div className="flex justify-between text-sm mb-2">
            <span>
              완료 {done} / {items.length}
            </span>
            <b>{rate}%</b>
          </div>
          <div
            role="progressbar"
            aria-label="오늘 체크리스트 완료율"
            aria-valuenow={rate}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 rounded-full bg-slate-400/20 overflow-hidden mb-3"
          >
            <div
              className="h-full bg-emerald-500 rounded-full transition-all"
              style={{ width: rate + "%" }}
            />
          </div>
          {ordered.length ? (
            <ul className="max-h-48 overflow-y-auto overscroll-contain">
              {ordered.map((item) => (
                <li key={item.id} className="border-t border-slate-400/20">
                  <label className="flex items-center gap-3 py-2 mb-0! cursor-pointer">
                    <input
                      type="checkbox"
                      aria-label={item.title + " 완료"}
                      checked={item.isCompleted}
                      disabled={change.isPending}
                      className="size-4 shrink-0 accent-indigo-600"
                      onChange={(e) =>
                        change.mutate({
                          id: item.id,
                          isCompleted: e.target.checked,
                        })
                      }
                    />
                    <span
                      className={
                        "wrap-anywhere " +
                        (item.isCompleted ? "line-through muted" : "")
                      }
                    >
                      {item.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted py-4 text-sm text-center">
              오늘 등록된 할 일이 없습니다.
            </p>
          )}
          {change.isError && (
            <p role="alert" className="text-red-500">
              완료 상태를 변경하지 못했습니다.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function Checklist({
  user,
  today,
  openIssue,
}: {
  user: string;
  today: number;
  openIssue: (row: Issue) => void;
}) {
  const [date, setDate] = useState(() => formatDay(today));
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(
    null,
  );
  const [showCompleted, setShowCompleted] = useState(true);
  const key = checklistKey(user, date);
  const list = useChecklistItems(user, date);
  const change = useMutation({
    mutationFn: async (input: Change) => {
      if (input.action === "create")
        return api.post("/checklist", { taskDate: date, title: input.title });
      const url = "/checklist/" + input.id;
      if (input.action === "rename")
        return api.put(url, { title: input.title });
      if (input.action === "complete")
        return completeItem(input.id, input.isCompleted);
      return api.delete(url);
    },
    onSuccess: async (_, input) => {
      if (input.action === "create") setDraft("");
      if (input.action === "rename") setEditing(null);
      await cache.invalidateQueries({ queryKey: key, exact: true });
    },
  });
  const items = list.data ?? [];
  const remaining = items.filter((item) => !item.isCompleted);
  const completed = items.filter((item) => item.isCompleted);
  const rate = items.length
    ? Math.round((completed.length * 100) / items.length)
    : 0;
  const busy = change.isPending;

  function chooseDate(value: string) {
    if (
      !value ||
      value === date ||
      value < "0001-01-01" ||
      value > "9999-12-31"
    )
      return;
    setDate(value);
    setEditing(null);
    setDraft("");
    change.reset();
  }

  function renderItem(item: Item) {
    return (
      <li
        key={item.id}
        className="flex items-center gap-2 border-t border-slate-400/20 py-3 min-w-0"
      >
        <input
          type="checkbox"
          className="size-4 shrink-0 accent-indigo-600"
          checked={item.isCompleted}
          disabled={busy}
          aria-label={item.title + " 완료"}
          onChange={(e) =>
            change.mutate({
              action: "complete",
              id: item.id,
              isCompleted: e.target.checked,
            })
          }
        />
        {editing?.id === item.id ? (
          <form
            className="flex items-center flex-1 gap-1 min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              if (editing.title.trim())
                change.mutate({
                  action: "rename",
                  id: item.id,
                  title: editing.title.trim(),
                });
            }}
          >
            <input
              autoFocus
              aria-label="할 일 수정"
              className="min-w-0 flex-1"
              maxLength={200}
              required
              value={editing.title}
              disabled={busy}
              onChange={(e) =>
                setEditing({ ...editing, title: e.target.value })
              }
            />
            <Button type="submit" disabled={busy || !editing.title.trim()}>
              저장
            </Button>
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => setEditing(null)}
            >
              취소
            </Button>
          </form>
        ) : (
          <>
            <span
              className={
                "flex-1 min-w-0 wrap-anywhere " +
                (item.isCompleted ? "line-through muted" : "")
              }
            >
              {item.title}
            </span>
            <Button
              variant="ghost"
              aria-label={item.title + " 수정"}
              disabled={busy}
              onClick={() => setEditing({ id: item.id, title: item.title })}
            >
              <Pencil size={16} />
            </Button>
            <Button
              variant="ghost"
              aria-label={item.title + " 삭제"}
              disabled={busy}
              onClick={() => {
                if (confirm("이 할 일을 삭제할까요?"))
                  change.mutate({ action: "delete", id: item.id });
              }}
            >
              <Trash2 size={16} />
            </Button>
          </>
        )}
      </li>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1>오늘 체크리스트</h1>
        <Notifications user={user} openIssue={openIssue} />
      </header>
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <Button
            variant="ghost"
            aria-label="이전 날짜"
            disabled={busy || date === "0001-01-01"}
            onClick={() => chooseDate(formatDay(Date.parse(date) - 86400000))}
          >
            <ChevronLeft />
          </Button>
          <div className="flex items-center gap-2">
            <CalendarDays className="muted" size={18} />
            <input
              type="date"
              aria-label="체크리스트 날짜"
              min="0001-01-01"
              max="9999-12-31"
              disabled={busy}
              value={date}
              onChange={(e) => chooseDate(e.target.value)}
            />
          </div>
          <Button
            variant="ghost"
            aria-label="다음 날짜"
            disabled={busy || date === "9999-12-31"}
            onClick={() => chooseDate(formatDay(Date.parse(date) + 86400000))}
          >
            <ChevronRight />
          </Button>
          <Button
            variant="ghost"
            disabled={busy || date === formatDay(today)}
            onClick={() => chooseDate(formatDay(today))}
          >
            오늘
          </Button>
        </div>
        {list.isPending ? (
          <p>불러오는 중…</p>
        ) : list.error ? (
          <div role="alert" className="panel p-4">
            체크리스트를 불러오지 못했습니다.{" "}
            <Button variant="ghost" onClick={() => list.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : (
          <section className="panel p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-semibold">
                완료 {completed.length} / {items.length}
              </h2>
              <span className="font-bold tabular-nums">{rate}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="체크리스트 완료율"
              aria-valuenow={rate}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 rounded-full bg-slate-400/20 overflow-hidden mb-6"
            >
              <div
                style={{ width: rate + "%" }}
                className="h-full rounded-full bg-emerald-500 transition-all"
              />
            </div>
            <form
              className="flex items-center gap-2 mb-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim())
                  change.mutate({ action: "create", title: draft.trim() });
              }}
            >
              <input
                className="flex-1 min-w-0"
                aria-label="할 일 입력"
                placeholder="할 일을 입력하세요…"
                required
                maxLength={200}
                disabled={busy}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <Button
                type="submit"
                className="shrink-0"
                disabled={busy || !draft.trim()}
              >
                <Plus size={17} />
                추가
              </Button>
            </form>
            {change.isError && (
              <p role="alert" className="text-red-500 mb-3">
                할 일을 변경하지 못했습니다. 다시 시도해 주세요.
              </p>
            )}
            <section aria-label="할 일">
              <h2 className="font-bold mb-2">
                할 일 <span className="muted">{remaining.length}</span>
              </h2>
              {remaining.length ? (
                <ul>{remaining.map(renderItem)}</ul>
              ) : (
                <p className="muted text-sm py-5 text-center">
                  남은 할 일이 없습니다.
                </p>
              )}
            </section>
            <section className="mt-5" aria-label="완료">
              <button
                type="button"
                className="flex items-center justify-between w-full text-left font-bold py-2"
                aria-expanded={showCompleted}
                aria-controls="completed-checklist"
                onClick={() => setShowCompleted((value) => !value)}
              >
                <span>
                  완료 <span className="muted">{completed.length}</span>
                </span>
                {showCompleted ? <ChevronUp /> : <ChevronDown />}
              </button>
              <div id="completed-checklist" hidden={!showCompleted}>
                {completed.length ? (
                  <ul>{completed.map(renderItem)}</ul>
                ) : (
                  <p className="muted text-sm py-4 text-center">
                    완료된 할 일이 없습니다.
                  </p>
                )}
              </div>
            </section>
          </section>
        )}
      </div>
    </>
  );
}
