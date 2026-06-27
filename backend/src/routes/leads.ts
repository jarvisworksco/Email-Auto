/**
 * Leads API routes.
 */
import { Router } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../db/schema.js";
import { ApolloClient, apolloToLead } from "../lib/apollo.js";
import { HunterClient } from "../lib/hunter.js";
import { ClaudeClient } from "../lib/claude.js";

const router = Router();

// Validation schemas
const CreateLeadSchema = z.object({
  firstName: z.string().optional().default(""),
  lastName: z.string().optional().default(""),
  email: z.string().email(),
  company: z.string().optional().default(""),
  companyDomain: z.string().optional().default(""),
  companySize: z.string().optional().default("unknown"),
  industry: z.string().optional().default(""),
  jobTitle: z.string().optional().default(""),
  linkedinUrl: z.string().optional().default(""),
  location: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  tags: z.array(z.string()).optional().default([]),
});

const BulkLeadSchema = z.object({
  leads: z.array(CreateLeadSchema),
});

const ApolloSearchSchema = z.object({
  jobTitles: z.array(z.string()).optional(),
  locations: z.array(z.string()).optional().default(["Lithuania"]),
  industries: z.array(z.string()).optional(),
  companySizes: z.array(z.string()).optional(),
  page: z.number().optional().default(1),
  perPage: z.number().optional().default(25),
});

// GET /api/leads
router.get("/", (req, res) => {
  const db = getDb();
  const {
    status,
    search,
    page = "1",
    limit = "50",
    sortBy = "created_at",
    sortDir = "desc",
  } = req.query;

  const pageNum = Math.max(1, parseInt(String(page), 10));
  const limitNum = Math.min(200, Math.max(1, parseInt(String(limit), 10)));
  const offset = (pageNum - 1) * limitNum;

  const allowedSort = ["created_at", "score", "last_contacted_at", "company", "status"];
  const sort = allowedSort.includes(String(sortBy)) ? String(sortBy) : "created_at";
  const dir = sortDir === "asc" ? "ASC" : "DESC";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) {
    conditions.push("status = ?");
    params.push(status);
  }
  if (search) {
    conditions.push("(company LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const total = db.prepare(`SELECT COUNT(*) as count FROM leads ${where}`).get(...params) as { count: number };
  const rows = db.prepare(`SELECT * FROM leads ${where} ORDER BY ${sort} ${dir} LIMIT ? OFFSET ?`).all(...params, limitNum, offset);

  res.json({ leads: rows, total: total.count, page: pageNum, limit: limitNum });
});

// GET /api/leads/:id
router.get("/:id", (req, res) => {
  const db = getDb();
  const lead = db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id);
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  res.json(lead);
});

