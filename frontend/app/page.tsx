"use client";
import { useEffect, useState } from "react";
import {
  Users, Send, MessageSquare, TrendingUp, AlertCircle,
  ArrowUpRight, Clock, CheckCircle, XCircle,
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

interface DashboardData {
  pipeline: Record<string, number>;
  campaigns: Array<{ name: string; status: string; sent_count: number; reply_count: number }>;
  todayActivity: { sent_today: number; replies_today: number; opened_today: number; bounced_today: number };
  weeklyTrend: Array<{ day: string; sent: number }>;
  topLeads: Array<{ id: string; first_name: string; last_name: string; email: string; company: string; status: string; score: number }>;
  upcoming: Array<{ id: string; first_name: string; last_name: string; email: string; company: string; next_action_at: string; status: string }>;
  totals: Record<string, number>;
}

const STATUS_LABELS: Record<string, string> = {
  new: "Nauji", contacted: "Kontaktuoti", qualified: "Kvalifikuoti",
  replied: "Atsakė", done: "Baigta", bounced: "Bounce",
};

const STATUS_BADGE: Record<string, string> = {
  new: "badge-new", contacted: "badge-contacted", qualified: "badge-qualified",
  replied: "badge-replied", done: "badge-done", bounced: "badge-bounced",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendStatus, setSendStatus] = useState<{ sentToday: number; dailyLimit: number; gmailConnected: boolean } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${API}/dashboard`).then((r) => r.json()),
      fetch(`${API}/send/status`).then((r) => r.json()),
    ]).then(([dash, status]) => {
      setData(dash);
      setSendStatus(status);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
        <div className="spinner" />
      </div>
    );
  }

  const pipeline = data?.pipeline ?? {};
  const totalLeads = Object.values(pipeline).reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Jūsų B2B outreach apžvalga</p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          {!sendStatus?.gmailConnected && (
            <a href={`${API}/auth/gmail`} className="btn btn-warning btn-sm">
              <AlertCircle size={14} /> Prijungti Gmail
            </a>
          )}
        </div>
      </div>

      <div className="page-body">
        {/* Gmail warning */}
        {!sendStatus?.gmailConnected && (
          <div className="alert alert-warning" style={{ marginBottom: "20px" }}>
            <AlertCircle />
            <div>
              <strong>Gmail neprijungtas.</strong> Eikite į Settings → Gmail, kad galėtumėte siųsti laiškus.
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Viso leadų</div>
            <div className="stat-value">{totalLeads}</div>
            <div className="stat-change">{pipeline.new ?? 0} naujų</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Išsiųsta šiandien</div>
            <div className="stat-value">{sendStatus?.sentToday ?? 0}</div>
            <div className="stat-change">/{sendStatus?.dailyLimit ?? 50} limit</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Atsakymai šiandien</div>
            <div className="stat-value">{data?.todayActivity.replies_today ?? 0}</div>
            <div className="stat-change positive">+{data?.todayActivity.opened_today ?? 0} atvertų</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Bounce</div>
            <div className="stat-value">{data?.todayActivity.bounced_today ?? 0}</div>
            <div className="stat-change negative">{data?.totals.bounced ?? 0} viso</div>
          </div>
        </div>

        {/* Pipeline */}
        <div className="card" style={{ marginBottom: "16px" }}>
          <div className="card-header">
            <span className="card-title">Leadų pipeline</span>
            <a href="/leads" className="btn btn-ghost btn-sm">Visi leadai →</a>
          </div>
          <div className="pipeline">
            {["new", "contacted", "qualified", "replied", "done", "bounced"].map((stage) => {
              const count = pipeline[stage] ?? 0;
              const pct = totalLeads > 0 ? (count / totalLeads) * 100 : 0;
              return (
                <div key={stage} className="pipeline-stage">
                  <div className="pipeline-stage-name">{STATUS_LABELS[stage]}</div>
                  <div className="pipeline-stage-count">{count}</div>
                  <div className="pipeline-stage-bar">
                    <div className="pipeline-stage-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid-2">
          {/* Top leads */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Top leadai</span>
            </div>
            {data?.topLeads.length === 0 ? (
              <div className="empty-state">
                <Users />
                <h3>Kol kas nėra leadų</h3>
                <p>Pridėkite pirmus leadus</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Lead</th>
                      <th>Score</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.topLeads.slice(0, 6).map((lead) => (
                      <tr key={lead.id}>
                        <td>
                          <div style={{ fontWeight: 500, color: "var(--text)" }}>
                            {lead.first_name} {lead.last_name}
                          </div>
                          <div style={{ fontSize: "12px", color: "var(--text-3)" }}>{lead.company}</div>
                        </td>
                        <td>
                          <span style={{ color: lead.score >= 70 ? "var(--accent)" : lead.score >= 40 ? "var(--warning)" : "var(--text-3)" }}>
                            {lead.score}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[lead.status] ?? ""}`}>
                            {STATUS_LABELS[lead.status] ?? lead.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Upcoming actions */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Artėjantys veiksmai</span>
            </div>
            {data?.upcoming.length === 0 ? (
              <div className="empty-state">
                <Clock />
                <h3>Nėra suplanuotų veiksmų</h3>
                <p>Pradėkite kampaniją</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {data?.upcoming.map((item) => (
                  <div key={item.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px", background: "var(--surface-2)", borderRadius: "var(--radius)" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: "13.5px" }}>
                        {item.first_name} {item.last_name}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-3)" }}>{item.company}</div>
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--warning)", textAlign: "right" }}>
                      <Clock size={12} style={{ display: "inline", marginRight: "3px" }} />
                      {new Date(item.next_action_at).toLocaleDateString("lt-LT")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent campaigns */}
        {data?.campaigns.length > 0 && (
          <div className="card" style={{ marginTop: "16px" }}>
            <div className="card-header">
              <span className="card-title">Paskutinės kampanijos</span>
              <a href="/campaigns" className="btn btn-ghost btn-sm">Valdyti →</a>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kampanija</th>
                    <th>Statusas</th>
                    <th>Išsiųsta</th>
                    <th>Atsakymai</th>
                    <th>Reply rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map((c) => (
                    <tr key={c.name}>
                      <td style={{ fontWeight: 500, color: "var(--text)" }}>{c.name}</td>
                      <td><span className={`badge badge-${c.status}`}>{c.status}</span></td>
                      <td>{c.sent_count}</td>
                      <td>{c.reply_count}</td>
                      <td>{c.sent_count > 0 ? Math.round(c.reply_count / c.sent_count * 100) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}