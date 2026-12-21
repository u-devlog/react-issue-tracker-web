import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Paperclip,
  Download,
  Image,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { api, cache } from "./api";
import { Button } from "./button";

type FileEntry = {
  id: string;
  uploaderId: string;
  fileName: string;
  contentType: string;
  size: number;
  createdAt: string;
};
type Page = { total: number; pageSize: number; items: FileEntry[] };
type Change =
  { action: "upload"; file: File } | { action: "delete"; entry: FileEntry };
const maxSize = 10 * 1024 * 1024;
const allowed = /\.(png|jpe?g|pdf|txt)$/i;

function fileSize(size: number) {
  if (size < 1024) return size + " B";
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
  return (size / (1024 * 1024)).toFixed(1) + " MB";
}

export function Attachments({
  id,
  user,
  admin,
}: {
  id: string;
  user: string;
  admin: boolean;
}) {
  const key = ["attachments", user, id];
  const url = "/issues/" + id + "/attachments";
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<File | null>(null);
  const [validation, setValidation] = useState("");
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState<{
    file: FileEntry;
    blob: Blob;
  } | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!preview) {
      setPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(preview.blob);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [preview]);
  const list = useQuery({
    queryKey: [...key, page],
    gcTime: 0,
    queryFn: async ({ signal }): Promise<Page> =>
      (await api.get(url, { params: { page }, signal })).data.data,
  });
  const change = useMutation({
    mutationFn: async (action: Change) => {
      if (action.action === "delete")
        return api.delete(url + "/" + action.entry.id);
      const form = new FormData();
      form.append("file", action.file);
      setProgress(0);
      return api.post(url, form, {
        onUploadProgress: (e) =>
          setProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
      });
    },
    onSuccess: async (_, action) => {
      if (action.action === "upload") {
        setSelected(null);
        if (input.current) input.current.value = "";
        setPage(1);
      } else {
        if (preview?.file.id === action.entry.id) setPreview(null);
        if (list.data?.items.length === 1 && page > 1) setPage(page - 1);
      }
      await cache.invalidateQueries({ queryKey: key });
    },
  });
  const retrieve = useMutation({
    mutationFn: async ({
      entry,
    }: {
      entry: FileEntry;
      preview: boolean;
    }): Promise<Blob> =>
      (await api.get(url + "/" + entry.id, { responseType: "blob" })).data,
    onSuccess: (blob, { entry, preview: show }) => {
      if (show) {
        setPreview({ file: entry, blob });
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = entry.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    },
  });
  function select(file: File | null) {
    change.reset();
    setSelected(null);
    setValidation("");
    if (!file) return;
    if (file.size < 1 || file.size > maxSize || !allowed.test(file.name)) {
      setValidation(
        "PNG, JPG, PDF, TXT 파일만 첨부할 수 있으며 최대 10MB입니다.",
      );
      if (input.current) input.current.value = "";
      return;
    }
    setSelected(file);
  }
  return (
    <section
      aria-label="첨부파일"
      className="mt-4 pt-4 border-t border-slate-400/25"
    >
      <h2 className="flex items-center gap-2 font-bold mb-3">
        <Paperclip size={17} />
        첨부파일 <span className="muted text-sm">{list.data?.total ?? 0}</span>
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-2 rounded-lg px-3 py-2 border border-slate-400/40 hover:bg-indigo-500/10 cursor-pointer mb-0!">
          <input
            type="file"
            ref={input}
            aria-label="첨부파일 선택"
            className="sr-only"
            accept=".png,.jpg,.jpeg,.pdf,.txt"
            disabled={change.isPending}
            onChange={(e) => select(e.target.files?.[0] ?? null)}
          />
          <Paperclip size={16} /> 파일 선택
        </label>
        <span
          className="flex-1 min-w-20 text-xs muted truncate"
          title={selected?.name}
        >
          {selected?.name ?? "파일당 10MB"}
        </span>
        <Button
          className="shrink-0 disabled:opacity-100 disabled:bg-slate-600"
          disabled={!selected || change.isPending}
          onClick={() =>
            selected && change.mutate({ action: "upload", file: selected })
          }
        >
          첨부
        </Button>
      </div>
      {change.isPending && change.variables?.action === "upload" && (
        <div role="status" className="mt-2 text-xs muted">
          업로드 중 {progress}%
        </div>
      )}
      {validation && (
        <p role="alert" className="text-red-500 text-xs mt-2">
          {validation}
        </p>
      )}
      {(change.isError || retrieve.isError) && (
        <p role="alert" className="text-red-500 text-xs mt-2">
          파일을 처리하지 못했습니다. 파일 형식과 권한을 확인해 주세요.
        </p>
      )}
      {list.isPending && <p className="text-sm muted mt-3">불러오는 중…</p>}
      {list.error && (
        <Button variant="ghost" onClick={() => list.refetch()}>
          첨부파일 다시 조회
        </Button>
      )}
      {list.data?.items.map((entry) => (
        <div
          key={entry.id}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 border-t border-slate-400/20 py-2 mt-2"
        >
          <Paperclip size={16} className="muted shrink-0" />
          <span className="flex-1 min-w-24">
            <b className="text-sm block truncate" title={entry.fileName}>
              {entry.fileName}
            </b>
            <small className="muted">{fileSize(entry.size)}</small>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {entry.contentType.startsWith("image/") && (
              <Button
                variant="ghost"
                className="px-2"
                aria-label={entry.fileName + " 미리보기"}
                disabled={retrieve.isPending}
                onClick={() => retrieve.mutate({ entry, preview: true })}
              >
                <Image size={16} />
              </Button>
            )}
            <Button
              variant="ghost"
              className="px-2"
              aria-label={entry.fileName + " 다운로드"}
              disabled={retrieve.isPending}
              onClick={() => retrieve.mutate({ entry, preview: false })}
            >
              <Download size={16} />
            </Button>
            {(admin || entry.uploaderId === user) && (
              <Button
                variant="ghost"
                className="px-2 text-red-500"
                aria-label={entry.fileName + " 삭제"}
                disabled={change.isPending}
                onClick={() => {
                  if (confirm("첨부파일을 삭제할까요?"))
                    change.mutate({ action: "delete", entry });
                }}
              >
                <Trash2 size={16} />
              </Button>
            )}
          </div>
        </div>
      ))}
      {list.data && list.data.total === 0 && (
        <p className="text-xs muted mt-3">첨부된 파일이 없습니다.</p>
      )}
      {list.data && (page > 1 || list.data.total > list.data.pageSize) && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="ghost"
            aria-label="첨부파일 이전"
            disabled={page === 1 || change.isPending}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <span>
            {page} /{" "}
            {Math.max(1, Math.ceil(list.data.total / list.data.pageSize))}
          </span>
          <Button
            variant="ghost"
            aria-label="첨부파일 다음"
            disabled={
              page * list.data.pageSize >= list.data.total || change.isPending
            }
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
      {preview && previewUrl && (
        <div className="panel p-2 mt-3">
          <div className="flex items-center justify-between gap-2">
            <b className="text-xs truncate">{preview.file.fileName}</b>
            <Button
              variant="ghost"
              aria-label="미리보기 닫기"
              onClick={() => setPreview(null)}
            >
              <X size={16} />
            </Button>
          </div>
          <img
            src={previewUrl}
            alt={preview.file.fileName + " 미리보기"}
            className="max-h-72 w-full object-contain bg-slate-400/10 rounded"
          />
        </div>
      )}
    </section>
  );
}
