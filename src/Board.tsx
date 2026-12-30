import { useState } from "react";
import { cache } from "./api";
import { Checklist } from "./Checklist";
import { Dashboard } from "./Dashboard";
import { useToday } from "./DueDate";
import { IssueEditor } from "./IssueEditor";
import { IssueList } from "./IssueList";
import type { Issue } from "./issue";
import { Kanban } from "./Kanban";
import { Projects } from "./Projects";
import { RecurringTasks } from "./RecurringTasks";
import { Roles } from "./Roles";
import { WorkCalendar } from "./WorkCalendar";
import { WorkReport } from "./WorkReport";
import type { View } from "./workspaceMenu";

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
  const [editing, edit] = useState<Issue | null>();
  const [page, setPage] = useState(1);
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
      ) : view === "권한 관리" ? (
        admin && (
          <>
            <h1 className="mb-6">권한 관리</h1>
            <Roles user={user} />
          </>
        )
      ) : (
        <IssueList
          view={view}
          user={user}
          admin={admin}
          today={today}
          page={page}
          setPage={setPage}
          initialStatus={initialStatus}
          initialProject={initialProject}
          openIssue={edit}
        />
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
            setPage(1);
            cache.invalidateQueries({ queryKey: ["issues"] });
          }}
        />
      )}
    </main>
  );
}
