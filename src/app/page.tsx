"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSession, getProfile, signOut } from "@/lib/auth";
import { getStudies } from "@/lib/store";
import type { Study, User } from "@/lib/types";

export default function LandingPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<User | null>(null);
  const [studies, setStudies] = useState<Study[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const session = await getSession();
      if (!session) {
        router.push("/login");
        return;
      }
      const p = await getProfile();
      if (!p) {
        router.push("/login");
        return;
      }
      setProfile(p);
      const s = await getStudies(session.user.id);
      setStudies(s);
      setLoading(false);
    }
    load();
  }, [router]);

  async function handleSignOut() {
    await signOut();
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading...</div>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    baseline: "bg-blue-100 text-blue-700",
    intervention: "bg-amber-100 text-amber-700",
    complete: "bg-green-100 text-green-700",
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-white">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold">MxMe</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500 font-mono">
              {profile?.username}
            </span>
            <button
              onClick={() => router.push("/getting-started")}
              className="text-sm text-brand-600 hover:text-brand-700"
            >
              Getting Started
            </button>
            <button
              onClick={handleSignOut}
              className="text-sm text-gray-400 hover:text-gray-600"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 flex-1 w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">Your Studies</h2>
          <button
            onClick={() => router.push("/study/new")}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition"
          >
            + New Study
          </button>
        </div>

        {studies.length === 0 ? (
          <div className="text-center py-20 border-2 border-dashed border-gray-200 rounded-xl">
            <p className="text-gray-400 text-lg">No studies yet</p>
            <p className="text-gray-400 mt-1 text-sm">
              Start your first self-study to see if an intervention works for
              you.
            </p>
            <div className="mt-4 flex gap-3 justify-center">
              <button
                onClick={() => router.push("/study/new")}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition"
              >
                Start a Study
              </button>
              <button
                onClick={() => router.push("/getting-started")}
                className="px-4 py-2 rounded-lg border border-gray-300 font-medium hover:bg-gray-50 transition"
              >
                Read the Guide
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {studies.map((study) => (
              <button
                key={study.id}
                onClick={() => router.push(`/study/${study.id}`)}
                className="text-left p-4 rounded-xl border border-gray-200 hover:border-brand-300 hover:shadow-md transition bg-white"
              >
                <div className="flex items-start justify-between">
                  <h3 className="font-semibold truncate pr-2">{study.title}</h3>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${statusColors[study.status] || "bg-gray-100 text-gray-600"}`}
                  >
                    {study.status}
                  </span>
                </div>
                {study.description && (
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                    {study.description}
                  </p>
                )}
                <p className="text-xs text-gray-400 mt-3">
                  Created {new Date(study.created_at).toLocaleDateString()}
                </p>
              </button>
            ))}
          </div>
        )}
      </main>

      <footer className="border-t py-4">
        <p className="text-xs text-center text-gray-400">
          MxMe is for personal tracking only. Not medical advice. Consult a
          healthcare provider before making treatment decisions.
        </p>
      </footer>
    </div>
  );
}
