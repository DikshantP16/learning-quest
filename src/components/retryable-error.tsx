"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PendingLabel } from "./loading-feedback";

export function RetryableError({ title, message }: { title: string; message: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <main className="setup-error" role="alert">
      <h1>{title}</h1>
      <p>{message}</p>
      <button className="btn btn-primary" type="button" onClick={() => startTransition(() => router.refresh())} disabled={pending} aria-busy={pending || undefined} aria-label={pending ? "Retrying…" : undefined}>
        <PendingLabel pending={pending} label="Retrying…">Try again</PendingLabel>
      </button>
    </main>
  );
}
