import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Learning Quest — Turn Your Learning Goals Into Quests",
    template: "%s · Learning Quest",
  },
  description: "Build structured learning journeys, track your progress, and share read-only snapshots.",
  openGraph: {
    title: "Learning Quest — Turn Your Learning Goals Into Quests",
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
