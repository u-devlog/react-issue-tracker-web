import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Folder,
  Plus,
  Archive,
  RotateCcw,
  Pencil,
  ChevronRight,
} from "lucide-react";
import { api, cache } from "./api";
import { Button } from "./button";
import { Notifications } from "./Notifications";
import { statuses } from "./issueStatus";
import type { Issue } from "./Board";

type Project = {
  id: string;
  name: string;
  description: string | null;
  archivedAt: string | null;
  canManage: boolean;
  total: number;
  open: number;
  inProgress: number;
  inReview: number;
  done: number;
};
type Viewer = { user: string; admin: boolean };
const projectKey = (user: string, admin: boolean) => [
  "issues",
  user,
  admin,
  "projects",
];
function useProjects(user: string, admin: boolean) {
  return useQuery({
    queryKey: projectKey(user, admin),
    queryFn: async ({ signal }): Promise<Project[]> =>
      (await api.get("/projects", { signal })).data.data,
  });
}
export function ProjectPicker({
  user,
  admin,
  value,
  onChange,
  filter = false,
  currentName,
}: {
  value: string;
  onChange: (value: string) => void;
  filter?: boolean;
  currentName?: string | null;
} & Viewer) {
  const projects = useProjects(user, admin);
  const choices = (projects.data ?? []).filter(
    (p) => filter || !p.archivedAt || p.id === value,
  );
  return (
    <select
      className="max-w-full min-w-0"
      aria-label={filter ? "프로젝트 필터" : "프로젝트"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{filter ? "모든 프로젝트" : "프로젝트 미지정"}</option>
      {value && !choices.some((p) => p.id === value) && (
        <option value={value}>{currentName ?? "현재 프로젝트"}</option>
      )}
      {choices.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
          {p.archivedAt ? " (보관됨)" : ""}
        </option>
      ))}
    </select>
  );
}

type Edit = { id?: string; name: string; description: string };
type Change =
  { action: "save"; edit: Edit } | { action: "archive"; project: Project };