// POST /api/leads
router.post("/", async (req, res) => {
  try {
    const parsed = CreateLeadSchema.parse(req.body);
    const db = getDb();
    const id = uuidv4();

    db.prepare(`
      INSERT INTO leads (id, first_name, last_name, email, company, company_domain, company_size, industry, job_title, linkedin_url, location, phone, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, parsed.firstName, parsed.lastName, parsed.email, parsed.company,
      parsed.companyDomain, parsed.companySize, parsed.industry, parsed.jobTitle,
      parsed.linkedinUrl, parsed.location, parsed.phone, JSON.stringify(parsed.tags)
    );

    const lead = db.prepare("SELECT * FROM leads WHERE id = ?").get(id);
    res.status(201).json(lead);
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    if (err instanceof Error && err.message.includes("UNIQUE")) {
      return res.status(409).json({ error: "Lead with this email already exists" });
    }
    throw err;
  }
});

// POST /api/leads/bulk
router.post("/bulk", async (req, res) => {
  try {
    const { leads } = BulkLeadSchema.parse(req.body);
    const db = getDb();
    const insert = db.prepare(`
      INSERT OR IGNORE INTO leads (id, first_name, last_name, email, company, company_domain, company_size, industry, job_title, linkedin_url, location, phone, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const inserted: string[] = [];
    const skipped: string[] = [];

    for (const lead of leads) {
      const id = uuidv4();
      const result = insert.run(
        id, lead.firstName ?? "", lead.lastName ?? "", lead.email,
        lead.company ?? "", lead.companyDomain ?? "", lead.companySize ?? "unknown",
        lead.industry ?? "", lead.jobTitle ?? "", lead.linkedinUrl ?? "",
        lead.location ?? "", lead.phone ?? "", "[]"
      );
      if (result.changes > 0) inserted.push(id);
      else skipped.push(lead.email);
    }

    res.status(201).json({ inserted: inserted.length, skipped: skipped.length, skippedEmails: skipped });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    throw err;
  }
});

// PATCH /api/leads/:id
router.patch("/:id", (req, res) => {
  const db = getDb();
  const lead = db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id);
  if (!lead) return res.status(404).json({ error: "Lead not found" });

  const allowed = [
    "first_name", "last_name", "email", "company", "company_domain", "company_size",
    "industry", "job_title", "linkedin_url", "location", "phone", "status",
    "score", "personalization_notes", "sequence_stage", "last_contacted_at",
    "next_action_at", "tags",
  ];

  const updates: string[] = [];
  const values: unknown[] = [];

  for (const [key, val] of Object.entries(req.body)) {
    const dbKey = key.replace(/([A-Z])/g, "_$1").toLowerCase();
    if (allowed.includes(dbKey)) {
      updates.push(`${dbKey} = ?`);
      values.push(dbKey === "tags" ? JSON.stringify(val) : val);
    }
  }

  if (updates.length === 0) return res.json(lead);

  updates.push("updated_at = datetime('now')");
  values.push(req.params.id);

  db.prepare(`UPDATE leads SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  const updated = db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id);
  res.json(updated);
});

// DELETE /api/leads/:id
router.delete("/:id", (req, res) => {
  const db = getDb();
  const result = db.prepare("DELETE FROM leads WHERE id = ?").run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: "Lead not found" });
  res.json({ success: true });
});

// POST /api/leads/:id/enrich — enrich from Apollo/Hunter
router.post("/:id/enrich", async (req, res) => {
  const db = getDb();
  const lead = db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id) as Record<string, unknown> | undefined;
  if (!lead) return res.status(404).json({ error: "Lead not found" });

  const apolloKey = process.env.APOLLO_API_KEY;
  const hunterKey = process.env.HUNTER_API_KEY;

  if (!apolloKey && !hunterKey) {
    return res.status(400).json({ error: "No enrichment API keys configured" });
  }

  try {
    if (apolloKey && lead["apollo_id"]) {
      const client = new ApolloClient(apolloKey);
      const enriched = await client.enrichPerson({ linkedinUrl: String(lead["linkedin_url"]) });
      if (enriched) {
        const converted = apolloToLead(enriched);
        db.prepare(`
          UPDATE leads SET
            first_name = COALESCE(NULLIF(?, ''), first_name),
            last_name = COALESCE(NULLIF(?, ''), last_name),
            company = COALESCE(NULLIF(?, ''), company),
            company_domain = COALESCE(NULLIF(?, ''), company_domain),
            company_size = COALESCE(NULLIF(?, ''), company_size),
            industry = COALESCE(NULLIF(?, ''), industry),
            job_title = COALESCE(NULLIF(?, ''), job_title),
            linkedin_url = COALESCE(NULLIF(?, ''), linkedin_url),
            location = COALESCE(NULLIF(?, ''), location),
            phone = COALESCE(NULLIF(?, ''), phone),
            apollo_id = COALESCE(NULLIF(?, ''), apollo_id),
            updated_at = datetime('now')
          WHERE id = ?
        `).run(
          converted.firstName, converted.lastName, converted.company, converted.companyDomain,
          converted.companySize, converted.industry, converted.jobTitle, converted.linkedinUrl,
          converted.location, converted.phone, converted.apolloId, req.params.id
        );
      }
    }

    const updated = db.prepare("SELECT * FROM leads WHERE id = ?").get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/leads/apollo-search — search Apollo and import leads
router.post("/apollo-search", async (req, res) => {
  const apolloKey = process.env.APOLLO_API_KEY;
  if (!apolloKey) return res.status(400).json({ error: "Apollo API key not configured" });

  try {
    const params = ApolloSearchSchema.parse(req.body);
    const client = new ApolloClient(apolloKey);
    const result = await client.searchPeople({
      ...params,
      contactEmailStatus: ["verified"],
    });

    const db = getDb();
    const insert = db.prepare(`
      INSERT OR IGNORE INTO leads (id, first_name, last_name, email, company, company_domain, company_size, industry, job_title, linkedin_url, location, phone, apollo_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let imported = 0;
    for (const person of result.people) {
      if (!person.email) continue;
      const converted = apolloToLead(person);
      const id = uuidv4();
      const r = insert.run(
        id, converted.firstName, converted.lastName, converted.email,
        converted.company, converted.companyDomain, converted.companySize,
        converted.industry, converted.jobTitle, converted.linkedinUrl,
        converted.location, converted.phone, converted.apolloId
      );
      if (r.changes > 0) imported++;
    }

    res.json({ imported, totalFound: result.totalEntries, page: result.page, totalPages: result.totalPages });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/leads/validate — validate emails with regex
router.post("/validate", async (req, res) => {
  const { emails } = req.body as { emails: string[] };
  if (!emails?.length) return res.status(400).json({ error: "emails array required" });

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const results: Array<{ email: string; valid: boolean; reason?: string }> = [];

  const db = getDb();
  const update = db.prepare("UPDATE leads SET status = 'bounced' WHERE email = ?");

  for (const email of emails) {
    const trimmed = email.trim().toLowerCase();
    let valid = false;
    let reason = "";

    if (!trimmed) {
      reason = "Email is empty";
    } else if (trimmed.length > 254) {
      reason = "Email is too long";
    } else if (!EMAIL_REGEX.test(trimmed)) {
      reason = "Invalid email format";
    } else {
      const [, domain] = trimmed.split("@");
      if (!domain || !domain.includes(".")) {
        reason = "Invalid domain";
      } else {
        valid = true;
      }
    }

    results.push({ email: trimmed, valid, reason: valid ? undefined : reason });

    // Mark as bounced if invalid
    if (!valid) {
      update.run(trimmed);
    }
  }

  res.json({ results, validated: results.length, invalid: results.filter((r) => !r.valid).length });
});

// GET /api/leads/:id/activities
router.get("/:id/activities", (req, res) => {
  const db = getDb();
  const activities = db.prepare(
    "SELECT * FROM email_activities WHERE lead_id = ? ORDER BY created_at DESC LIMIT 50"
  ).all(req.params.id);
  res.json(activities);
});

export default router;