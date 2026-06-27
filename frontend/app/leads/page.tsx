"use client";
import { useEffect, useState, useCallback } from "react";
import { Plus, Upload, Search, Filter, Trash2, RefreshCw, ChevronLeft, ChevronRight, MoreHorizontal, UserPlus } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  company: string;
  company_size: string;
  industry: string;
  job_title: string;
  location: string;
  status: string;
  score: number;
  last_contacted_at: string | null;
  created_at: string;
}

const STATUS_OPTIONS = ["new", "contacted", "qualified", "replied", "done", "bounced"];
const STATUS_LABELS: Record<string, string> = {
  new: "Naujas", contacted: "Kontaktuotas", qualified: "Kvalifikuotas",
  replied: "Atsakė", done: "Baigta", bounced: "Bounce",
};
const STATUS_BADGE: Record<string, string> = {
  new: "badge-new", contacted: "badge-contacted", qualified: "badge-qualified",
  replied: "badge-replied", done: "badge-done", bounced: "badge-bounced",
};

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showApolloModal, setShowApolloModal] = useState(false);
  const [apolloSearch, setApolloSearch] = useState({ jobTitles: "", locations: "Lithuania", industries: "" });
  const [apolloResult, setApolloResult] = useState<{ imported: number; totalFound: number } | null>(null);
  const [apolloLoading, setApolloLoading] = useState(false);
  const limit = 25;

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) params.set("search", search);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`${API}/leads?${params}`);
    const data = await res.json();
    setLeads(data.leads ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  }, [page, search, statusFilter]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  const totalPages = Math.ceil(total / limit);

  const deleteLead = async (id: string) => {
    if (!confirm("Ištrinti šį leadą?")) return;
    await fetch(`${API}/leads/${id}`, { method: "DELETE" });
    fetchLeads();
  };

  const updateStatus = async (id: string, status: string) => {
    await fetch(`${API}/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    fetchLeads();
  };

  const handleApolloSearch = async () => {
    setApolloLoading(true);
    try {
      const res = await fetch(`${API}/leads/apollo-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitles: apolloSearch.jobTitles.split(",").map((s) => s.trim()).filter(Boolean),
          locations: apolloSearch.locations.split(",").map((s) => s.trim()).filter(Boolean),
          industries: apolloSearch.industries.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      setApolloResult(data);
      if (data.imported > 0) fetchLeads();
    } finally {
      setApolloLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leads</h1>
          <p className="page-subtitle">{total} leadų iš viso</p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button className="btn btn-secondary" onClick={() => setShowApolloModal(true)}>
            <Search size={15} /> Apollo paieška
          </button>
          <button className="btn btn-secondary" onClick={() => setShowImportModal(true)}>
            <Upload size={15} /> Import CSV
          </button>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={15} /> Pridėti leadą
          </button>
        </div>
      </div>

      <div className="page-body">
        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
          <input
            placeholder="Paieška (vardas, įmonė, email)..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            style={{ maxWidth: "300px" }}
          />
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={{ maxWidth: "180px" }}>
            <option value="">Visi statusai</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
          <button className="btn btn-ghost btn-sm" onClick={fetchLeads} title="Refresh">
            <RefreshCw size={14} />
          </button>
        </div>

        {/* Table */}
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Įmonė</th>
                  <th>Pareigos</th>
                  <th>Statusas</th>
                  <th>Score</th>
                  <th>Last contact</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr className="loading-row"><td colSpan={7} style={{ textAlign: "center", padding: "24px" }}><div className="spinner" style={{ margin: "0 auto" }} /></td></tr>
                ) : leads.length === 0 ? (
                  <tr><td colSpan={7}>
                    <div className="empty-state">
                      <UserPlus />
                      <h3>Nėra leadų</h3>
                      <p>Pridėkite pirmą leadą arba naudokite Apollo paiešką</p>
                    </div>
                  </td></tr>
                ) : (
                  leads.map((lead) => (
                    <tr key={lead.id}>
                      <td>
                        <div style={{ fontWeight: 500, color: "var(--text)" }}>
                          {lead.first_name} {lead.last_name}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-3)" }}>{lead.email}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, color: "var(--text)" }}>{lead.company || "—"}</div>
                        <div style={{ fontSize: "12px", color: "var(--text-3)" }}>{lead.location}</div>
                      </td>
                      <td style={{ color: "var(--text-2)" }}>{lead.job_title || "—"}</td>
                      <td>
                        <select
                          value={lead.status}
                          onChange={(e) => updateStatus(lead.id, e.target.value)}
                          style={{ background: "transparent", border: "none", color: "inherit", padding: 0, width: "auto", fontSize: "13px" }}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s} style={{ background: "var(--surface-2)" }}>{STATUS_LABELS[s]}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span style={{
                          color: lead.score >= 70 ? "var(--accent)" : lead.score >= 40 ? "var(--warning)" : "var(--text-3)",
                          fontWeight: 600,
                        }}>{lead.score}</span>
                      </td>
                      <td style={{ color: "var(--text-3)", fontSize: "12.5px" }}>
                        {lead.last_contacted_at ? new Date(lead.last_contacted_at).toLocaleDateString("lt-LT") : "—"}
                      </td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => deleteLead(lead.id)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "16px", paddingTop: "16px", borderTop: "1px solid var(--border)" }}>
              <span style={{ fontSize: "13px", color: "var(--text-3)" }}>
                Rodoma {(page - 1) * limit + 1}–{Math.min(page * limit, total)} iš {total}
              </span>
              <div style={{ display: "flex", gap: "4px" }}>
                <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  <ChevronLeft size={14} />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const p = i + Math.max(1, page - 2);
                  if (p > totalPages) return null;
                  return (
                    <button key={p} className={`btn btn-sm ${p === page ? "btn-primary" : "btn-secondary"}`} onClick={() => setPage(p)}>
                      {p}
                    </button>
                  );
                })}
                <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <AddLeadModal onClose={() => setShowAddModal(false)} onSuccess={() => { setShowAddModal(false); fetchLeads(); }} />
      )}

      {/* Import CSV Modal */}
      {showImportModal && (
        <ImportModal onClose={() => setShowImportModal(false)} onSuccess={() => { setShowImportModal(false); fetchLeads(); }} />
      )}

      {/* Apollo Search Modal */}
      {showApolloModal && (
        <ApolloModal
          search={apolloSearch}
          setSearch={setApolloSearch}
          onSearch={handleApolloSearch}
          result={apolloResult}
          loading={apolloLoading}
          onClose={() => setShowApolloModal(false)}
        />
      )}
    </div>
  );
}

