/**
 * Replies API — fetch Gmail replies, classify with Claude, update lead status.
 */
import { Router } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../db/schema.js";
import { GmailService } from "../lib/gmail.js";
import { ClaudeClient } from "../lib/claude.js";

const router = Router();

function getGmailService(): GmailService {
  const clientId = process.env.GMAIL_CLIENT_ID ?? "";
  const clientSecret = process.env.GMAIL_CLIENT_SECRET ?? "";
  const redirectUri = process.env.GMAIL_REDIRECT_URI ?? "http://localhost:4000/api/auth/gmail/callback";
  return new GmailService({ clientId, clientSecret, redirectUri });
}

function getClaudeClient(): ClaudeClient {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Claude API key not configured");
  return new ClaudeClient(apiKey);
}

// GET /api/replies — fetch new replies from Gmail
router.get("/", async (req, res) => {
  try {
    const gmail = getGmailService();
    if (!gmail.isAuthenticated()) {
      return res.status(401).json({ error: "Gmail not connected" });
    }

    const db = getDb();

    // Fetch unread messages from inbox (not sent)
    const messages = await gmail.fetchInbox(50, "is:unread in:inbox -from:me");

    const replies: Array<{
      messageId: string;
      from: string;
      subject: string;
      body: string;
      date: string;
      threadId: string;
    }> = [];

    for (const msg of messages) {
      const headers = gmail.extractHeaders(msg);
      const from = headers["from"] ?? "";
      const subject = headers["subject"] ?? "";
      const date = headers["date"] ?? "";
      const body = gmail.extractBody(msg);

      // Skip if from ourselves or no body
      if (!body || from.includes(process.env.GMAIL_FROM_NAME ?? "Matas")) continue;

      // Check if we already processed this message
      const existing = db.prepare("SELECT id FROM email_activities WHERE message_id = ?").get(msg.id ?? "");
      if (existing) continue;

      replies.push({
        messageId: msg.id ?? "",
        from,
        subject,
        body,
        date,
        threadId: msg.threadId ?? "",
      });
    }

    res.json({ replies, count: replies.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/replies/fetch-and-classify — fetch + classify all new replies
router.post("/fetch-and-classify", async (req, res) => {
  try {
    const gmail = getGmailService();
    if (!gmail.isAuthenticated()) {
      return res.status(401).json({ error: "Gmail not connected" });
    }

    const claude = getClaudeClient();
    const db = getDb();

    const messages = await gmail.fetchInbox(30, "is:unread in:inbox -from:me");
    const results: Array<{ messageId: string; from: string; classification: unknown }> = [];

    for (const msg of messages) {
      const headers = gmail.extractHeaders(msg);
      const from = headers["from"] ?? "";
      const subject = headers["subject"] ?? "";
      const body = gmail.extractBody(msg);

      if (!body || !msg.id) continue;

      // Check if already processed
      const existing = db.prepare("SELECT id FROM email_activities WHERE message_id = ?").get(msg.id);
      if (existing) continue;

      try {
        const classification = await claude.classifyReply(body, subject);

        // Extract email address from "From" header
        const emailMatch = from.match(/<(.+?)>/) ?? [null, from];
        const senderEmail = emailMatch[1]?.trim() ?? from;

        // Find matching lead
        const lead = db.prepare("SELECT * FROM leads WHERE email = ?").get(senderEmail);

        // Record the inbound email
        db.prepare(`
          INSERT INTO email_activities (id, lead_id, direction, status, subject, body_preview, message_id, replied_at)
          VALUES (?, ?, 'inbound', 'replied', ?, ?, ?, datetime('now'))
        `).run(uuidv4(), lead ? (lead as Record<string, unknown>).id : null, subject, body.substring(0, 200), msg.id);

        // Update lead status if matched
        if (lead) {
          const leadData = lead as Record<string, unknown>;
          let newStatus = "replied";
          if (classification.intent === "meeting") newStatus = "qualified";
          if (classification.intent === "not_interested") newStatus = "done";
          if (classification.intent === "unsubscribe") newStatus = "done";

          db.prepare(`UPDATE leads SET status = ?, updated_at = datetime('now') WHERE id = ?`)
            .run(newStatus, leadData.id);
        }

        // Mark as read in Gmail
        await gmail.markAsRead(msg.id);

        results.push({ messageId: msg.id, from: senderEmail, classification });
      } catch (classifyErr) {
        console.error("Classification error:", classifyErr);
      }
    }

    res.json({ processed: results.length, results });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/replies/:messageId/classify — classify a specific reply
router.post("/:messageId/classify", async (req, res) => {
  try {
    const { body, originalSubject } = z.object({
      body: z.string().min(1),
      originalSubject: z.string().optional().default(""),
    }).parse(req.body);

    const claude = getClaudeClient();
    const classification = await claude.classifyReply(body, originalSubject);
    res.json(classification);
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/replies/history — all inbound emails
router.get("/history", (req, res) => {
  const db = getDb();
  const { page = "1", limit = "50" } = req.query;
  const offset = (parseInt(String(page), 10) - 1) * parseInt(String(limit), 10);

  const rows = db.prepare(`
    SELECT ea.*, l.first_name, l.last_name, l.email, l.company
    FROM email_activities ea
    LEFT JOIN leads l ON l.id = ea.lead_id
    WHERE ea.direction = 'inbound'
    ORDER BY ea.created_at DESC
    LIMIT ? OFFSET ?
  `).all(parseInt(String(limit), 10), offset);

  const total = db.prepare(`SELECT COUNT(*) as count FROM email_activities WHERE direction = 'inbound'`).get() as { count: number };

  res.json({ replies: rows, total: total.count });
});

export default router;