"use client";
import { useEffect, useState } from "react";
import { Plus, Play, Pause, Trash2, RefreshCw, BarChart2 } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

interface Campaign {
  id: string;
  name: string;
  subject_line: string;
  status: string;
  daily_limit: number;
  sent_count: number;
  reply_count: number;
  open_count: number;
  bounce_count: number;
  created_at: string;
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [stats, setStats] = useState<Record<string, Record<string, number>>>({});

  const fetchCampaigns = async () => {
    setLoading(true);
    const res = await fetch(`${API}/campaigns`);
    const data = await res.json();
    setCampaigns(data.campaigns ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchCampaigns(); }, []);

  const toggleCampaign = async (id: string, action: "start" | "pause") => {
    await fetch(`${API}/campaigns/${id}/${action}`, { method: "POST" });
    fetchCampaigns();
  };

  const deleteCampaign = async (id: string) => {
    if (!confirm("Ištrinti kampaniją?")) return;
    await fetch(`${API}/campaigns/${id}`, { method: "DELETE" });
    fetchCampaigns();
  };

  const getStats = async (id: string) => {
    const res = await fetch(`${API}/campaigns/${id}/stats`);
    const data = await res.json();
    setStats((prev) => ({ ...prev, [id]: data }));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Kampanijos</h1>
          <p className="page-subtitle">Valdykite savo outreach kampanijas</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> Nauja kampanija
        </button>
      </div>

      <div className="page-body">
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "48px" }}>
            <div className="spinner" />
          </div>
        ) : campaigns.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <BarChart2 />
              <h3>Nėra kampanijų</h3>
              <p>Sukurkite pirmą kampaniją</p>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {campaigns.map((c) => {
              const replyRate = c.sent_count > 0 ? Math.round(c.reply_count / c.sent_count * 100) : 0;
              const openRate = c.sent_count > 0 ? Math.round(c.open_count / c.sent_count * 100) : 0;
              const s = stats[c.id];
              return (
                <div key={c.id} className="card">
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                        <h3 style={{ fontSize: "15px", fontWeight: 600 }}>{c.name}</h3>
                        <span className={`badge badge-${c.status}`}>{c.status}</span>
                      </div>
                      <p style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "12px" }}>
                        {c.subject_line || "—"}
                      </p>
                      <div style={{ display: "flex", gap: "24px", fontSize: "13px" }}>
                        <div>
                          <span style={{ color: "var(--text-3)" }}>Išsiųsta: </span>
                          <strong style={{ color: "var(--text)" }}>{c.sent_count}</strong>
                        </div>
                        <div>
                          <span style={{ color: "var(--text-3)" }}>Atsakymai: </span>
                          <strong style={{ color: "var(--accent)" }}>{c.reply_count}</strong>
                          <span style={{ color: "var(--text-3)" }}> ({replyRate}%)</span>
                        </div>
                        <div>
                          <span style={{ color: "var(--text-3)" }}>Atverti: </span>
                          <strong style={{ color: "var(--primary)" }}>{c.open_count}</strong>
                          <span style={{ color: "var(--text-3)" }}> ({openRate}%)</span>
                        </div>
                        <div>
                          <span style={{ color: "var(--text-3)" }}>Bounce: </span>
                          <strong style={{ color: c.bounce_count > 0 ? "var(--danger)" : "var(--text-3)" }}>{c.bounce_count}</strong>
                        </div>
                        <div>
                          <span style={{ color: "var(--text-3)" }}>Limit/dieną: </span>
                          <strong style={{ color: "var(--text)" }}>{c.daily_limit}</strong>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => getStats(c.id)} title="Stats">
                        <BarChart2 size={14} />
                      </button>
                      {c.status === "active" ? (
                        <button className="btn btn-secondary btn-sm" onClick={() => toggleCampaign(c.id, "pause")}>
                          <Pause size={14} /> Pauzė
                        </button>
                      ) : (
                        <button className="btn btn-success btn-sm" onClick={() => toggleCampaign(c.id, "start")}>
                          <Play size={14} /> Pradėti
                        </button>
                      )}
                      <button className="btn btn-ghost btn-sm" onClick={() => deleteCampaign(c.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {s && (
                    <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid var(--border)", display: "flex", gap: "16px", fontSize: "13px" }}>
                      <span>Open rate: <strong>{s.openRate}%</strong></span>
                      <span>Reply rate: <strong>{s.replyRate}%</strong></span>
                      <span>Bounce rate: <strong>{s.bounceRate}%</strong></span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateCampaignModal onClose={() => setShowCreate(false)} onSuccess={() => { setShowCreate(false); fetchCampaigns(); }} />
      )}
    </div>
  );
}

function CreateCampaignModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({ name: "", subjectLine: "", dailyLimit: 50 });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch(`${API}/campaigns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    onSuccess();
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Nauja kampanija</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">Pavadinimas *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pvz. Santechnikai LT 2025" />
          </div>
          <div className="form-group">
            <label className="form-label">Numatytoji subject line</label>
            <input value={form.subjectLine} onChange={(e) => setForm({ ...form, subjectLine: e.target.value })} placeholder="Palikite tuščią — bus naudojama iš sekos šablono" />
          </div>
          <div className="form-group">
            <label className="form-label">Dienos limitas</label>
            <input type="number" min="1" max="500" value={form.dailyLimit} onChange={(e) => setForm({ ...form, dailyLimit: parseInt(e.target.value) })} />
            <div className="form-hint">Gmail leidžia iki 500 el. laiškų per dieną</div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Atšaukti</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Kurti</button>
          </div>
        </form>
      </div>
    </div>
  );
}