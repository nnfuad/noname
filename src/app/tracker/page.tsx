import type { Metadata } from "next";
import { Suspense } from "react";
import TrackerDashboard from "@/components/TrackerDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Roja Live Tracker",
  description: "Real-time activity & date blueprint tracker for Enaya Islam Roja.",
  robots: {
    index: false,
    follow: false,
  },
};

interface TrackerPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function TrackerLoadingFallback() {
  return (
    <main className="min-h-screen bg-[#0a0508] text-zinc-300 flex items-center justify-center p-4">
      <div className="rounded-3xl border border-white/10 bg-zinc-950/80 px-6 py-5 text-sm">
        Loading Roja&apos;s live tracker...
      </div>
    </main>
  );
}

export default async function TrackerPage({ searchParams }: TrackerPageProps) {
  const resolved = searchParams ? await searchParams : {};
  const rawKey = resolved.key;
  const initialKey = typeof rawKey === "string" ? rawKey : "";

  return (
    <Suspense fallback={<TrackerLoadingFallback />}>
      <TrackerDashboard initialKey={initialKey} />
    </Suspense>
  );
}
