import type { Person } from "./Assignee";
import type { IssueStatus } from "./issueStatus";

export const priorities = { HIGH: "높음", MEDIUM: "보통", LOW: "낮음" };
export const types = { TASK: "작업", FEATURE: "기능", BUG: "버그" };
export type Issue = {
  id: string;
  createdBy: string;
  requester?: Person | null;
  title: string;
  description: string | null;
  assigneeId: string | null;
  assignee?: Person | null;
  type: keyof typeof types;
  status: IssueStatus;
  priority: keyof typeof priorities;
  dueDate: string | null;
  reviewReason?: string | null;
  projectId?: string | null;
  projectName?: string | null;
  recurringTaskId?: string | null;
  occurrenceDate?: string | null;
  createdAt: string;
  updatedAt: string;
};
export const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([key, label]) => (
    <option value={key} key={key}>
      {label}
    </option>
  ));
