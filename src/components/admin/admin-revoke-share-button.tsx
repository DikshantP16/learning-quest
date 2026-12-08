"use client";

import { useActionState } from "react";
import { revokeAdminShareAction, type AdminActionState } from "@/app/admin/actions";
import { PendingLabel } from "@/components/loading-feedback";

const initialState: AdminActionState = {};

export function AdminRevokeShareButton({ shareId }: { shareId: string }) {
  const [state, action, pending] = useActionState(revokeAdminShareAction, initialState);

  return (
    <div className="admin-share-action">
      <form
        action={action}
        aria-busy={pending || undefined}
        onSubmit={(event) => {
          if (!window.confirm("Revoke this public link? Anyone using it will no longer be able to view the shared progress.")) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="shareId" value={shareId} />
        <button className="admin-button admin-button-danger" type="submit" disabled={pending} aria-busy={pending || undefined} aria-label={pending ? "Revoking link…" : undefined}>
          <PendingLabel pending={pending} label="Revoking link…">Revoke link</PendingLabel>
        </button>
      </form>
      {state.error && <p className="admin-form-error" role="alert">{state.error}</p>}
      {state.message && <p className="admin-form-success" role="status">{state.message}</p>}
    </div>
  );
}
