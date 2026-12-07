import { Dashboard } from "@/components/dashboard";
import { notFound } from "next/navigation";
import type { Profile, TrackContent } from "@/lib/types";

const profile: Profile = {
  id: "qa-profile",
  username: "qa_learner",
  displayName: "QA Learner",
  email: "qa@example.invalid",
  avatarUrl: null,
  theme: "light",
};

const tracks: TrackContent[] = [
  {
    id: "qa-track-responsive",
    title: "Responsive UI foundations",
    subtitle: "Build interfaces that work everywhere",
    description: "A sample roadmap for flexible, accessible interfaces.",
    modules: [
      {
        id: "qa-module-layout",
        title: "Layout fundamentals",
        topics: ["Flexible grids", "Intrinsic sizing"],
        questions: ["When should a grid use minmax()?"],
        tasks: [
          { id: "qa-task-grid", title: "Build a responsive card grid", done: true },
          { id: "qa-task-overflow", title: "Check for horizontal overflow", done: false },
        ],
      },
    ],
    challenges: [{ id: "qa-challenge", title: "Audit a small-screen layout", done: false, type: "Practice" }],
    rewards: [],
    shares: [
      {
        id: "qa-share",
        title: "Responsive UI foundations",
        percent: 33,
        url: "http://localhost:3000/share/qa-fixture",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  },
  {
    id: "qa-track-empty",
    title: "Empty track fixture",
    subtitle: "",
    description: "",
    modules: [],
    challenges: [],
    rewards: [],
  },
];

export default function DashboardQaPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Dashboard profile={profile} initialTracks={tracks} />;
}
