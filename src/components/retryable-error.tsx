"use client";

import { useRouter } from "next/navigation";

export function RetryableError({ title, message }: { title: string; message: string }) {
  const router = useRouter();

  return (
    <main className="setup-error" role="alert">
      <h1>{title}</h1>
      <p>{message}</p>
      <button className="btn btn-primary" type="button" onClick={() => router.refresh()}>Try again</button>
    </main>
  );
}
