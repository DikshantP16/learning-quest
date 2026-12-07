"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Route rendering failed", error.digest || "No error digest available");
  }, [error]);

  return (
    <main className="setup-error" role="alert">
      <h1>This page couldn’t load</h1>
      <p>An unexpected error interrupted this page. Try again, or return to the home page if the problem continues.</p>
      {error.digest && <p>Error reference: {error.digest}</p>}
      <button className="btn btn-primary" type="button" onClick={retry}>Try again</button>
    </main>
  );
}
