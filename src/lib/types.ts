export type StudyStatus = "baseline" | "intervention" | "complete";
export type VerdictResult = "likely_helping" | "no_signal" | "likely_not_helping";
export type FieldType = "float" | "boolean" | "string";
export type FieldCategory = "medication" | "health";
export type Confidence = "low" | "medium" | "high";

export interface User {
  id: string;
  username: string;
  created_at: string;
}

export interface Study {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: StudyStatus;
  baseline_days?: number;
  created_at: string;
  updated_at: string;
}

export interface StudyField {
  id: string;
  study_id: string;
  name: string;
  field_type: FieldType;
  category: FieldCategory;
  unit?: string;
  options?: string[]; // for dropdowns
}

export interface Entry {
  id: string;
  study_id: string;
  date: string; // YYYY-MM-DD
  data: Record<string, unknown>;
  phase: "baseline" | "intervention";
  updated_at: string;
  created_at: string;
}

export interface Verdict {
  id: string;
  study_id: string;
  computed_at: string;
  result: VerdictResult;
  confidence: Confidence;
  e_value: number;
  details: {
    baseline_mean?: number;
    intervention_mean?: number;
    baseline_n?: number;
    intervention_n?: number;
    p_value?: number;
    outcome_field: string;
  };
}

// Supabase Database type (simplified for client usage)
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: User;
        Insert: { id: string; username: string };
        Update: Partial<{ id: string; username: string }>;
      };
      studies: {
        Row: Study;
        Insert: Omit<Study, "id" | "created_at" | "updated_at">;
        Update: Partial<Study>;
      };
      study_fields: {
        Row: StudyField;
        Insert: Omit<StudyField, "id">;
        Update: Partial<StudyField>;
      };
      entries: {
        Row: Entry;
        Insert: Omit<Entry, "id" | "created_at" | "updated_at">;
        Update: Partial<Entry>;
      };
      verdicts: {
        Row: Verdict;
        Insert: Omit<Verdict, "id">;
        Update: Partial<Verdict>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
