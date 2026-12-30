import { Assignee, type Person } from "./Assignee";
import type { View } from "./workspaceMenu";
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
import { ExcelDownload } from "./ExcelDownload";

import { RecurringTasks } from "./RecurringTasks";
import { Projects, ProjectPicker } from "./Projects";
import { Checklist } from "./Checklist";
import { WorkCalendar } from "./WorkCalendar";
import { Kanban } from "./Kanban";
import { Dashboard } from "./Dashboard";
import { WorkReport } from "./WorkReport";
import { Notifications } from "./Notifications";
import { DueDate, useToday } from "./DueDate";
import { Attachments } from "./Attachments";
import { Comments } from "./Comments";
import { History } from "./History";
import { Roles } from "./Roles";

import { statuses, statusMoves } from "./issueStatus";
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
  reviewReason?: string | null;
  projectId?: string | null;
  projectName?: string | null;
  recurringTaskId?: string | null;
  occurrenceDate?: string | null;
  createdAt: string;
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

function formatDate(value: string) {
  return value
    ? new Date(value).toLocaleString("ko-KR", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
}
function nickname(
  person: Person | null | undefined,
  id: string | null,
  user: string,
) {
  if (!id) return "미지정";
  return (person?.name ?? "정보 없음") + (id === user ? " (나)" : "");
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
  const [assignee, setAssignee] = useState(row?.assignee);
  const [projectId, setProjectId] = useState(row?.projectId ?? "");
  const isRequester = row?.createdBy === user;
  const isAssignee = row?.assigneeId === user;
  const canEdit = !!row && (admin || isRequester);
  const statusOnly = !trash && isAssignee && !canEdit;
  const readonly = !!row && (!canEdit || trash);
  const [persistedStatus, setPersistedStatus] = useState(status);
  const [reviewReason, setReviewReason] = useState(row?.reviewReason ?? null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const moves =
    row && !trash ? statusMoves(row, user, admin, persistedStatus) : [];
  const basicMoves = moves.filter(
    (value) =>
      persistedStatus !== "IN_REVIEW" &&
      value !== "IN_REVIEW" &&
      value !== "DONE",
  );
  const editableStatuses = row
    ? Object.fromEntries(
        [persistedStatus, ...basicMoves].map((value) => [
          value,
          statuses[value],
        ]),
      )
    : { OPEN: statuses.OPEN, IN_PROGRESS: statuses.IN_PROGRESS };
  const [nextStatus, chooseStatus] = useState(status);
  const updateStatus = useMutation({
    mutationFn: (input: { status: Issue["status"]; reason?: string }) =>
      api.patch("/issues/" + row!.id + "/status", input),
    onSuccess: (_, input) => {
      setStatus(input.status);
      setPersistedStatus(input.status);
      chooseStatus(input.status);
      if (input.reason) setReviewReason(input.reason);
      else if (input.status === "IN_REVIEW" || input.status === "DONE")
        setReviewReason(null);
      setRejecting(false);
      setReason("");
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
        projectId: projectId || null,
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
        if (!change.isPending && !updateStatus.isPending) close();
      }}
      className="panel m-auto w-[min(96vw,890px)] max-h-[94dvh] open:flex flex-col overflow-hidden"
    >
      <header
        className="issue-header flex items-center gap-2 shrink-0"
        data-status={status}
      >
        <h1 className="mr-auto text-xl!">
          {history
            ? "변경 이력"
            : readonly
              ? "이슈 상세"
              : row
                ? "이슈 수정"
                : "새 이슈"}
        </h1>
        {admin && (
          <span className="hidden sm:inline rounded-md px-2 py-1 bg-indigo-500/15 text-xs">
            관리자
          </span>
        )}
        {canEdit && (
          <Button variant="ghost" onClick={() => showHistory(!history)}>
            {history ? "이슈로 돌아가기" : "변경 이력"}
          </Button>
        )}
        <Button
          variant="ghost"
          aria-label="닫기"
          disabled={change.isPending || updateStatus.isPending}
          onClick={close}
        >
          <X />
        </Button>
      </header>
      {history && row && canEdit && (
        <div className="overflow-auto px-5">
          <History id={row.id} user={user} />
        </div>
      )}
      <div hidden={history} className="overflow-y-auto">
        <div className="editor-body">
          <section className="min-w-0">
            {readonly && row ? (
              <>
                <h2 className="text-xl font-bold wrap-anywhere">{row.title}</h2>
                <p className="mt-3 whitespace-pre-wrap wrap-anywhere leading-6">
                  {row.description || "설명이 없습니다."}
                </p>
              </>
            ) : (
              <fieldset disabled={change.isPending || updateStatus.isPending}>
                <label>
                  제목
                  <input
                    form="issue-edit"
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
                    form="issue-edit"
                    name="description"
                    rows={3}
                    maxLength={5000}
                    defaultValue={row?.description ?? ""}
                  />
                </label>
              </fieldset>
            )}
          </section>
          <section className="issue-info min-w-0">
            <h2 className="font-bold mb-3">업무 정보</h2>
            {readonly && row ? (
              <div className="grid gap-3 mb-4">
                {statusOnly && basicMoves.length > 0 ? (
                  <div className="flex gap-2 items-center">
                    <select
                      className="min-w-0 flex-1"
                      aria-label="담당 이슈 상태"
                      value={nextStatus}
                      disabled={updateStatus.isPending}
                      onChange={(e) =>
                        chooseStatus(e.target.value as Issue["status"])
                      }
                    >
                      {options(editableStatuses)}
                    </select>
                    <Button
                      className="shrink-0 disabled:opacity-100 disabled:bg-slate-600"
                      disabled={nextStatus === status || updateStatus.isPending}
                      onClick={() =>
                        updateStatus.mutate({ status: nextStatus })
                      }
                    >
                      상태 변경
                    </Button>
                  </div>
                ) : (
                  <span className="tag w-fit" data-status={status}>
                    {statuses[status]}
                  </span>
                )}
                <div className="flex items-center gap-3">
                  <span className="tag" data-priority={priority}>
                    우선순위 {priorities[priority]}
                  </span>
                  {types[row.type]}
                </div>
                {dueDate ? (
                  <DueDate
                    date={dueDate}
                    today={today}
                    done={status === "DONE"}
                  />
                ) : (
                  <span className="muted">마감일 미지정</span>
                )}
                <b>프로젝트</b>
                <p className="wrap-anywhere">{row.projectName ?? "미지정"}</p>
                <b>업무요청자</b>
                <p className="wrap-anywhere">
                  {personLabel(row.requester, row.createdBy, user)}
                </p>
                <b>업무담당자</b>
                <p className="wrap-anywhere">
                  {personLabel(row.assignee, row.assigneeId, user)}
                </p>
              </div>
            ) : (
              <form
                id="issue-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!readonly && !change.isPending)
                    change.mutate(new FormData(e.currentTarget));
                }}
              >
                <fieldset disabled={change.isPending || updateStatus.isPending}>
                  <div className="grid grid-cols-2 gap-x-2">
                    <label>
                      상태
                      <select
                        data-status={status}
                        className="border-l-4! border-l-[var(--tone)]!"
                        name="status"
                        value={status}
                        onChange={(e) =>
                          setStatus(e.target.value as Issue["status"])
                        }
                      >
                        {options(editableStatuses)}
                      </select>
                    </label>
                    <label>
                      우선순위
                      <select
                        data-priority={priority}
                        className="border-l-4! border-l-[var(--tone)]!"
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
                  <label>
                    유형
                    <select name="type" defaultValue={row?.type}>
                      {options(types)}
                    </select>
                  </label>
                  <label>
                    프로젝트
                    <ProjectPicker
                      user={user}
                      admin={admin}
                      value={projectId}
                      onChange={setProjectId}
                      currentName={row?.projectName}
                    />
                  </label>
                  <div className="mb-3">
                    <div className="flex justify-between items-center">
                      <label htmlFor="issue-date" className="mb-0!">
                        마감일
                      </label>
                      {dueDate && (
                        <button
                          type="button"
                          className="muted text-xs"
                          onClick={() => setDueDate("")}
                        >
                          마감일 해제
                        </button>
                      )}
                    </div>
                    <input
                      className="w-full mt-1"
                      id="issue-date"
                      type="date"
                      aria-label="마감일"
                      max="9999-12-31"
                      min="0001-01-01"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                    <DueDate
                      date={dueDate}
                      today={today}
                      done={status === "DONE"}
                      compact
                    />
                  </div>
                  <b>업무요청자</b>
                  <p className="mb-3 mt-1 wrap-anywhere">
                    {row
                      ? personLabel(row.requester, row.createdBy, user)
                      : "나"}
                  </p>
                  {row && persistedStatus === "IN_REVIEW" ? (
                    <div className="mb-3">
                      <input
                        type="hidden"
                        name="assigneeId"
                        value={row.assigneeId ?? ""}
                      />
                      <b>업무담당자</b>
                      <p className="wrap-anywhere mt-1">
                        {personLabel(row.assignee, row.assigneeId, user)}
                      </p>
                    </div>
                  ) : (
                    <Assignee
                      person={assignee}
                      select={setAssignee}
                      id={row?.assigneeId}
                    />
                  )}
                </fieldset>
              </form>
            )}
            {row && !trash && (
              <div className="space-y-2 mb-4">
                {reviewReason && (
                  <p className="rounded-lg p-3 text-sm bg-rose-500/10 wrap-anywhere">
                    <b>반려 사유</b>
                    <br />
                    {reviewReason}
                  </p>
                )}
                {moves.includes("IN_REVIEW") && (
                  <Button
                    className="w-full"
                    disabled={
                      status !== persistedStatus ||
                      change.isPending ||
                      updateStatus.isPending
                    }
                    onClick={() => updateStatus.mutate({ status: "IN_REVIEW" })}
                  >
                    검수 요청
                  </Button>
                )}
                {persistedStatus === "IN_REVIEW" && moves.includes("DONE") && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        disabled={change.isPending || updateStatus.isPending}
                        onClick={() => updateStatus.mutate({ status: "DONE" })}
                      >
                        검수 승인
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={change.isPending || updateStatus.isPending}
                        onClick={() => setRejecting(!rejecting)}
                      >
                        반려
                      </Button>
                    </div>
                    {rejecting && (
                      <>
                        <textarea
                          className="w-full resize-y"
                          rows={3}
                          aria-label="반려 사유"
                          placeholder="반려 사유를 입력하세요"
                          maxLength={500}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                        <Button
                          variant="destructive"
                          className="w-full"
                          disabled={!reason.trim() || updateStatus.isPending}
                          onClick={() =>
                            updateStatus.mutate({
                              status: "IN_PROGRESS",
                              reason: reason.trim(),
                            })
                          }
                        >
                          반려 확인
                        </Button>
                      </>
                    )}
                  </>
                )}
                {persistedStatus === "IN_REVIEW" && !moves.includes("DONE") && (
                  <p className="muted text-sm">
                    업무요청자의 검수를 기다리는 중입니다.
                  </p>
                )}
              </div>
            )}
            {row && (
              <div className="muted text-xs border-t border-slate-400/25 pt-3 space-y-1">
                <p>등록일 · {formatDate(row.createdAt)}</p>
                <p>최종 수정일 · {formatDate(row.updatedAt)}</p>
              </div>
            )}
          </section>
          {row && !trash && (
            <div className="min-w-0">
              <Attachments
                key={row.id + "-attachments"}
                id={row.id}
                user={user}
                admin={admin}
              />
              <Comments key={row.id} id={row.id} user={user} admin={admin} />
            </div>
          )}
        </div>
      </div>
      {!history && (
        <footer className="shrink-0 flex gap-2 items-center justify-end px-5 py-3 border-t border-slate-400/25">
          {(change.error || updateStatus.error) && (
            <p role="alert">{message(change.error || updateStatus.error)}</p>
          )}
          {row && !readonly && (
            <Button
              className="mr-auto"
              variant="destructive"
              disabled={change.isPending}
              onClick={() => {
                if (confirm("이 이슈를 삭제할까요?")) change.mutate(null);
              }}
            >
              삭제
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={change.isPending || updateStatus.isPending}
            onClick={close}
          >
            {readonly ? "확인" : "취소"}
          </Button>
          {!readonly && (
            <Button form="issue-edit" type="submit" disabled={change.isPending}>
              {row ? "저장" : "등록"}
            </Button>
          )}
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
        </footer>
      )}
    </dialog>
  );
}
export function Board({
  user,
  admin,
  view,
  initialStatus,
  initialProject,
  openProject,
  openList,
  openChecklist,
}: {
  user: string;
  admin: boolean;
  view: View;
  initialStatus: Issue["status"] | "";
  initialProject: string;
  openProject: (id: string) => void;
  openList: (status: Issue["status"] | "") => void;
  openChecklist: () => void;
}) {
  const today = useToday();
  const trash = view === "휴지통";
  const roles = view === "권한 관리";
  const [editing, edit] = useState<Issue | null>();
  const [params, set] = useState({
    page: 1,
    pageSize: 10,
    status: initialStatus as string,
    priority: "",
    keyword: "",
    dueOrder: "",
    projectId: initialProject,
  });
  const { page, pageSize, status, priority, keyword } = params;
  const filters = {
    deletedOnly: trash || undefined,
    assignedToMe: view === "내 담당 이슈" || undefined,
    projectId: params.projectId || undefined,
    sortBy: params.dueOrder ? "dueDate" : trash ? "updatedAt" : undefined,
    sortOrder: params.dueOrder || undefined,
    status: status || undefined,
    priority: priority || undefined,
    keyword: keyword || undefined,
  };
  const list = useQuery({
    enabled:
      !roles &&
      view !== "대시보드" &&
      view !== "업무 리포트" &&
      view !== "칸반 보드" &&
      view !== "오늘 체크리스트" &&
      view !== "업무 캘린더" &&
      view !== "프로젝트 관리" &&
      view !== "반복 업무",
    queryKey: ["issues", user, admin, view, params],
    queryFn: async ({ signal }) =>
      (
        await api.get("/issues", {
          signal,
          params: {
            page,
            pageSize,
            ...filters,
          },
        })
      ).data.data as { items: Issue[]; total: number },
  });
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize));
  return (
    <main className="min-w-0 flex-1 px-5 py-8 md:p-12 max-w-6xl mx-auto">
      {view === "업무 리포트" ? (
        <WorkReport user={user} admin={admin} today={today} openIssue={edit} />
      ) : view === "반복 업무" ? (
        <RecurringTasks
          user={user}
          admin={admin}
          today={today}
          openIssue={edit}
        />
      ) : view === "프로젝트 관리" ? (
        <Projects
          user={user}
          admin={admin}
          openProject={openProject}
          openIssue={edit}
        />
      ) : view === "업무 캘린더" ? (
        <WorkCalendar user={user} admin={admin} today={today} edit={edit} />
      ) : view === "오늘 체크리스트" ? (
        <Checklist user={user} today={today} openIssue={edit} />
      ) : view === "칸반 보드" ? (
        <Kanban user={user} admin={admin} today={today} edit={edit} />
      ) : view === "대시보드" ? (
        <Dashboard
          openList={openList}
          openChecklist={openChecklist}
          user={user}
          admin={admin}
          today={today}
          openIssue={edit}
        />
      ) : roles && admin ? (
        <>
          <h1 className="mb-6">권한 관리</h1>
          <Roles user={user} />
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-3 justify-between items-center mb-8">
            <h1>
              {view} <span className="muted text-base">{list.data?.total}</span>
            </h1>
            {!trash && (
              <div className="flex items-center gap-2">
                <ExcelDownload
                  path="/issues/export"
                  params={filters}
                  fileName={
                    view === "내 담당 이슈" ? "my-issues.xlsx" : "issues.xlsx"
                  }
                />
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
            <ProjectPicker
              filter
              user={user}
              admin={admin}
              value={params.projectId}
              onChange={(projectId) => set({ ...params, page: 1, projectId })}
            />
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
                    className="issue flex flex-wrap w-full items-center gap-3 p-4 text-left"
                    onClick={() => edit(row)}
                  >
                    <Icon
                      aria-label={types[row.type]}
                      className="text-indigo-500"
                    />
                    <span className="flex-1 min-w-0">
                      <b className="block truncate">{row.title}</b>
                      {row.recurringTaskId && (
                        <small className="muted text-xs">반복 업무</small>
                      )}
                      {row.projectName && (
                        <small className="muted block truncate">
                          {row.projectName}
                        </small>
                      )}
                      <span className="flex flex-col xl:flex-row xl:flex-wrap gap-x-4 mt-1 muted text-xs">
                        <span className="truncate">
                          업무요청자 ·{" "}
                          {nickname(row.requester, row.createdBy, user)}
                        </span>
                        <span className="truncate">
                          업무담당자 ·{" "}
                          {nickname(row.assignee, row.assigneeId, user)}
                        </span>
                      </span>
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
                    <span className="flex justify-end w-full sm:w-36 shrink-0 text-xs">
                      {row.dueDate ? (
                        <DueDate
                          date={row.dueDate}
                          today={today}
                          done={row.status === "DONE"}
                          list
                        />
                      ) : (
                        <span className="muted">마감일 미지정</span>
                      )}
                    </span>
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
