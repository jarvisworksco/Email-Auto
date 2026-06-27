"use client";
import { useEffect, useState } from "react";
import { Key, AlertCircle, CheckCircle, ExternalLink } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [gmailStatus, setGmailStatus] = useState({ connected: false, error: "" });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [apiKeys, setApiKeys] = useState({
    anthropic: "", apollo: "", hunter: "", debounce: "",
  });
  const [savedKey, setSavedKey] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${API}/settings`).then((r) => r.json()),
      fetch(`${API}/auth/gmail/status`).then((r) => r.json()),
    ]).then(([s, g]) => {
      setSettings(s);
      setGmailStatus(g);
    });
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    await fetch(`${API}/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const saveApiKey = async (key: keyof typeof apiKeys) => {
    if (!apiKeys[key]) return;
    await fetch(`${API}/settings/api-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value: apiKeys[key] }),
    });
    setApiKeys({ ...apiKeys, [key]: "" });
    setSavedKey(key);
    setTimeout(() => setSavedKey(null), 3000);
    // Refresh Gmail status in case an API key just got configured
    fetch(`${API}/auth/gmail/status`).then((r) => r.json()).then(setGmailStatus);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">API raktai, siuntimo nustatymai, Gmail prisijungimas</p>
        </div>
        <button className="btn btn-primary" onClick={saveSettings} disabled={saving}>
          {saving ? <div className="spinner" style={{ width: 14, height: 14 }} /> : saved ? <CheckCircle size={14} /> : <Key size={14} />}
          {saved ? "Išsaugota!" : "Išsaugoti"}
        </button>
      </div>

      <div className="page-body">
        {/* Gmail */}
        <div className="card" style={{ marginBottom: "16px" }}>
          <div className="card-header">
            <span className="card-title">Gmail prisijungimas</span>
            {gmailStatus.connected
              ? <span className="badge badge-active"><CheckCircle size={12} /> Prijungta</span>
              : <span className="badge badge-draft">Neprjungta</span>
            }
          </div>
          <p style={{ fontSize: "13px", color: "var(--text-2)", marginBottom: "12px" }}>
            Reikalinga Google Cloud Console projektas su įjungta Gmail API. Naudojama siųsti ir gauti el. laiškus.
          </p>
          {gmailStatus.connected ? (
            <div className="alert alert-success">
              <CheckCircle /> Gmail sėkmingai prijungtas. Galite siųsti laiškus.
            </div>
          ) : (
            <a href={`${API}/auth/gmail`} className="btn btn-primary">
              <ExternalLink size={14} /> Prijungti Gmail
            </a>
          )}
          {gmailStatus.error && (
            <div className="alert alert-error" style={{ marginTop: "8px" }}>
              <AlertCircle /> {gmailStatus.error}
            </div>
          )}
        </div>

        {/* API Keys */}
        <div className="card" style={{ marginBottom: "16px" }}>
          <div className="card-header">
            <span className="card-title">API raktai</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <ApiKeyField
              label="Anthropic (Claude)"
              description="Reikalingas AI personalizacijai ir atsakymų klasifikavimui. $5-15/mėn."
              value={apiKeys.anthropic}
              onChange={(v) => setApiKeys({ ...apiKeys, anthropic: v })}
              onSave={() => saveApiKey("anthropic")}
              placeholder="sk-ant-api03-..."
              docsUrl="https://console.anthropic.com"
              saved={savedKey === "anthropic"}
            />
            <ApiKeyField
              label="Apollo.io"
              description="Leadų paieška ir praturtinimas. Nemokama 500 paieškų/mėn."
              value={apiKeys.apollo}
              onChange={(v) => setApiKeys({ ...apiKeys, apollo: v })}
              onSave={() => saveApiKey("apollo")}
              placeholder="Apollo API raktas"
              docsUrl="https://app.apollo.io"
              saved={savedKey === "apollo"}
            />
            <ApiKeyField
              label="Hunter.io"
              description="Email paieška ir patvirtinimas. Nemokama 25 paieškos/mėn."
              value={apiKeys.hunter}
              onChange={(v) => setApiKeys({ ...apiKeys, hunter: v })}
              onSave={() => saveApiKey("hunter")}
              placeholder="Hunter API raktas"
              docsUrl="https://hunter.io"
              saved={savedKey === "hunter"}
            />
            <ApiKeyField
              label="DeBounce"
              description="Email validacija. Nemokama 50 patikrinimų/mėn."
              value={apiKeys.debounce}
              onChange={(v) => setApiKeys({ ...apiKeys, debounce: v })}
              onSave={() => saveApiKey("debounce")}
              placeholder="DeBounce API raktas"
              docsUrl="https://debounce.io"
              saved={savedKey === "debounce"}
            />
          </div>
        </div>

        {/* Sending settings */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Siuntimo nustatymai</span>
          </div>
          <div className="form-group">
            <label className="form-label">Dienos limitas</label>
            <input
              type="number"
              min="1"
              max="500"
              value={settings.daily_send_limit ?? "50"}
              onChange={(e) => setSettings({ ...settings, daily_send_limit: e.target.value })}
            />
            <div className="form-hint">Gmail leidžia iki 500 laiškų per dieną. Rekomenduojama pradėti nuo 20-30 ir lėtai didinti.</div>
          </div>
          <div className="form-group">
            <label className="form-label">Warmup režimas</label>
            <select
              value={settings.warmup_mode ?? "true"}
              onChange={(e) => setSettings({ ...settings, warmup_mode: e.target.value })}
            >
              <option value="true">Įjungtas (rekomenduojama)</option>
              <option value="false">Išjungtas</option>
            </select>
            <div className="form-hint">Lėtai didina siuntimo apimtį naujam Gmail paskyrai, kad išvengtumėte limitų.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ApiKeyField({
  label, description, value, onChange, onSave, placeholder, docsUrl, saved,
}: {
  label: string; description: string; value: string; onChange: (v: string) => void;
  onSave: () => void; placeholder: string; docsUrl: string; saved?: boolean;
}) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
        <label className="form-label" style={{ marginBottom: 0 }}>{label}</label>
        <a href={docsUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: "12px", color: "var(--primary)" }}>
          Gauti raktą →
        </a>
      </div>
      <p style={{ fontSize: "12px", color: "var(--text-3)", marginBottom: "6px" }}>{description}</p>
      <div style={{ display: "flex", gap: "8px" }}>
        <input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          style={{ flex: 1 }}
        />
        <button className="btn btn-secondary btn-sm" onClick={onSave} disabled={!value.trim()}>
          {saved ? <CheckCircle size={13} /> : "Išsaugoti"}
        </button>
      </div>
    </div>
  );
}