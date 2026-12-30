import { useMutation } from "@tanstack/react-query";
import { Download, LoaderCircle } from "lucide-react";
import { api } from "./api";
import { Button } from "./button";

export function ExcelDownload({
  path,
  params,
  fileName,
  disabled = false,
}: {
  path: string;
  params: Record<string, string | boolean | undefined>;
  fileName: string;
  disabled?: boolean;
}) {
  const download = useMutation({
    mutationFn: async () => {
      const response = await api.get<Blob>(path, {
        params,
        responseType: "blob",
        timeout: 60000,
      });
      const objectUrl = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    },
  });
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <Button
        variant="ghost"
        disabled={disabled || download.isPending}
        onClick={() => download.mutate()}
        aria-label="엑셀 다운로드"
      >
        {download.isPending ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <Download />
        )}
        {download.isPending ? "내보내는 중…" : "엑셀 다운로드"}
      </Button>
      {download.isError && (
        <span role="alert" className="text-xs">
          엑셀 다운로드에 실패했습니다. 다시 시도해주세요.
        </span>
      )}
    </div>
  );
}
