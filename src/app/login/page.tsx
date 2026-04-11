"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signUp, getSession, getProfile } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"welcome" | "signup" | "login">("welcome");
  const [username, setUsername] = useState("");
  const [loginUsername, setLoginUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignUp() {
    setLoading(true);
    setError("");
    const result = await signUp();
    if (result) {
      setUsername(result.username);
      setMode("signup");
    } else {
      setError("Failed to create account. Please try again.");
    }
    setLoading(false);
  }

  async function handleLogin() {
    setLoading(true);
    setError("");

    // Try to sign in anonymously and find the profile by username
    const session = await getSession();
    if (session) {
      const profile = await getProfile();
      if (profile) {
        router.push("/");
        return;
      }
    }

    // Look up user by username
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", loginUsername.trim())
      .limit(1);

    if (!profiles || profiles.length === 0) {
      setError("Username not found. Check your spelling or create a new account.");
      setLoading(false);
      return;
    }

    // For anonymous auth, we can't "log in as" another anonymous user from the client.
    // Store the username and redirect. In a production app, you'd use a proper auth flow.
    localStorage.setItem("mxme_username", loginUsername.trim());

    // Sign in anonymously and link to this profile
    const { data, error: authError } = await supabase.auth.signInAnonymously();
    if (authError || !data.user) {
      setError("Authentication failed. Please try again.");
      setLoading(false);
      return;
    }

    await supabase
      .from("profiles")
      .upsert({ id: data.user.id, username: loginUsername.trim() });

    setLoading(false);
    router.push("/");
  }

  function handleContinue() {
    router.push("/");
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight">MxMe</h1>
          <p className="mt-2 text-muted">
            Personal health trials, powered by you.
          </p>
        </div>

        {mode === "welcome" && (
          <div className="space-y-4">
            <button
              onClick={handleSignUp}
              disabled={loading}
              className="w-full py-3 px-4 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition disabled:opacity-50"
            >
              {loading ? "Creating account..." : "Get Started"}
            </button>
            <button
              onClick={() => setMode("login")}
              className="w-full py-3 px-4 rounded-lg border border-border-dim font-medium hover:bg-surface-dim transition"
            >
              I have a username
            </button>
            <p className="text-xs text-center text-muted mt-6">
              MxMe is for personal tracking only. Not medical advice.
              <br />
              Consult a healthcare provider before making treatment decisions.
            </p>
          </div>
        )}

        {mode === "signup" && (
          <div className="space-y-6">
            <div className="bg-bv-50 border border-bv-200 rounded-lg p-4">
              <p className="text-sm font-medium text-bv-800">
                Your username:
              </p>
              <p className="text-2xl font-mono font-bold text-bv-700 mt-1">
                {username}
              </p>
            </div>
            <div className="bg-bamber-50 border border-bamber-200 rounded-lg p-4">
              <p className="text-sm text-bamber-800">
                <strong>Save this username!</strong> There is no account recovery.
                Write it down or screenshot this page.
              </p>
            </div>
            <button
              onClick={handleContinue}
              className="w-full py-3 px-4 rounded-lg bg-dpink-500 text-white font-medium hover:bg-dpink-600 transition"
            >
              I saved it. Let&apos;s go!
            </button>
          </div>
        )}

        {mode === "login" && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium mb-1"
              >
                Your username
              </label>
              <input
                id="username"
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="e.g. swift-falcon-4821"
                className="w-full px-3 py-2 border border-border-dim rounded-lg focus:ring-2 focus:ring-bv-500 focus:border-transparent"
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              />
            </div>
            {error && (
              <p className="text-sm text-dpink-600">{error}</p>
            )}
            <button
              onClick={handleLogin}
              disabled={loading || !loginUsername.trim()}
              className="w-full py-3 px-4 rounded-lg bg-dpink-500 text-white font-medium hover:bg-dpink-600 transition disabled:opacity-50"
            >
              {loading ? "Logging in..." : "Log In"}
            </button>
            <button
              onClick={() => {
                setMode("welcome");
                setError("");
              }}
              className="w-full py-2 text-sm text-muted hover:text-foreground"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
