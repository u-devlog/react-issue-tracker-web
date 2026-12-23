import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Repeat, Plus, Pencil, Pause, Play, CalendarClock } from "lucide-react";
import { api, cache } from "./api";
import { Button } from "./button";
import { Notifications } from "./Notifications";
import { Assignee, type Person } from "./Assignee";
import { ProjectPicker } from "./Projects";
import type { Issue } from "./Board";

const frequencies = { DAILY: "매일", WEEKLY: "매주", MONTHLY: "매월" };
const types = { TASK: "작업", FEATURE: "기능", BUG: "버그" };
const priorities = { HIGH: "높음", MEDIUM: "보통", LOW: "낮음" };
type Edit = {
  id?: string;
  title: string;
  description: string;
  type: Issue["type"];
  priority: Issue["priority"];
  frequency: keyof typeof frequencies;
  startDate: string;
  assigneeId: string | null;
  assignee?: Person | null;
  projectId: string | null;
  projectName?: string | null;
};
type Schedule = Omit<Edit, "id" | "description"> & {
  id: string;
  description: string | null;
  active: boolean;
  nextDate: string | null;
  ownerId: string;
};
type Change =
  { action: "save"; edit: Edit } | { action: "activate"; schedule: Schedule };
function blank(today: number): Edit {
  return {
    title: "",
    description: "",
    type: "TASK",
    priority: "MEDIUM",
    frequency: "DAILY",
    startDate: new Date(today).toISOString().slice(0, 10),
    assigneeId: null,
    assignee: null,
    projectId: null,
  };
}

