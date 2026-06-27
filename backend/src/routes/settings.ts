/**
 * Settings API routes.
 */
import { Router } from "express";
import { z } from "zod";
import { getDb } from "../db/schema.js";

const router = Router();

// GET /api/settings
router.get("/", (_req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  // Mask sensitive values
  if (settings.gmail_refresh_token) settings.gmail_refresh_token = "***";
  res.json(settings);
});

// PUT /api/settings — bulk update settings
router.put("/", (req, res) => {
  const db = getDb();
  const updates = req.body as Record<string, string>;

  const allowed = [
    "daily_send_limit", "warmup_mode", "warmup_starting_volume",
    "warmup_daily_increment", "gmail_from_name", "gmail_from_email",
  ];

  const upsert = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");

  for (const [key, value] of Object.entries(updates)) {
    if (allowed.includes(key)) {
      upsert.run(key, value);
    }
  }

  const rows = db.prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

// POST /api/settings/api-key — set an API key
router.post("/api-key", (req, res) => {
  const { key, value } = z.object({
    key: z.enum(["anthropic", "apollo", "hunter", "debounce"]),
    value: z.string().min(1),
  }).parse(req.body);

  const db = getDb();
  const settingKey = `${key}_api_key`;
  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(settingKey, value);
  res.json({ success: true, key: settingKey });
});

export default router;