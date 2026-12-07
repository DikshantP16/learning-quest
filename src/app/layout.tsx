import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Athena Trail — Turn Your Learning Goals Into Trails",
    template: "%s · Athena Trail",
  },
  description: "Build structured learning journeys, track your progress, and share read-only snapshots.",
  openGraph: {
    title: "Athena Trail — Turn Your Learning Goals Into Trails",
    description: "Build structured learning journeys, track your progress, and share read-only snapshots.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
