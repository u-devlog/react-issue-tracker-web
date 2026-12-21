import {
  Circle,
  Clock3,
  CircleCheck,
  ArrowUp,
  Minus,
  ArrowDown,
} from "lucide-react";
import { Assignee, type Person } from "./Assignee";
import type { View } from "./Sidebar";
import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Plus,
  X,
  Inbox,
  ChevronLeft,
  ChevronRight,
  Bug,
  SquareCheck,
  Lightbulb,
} from "lucide-react";
import { api, cache, message } from "./api";
import { Button } from "./button";

import { Kanban } from "./Kanban";
import { Dashboard } from "./Dashboard";
import { Notifications } from "./Notifications";
import { DueDate, useToday } from "./DueDate";
import { Comments } from "./Comments";
import { History } from "./History";
import { Roles } from "./Roles";

const statuses = { OPEN: "대기", IN_PROGRESS: "진행 중", DONE: "완료" };
const priorities = { HIGH: "높음", MEDIUM: "보통", LOW: "낮음" };
const types = { TASK: "작업", FEATURE: "기능", BUG: "버그" };
const icons = { TASK: SquareCheck, FEATURE: Lightbulb, BUG: Bug };
export type Issue = {
  id: string;
  createdBy: string;
  requester?: Person | null;
  title: string;
  description: string | null;
  assigneeId: string | null;
  assignee?: Person | null;
  type: keyof typeof types;
  status: keyof typeof statuses;
  priority: keyof typeof priorities;
  dueDate: string | null;
  updatedAt: string;
};
const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([key, label]) => (
    <option value={key} key={key}>
      {label}
    </option>
  ));

function personLabel(
  person: Person | null | undefined,
  id: string | null,
  user: string,
) {
  if (!id) return "미지정";
  if (!person) return id === user ? "나" : "정보 없음";
  return person.name + " (" + person.email + ")" + (id === user ? " · 나" : "");
}

