"use client";

import { useTransition } from "react";
import { PendingLabel } from "@/components/loading-feedback";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <section className="admin-error-state" role="alert">
      <span className="admin-eyebrow">Admin workspace</span>
      <h1>We couldn&apos;t load this page</h1>
      <p>Your data is unchanged. Check the connection and try again.</p>
      <button className="admin-button admin-button-primary" type="button" onClick={() => startTransition(reset)} disabled={pending} aria-busy={pending || undefined} aria-label={pending ? "Retrying…" : undefined}>
        <PendingLabel pending={pending} label="Retrying…">Try again</PendingLabel>
      </button>
    </section>
  );
}
