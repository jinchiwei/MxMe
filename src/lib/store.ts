import { supabase } from "./supabase";
import type { Study, StudyField, Entry, Verdict } from "./types";

export async function createStudy(
  userId: string,
  title: string,
  description: string,
  fields: Omit<StudyField, "id" | "study_id">[],
  baselineDays?: number
): Promise<Study | null> {
  const { data: study, error } = await supabase
    .from("studies")
    .insert({ user_id: userId, title, description, status: "baseline", baseline_days: baselineDays ?? 14 })
    .select()
    .single();

  if (error || !study) {
    console.error("Create study error:", error);
    return null;
  }

  if (fields.length > 0) {
    const { error: fieldsError } = await supabase
      .from("study_fields")
      .insert(fields.map((f) => ({ ...f, study_id: study.id })));

    if (fieldsError) console.error("Create fields error:", fieldsError);
  }

  return study;
}

export async function getStudies(userId: string): Promise<Study[]> {
  const { data, error } = await supabase
    .from("studies")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Get studies error:", error);
    return [];
  }
  return data || [];
}

export async function getStudy(studyId: string): Promise<Study | null> {
  const { data, error } = await supabase
    .from("studies")
    .select("*")
    .eq("id", studyId)
    .single();

  if (error) return null;
  return data;
}

export async function getStudyFields(studyId: string): Promise<StudyField[]> {
  const { data, error } = await supabase
    .from("study_fields")
    .select("*")
    .eq("study_id", studyId)
    .order("category", { ascending: true });

  if (error) return [];
  return data || [];
}

export async function getEntries(studyId: string): Promise<Entry[]> {
  const { data, error } = await supabase
    .from("entries")
    .select("*")
    .eq("study_id", studyId)
    .order("date", { ascending: false });

  if (error) return [];
  return data || [];
}

export async function upsertEntry(
  studyId: string,
  date: string,
  data: Record<string, unknown>,
  phase: "baseline" | "intervention"
): Promise<Entry | null> {
  // Check for existing entry on this date
  const { data: existing } = await supabase
    .from("entries")
    .select("id")
    .eq("study_id", studyId)
    .eq("date", date)
    .single();

  if (existing) {
    const { data: updated, error } = await supabase
      .from("entries")
      .update({ data, phase, updated_at: new Date().toISOString() })
      .eq("id", existing.id)
      .select()
      .single();

    if (error) return null;
    return updated;
  }

  const { data: created, error } = await supabase
    .from("entries")
    .insert({ study_id: studyId, date, data, phase })
    .select()
    .single();

  if (error) return null;
  return created;
}

export async function updateStudyStatus(
  studyId: string,
  status: "baseline" | "intervention" | "complete"
): Promise<boolean> {
  const { error } = await supabase
    .from("studies")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", studyId);

  return !error;
}

export async function saveVerdict(verdict: Omit<Verdict, "id">): Promise<boolean> {
  const { error } = await supabase.from("verdicts").upsert(verdict, {
    onConflict: "study_id",
  });
  return !error;
}

export async function deleteStudy(studyId: string): Promise<boolean> {
  const { error } = await supabase.from("studies").delete().eq("id", studyId);
  return !error;
}

export async function deleteEntry(entryId: string): Promise<boolean> {
  const { error } = await supabase.from("entries").delete().eq("id", entryId);
  return !error;
}

export async function getVerdict(studyId: string): Promise<Verdict | null> {
  const { data, error } = await supabase
    .from("verdicts")
    .select("*")
    .eq("study_id", studyId)
    .order("computed_at", { ascending: false })
    .limit(1)
    .single();

  if (error) return null;
  return data;
}