function Editor({
  row,
  user,
  admin,
  trash,
  close,
  saved,
}: {
  row: Issue | null;
  user: string;
  admin: boolean;
  trash: boolean;
  close: () => void;
  saved: () => void;
}) {
  const today = useToday();
  const [dueDate, setDueDate] = useState(row?.dueDate ?? "");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [history, showHistory] = useState(false);
  const [status, setStatus] = useState<Issue["status"]>(row?.status ?? "OPEN");
  const [priority, setPriority] = useState<Issue["priority"]>(
    row?.priority ?? "MEDIUM",
  );
  const StatusIcon = { OPEN: Circle, IN_PROGRESS: Clock3, DONE: CircleCheck }[
    status
  ];
  const PriorityIcon = { HIGH: ArrowUp, MEDIUM: Minus, LOW: ArrowDown }[
    priority
  ];
  const [assignee, setAssignee] = useState(row?.assignee);
  const assigneeId =
    assignee === undefined ? (row?.assigneeId ?? null) : (assignee?.id ?? null);
  const isRequester = row?.createdBy === user;
  const isAssignee = row?.assigneeId === user;
  const canEdit = !!row && (admin || isRequester);
  const statusOnly = !trash && isAssignee && !canEdit;
  const readonly = !!row && (!canEdit || trash);
  const [nextStatus, chooseStatus] = useState(status);
  const updateStatus = useMutation({
    mutationFn: (value: Issue["status"]) =>
      api.patch("/issues/" + row!.id + "/status", { status: value }),
    onSuccess: (_, value) => {
      setStatus(value);
      window.alert("변경이 완료되었습니다.");
      return cache.invalidateQueries({ queryKey: ["issues"] });
    },
  });
  const change = useMutation({
    mutationFn: async (data: FormData | null) => {
      if (trash && row) return api.post("/issues/" + row.id + "/restore");
      if (!data && row) return api.delete("/issues/" + row.id);
      const body = {
        ...Object.fromEntries(data!),
        dueDate: dueDate || null,
        assigneeId: data!.get("assigneeId")?.toString().trim() || null,
      };
      return row
        ? api.put("/issues/" + row.id, body)
        : api.post("/issues", body);
    },
    onSuccess: saved,
  });
  return (
    <dialog
      ref={dialog}
      aria-label="이슈"
      onCancel={(e) => {
        e.preventDefault();
        if (!change.isPending) close();
      }}
      className="panel m-auto p-6 w-[min(94vw,540px)]"
    >
      <header className="issue-header" data-status={status}>
        <div className="flex justify-between items-center mb-3">
          <h1>{readonly ? "이슈 상세" : row ? "이슈 수정" : "새 이슈"}</h1>
          <Button
            variant="ghost"
            aria-label="닫기"
            disabled={change.isPending}
            onClick={close}
          >
            <X />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="tag" data-status={status}>
            <StatusIcon />
            {statuses[status]}
          </span>
          <span className="tag" data-priority={priority}>
            <PriorityIcon />
            우선순위 {priorities[priority]}
          </span>
          {admin && row && (
            <span className="rounded-md px-2 py-1 bg-indigo-500/15 text-xs font-semibold">
              관리자
            </span>
          )}
        </div>
        {row && (
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-slate-400/25 pt-3 text-sm">
            <dt className="font-semibold">업무요청자</dt>
            <dd className="wrap-anywhere">
              {personLabel(row.requester, row.createdBy, user)}
            </dd>
            <dt className="font-semibold">업무담당자</dt>
            <dd className="wrap-anywhere">
              {personLabel(assignee, assigneeId, user)}
            </dd>
          </dl>
        )}
        <DueDate date={dueDate} today={today} done={status === "DONE"} />
      </header>
      {readonly && row && !history && (
        <article className="mb-5">
          <small className="muted">
            {types[row.type]} · {row.updatedAt.slice(0, 10)}
          </small>
          <h2 className="text-xl font-bold mt-1 break-words">{row.title}</h2>
          <p className="my-5 whitespace-pre-wrap break-words leading-7">
            {row.description || "설명이 없습니다."}
          </p>

          {statusOnly && (
            <>
              <div className="flex gap-2 mt-4 items-center">
                <select
                  aria-label="담당 이슈 상태"
                  value={nextStatus}
                  disabled={updateStatus.isPending}
                  onChange={(e) =>
                    chooseStatus(e.target.value as Issue["status"])
                  }
                >
                  {options(statuses)}
                </select>
                <Button
                  className="shrink-0 disabled:opacity-100 disabled:bg-slate-600 disabled:cursor-not-allowed"
                  disabled={nextStatus === status || updateStatus.isPending}
                  onClick={() => updateStatus.mutate(nextStatus)}
                >
                  상태 변경
                </Button>
              </div>
              {updateStatus.error && (
                <p role="alert">{message(updateStatus.error)}</p>
              )}
            </>
          )}
        </article>
      )}
      {canEdit && (
        <Button
          className="mb-3"
          variant="ghost"
          onClick={() => showHistory(!history)}
        >
          {history ? "이슈로 돌아가기" : "변경 이력"}
        </Button>
      )}
      {history && row && canEdit && <History id={row.id} user={user} />}
      <form
        hidden={history || readonly}
        onSubmit={(e) => {
          e.preventDefault();
          if (!readonly) change.mutate(new FormData(e.currentTarget));
        }}
      >
        <fieldset disabled={readonly || change.isPending}>
          <label>
            제목
            <input
              name="title"
              required
              pattern=".*\S.*"
              maxLength={150}
              defaultValue={row?.title}
            />
          </label>
          <label>
            설명
            <textarea
              rows={5}
              name="description"
              maxLength={5000}
              defaultValue={row?.description ?? ""}
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-x-3">
            <label>
              유형
              <select name="type" defaultValue={row?.type}>
                {options(types)}
              </select>
            </label>
            <label>
              상태
              <select
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value as Issue["status"])}
              >
                {options(statuses)}
              </select>
            </label>
            <label>
              우선순위
              <select
                name="priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as Issue["priority"])
                }
              >
                {options(priorities)}
              </select>
            </label>
          </div>
          <div className="flex items-end gap-2 mb-4">
            <label className="grow min-w-0 mb-0">
              마감일
              <input
                type="date"
                aria-label="마감일"
                max="9999-12-31"
                min="0001-01-01"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </label>
            {dueDate && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDueDate("")}
              >
                마감일 해제
              </Button>
            )}
          </div>
          {!readonly && (
            <>
              {!row && (
                <p className="mb-3">
                  <b>업무요청자</b> 나
                </p>
              )}
              <Assignee
                person={assignee}
                select={setAssignee}
                id={row?.assigneeId}
              />
            </>
          )}
          {!readonly && (
            <div className="flex justify-between flex-row-reverse">
              <Button>{row ? "저장" : "등록"}</Button>
              {row && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    if (confirm("이 이슈를 삭제할까요?")) change.mutate(null);
                  }}
                >
                  삭제
                </Button>
              )}
            </div>
          )}
        </fieldset>
      </form>
      {change.error && <p role="alert">{message(change.error)}</p>}
      {trash && canEdit && (
        <Button
          disabled={change.isPending}
          onClick={() => {
            if (confirm("이 이슈를 복구할까요?")) change.mutate(null);
          }}
        >
          이슈 복구
        </Button>
      )}
      {row && !trash && (
        <div hidden={history}>
          <Comments key={row.id} id={row.id} user={user} admin={admin} />
        </div>
      )}
    </dialog>
  );
}
export function Board({
  user,
  admin,
  view,
}: {
  user: string;
  admin: boolean;
  view: View;
}) {
  const today = useToday();
  const trash = view === "휴지통";
  const roles = view === "권한 관리";
  const [editing, edit] = useState<Issue | null>();
  const [params, set] = useState({
    page: 1,
    pageSize: 10,
    status: "",
    priority: "",
    keyword: "",
    dueOrder: "",
  });
  const { page, pageSize, status, priority, keyword } = params;
  const list = useQuery({
    enabled: !roles && view !== "대시보드" && view !== "칸반 보드",
    queryKey: ["issues", user, admin, view, params],
    queryFn: async ({ signal }) =>
      (
        await api.get("/issues", {
          signal,
          params: {
            page,
            pageSize,
            deletedOnly: trash || undefined,
            assignedToMe: view === "내 담당 이슈" || undefined,
            sortBy: params.dueOrder
              ? "dueDate"
              : trash
                ? "updatedAt"
                : undefined,
            sortOrder: params.dueOrder || undefined,
            status: status || undefined,
            priority: priority || undefined,
            keyword: keyword || undefined,
          },
        })
      ).data.data as { items: Issue[]; total: number },
  });
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize));
  return (
    <main className="min-w-0 flex-1 px-5 py-8 md:p-12 max-w-6xl mx-auto">
      {view === "칸반 보드" ? (
        <Kanban user={user} admin={admin} today={today} edit={edit} />
      ) : view === "대시보드" ? (
        <Dashboard user={user} admin={admin} today={today} openIssue={edit} />
      ) : roles && admin ? (
        <>
          <h1 className="mb-6">권한 관리</h1>
          <Roles user={user} />
        </>
      ) : (
        <>
          <div className="flex justify-between items-center mb-8">
            <h1>
              {view} <span className="muted text-base">{list.data?.total}</span>
            </h1>
            {!trash && (
              <div className="flex items-center gap-2">
                <Notifications user={user} openIssue={edit} />
                <Button onClick={() => edit(null)}>
                  <Plus />새 이슈
                </Button>
              </div>
            )}
          </div>
          <div className="flex gap-2 flex-wrap mb-5">
            <input
              className="grow basis-52"
              aria-label="검색"
              placeholder="제목 또는 설명 검색"
              type="search"
              maxLength={150}
              value={keyword}
              onChange={(e) =>
                set({ ...params, page: 1, keyword: e.target.value })
              }
            />
            <select
              aria-label="상태"
              value={status}
              onChange={(e) =>
                set({ ...params, page: 1, status: e.target.value })
              }
            >
              <option value="">모든 상태</option>
              {options(statuses)}
            </select>
            <select
              aria-label="우선순위"
              value={priority}
              onChange={(e) =>
                set({ ...params, page: 1, priority: e.target.value })
              }
            >
              <option value="">모든 우선순위</option>
              {options(priorities)}
            </select>
            <select
              aria-label="정렬"
              value={params.dueOrder}
              onChange={(e) =>
                set({ ...params, page: 1, dueOrder: e.target.value })
              }
            >
              <option value="">{trash ? "최근 수정순" : "최근 등록순"}</option>
              <option value="asc">마감일 빠른순</option>
              <option value="desc">마감일 늦은순</option>
            </select>
          </div>
          <section className="panel overflow-hidden">
            {list.error ? (
              <p className="p-6">
                {message(list.error)}{" "}
                <Button onClick={() => list.refetch()}>다시 시도</Button>
              </p>
            ) : !list.data ? (
              <p className="p-8">불러오는 중…</p>
            ) : !list.data.items.length ? (
              <div className="grid justify-items-center gap-3 py-24 muted">
                <Inbox size={36} />
                {keyword || priority || status
                  ? "조건에 맞는 이슈가 없습니다."
                  : trash
                    ? "휴지통이 비어 있습니다."
                    : "새 이슈를 등록해 보세요."}
              </div>
            ) : (
              list.data.items.map((row) => {
                const Icon = icons[row.type];
                return (
                  <button
                    key={row.id}
                    className="issue flex w-full items-center gap-3 p-4 text-left"
                    onClick={() => edit(row)}
                  >
                    <Icon
                      aria-label={types[row.type]}
                      className="text-indigo-500"
                    />
                    <span className="flex-1 min-w-0">
                      <b className="block truncate">{row.title}</b>
                      <span className="flex flex-col xl:flex-row xl:flex-wrap gap-x-4 mt-1 muted text-xs">
                        <span className="truncate">
                          업무요청자 ·{" "}
                          {personLabel(row.requester, row.createdBy, user)}
                        </span>
                        <span className="truncate">
                          업무담당자 ·{" "}
                          {personLabel(row.assignee, row.assigneeId, user)}
                        </span>
                      </span>
                      <DueDate
                        date={row.dueDate}
                        today={today}
                        done={row.status === "DONE"}
                      />
                    </span>
                    <span
                      className={
                        row.priority === "HIGH" ? "text-rose-500" : "muted"
                      }
                    >
                      {priorities[row.priority]}
                    </span>
                    <span className={"badge " + row.status}>
                      {statuses[row.status]}
                    </span>
                    <time className="muted hidden sm:inline text-xs">
                      {row.updatedAt.slice(0, 10)}
                    </time>
                  </button>
                );
              })
            )}
          </section>
          <footer className="flex items-center justify-center gap-3 mt-5">
            <Button
              variant="ghost"
              aria-label="이전"
              disabled={page === 1}
              onClick={() => set({ ...params, page: page - 1 })}
            >
              <ChevronLeft />
            </Button>
            {page} / {pages}
            <Button
              variant="ghost"
              aria-label="다음"
              disabled={page >= pages}
              onClick={() => set({ ...params, page: page + 1 })}
            >
              <ChevronRight />
            </Button>
          </footer>
        </>
      )}
      {editing !== undefined && (
        <Editor
          admin={admin}
          trash={trash}
          user={user}
          row={editing}
          close={() => edit(undefined)}
          saved={() => {
            edit(undefined);
            set({ ...params, page: 1 });
            cache.invalidateQueries({ queryKey: ["issues"] });
          }}
        />
      )}
    </main>
  );
}
