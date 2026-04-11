"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createStudy } from "@/lib/store";
import type { FieldType, FieldCategory } from "@/lib/types";

interface FieldDef {
  name: string;
  field_type: FieldType;
  category: FieldCategory;
  unit?: string;
}

const MEDICATION_PRESETS: FieldDef[] = [
  { name: "Medication name", field_type: "string", category: "medication" },
  { name: "Dosage", field_type: "float", category: "medication", unit: "mg" },
  { name: "Administration method", field_type: "string", category: "medication" },
  { name: "Injection site", field_type: "string", category: "medication" },
];

const HEALTH_PRESETS: FieldDef[] = [
  { name: "Weight", field_type: "float", category: "health", unit: "lbs" },
  { name: "Vomited", field_type: "boolean", category: "health" },
  { name: "Blood glucose", field_type: "float", category: "health", unit: "mg/dL" },
  { name: "Energy level (1-10)", field_type: "float", category: "health" },
  { name: "Sleep quality (1-10)", field_type: "float", category: "health" },
  { name: "Mood (1-10)", field_type: "float", category: "health" },
];

export default function NewStudyPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [baselineDays, setBaselineDays] = useState(14);
  const [selectedFields, setSelectedFields] = useState<FieldDef[]>([]);
  const [customFieldName, setCustomFieldName] = useState("");
  const [customFieldType, setCustomFieldType] = useState<FieldType>("float");
  const [customFieldCategory, setCustomFieldCategory] = useState<FieldCategory>("health");
  const [customFieldUnit, setCustomFieldUnit] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function toggleField(field: FieldDef) {
    setSelectedFields((prev) => {
      const exists = prev.some((f) => f.name === field.name && f.category === field.category);
      if (exists) return prev.filter((f) => !(f.name === field.name && f.category === field.category));
      return [...prev, field];
    });
  }

  function addCustomField() {
    if (!customFieldName.trim()) return;
    const newField: FieldDef = {
      name: customFieldName.trim(),
      field_type: customFieldType,
      category: customFieldCategory,
      unit: customFieldUnit.trim() || undefined,
    };
    setSelectedFields((prev) => [...prev, newField]);
    setCustomFieldName("");
    setCustomFieldUnit("");
  }

  async function handleCreate() {
    if (!title.trim()) {
      setError("Give your study a title.");
      return;
    }
    if (selectedFields.length === 0) {
      setError("Select at least one field to track.");
      return;
    }

    setLoading(true);
    setError("");

    const session = await getSession();
    if (!session) {
      router.push("/login");
      return;
    }

    const study = await createStudy(
      session.user.id,
      title.trim(),
      description.trim(),
      selectedFields,
      baselineDays
    );

    if (study) {
      router.push(`/study/${study.id}`);
    } else {
      setError("Failed to create study. Please try again.");
      setLoading(false);
    }
  }

  function isSelected(field: FieldDef) {
    return selectedFields.some((f) => f.name === field.name && f.category === field.category);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-surface">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => router.push("/")}
            className="text-xl font-bold hover:text-dpink-500 transition"
          >
            MxMe
          </button>
          <button
            onClick={() => router.back()}
            className="text-sm text-muted hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 flex-1 w-full">
        <h2 className="text-2xl font-bold mb-6">New Study</h2>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-1">
              Study title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='e.g. "Does BPC-157 reduce my joint pain?"'
              className="w-full px-3 py-2 border border-border-dim rounded-lg focus:ring-2 focus:ring-bv-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you testing and why?"
              rows={2}
              className="w-full px-3 py-2 border border-border-dim rounded-lg focus:ring-2 focus:ring-bv-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Baseline days
            </label>
            <p className="text-xs text-muted mb-2">
              How many days to collect baseline data before starting the intervention. Minimum 7.
            </p>
            <input
              type="number"
              min={7}
              value={baselineDays}
              onChange={(e) => setBaselineDays(Math.max(7, parseInt(e.target.value) || 7))}
              className="w-24 px-3 py-2 border border-border-dim rounded-lg text-sm"
            />
          </div>

          <div>
            <h3 className="font-semibold mb-3">Medication fields</h3>
            <div className="flex flex-wrap gap-2">
              {MEDICATION_PRESETS.map((field) => (
                <button
                  key={field.name}
                  onClick={() => toggleField(field)}
                  className={`px-3 py-1.5 rounded-full text-sm border transition ${
                    isSelected(field)
                      ? "bg-bv-100 border-bv-300 text-bv-800"
                      : "bg-surface border-border text-muted hover:border-border-dim"
                  }`}
                >
                  {isSelected(field) ? "\u2713 " : ""}
                  {field.name}
                  {field.unit ? ` (${field.unit})` : ""}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-3">Health outcome fields</h3>
            <div className="flex flex-wrap gap-2">
              {HEALTH_PRESETS.map((field) => (
                <button
                  key={field.name}
                  onClick={() => toggleField(field)}
                  className={`px-3 py-1.5 rounded-full text-sm border transition ${
                    isSelected(field)
                      ? "bg-bv-100 border-bv-300 text-bv-800"
                      : "bg-surface border-border text-muted hover:border-border-dim"
                  }`}
                >
                  {isSelected(field) ? "\u2713 " : ""}
                  {field.name}
                  {field.unit ? ` (${field.unit})` : ""}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold mb-3">Add custom field</h3>
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs text-muted mb-1">Name</label>
                <input
                  type="text"
                  value={customFieldName}
                  onChange={(e) => setCustomFieldName(e.target.value)}
                  placeholder="e.g. HbA1c"
                  className="w-full px-3 py-2 border border-border-dim rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Type</label>
                <select
                  value={customFieldType}
                  onChange={(e) => setCustomFieldType(e.target.value as FieldType)}
                  className="px-3 py-2 border border-border-dim rounded-lg text-sm"
                >
                  <option value="float">Number</option>
                  <option value="boolean">Yes / No</option>
                  <option value="string">Text</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Category</label>
                <select
                  value={customFieldCategory}
                  onChange={(e) => setCustomFieldCategory(e.target.value as FieldCategory)}
                  className="px-3 py-2 border border-border-dim rounded-lg text-sm"
                >
                  <option value="health">Health</option>
                  <option value="medication">Medication</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Unit</label>
                <input
                  type="text"
                  value={customFieldUnit}
                  onChange={(e) => setCustomFieldUnit(e.target.value)}
                  placeholder="mg/dL"
                  className="w-20 px-3 py-2 border border-border-dim rounded-lg text-sm"
                />
              </div>
              <button
                onClick={addCustomField}
                disabled={!customFieldName.trim()}
                className="px-4 py-2 rounded-lg bg-surface-dim text-foreground text-sm hover:bg-border transition disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </div>

          {selectedFields.length > 0 && (
            <div>
              <h3 className="font-semibold mb-2">
                Selected fields ({selectedFields.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {selectedFields.map((field, i) => (
                  <span
                    key={`${field.category}-${field.name}-${i}`}
                    className="px-3 py-1 rounded-full text-sm bg-bv-50 text-bv-700 border border-bv-200"
                  >
                    {field.name}
                    {field.unit ? ` (${field.unit})` : ""}
                    <span className="text-xs ml-1 text-bv-500">
                      [{field.category}]
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-dpink-600">{error}</p>}

          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700 transition disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create Study & Start Baseline"}
          </button>
        </div>
      </main>
    </div>
  );
}
