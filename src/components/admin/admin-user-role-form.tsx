"use client";

import { useActionState } from "react";
import { updateAdminUserRoleAction, type AdminActionState } from "@/app/admin/actions";
import { PendingLabel } from "@/components/loading-feedback";

const initialState: AdminActionState = {};

export function AdminUserRoleForm({
  userId,
  currentRole,
  disabled,
}: {
  userId: string;
  currentRole: string;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(updateAdminUserRoleAction, initialState);
  const isPrivilegedChange = currentRole === "admin";

  return (
    <form
      action={action}
      className="admin-role-form"
      aria-busy={pending || undefined}
      onSubmit={(event) => {
        const selectedRole = new FormData(event.currentTarget).get("role");
        if (selectedRole !== currentRole && !window.confirm(
          selectedRole === "admin"
            ? "Grant this user administrator access? They will be able to manage Learning Quest."
            : isPrivilegedChange
              ? "Remove this user's administrator access?"
              : "Change this user's admin workspace access?",
        )) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <label>
        <span>Workspace access</span>
        <select name="role" defaultValue={currentRole} disabled={disabled || pending}>
          <option value="member">Standard user</option>
          <option value="tester">Read-only tester</option>
          <option value="admin">Administrator</option>
        </select>
      </label>
      <button className="admin-button" type="submit" disabled={disabled || pending} aria-busy={pending || undefined} aria-label={pending ? "Updating access…" : undefined}>
        <PendingLabel pending={pending} label="Updating access…">Update access</PendingLabel>
      </button>
      {disabled && <p className="admin-help">You can&apos;t change your own administrator access.</p>}
      {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
      {state.message && <p className="admin-form-success" role="status">{state.message}</p>}
    </form>
  );
}
