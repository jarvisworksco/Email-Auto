/**
 * Run database initialization.
 * Usage: npm run db:init
 */
import { initSchema, closeDb } from "./schema.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.join(__dirname, "../../db");

// Ensure db directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
  console.log("✅ Created db directory");
}

// Run schema
initSchema();
console.log("✅ Database schema initialized");
closeDb();