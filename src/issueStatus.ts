import type { Issue } from "./Board";

export const statuses = {
  OPEN: "대기",
  IN_PROGRESS: "진행 중",
  IN_REVIEW: "검수 대기",
  DONE: "완료",
} as const;
export type IssueStatus = keyof typeof statuses;

export function statusMoves(
  row: Issue,
  user: string,
  admin: boolean,
  current = row.status,
): IssueStatus[] {
  const canReview = admin || row.createdBy === user;
  const canSubmit =
    admin || row.assigneeId === user || (!row.assigneeId && canReview);
  if (current === "IN_REVIEW") return canReview ? ["DONE", "IN_PROGRESS"] : [];
  if (current === "DONE") return canReview ? ["OPEN", "IN_PROGRESS"] : [];
  if (current === "OPEN") return ["IN_PROGRESS"];
  return canSubmit ? ["OPEN", "IN_REVIEW"] : ["OPEN"];
}
