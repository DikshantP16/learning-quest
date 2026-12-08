"use client";

import { useEffect } from "react";
import { useTransition } from "react";
import { PendingLabel } from "@/components/loading-feedback";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    console.error("Route rendering failed", error.digest || "No error digest available");
  }, [error]);

  return (
    <main className="setup-error" role="alert">
      <h1>This page couldn’t load</h1>
      <p>An unexpected error interrupted this page. Try again, or return to the home page if the problem continues.</p>
      {error.digest && <p>Error reference: {error.digest}</p>}
      <button className="btn btn-primary" type="button" onClick={() => startTransition(retry)} disabled={pending} aria-busy={pending || undefined} aria-label={pending ? "Retrying…" : undefined}>
        <PendingLabel pending={pending} label="Retrying…">Try again</PendingLabel>
      </button>
    </main>
  );
}
