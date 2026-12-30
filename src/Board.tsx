import type { Person } from "./Assignee";
import type { View } from "./workspaceMenu";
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
import { Roles } from "./Roles";

import { statuses } from "./issueStatus";
import { IssueEditor } from "./IssueEditor";
import { options, priorities, types, type Issue } from "./issue";

const icons = { TASK: SquareCheck, FEATURE: Lightbulb, BUG: Bug };

function nickname(
  person: Person | null | undefined,
  id: string | null,
  user: string,
) {
  if (!id) return "미지정";
  return (person?.name ?? "정보 없음") + (id === user ? " (나)" : "");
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
        <IssueEditor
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
