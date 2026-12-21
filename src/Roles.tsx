import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { api, message } from "./api";
import { Button } from "./button";

export function Roles({ user }: { user: string }) {
  const change = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) =>
      api.put("/users/" + id + "/role", { role }),
  });
  const error = change.error;
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return (
    <form
      className="panel p-5 max-w-lg"
      onChange={() => change.reset()}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const id = String(data.get("id")).trim().toLowerCase();
        const role = String(data.get("role"));
        if (id === user) {
          alert("본인의 권한은 변경할 수 없습니다.");
          return;
        }
        if (
          confirm(
            id +
              " 사용자의 권한을 " +
              (role === "ADMIN" ? "관리자" : "일반 사용자") +
              "로 변경할까요?",
          )
        )
          change.mutate({ id, role });
      }}
    >
      <fieldset disabled={change.isPending}>
        <label>
          사용자 ID
          <input
            name="id"
            required
            pattern="[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
            title="사용자 UUID"
            placeholder="대상 사용자가 복사한 ID"
          />
        </label>
        <label>
          새 권한
          <select name="role">
            <option value="USER">일반 사용자</option>
            <option value="ADMIN">관리자</option>
          </select>
        </label>
        <p className="muted mb-4">
          관리자는 모든 이슈를 관리하고 다른 사용자의 권한을 변경할 수 있습니다.
        </p>
        <Button>권한 변경</Button>
        {change.isSuccess && (
          <p className="mt-3" role="status">
            권한을 변경했습니다. 다음 요청부터 적용됩니다.
          </p>
        )}
        {error && (
          <p role="alert">
            {status === 404
              ? "사용자를 찾을 수 없습니다."
              : status === 400
                ? "사용자 ID와 권한을 확인하세요."
                : message(error)}
          </p>
        )}
      </fieldset>
    </form>
  );
}
