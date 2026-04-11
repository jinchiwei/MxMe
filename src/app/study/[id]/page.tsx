"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  getStudy,
  getStudyFields,
  getEntries,
  upsertEntry,
  updateStudyStatus,
  getVerdict,
  saveVerdict,
  deleteStudy,
  deleteEntry,
} from "@/lib/store";
import { computeVerdict } from "@/lib/stats";
import type { Study, StudyField, Entry, Verdict } from "@/lib/types";

function localDateString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function StudyPage() {
  const router = useRouter();
  const params = useParams();
  const studyId = params.id as string;

  const [study, setStudy] = useState<Study | null>(null);
  const [fields, setFields] = useState<StudyField[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formDate, setFormDate] = useState(localDateString());
  const [formPhase, setFormPhase] = useState<"baseline" | "intervention">("baseline");
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDeleteStudy, setConfirmDeleteStudy] = useState(false);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const session = await getSession();
    if (!session) {
      router.push("/login");
      return;
    }

    const [s, f, e, v] = await Promise.all([
      getStudy(studyId),
      getStudyFields(studyId),
      getEntries(studyId),
      getVerdict(studyId),
    ]);

    if (!s) {
      router.push("/");
      return;
    }

    setStudy(s);
    setFields(f);
    setEntries(e);
    setVerdict(v);
    setLoading(false);
  }, [studyId, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Compute verdict when we have enough data
  useEffect(() => {
    if (!study || !fields.length || !entries.length) return;

    const healthFields = fields.filter((f) => f.category === "health");
    if (healthFields.length === 0) return;

    const primaryField = healthFields[0];
    const baselineEntries = entries.filter((e) => e.phase === "baseline");
    const interventionEntries = entries.filter((e) => e.phase === "intervention");

    if (baselineEntries.length < 7 || interventionEntries.length < 7) return;

    const baselineValues = baselineEntries
      .map((e) => Number(e.data[primaryField.name]))
      .filter((v) => !isNaN(v));

    const interventionValues = interventionEntries
      .map((e) => Number(e.data[primaryField.name]))
      .filter((v) => !isNaN(v));

    if (baselineValues.length < 7 || interventionValues.length < 7) return;

    const isBinary = primaryField.field_type === "boolean";
    const result = computeVerdict(baselineValues, interventionValues, isBinary);

    if (result) {
      const newVerdict: Omit<Verdict, "id"> = {
        study_id: studyId,
        computed_at: new Date().toISOString(),
        result: result.result,
        confidence: result.confidence,
        e_value: result.e_value,
        details: {
          baseline_mean: result.baseline_mean,
          intervention_mean: result.intervention_mean,
          baseline_n: result.baseline_n,
          intervention_n: result.intervention_n,
          outcome_field: primaryField.name,
        },
      };
      saveVerdict(newVerdict);
      setVerdict(newVerdict as Verdict);
    }
  }, [study, fields, entries, studyId]);

  async function handleSaveEntry() {
    if (!study) return;
    setSaving(true);
    await upsertEntry(studyId, formDate, formData, formPhase);
    setShowForm(false);
    setFormData({});
    await loadData();
    setSaving(false);
  }

  async function handlePhaseChange(newStatus: "baseline" | "intervention" | "complete") {
    await updateStudyStatus(studyId, newStatus);
    await loadData();
  }

  async function handleDeleteStudy() {
    const ok = await deleteStudy(studyId);
    if (ok) router.push("/");
  }

  async function handleDeleteEntry(entryId: string) {
    await deleteEntry(entryId);
    setDeletingEntryId(null);
    await loadData();
  }

  function openEditForm(entry: Entry) {
    setFormDate(entry.date);
    setFormPhase(entry.phase);
    setFormData(entry.data);
    setShowForm(true);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-muted">Loading study...</div>
      </div>
    );
  }

  if (!study) return null;

  const baselineCount = entries.filter((e) => e.phase === "baseline").length;
  const interventionCount = entries.filter((e) => e.phase === "intervention").length;

  const verdictColors: Record<string, { bg: string; text: string; border: string }> = {
    likely_helping: { bg: "bg-brand-50", text: "text-brand-800", border: "border-brand-200" },
    no_signal: { bg: "bg-surface-dim", text: "text-foreground", border: "border-border" },
    likely_not_helping: { bg: "bg-dpink-50", text: "text-dpink-800", border: "border-dpink-200" },
  };

  const verdictLabels: Record<string, string> = {
    likely_helping: "Likely Helping",
    no_signal: "No Clear Signal",
    likely_not_helping: "Likely Not Helping",
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-surface">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => router.push("/")}
            className="text-xl font-bold hover:text-dpink-500 transition"
          >
            MxMe
          </button>
          <div className="flex items-center gap-3">
            {study.status === "baseline" && (
              <button
                onClick={() => handlePhaseChange("intervention")}
                className="px-3 py-1.5 rounded-lg bg-dpink-500 text-white text-sm font-medium hover:bg-dpink-600 transition"
              >
                Start Intervention
              </button>
            )}
            {study.status === "intervention" && (
              <button
                onClick={() => handlePhaseChange("complete")}
                className="px-3 py-1.5 rounded-lg bg-bv-500 text-white text-sm font-medium hover:bg-bv-600 transition"
              >
                Complete Study
              </button>
            )}
            {confirmDeleteStudy ? (
              <>
                <button
                  onClick={handleDeleteStudy}
                  className="text-sm text-dpink-600 font-medium hover:text-dpink-700"
                >
                  Confirm delete
                </button>
                <button
                  onClick={() => setConfirmDeleteStudy(false)}
                  className="text-sm text-muted hover:text-foreground"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setConfirmDeleteStudy(true)}
                className="text-sm text-muted hover:text-dpink-500 transition"
              >
                Delete study
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 flex-1 w-full">
        {/* Study header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-2xl font-bold">{study.title}</h2>
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${
                study.status === "baseline"
                  ? "bg-bv-100 text-bv-700"
                  : study.status === "intervention"
                    ? "bg-dpink-100 text-dpink-700"
                    : "bg-brand-100 text-brand-700"
              }`}
            >
              {study.status}
            </span>
          </div>
          {study.description && (
            <p className="text-muted">{study.description}</p>
          )}
          <div className="mt-2 flex gap-4 text-sm text-muted">
            <span>Baseline: {baselineCount} entries</span>
            <span>Intervention: {interventionCount} entries</span>
          </div>
        </div>

        {/* Phase indicator */}
        <div className="mb-6 p-4 rounded-xl border border-border bg-surface">
          <div className="flex items-center gap-4">
            <div
              className={`flex-1 h-2 rounded-full ${
                study.status === "baseline" && baselineCount === 0 ? "bg-bv-100" : "bg-bv-300"
              }`}
            />
            <div
              className={`flex-1 h-2 rounded-full ${
                interventionCount > 0 ? "bg-dpink-500" : "bg-border"
              }`}
            />
            <div
              className={`flex-1 h-2 rounded-full ${
                study.status === "complete" ? "bg-bv-500" : "bg-border"
              }`}
            />
          </div>
          <div className="flex justify-between mt-2 text-xs text-muted">
            <span>Baseline ({baselineCount} days)</span>
            <span>Intervention ({interventionCount} days)</span>
            <span>Complete</span>
          </div>
          {study.status === "baseline" && interventionCount === 0 && baselineCount < (study.baseline_days ?? 14) && (
            <p className="text-xs text-bv-500 mt-2">
              {(study.baseline_days ?? 14) - baselineCount} more days recommended before starting
              intervention (minimum: {Math.max(0, 7 - baselineCount)})
            </p>
          )}
        </div>

        {/* Verdict card */}
        {verdict ? (
          <div
            className={`mb-6 p-6 rounded-xl border ${verdictColors[verdict.result]?.bg} ${verdictColors[verdict.result]?.border}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted">Verdict</p>
                <p className={`text-2xl font-bold ${verdictColors[verdict.result]?.text}`}>
                  {verdictLabels[verdict.result]}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted">E-value</p>
                <p className="text-sm font-medium">
                  {verdict.e_value?.toFixed(2) ?? "N/A"}
                </p>
                <p className="text-xs text-muted">
                  {verdict.e_value >= 20
                    ? `${verdict.confidence} confidence`
                    : "of 20 needed"}
                </p>
              </div>
            </div>
            {verdict.details && (
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted">Baseline avg ({verdict.details.outcome_field})</p>
                  <p className="font-medium">
                    {verdict.details.baseline_mean?.toFixed(2)} (n={verdict.details.baseline_n})
                  </p>
                </div>
                <div>
                  <p className="text-muted">Intervention avg</p>
                  <p className="font-medium">
                    {verdict.details.intervention_mean?.toFixed(2)} (n={verdict.details.intervention_n})
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          baselineCount > 0 && (
            <div className="mb-6 p-4 rounded-xl border border-border bg-surface-dim">
              <p className="text-sm text-muted">
                Verdict available after {Math.max(0, 7 - baselineCount)} more
                baseline days and 7 intervention days.
              </p>
            </div>
          )
        )}

        {/* Log entry button + form */}
        {study.status !== "complete" && (
          <div className="mb-6">
            {!showForm ? (
              <button
                onClick={() => {
                  const today = localDateString();
                  setFormDate(today);
                  setFormPhase(study.status as "baseline" | "intervention");
                  const prev = entries.find((e) => e.date < today);
                  setFormData(prev?.data ?? {});
                  setShowForm(true);
                }}
                className="w-full py-3 px-4 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition text-lg"
              >
                Log Today
              </button>
            ) : (
              <div className="p-6 rounded-xl border border-bv-200 bg-surface">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold">Log Entry</h3>
                  <button
                    onClick={() => setShowForm(false)}
                    className="text-sm text-muted hover:text-foreground"
                  >
                    Cancel
                  </button>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Date</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="px-3 py-2 border border-border-dim rounded-lg text-sm"
                  />
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Phase</label>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setFormPhase("baseline")}
                      className={`px-4 py-1.5 rounded-lg text-sm border transition ${
                        formPhase === "baseline"
                          ? "bg-bv-100 border-bv-300 text-bv-800"
                          : "border-border hover:border-border-dim"
                      }`}
                    >
                      Baseline
                    </button>
                    <button
                      onClick={() => setFormPhase("intervention")}
                      className={`px-4 py-1.5 rounded-lg text-sm border transition ${
                        formPhase === "intervention"
                          ? "bg-dpink-100 border-dpink-300 text-dpink-800"
                          : "border-border hover:border-border-dim"
                      }`}
                    >
                      Intervention
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {fields.map((field) => (
                    <div key={field.id}>
                      <label className="block text-sm font-medium mb-1">
                        {field.name}
                        {field.unit ? (
                          <span className="text-muted font-normal">
                            {" "}
                            ({field.unit})
                          </span>
                        ) : null}
                        <span className="text-xs ml-2 text-muted">
                          [{field.category}]
                        </span>
                      </label>
                      {field.field_type === "boolean" ? (
                        <div className="flex gap-3">
                          <button
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                [field.name]: true,
                              }))
                            }
                            className={`px-4 py-1.5 rounded-lg text-sm border transition ${
                              formData[field.name] === true
                                ? "bg-bv-100 border-bv-300 text-bv-800"
                                : "border-border hover:border-border-dim"
                            }`}
                          >
                            Yes
                          </button>
                          <button
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                [field.name]: false,
                              }))
                            }
                            className={`px-4 py-1.5 rounded-lg text-sm border transition ${
                              formData[field.name] === false
                                ? "bg-bv-100 border-bv-300 text-bv-800"
                                : "border-border hover:border-border-dim"
                            }`}
                          >
                            No
                          </button>
                        </div>
                      ) : field.field_type === "float" ? (
                        <input
                          type="number"
                          step="any"
                          value={(formData[field.name] as string) ?? ""}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              [field.name]: e.target.value ? parseFloat(e.target.value) : "",
                            }))
                          }
                          className="w-full px-3 py-2 border border-border-dim rounded-lg text-sm"
                          placeholder={`Enter ${field.name.toLowerCase()}`}
                        />
                      ) : (
                        <input
                          type="text"
                          value={(formData[field.name] as string) ?? ""}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              [field.name]: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 border border-border-dim rounded-lg text-sm"
                          placeholder={`Enter ${field.name.toLowerCase()}`}
                        />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleSaveEntry}
                  disabled={saving}
                  className="w-full mt-4 py-2 px-4 rounded-lg bg-dpink-500 text-white font-medium hover:bg-dpink-600 transition disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Entry"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Entries table */}
        <div>
          <h3 className="font-semibold mb-3">
            Entries ({entries.length})
          </h3>
          {entries.length === 0 ? (
            <div className="text-center py-10 border-2 border-dashed border-border rounded-xl">
              <p className="text-muted">
                No entries yet. Start logging your daily data!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 pr-4 font-medium">Date</th>
                    <th className="text-left py-2 pr-4 font-medium">Phase</th>
                    {fields.map((f) => (
                      <th key={f.id} className="text-left py-2 pr-4 font-medium">
                        {f.name}
                      </th>
                    ))}
                    <th className="text-right py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr
                      key={entry.id}
                      className={`border-b border-border-dim ${
                        entry.phase === "baseline"
                          ? "bg-bv-50/30"
                          : "bg-dpink-50/30"
                      }`}
                    >
                      <td className="py-2 pr-4">{entry.date}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${
                            entry.phase === "baseline"
                              ? "bg-bv-100 text-bv-700"
                              : "bg-dpink-100 text-dpink-700"
                          }`}
                        >
                          {entry.phase}
                        </span>
                      </td>
                      {fields.map((f) => (
                        <td key={f.id} className="py-2 pr-4 font-mono">
                          {entry.data[f.name] !== undefined
                            ? String(entry.data[f.name])
                            : "\u2014"}
                        </td>
                      ))}
                      <td className="py-2 text-right">
                        {deletingEntryId === entry.id ? (
                          <span className="inline-flex gap-2">
                            <button
                              onClick={() => handleDeleteEntry(entry.id)}
                              className="text-xs text-dpink-600 font-medium hover:text-dpink-700"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setDeletingEntryId(null)}
                              className="text-xs text-muted hover:text-foreground"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex gap-3">
                            <button
                              onClick={() => openEditForm(entry)}
                              className="text-xs text-dpink-500 hover:text-dpink-600"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => setDeletingEntryId(entry.id)}
                              className="text-xs text-muted hover:text-dpink-500 transition"
                            >
                              Delete
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t py-4">
        <p className="text-xs text-center text-muted">
          MxMe is for personal tracking only. Not medical advice. Consult a
          healthcare provider before making treatment decisions.
        </p>
      </footer>
    </div>
  );
}
