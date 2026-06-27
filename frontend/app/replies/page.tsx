"use client";
import { useEffect, useState } from "react";
import { RefreshCw, MessageSquare, CheckCircle, XCircle, HelpCircle, AlertCircle } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

interface Reply {
  id: string;
  lead_id: string | null;
  subject: string;
  body_preview: string;
  created_at: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  company?: string;
}

const INTENT_ICONS: Record<string, React.ReactNode> = {
  interested: <CheckCircle size={14} color="var(--accent)" />,
  meeting: <CheckCircle size={14} color="var(--accent)" />,
  not_interested: <XCircle size={14} color="var(--danger)" />,
  question: <HelpCircle size={14} color="var(--primary)" />,
  spam: <AlertCircle size={14} color="var(--text-3)" />,
  out_of_office: <AlertCircle size={14} color="var(--warning)" />,
  unsubscribe: <XCircle size={14} color="var(--danger)" />,
};

const INTENT_LABELS: Record<string, string> = {
  interested: "Domina",
  meeting: "Nori susitikimo",
  not_interested: "Nedomina",
  question: "Klausimas",
  spam: "Šlamštas",
  out_of_office: "Atsostogauja",
  unsubscribe: "Nori atsisakyti",
};

export default function RepliesPage() {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);

  const fetchReplies = async () => {
    setLoading(true);
    const res = await fetch(`${API}/replies/history`);
    const data = await res.json();
    setReplies(data.replies ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchReplies(); }, []);

  const handleFetchAndClassify = async () => {
    setFetching(true);
    try {
      await fetch(`${API}/replies/fetch-and-classify`, { method: "POST" });
      fetchReplies();
    } finally {
      setFetching(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Atsakymai</h1>
          <p className="page-subtitle">Gauti atsakymai iš Gmail, klasifikuoti su AI</p>
        </div>
        <button className="btn btn-primary" onClick={handleFetchAndClassify} disabled={fetching}>
          {fetching ? <div className="spinner" style={{ width: 14, height: 14 }} /> : <RefreshCw size={15} />}
          Tikrinti Gmail
        </button>
      </div>

      <div className="page-body">
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "48px" }}>
            <div className="spinner" />
          </div>
        ) : replies.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <MessageSquare />
              <h3>Nėra atsakymų</h3>
              <p>Pradėkite siųsti kampaniją — atsakymai atsiras čia</p>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {replies.map((reply) => (
              <div key={reply.id} className="card" style={{ padding: "16px 20px" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                      <span style={{ fontWeight: 600, fontSize: "14px", color: "var(--text)" }}>
                        {reply.first_name} {reply.last_name}
                      </span>
                      <span style={{ fontSize: "12px", color: "var(--text-3)" }}>{reply.email}</span>
                      {reply.company && (
                        <span style={{ fontSize: "12px", color: "var(--text-3)" }}>· {reply.company}</span>
                      )}
                    </div>
                    <div style={{ fontSize: "13px", color: "var(--text-2)", marginBottom: "6px" }}>
                      <strong style={{ color: "var(--text-3)", fontWeight: 500 }}>Tema: </strong>
                      {reply.subject}
                    </div>
                    <p style={{ fontSize: "13px", color: "var(--text-2)", lineHeight: 1.6 }}>
                      {reply.body_preview}
                    </p>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0, marginLeft: "16px" }}>
                    <div style={{ fontSize: "12px", color: "var(--text-3)" }}>
                      {new Date(reply.created_at).toLocaleString("lt-LT")}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}