export function RecurringTasks({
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
  const [edit, setEdit] = useState<Edit | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const list = useQuery({
    queryKey: ["issues", user, admin, "recurring"],
    refetchInterval: 20000,
    queryFn: async ({ signal }): Promise<Schedule[]> =>
      (await api.get("/recurring-tasks", { signal })).data.data,
  });
  const change = useMutation({
    mutationFn: async (input: Change) => {
      if (input.action === "activate")
        return api.patch("/recurring-tasks/" + input.schedule.id + "/active", {
          active: !input.schedule.active,
        });
      const {
        id,
        title,
        description,
        type,
        priority,
        frequency,
        startDate,
        assigneeId,
        projectId,
      } = input.edit;
      const body = {
        title: title.trim(),
        description,
        type,
        priority,
        frequency,
        startDate,
        assigneeId,
        projectId,
      };
      return id
        ? api.put("/recurring-tasks/" + id, body)
        : api.post("/recurring-tasks", body);
    },
    onSuccess: async (_, input) => {
      if (input.action === "save") setEdit(null);
      await cache.invalidateQueries({ queryKey: ["issues"] });
    },
  });
  const all = list.data ?? [];
  const rows = all.filter((row) => row.active !== showInactive);
  const busy = change.isPending;
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h1>반복 업무</h1>
        <div className="flex gap-2">
          <Notifications user={user} openIssue={openIssue} />
          <Button
            disabled={busy}
            onClick={() => {
              change.reset();
              setShowInactive(false);
              setEdit(blank(today));
            }}
          >
            <Plus size={18} />새 반복 업무
          </Button>
        </div>
      </header>
      {edit && (
        <form
          className="panel p-5 mb-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (edit.title.trim() && edit.startDate)
              change.mutate({ action: "save", edit });
          }}
        >
          <h2 className="font-bold text-lg mb-4">
            {edit.id ? "반복 업무 수정" : "새 반복 업무"}
          </h2>
          <fieldset disabled={busy}>
            <label>
              제목
              <input
                aria-label="반복 업무 제목"
                required
                maxLength={150}
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              설명
              <textarea
                rows={2}
                maxLength={5000}
                value={edit.description}
                onChange={(e) =>
                  setEdit({ ...edit, description: e.target.value })
                }
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <label>
                반복 주기
                <select
                  aria-label="반복 주기"
                  value={edit.frequency}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      frequency: e.target.value as Edit["frequency"],
                    })
                  }
                >
                  {Object.entries(frequencies).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                시작일
                <input
                  type="date"
                  aria-label="시작일"
                  required
                  min="0001-01-01"
                  max="9999-12-31"
                  value={edit.startDate}
                  onChange={(e) =>
                    setEdit({ ...edit, startDate: e.target.value })
                  }
                />
              </label>
              <label>
                유형
                <select
                  value={edit.type}
                  onChange={(e) =>
                    setEdit({ ...edit, type: e.target.value as Edit["type"] })
                  }
                >
                  {Object.entries(types).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                우선순위
                <select
                  value={edit.priority}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      priority: e.target.value as Edit["priority"],
                    })
                  }
                >
                  {Object.entries(priorities).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                프로젝트
                <ProjectPicker
                  user={user}
                  admin={admin}
                  value={edit.projectId ?? ""}
                  currentName={edit.projectName}
                  onChange={(id) => setEdit({ ...edit, projectId: id || null })}
                />
              </label>
            </div>
            <Assignee
              key={edit.id ?? "new"}
              id={edit.assigneeId}
              person={edit.assignee}
              select={(person) =>
                setEdit({
                  ...edit,
                  assignee: person,
                  assigneeId: person?.id ?? null,
                })
              }
            />
            <p className="muted text-xs mb-4">
              예정일에 업무가 대기 상태로 등록되며 마감일은 해당 날짜로
              설정됩니다.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                type="button"
                disabled={busy}
                onClick={() => setEdit(null)}
              >
                취소
              </Button>
              <Button type="submit" disabled={busy || !edit.title.trim()}>
                {edit.id ? "저장" : "등록"}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {change.isError && (
        <p role="alert" className="text-red-500 mb-3 text-sm">
          반복 업무를 처리하지 못했습니다. 입력값과 프로젝트 상태를 확인해
          주세요.
        </p>
      )}
      <div className="flex gap-2 mb-4">
        <Button
          variant={showInactive ? "ghost" : "default"}
          onClick={() => setShowInactive(false)}
        >
          활성 {all.filter((x) => x.active).length}
        </Button>
        <Button
          variant={showInactive ? "default" : "ghost"}
          onClick={() => setShowInactive(true)}
        >
          중지 {all.filter((x) => !x.active).length}
        </Button>
      </div>
      {list.isPending ? (
        <p>반복 업무 불러오는 중…</p>
      ) : list.error ? (
        <p role="alert">
          조회하지 못했습니다.{" "}
          <Button variant="ghost" onClick={() => list.refetch()}>
            다시 시도
          </Button>
        </p>
      ) : !rows.length ? (
        <section className="panel p-8 text-center muted">
          {showInactive
            ? "중지된 반복 업무가 없습니다."
            : "등록된 반복 업무가 없습니다."}
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {rows.map((row) => (
            <article
              className="panel p-5 min-w-0"
              key={row.id}
              aria-label={row.title}
            >
              <div className="flex items-center gap-2">
                <Repeat className="shrink-0 text-indigo-500" size={20} />
                <h2 className="flex-1 min-w-0 text-lg font-bold wrap-anywhere">
                  {row.title}
                </h2>
                <span className="rounded-lg bg-indigo-500/10 px-2 py-1 text-xs">
                  {frequencies[row.frequency]}
                </span>
              </div>
              {row.description && (
                <p className="muted text-sm whitespace-pre-wrap wrap-anywhere mt-2">
                  {row.description}
                </p>
              )}
              <div className="flex flex-wrap gap-2 mt-3 text-xs muted">
                <span>
                  {types[row.type]} · 우선순위 {priorities[row.priority]}
                </span>
                <span>시작일 {row.startDate}</span>
              </div>
              <div className="mt-3 rounded-lg bg-slate-400/10 p-3">
                <p className="text-xs muted flex items-center gap-1">
                  <CalendarClock size={15} />
                  다음 생성 예정일
                </p>
                <b className="block text-base mt-1">
                  {row.active ? (row.nextDate ?? "없음") : "중지됨"}
                </b>
              </div>
              <p className="text-xs muted mt-3 wrap-anywhere">
                업무담당자 · {row.assignee?.name ?? "미지정"}{" "}
                {row.projectName && " | 프로젝트 · " + row.projectName}
              </p>
              <div className="mt-4 border-t border-slate-400/25 pt-3 flex justify-end gap-1">
                <Button
                  variant="ghost"
                  disabled={busy}
                  aria-label={row.title + " 수정"}
                  onClick={() => {
                    change.reset();
                    setEdit({ ...row, description: row.description ?? "" });
                    window.scrollTo({ top: 0 });
                  }}
                >
                  <Pencil size={16} />
                  수정
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  aria-label={row.title + (row.active ? " 중지" : " 재개")}
                  onClick={() => {
                    if (!row.active || confirm("반복 업무를 중지할까요?"))
                      change.mutate({ action: "activate", schedule: row });
                  }}
                >
                  {row.active ? <Pause size={16} /> : <Play size={16} />}{" "}
                  {row.active ? "중지" : "재개"}
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
