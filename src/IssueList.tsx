import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  Inbox,
  ChevronLeft,
  ChevronRight,
  Bug,
  SquareCheck,
  Lightbulb,
} from "lucide-react";
import { api, message } from "./api";
import type { Person } from "./Assignee";
import { Button } from "./button";
import { DueDate } from "./DueDate";
import { ExcelDownload } from "./ExcelDownload";
import { options, priorities, types, type Issue } from "./issue";
import { statuses } from "./issueStatus";
import { Notifications } from "./Notifications";
import { ProjectPicker } from "./Projects";

const icons = { TASK: SquareCheck, FEATURE: Lightbulb, BUG: Bug };

function nickname(
  person: Person | null | undefined,
  id: string | null,
  user: string,
) {
  if (!id) return "미지정";
  return (person?.name ?? "정보 없음") + (id === user ? " (나)" : "");
}

export function IssueList({
  view,
  user,
  admin,
  today,
  page,
  setPage,
  initialStatus,
  initialProject,
  openIssue,
}: {
  view: "전체 이슈" | "내 담당 이슈" | "휴지통";
  user: string;
  admin: boolean;
  today: number;
  page: number;
  setPage: (page: number) => void;
  initialStatus: Issue["status"] | "";
  initialProject: string;
  openIssue: (issue: Issue | null) => void;
}) {
  const trash = view === "휴지통";
  const pageSize = 10;
  const [selection, setSelection] = useState({
    status: initialStatus as string,
    priority: "",
    keyword: "",
    dueOrder: "",
    projectId: initialProject,
  });
  const { status, priority, keyword, dueOrder, projectId } = selection;
  const filters = {
    deletedOnly: trash || undefined,
    assignedToMe: view === "내 담당 이슈" || undefined,
    projectId: projectId || undefined,
    sortBy: dueOrder ? "dueDate" : trash ? "updatedAt" : undefined,
    sortOrder: dueOrder || undefined,
    status: status || undefined,
    priority: priority || undefined,
    keyword: keyword || undefined,
  };

  function updateFilters(patch: Partial<typeof selection>) {
    setPage(1);
    setSelection((current) => ({ ...current, ...patch }));
  }

  const list = useQuery({
    queryKey: ["issues", user, admin, view, { page, pageSize, ...selection }],
    queryFn: async ({ signal }) =>
      (
        await api.get("/issues", {
          signal,
          params: { page, pageSize, ...filters },
        })
      ).data.data as {
        items: Issue[];
        total: number;
      },
  });
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / pageSize));

  return (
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
            <Notifications user={user} openIssue={openIssue} />
            <Button onClick={() => openIssue(null)}>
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
          onChange={(e) => updateFilters({ keyword: e.target.value })}
        />
        <select
          aria-label="상태"
          value={status}
          onChange={(e) => updateFilters({ status: e.target.value })}
        >
          <option value="">모든 상태</option>
          {options(statuses)}
        </select>
        <select
          aria-label="우선순위"
          value={priority}
          onChange={(e) => updateFilters({ priority: e.target.value })}
        >
          <option value="">모든 우선순위</option>
          {options(priorities)}
        </select>
        <ProjectPicker
          filter
          user={user}
          admin={admin}
          value={projectId}
          onChange={(projectId) => updateFilters({ projectId })}
        />
        <select
          aria-label="정렬"
          value={dueOrder}
          onChange={(e) => updateFilters({ dueOrder: e.target.value })}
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
                onClick={() => openIssue(row)}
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
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </Button>
        {page} / {pages}
        <Button
          variant="ghost"
          aria-label="다음"
          disabled={page >= pages}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </Button>
      </footer>
    </>
  );
}
