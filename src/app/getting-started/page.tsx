"use client";

import { useRouter } from "next/navigation";

const STEPS = [
  {
    number: 1,
    title: "Create a study",
    description:
      "Define what you want to track. Give your study a name like \"Does creatine improve my energy?\" and specify the health outcomes you'll measure (weight, blood glucose, energy level, etc.).",
  },
  {
    number: 2,
    title: "Collect baseline data (14 days recommended)",
    description:
      "Before starting any new intervention, log your health data daily for at least 2 weeks. This establishes your baseline. The minimum for a verdict is 7 days, but 14 gives you much stronger evidence.",
  },
  {
    number: 3,
    title: "Start your intervention",
    description:
      "When you're ready, switch your study to the intervention phase. Begin taking your supplement, medication, or making whatever change you're testing. Keep logging daily.",
  },
  {
    number: 4,
    title: "Keep logging every day",
    description:
      "Consistency is everything. Try to log at the same time each day. It takes about 20 seconds. Missing days are OK but reduce the power of your analysis.",
  },
  {
    number: 5,
    title: "Check your verdict",
    description:
      "After 7+ days in each phase, MxMe will compute a verdict: \"Likely helping\", \"No clear signal\", or \"Likely not helping\". The longer you track, the more confident the verdict becomes.",
  },
];

const TIPS = [
  {
    title: "Change one thing at a time",
    text: "If you change multiple things simultaneously, you won't know which one caused the effect. Isolate your variables.",
  },
  {
    title: "Be honest with your data",
    text: "Log what actually happened, not what you hoped would happen. The whole point is to find out the truth.",
  },
  {
    title: "Don't peek too early",
    text: "Wait for the full baseline period before switching to intervention. Impatience is the enemy of good data.",
  },
  {
    title: "Track side effects too",
    text: "If something is helping your target outcome but causing other problems, you want to know that.",
  },
];

export default function GettingStartedPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-white">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => router.push("/")}
            className="text-xl font-bold hover:text-brand-600 transition"
          >
            MxMe
          </button>
          <button
            onClick={() => router.back()}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Back
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 flex-1">
        <h2 className="text-3xl font-bold mb-2">Getting Started</h2>
        <p className="text-gray-500 mb-8">
          How to run a proper self-experiment in 5 steps.
        </p>

        <div className="space-y-6 mb-12">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="flex gap-4 p-4 rounded-xl border border-gray-200 bg-white"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-lg">
                {step.number}
              </div>
              <div>
                <h3 className="font-semibold text-lg">{step.title}</h3>
                <p className="text-gray-500 mt-1">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        <h3 className="text-2xl font-bold mb-4">Tips for Better Results</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          {TIPS.map((tip) => (
            <div
              key={tip.title}
              className="p-4 rounded-xl border border-gray-200 bg-white"
            >
              <h4 className="font-semibold">{tip.title}</h4>
              <p className="text-sm text-gray-500 mt-1">{tip.text}</p>
            </div>
          ))}
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 mb-8">
          <h4 className="font-semibold text-amber-800">
            How the statistics work
          </h4>
          <p className="text-sm text-amber-700 mt-2">
            MxMe uses a Welch&apos;s t-test to compare your baseline and
            intervention phases, along with an e-value to assess how robust the
            finding is to unmeasured confounders. In plain English: we check
            whether the difference between your phases is big enough to be
            unlikely due to chance, and how strong a hidden factor would need to
            be to explain it away. You see the verdict, not the math.
          </p>
        </div>

        <div className="text-center">
          <button
            onClick={() => router.push("/study/new")}
            className="px-6 py-3 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition"
          >
            Start Your First Study
          </button>
        </div>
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
