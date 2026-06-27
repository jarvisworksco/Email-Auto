/**
 * Dashboard API — stats, pipeline, activity feed.
 */
import { Router } from "express";
import { getDb } from "../db/schema.js";

const router = Router();

// GET /api/dashboard
router.get("/", (_req, res) => {
  const db = getDb();

  // Lead pipeline counts
  const pipeline = db.prepare(`
    SELECT status, COUNT(*) as count FROM leads GROUP BY status
  `).all() as Array<{ status: string; count: number }>;

  // Campaign stats
  const campaigns = db.prepare(`
    SELECT name, status, sent_count, reply_count, open_count, bounce_count
    FROM campaigns ORDER BY created_at DESC LIMIT 10
  `).all();

  // Today's activity
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayActivity = db.prepare(`
    SELECT
      COUNT(*) FILTER (WHERE direction = 'outbound' AND status = 'sent') as sent_today,
      COUNT(*) FILTER (WHERE direction = 'inbound') as replies_today,
      COUNT(*) FILTER (WHERE status = 'opened') as opened_today,
      COUNT(*) FILTER (WHERE status = 'bounced') as bounced_today
    FROM email_activities
    WHERE created_at >= ?
  `).get(today.toISOString()) as Record<string, number>;

  // Weekly sending trend
  const weeklyTrend = db.prepare(`
    SELECT date(created_at) as day, COUNT(*) as sent
    FROM email_activities
    WHERE direction = 'outbound' AND status = 'sent'
    AND created_at >= datetime('now', '-7 days')
    GROUP BY date(created_at)
    ORDER BY day ASC
  `).all();

  // Top leads by score
  const topLeads = db.prepare(`
    SELECT id, first_name, last_name, email, company, status, score, last_contacted_at
    FROM leads
    WHERE status NOT IN ('done', 'bounced')
    ORDER BY score DESC
    LIMIT 10
  `).all();

  // Upcoming actions
  const upcoming = db.prepare(`
    SELECT l.id, l.first_name, l.last_name, l.email, l.company, l.next_action_at, l.status
    FROM leads l
    WHERE l.next_action_at IS NOT NULL
    AND l.next_action_at <= datetime('now', '+3 days')
    AND l.status NOT IN ('done', 'bounced')
    ORDER BY l.next_action_at ASC
    LIMIT 10
  `).all();

  // Total counts
  const totals = db.prepare(`
    SELECT
      COUNT(*) as total_leads,
      COUNT(*) FILTER (WHERE status = 'new') as new_leads,
      COUNT(*) FILTER (WHERE status = 'contacted') as contacted,
      COUNT(*) FILTER (WHERE status = 'replied') as replied,
      COUNT(*) FILTER (WHERE status = 'qualified') as qualified,
      COUNT(*) FILTER (WHERE status = 'bounced') as bounced
    FROM leads
  `).get() as Record<string, number>;

  res.json({
    pipeline: Object.fromEntries(pipeline.map((p) => [p.status, p.count])),
    campaigns,
    todayActivity,
    weeklyTrend,
    topLeads,
    upcoming,
    totals,
  });
});

// GET /api/dashboard/pipeline — pipeline view data
router.get("/pipeline", (_req, res) => {
  const db = getDb();
  const stages = ["new", "contacted", "qualified", "replied", "done", "bounced"];

  const pipeline = stages.map((status) => {
    const row = db.prepare("SELECT COUNT(*) as count FROM leads WHERE status = ?").get(status) as { count: number };
    return { status, count: row.count };
  });

  res.json(pipeline);
});

export default router;