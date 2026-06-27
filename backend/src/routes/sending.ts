/**
 * Sending API routes — email dispatch with daily throttling.
 */
import { Router } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../db/schema.js";
import { GmailService } from "../lib/gmail.js";
import { ClaudeClient } from "../lib/claude.js";
import { renderTemplate, buildVars } from "../lib/templates.js";

const router = Router();

function getGmailService(): GmailService {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const redirectUri = process.env.GMAIL_REDIRECT_URI ?? "http://localhost:4000/api/auth/gmail/callback";
  if (!clientId || !clientSecret) throw new Error("Gmail OAuth not configured");
  return new GmailService({ clientId, clientSecret, redirectUri });
}

function getClaudeClient(): ClaudeClient {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Claude API key not configured");
  return new ClaudeClient(apiKey);
}

// POST /api/send/test — send a test email
router.post("/test", async (req, res) => {
  try {
    const { to, subject, body } = z.object({
      to: z.string().email(),
      subject: z.string().min(1),
      body: z.string().min(1),
    }).parse(req.body);

    const gmail = getGmailService();
    if (!gmail.isAuthenticated()) {
      return res.status(401).json({ error: "Gmail not connected. Visit /api/auth/gmail to connect." });
    }

    const result = await gmail.sendEmail({ to, subject, body });
    res.json({ success: true, messageId: result.messageId });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/send/campaign — queue a campaign for sending
router.post("/campaign", async (req, res) => {
  try {
    const { campaignId, sequenceId } = z.object({
      campaignId: z.string().uuid().optional(),
      sequenceId: z.string().uuid().optional(),
    }).parse(req.body);

    const db = getDb();

    // Get leads that are "new" or "contacted" and not already in a sequence
    const leads = db.prepare(`
      SELECT * FROM leads
      WHERE status IN ('new', 'contacted')
      AND sequence_stage = 0
      ORDER BY score DESC, created_at ASC
      LIMIT 200
    `).all() as Array<Record<string, unknown>>;

    if (leads.length === 0) {
      return res.json({ queued: 0, message: "No leads available for sending" });
    }

    // Get sequence steps
    let steps: Array<Record<string, unknown>> = [];
    if (sequenceId) {
      steps = db.prepare("SELECT * FROM sequence_steps WHERE sequence_id = ? AND is_active = 1 ORDER BY step_order").all(sequenceId);
    } else {
      // Use default sequence
      steps = db.prepare("SELECT * FROM sequence_steps WHERE is_active = 1 ORDER BY step_order LIMIT 4").all();
    }

    if (steps.length === 0) {
      return res.status(400).json({ error: "No active sequence steps found" });
    }

    const insertQueue = db.prepare(`
      INSERT INTO sending_queue (id, lead_id, campaign_id, sequence_step_id, scheduled_for, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `);

    let queued = 0;
    const now = new Date();

    for (const lead of leads) {
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const scheduledFor = new Date(now);
        scheduledFor.setDate(scheduledFor.getDate() + (i === 0 ? 0 : Number(step.delay_days)));
        // Add some jitter (0-4 hours) to avoid sending all at once
        scheduledFor.setHours(scheduledFor.getHours() + Math.floor(Math.random() * 5));

        insertQueue.run(
          uuidv4(), lead.id, campaignId ?? null, step.id,
          scheduledFor.toISOString()
        );
        queued++;
      }

      // Mark lead as contacted
      db.prepare(`UPDATE leads SET status = 'contacted', sequence_stage = 1, last_contacted_at = datetime('now') WHERE id = ?`).run(lead.id);
    }

    res.json({ queued, leadsProcessed: leads.length, stepsQueued: steps.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/send/queue — check sending queue status
router.get("/queue", (req, res) => {
  const db = getDb();
  const { status, limit = "50" } = req.query;

  let where = "";
  const params: unknown[] = [];
  if (status) { where = "WHERE sq.status = ?"; params.push(status); }

  const rows = db.prepare(`
    SELECT sq.*, l.first_name, l.last_name, l.email, l.company,
           ss.subject_line, ss.body, ss.step_order
    FROM sending_queue sq
    JOIN leads l ON l.id = sq.lead_id
    LEFT JOIN sequence_steps ss ON ss.id = sq.sequence_step_id
    ${where}
    ORDER BY sq.scheduled_for ASC
    LIMIT ?
  `).all(...params, parseInt(String(limit), 10));

  const counts = db.prepare(`
    SELECT status, COUNT(*) as count FROM sending_queue GROUP BY status
  `).all() as Array<{ status: string; count: number }>;

  res.json({ queue: rows, counts: Object.fromEntries(counts.map((c) => [c.status, c.count])) });
});

// POST /api/send/process — process the sending queue (called by cron or manually)
router.post("/process", async (req, res) => {
  try {
    const { limit = "20" } = req.body as { limit?: number };
    const db = getDb();
    const gmail = getGmailService();

    if (!gmail.isAuthenticated()) {
      return res.status(401).json({ error: "Gmail not connected" });
    }

    // Get daily limit from settings
    const settingRow = db.prepare("SELECT value FROM settings WHERE key = 'daily_send_limit'").get() as { value: string } | undefined;
    const dailyLimit = parseInt(settingRow?.value ?? "50", 10);

    // Count sent today
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const sentToday = db.prepare(`
      SELECT COUNT(*) as count FROM email_activities
      WHERE direction = 'outbound' AND status = 'sent'
      AND created_at >= ?
    `).get(todayStart.toISOString()) as { count: number };

    if (sentToday.count >= dailyLimit) {
      return res.json({ sent: 0, message: `Daily limit reached (${dailyLimit})` });
    }

    const remaining = dailyLimit - sentToday.count;
    const batchSize = Math.min(remaining, parseInt(String(limit), 10));

    // Get pending items due now
    const items = db.prepare(`
      SELECT sq.*, l.first_name, l.last_name, l.email, l.company, l.company_domain,
             l.industry, l.job_title, l.location, l.linkedin_url, l.company_size,
             ss.subject_line, ss.body, ss.step_order, ss.template_type
      FROM sending_queue sq
      JOIN leads l ON l.id = sq.lead_id
      LEFT JOIN sequence_steps ss ON ss.id = sq.sequence_step_id
      WHERE sq.status = 'pending' AND sq.scheduled_for <= datetime('now')
      ORDER BY sq.scheduled_for ASC
      LIMIT ?
    `).all(batchSize) as Array<Record<string, unknown>>;

    if (items.length === 0) {
      return res.json({ sent: 0, message: "No emails ready to send" });
    }

    const insertActivity = db.prepare(`
      INSERT INTO email_activities (id, lead_id, campaign_id, sequence_step_id, direction, status, subject, body, body_preview, sent_at)
      VALUES (?, ?, ?, ?, 'outbound', 'sent', ?, ?, ?, datetime('now'))
    `);

    let sent = 0;
    let failed = 0;

    for (const item of items) {
      try {
        const vars = buildVars({
          firstName: String(item.first_name ?? ""),
          lastName: String(item.last_name ?? ""),
          company: String(item.company ?? ""),
          city: String(item.location ?? ""),
          industry: String(item.industry ?? ""),
          jobTitle: String(item.job_title ?? ""),
        });

        const subject = renderTemplate(String(item.subject_line ?? "{{company}}"), vars);
        const body = renderTemplate(String(item.body ?? ""), vars);

        const result = await gmail.sendEmail({
          to: String(item.email),
          subject,
          body,
        });

        insertActivity.run(
          uuidv4(), item.lead_id, item.campaign_id, item.sequence_step_id,
          subject, body, body.substring(0, 200)
        );

        db.prepare(`UPDATE sending_queue SET status = 'sent' WHERE id = ?`).run(item.id);
        sent++;
      } catch (err) {
        db.prepare(`UPDATE sending_queue SET status = 'failed', last_error = ?, attempts = attempts + 1 WHERE id = ?`)
          .run((err as Error).message, item.id);
        failed++;
      }
    }

    res.json({ sent, failed, sentToday: sentToday.count + sent, dailyLimit });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/send/status
router.get("/status", (req, res) => {
  const db = getDb();
  const gmail = getGmailService();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const sentToday = db.prepare(`
    SELECT COUNT(*) as count FROM email_activities
    WHERE direction = 'outbound' AND status = 'sent' AND created_at >= ?
  `).get(todayStart.toISOString()) as { count: number };

  const settingRow = db.prepare("SELECT value FROM settings WHERE key = 'daily_send_limit'").get() as { value: string } | undefined;
  const dailyLimit = parseInt(settingRow?.value ?? "50", 10);

  const pending = db.prepare(`SELECT COUNT(*) as count FROM sending_queue WHERE status = 'pending'`).get() as { count: number };

  res.json({
    sentToday: sentToday.count,
    dailyLimit,
    remaining: Math.max(0, dailyLimit - sentToday.count),
    queuePending: pending.count,
    gmailConnected: gmail.isAuthenticated(),
  });
});

export default router;