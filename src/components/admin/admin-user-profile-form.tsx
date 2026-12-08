"use client";

import { useActionState } from "react";
import { updateAdminUserProfileAction, type AdminActionState } from "@/app/admin/actions";
import { PendingLabel } from "@/components/loading-feedback";

const initialState: AdminActionState = {};

export function AdminUserProfileForm({
  userId,
  displayName,
  username,
}: {
  userId: string;
  displayName: string;
  username: string;
}) {
  const [state, action, pending] = useActionState(updateAdminUserProfileAction, initialState);

  return (
    <form action={action} className="admin-form-grid" aria-busy={pending || undefined}>
      <input type="hidden" name="userId" value={userId} />
      <label>
        <span>Display name</span>
        <input name="displayName" defaultValue={displayName} maxLength={80} required />
      </label>
      <label>
        <span>Username</span>
        <input name="username" defaultValue={username} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required />
      </label>
      {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
      {state.message && <p className="admin-form-success" role="status">{state.message}</p>}
      <button className="admin-button admin-button-primary" type="submit" disabled={pending} aria-busy={pending || undefined} aria-label={pending ? "Saving profile…" : undefined}>
        <PendingLabel pending={pending} label="Saving profile…">Save profile</PendingLabel>
      </button>
    </form>
  );
}
