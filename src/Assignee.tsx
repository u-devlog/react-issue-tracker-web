import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Search, UserRound } from "lucide-react";
export type Person = { id: string; name: string; email: string };
export function Assignee({
  person,
  select,
  id,
}: {
  person?: Person | null;
  select: (value: Person | null) => void;
  id?: string | null;
}) {
  const [keyword, set] = useState("");
  const [term, search] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => search(keyword.trim()), 300);
    return () => clearTimeout(timer);
  }, [keyword]);
  const result = useQuery({
    queryKey: ["assignees", term],
    enabled: term.length >= 2,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      (await api.post("/users/assignees/search", { keyword: term }, { signal }))
        .data.data as Person[],
  });
  function choose(value: Person | null) {
    select(value);
    set("");
    search("");
  }
  return (
    <div className="mb-5">
      <input
        type="hidden"
        name="assigneeId"
        value={person === undefined ? (id ?? "") : (person?.id ?? "")}
      />
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <UserRound size={16} />
        <b className="shrink-0">업무담당자</b>
        <span className="order-last w-full wrap-anywhere">
          {person
            ? person.name + " (" + person.email + ")"
            : person === undefined && id
              ? "기존 업무담당자"
              : "미지정"}
        </span>
        {(person || (person === undefined && id)) && (
          <button
            type="button"
            className="ml-auto shrink-0 muted"
            onClick={() => choose(null)}
          >
            해제
          </button>
        )}
      </div>
      <div className="relative">
        <Search size={16} className="absolute top-3 left-3 muted" />
        <input
          className="w-full pl-10!"
          aria-label="업무담당자 검색"
          placeholder="이름 또는 전체 이메일 입력"
          maxLength={254}
          value={keyword}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {keyword.trim() && (
        <div className="panel p-2 max-h-40 overflow-auto" aria-live="polite">
          {keyword.trim().length < 2
            ? "두 글자 이상 입력하세요."
            : term !== keyword.trim() || result.isPending
              ? "검색 중…"
              : result.error
                ? "검색하지 못했습니다."
                : result.data?.length
                  ? result.data.map((p) => (
                      <button
                        className="block w-full text-left rounded p-2 hover:bg-indigo-400/10 break-all"
                        type="button"
                        key={p.id}
                        onClick={() => choose(p)}
                      >
                        {p.name} ({p.email})
                      </button>
                    ))
                  : "검색 결과가 없습니다."}
        </div>
      )}
    </div>
  );
}
