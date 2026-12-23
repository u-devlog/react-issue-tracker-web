import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  GripVertical,
  UserRound,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { api, cache } from "./api";
import { Button } from "./button";
import { DueDate } from "./DueDate";
import { ProjectPicker } from "./Projects";
import { Notifications } from "./Notifications";
import type { Issue } from "./Board";
import { statuses as labels, statusMoves } from "./issueStatus";

const columns = ["OPEN", "IN_PROGRESS", "IN_REVIEW", "DONE"] as const;
type Status = Issue["status"];

const priorities = { HIGH: "높음", MEDIUM: "보통", LOW: "낮음" };
type Props = {
  user: string;
  admin: boolean;
  today: number;
  edit: (row: Issue | null) => void;
};
type Actions = Pick<Props, "today" | "edit"> & {
  busy: boolean;
  move: (row: Issue, status: Status) => void;
};
type Page = { items: Issue[]; total: number };
const size = 10;

function Card({
  row,
  today,
  edit,
  move,
  busy,
  user,
  admin,
}: Actions & { row: Issue; user: string; admin: boolean }) {
  const available = statusMoves(row, user, admin);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: row.id,
    data: { row },
    disabled: busy || available.length === 0,
  });
  return (
    <article
      ref={setNodeRef}
      className={
        "panel p-3 shadow-sm hover:shadow-md transition-shadow " +
        (isDragging ? "opacity-30" : "")
      }
    >
      <button
        type="button"
        disabled={busy}
        className="block w-full text-left cursor-grab! active:cursor-grabbing! touch-manipulation"
        {...attributes}
        {...listeners}
        onClick={() => edit(row)}
      >
        <span className="flex items-center justify-between">
          <span className="tag" data-priority={row.priority}>
            우선순위 {priorities[row.priority]}
          </span>
          <GripVertical className="muted touch-none" aria-hidden="true" />
        </span>
        <strong className="block mt-3 mb-2 wrap-anywhere">{row.title}</strong>
        {row.projectName && (
          <small className="muted block truncate">{row.projectName}</small>
        )}
        <DueDate
          date={row.dueDate}
          done={row.status === "DONE"}
          today={today}
        />
      </button>
      <div className="mt-3 flex items-center gap-1.5 border-t border-slate-400/20 pt-2">
        <UserRound size={15} className="shrink-0 muted" />
        <span className="truncate text-xs flex-1" title={row.assignee?.name}>
          <span className="sr-only">업무담당자 </span>
          {row.assignee?.name ?? (row.assigneeId ? "지정됨" : "미지정")}
        </span>
        <select
          className="text-xs px-1! py-1! max-w-24"
          disabled={busy || available.length === 0}
          aria-label={row.title + " 상태"}
          value={row.status}
          onChange={(e) => move(row, e.target.value as Status)}
        >
          {[row.status, ...available].map((s) => (
            <option key={s} value={s}>
              {labels[s]}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

function Column({
  status,
  user,
  admin,
  page,
  projectId,
  setPage,
  ...actions
}: Props &
  Actions & {
    status: Status;
    page: number;
    projectId: string;
    setPage: (n: number) => void;
  }) {
  const [collapsed, setCollapsed] = useState(false);
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const { data, error, refetch } = useQuery({
    queryKey: ["issues", user, admin, "kanban", status, page, projectId],
    queryFn: async ({ signal }): Promise<Page> =>
      (
        await api.get("/issues", {
          signal,
          params: {
            status,
            page,
            pageSize: size,
            projectId: projectId || undefined,
            sortBy: "updatedAt",
            sortOrder: "desc",
          },
        })
      ).data.data,
  });
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / size));
  useEffect(() => {
    if (data && page > pages) setPage(pages);
  }, [data, page, pages, setPage]);
  return (
    <section
      aria-label={labels[status]}
      data-status={status}
      ref={setNodeRef}
      className={
        "min-w-0 rounded-2xl p-3 transition-colors " +
        (collapsed ? "" : "min-h-48 ") +
        (isOver ? "bg-indigo-500/15 ring-2 ring-indigo-500" : "bg-slate-400/10")
      }
    >
      <h2 className="flex items-center gap-2 font-bold px-1">
        <span className="size-2.5 rounded-full bg-[var(--tone)]" />
        {labels[status]}
        <span className="muted text-xs rounded-full bg-slate-400/15 px-2 py-0.5">
          {data?.total ?? "…"}
        </span>
        <button
          type="button"
          className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-slate-400/20 focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-label={labels[status] + (collapsed ? " 펼치기" : " 접기")}
          aria-expanded={!collapsed}
          aria-controls={"kanban-column-" + status}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
      </h2>
      <div id={"kanban-column-" + status} hidden={collapsed}>
        <div className="mt-3 grid gap-3 grid-cols-1 max-h-[min(60dvh,32rem)] overflow-y-auto overscroll-contain p-0.5">
          {error ? (
            <Button variant="ghost" onClick={() => refetch()}>
              다시 불러오기
            </Button>
          ) : !data ? (
            <p className="muted">불러오는 중…</p>
          ) : data.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-400/40 py-10 text-center muted text-sm">
              이곳으로 카드를 이동하세요
            </p>
          ) : (
            data.items.map((row) => (
              <Card
                key={row.id}
                row={row}
                user={user}
                admin={admin}
                {...actions}
              />
            ))
          )}
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-center gap-1 mt-2">
            <Button
              variant="ghost"
              disabled={page === 1 || actions.busy}
              aria-label={labels[status] + " 이전"}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            {page} / {pages}
            <Button
              variant="ghost"
              disabled={page >= pages || actions.busy}
              aria-label={labels[status] + " 다음"}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

export function Kanban(props: Props) {
  const [pages, setPages] = useState({
    OPEN: 1,
    IN_PROGRESS: 1,
    IN_REVIEW: 1,
    DONE: 1,
  });
  const [projectId, setProjectId] = useState("");
  const [moveError, setMoveError] = useState("");
  const [active, setActive] = useState<Issue | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const update = useMutation({
    mutationFn: ({
      row,
      status,
      reason,
    }: {
      row: Issue;
      status: Status;
      reason?: string;
    }) => api.patch("/issues/" + row.id + "/status", { status, reason }),
    onSuccess: (_, { status }) =>
      setPages((prev) => ({ ...prev, [status]: 1 })),
    onSettled: () => cache.invalidateQueries({ queryKey: ["issues"] }),
  });
  function move(row: Issue, status: Status) {
    if (row.status === status || update.isPending) return;
    setMoveError("");
    if (!statusMoves(row, props.user, props.admin).includes(status)) {
      setMoveError("현재 역할 또는 상태에서 이동할 수 없습니다.");
      return;
    }
    if (row.status === "IN_REVIEW" && status === "IN_PROGRESS") {
      const reason = window
        .prompt("반려 사유를 입력하세요 (최대 500자).")
        ?.trim();
      if (!reason) return;
      if (reason.length > 500) {
        setMoveError("반려 사유는 500자 이내로 입력하세요.");
        return;
      }
      update.mutate({ row, status, reason });
    } else update.mutate({ row, status });
  }
  return (
    <>
      <header className="flex flex-wrap gap-3 justify-between items-center mb-4">
        <h1>칸반 보드</h1>
        <div className="flex gap-2">
          <Notifications user={props.user} openIssue={props.edit} />
          <Button onClick={() => props.edit(null)}>
            <Plus />새 이슈
          </Button>
        </div>
      </header>
      <div className="mb-3">
        <ProjectPicker
          filter
          user={props.user}
          admin={props.admin}
          value={projectId}
          onChange={(value) => {
            setProjectId(value);
            setPages({ OPEN: 1, IN_PROGRESS: 1, IN_REVIEW: 1, DONE: 1 });
          }}
        />
      </div>
      <p className="muted text-sm mb-4" role="status">
        {moveError ||
          (update.isPending
            ? "상태 변경 중…"
            : update.isError
              ? "상태를 변경하지 못했습니다. 권한과 연결을 확인해 주세요."
              : update.isSuccess
                ? labels[update.variables.status] + " 상태로 변경했습니다."
                : "카드를 다른 열로 끌거나 카드의 상태를 선택하세요.")}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(e) => setActive(e.active.data.current?.row)}
        onDragCancel={() => setActive(null)}
        onDragEnd={({ over }) => {
          setActive(null);
          const target = columns.find((s) => s === over?.id);
          if (active && target) move(active, target);
        }}
      >
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 xl:grid-cols-4">
          {columns.map((status) => (
            <Column
              key={status}
              {...props}
              status={status}
              busy={update.isPending}
              move={move}
              page={pages[status]}
              projectId={projectId}
              setPage={(page) =>
                setPages((prev) => ({ ...prev, [status]: page }))
              }
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {active && (
            <div className="panel shadow-xl ring-2 ring-indigo-500 p-4 font-semibold wrap-anywhere">
              {active.title}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}
