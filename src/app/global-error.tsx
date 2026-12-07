"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Root layout rendering failed", error.digest || "No error digest available");
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f5f6fa", color: "#20233a", fontFamily: "Arial, sans-serif" }}>
        <main role="alert" style={{ maxWidth: 640, margin: "15vh auto", padding: 28, border: "1px solid #ececf2", borderRadius: 14, background: "#fff" }}>
          <h1>This page couldn’t load</h1>
          <p>An unexpected error interrupted the application. Try again, or return to the home page if the problem continues.</p>
          {error.digest && <p>Error reference: {error.digest}</p>}
          <button type="button" onClick={retry} style={{ padding: "10px 14px", border: 0, borderRadius: 9, background: "#7657e8", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
