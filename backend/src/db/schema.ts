/**
 * Email Auto — Database Schema
 * SQLite schema initialization for all tables.
 */

import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DATABASE_PATH ?? path.join(__dirname, "../../db/email-auto.db");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH);
    _db.pragma("journal_mode = WAL");
    _db.pragma("foreign_keys = ON");
    _db.pragma("synchronous = NORMAL");
  }
  return _db;
}

export function closeDb(): void {
  _db?.close();
  _db = null;
}

export function initSchema(): void {
  const db = getDb();

  db.exec(`
    -- Leads table
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      first_name TEXT NOT NULL DEFAULT '',
      last_name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      company_domain TEXT NOT NULL DEFAULT '',
      company_size TEXT NOT NULL DEFAULT 'unknown',
      industry TEXT NOT NULL DEFAULT '',
      job_title TEXT NOT NULL DEFAULT '',
      linkedin_url TEXT NOT NULL DEFAULT '',
      apollo_id TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      score INTEGER NOT NULL DEFAULT 50,
      personalization_notes TEXT NOT NULL DEFAULT '',
      sequence_stage INTEGER NOT NULL DEFAULT 0,
      last_contacted_at TEXT,
      next_action_at TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(email)
    );

    -- Campaigns table
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      subject_line TEXT NOT NULL DEFAULT '',
      body_preview TEXT NOT NULL DEFAULT '',
      template_type TEXT NOT NULL DEFAULT 'cold',
      status TEXT NOT NULL DEFAULT 'draft',
      daily_limit INTEGER NOT NULL DEFAULT 50,
      sent_count INTEGER NOT NULL DEFAULT 0,
      reply_count INTEGER NOT NULL DEFAULT 0,
      open_count INTEGER NOT NULL DEFAULT 0,
      bounce_count INTEGER NOT NULL DEFAULT 0,
      start_date TEXT,
      end_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Sequences table
    CREATE TABLE IF NOT EXISTS sequences (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Sequence steps table
    CREATE TABLE IF NOT EXISTS sequence_steps (
      id TEXT PRIMARY KEY,
      sequence_id TEXT NOT NULL,
      step_order INTEGER NOT NULL,
      template_type TEXT NOT NULL DEFAULT 'cold',
      subject_line TEXT NOT NULL,
      body TEXT NOT NULL,
      delay_days INTEGER NOT NULL DEFAULT 3,
      is_active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (sequence_id) REFERENCES sequences(id) ON DELETE CASCADE
    );

    -- Email activities table
    CREATE TABLE IF NOT EXISTS email_activities (
      id TEXT PRIMARY KEY,
      lead_id TEXT NOT NULL,
      campaign_id TEXT,
      sequence_step_id TEXT,
      direction TEXT NOT NULL DEFAULT 'outbound',
      status TEXT NOT NULL DEFAULT 'pending',
      subject TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      body_preview TEXT NOT NULL DEFAULT '',
      opened_at TEXT,
      clicked_at TEXT,
      replied_at TEXT,
      bounced_at TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      sent_at TEXT,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
    );

    -- Settings table
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Sending queue for daily throttle
    CREATE TABLE IF NOT EXISTS sending_queue (
      id TEXT PRIMARY KEY,
      lead_id TEXT NOT NULL,
      campaign_id TEXT,
      sequence_step_id TEXT,
      scheduled_for TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
    );

    -- Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
    CREATE INDEX IF NOT EXISTS idx_leads_sequence_stage ON leads(sequence_stage);
    CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);
    CREATE INDEX IF NOT EXISTS idx_activities_lead ON email_activities(lead_id);
    CREATE INDEX IF NOT EXISTS idx_activities_created ON email_activities(created_at);
    CREATE INDEX IF NOT EXISTS idx_queue_status ON sending_queue(status);
    CREATE INDEX IF NOT EXISTS idx_queue_scheduled ON sending_queue(scheduled_for);
    CREATE INDEX IF NOT EXISTS idx_sequence_steps_sequence ON sequence_steps(sequence_id);
  `);

  // Insert default settings if not exist
  const upsertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
  );
  upsertSetting.run("daily_send_limit", "50");
  upsertSetting.run("warmup_mode", "true");
  upsertSetting.run("warmup_starting_volume", "10");
  upsertSetting.run("warmup_daily_increment", "5");
  upsertSetting.run("gmail_refresh_token", "");
  upsertSetting.run("gmail_access_token", "");
  upsertSetting.run("gmail_token_expiry", "");
}

export default getDb;