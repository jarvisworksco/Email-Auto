/**
 * Campaigns API routes.
 */
import { Router } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../db/schema.js";

const router = Router();

const CreateCampaignSchema = z.object({
  name: z.string().min(1),
  subjectLine: z.string().optional().default(""),
  bodyPreview: z.string().optional().default(""),
  templateType: z.enum(["cold", "followup1", "followup2", "final"]).optional().default("cold"),
  dailyLimit: z.number().int().min(1).max(500).optional().default(50),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

// GET /api/campaigns
router.get("/", (req, res) => {
  const db = getDb();
  const { status, page = "1", limit = "50" } = req.query;
  const offset = (parseInt(String(page), 10) - 1) * parseInt(String(limit), 10);

  let where = "";
  const params: unknown[] = [];
  if (status) { where = "WHERE status = ?"; params.push(status); }

  const total = db.prepare(`SELECT COUNT(*) as count FROM campaigns ${where}`).get(...params) as { count: number };
  const rows = db.prepare(`SELECT * FROM campaigns ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, parseInt(String(limit), 10), offset);

  res.json({ campaigns: rows, total: total.count });
});

// GET /api/campaigns/:id
router.get("/:id", (req, res) => {
  const db = getDb();
  const campaign = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(req.params.id);
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });

  // Get recent activity
  const activities = db.prepare(`
    SELECT ea.*, l.first_name, l.last_name, l.email, l.company
    FROM email_activities ea
    JOIN leads l ON l.id = ea.lead_id
    WHERE ea.campaign_id = ?
    ORDER BY ea.created_at DESC
    LIMIT 100
  `).all(req.params.id);

  res.json({ campaign, activities });
});

// POST /api/campaigns
router.post("/", (req, res) => {
  try {
    const parsed = CreateCampaignSchema.parse(req.body);
    const db = getDb();
    const id = uuidv4();

    db.prepare(`
      INSERT INTO campaigns (id, name, subject_line, body_preview, template_type, daily_limit, start_date, end_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, parsed.name, parsed.subjectLine, parsed.bodyPreview, parsed.templateType, parsed.dailyLimit, parsed.startDate ?? null, parsed.endDate ?? null);

    const campaign = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(id);
    res.status(201).json(campaign);
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    throw err;
  }
});

// PATCH /api/campaigns/:id
router.patch("/:id", (req, res) => {
  const db = getDb();
  const campaign = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(req.params.id);
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });

  const allowed = ["name", "subject_line", "body_preview", "template_type", "daily_limit", "status", "start_date", "end_date"];
  const updates: string[] = [];
  const values: unknown[] = [];

  for (const [key, val] of Object.entries(req.body)) {
    const dbKey = key.replace(/([A-Z])/g, "_$1").toLowerCase();
    if (allowed.includes(dbKey)) {
      updates.push(`${dbKey} = ?`);
      values.push(val);
    }
  }

  if (updates.length === 0) return res.json(campaign);
  values.push(req.params.id);

  db.prepare(`UPDATE campaigns SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(req.params.id);
  res.json(updated);
});

// DELETE /api/campaigns/:id
router.delete("/:id", (req, res) => {
  const db = getDb();
  const result = db.prepare("DELETE FROM campaigns WHERE id = ?").run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: "Campaign not found" });
  res.json({ success: true });
});

// POST /api/campaigns/:id/start
router.post("/:id/start", (req, res) => {
  const db = getDb();
  const campaign = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(req.params.id);
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });

  db.prepare(`UPDATE campaigns SET status = 'active', start_date = COALESCE(start_date, datetime('now')) WHERE id = ?`).run(req.params.id);
  const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(req.params.id);
  res.json(updated);
});

// POST /api/campaigns/:id/pause
router.post("/:id/pause", (req, res) => {
  const db = getDb();
  db.prepare(`UPDATE campaigns SET status = 'paused' WHERE id = ?`).run(req.params.id);
  const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(req.params.id);
  res.json(updated);
});

// GET /api/campaigns/:id/stats
router.get("/:id/stats", (req, res) => {
  const db = getDb();
  const stats = db.prepare(`
    SELECT
      COUNT(*) FILTER (WHERE direction = 'outbound' AND status = 'sent') as sent,
      COUNT(*) FILTER (WHERE status = 'opened') as opened,
      COUNT(*) FILTER (WHERE status = 'clicked') as clicked,
      COUNT(*) FILTER (WHERE status = 'replied') as replied,
      COUNT(*) FILTER (WHERE status = 'bounced') as bounced,
      COUNT(*) FILTER (WHERE status = 'failed') as failed
    FROM email_activities
    WHERE campaign_id = ?
  `).get(req.params.id) as Record<string, number>;

  res.json({
    sent: stats.sent ?? 0,
    openRate: stats.sent ? Math.round((stats.opened ?? 0) / stats.sent * 100) : 0,
    replyRate: stats.sent ? Math.round((stats.replied ?? 0) / stats.sent * 100) : 0,
    bounceRate: stats.sent ? Math.round((stats.bounced ?? 0) / stats.sent * 100) : 0,
    opened: stats.opened ?? 0,
    replied: stats.replied ?? 0,
    bounced: stats.bounced ?? 0,
    failed: stats.failed ?? 0,
  });
});

export default router;