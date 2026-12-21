import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ListTodo,
  Circle,
  Clock3,
  CircleCheck,
  CalendarClock,
  CalendarX2,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
} from "lucide-react";
import { api, message } from "./api";
import { Button } from "./button";
import { DueDate } from "./DueDate";
import { Notifications } from "./Notifications";
import type { Issue } from "./Board";

type Page = {
  total: number;
  pageNumber: number;
  pageSize: number;
  items: Issue[];
};
type Stats = {
  total: number;
  open: number;
  inProgress: number;
  done: number;
  completionRate: number;
  overdue: Page;
  upcoming: Page;
  myToday: Page;
  myOverdue: Page;
};
type Props = {
  user: string;
  admin: boolean;
  today: number;
  openIssue: (row: Issue) => void;
};

function Deadlines({
  late,
  page,
  today,
  openIssue,
  setPage,
  mine = false,
}: {
  late: boolean;
  page: Page;
  setPage: (n: number) => void;
  mine?: boolean;
} & Pick<Props, "today" | "openIssue">) {
  const title = mine
    ? late
      ? "지연된 내 업무"
      : "오늘 마감"
    : late
      ? "기한 초과"
      : "마감 임박";
  const Icon = late ? CalendarX2 : CalendarClock;
  const pages = Math.max(1, Math.ceil(page.total / page.pageSize));
  return (
    <section
      className={
        mine ? "min-w-0 flex flex-col" : "panel min-w-0 p-5 flex flex-col"
      }
      aria-label={title}
    >
      <h2 className="flex items-center gap-2 font-bold text-base mb-2">
        <Icon
          size={19}
          className={late ? "text-rose-500" : "text-orange-500"}
        />
        {title}
        <span className="muted text-sm">{page.total}건</span>
      </h2>
      {page.items.map((row) => (
        <button
          key={row.id}
          onClick={() => openIssue(row)}
          className="flex w-full text-left items-center gap-3 py-3 border-t border-slate-400/20 hover:text-indigo-500"
        >
          <span className="flex-1 min-w-0">
            <b className="block truncate">{row.title}</b>
            <DueDate date={row.dueDate} today={today} done={false} />
          </span>
          <span className="flex flex-col items-end gap-1 text-xs shrink-0">
            {mine && (
              <span className="tag" data-priority={row.priority}>
                {{ HIGH: "높음", MEDIUM: "보통", LOW: "낮음" }[row.priority]}
              </span>
            )}
            <span className="muted">
              {row.status === "OPEN" ? "대기" : "진행 중"}
            </span>
          </span>
          <ChevronRight className="muted shrink-0" />
        </button>
      ))}
      {!page.items.length && (
        <p className="muted text-center py-10">
          {page.total
            ? "이 페이지에 이슈가 없습니다."
            : title + " 이슈가 없습니다."}
        </p>
      )}
      {(pages > 1 || page.pageNumber > 1) && (
        <div className="mt-auto flex items-center justify-center gap-2 pt-2">
          <Button
            variant="ghost"
            aria-label={title + " 이전"}
            disabled={page.pageNumber === 1}
            onClick={() => setPage(Math.min(pages, page.pageNumber - 1))}
          >
            <ChevronLeft />
          </Button>
          {page.pageNumber} / {pages}
          <Button
            variant="ghost"
            aria-label={title + " 다음"}
            disabled={page.pageNumber >= pages}
            onClick={() => setPage(page.pageNumber + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </section>
  );
}

export function Dashboard({
  user,
  admin,
  today,
  openIssue,
  openList,
}: Props & { openList: (status: Issue["status"] | "") => void }) {
  const [overduePage, setOverdue] = useState(1);
  const [upcomingPage, setUpcoming] = useState(1);
  const [todayPage, setTodayPage] = useState(1);
  const [myOverduePage, setMyOverduePage] = useState(1);
  const date = new Date(today).toISOString().slice(0, 10);
  const { data, error, refetch, isFetching } = useQuery({
    queryKey: [
      "issues",
      user,
      admin,
      "dashboard",
      date,
      overduePage,
      upcomingPage,
      todayPage,
      myOverduePage,
    ],
    queryFn: async ({ signal }): Promise<Stats> =>
      (
        await api.get("/issues/dashboard", {
          signal,
          params: {
            today: date,
            overduePage,
            upcomingPage,
            todayPage,
            myOverduePage,
          },
        })
      ).data.data,
  });
  const cards = [
    {
      key: "total",
      status: "",
      name: "전체 이슈",
      icon: ListTodo,
      color: "#6366f1",
    },
    {
      key: "open",
      status: "OPEN",
      name: "대기",
      icon: Circle,
      color: "#94a3b8",
    },
    {
      key: "inProgress",
      status: "IN_PROGRESS",
      name: "진행 중",
      icon: Clock3,
      color: "#3884ee",
    },
    {
      key: "done",
      status: "DONE",
      name: "완료",
      icon: CircleCheck,
      color: "#10b981",
    },
  ] as const;
  return (
    <>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1>대시보드</h1>
          <p className="muted text-xs mt-1">{date} 기준 · 휴지통 제외</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            aria-label="통계 새로고침"
            disabled={isFetching}
            onClick={() => refetch()}
          >
            <RefreshCw className={isFetching ? "animate-spin" : ""} />
          </Button>
          <Notifications user={user} openIssue={openIssue} />
        </div>
      </header>
      {error ? (
        <p role="alert">{message(error)}</p>
      ) : !data ? (
        <p>통계 불러오는 중…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {cards.map(({ key, status, name, icon: Icon, color }) => (
              <button
                key={key}
                className="panel p-4 text-left hover:shadow-md hover:ring-2 hover:ring-indigo-400 focus-visible:ring-2 transition"
                aria-label={name + " " + data[key] + "건 보기"}
                onClick={() => openList(status)}
              >
                <span className="flex gap-2 items-center font-semibold">
                  <Icon size={18} color={color} />
                  {name}
                  <ChevronRight className="ml-auto muted" />
                </span>
                <span className="block text-3xl font-bold mt-3 tabular-nums">
                  {data[key]}
                  <span className="muted font-normal text-sm ml-1">건</span>
                </span>
              </button>
            ))}
          </div>
          <section aria-label="오늘 할 일" className="panel my-5 p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-bold text-lg">
                  오늘 할 일{" "}
                  <span className="text-sm muted">
                    {data.myToday.total + data.myOverdue.total}건
                  </span>
                </h2>
                <p className="muted text-xs mt-1">
                  오늘까지 처리해야 하는 내 담당 업무
                </p>
              </div>
              <CalendarClock className="text-indigo-500 shrink-0" size={22} />
            </div>
            <div className="grid lg:grid-cols-2 gap-4 lg:gap-6">
              <Deadlines
                mine
                late={false}
                page={data.myToday}
                today={today}
                openIssue={openIssue}
                setPage={setTodayPage}
              />
              <div className="border-t lg:border-t-0 lg:border-l border-slate-400/25 pt-4 lg:pt-0 lg:pl-6">
                <Deadlines
                  mine
                  late
                  page={data.myOverdue}
                  today={today}
                  openIssue={openIssue}
                  setPage={setMyOverduePage}
                />
              </div>
            </div>
          </section>
          <section className="panel my-5 p-5 flex gap-6 items-center">
            <div
              role="img"
              aria-label={"완료율 " + data.completionRate + "%"}
              className="size-24 shrink-0 grid place-items-center rounded-full"
              style={{
                background:
                  "conic-gradient(#10b981 " +
                  data.completionRate +
                  "%, var(--line) 0)",
              }}
            >
              <strong className="rounded-full size-19 grid place-items-center text-lg bg-[var(--paper)]">
                {data.completionRate}%
              </strong>
            </div>
            <div>
              <h2 className="font-bold text-lg">업무 완료율</h2>
              <p className="muted mt-1">
                {data.total
                  ? "전체 " + data.total + "건 중 " + data.done + "건 완료"
                  : "등록된 이슈가 없습니다."}
              </p>
            </div>
          </section>
          <div className="grid lg:grid-cols-2 gap-4">
            <Deadlines
              late
              page={data.overdue}
              today={today}
              openIssue={openIssue}
              setPage={setOverdue}
            />
            <Deadlines
              late={false}
              page={data.upcoming}
              today={today}
              openIssue={openIssue}
              setPage={setUpcoming}
            />
          </div>
        </>
      )}
    </>
  );
}
