"use client";
import { useEffect, useState } from "react";
import { Plus, Edit2, Trash2, Play, Pause, GitBranch } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

interface SequenceStep {
  id: string;
  step_order: number;
  template_type: string;
  subject_line: string;
  delay_days: number;
  is_active: number;
}

interface Sequence {
  id: string;
  name: string;
  is_active: number;
  steps: SequenceStep[];
  created_at: string;
}

const TEMPLATE_LABELS: Record<string, string> = {
  cold: "Šaltas email",
  followup1: "Follow-up 1",
  followup2: "Follow-up 2",
  final: "Paskutinis bandymas",
};

export default function SequencesPage() {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const fetchSequences = async () => {
    setLoading(true);
    const res = await fetch(`${API}/sequences`);
    const data = await res.json();
    setSequences(data.sequences ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchSequences(); }, []);

  const toggleActive = async (id: string, current: number) => {
    await fetch(`${API}/sequences/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: current === 0 }),
    });
    fetchSequences();
  };

  const deleteSequence = async (id: string) => {
    if (!confirm("Ištrinti seką?")) return;
    await fetch(`${API}/sequences/${id}`, { method: "DELETE" });
    fetchSequences();
  };

  const updateStep = async (seqId: string, stepId: string, field: string, value: string | number) => {
    await fetch(`${API}/sequences/${seqId}/steps/${stepId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    fetchSequences();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Sekos</h1>
          <p className="page-subtitle">4 žingsnių el. laiškų sekos su delay'ais</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> Nauja seka
        </button>
      </div>

      <div className="page-body">
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "48px" }}>
            <div className="spinner" />
          </div>
        ) : sequences.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <GitBranch />
              <h3>Nėra sekų</h3>
              <p>Sukurkite pirmą seką su numatytaisiais šablonais</p>
            </div>
          </div>
        ) : (
          sequences.map((seq) => (
            <div key={seq.id} className="card" style={{ marginBottom: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <h3 style={{ fontSize: "15px", fontWeight: 600 }}>{seq.name}</h3>
                  <span className={`badge ${seq.is_active ? "badge-active" : "badge-paused"}`}>
                    {seq.is_active ? "Aktyvi" : "Išjungta"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => toggleActive(seq.id, seq.is_active)}>
                    {seq.is_active ? <><Pause size={13} /> Išjungti</> : <><Play size={13} /> Įjungti</>}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => deleteSequence(seq.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {seq.steps.map((step) => (
                  <div
                    key={step.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "12px",
                      background: "var(--surface-2)",
                      borderRadius: "var(--radius)",
                      opacity: step.is_active ? 1 : 0.5,
                    }}
                  >
                    <div style={{
                      width: "28px", height: "28px", borderRadius: "50%",
                      background: "var(--primary)", color: "#fff",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: "12px", fontWeight: 700, flexShrink: 0,
                    }}>
                      {step.step_order}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                        <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase" }}>
                          {TEMPLATE_LABELS[step.template_type] ?? step.template_type}
                        </span>
                        <span style={{ fontSize: "12px", color: "var(--text-3)" }}>
                          · {step.delay_days} d. delay
                        </span>
                      </div>
                      <input
                        value={step.subject_line}
                        onChange={(e) => updateStep(seq.id, step.id, "subjectLine", e.target.value)}
                        style={{ fontSize: "13px", background: "transparent", border: "none", padding: 0, marginBottom: "4px" }}
                        placeholder="Subject..."
                      />
                      <textarea
                        value={step.body}
                        onChange={(e) => updateStep(seq.id, step.id, "body", e.target.value)}
                        rows={3}
                        style={{ fontSize: "12px", background: "transparent", border: "none", padding: 0, resize: "none", color: "var(--text-2)" }}
                        placeholder="Laiško turinys..."
                      />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", color: "var(--text-3)", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={!!step.is_active}
                          onChange={(e) => updateStep(seq.id, step.id, "isActive", e.target.checked ? "1" : "0")}
                          style={{ width: "auto" }}
                        />
                        Aktyvi
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {showCreate && (
        <CreateSequenceModal onClose={() => setShowCreate(false)} onSuccess={() => { setShowCreate(false); fetchSequences(); }} />
      )}
    </div>
  );
}

function CreateSequenceModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch(`${API}/sequences`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    onSuccess();
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Nauja seka</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">Sekos pavadinimas</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Pvz. Standartinė LT seka" />
            <div className="form-hint">Bus sukurta su 4 numatytaisiais šaltų emailų šablonais lietuvių kalba</div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Atšaukti</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !name.trim()}>Kurti</button>
          </div>
        </form>
      </div>
    </div>
  );
}