/**
 * Sequences API routes.
 */
import { Router } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "../db/schema.js";
import { DEFAULT_SEQUENCE } from "../lib/templates.js";

const router = Router();

const CreateSequenceSchema = z.object({
  name: z.string().min(1),
  steps: z.array(z.object({
    stepOrder: z.number().int().min(1).max(10),
    templateType: z.enum(["cold", "followup1", "followup2", "final"]),
    subjectLine: z.string(),
    body: z.string(),
    delayDays: z.number().int().min(0).max(30).optional().default(3),
    isActive: z.boolean().optional().default(true),
  })).optional(),
});

const UpdateStepSchema = z.object({
  stepOrder: z.number().int().min(1).max(10).optional(),
  templateType: z.enum(["cold", "followup1", "followup2", "final"]).optional(),
  subjectLine: z.string().optional(),
  body: z.string().optional(),
  delayDays: z.number().int().min(0).max(30).optional(),
  isActive: z.boolean().optional(),
});

// GET /api/sequences
router.get("/", (_req, res) => {
  const db = getDb();
  const sequences = db.prepare("SELECT * FROM sequences ORDER BY created_at DESC").all();
  const result = sequences.map((seq: Record<string, unknown>) => {
    const steps = db.prepare("SELECT * FROM sequence_steps WHERE sequence_id = ? ORDER BY step_order").all(seq.id);
    return { ...seq, steps };
  });
  res.json({ sequences: result });
});

// GET /api/sequences/:id
router.get("/:id", (req, res) => {
  const db = getDb();
  const seq = db.prepare("SELECT * FROM sequences WHERE id = ?").get(req.params.id);
  if (!seq) return res.status(404).json({ error: "Sequence not found" });
  const steps = db.prepare("SELECT * FROM sequence_steps WHERE sequence_id = ? ORDER BY step_order").all(req.params.id);
  res.json({ ...seq, steps });
});

// POST /api/sequences — create with default 4-step sequence
router.post("/", (req, res) => {
  try {
    const parsed = CreateSequenceSchema.parse(req.body);
    const db = getDb();
    const id = uuidv4();

    db.prepare("INSERT INTO sequences (id, name) VALUES (?, ?)").run(id, parsed.name);

    const steps = parsed.steps ?? DEFAULT_SEQUENCE.map((t, i) => ({
      stepOrder: i + 1,
      templateType: t.type,
      subjectLine: t.subject,
      body: t.body,
      delayDays: t.delayDays,
      isActive: true,
    }));

    const insertStep = db.prepare(`
      INSERT INTO sequence_steps (id, sequence_id, step_order, template_type, subject_line, body, delay_days, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const step of steps) {
      insertStep.run(uuidv4(), id, step.stepOrder, step.templateType, step.subjectLine, step.body, step.delayDays, step.isActive ? 1 : 0);
    }

    const fullSeq = db.prepare("SELECT * FROM sequences WHERE id = ?").get(id);
    const fullSteps = db.prepare("SELECT * FROM sequence_steps WHERE sequence_id = ? ORDER BY step_order").all(id);
    res.status(201).json({ ...fullSeq, steps: fullSteps });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    throw err;
  }
});

// PATCH /api/sequences/:id
router.patch("/:id", (req, res) => {
  const db = getDb();
  const seq = db.prepare("SELECT * FROM sequences WHERE id = ?").get(req.params.id);
  if (!seq) return res.status(404).json({ error: "Sequence not found" });

  if (req.body.name) {
    db.prepare("UPDATE sequences SET name = ? WHERE id = ?").run(req.body.name, req.params.id);
  }
  if (typeof req.body.isActive === "boolean") {
    db.prepare("UPDATE sequences SET is_active = ? WHERE id = ?").run(req.body.isActive ? 1 : 0, req.params.id);
  }

  const updated = db.prepare("SELECT * FROM sequences WHERE id = ?").get(req.params.id);
  const steps = db.prepare("SELECT * FROM sequence_steps WHERE sequence_id = ? ORDER BY step_order").all(req.params.id);
  res.json({ ...updated, steps });
});

// POST /api/sequences/:id/steps
router.post("/:id/steps", (req, res) => {
  try {
    const parsed = UpdateStepSchema.parse(req.body);
    const db = getDb();
    const id = uuidv4();

    db.prepare(`
      INSERT INTO sequence_steps (id, sequence_id, step_order, template_type, subject_line, body, delay_days, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, req.params.id, parsed.stepOrder ?? 1,
      parsed.templateType ?? "cold", parsed.subjectLine ?? "",
      parsed.body ?? "", parsed.delayDays ?? 3, parsed.isActive !== false ? 1 : 0
    );

    const step = db.prepare("SELECT * FROM sequence_steps WHERE id = ?").get(id);
    res.status(201).json(step);
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: err.errors });
    throw err;
  }
});

// PATCH /api/sequences/:id/steps/:stepId
router.patch("/:id/steps/:stepId", (req, res) => {
  const db = getDb();
  const step = db.prepare("SELECT * FROM sequence_steps WHERE id = ? AND sequence_id = ?").get(req.params.stepId, req.params.id);
  if (!step) return res.status(404).json({ error: "Step not found" });

  const allowed = ["step_order", "template_type", "subject_line", "body", "delay_days", "is_active"];
  const updates: string[] = [];
  const values: unknown[] = [];

  for (const [key, val] of Object.entries(req.body)) {
    const dbKey = key.replace(/([A-Z])/g, "_$1").toLowerCase();
    if (allowed.includes(dbKey)) {
      updates.push(`${dbKey} = ?`);
      values.push(dbKey === "is_active" ? (val ? 1 : 0) : val);
    }
  }

  if (updates.length === 0) return res.json(step);
  values.push(req.params.stepId);

  db.prepare(`UPDATE sequence_steps SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  const updated = db.prepare("SELECT * FROM sequence_steps WHERE id = ?").get(req.params.stepId);
  res.json(updated);
});

// DELETE /api/sequences/:id
router.delete("/:id", (req, res) => {
  const db = getDb();
  const result = db.prepare("DELETE FROM sequences WHERE id = ?").run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: "Sequence not found" });
  res.json({ success: true });
});

export default router;