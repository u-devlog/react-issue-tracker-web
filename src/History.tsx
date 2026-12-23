import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, message } from "./api";
import { Button } from "./button";

const actions = {
  CREATE: "등록",
  UPDATE: "수정",
  DELETE: "삭제",
  RESTORE: "복구",
  REVIEW_REQUEST: "검수 요청",
  APPROVE: "검수 승인",
  REJECT: "반려",
};
const fields = {
  title: "제목",
  description: "설명",
  type: "유형",
  status: "상태",
  priority: "우선순위",
  assigneeId: "업무담당자",
  dueDate: "마감일",
  reviewReason: "반려 사유",
  projectId: "프로젝트 ID",
};
type Snapshot = Record<keyof typeof fields, string | null>;
type Event = {
  id: number;
  action: keyof typeof actions;
  changedBy: string;
  changedAt: string;
  before: Snapshot | null;
  after: Snapshot;
};
export function History({ id, user }: { id: string; user: string }) {
  const [page, set] = useState(1);
  const { data, error } = useQuery({
    queryKey: ["history", user, id, page],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      (
        await api.get("/issues/" + id + "/history", {
          params: { page, pageSize: 5 },
          signal,
        })
      ).data.data as { items: Event[]; total: number },
  });
  if (error) return <p role="alert">{message(error)}</p>;
  if (!data) return <p>불러오는 중…</p>;
  if (!data.total) return <p className="muted">기록된 변경이 없습니다.</p>;
  return (
    <div className="py-3">
      <ol className="border-l border-indigo-400/40 ml-2">
        {data.items.map((entry) => (
          <li className="relative pl-5 pb-5 break-words" key={entry.id}>
            <span className="absolute -left-1.5 top-1.5 size-3 rounded-full bg-indigo-500" />
            <strong>{actions[entry.action]}</strong>{" "}
            <time className="muted text-xs">
              {new Date(entry.changedAt).toLocaleString("ko-KR")}
            </time>
            <p className="muted text-xs break-all mb-1">
              변경자 · {entry.changedBy === user ? "나" : entry.changedBy}
            </p>
            {(Object.keys(fields) as (keyof Snapshot)[])
              .filter((k) =>
                entry.before
                  ? (entry.before[k] ?? null) !== (entry.after[k] ?? null)
                  : entry.after[k] != null,
              )
              .map((k) => (
                <p className="whitespace-pre-wrap text-sm" key={k}>
                  <b>{fields[k]}</b>{" "}
                  {entry.before && (
                    <>
                      <del className="muted">{entry.before[k] || "없음"}</del>{" "}
                      →{" "}
                    </>
                  )}
                  {entry.after[k] || "없음"}
                </p>
              ))}
          </li>
        ))}
      </ol>
      {data.total > 5 && (
        <div className="flex justify-center items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={page === 1}
            onClick={() => set(page - 1)}
          >
            이전
          </Button>
          {page} / {Math.ceil(data.total / 5)}
          <Button
            type="button"
            variant="ghost"
            disabled={page * 5 >= data.total}
            onClick={() => set(page + 1)}
          >
            다음
          </Button>
        </div>
      )}
    </div>
  );
}
