import { supabase } from "./supabase";

const ADJECTIVES = [
  "swift", "bold", "calm", "deep", "fair", "keen", "pure", "sage", "true", "warm",
  "bright", "clear", "eager", "fresh", "grand", "noble", "quick", "sharp", "vivid", "wise",
];

const NOUNS = [
  "falcon", "cedar", "river", "stone", "ember", "frost", "bloom", "spark", "drift", "grove",
  "prism", "coral", "vapor", "ridge", "thorn", "fjord", "delta", "quartz", "orbit", "nexus",
];

const SUFFIX_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

export function generateUsername(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 9000) + 1000;
  const suffix = Array.from({ length: 6 }, () =>
    SUFFIX_CHARS[Math.floor(Math.random() * SUFFIX_CHARS.length)]
  ).join("");
  return `${adj}-${noun}-${num}-${suffix}`;
}

export function usernameToCredentials(username: string) {
  return { email: `${username}@example.com`, password: username };
}

export async function signUp(): Promise<{ username: string; userId: string } | null> {
  const username = generateUsername();
  const { email, password } = usernameToCredentials(username);

  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error || !data.user || !data.session) {
    console.error("Signup error:", error ?? "Email confirmation is enabled — disable it in Supabase Dashboard → Authentication → Email");
    return null;
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({ id: data.user.id, username });

  if (profileError) {
    console.error("Profile creation error:", profileError);
  }

  localStorage.setItem("mxme_username", username);
  return { username, userId: data.user.id };
}

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function getProfile() {
  const session = await getSession();
  if (!session) return null;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .single();

  return data;
}

export async function signOut() {
  localStorage.removeItem("mxme_username");
  await supabase.auth.signOut();
}
