"use client";
import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export default function AnalyticsPage() {
  const [data, setData] = useState<{
    pipeline: Array<{ status: string; count: number }>;
    campaigns: Array<{ name: string; sent_count: number; reply_count: number; open_count: number; bounce_count: number }>;
    todayActivity: Record<string, number>;
    weeklyTrend: Array<{ day: string; sent: number }>;
    totals: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    fetch(`${API}/dashboard`).then((r) => r.json()).then(setData);
  }, []);

  if (!data) return (
    <div style={{ display: "flex", justifyContent: "center", padding: "48px" }}>
      <div className="spinner" />
    </div>
  );

  const totalSent = data.campaigns.reduce((sum, c) => sum + (c.sent_count ?? 0), 0);
  const totalReplied = data.campaigns.reduce((sum, c) => sum + (c.reply_count ?? 0), 0);
  const totalLeads = data.totals.total_leads ?? 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Jūsų outreach rezultatai</p>
        </div>
      </div>

      <div className="page-body">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Viso išsiųsta</div>
            <div className="stat-value">{totalSent}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Reply rate</div>
            <div className="stat-value">{totalSent > 0 ? Math.round(totalReplied / totalSent * 100) : 0}%</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Viso leadų</div>
            <div className="stat-value">{totalLeads}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Šiandien išsiųsta</div>
            <div className="stat-value">{data.todayActivity.sent_today ?? 0}</div>
          </div>
        </div>

        {/* Weekly trend */}
        <div className="card" style={{ marginBottom: "16px" }}>
          <div className="card-header">
            <span className="card-title">Savaitės trendas</span>
          </div>
          {data.weeklyTrend.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: "13px" }}>Dar nėra duomenų</p>
          ) : (
            <div style={{ display: "flex", alignItems: "flex-end", gap: "8px", height: "120px" }}>
              {data.weeklyTrend.map((d) => {
                const max = Math.max(...data.weeklyTrend.map((w) => w.sent), 1);
                const height = (d.sent / max) * 100;
                return (
                  <div key={d.day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text)" }}>{d.sent}</span>
                    <div style={{ width: "100%", height: `${height}%`, background: "var(--primary)", borderRadius: "4px 4px 0 0", minHeight: "4px" }} />
                    <span style={{ fontSize: "11px", color: "var(--text-3)" }}>
                      {new Date(d.day).toLocaleDateString("lt-LT", { weekday: "short" })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Campaign performance */}
        {data.campaigns.length > 0 && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Kampanijų rezultatai</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kampanija</th>
                    <th>Išsiųsta</th>
                    <th>Atverti</th>
                    <th>Atsakymai</th>
                    <th>Bounce</th>
                    <th>Reply %</th>
                  </tr>
                </thead>
                <tbody>
                  {data.campaigns.map((c) => (
                    <tr key={c.name}>
                      <td style={{ fontWeight: 500, color: "var(--text)" }}>{c.name}</td>
                      <td>{c.sent_count}</td>
                      <td>{c.open_count}</td>
                      <td style={{ color: "var(--accent)" }}>{c.reply_count}</td>
                      <td style={{ color: c.bounce_count > 0 ? "var(--danger)" : "var(--text-3)" }}>{c.bounce_count}</td>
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