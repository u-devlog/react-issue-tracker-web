import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarX2,
  CircleCheck,
  ListTodo,
  Percent,
  RefreshCw,
} from "lucide-react";
import { api, message } from "./api";
import { Button } from "./button";
import { ExcelDownload } from "./ExcelDownload";
import { Notifications } from "./Notifications";
import { ProjectPicker } from "./Projects";
import { statuses } from "./issueStatus";
import type { Issue } from "./Board";

type Counts = {
  total: number;
  open: number;
  inProgress: number;
  inReview: number;
  done: number;
  overdue: number;
  completionRate: number;
};
type Group = { id: string | null; name: string; counts: Counts };
type Report = {
  summary: Counts;
  projects: Group[];
  assignees: Group[];
  assigneeOptions: { id: string; name: string }[];
};
const series = [
  { status: "OPEN", key: "open" },
  { status: "IN_PROGRESS", key: "inProgress" },
  { status: "IN_REVIEW", key: "inReview" },
  { status: "DONE", key: "done" },
] as const;

function Distribution({ counts }: { counts: Counts }) {
  return (
    <section className="panel p-5" aria-label="상태별 업무 분포">
      <h2 className="font-bold text-base mb-4">상태별 업무 분포</h2>
      <div className="grid sm:grid-cols-[auto_1fr] items-center gap-6">
        <div
          className="size-28 mx-auto rounded-full grid place-items-center"
          role="img"
          aria-label={`완료율 ${counts.completionRate}%`}
          style={{
            background: `conic-gradient(#059669 ${counts.completionRate}%, var(--line) 0)`,
          }}
        >
          <span className="size-22 rounded-full grid place-items-center bg-[var(--paper)] text-xl font-bold">
            {counts.completionRate}%
          </span>
        </div>
        <div className="grid gap-3">
          {series.map(({ status, key }) => (
            <div key={status}>
              <div className="flex justify-between text-sm mb-1">
                <span>{statuses[status]}</span>
                <strong>{counts[key]}건</strong>
              </div>
              <div className="h-2 rounded-full bg-slate-400/15 overflow-hidden">
                <div
                  data-status={status}
                  className="h-full rounded-full bg-[var(--tone)]"
                  style={{
                    width:
                      (counts.total ? (counts[key] / counts.total) * 100 : 0) +
                      "%",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function GroupChart({ title, groups }: { title: string; groups: Group[] }) {
  const max = Math.max(1, ...groups.map((g) => g.counts.total));
  return (
    <section className="panel p-5 min-w-0" aria-label={title}>
      <h2 className="font-bold text-base mb-4">{title}</h2>
      {!groups.length ? (
        <p className="muted text-center py-9">조회된 업무가 없습니다.</p>
      ) : (
        <div className="grid gap-4 max-h-96 overflow-y-auto pr-1">
          {groups.map(({ id, name, counts }) => (
            <div key={id ?? "none"} className="min-w-0">
              <div className="flex flex-wrap justify-between gap-x-3 mb-1">
                <b className="break-all">{name}</b>
                <span className="text-xs muted">
                  완료 {counts.done}/{counts.total}건 · {counts.completionRate}%
                </span>
              </div>
              <div
                className="flex h-3 bg-slate-400/10 rounded-full overflow-hidden"
                role="img"
                aria-label={series
                  .map(
                    ({ status, key }) =>
                      statuses[status] + " " + counts[key] + "건",
                  )
                  .join(", ")}
              >
                {series.map(({ status, key }) => (
                  <div
                    key={status}
                    data-status={status}
                    className="bg-[var(--tone)]"
                    style={{ width: (counts[key] / max) * 100 + "%" }}
                  />
                ))}
              </div>
              {counts.overdue > 0 && (
                <p className="text-xs text-rose-500 mt-1">
                  기한 초과 {counts.overdue}건
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function WorkReport({
  user,
  admin,
  today,
  openIssue,
}: {
  user: string;
  admin: boolean;
  today: number;
  openIssue: (row: Issue) => void;
}) {
  const date = new Date(today).toISOString().slice(0, 10);
  const [from, setFrom] = useState(date.slice(0, 8) + "01");
  const [to, setTo] = useState(date);
  const [projectId, setProjectId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const valid =
    !!from && !!to && from <= to && from > "0001-01-01" && to < "9999-12-31";
  const filters = {
    from,
    to,
    projectId: projectId || undefined,
    assigneeId: assigneeId || undefined,
  };
  const report = useQuery({
    enabled: valid,
    queryKey: [
      "issues",
      user,
      admin,
      "report",
      from,
      to,
      projectId,
      assigneeId,
    ],
    queryFn: async ({ signal }): Promise<Report> =>
      (
        await api.get("/issues/report", {
          signal,
          params: filters,
        })
      ).data.data,
  });
  const data = report.data;
  const cards = data && [
    {
      label: "등록 업무",
      value: data.summary.total,
      unit: "건",
      Icon: ListTodo,
      color: "text-indigo-500",
    },
    {
      label: "완료 업무",
      value: data.summary.done,
      unit: "건",
      Icon: CircleCheck,
      color: "text-emerald-500",
    },
    {
      label: "완료율",
      value: data.summary.completionRate,
      unit: "%",
      Icon: Percent,
      color: "text-blue-500",
    },
    {
      label: "기한 초과",
      value: data.summary.overdue,
      unit: "건",
      Icon: CalendarX2,
      color: "text-rose-500",
    },
  ];
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1>업무 리포트</h1>
          <p className="muted text-xs mt-1">
            등록일 기준 · 현재 업무 상태 · 한국 시간(KST)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExcelDownload
            path="/issues/report/export"
            params={filters}
            fileName={"work-report-" + from + "-" + to + ".xlsx"}
            disabled={!valid}
          />
          <Button
            variant="ghost"
            aria-label="리포트 새로고침"
            disabled={!valid || report.isFetching}
            onClick={() => report.refetch()}
          >
            <RefreshCw className={report.isFetching ? "animate-spin" : ""} />
          </Button>
          <Notifications user={user} openIssue={openIssue} />
        </div>
      </header>
      <section className="panel p-4 mb-4">
        <div className="flex flex-wrap gap-2 mb-4">
          <Button
            variant="ghost"
            onClick={() => {
              setFrom(
                new Date(today - 6 * 86400000).toISOString().slice(0, 10),
              );
              setTo(date);
              setAssigneeId("");
            }}
          >
            최근 7일
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setFrom(date.slice(0, 8) + "01");
              setTo(date);
              setAssigneeId("");
            }}
          >
            이번 달
          </Button>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
          <label className="mb-0!">
            시작일
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setAssigneeId("");
              }}
            />
          </label>
          <label className="mb-0!">
            종료일
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setAssigneeId("");
              }}
            />
          </label>
          <div className="grid gap-1.5">
            <b>프로젝트</b>
            <ProjectPicker
              filter
              user={user}
              admin={admin}
              value={projectId}
              onChange={setProjectId}
            />
          </div>
          <label className="mb-0!">
            업무담당자
            <select
              aria-label="업무담당자 필터"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              disabled={!data && !assigneeId}
            >
              <option value="">모든 담당자</option>
              {assigneeId &&
                !data?.assigneeOptions.some((p) => p.id === assigneeId) && (
                  <option value={assigneeId}>선택된 담당자</option>
                )}
              {data?.assigneeOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      {!valid ? (
        <p role="alert">조회 기간을 확인해주세요.</p>
      ) : report.error ? (
        <p role="alert">
          {message(report.error)}{" "}
          <Button variant="ghost" onClick={() => report.refetch()}>
            다시 시도
          </Button>
        </p>
      ) : !data || !cards ? (
        <p className="muted">업무 리포트 불러오는 중…</p>
      ) : (
        <div className="grid gap-4">
          <div
            className="grid grid-cols-2 xl:grid-cols-4 gap-3"
            aria-label="업무 리포트 요약"
          >
            {cards.map(({ label, value, unit, Icon, color }) => (
              <section className="panel p-4" key={label} aria-label={label}>
                <div className="flex gap-2 items-center font-semibold">
                  <Icon size={18} className={color} />
                  {label}
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums">
                  {value}
                  <span className="muted text-sm ml-1">{unit}</span>
                </p>
              </section>
            ))}
          </div>
          <Distribution counts={data.summary} />
          <div className="flex flex-wrap gap-x-4 gap-y-2 muted text-xs">
            {series.map(({ status }) => (
              <span className="flex items-center gap-1.5" key={status}>
                <i
                  data-status={status}
                  className="size-2.5 rounded-sm bg-[var(--tone)]"
                />
                {statuses[status]}
              </span>
            ))}
          </div>
          <div className="grid lg:grid-cols-2 gap-4">
            <GroupChart title="프로젝트별 업무 현황" groups={data.projects} />
            <GroupChart title="담당자별 업무 현황" groups={data.assignees} />
          </div>
        </div>
      )}
    </>
  );
}
