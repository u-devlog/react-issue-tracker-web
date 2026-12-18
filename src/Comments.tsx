import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, cache } from "./api";
import { Button } from "./button";

type Entry = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
};
type Page = { total: number; pageSize: number; items: Entry[] };

export function Comments({
  id,
  user,
  admin,
}: {
  id: string;
  user: string;
  admin: boolean;
}) {
  const url = "/issues/" + id + "/comments";
  const key = ["comments", user, id];
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [edit, setEdit] = useState<Entry | null>(null);
  const list = useQuery({
    queryKey: [...key, page],
    gcTime: 0,
    queryFn: async ({ signal }): Promise<Page> =>
      (await api.get(url, { signal, params: { page } })).data.data,
  });
  const change = useMutation({
    mutationFn: (action: "create" | "edit" | Entry) => {
      if (action === "create") return api.post(url, { body: draft.trim() });
      if (action === "edit")
        return api.put(url + "/" + edit!.id, { body: edit!.body.trim() });
      return api.delete(url + "/" + action.id);
    },
    onSuccess: (_, action) => {
      if (action === "create") {
        setDraft("");
        setPage(1);
      } else if (action === "edit") setEdit(null);
      else if (list.data?.items.length === 1 && page > 1) setPage(page - 1);
      return cache.invalidateQueries({ queryKey: key });
    },
  });
  const busy = change.isPending;
  return (
    <section className="mt-5 pt-4 border-t border-slate-400/25">
      <h2 className="font-bold mb-3">댓글 {list.data?.total}</h2>
      <fieldset className="min-w-0" disabled={busy}>
        <textarea
          className="block w-full resize-y focus:outline-indigo-500"
          aria-label="새 댓글"
          rows={2}
          placeholder="진행 상황이나 의견을 남겨 주세요"
          maxLength={2000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="flex justify-end mt-2">
          <Button
            className="disabled:opacity-100 disabled:bg-slate-600 disabled:cursor-not-allowed"
            disabled={!draft.trim() || !!edit}
            onClick={() => change.mutate("create")}
          >
            댓글 등록
          </Button>
        </div>
        {change.error && (
          <p role="alert">
            댓글을 저장하지 못했습니다. 접근 권한을 확인해 주세요.
          </p>
        )}
        {list.isPending && <p>댓글 불러오는 중…</p>}
        {list.error && (
          <Button variant="ghost" onClick={() => list.refetch()}>
            댓글 다시 불러오기
          </Button>
        )}
        {list.data?.items.map((c) => {
          const own = c.authorId === user;
          return (
            <article
              key={c.id}
              className="mt-3 p-3 rounded-xl bg-indigo-500/5 text-sm break-words"
            >
              <b>{c.authorName}</b>{" "}
              <small className="muted">
                {new Date(c.createdAt).toLocaleString("ko-KR")}{" "}
                {c.editedAt && "· 수정됨"}
              </small>
              {edit?.id === c.id ? (
                <>
                  <textarea
                    className="block w-full resize-y focus:outline-indigo-500"
                    aria-label="댓글 수정"
                    rows={2}
                    value={edit.body}
                    maxLength={2000}
                    onChange={(e) => setEdit({ ...edit, body: e.target.value })}
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setEdit(null)}>
                      취소
                    </Button>
                    <Button
                      className="disabled:opacity-100 disabled:bg-slate-600 disabled:cursor-not-allowed"
                      disabled={!edit.body.trim()}
                      onClick={() => change.mutate("edit")}
                    >
                      댓글 저장
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-2 whitespace-pre-wrap">{c.body}</p>
                  {!edit && (
                    <div className="flex justify-end gap-3 text-xs">
                      {own && (
                        <button
                          className="font-semibold py-1 hover:underline"
                          onClick={() => setEdit(c)}
                        >
                          수정
                        </button>
                      )}
                      {(own || admin) && (
                        <button
                          className="font-semibold py-1 text-red-600 hover:underline"
                          onClick={() => {
                            if (confirm("댓글을 삭제할까요?")) change.mutate(c);
                          }}
                        >
                          삭제
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
        {list.data && (page > 1 || list.data.total > list.data.pageSize) && (
          <div className="flex justify-between mt-2">
            <Button
              variant="ghost"
              disabled={page === 1 || !!edit}
              onClick={() => setPage(page - 1)}
            >
              이전
            </Button>
            <Button
              variant="ghost"
              disabled={page * list.data.pageSize >= list.data.total || !!edit}
              onClick={() => setPage(page + 1)}
            >
              다음
            </Button>
          </div>
        )}
      </fieldset>
    </section>
  );
}