// --- Sub-components ---

function AddLeadModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", company: "", companyDomain: "",
    industry: "", jobTitle: "", location: "", phone: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Klaida");
        return;
      }
      onSuccess();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Pridėti leadą</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Vardas</label>
              <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Pavardė</label>
              <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email *</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Įmonė</label>
              <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Pareigos</label>
              <input value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Sritis</label>
              <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Vieta</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Įmonės domenas</label>
              <input value={form.companyDomain} onChange={(e) => setForm({ ...form, companyDomain: e.target.value })} placeholder="pvz. pavyzdys.lt" />
            </div>
            <div className="form-group">
              <label className="form-label">Telefonas</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Atšaukti</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <Plus size={14} />}
              Pridėti
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ImportModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<{ inserted: number; skipped: number } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    setLoading(true);
    try {
      // Parse CSV
      const lines = csv.trim().split("\n");
      if (lines.length < 2) return;
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const leads = lines.slice(1).map((line) => {
        const vals = line.split(",").map((v) => v.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
        return {
          firstName: obj.first_name ?? obj.vardas ?? "",
          lastName: obj.last_name ?? obj.pavardė ?? "",
          email: obj.email ?? "",
          company: obj.company ?? obj.įmonė ?? "",
          jobTitle: obj.job_title ?? obj.pareigos ?? "",
          industry: obj.industry ?? obj.sritis ?? "",
          location: obj.location ?? obj.vieta ?? "",
        };
      }).filter((l) => l.email);

      const res = await fetch(`${API}/leads/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads }),
      });
      const data = await res.json();
      setResult(data);
      if (data.inserted > 0) onSuccess();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Importuoti CSV</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <p style={{ fontSize: "13px", color: "var(--text-2)", marginBottom: "12px" }}>
          Nukopijuokite CSV turinį (stulpeliai: first_name, last_name, email, company, job_title, industry, location)
        </p>
        <textarea
          rows={10}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          placeholder={`first_name,last_name,email,company,job_title,industry,location\nMatas,Bašinskas,matas@pavyzdys.lt,JarvisCo,CEO,IT,Lietuva`}
          style={{ fontFamily: "monospace", fontSize: "12px" }}
        />
        {result && (
          <div className="alert alert-success" style={{ marginTop: "12px" }}>
            Importuota: {result.inserted} | Praleista (dublikatai): {result.skipped}
          </div>
        )}
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Uždaryti</button>
          <button className="btn btn-primary" onClick={handleImport} disabled={loading || !csv.trim()}>
            {loading ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <Upload size={14} />}
            Importuoti
          </button>
        </div>
      </div>
    </div>
  );
}

function ApolloModal({
  search, setSearch, onSearch, result, loading, onClose,
}: {
  search: { jobTitles: string; locations: string; industries: string };
  setSearch: (s: typeof search) => void;
  onSearch: () => void;
  result: { imported: number; totalFound: number } | null;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Apollo.io paieška</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="alert alert-info">
          Reikalinga Apollo.io API raktas (Settings → API Keys). Nemokama 500 paieškų/mėn.
        </div>
        <div className="form-group">
          <label className="form-label">Pareigų pavadinimai (atskirkite kableliais)</label>
          <input value={search.jobTitles} onChange={(e) => setSearch({ ...search, jobTitles: e.target.value })} placeholder="Owner, Director, Manager, Founder" />
        </div>
        <div className="form-group">
          <label className="form-label">Vietos (atskirkite kableliais)</label>
          <input value={search.locations} onChange={(e) => setSearch({ ...search, locations: e.target.value })} placeholder="Lithuania" />
        </div>
        <div className="form-group">
          <label className="form-label">Industrijos (atskirkite kableliais)</label>
          <input value={search.industries} onChange={(e) => setSearch({ ...search, industries: e.target.value })} placeholder="Construction, Home Services" />
        </div>
        {result && (
          <div className="alert alert-success">
            Rasta {result.totalFound} leadų, importuota {result.imported} naujų.
          </div>
        )}
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Uždaryti</button>
          <button className="btn btn-primary" onClick={onSearch} disabled={loading}>
            {loading ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <Search size={14} />}
            Ieškoti Apollo
          </button>
        </div>
      </div>
    </div>
  );
}