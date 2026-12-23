import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import { api, message } from "./api";
import { Button } from "./button";
import { DueDate } from "./DueDate";
import { ProjectPicker } from "./Projects";
import { Notifications } from "./Notifications";
import { statuses } from "./issueStatus";
import type { Issue } from "./Board";

const oneDay = 86400000;
const dateText = (date: number) => new Date(date).toISOString().slice(0, 10);
const startOfMonth = (date: number) => {
  const d = new Date(date);
  d.setUTCDate(1);
  return d.getTime();
};
const moveMonth = (month: number, offset: number) => {
  const d = new Date(month);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.getTime();
};
const priorities = { HIGH: "높음", MEDIUM: "보통", LOW: "낮음" };
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

type CalendarPage = { total: number; pageSize: number; items: Issue[] };
type Props = {
  user: string;
  admin: boolean;
  today: number;
  edit: (row: Issue) => void;
};

export function WorkCalendar({ user, admin, today, edit }: Props) {
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [projectId, setProjectId] = useState("");
  const [selected, setSelected] = useState(() => dateText(today));
  const followingMonth = moveMonth(month, 1);
  const from = dateText(month),
    to = dateText(followingMonth - oneDay);
  const padding = new Date(month).getUTCDay();
  const monthDays = Math.round((followingMonth - month) / oneDay);
  const cells = Math.ceil((padding + monthDays) / 7) * 7;
  const monthLabel = new Date(month).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const list = useQuery({
    queryKey: ["issues", user, admin, "calendar", from, to, projectId],
    queryFn: async ({ signal }) => {
      const rows = new Map<string, Issue>();
      for (let page = 1; ; page++) {
        const result: CalendarPage = (
          await api.get("/issues/calendar", {
            signal,
            params: { from, to, page, projectId: projectId || undefined },
          })
        ).data.data;
        for (const row of result.items) rows.set(row.id, row);
        if (!result.items.length || page * result.pageSize >= result.total)
          break;
      }
      return [...rows.values()];
    },
  });
  const groups = new Map<string, Issue[]>();
  for (const row of list.data ?? []) {
    if (!row.dueDate) continue;
    const entries = groups.get(row.dueDate) ?? [];
    entries.push(row);
    groups.set(row.dueDate, entries);
  }
  const selectedRows = groups.get(selected) ?? [];

  function navigate(offset: number) {
    const next = moveMonth(month, offset);
    setMonth(next);
    setSelected(dateText(next === startOfMonth(today) ? today : next));
  }
  function goToday() {
    setMonth(startOfMonth(today));
    setSelected(dateText(today));
  }
  function warning(row: Issue) {
    if (row.status === "DONE" || !row.dueDate) return "";
    const days = (Date.parse(row.dueDate) - today) / oneDay;
    return days < 0 ? "기한 초과" : days <= 3 ? "마감 임박" : "";
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h1>업무 캘린더</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            aria-label="캘린더 새로고침"
            disabled={list.isFetching}
            onClick={() => list.refetch()}
          >
            <RefreshCw className={list.isFetching ? "animate-spin" : ""} />
          </Button>
          <Notifications user={user} openIssue={edit} />
        </div>
      </header>
      <div className="mb-3">
        <ProjectPicker
          filter
          user={user}
          admin={admin}
          value={projectId}
          onChange={setProjectId}
        />
      </div>
      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4 border-b border-slate-400/25">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              aria-label="이전 달"
              disabled={from === "0001-01-01"}
              onClick={() => navigate(-1)}
            >
              <ChevronLeft />
            </Button>
            <h2
              className="font-bold text-base sm:text-lg tabular-nums"
              aria-live="polite"
            >
              {monthLabel}
            </h2>
            <Button
              variant="ghost"
              aria-label="다음 달"
              disabled={from === "9999-12-01"}
              onClick={() => navigate(1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted text-xs hidden sm:inline">
              {list.data?.length ?? 0}건
            </span>
            <Button variant="ghost" onClick={goToday}>
              오늘
            </Button>
          </div>
        </div>
        {list.error ? (
          <div className="p-4" role="alert">
            {message(list.error)}{" "}
            <Button variant="ghost" onClick={() => list.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : list.isPending ? (
          <p className="p-5 muted">일정 불러오는 중…</p>
        ) : (
          <>
            <div className="grid grid-cols-7 bg-slate-400/5 border-b border-slate-400/20">
              {weekdays.map((label, index) => (
                <div
                  key={label}
                  className={
                    "text-center py-2 text-xs font-semibold " +
                    (index === 0
                      ? "text-rose-500"
                      : index === 6
                        ? "text-blue-500"
                        : "muted")
                  }
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7" aria-label={monthLabel + " 달력"}>
              {Array.from({ length: cells }, (_, index) => {
                const number = index - padding + 1;
                const inside = number >= 1 && number <= monthDays;
                if (!inside)
                  return (
                    <div
                      key={index}
                      aria-hidden="true"
                      className="min-h-16 lg:min-h-24 border-b border-r border-slate-400/15 bg-slate-400/5"
                    />
                  );
                const day = month + (number - 1) * oneDay;
                const date = dateText(day);
                const entries = groups.get(date) ?? [];
                const active = date === selected;
                const isToday = day === today;
                const overdue = entries.some(
                  (row) => warning(row) === "기한 초과",
                );
                return (
                  <div
                    key={index}
                    className={
                      "min-w-0 min-h-16 lg:min-h-24 lg:p-1 border-b border-r border-slate-400/15 " +
                      (active ? "bg-indigo-500/10" : "")
                    }
                  >
                    <button
                      className="flex w-full items-center justify-center lg:justify-between gap-1 py-1.5 px-1 rounded focus-visible:ring-2 focus-visible:ring-indigo-500"
                      aria-label={date + " 업무 " + entries.length + "건"}
                      aria-pressed={active}
                      onClick={() => setSelected(date)}
                    >
                      <span
                        className={
                          "flex size-7 items-center justify-center rounded-full text-xs font-bold " +
                          (isToday
                            ? "bg-indigo-600 text-white"
                            : active
                              ? "text-indigo-600"
                              : "")
                        }
                      >
                        {number}
                      </span>
                      {!!entries.length && (
                        <span
                          className={
                            "hidden lg:inline text-[10px] " +
                            (overdue ? "text-rose-500" : "muted")
                          }
                        >
                          {entries.length}건
                        </span>
                      )}
                    </button>
                    {!!entries.length && (
                      <button
                        className={
                          "lg:hidden flex justify-center items-center gap-1 mx-auto text-[10px] " +
                          (overdue ? "text-rose-500" : "muted")
                        }
                        onClick={() => setSelected(date)}
                        aria-label={date + " 일정 보기"}
                      >
                        <span className="size-1.5 rounded-full bg-current" />
                        {entries.length}
                      </button>
                    )}
                    <div className="hidden lg:grid gap-1">
                      {entries.slice(0, 2).map((row) => (
                        <button
                          key={row.id}
                          type="button"
                          className="flex min-w-0 items-center gap-1 rounded px-1.5 py-1 text-left text-[11px] bg-slate-400/10 hover:bg-indigo-500/15"
                          aria-label={row.title + " " + statuses[row.status]}
                          title={
                            row.title +
                            " · " +
                            statuses[row.status] +
                            " " +
                            warning(row)
                          }
                          onClick={() => edit(row)}
                        >
                          <span
                            data-status={row.status}
                            className="size-2 shrink-0 rounded-full bg-[var(--tone)]"
                          />
                          <span
                            className={
                              "truncate " +
                              (warning(row) === "기한 초과"
                                ? "text-rose-500"
                                : warning(row) === "마감 임박"
                                  ? "text-orange-500"
                                  : "")
                            }
                          >
                            {row.title}
                          </span>
                        </button>
                      ))}
                      {entries.length > 2 && (
                        <button
                          className="text-[11px] muted text-left px-1.5 hover:underline"
                          onClick={() => setSelected(date)}
                        >
                          +{entries.length - 2}건 더 보기
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 p-3 text-xs muted">
              {Object.entries(statuses).map(([state, label]) => (
                <span className="flex items-center gap-1" key={state}>
                  <span
                    data-status={state}
                    className="size-2 rounded-full bg-[var(--tone)]"
                  />
                  {label}
                </span>
              ))}
              <span className="text-rose-500">기한 초과</span>
              <span className="text-orange-500">마감 임박</span>
            </div>
          </>
        )}
      </section>
      <section className="panel mt-4 p-4 sm:p-5" aria-label="선택 날짜 업무">
        <h2 className="flex items-center gap-2 font-bold mb-3">
          <CalendarDays size={18} />
          {selected}{" "}
          <span className="muted text-sm">{selectedRows.length}건</span>
        </h2>
        {!selectedRows.length ? (
          <p className="text-sm muted py-4 text-center">
            이 날짜에 마감되는 업무가 없습니다.
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto overscroll-contain">
            {selectedRows.map((row) => (
              <button
                key={row.id}
                className="flex flex-wrap sm:flex-nowrap w-full items-center gap-2 sm:gap-3 text-left border-t border-slate-400/20 py-3 hover:text-indigo-500"
                onClick={() => edit(row)}
              >
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{row.title}</b>
                  <small className="muted">
                    업무담당자 · {row.assignee?.name ?? "미지정"}
                  </small>
                </span>
                <span className="tag text-xs" data-priority={row.priority}>
                  {priorities[row.priority]}
                </span>
                <span className="tag text-xs" data-status={row.status}>
                  {statuses[row.status]}
                </span>
                <DueDate
                  date={row.dueDate}
                  today={today}
                  done={row.status === "DONE"}
                  compact
                />
                <ChevronRight size={17} className="muted shrink-0" />
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