export function Projects({
  user,
  admin,
  openProject,
  openIssue,
}: Viewer & {
  openProject: (id: string) => void;
  openIssue: (row: Issue) => void;
}) {
  const list = useProjects(user, admin);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const change = useMutation({
    mutationFn: async (input: Change) => {
      if (input.action === "archive")
        return api.patch("/projects/" + input.project.id + "/archive", {
          archived: !input.project.archivedAt,
        });
      const { id, name, description } = input.edit;
      const body = { name: name.trim(), description: description.trim() };
      return id
        ? api.put("/projects/" + id, body)
        : api.post("/projects", body);
    },
    onSuccess: async (_, input) => {
      if (input.action === "save") setEdit(null);
      await cache.invalidateQueries({ queryKey: ["issues"] });
    },
  });
  const projects = (list.data ?? []).filter(
    (p) => !!p.archivedAt === showArchived,
  );
  const busy = change.isPending;
  return (
    <>
      <header className="flex items-center justify-between gap-3 flex-wrap mb-5">
        <h1>프로젝트 관리</h1>
        <div className="flex items-center gap-2">
          <Notifications user={user} openIssue={openIssue} />
          <Button
            onClick={() => {
              change.reset();
              setEdit({ name: "", description: "" });
              setShowArchived(false);
            }}
            disabled={busy}
          >
            <Plus size={18} />새 프로젝트
          </Button>
        </div>
      </header>
      {edit && (
        <form
          className="panel p-4 mb-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (edit.name.trim()) change.mutate({ action: "save", edit });
          }}
        >
          <h2 className="font-bold mb-3">
            {edit.id ? "프로젝트 수정" : "새 프로젝트"}
          </h2>
          <label>
            프로젝트 이름
            <input
              aria-label="프로젝트 이름"
              maxLength={100}
              required
              value={edit.name}
              onChange={(e) => setEdit({ ...edit, name: e.target.value })}
            />
          </label>
          <label>
            설명
            <textarea
              aria-label="프로젝트 설명"
              rows={3}
              maxLength={1000}
              value={edit.description}
              onChange={(e) =>
                setEdit({ ...edit, description: e.target.value })
              }
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              type="button"
              disabled={busy}
              onClick={() => setEdit(null)}
            >
              취소
            </Button>
            <Button type="submit" disabled={busy || !edit.name.trim()}>
              {edit.id ? "저장" : "등록"}
            </Button>
          </div>
        </form>
      )}
      {change.isError && (
        <p role="alert" className="text-red-500 text-sm mb-3">
          프로젝트를 처리하지 못했습니다. 입력 또는 권한을 확인해 주세요.
        </p>
      )}
      <div className="flex gap-2 mb-4">
        <Button
          variant={showArchived ? "ghost" : "default"}
          onClick={() => setShowArchived(false)}
        >
          진행 중{" "}
          <span>{list.data?.filter((p) => !p.archivedAt).length ?? 0}</span>
        </Button>
        <Button
          variant={showArchived ? "default" : "ghost"}
          onClick={() => setShowArchived(true)}
        >
          보관됨{" "}
          <span>{list.data?.filter((p) => p.archivedAt).length ?? 0}</span>
        </Button>
      </div>
      {list.isPending ? (
        <p>프로젝트 불러오는 중…</p>
      ) : list.error ? (
        <p role="alert">
          프로젝트를 조회하지 못했습니다.{" "}
          <Button variant="ghost" onClick={() => list.refetch()}>
            다시 시도
          </Button>
        </p>
      ) : !projects.length ? (
        <section className="panel p-8 text-center muted">
          {showArchived
            ? "보관된 프로젝트가 없습니다."
            : "등록된 프로젝트가 없습니다."}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((project) => (
            <section
              className="panel p-5 min-w-0"
              key={project.id}
              aria-label={project.name}
            >
              <div className="flex gap-2 items-center">
                <Folder className="text-indigo-500 shrink-0" size={20} />
                <h2 className="font-bold text-lg min-w-0 flex-1 wrap-anywhere">
                  {project.name}
                </h2>
                {project.canManage && (
                  <span className="muted text-xs">관리 가능</span>
                )}
              </div>
              {project.description && (
                <p className="muted text-sm mt-2 whitespace-pre-wrap wrap-anywhere">
                  {project.description}
                </p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 border-t border-slate-400/20 pt-3">
                {(
                  [
                    ["OPEN", project.open],
                    ["IN_PROGRESS", project.inProgress],
                    ["IN_REVIEW", project.inReview],
                    ["DONE", project.done],
                  ] as const
                ).map(([status, count]) => (
                  <div key={status}>
                    <span className="tag text-xs" data-status={status}>
                      {statuses[status]}
                    </span>
                    <p className="text-xl font-bold mt-1">{count}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 justify-between items-center mt-4 border-t border-slate-400/20 pt-3">
                <Button
                  variant="ghost"
                  aria-label={project.name + " 업무 보기"}
                  onClick={() => openProject(project.id)}
                >
                  업무 {project.total}건 <ChevronRight size={16} />
                </Button>
                {project.canManage && (
                  <div className="flex gap-1">
                    {!project.archivedAt && (
                      <Button
                        variant="ghost"
                        aria-label={project.name + " 수정"}
                        disabled={busy}
                        onClick={() => {
                          change.reset();
                          setEdit({
                            id: project.id,
                            name: project.name,
                            description: project.description ?? "",
                          });
                        }}
                      >
                        <Pencil size={16} />
                        수정
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      aria-label={
                        project.name + (project.archivedAt ? " 복구" : " 보관")
                      }
                      disabled={busy}
                      onClick={() => {
                        if (
                          project.archivedAt ||
                          confirm("이 프로젝트를 보관할까요?")
                        )
                          change.mutate({ action: "archive", project });
                      }}
                    >
                      {project.archivedAt ? (
                        <RotateCcw size={16} />
                      ) : (
                        <Archive size={16} />
                      )}{" "}
                      {project.archivedAt ? "복구" : "보관"}
                    </Button>
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
