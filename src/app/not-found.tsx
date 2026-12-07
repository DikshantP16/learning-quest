import Link from "next/link";

export default function NotFound() {
  return (
    <main className="setup-error" role="status">
      <h1>Page not found</h1>
      <p>This link may be incorrect, expired, or no longer available.</p>
      <Link className="btn btn-primary" href="/">Go to home</Link>
    </main>
  );
}
